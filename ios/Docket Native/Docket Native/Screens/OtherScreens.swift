import SwiftUI

/// Tabs not built natively yet.
struct ComingSoon: View {
    let title: String
    let symbol: String

    var body: some View {
        NavigationStack {
            ZStack {
                Wallpaper()
                ContentUnavailableView {
                    Label(title, systemImage: symbol)
                } description: {
                    Text("Not in the native app yet.")
                } actions: {
                    Link("Open on docketplanner.me", destination: docketURL.appending(path: title == "Classes" ? "courses" : title.lowercased())).buttonStyle(.glass)
                }
                .glassPanel(32)
                .fixedSize(horizontal: false, vertical: true)
                .padding(16)
            }
            .navigationTitle(title)
            .appToolbar()
        }
    }
}

struct MoreView: View {
    @Environment(Store.self) private var store

    var body: some View {
        NavigationStack {
            List {
                Section {
                    LabeledContent("Name", value: store.me?.name ?? "")
                    LabeledContent("Email", value: store.me?.email ?? "")
                }
                .panelRow()
                Section {
                    Link(destination: docketURL.appending(path: "more")) { Label("Everything else on the web", systemImage: "safari") }
                }
                .panelRow()
                Section {
                    Button("Sign out", systemImage: "rectangle.portrait.and.arrow.right", role: .destructive) { Task { await store.signOut() } }
                }
                .panelRow()
            }
            .wallpaperList()
            .navigationTitle("More")
            .appToolbar()
        }
    }
}

private struct SheetFrame<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            content
                .navigationTitle(title)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
}

struct SearchSheet: View {
    @Environment(Store.self) private var store
    @State private var query = ""

    private var results: [Item] {
        let q = query.trimmingCharacters(in: .whitespaces)
        guard !q.isEmpty else { return [] }
        let all = store.board.all.flatMap(\.items) + store.board.missing.flatMap(\.items) + store.board.done
        return Array(all.filter { $0.title.localizedStandardContains(q) || ($0.course ?? "").localizedStandardContains(q) }.prefix(50))
    }

    var body: some View {
        SheetFrame(title: "Search") {
            List(results) { ItemRow(item: $0) }
                .overlay {
                    if results.isEmpty {
                        if query.isEmpty { ContentUnavailableView("Search your work", systemImage: "magnifyingglass", description: Text("Assignments and tasks, by name or class.")) }
                        else { ContentUnavailableView.search(text: query) }
                    }
                }
                .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Assignments and tasks")
        }
    }
}

struct InboxSheet: View {
    @Environment(Store.self) private var store

    var body: some View {
        SheetFrame(title: "Inbox") {
            List(store.inbox) { item in
                Label {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(item.title).font(.body.weight(item.unread ? .semibold : .regular)).lineLimit(2)
                        Text(item.subtitle).font(.footnote).foregroundStyle(.secondary).lineLimit(1)
                    }
                } icon: { Image(systemName: item.symbol) }
                .badge(item.unread ? Text("New") : nil)
            }
            .overlay { if store.inbox.isEmpty { ContentUnavailableView("Nothing new", systemImage: "tray") } }
        }
    }
}

struct AskSheet: View {
    var body: some View {
        SheetFrame(title: "Ask Docket") {
            ContentUnavailableView {
                Label("Ask Docket", systemImage: "sparkles")
            } description: {
                Text("Not in the native app yet.")
            } actions: {
                Link("Open Docket on the web", destination: docketURL.appending(path: "today")).buttonStyle(.glass)
            }
        }
    }
}
