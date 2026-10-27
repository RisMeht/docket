// Encode frames captured from the real Docket app by the browser tool.
// swift scripts/encode-app-recording.swift <capture-folder> <output.mp4>
// Capture folder: manifest.json {frames:[{file,time}],clicks:[{x,y,time}],duration}.
// No UI is redrawn: only faithful cursor annotation and temporal interpolation.
import AVFoundation
import AppKit
import CoreVideo
import ImageIO

struct Frame: Decodable { let file: String; let time: Double }
struct Click: Decodable { let x: Double; let y: Double; let time: Double }
struct Recording: Decodable { let frames: [Frame]; let clicks: [Click]; let duration: Double }
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
let output = URL(fileURLWithPath: CommandLine.arguments[2])
let recording = try JSONDecoder().decode(Recording.self, from: Data(contentsOf: folder.appendingPathComponent("manifest.json")))
func load(_ index: Int) -> CGImage {
  let source = CGImageSourceCreateWithURL(folder.appendingPathComponent(recording.frames[index].file) as CFURL, nil)!
  return CGImageSourceCreateImageAtIndex(source, 0, nil)!
}
let first = load(0)
let width = first.width + first.width % 2, height = first.height + first.height % 2, fps = 30
try? FileManager.default.removeItem(at: output)
let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 6_000_000, AVVideoExpectedSourceFrameRateKey: fps, AVVideoMaxKeyFrameIntervalKey: fps * 2, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]])
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB, kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height, kCVPixelBufferCGImageCompatibilityKey as String: true, kCVPixelBufferCGBitmapContextCompatibilityKey as String: true])
writer.add(input)
guard writer.startWriting() else { fatalError(writer.error?.localizedDescription ?? "Encoder unavailable") }
writer.startSession(atSourceTime: .zero)
func ease(_ value: Double) -> Double { let x = min(1, max(0, value)); return 1 - pow(1 - x, 3) }
func drawImage(_ image: CGImage, _ context: CGContext, alpha: Double = 1) {
  context.saveGState(); context.setAlpha(alpha)
  context.draw(image, in: CGRect(x:0,y:0,width:width,height:height))
  context.restoreGState()
}
func cursor(_ t: Double, _ context: CGContext) {
  var previous = CGPoint(x: Double(width) * 0.62, y: Double(height) * 0.52)
  var point = previous
  for click in recording.clicks {
    let target = CGPoint(x:click.x,y:click.y)
    if t < click.time {
      let p = ease((t - click.time + 0.85) / 0.85)
      point = CGPoint(x:previous.x+(target.x-previous.x)*p,y:previous.y+(target.y-previous.y)*p)
      break
    }
    previous = target; point = target
  }
  context.saveGState()
  context.translateBy(x: 0, y: CGFloat(height)); context.scaleBy(x: 1, y: -1)
  for click in recording.clicks where t >= click.time && t < click.time + 0.45 {
    let p = (t-click.time)/0.45, radius=10+20*p
    context.setStrokeColor(NSColor(calibratedRed:0.22,green:0.48,blue:0.85,alpha:0.5*(1-p)).cgColor)
    context.setLineWidth(2); context.strokeEllipse(in:CGRect(x:click.x-radius,y:click.y-radius,width:radius*2,height:radius*2))
  }
  context.translateBy(x:point.x,y:point.y)
  let path=CGMutablePath(); path.move(to:CGPoint(x:0,y:0)); path.addLine(to:CGPoint(x:0,y:22)); path.addLine(to:CGPoint(x:6,y:17)); path.addLine(to:CGPoint(x:11,y:26)); path.addLine(to:CGPoint(x:15,y:24)); path.addLine(to:CGPoint(x:10,y:15)); path.addLine(to:CGPoint(x:19,y:15)); path.closeSubpath()
  context.addPath(path); context.setFillColor(NSColor(calibratedWhite:0.12,alpha:1).cgColor); context.setStrokeColor(NSColor.white.cgColor); context.setLineWidth(1.8); context.drawPath(using:.fillStroke)
  context.restoreGState()
}
var index=0, current=first, next=load(1)
for frame in 0..<Int(recording.duration * Double(fps)) {
  while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval:0.002) }
  autoreleasepool {
    let t=Double(frame)/Double(fps)
    while index+1 < recording.frames.count-1 && recording.frames[index+1].time <= t { index+=1; current=next; next=load(index+1) }
    var pixel: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil,adaptor.pixelBufferPool!,&pixel)
    let buffer=pixel!; CVPixelBufferLockBaseAddress(buffer,[])
    let context=CGContext(data:CVPixelBufferGetBaseAddress(buffer),width:width,height:height,bitsPerComponent:8,bytesPerRow:CVPixelBufferGetBytesPerRow(buffer),space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.noneSkipFirst.rawValue)!
    context.interpolationQuality = .high
    drawImage(current,context)
    let span=recording.frames[index+1].time-recording.frames[index].time
    let blend=min(1,max(0,(t-recording.frames[index].time)/max(0.001,span)))
    drawImage(next,context,alpha:blend)
    cursor(t,context)
    // Return to the opening frame during the final half-second, without a hard cut.
    if t > recording.duration-0.5 { drawImage(first,context,alpha:ease((t-recording.duration+0.5)/0.5)) }
    CVPixelBufferUnlockBaseAddress(buffer,[])
    guard adaptor.append(buffer,withPresentationTime:CMTime(value:Int64(frame),timescale:Int32(fps))) else { fatalError(writer.error?.localizedDescription ?? "Frame failed") }
  }
}
input.markAsFinished()
let done=DispatchSemaphore(value:0)
writer.finishWriting{done.signal()}; done.wait()
guard writer.status == .completed else { fatalError(writer.error?.localizedDescription ?? "Encode failed") }
print("Encoded real app recording: \(width)x\(height), \(recording.duration)s, \(recording.frames.count) captured frames → 30fps MP4")
