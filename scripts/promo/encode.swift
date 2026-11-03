// Joins render.mjs frames and music.py's track into an MP4 (H.264 + AAC).
//
//   swift scripts/promo/encode.swift <frames-folder> <music.wav> <out.mp4> <width> <bitrate> [poster.jpg poster-second]
//
// AUDIO_BITRATE (default 192000) sets the AAC rate, up to 320000 (the most AAC takes).
import AVFoundation
import AppKit

let args = CommandLine.arguments
let folder = URL(fileURLWithPath: args[1]), music = URL(fileURLWithPath: args[2]), output = URL(fileURLWithPath: args[3])
let width = Int(args[4])!, bitrate = Int(args[5])!
let fps: Int32 = 30
// Frames named 00012-0.jpg, 00012-1.jpg… are sub-frames of one frame
// (render.mjs --sub): they're averaged into motion blur.
let all = try FileManager.default.contentsOfDirectory(atPath: folder.path).filter { $0.hasSuffix(".jpg") && !$0.hasPrefix("at-") }.sorted()
let files: [[String]] = Dictionary(grouping: all) { String($0.split(separator: "-").first ?? Substring($0)).replacingOccurrences(of: ".jpg", with: "") }
  .sorted { $0.key < $1.key }.map { $0.value.sorted() }
let first = NSImage(contentsOf: folder.appendingPathComponent(files[0][0]))!
let height = Int(Double(width) * first.size.height / first.size.width) & ~1

try? FileManager.default.removeItem(at: output)
let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: bitrate, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 60],
])
video.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB, kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
])
let audio = AVAssetWriterInput(mediaType: .audio, outputSettings: [
  AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: Int(ProcessInfo.processInfo.environment["AUDIO_BITRATE"] ?? "") ?? 192_000,
])
audio.expectsMediaDataInRealTime = false
writer.add(video)
writer.add(audio)

let soundtrack = AVURLAsset(url: music)
let reader = try AVAssetReader(asset: soundtrack)
let track = soundtrack.tracks(withMediaType: .audio)[0]
let pcm = AVAssetReaderTrackOutput(track: track, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false])
reader.add(pcm)
reader.startReading()

guard writer.startWriting() else { fatalError(writer.error?.localizedDescription ?? "Encoder unavailable") }
writer.startSession(atSourceTime: .zero)

func buffer(_ group: [String]) -> CVPixelBuffer {
  var pb: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pb)
  let buf = pb!
  CVPixelBufferLockBaseAddress(buf, [])
  let ctx = CGContext(data: CVPixelBufferGetBaseAddress(buf), width: width, height: height, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buf), space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
  ctx.interpolationQuality = .high
  // A running average: the k-th sub-frame goes on at 1/k opacity.
  for (k, file) in group.enumerated() {
    let src = CGImageSourceCreateWithURL(folder.appendingPathComponent(file) as CFURL, nil)!
    ctx.setAlpha(1 / CGFloat(k + 1))
    ctx.draw(CGImageSourceCreateImageAtIndex(src, 0, nil)!, in: CGRect(x: 0, y: 0, width: width, height: height))
  }
  CVPixelBufferUnlockBaseAddress(buf, [])
  return buf
}

let group = DispatchGroup()
let videoQueue = DispatchQueue(label: "video"), audioQueue = DispatchQueue(label: "audio")
var index = 0
group.enter()
video.requestMediaDataWhenReady(on: videoQueue) {
  while video.isReadyForMoreMediaData {
    if index >= files.count { video.markAsFinished(); group.leave(); return }
    autoreleasepool {
      adaptor.append(buffer(files[index]), withPresentationTime: CMTime(value: CMTimeValue(index), timescale: fps))
    }
    index += 1
  }
}
group.enter()
audio.requestMediaDataWhenReady(on: audioQueue) {
  while audio.isReadyForMoreMediaData {
    guard let sample = pcm.copyNextSampleBuffer() else { audio.markAsFinished(); group.leave(); return }
    audio.append(sample)
  }
}
group.wait()
let finished = DispatchSemaphore(value: 0)
writer.finishWriting { finished.signal() }
finished.wait()
if writer.status != .completed { fatalError(writer.error?.localizedDescription ?? "Encoding failed") }
let size = (try FileManager.default.attributesOfItem(atPath: output.path)[.size] as! Int) / 1_000_000
print("wrote \(output.lastPathComponent): \(width)x\(height), \(files.count) frames, \(size) MB")

if args.count > 7 {
  let frame = files[min(files.count - 1, Int(Double(args[7])! * Double(fps)))][0]
  let image = NSImage(contentsOf: folder.appendingPathComponent(frame))!
  let rep = NSBitmapImageRep(data: image.tiffRepresentation!)!
  try rep.representation(using: .jpeg, properties: [.compressionFactor: 0.82])!.write(to: URL(fileURLWithPath: args[6]))
  print("wrote poster from", frame)
}
