import SwiftUI

enum AppSheet: String, Identifiable {
    case search, inbox, ask, newTask
    var id: String { rawValue }
}

/// Search, Inbox (with unread badge), Ask Docket and New task, on every tab.
private struct AppToolbar: ViewModifier {
    @Environment(Store.self) private var store
    @State private var sheet: AppSheet?

    func body(content: Content) -> some View {
        content
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) { Button("Search", systemImage: "magnifyingglass") { sheet = .search } }
                ToolbarItem(placement: .topBarTrailing) { Button("Inbox", systemImage: "tray") { sheet = .inbox }.badge(store.unread) }
                ToolbarItem(placement: .topBarTrailing) { Button("Ask Docket", systemImage: "sparkles") { sheet = .ask } }
                ToolbarSpacer(.fixed, placement: .topBarTrailing)
                ToolbarItem(placement: .topBarTrailing) { Button("New task", systemImage: "plus") { sheet = .newTask } }
            }
            .sheet(item: $sheet) { which in
                switch which {
                case .search: SearchSheet()
                case .inbox: InboxSheet()
                case .ask: AskSheet()
                case .newTask: NewTaskSheet()
                }
            }
            #if DEBUG
            .task { if ProcessInfo.processInfo.arguments.contains("-newTask") && store.demo { sheet = .newTask } }
            #endif
    }
}

extension View {
    func appToolbar() -> some View { modifier(AppToolbar()) }
}
