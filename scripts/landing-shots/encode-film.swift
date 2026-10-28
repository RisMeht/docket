// Encodes frames from record-film.mjs into the landing MP4s and poster.
// Every output frame is the newest real compositor frame at that moment:
// no blending, no redrawing, and never larger than the source.
// swift scripts/landing-shots/encode-film.swift <frames-folder> <out.mp4> <scale 0-1> [poster.jpg]
import AVFoundation
import AppKit
import CoreVideo
import ImageIO

struct Frame: Decodable { let file: String; let time: Double }
/// A camera move: from `at` (seconds) over `dur`, ease to center (x, y) in
/// CSS pixels of the 1440x900 page at zoom `z` (1 = the whole window).
struct Shot: Decodable { let at: Double; let dur: Double; let x: Double; let y: Double; let z: Double }
struct Manifest: Decodable { let frames: [Frame]; let camera: [Shot]?; let cssWidth: Double? }
let args = CommandLine.arguments
let folder = URL(fileURLWithPath: args[1]), output = URL(fileURLWithPath: args[2])
let scale = Double(args[3])!
guard scale > 0, scale <= 1 else { fatalError("Scale must not upscale") }
let manifest = try JSONDecoder().decode(Manifest.self, from: Data(contentsOf: folder.appendingPathComponent("manifest.json")))
let frames = manifest.frames
let shots = manifest.camera ?? []
func load(_ i: Int) -> CGImage {
  let src = CGImageSourceCreateWithURL(folder.appendingPathComponent(frames[i].file) as CFURL, nil)!
  return CGImageSourceCreateImageAtIndex(src, 0, nil)!
}
let first = load(0)
let width = Int(Double(first.width) * scale) & ~1, height = Int(Double(first.height) * scale) & ~1
let fps = shots.isEmpty ? 30.0 : 60.0
try? FileManager.default.removeItem(at: output)
let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: shots.isEmpty ? (width >= 2000 ? 2_900_000 : 1_600_000) : (width >= 2000 ? 4_000_000 : 1_500_000), AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 60],
])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB, kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
])
writer.add(input)
guard writer.startWriting() else { fatalError(writer.error?.localizedDescription ?? "Encoder unavailable") }
writer.startSession(atSourceTime: .zero)

func ease(_ t: Double) -> Double { t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2 }
/// Where the camera is at time t: each shot eases from the previous state.
func cameraAt(_ t: Double) -> (Double, Double, Double) {
  var state = (720.0, 450.0, 1.0)
  for s in shots {
    if t <= s.at { break }
    let k = s.dur <= 0 ? 1 : ease(min(1, (t - s.at) / s.dur))
    state = (state.0 + (s.x - state.0) * k, state.1 + (s.y - state.1) * k, state.2 + (s.z - state.2) * k)
  }
  return state
}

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
  if shots.isEmpty {
    ctx.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
  } else {
    let (cx, cy, z) = cameraAt(t)
    let px = Double(image.width) / (manifest.cssWidth ?? 1440)
    let cw = Double(image.width) / z, ch = Double(image.height) / z
    let x0 = min(max(cx * px - cw / 2, 0), Double(image.width) - cw)
    let y0 = min(max(cy * px - ch / 2, 0), Double(image.height) - ch)
    let crop = image.cropping(to: CGRect(x: x0.rounded(), y: y0.rounded(), width: cw.rounded(), height: ch.rounded()))!
    ctx.draw(crop, in: CGRect(x: 0, y: 0, width: width, height: height))
  }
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
