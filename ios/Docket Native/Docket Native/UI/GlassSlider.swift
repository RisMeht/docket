import SwiftUI

/// The iOS 26 sliding glass selector, shared by the dock and Today's filter.
/// A glass capsule holds the segments; a tinted glass thumb sits behind the
/// selected one and springs to a tapped segment. Drag a finger along it and
/// the thumb follows, with a light tick for each segment it crosses; the
/// segment under the finger is chosen on release.
struct GlassSlider<Value: Hashable, Segment: View>: View {
    let values: [Value]
    @Binding var selection: Value
    var height: CGFloat = 44
    var inset: CGFloat = 4
    var tint: Color
    /// Builds a segment; the flag says whether the thumb is on it.
    @ViewBuilder var segment: (Value, Bool) -> Segment
    var accessibilityLabel: (Value) -> String = { "\($0)" }

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var width: CGFloat = 0
    /// The finger's x while dragging.
    @State private var dragX: CGFloat?
    /// The segment under the finger.
    @State private var hover: Value?

    private var spring: Animation { reduceMotion ? .easeOut(duration: 0.15) : .spring(duration: 0.38, bounce: 0.22) }

    var body: some View {
        let count = CGFloat(max(1, values.count))
        let slot = width / count
        let current = hover ?? selection
        let index = CGFloat(values.firstIndex(of: current) ?? 0)
        let x = dragX.map { min(max($0 - slot / 2, 0), max(0, width - slot)) } ?? index * slot
        ZStack(alignment: .leading) {
            if width > 0 {
                Capsule()
                    .fill(tint.opacity(0.12))
                    .glassEffect(.clear.tint(tint.opacity(0.10)), in: .capsule)
                    .frame(width: slot, height: height - inset * 2)
                    .offset(x: x)
                    .allowsHitTesting(false)
            }
            HStack(spacing: 0) {
                ForEach(values, id: \.self) { v in
                    segment(v, current == v)
                        .frame(maxWidth: .infinity)
                        .frame(height: height - inset * 2)
                        .contentShape(.rect)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(accessibilityLabel(v))
                        .accessibilityAddTraits(selection == v ? [.isButton, .isSelected] : .isButton)
                        .accessibilityAction { selection = v }
                }
            }
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .contentShape(.capsule)
        .gesture(
            DragGesture(minimumDistance: 0)
                .onChanged { g in
                    let v = value(at: g.location.x)
                    if dragX != nil || abs(g.translation.width) > 8 {
                        withAnimation(.interactiveSpring(duration: 0.22)) { dragX = g.location.x }
                    }
                    if hover != v { withAnimation(spring) { hover = v } }
                }
                .onEnded { g in
                    let v = value(at: g.location.x)
                    withAnimation(spring) {
                        dragX = nil
                        hover = nil
                        selection = v
                    }
                }
        )
        .padding(inset)
        .frame(height: height)
        .glassEffect(.regular.interactive(), in: .capsule)
        .sensoryFeedback(.selection, trigger: hover) { old, new in new != nil && old != new }
    }

    private func value(at x: CGFloat) -> Value {
        guard width > 0, !values.isEmpty else { return selection }
        let i = Int((x / width * CGFloat(values.count)).rounded(.down))
        return values[min(max(i, 0), values.count - 1)]
    }
}
