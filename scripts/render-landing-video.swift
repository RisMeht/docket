// Rebuild on macOS: swift scripts/render-landing-video.swift
// A silent product film composed from Docket's own sample-workspace captures.
import AVFoundation
import AppKit
import CoreVideo
import ImageIO

let width = 1280, height = 820, fps = 30
let shotSeconds = 6.0, fadeSeconds = 0.85
let files = ["today", "calendar", "inbox", "turn-in"]
let images: [CGImage] = files.map { name in
  let url = URL(fileURLWithPath: "public/landing/\(name).jpg")
  let source = CGImageSourceCreateWithURL(url as CFURL, nil)!
  return CGImageSourceCreateImageAtIndex(source, 0, nil)!
}
let output = URL(fileURLWithPath: "public/landing/docket-tour.mp4")
try? FileManager.default.removeItem(at: output)
let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 900_000, AVVideoExpectedSourceFrameRateKey: fps, AVVideoMaxKeyFrameIntervalKey: fps * 2, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]
])
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
  kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
  kCVPixelBufferCGImageCompatibilityKey as String: true, kCVPixelBufferCGBitmapContextCompatibilityKey as String: true
])
writer.add(input)
guard writer.startWriting() else { fatalError(writer.error?.localizedDescription ?? "Could not start encoder") }
writer.startSession(atSourceTime: .zero)
let duration = shotSeconds * Double(images.count)
func ease(_ t: Double) -> Double { let x = min(1, max(0, t)); return x * x * (3 - 2 * x) }
func draw(_ image: CGImage, _ context: CGContext, progress: Double, alpha: Double) {
  context.saveGState()
  context.setAlpha(alpha)
  // Restrained camera drift; the interface remains readable throughout.
  let zoom = 1 + 0.012 * ease(progress)
  let w = Double(width) * zoom, h = Double(height) * zoom
  context.draw(image, in: CGRect(x: (Double(width) - w) / 2, y: (Double(height) - h) / 2, width: w, height: h))
  context.restoreGState()
}
for frame in 0..<Int(duration * Double(fps)) {
  while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.002) }
  autoreleasepool {
    let time = Double(frame) / Double(fps)
    let index = min(images.count - 1, Int(time / shotSeconds))
    let local = time - Double(index) * shotSeconds
    var pixel: CVPixelBuffer?
    guard let pool = adaptor.pixelBufferPool else { fatalError(writer.error?.localizedDescription ?? "No video buffer pool") }
    CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pixel)
    let buffer = pixel!
    CVPixelBufferLockBaseAddress(buffer, [])
    let context = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
    context.interpolationQuality = .high
    if index > 0 && local < fadeSeconds {
      draw(images[index - 1], context, progress: 1, alpha: 1)
      draw(images[index], context, progress: local / shotSeconds, alpha: ease(local / fadeSeconds))
    } else {
      draw(images[index], context, progress: local / shotSeconds, alpha: 1)
    }
    if time > duration - fadeSeconds {
      draw(images[0], context, progress: 0, alpha: ease((time - duration + fadeSeconds) / fadeSeconds))
    }
    CVPixelBufferUnlockBaseAddress(buffer, [])
    if !adaptor.append(buffer, withPresentationTime: CMTime(value: Int64(frame), timescale: Int32(fps))) { fatalError("Could not append video frame") }
  }
}
input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
guard writer.status == .completed else { fatalError(writer.error?.localizedDescription ?? "Video encoding failed") }
let size = (try FileManager.default.attributesOfItem(atPath: output.path)[.size] as! NSNumber).intValue
print("Encoded \(Int(duration))s silent Docket tour, \(width)×\(height), \(fps) fps, \(size) bytes")
