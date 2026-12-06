import SwiftUI

/// Catch up, one missing thing at a time (today/catch-up.tsx CatchUpFocus):
/// open it, mark it done, won't do (hide), or skip, then the next.
struct CatchUpSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// A snapshot taken on open, so the deck doesn't shuffle as you go.
    @State private var items: [Item] = []
    @State private var index = 0
    @State private var tally = (done: 0, hidden: 0, skipped: 0)

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 0) {
                ProgressView(value: Double(min(index, items.count)), total: Double(max(1, items.count)))
                    .tint(theme.accent)
                    .animation(.easeOut(duration: 0.3), value: index)
                    .padding(.top, 4)

                Group {
                    if index >= items.count { finished } else { card(items[index]) }
                }
                .id(index)
                .transition(reduceMotion ? .opacity : .asymmetric(insertion: .move(edge: .trailing).combined(with: .opacity), removal: .move(edge: .leading).combined(with: .opacity)))
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 24)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    HStack(spacing: 10) {
                        Text("Catch up").font(.headline)
                        if index < items.count { Text("\(index + 1) of \(items.count)").font(.subheadline).monospacedDigit().foregroundStyle(theme.secondaryInk) }
                    }
                }
                ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } }
            }
            .navigationBarTitleDisplayMode(.inline)
        }
        .presentationDetents([.medium, .large])
        .onAppear { if items.isEmpty { items = store.board.catchUp } }
        .sensoryFeedback(.success, trigger: tally.done)
    }

    private func card(_ item: Item) -> some View {
        let needsCanvas = item.kind == .assignment && item.url != nil && (item.how.map { !$0.contains("paper") && !$0.contains("No submission") } ?? false)
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 6) {
                Circle().fill(Color(hex: item.color, fallback: theme.secondaryInk)).frame(width: 8, height: 8)
                Text(item.course ?? "Your task")
            }
            .font(.footnote.weight(.medium))
            .foregroundStyle(theme.secondaryInk)
            .padding(.top, 24)

            Text(item.title)
                .font(.system(.title2, weight: .semibold))
                .tracking(-0.4)
                .foregroundStyle(theme.ink)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 8)

            if let due = item.due {
                (Text("Was due \(wasDue(due)) · ") + Text(lateLabel(due, cal: store.calendar)).fontWeight(.semibold).foregroundStyle(theme.danger) + Text(item.kind == .assignment ? item.how.map { " · \($0)" } ?? "" : ""))
                    .font(.subheadline)
                    .foregroundStyle(theme.secondaryInk)
                    .padding(.top, 8)
            }

            VStack(spacing: 10) {
                Button { openURL(item.openURL) } label: {
                    Label(needsCanvas ? "Open it to turn it in" : "Open it", systemImage: "arrow.right")
                        .labelStyle(TrailingIcon())
                        .font(.body.weight(.semibold))
                        .frame(maxWidth: .infinity, minHeight: 30)
                }
                .buttonStyle(.glassProminent)
                .controlSize(.large)

                HStack(spacing: 10) {
                    Button {
                        Task { await store.setDone(item, true) }
                        next { tally.done += 1 }
                    } label: {
                        Label(needsCanvas ? "Turned in" : "Done", systemImage: "checkmark").frame(maxWidth: .infinity, minHeight: 30)
                    }
                    .buttonStyle(.glass)
                    if item.kind == .assignment {
                        Button {
                            Task { await store.hide(item) }
                            next { tally.hidden += 1 }
                        } label: {
                            Label("Won't do", systemImage: "eye.slash").frame(maxWidth: .infinity, minHeight: 30)
                        }
                        .buttonStyle(.glass)
                    }
                    Button { next { tally.skipped += 1 } } label: {
                        Text("Skip").frame(maxWidth: .infinity, minHeight: 30)
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(theme.secondaryInk)
                }
                .font(.subheadline.weight(.semibold))
                .tint(theme.ink)
                .controlSize(.large)
            }
            .padding(.top, 28)

            if needsCanvas {
                Text("Checking it off here doesn't turn it in on Canvas.")
                    .font(.caption).foregroundStyle(theme.secondaryInk)
                    .frame(maxWidth: .infinity).padding(.top, 12)
            }
        }
    }

    private var finished: some View {
        VStack(spacing: 10) {
            Image(systemName: "checkmark")
                .font(.system(size: 22, weight: .bold)).foregroundStyle(theme.success)
                .frame(width: 48, height: 48).background(theme.success.opacity(0.15), in: .circle)
            Text("You went through all of it").font(.title3.weight(.semibold)).foregroundStyle(theme.ink).padding(.top, 6)
            Text([tally.done > 0 ? "\(tally.done) done" : nil, tally.hidden > 0 ? "\(tally.hidden) hidden" : nil, tally.skipped > 0 ? "\(tally.skipped) skipped for later" : nil].compactMap { $0 }.joined(separator: " · ").nonEmpty ?? "Nothing changed.")
                .font(.subheadline).foregroundStyle(theme.secondaryInk)
            Button("Done") { dismiss() }.buttonStyle(.glassProminent).controlSize(.large).padding(.top, 14)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 32)
    }

    private func next(_ count: () -> Void) {
        count()
        withAnimation(reduceMotion ? .easeOut(duration: 0.15) : .spring(duration: 0.35, bounce: 0.1)) { index += 1 }
    }

    /// "Fri, Dec 4 at 11:59 PM".
    private func wasDue(_ d: Date) -> String {
        var s = Date.FormatStyle.dateTime.weekday(.abbreviated).month(.abbreviated).day()
        s.timeZone = store.calendar.timeZone
        return "\(d.formatted(s)) at \(Formats(store.calendar).time(d))"
    }
}

/// "Open it →": the icon after the words.
struct TrailingIcon: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 6) { configuration.title; configuration.icon }
    }
}
