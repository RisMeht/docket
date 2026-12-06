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

    /// A row inside a grouped list: system material, so text reads over the wallpaper.
    func panelRow() -> some View {
        listRowBackground(Rectangle().fill(.thickMaterial))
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
            .contentMargins(.horizontal, 24, for: .scrollContent)
            .background { Wallpaper() }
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

/// Ask Docket's small iridescent orb.
struct AskOrb: View {
    var size: CGFloat = 22
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var spin = false

    var body: some View {
        Circle()
            .fill(AngularGradient(colors: [Color(hex: "#7DE3FF"), Color(hex: "#B69CFF"), Color(hex: "#FF9ECF"), Color(hex: "#9DF0D0"), Color(hex: "#7DE3FF")], center: .center, angle: .degrees(spin ? 360 : 0)))
            .overlay { Circle().fill(RadialGradient(colors: [.white.opacity(0.85), .clear], center: UnitPoint(x: 0.32, y: 0.28), startRadius: 0, endRadius: size * 0.55)) }
            .overlay { Circle().strokeBorder(.white.opacity(0.6), lineWidth: 0.5) }
            .frame(width: size, height: size)
            .animation(reduceMotion ? nil : .linear(duration: 14).repeatForever(autoreverses: false), value: spin)
            // Start after layout settles, so the endless spin never catches a position change.
            .task { try? await Task.sleep(for: .milliseconds(800)); spin = true }
            .accessibilityHidden(true)
    }
}
