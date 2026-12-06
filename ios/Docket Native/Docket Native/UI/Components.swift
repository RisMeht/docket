import SwiftUI

// MARK: Type

/// Display titles in New York, scaled with Dynamic Type.
private struct SerifFont: ViewModifier {
    @ScaledMetric private var size: CGFloat
    let weight: Font.Weight
    let italic: Bool

    init(size: CGFloat, weight: Font.Weight, italic: Bool, relativeTo style: Font.TextStyle) {
        _size = ScaledMetric(wrappedValue: size, relativeTo: style)
        self.weight = weight
        self.italic = italic
    }

    func body(content: Content) -> some View {
        let font = Font.system(size: size, weight: weight, design: .serif)
        content.font(italic ? font.italic() : font)
    }
}

extension View {
    func serif(_ size: CGFloat, weight: Font.Weight = .bold, italic: Bool = false, relativeTo style: Font.TextStyle = .largeTitle) -> some View {
        modifier(SerifFont(size: size, weight: weight, italic: italic, relativeTo: style))
    }
}

extension Font {
    /// Numerals: SF Rounded.
    static func rounded(_ style: Font.TextStyle, weight: Font.Weight = .semibold) -> Font {
        .system(style, design: .rounded, weight: weight)
    }
}

// MARK: Surfaces

enum Radius {
    static let card: CGFloat = 32
    static let inner: CGFloat = 20
}

extension View {
    /// A floating glass card (never put another glass surface inside it).
    func glassPanel(_ radius: CGFloat = Radius.card, padding: CGFloat = 20) -> some View {
        self.padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .glassEffect(.regular, in: .rect(cornerRadius: radius))
    }

    /// Flat content surface with a hairline and a soft long shadow.
    func surface(_ theme: Theme, radius: CGFloat = Radius.card, fill: Color? = nil) -> some View {
        background {
            RoundedRectangle(cornerRadius: radius, style: .continuous)
                .fill(fill ?? theme.surface)
                .strokeBorder(theme.hairline, lineWidth: 0.5)
                .shadow(color: .black.opacity(theme.scheme == .dark ? 0.25 : 0.06), radius: 24, y: 12)
        }
    }

    /// A row inside a grouped list: the theme's solid surface (no blur, so
    /// scrolling stays cheap), so text reads over the wallpaper.
    func panelRow() -> some View { modifier(PanelRow()) }

    /// The content card: a flat surface with a hairline. Cheap to composite,
    /// unlike glass, so long screens scroll smoothly. Glass is kept for the
    /// bars, sheets and key buttons.
    func card(_ radius: CGFloat = 22, padding: CGFloat = 16) -> some View {
        self.padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .modifier(CardSurface(radius: radius))
    }

    /// A list row that draws its own surface.
    func bareRow() -> some View {
        listRowBackground(Color.clear)
            .listRowInsets(EdgeInsets())
            .listRowSeparator(.hidden)
    }

    /// List over the wallpaper with the brief's spacing.
    func wallpaperList() -> some View {
        listStyle(.insetGrouped)
            .listSectionSpacing(16)
            .scrollContentBackground(.hidden)
            .contentMargins(.horizontal, 20, for: .scrollContent)
            .background { Wallpaper() }
    }
}

private struct PanelRow: ViewModifier {
    @Environment(\.theme) private var theme
    func body(content: Content) -> some View { content.listRowBackground(theme.surface) }
}

private struct CardSurface: ViewModifier {
    let radius: CGFloat
    @Environment(\.theme) private var theme
    func body(content: Content) -> some View {
        content.background {
            RoundedRectangle(cornerRadius: radius, style: .continuous)
                .fill(theme.surface)
                .strokeBorder(theme.hairline, lineWidth: 0.5)
        }
    }
}

// MARK: Motion

/// First-load stagger: each block rises in 40ms after the one before.
private struct Stagger: ViewModifier {
    let index: Int
    @State private var shown = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .opacity(shown ? 1 : 0)
            .offset(y: shown || reduceMotion ? 0 : 14)
            .onAppear {
                guard !shown else { return }
                withAnimation(reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.5, bounce: 0.2).delay(Double(index) * 0.04)) { shown = true }
            }
    }
}

/// Cards ease back slightly as they scroll off the edges.
private struct CardScroll: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        if reduceMotion { content } else {
            content.scrollTransition(.interactive, axis: .vertical) { view, phase in
                view.scaleEffect(phase.isIdentity ? 1 : 0.96).opacity(phase.isIdentity ? 1 : 0.7)
            }
        }
    }
}

extension View {
    func stagger(_ index: Int) -> some View { modifier(Stagger(index: index)) }
    func cardScroll() -> some View { modifier(CardScroll()) }
}

/// A number that counts up from zero the first time it shows, then rolls on change.
struct CountUp: View {
    let value: Int
    @State private var shown = 0
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Text(shown, format: .number)
            .monospacedDigit()
            .contentTransition(.numericText(value: Double(shown)))
            .onAppear { withAnimation(reduceMotion ? nil : .spring(duration: 0.8, bounce: 0.1).delay(0.15)) { shown = value } }
            .onChange(of: value) { _, new in withAnimation(.spring(duration: 0.4)) { shown = new } }
            .accessibilityLabel(Text(value, format: .number))
    }
}

/// "Classes          See all": a section's title, 20 semibold.
struct SectionTitle<Trailing: View>: View {
    let title: String
    @ViewBuilder var trailing: Trailing
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title).font(.title3.weight(.semibold)).foregroundStyle(theme.ink)
                .accessibilityAddTraits(.isHeader)
            Spacer()
            trailing
        }
    }
}

extension SectionTitle where Trailing == EmptyView {
    init(_ title: String) { self.init(title: title) { EmptyView() } }
}

/// Docket's assistant orb: the exact frame the website's shader draws
/// (orb-engine.ts, rendered once into AskOrb.png) over the soft glass blur
/// the web puts under it (.orb-glass).
struct AskOrb: View {
    var size: CGFloat = 22
    var body: some View {
        ZStack {
            Circle().fill(.white.opacity(0.55))
            Image("AskOrb").resizable().interpolation(.high).frame(width: size * 1.08, height: size * 1.08)
        }
        .frame(width: size, height: size)
        .shadow(color: .black.opacity(0.12), radius: size * 0.12, y: size * 0.06)
        .accessibilityHidden(true)
    }
}

/// The official Docket mark (src/app/icon.svg).
struct DocketLogo: View {
    var size: CGFloat = 28
    var body: some View {
        Image("DocketLogo").resizable().frame(width: size, height: size).accessibilityLabel("Docket")
    }
}

/// The web's account avatar: initials on the accent.
struct Avatar: View {
    let name: String?
    var size: CGFloat = 34
    @Environment(\.theme) private var theme
    var body: some View {
        let initials = (name ?? "").split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
        Text(initials.isEmpty ? "?" : initials)
            .font(.system(size: size * 0.38, weight: .semibold, design: .rounded))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(LinearGradient(colors: [theme.accent.opacity(0.85), theme.accent], startPoint: .top, endPoint: .bottom), in: .circle)
            .overlay { Circle().strokeBorder(.white.opacity(0.6), lineWidth: 1) }
    }
}

/// The streak flame (Fluent "fire", public/shop-art), gray when the streak is out.
struct FlameArt: View {
    var lit = true
    var size: CGFloat = 30
    var body: some View {
        Image("Fire").resizable().scaledToFit().frame(width: size * 0.8, height: size)
            .saturation(lit ? 1 : 0).opacity(lit ? 1 : 0.6)
            .accessibilityHidden(true)
    }
}
