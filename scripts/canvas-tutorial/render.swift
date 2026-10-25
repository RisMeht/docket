import AVFoundation
import AppKit
import CoreVideo
import ImageIO
let root=".taste-skill/tutorial/"
let timing=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:root+"timing.json"))) as! [[String:Double]]
let targets=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:root+"targets.json"))) as! [[String:Double]]
let frames=(0..<timing.count).map { i -> CGImage in let s=CGImageSourceCreateWithURL(URL(fileURLWithPath:root+"frame-\(i).png") as CFURL,nil)!;return CGImageSourceCreateImageAtIndex(s,0,nil)! }
let dest=URL(fileURLWithPath:root+"silent.mp4");try? FileManager.default.removeItem(at:dest)
let writer=try AVAssetWriter(outputURL:dest,fileType:.mp4)
let input=AVAssetWriterInput(mediaType:.video,outputSettings:[AVVideoCodecKey:AVVideoCodecType.h264,AVVideoWidthKey:1280,AVVideoHeightKey:800,AVVideoCompressionPropertiesKey:[AVVideoAverageBitRateKey:1200000,AVVideoMaxKeyFrameIntervalKey:50]])
let adaptor=AVAssetWriterInputPixelBufferAdaptor(assetWriterInput:input,sourcePixelBufferAttributes:[kCVPixelBufferPixelFormatTypeKey as String:kCVPixelFormatType_32ARGB,kCVPixelBufferWidthKey as String:1280,kCVPixelBufferHeightKey as String:800,kCVPixelBufferCGImageCompatibilityKey as String:true,kCVPixelBufferCGBitmapContextCompatibilityKey as String:true])
writer.add(input);writer.startWriting();writer.startSession(atSourceTime:.zero)
let fps=20.0
let total=timing.last!["start"]!+timing.last!["duration"]!
let count=Int(ceil(total*fps))
for f in 0..<count {
 while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval:0.002) }
 autoreleasepool {
  let sec=Double(f)/fps
  let index=timing.lastIndex(where:{$0["start"]!<=sec}) ?? 0
  let t=(sec-timing[index]["start"]!)/timing[index]["duration"]!
  var pixel:CVPixelBuffer?;CVPixelBufferPoolCreatePixelBuffer(nil,adaptor.pixelBufferPool!,&pixel)
  let pb=pixel!;CVPixelBufferLockBaseAddress(pb,[])
  let ctx=CGContext(data:CVPixelBufferGetBaseAddress(pb),width:1280,height:800,bitsPerComponent:8,bytesPerRow:CVPixelBufferGetBytesPerRow(pb),space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.noneSkipFirst.rawValue)!
  ctx.draw(frames[index],in:CGRect(x:0,y:0,width:1280,height:800))
  // Browser-space callout position, moving only the cursor, not the screen.
  let target=targets[index];let endX=target["x"]!+target["width"]!*0.72;let endY=800-(target["y"]!+target["height"]!*0.65)
  let progress=min(1,max(0,(t-0.12)/0.28));let ease=1-pow(1-progress,3)
  let x=1000+(endX-1000)*ease;let y=170+(endY-170)*ease
  if t>0.06 {
   ctx.saveGState();ctx.translateBy(x:x,y:y);ctx.setFillColor(NSColor.black.cgColor);ctx.setStrokeColor(NSColor.white.cgColor);ctx.setLineWidth(2)
   ctx.move(to:.zero);ctx.addLine(to:CGPoint(x:0,y:-30));ctx.addLine(to:CGPoint(x:8,y:-23));ctx.addLine(to:CGPoint(x:15,y:-37));ctx.addLine(to:CGPoint(x:21,y:-34));ctx.addLine(to:CGPoint(x:14,y:-20));ctx.addLine(to:CGPoint(x:25,y:-20));ctx.closePath();ctx.drawPath(using:.fillStroke);ctx.restoreGState()
  }
  if t>0.5 && t<0.62 { let v=(t-0.5)/0.12;ctx.setStrokeColor(NSColor(calibratedRed:0.1,green:0.45,blue:0.76,alpha:1-v).cgColor);ctx.setLineWidth(3);let r=12+v*20;ctx.strokeEllipse(in:CGRect(x:endX-r,y:endY-r,width:2*r,height:2*r)) }
  CVPixelBufferUnlockBaseAddress(pb,[])
  adaptor.append(pb,withPresentationTime:CMTime(value:Int64(f),timescale:20))
 }
}
input.markAsFinished();let sem=DispatchSemaphore(value:0);writer.finishWriting{sem.signal()};sem.wait()
if writer.status != .completed { fatalError(writer.error!.localizedDescription) }
let composition=AVMutableComposition();let video=AVURLAsset(url:dest)
let videoTrack=composition.addMutableTrack(withMediaType:.video,preferredTrackID:kCMPersistentTrackID_Invalid)!
try videoTrack.insertTimeRange(CMTimeRange(start:.zero,duration:video.duration),of:video.tracks(withMediaType:.video)[0],at:.zero)
let audioTrack=composition.addMutableTrack(withMediaType:.audio,preferredTrackID:kCMPersistentTrackID_Invalid)!
for i in 0..<timing.count { let asset=AVURLAsset(url:URL(fileURLWithPath:root+"audio-\(i).aiff"));try audioTrack.insertTimeRange(CMTimeRange(start:.zero,duration:asset.duration),of:asset.tracks(withMediaType:.audio)[0],at:CMTime(seconds:timing[i]["start"]!,preferredTimescale:600)) }
let output=URL(fileURLWithPath:"public/help/canvas-connect.mp4");try? FileManager.default.removeItem(at:output)
let exporter=AVAssetExportSession(asset:composition,presetName:AVAssetExportPresetHighestQuality)!
exporter.outputURL=output;exporter.outputFileType = .mp4;exporter.shouldOptimizeForNetworkUse=true
let exp=DispatchSemaphore(value:0);exporter.exportAsynchronously{exp.signal()};exp.wait()
if exporter.status != .completed { fatalError(exporter.error!.localizedDescription) }
print("Rendered narrated tutorial: \(total) seconds")
