// Extract only non-personal controls from the supplied Canvas recording.
// Full frames, account details, integration lists and the real token are never exported.
import AVFoundation
import ImageIO
import CoreGraphics
let asset = AVURLAsset(url: URL(fileURLWithPath: CommandLine.arguments[1]))
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
let clips: [(String, Double, CGRect)] = [
  ("new-token", 15, CGRect(x: 800, y: 1435, width: 390, height: 110)),
  ("purpose", 19, CGRect(x: 850, y: 1020, width: 1460, height: 155)),
  ("expiration-date", 19, CGRect(x: 850, y: 1180, width: 720, height: 210)),
  ("expiration-time", 34, CGRect(x: 1600, y: 1160, width: 720, height: 160)),
  ("generate", 34, CGRect(x: 2040, y: 1470, width: 295, height: 100))
]
for (name, seconds, rect) in clips {
  let frame = try generator.copyCGImage(at: CMTime(seconds: seconds, preferredTimescale: 600), actualTime: nil)
  guard frame.width == 3164 && frame.height == 2070 else { fatalError("Unexpected recording dimensions; review crops before export") }
  let crop = frame.cropping(to: rect)!
  let url = URL(fileURLWithPath: "public/help/canvas/\(name).png")
  let output = CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil)!
  CGImageDestinationAddImage(output, crop, nil)
  guard CGImageDestinationFinalize(output) else { fatalError("Could not save crop") }
}
print("Exported five isolated Canvas controls. No account or token frame was used.")
