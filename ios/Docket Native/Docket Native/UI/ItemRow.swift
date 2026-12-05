import SwiftUI

struct ItemRow: View {
    let item: Item
    var showCourse = true
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.colorScheme) private var scheme
    @Environment(\.openURL) private var openURL

    var body: some View {
        HStack(spacing: 4) {
            CheckCircle(done: item.done, tint: theme.accent(scheme), title: item.title) { checkOff.toggle(item, in: store) }
            VStack(alignment: .leading, spacing: 3) {
                StrikeText(text: item.title, done: item.done).font(.body.weight(.medium)).lineLimit(2)
                HStack(spacing: 6) {
                    if showCourse {
                        Circle().fill(Color(hex: item.color, fallback: .secondary)).frame(width: 7, height: 7)
                        Text(item.course ?? "Personal").lineLimit(1)
                        Text("·")
                    }
                    Text(item.missing && !item.done ? "Missing" : Formats(store.calendar).due(item.due))
                        .foregroundStyle(item.missing && !item.done ? Color.red : Color.secondary)
                        .lineLimit(1)
                }
                .font(.footnote)
                .foregroundStyle(Color.secondary)
            }
            Spacer(minLength: 4)
            if item.priority == "high" { Image(systemName: "flag.fill").foregroundStyle(.red).accessibilityLabel("High priority") }
            if item.starred { Image(systemName: "star.fill").foregroundStyle(.yellow).accessibilityLabel("Starred") }
        }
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
        }
    }
}
