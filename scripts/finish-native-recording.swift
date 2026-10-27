// Crop browser chrome and trim idle time from a native recording of the real app.
// swift scripts/finish-native-recording.swift <edit.json> <output.mp4> <poster.jpg>
// The source pixels are preserved; this does not upscale or redraw any UI.
import AVFoundation
import AppKit
struct Segment: Decodable { let file: String; let start: Double; let duration: Double }
struct Edit: Decodable { let cropTop: Double; let cropLeft: Double?; let width: Int; let height: Int; let outputScale: Double?; let segments: [Segment] }
let edit = try JSONDecoder().decode(Edit.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
let composition = AVMutableComposition()
let video = composition.addMutableTrack(withMediaType:.video,preferredTrackID:kCMPersistentTrackID_Invalid)!
var cursor = CMTime.zero
for segment in edit.segments {
  let source = AVURLAsset(url:URL(fileURLWithPath:segment.file))
  let track = source.tracks(withMediaType:.video).first!
  guard track.naturalSize.width >= CGFloat(edit.width) + (edit.cropLeft ?? 0),track.naturalSize.height >= CGFloat(edit.height)+edit.cropTop else { fatalError("Source must be native resolution; upscaling is not allowed") }
  let range = CMTimeRange(start:CMTime(seconds:segment.start,preferredTimescale:600),duration:CMTime(seconds:segment.duration,preferredTimescale:600))
  try video.insertTimeRange(range,of:track,at:cursor)
  cursor = CMTimeAdd(cursor,range.duration)
}
let scale = edit.outputScale ?? 1
guard scale > 0, scale <= 1 else { fatalError("Output scale must not upscale the source") }
let layer = AVMutableVideoCompositionLayerInstruction(assetTrack:video)
layer.setTransform(CGAffineTransform(a:scale,b:0,c:0,d:scale,tx:-(edit.cropLeft ?? 0)*scale,ty:-edit.cropTop*scale),at:.zero)
let instruction = AVMutableVideoCompositionInstruction()
instruction.timeRange = CMTimeRange(start:.zero,duration:cursor);instruction.layerInstructions = [layer]
let movie = AVMutableVideoComposition()
movie.renderSize = CGSize(width:Double(edit.width)*scale,height:Double(edit.height)*scale)
movie.frameDuration = CMTime(value:1,timescale:30);movie.instructions = [instruction]
let output = URL(fileURLWithPath:CommandLine.arguments[2])
try? FileManager.default.removeItem(at:output)
let exporter = AVAssetExportSession(asset:composition,presetName:AVAssetExportPresetHighestQuality)!
exporter.outputURL=output;exporter.outputFileType = .mp4;exporter.videoComposition=movie;exporter.shouldOptimizeForNetworkUse=true
let done=DispatchSemaphore(value:0)
exporter.exportAsynchronously {done.signal()};done.wait()
guard exporter.status == .completed else {fatalError(exporter.error?.localizedDescription ?? "Export failed")}
let final=AVURLAsset(url:output)
let finalTrack=final.tracks(withMediaType:.video).first!
print("Encoded \(finalTrack.naturalSize), \(finalTrack.nominalFrameRate)fps, \(CMTimeGetSeconds(final.duration))s")
// The poster comes from the finished film, so it has exactly the same framing.
let generator=AVAssetImageGenerator(asset:final);generator.appliesPreferredTrackTransform=true
let image=try generator.copyCGImage(at:CMTime(seconds:0.2,preferredTimescale:600),actualTime:nil)
try NSBitmapImageRep(cgImage:image).representation(using:.jpeg,properties:[.compressionFactor:0.94])!.write(to:URL(fileURLWithPath:CommandLine.arguments[3]))
