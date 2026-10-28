// Encodes frames from record-film.mjs into the landing MP4s and poster.
// Every output frame is the newest real compositor frame at that moment:
// no blending, no redrawing, and never larger than the source.
// swift scripts/landing-shots/encode-film.swift <frames-folder> <out.mp4> <scale 0-1> [poster.jpg]
import AVFoundation
import AppKit
import CoreVideo
import ImageIO

struct Frame: Decodable { let file: String; let time: Double }
struct Manifest: Decodable { let frames: [Frame] }
let args = CommandLine.arguments
let folder = URL(fileURLWithPath: args[1]), output = URL(fileURLWithPath: args[2])
let scale = Double(args[3])!
guard scale > 0, scale <= 1 else { fatalError("Scale must not upscale") }
let frames = try JSONDecoder().decode(Manifest.self, from: Data(contentsOf: folder.appendingPathComponent("manifest.json"))).frames
func load(_ i: Int) -> CGImage {
  let src = CGImageSourceCreateWithURL(folder.appendingPathComponent(frames[i].file) as CFURL, nil)!
  return CGImageSourceCreateImageAtIndex(src, 0, nil)!
}
let first = load(0)
let width = Int(Double(first.width) * scale) & ~1, height = Int(Double(first.height) * scale) & ~1
let fps = 30.0
try? FileManager.default.removeItem(at: output)
let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: scale < 1 ? 1_600_000 : 2_900_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 60],
])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB, kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
])
writer.add(input)
guard writer.startWriting() else { fatalError(writer.error?.localizedDescription ?? "Encoder unavailable") }
writer.startSession(atSourceTime: .zero)

let duration = frames.last!.time
let count = Int(duration * fps)
var source = 0, cached = -1
var image = first
for i in 0..<count {
  let t = Double(i) / fps
  while source + 1 < frames.count && frames[source + 1].time <= t { source += 1 }
  if source != cached { image = load(source); cached = source }
  while !input.isReadyForMoreMediaData { usleep(2000) }
  var buffer: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer)
  CVPixelBufferLockBaseAddress(buffer!, [])
  let ctx = CGContext(data: CVPixelBufferGetBaseAddress(buffer!), width: width, height: height, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer!), space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
  ctx.interpolationQuality = .high
  ctx.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
  CVPixelBufferUnlockBaseAddress(buffer!, [])
  adaptor.append(buffer!, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: CMTimeScale(fps)))
}
input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
if writer.status != .completed { fatalError(writer.error?.localizedDescription ?? "Encoding failed") }
if args.count > 4 {
  let rep = NSBitmapImageRep(cgImage: first)
  try rep.representation(using: .jpeg, properties: [.compressionFactor: 0.86])!.write(to: URL(fileURLWithPath: args[4]))
}
print("\(output.lastPathComponent): \(width)x\(height), \(count) frames, \(String(format: "%.1f", duration))s")
