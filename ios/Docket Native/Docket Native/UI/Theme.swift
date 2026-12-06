import SwiftUI

extension Color {
    init(hex: String?, fallback: Color = .gray) {
        guard let hex, hex.hasPrefix("#"), hex.count == 7, let n = Int(hex.dropFirst(), radix: 16) else { self = fallback; return }
        self.init(.sRGB, red: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255)
    }
}

/// One of Docket's four looks. Every screen reads it from the environment.
/// All text pairs were checked at 4.5:1 or better against the wallpaper,
/// glass over it, and the tile fills.
struct Theme: Equatable, Identifiable {
    enum ID: String, CaseIterable { case bloom, paper, night, christmas }

    let id: ID
    let name: String
    let scheme: ColorScheme
    /// 3x3 mesh, row by row.
    let mesh: [Color]
    var accent: Color
    /// Text on a filled accent.
    var onAccent: Color
    let ink: Color
    let secondaryInk: Color
    /// Flat pastel fills for content tiles.
    let tiles: [Color]
    /// The flat surface long lists sit on.
    let surface: Color
    let hairline: Color
    /// A photo wallpaper from the website (public/themes), drawn instead of the mesh.
    var image: String? = nil

    var christmas: Bool { id == .christmas }
    /// Missing and overdue text, dark enough (or light enough) for 4.5:1.
    var danger: Color { scheme == .dark ? Color(hex: "#FF9A90") : Color(hex: "#C9302C") }
    /// The web's --warning (stars, "in 2 days" when close).
    var warning: Color { scheme == .dark ? Color(hex: "#FBBF24") : Color(hex: "#B45309") }
    var success: Color { scheme == .dark ? Color(hex: "#4ADE80") : Color(hex: "#1F7A45") }
    /// The streak number's orange (#c2410c, orange-300 in the dark).
    var flame: Color { scheme == .dark ? Color(hex: "#FDBA74") : Color(hex: "#C2410C") }

    /// The account's own accent from the website's Theme settings.
    func withAccent(_ hex: String?) -> Theme {
        guard let hex, hex.hasPrefix("#"), hex.count == 7 else { return self }
        var t = self
        t.accent = Color(hex: hex)
        t.onAccent = .white
        return t
    }
    /// Pill text fields.
    var field: Color { scheme == .dark ? .white.opacity(0.1) : .white.opacity(0.78) }
    func tile(_ i: Int) -> Color { tiles[i % tiles.count] }

    static func named(_ raw: String) -> Theme {
        switch ID(rawValue: raw) ?? .bloom {
        case .bloom: .bloom
        case .paper: .paper
        case .night: .night
        case .christmas: .christmas
        }
    }

    private static func hexes(_ s: String) -> [Color] { s.split(separator: " ").map { Color(hex: String($0)) } }

    /// The website's Bloom (themes.css): its wallpaper photo, accent #5856d6 and
    /// the web's ink (#37352f) and muted ink (#5f5e5a).
    static let bloom = Theme(
        id: .bloom, name: "Bloom", scheme: .light,
        mesh: hexes("#D5D9FB #ECE6FA #F5E2F2 #DCD8F8 #F1EAFA #EBD8F4 #F3DCE0 #EDE0F4 #D9CCF8"),
        accent: Color(hex: "#5856D6"), onAccent: .white,
        ink: Color(hex: "#37352F"), secondaryInk: Color(hex: "#5F5E5A"),
        tiles: hexes("#D3DBFF #E5D8FF #FFD9E5"),
        surface: .white.opacity(0.62), hairline: .white.opacity(0.7), image: "BloomLight")

    static let paper = Theme(
        id: .paper, name: "Paper", scheme: .light,
        mesh: hexes("#F6EBDA #EFDFC6 #F3E1CC #EAD7BA #FAF3E8 #E8CFB2 #DEC29E #EBD6BB #D9B993"),
        accent: Color(hex: "#7E4F22"), onAccent: .white,
        ink: Color(hex: "#2A1D12"), secondaryInk: Color(hex: "#5A4433"),
        tiles: hexes("#EADBC3 #E2E3C9 #F0D5C6"),
        surface: Color(hex: "#FFFBF4").opacity(0.7), hairline: .white.opacity(0.8))

    static let night = Theme(
        id: .night, name: "Night", scheme: .dark,
        mesh: hexes("#0A0F2E #1A1650 #2B1A5E #10183F #141235 #3A1F5C #0C1233 #3E2148 #6A3220"),
        accent: Color(hex: "#FFAE6B"), onAccent: Color(hex: "#1A0E06"),
        ink: Color(hex: "#F5F2FF"), secondaryInk: Color(hex: "#CDC8EA"),
        tiles: hexes("#26306A #3A2C6B #4E2E2C"),
        surface: .white.opacity(0.07), hairline: .white.opacity(0.14))

    static let christmas = Theme(
        id: .christmas, name: "Christmas", scheme: .dark,
        mesh: hexes("#4A0A14 #6E1220 #3A0A12 #0F3527 #5A0E1A #7D1626 #0B2A1F #134232 #7A4E18"),
        accent: Color(hex: "#F4CB6E"), onAccent: Color(hex: "#2A1A05"),
        ink: Color(hex: "#FFF7F0"), secondaryInk: Color(hex: "#F7E2DD"),
        tiles: hexes("#5E1B26 #1D4A3A #5B4320"),
        surface: .black.opacity(0.16), hairline: .white.opacity(0.16))

    static func == (a: Theme, b: Theme) -> Bool { a.id == b.id }

    /// Christmas season: Dec 1 to Jan 4 (countdown and greetings).
    static func season(_ date: Date = .now) -> Bool {
        let c = Calendar.current.dateComponents([.month, .day], from: date)
        return c.month == 12 || (c.month == 1 && c.day! <= 4)
    }
}

extension EnvironmentValues {
    @Entry var theme = Theme.bloom
}

/// The theme's mesh gradient behind every screen. It drifts very slowly,
/// and holds still with Reduce Motion.
struct Wallpaper: View {
    var grain = false
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Group {
            if let image = theme.image {
                // The website's own wallpaper, cropped to fill like background-size: cover.
                Color.clear.overlay { Image(image).resizable().scaledToFill() }.clipped()
            } else if reduceMotion {
                mesh(0)
            } else {
                // 30fps is plenty for a drift this slow and keeps the GPU free for scrolling.
                TimelineView(.animation(minimumInterval: 1 / 30)) { context in
                    mesh(context.date.timeIntervalSinceReferenceDate)
                }
            }
        }
        .overlay { if grain { FilmGrain() } }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }

    private func mesh(_ t: Double) -> some View {
        let a = sin(t / 9) * 0.08, b = cos(t / 11) * 0.08, c = sin(t / 13 + 1) * 0.06
        let points: [SIMD2<Float>] = [
            [0, 0], [0.5, 0], [1, 0],
            [0, Float(0.5 + c)], [Float(0.5 + a), Float(0.5 + b)], [1, Float(0.5 - c)],
            [0, 1], [Float(0.5 - b), 1], [1, 1],
        ]
        return MeshGradient(width: 3, height: 3, points: points, colors: theme.mesh, smoothsColors: true)
    }
}

/// Fine film grain: one small noise tile, made once and repeated.
struct FilmGrain: View {
    private static let tile: Image = {
        let size = 96
        var bytes = [UInt8](repeating: 0, count: size * size * 4)
        var seed: UInt64 = 0x9E37_79B9_7F4A_7C15
        for i in stride(from: 0, to: bytes.count, by: 4) {
            seed = seed &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            let v = UInt8(truncatingIfNeeded: seed >> 56)
            bytes[i] = v; bytes[i + 1] = v; bytes[i + 2] = v; bytes[i + 3] = 255
        }
        let provider = CGDataProvider(data: Data(bytes) as CFData)!
        let cg = CGImage(width: size, height: size, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: size * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue), provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)!
        return Image(decorative: cg, scale: 2)
    }()

    var body: some View {
        Rectangle()
            .fill(.image(Self.tile))
            .blendMode(.overlay)
            .opacity(0.16)
            .allowsHitTesting(false)
    }
}
