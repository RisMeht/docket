import SwiftUI

enum AppSheet: String, Identifiable {
    case search, inbox, ask, newTask
    var id: String { rawValue }
}

extension EnvironmentValues {
    /// Opens one of the toolbar's sheets from inside a screen (Up next's Ask).
    @Entry var openAppSheet: (AppSheet) -> Void = { _ in }
}

/// Inbox (with unread badge), Search, Ask Docket and New task, on every tab.
/// The plus morphs into the New task sheet.
private struct AppToolbar: ViewModifier {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @State private var sheet: AppSheet?
    @Namespace private var morph

    func body(content: Content) -> some View {
        content
            .environment(\.openAppSheet) { sheet = $0 }
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button("Inbox", systemImage: "tray") { sheet = .inbox }.badge(store.unread)
                    Button("Search", systemImage: "magnifyingglass") { sheet = .search }
                    Button { sheet = .ask } label: { AskOrb(size: 22) }
                        .accessibilityLabel("Ask Docket")
                }
                ToolbarSpacer(.fixed, placement: .topBarTrailing)
                ToolbarItem(placement: .topBarTrailing) {
                    Button { sheet = .newTask } label: {
                        Image(systemName: "plus").foregroundStyle(theme.onAccent)
                    }
                    .buttonStyle(.glassProminent)
                    .accessibilityLabel("New task")
                }
                .matchedTransitionSource(id: AppSheet.newTask, in: morph)
            }
            .sheet(item: $sheet) { which in
                switch which {
                case .search: SearchSheet()
                case .inbox: InboxSheet()
                case .ask: AskSheet()
                case .newTask: NewTaskSheet().navigationTransition(.zoom(sourceID: AppSheet.newTask, in: morph))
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
