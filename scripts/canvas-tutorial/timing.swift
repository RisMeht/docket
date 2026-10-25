import AVFoundation
import Foundation
var start=0.0
var scenes:[[String:Double]]=[]
let words = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: "scripts/canvas-tutorial/narration.json"))) as! [String]
for i in words.indices {
 let asset=AVURLAsset(url:URL(fileURLWithPath:".taste-skill/tutorial/audio-\(i).aiff"))
 let duration=max(5.0,CMTimeGetSeconds(asset.duration)+1.0)
 scenes.append(["start":start,"duration":duration]);start+=duration
}
try JSONSerialization.data(withJSONObject:scenes,options:.prettyPrinted).write(to:URL(fileURLWithPath:".taste-skill/tutorial/timing.json"))
print("Tutorial duration: \(start)")
