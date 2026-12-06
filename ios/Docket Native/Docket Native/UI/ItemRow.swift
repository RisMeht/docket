import SwiftUI

/// One assignment or task, like the web's row (task/task-row.tsx): round check,
/// title, class dot and class, due time, share, and star.
struct ItemRow: View {
    let item: Item
    /// Inside a day group the day is in the header, so only the time shows.
    var timeOnly = false
    var compact = false
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL

    private var when: String {
        let fmt = Formats(store.calendar)
        guard let due = item.due else { return "No due date" }
        if item.missing && !item.done { return lateLabel(due, cal: store.calendar) }
        return timeOnly ? fmt.time(due) : fmt.dueShort(due)
    }

    var body: some View {
        HStack(alignment: .center, spacing: 4) {
            CheckCircle(done: item.done, tint: theme.accent, title: item.title, tick: theme.onAccent, ring: theme.secondaryInk) { checkOff.toggle(item, in: store) }
            VStack(alignment: .leading, spacing: 2) {
                StrikeText(text: item.title, done: item.done)
                    .font(compact ? .subheadline.weight(.medium) : .body.weight(.medium))
                    .lineLimit(2)
                HStack(spacing: 6) {
                    Circle().fill(Color(hex: item.color, fallback: theme.secondaryInk.opacity(0.6))).frame(width: 7, height: 7)
                    Text(item.course ?? "Your task").lineLimit(1)
                    Text("·").accessibilityHidden(true)
                    Text(when)
                        .foregroundStyle(item.missing && !item.done ? theme.danger : theme.secondaryInk)
                        .fontWeight(item.missing && !item.done ? .semibold : .regular)
                        .lineLimit(1)
                        .fixedSize()
                }
                .font(compact ? .caption : .footnote)
                .foregroundStyle(theme.secondaryInk)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(.rect)
            .onTapGesture { openURL(item.openURL) }

            if item.priority == "high" { Image(systemName: "flag.fill").font(.caption).foregroundStyle(theme.danger).accessibilityLabel("High priority") }
            ShareLink(item: item.openURL, subject: Text(item.title), message: Text(item.title)) {
                Image(systemName: "square.and.arrow.up").font(.footnote.weight(.medium))
            }
            .foregroundStyle(theme.secondaryInk.opacity(0.8))
            .frame(width: 32, height: 40)
            .accessibilityLabel("Share \(item.title)")
            Button { Task { await store.toggleStar(item) } } label: {
                Image(systemName: item.starred ? "star.fill" : "star")
                    .font(.subheadline)
                    .foregroundStyle(item.starred ? theme.warning : theme.secondaryInk.opacity(0.55))
                    .contentTransition(.symbolEffect(.replace))
                    .frame(width: 32, height: 40)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(item.starred ? "Unstar" : "Star")
        }
        .padding(.trailing, 4)
        .contextMenu {
            Button(item.done ? "Mark not done" : "Mark done", systemImage: "checkmark.circle") { checkOff.toggle(item, in: store) }
            Button(item.starred ? "Unstar" : "Star", systemImage: "star") { Task { await store.toggleStar(item) } }
            Button("Open", systemImage: "arrow.up.right") { openURL(item.openURL) }
            if item.kind == .assignment { Button("Hide", systemImage: "eye.slash") { Task { await store.hide(item) } } }
        }
    }
}

extension Formats {
    /// "Yesterday, 3:30 PM", "Friday, 8:00 AM", "Dec 14, 3:00 PM" (the web's full due style).
    func dueShort(_ d: Date, now: Date = .now) -> String {
        let n = cal.dateComponents([.day], from: cal.startOfDay(for: now), to: cal.startOfDay(for: d)).day ?? 0
        let day = n == 0 ? "Today" : n == 1 ? "Tomorrow" : n == -1 ? "Yesterday" : (n > 1 && n < 7) ? weekday(d) : monthDay(d)
        return "\(day), \(time(d))"
    }
}
