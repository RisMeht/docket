import SwiftUI

/// A copy of the iOS 26 tab bar's behavior, used because iPhone caps the
/// native bar at five items and turns a sixth (the plus) into a "•••" tab.
/// A glass capsule thumb sits behind the selected tab. Press and it lifts
/// (scales to 1.08); drag and it follows the finger, stretching a little with
/// speed, with a light tick for each tab it crosses; let go and it springs
/// into the slot under the finger, which becomes the selection.
struct GlassTabBar<Label: View>: View {
    let tabs: [AppTab]
    @Binding var selection: AppTab
    var height: CGFloat
    var tint: Color
    var namespace: Namespace.ID
    @ViewBuilder var label: (AppTab, Bool) -> Label
    var accessibilityLabel: (AppTab) -> String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var width: CGFloat = 0
    /// The finger's x while it is down.
    @State private var dragX: CGFloat?
    /// The tab under the finger.
    @State private var hover: AppTab?
    /// Horizontal stretch from drag speed (1 at rest).
    @State private var stretch: CGFloat = 1

    private let inset: CGFloat = 4
    private var settle: Animation { reduceMotion ? .easeOut(duration: 0.15) : .spring(duration: 0.4, bounce: 0.25) }
    private var follow: Animation { reduceMotion ? .linear(duration: 0) : .interactiveSpring(duration: 0.2, extraBounce: 0.05) }

    var body: some View {
        let slot = width / CGFloat(max(1, tabs.count))
        let current = hover ?? selection
        let pressed = dragX != nil
        let x = dragX.map { min(max($0 - slot / 2, 0), max(0, width - slot)) }
            ?? CGFloat(tabs.firstIndex(of: selection) ?? 0) * slot
        let lift: CGFloat = pressed && !reduceMotion ? 1.08 : 1
        ZStack(alignment: .leading) {
            if width > 0 {
                Capsule()
                    .fill(tint.opacity(pressed ? 0.06 : 0.14))
                    .frame(width: slot, height: height - inset * 2)
                    .glassEffect(.regular.tint(tint.opacity(pressed ? 0.06 : 0.12)).interactive(), in: .capsule)
                    .glassEffectID("thumb", in: namespace)
                    .scaleEffect(x: lift * stretch, y: lift / stretch.squareRoot())
                    .offset(x: x)
                    .allowsHitTesting(false)
            }
            HStack(spacing: 0) {
                ForEach(tabs, id: \.self) { tab in
                    label(tab, current == tab)
                        .frame(maxWidth: .infinity)
                        .frame(height: height - inset * 2)
                        .contentShape(.rect)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(accessibilityLabel(tab))
                        .accessibilityAddTraits(selection == tab ? [.isButton, .isSelected] : .isButton)
                        .accessibilityAction { selection = tab }
                }
            }
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .contentShape(.capsule)
        .gesture(
            DragGesture(minimumDistance: 0)
                .onChanged { g in
                    let v = tab(at: g.location.x)
                    let speed = min(abs(g.velocity.width) / 3000, 1)
                    withAnimation(dragX == nil ? settle : follow) {
                        dragX = g.location.x
                        stretch = 1 + 0.12 * speed
                    }
                    if hover != v { hover = v }
                }
                .onEnded { g in
                    let v = tab(at: g.location.x)
                    withAnimation(settle) {
                        dragX = nil
                        hover = nil
                        stretch = 1
                        selection = v
                    }
                }
        )
        .padding(inset)
        .frame(height: height)
        .glassEffect(.regular, in: .capsule)
        .glassEffectID("bar", in: namespace)
        .sensoryFeedback(.impact(weight: .light, intensity: 0.7), trigger: hover) { old, new in new != nil && old != new }
    }

    private func tab(at x: CGFloat) -> AppTab {
        guard width > 0, !tabs.isEmpty else { return selection }
        let i = Int((x / width * CGFloat(tabs.count)).rounded(.down))
        return tabs[min(max(i, 0), tabs.count - 1)]
    }
}
