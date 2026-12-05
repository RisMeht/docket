import ImageIO
import SwiftUI

extension Color {
    init(hex: String?, fallback: Color = .gray) {
        guard let hex, hex.hasPrefix("#"), hex.count == 7, let n = Int(hex.dropFirst(), radix: 16) else { self = fallback; return }
        self.init(.sRGB, red: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255)
    }
}

/// Docket's themes (src/styles/themes.css): accent and sky, light then dark.
struct Theme: Equatable {
    var scene: String
    var accentLight: String
    var accentDark: String
    var skyLight: String
    var skyDark: String
    var christmas: Bool
    var forced: ColorScheme?

    private static let scenes: [String: (String, String, String, String)] = [
        "bloom": ("#5856d6", "#ece8fb", "#aeabff", "#0d0b1d"), "tide": ("#0e7586", "#e3f3f5", "#72d2de", "#04121a"),
        "daybreak": ("#c04f2b", "#fbeee6", "#ffae8c", "#170a0c"), "meadow": ("#3b7a37", "#eef4e6", "#a3d993", "#08110b"),
        "prism": ("#7a4bd8", "#f1eef8", "#c6a9ff", "#0b0b16"), "orchid": ("#b0347a", "#f8eaf3", "#f4a6cf", "#170a17"),
        "silk": ("#6a4cc8", "#ecefff", "#bba5ff", "#0b0b1c"), "sandstone": ("#a15330", "#f7e4d3", "#f1b791", "#140e1e"),
        "ripple": ("#2f5fc6", "#e6eefc", "#94b4ff", "#060b18"), "horizon": ("#2d6aa3", "#cfe0f3", "#90c2ef", "#060a18"),
        "alpenglow": ("#ad4268", "#f3dcd8", "#f5a7c3", "#0c0c1e"), "borealis": ("#0d7563", "#e8f2f4", "#72e0c2", "#03060e"),
        "frost": ("#376aa2", "#e9f1f8", "#accaf0", "#060c18"), "pearl": ("#3a6cd4", "#f6f6f8", "#9fbcff", "#131316"),
        "graphite": ("#3c3f46", "#e8e9ec", "#d9dbe0", "#0b0b0d"), "village": ("#c0392b", "#e9eef6", "#f87171", "#0b1020"),
    ]
    private static let legacy = ["paper": "pearl", "linen": "pearl", "porcelain": "pearl", "dunes": "sandstone", "ridgeline": "alpenglow", "tidal": "tide", "ocean": "horizon", "alpine": "alpenglow", "rain": "ripple", "forest": "meadow", "aurora": "borealis", "sunset": "daybreak", "garden": "meadow", "sakura": "bloom", "reef": "tide", "beach": "daybreak", "dino": "meadow"]

    /// Christmas mode: on by default Dec 1 to Jan 4.
    static func season(_ date: Date = .now) -> Bool {
        let c = Calendar.current.dateComponents([.month, .day], from: date)
        return c.month == 12 || (c.month == 1 && c.day! <= 4)
    }

    init(look: Look?, prefs: RewardsPrefs?) {
        christmas = Self.season() && prefs?.xmas != false
        var id = look?.scene.map { Self.legacy[$0] ?? $0 } ?? "bloom"
        if Self.scenes[id] == nil { id = "bloom" }
        if christmas && prefs?.xmasScene != false { id = "village" }
        let s = Self.scenes[id]!
        scene = id
        let custom = look?.accent.flatMap { $0.hasPrefix("#") && $0.count == 7 ? $0 : nil }
        accentLight = custom ?? s.0
        accentDark = custom ?? s.2
        skyLight = s.1
        skyDark = s.3
        forced = (look?.auto == true) ? nil : look?.theme == "dark" ? .dark : look?.theme == "light" ? .light : nil
    }

    func accent(_ scheme: ColorScheme) -> Color { Color(hex: scheme == .dark ? accentDark : accentLight) }

    /// Text on a filled accent: white on deep colours, near-black on light ones.
    func onAccent(_ scheme: ColorScheme) -> Color {
        let hex = scheme == .dark ? accentDark : accentLight
        let n = Int(hex.dropFirst(), radix: 16) ?? 0
        let c = [n >> 16 & 255, n >> 8 & 255, n & 255].map { v -> Double in
            let s = Double(v) / 255
            return s <= 0.03928 ? s / 12.92 : pow((s + 0.055) / 1.055, 2.4)
        }
        let lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
        return lum > 0.18 ? Color(hex: "#0b0f19") : .white
    }
}

extension EnvironmentValues {
    @Entry var theme = Theme(look: nil, prefs: nil)
}

/// Downloads each wallpaper once, downsampled to the screen, and keeps it on disk.
actor WallpaperCache {
    static let shared = WallpaperCache()
    private var memory: [String: CGImage] = [:]

    func image(_ name: String, maxPixel: Int) async -> CGImage? {
        if let hit = memory[name] { return hit }
        let file = URL.cachesDirectory.appending(path: name)
        if !FileManager.default.fileExists(atPath: file.path) {
            let url = docketURL.appending(path: "themes/\(name)")
            guard let (data, response) = try? await URLSession.shared.data(from: url), (response as? HTTPURLResponse)?.statusCode == 200 else { return nil }
            try? data.write(to: file, options: .atomic)
        }
        let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: maxPixel, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceShouldCacheImmediately: true]
        guard let source = CGImageSourceCreateWithURL(file as CFURL, nil), let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        memory = memory.filter { $0.key.hasPrefix(name.split(separator: "-")[0]) }
        memory[name] = image
        return image
    }
}

/// The student's wallpaper behind a screen, with a soft veil so titles stay readable.
struct Wallpaper: View {
    @Environment(\.theme) private var theme
    @Environment(\.colorScheme) private var scheme
    @State private var image: CGImage?

    private var name: String { "\(theme.scene)-\(scheme == .dark ? "dark" : "light").webp" }

    var body: some View {
        let veil: Color = scheme == .dark ? .black : .white
        Color(hex: scheme == .dark ? theme.skyDark : theme.skyLight)
            .overlay {
                if let image {
                    // The village sits right of centre, as on the web (82% across).
                    Image(decorative: image, scale: 1).resizable().scaledToFill()
                        .transition(.opacity)
                }
            }
            .overlay {
                LinearGradient(colors: [veil.opacity(0.55), veil.opacity(0.2), veil.opacity(0.1)], startPoint: .top, endPoint: .center)
            }
            .clipped()
            .ignoresSafeArea()
            .accessibilityHidden(true)
            .task(id: name) {
                let loaded = await WallpaperCache.shared.image(name, maxPixel: 2600)
                withAnimation(.smooth) { image = loaded }
            }
    }
}
