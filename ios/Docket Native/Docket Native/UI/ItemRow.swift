import SwiftUI

/// One task or assignment: 28pt check, 17 semibold title, 15 secondary meta.
struct ItemRow: View {
    let item: Item
    var showCourse = true
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL

    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            CheckCircle(done: item.done, tint: theme.accent, title: item.title, tick: theme.onAccent, ring: theme.secondaryInk) { checkOff.toggle(item, in: store) }
            VStack(alignment: .leading, spacing: 2) {
                StrikeText(text: item.title, done: item.done).font(.body.weight(.semibold)).lineLimit(2)
                HStack(spacing: 6) {
                    if showCourse {
                        Circle().fill(Color(hex: item.color, fallback: theme.secondaryInk)).frame(width: 7, height: 7)
                        Text(item.course ?? "Personal").lineLimit(1)
                        Text("·").accessibilityHidden(true)
                    }
                    Text(item.missing && !item.done ? "Missing" : Formats(store.calendar).due(item.due))
                        .foregroundStyle(item.missing && !item.done ? theme.danger : theme.secondaryInk)
                        .lineLimit(1)
                }
                .font(.subheadline)
                .foregroundStyle(theme.secondaryInk)
            }
            Spacer(minLength: 4)
            if item.priority == "high" { Image(systemName: "flag.fill").foregroundStyle(.red).accessibilityLabel("High priority") }
            if item.starred { Image(systemName: "star.fill").foregroundStyle(.orange).accessibilityLabel("Starred") }
        }
        .contentShape(.rect)
        .listRowInsets(EdgeInsets(top: 6, leading: 6, bottom: 6, trailing: 14))
        .swipeActions(edge: .leading) {
            Button(item.starred ? "Unstar" : "Star", systemImage: item.starred ? "star.slash" : "star") { Task { await store.toggleStar(item) } }.tint(.orange)
        }
        .swipeActions(edge: .trailing) {
            if item.kind == .assignment { Button("Hide", systemImage: "eye.slash") { Task { await store.hide(item) } }.tint(.gray) }
        }
        .contextMenu {
            Button(item.done ? "Mark not done" : "Mark done", systemImage: "checkmark.circle") { checkOff.toggle(item, in: store) }
            Button(item.starred ? "Unstar" : "Star", systemImage: "star") { Task { await store.toggleStar(item) } }
            if let url = item.url { Button("Open in Canvas", systemImage: "safari") { openURL(url) } }
            if item.kind == .assignment { Button("Hide", systemImage: "eye.slash") { Task { await store.hide(item) } } }
        }
    }
}
