import SwiftUI

/// One assignment or task, like the web's row (task/task-row.tsx): round check,
/// title, class dot and class, due time, and star (share lives in the long
/// press menu). Equatable and free of store reads in body, so a change to one
/// row redraws only that row.
struct ItemRow: View, Equatable {
    let item: Item
    /// Inside a day group the day is in the header, so only the time shows.
    var timeOnly = false
    var compact = false
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL
    @Environment(\.openItem) private var openItem
    @ScaledMetric(relativeTo: .subheadline) private var metaSize: CGFloat = 14
    @ScaledMetric(relativeTo: .body) private var titleSize: CGFloat = 17

    nonisolated static func == (a: ItemRow, b: ItemRow) -> Bool {
        a.item == b.item && a.timeOnly == b.timeOnly && a.compact == b.compact
    }

    var body: some View {
        let late = item.missing && !item.done
        HStack(alignment: .center, spacing: 8) {
            CheckCircle(done: item.done, tint: theme.accent, title: item.title, tick: theme.onAccent, ring: theme.secondaryInk) { checkOff.toggle(item, in: store) }
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    StrikeText(text: item.title, done: item.done)
                        .font(compact ? .callout.weight(.medium) : .system(size: titleSize, weight: .medium))
                        .lineLimit(2)
                    if item.starred {
                        Image(systemName: "star.fill")
                            .font(.footnote)
                            .foregroundStyle(theme.warning)
                            .accessibilityLabel("Starred")
                    }
                }
                HStack(spacing: 6) {
                    Circle().fill(Color(hex: item.color, fallback: theme.secondaryInk.opacity(0.6))).frame(width: 7, height: 7)
                    Text(item.course ?? "Your task").lineLimit(1)
                    Text("·").accessibilityHidden(true)
                    Text(timeOnly ? item.whenTime : item.whenFull)
                        .foregroundStyle(late ? theme.danger : theme.secondaryInk)
                        .fontWeight(late ? .semibold : .regular)
                        .lineLimit(1)
                        .fixedSize()
                    if item.priority == "high" {
                        Image(systemName: "flag.fill").font(.caption).foregroundStyle(theme.danger).accessibilityLabel("High priority")
                    }
                }
                .font(.system(size: metaSize))
                .foregroundStyle(theme.secondaryInk)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.vertical, compact ? 12 : 16)
            .contentShape(.rect)
            .onTapGesture { openItem(item) }

        }
        .frame(minHeight: compact ? 56 : 64)
        .padding(.leading, 8)
        .padding(.trailing, 16)
        .contextMenu {
            Button(item.done ? "Mark not done" : "Mark done", systemImage: "checkmark.circle") { checkOff.toggle(item, in: store) }
            Button(item.starred ? "Unstar" : "Star", systemImage: "star") { Task { await store.toggleStar(item) } }
            Button("Open", systemImage: "doc.text") { openItem(item) }
            if item.kind == .assignment, let url = item.url { Button("Open in Canvas", systemImage: "arrow.up.right") { openURL(url) } }
            ShareLink("Share", item: item.openURL, subject: Text(item.title), message: Text(item.title))
            if item.kind == .assignment { Button("Hide", systemImage: "eye.slash") { Task { await store.hide(item) } } }
        }
    }
}

/// A hairline between rows, starting at the title.
struct RowDivider: View {
    @Environment(\.theme) private var theme
    var body: some View {
        Rectangle().fill(theme.ink.opacity(0.09)).frame(height: 0.5).padding(.leading, 60)
    }
}

/// Rows in one Liquid Glass panel with hairlines between them (one glass
/// layer for the whole group, not one per row).
struct RowPanel: View {
    let items: [Item]
    var timeOnly = false

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.element.id) { i, item in
                if i > 0 { RowDivider() }
                ItemRow(item: item, timeOnly: timeOnly).equatable()
            }
        }
        .glassEffect(.regular, in: .rect(cornerRadius: 28, style: .continuous))
    }
}

/// Rows in one card with hairlines between them.
struct RowCard: View {
    let items: [Item]
    var timeOnly = false
    var compact = false

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.element.id) { i, item in
                if i > 0 { RowDivider() }
                ItemRow(item: item, timeOnly: timeOnly, compact: compact).equatable()
            }
        }
        .card(22, padding: 0)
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
