import SwiftUI

// The one check-off animation, used everywhere: the circle springs and fills,
// the tick draws, the title is struck through. Under 0.6s, with undo, and a
// small celebration on the last thing due today.

private struct Tick: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.minX + r.width * 0.27, y: r.minY + r.height * 0.53))
        p.addLine(to: CGPoint(x: r.minX + r.width * 0.43, y: r.minY + r.height * 0.69))
        p.addLine(to: CGPoint(x: r.minX + r.width * 0.74, y: r.minY + r.height * 0.35))
        return p
    }
}

/// What the last check-off did, for the undo bar and the celebration.
@Observable final class CheckOff {
    private(set) var last: Item?
    private(set) var celebrating = false
    private(set) var taps = 0
    private var expiry: Task<Void, Never>?

    func toggle(_ item: Item, in store: Store) {
        let done = !store.isDone(item)
        let finishesToday = done && store.board.leftToday == 1 && item.due.map { store.calendar.isDateInToday($0) } == true && !item.missing
        taps += 1
        Task { await store.setDone(item, done) }
        expiry?.cancel()
        withAnimation(.snappy) { last = done ? item : nil }
        if finishesToday { celebrate() }
        if done {
            expiry = Task {
                try? await Task.sleep(for: .seconds(5))
                if !Task.isCancelled { withAnimation(.snappy) { self.last = nil } }
            }
        }
    }

    func undo(in store: Store) {
        guard let item = last else { return }
        toggle(item, in: store)
    }

    private func celebrate() {
        Task {
            try? await Task.sleep(for: .milliseconds(450))
            celebrating = true
            try? await Task.sleep(for: .seconds(2))
            celebrating = false
        }
    }
}

struct CheckCircle: View {
    let done: Bool
    let tint: Color
    let title: String
    var tick: Color = .white
    var ring: Color = .secondary
    let action: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Button(action: action) {
            ZStack {
                Circle().strokeBorder(done ? tint : ring.opacity(0.75), lineWidth: 1.75)
                Circle().fill(tint).scaleEffect(done ? 1 : 0.01).opacity(done ? 1 : 0)
                Tick().trim(from: 0, to: done ? 1 : 0)
                    .stroke(tick, style: StrokeStyle(lineWidth: 2.6, lineCap: .round, lineJoin: .round))
                    .opacity(done ? 1 : 0)
                    .animation(reduceMotion ? nil : .easeOut(duration: 0.22).delay(done ? 0.16 : 0), value: done)
            }
            .frame(width: 28, height: 28)
            .animation(reduceMotion ? .easeOut(duration: 0.15) : .spring(duration: 0.4, bounce: 0.45), value: done)
            .keyframeAnimator(initialValue: 1.0, trigger: done) { [reduceMotion] view, scale in
                view.scaleEffect(reduceMotion ? 1 : scale)
            } keyframes: { _ in
                SpringKeyframe(0.82, duration: 0.1)
                SpringKeyframe(1.16, duration: 0.18)
                SpringKeyframe(1.0, duration: 0.2)
            }
            .frame(width: 44, height: 44)
            .contentShape(.rect)
        }
        .buttonStyle(.borderless)
        .accessibilityLabel(done ? "Mark \(title) not done" : "Mark \(title) done")
    }
}

/// A title that is struck through left to right.
struct StrikeText: View {
    let text: String
    let done: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.theme) private var theme

    var body: some View {
        Text(text)
            .foregroundStyle(done ? theme.secondaryInk : theme.ink)
            .overlay {
                // A second copy carries the line, revealed from the leading edge.
                Text(text)
                    .strikethrough(true, color: theme.secondaryInk)
                    .foregroundStyle(.clear)
                    .mask(alignment: .leading) { Rectangle().scaleEffect(x: done ? 1 : 0, anchor: .leading) }
                    .accessibilityHidden(true)
            }
            .animation(reduceMotion ? nil : .easeOut(duration: 0.3).delay(done ? 0.2 : 0), value: done)
    }
}

struct UndoBar: View {
    @Environment(CheckOff.self) private var checkOff
    @Environment(Store.self) private var store

    var body: some View {
        if let item = checkOff.last {
            HStack(spacing: 12) {
                Text("Done: \(item.title)").lineLimit(1).font(.subheadline)
                Button("Undo") { checkOff.undo(in: store) }.font(.subheadline.weight(.semibold)).buttonStyle(.borderless)
            }
            .padding(.horizontal, 20)
            .frame(minHeight: 48)
            .glassEffect(.regular.interactive(), in: .capsule)
            .padding(.horizontal, 16)
            .padding(.bottom, 8)
            .transition(.move(edge: .bottom).combined(with: .opacity))
        }
    }
}

struct Celebration: View {
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var go = false

    var body: some View {
        ZStack {
            if !reduceMotion {
                ForEach(0..<14, id: \.self) { i in
                    let angle = Double(i) / 14 * 2 * .pi
                    Image(systemName: theme.christmas ? (i.isMultiple(of: 2) ? "snowflake" : "star.fill") : (i.isMultiple(of: 2) ? "sparkle" : "circle.fill"))
                        .font(.system(size: i.isMultiple(of: 2) ? 18 : 10))
                        .foregroundStyle([Color.yellow, .green, .red, .blue][i % 4])
                        .offset(x: go ? cos(angle) * 150 : 0, y: go ? sin(angle) * 150 : 0)
                        .opacity(go ? 0 : 1)
                }
            }
            Label("All done for today", systemImage: "checkmark.seal.fill")
                .font(.headline)
                .padding(.horizontal, 20)
                .padding(.vertical, 14)
                .glassEffect(.regular, in: .capsule)
                .scaleEffect(go || reduceMotion ? 1 : 0.6)
        }
        .allowsHitTesting(false)
        .onAppear { withAnimation(.spring(duration: 0.9, bounce: 0.35)) { go = true } }
        .sensoryFeedback(.success, trigger: go)
        .accessibilityAddTraits(.isStaticText)
    }
}
