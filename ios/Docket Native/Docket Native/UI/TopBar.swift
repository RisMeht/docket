import SwiftUI

/// The web's phone top bar (app-shell/topbar.tsx) on every tab: the search
/// field, always shown, with its rotating hint; the Docket orb (Ask); the bell
/// with the unread badge; and the avatar. Searching swaps the page for the
/// command palette, the way the web's search sheet opens over it.
private struct TopBar: ViewModifier {
    let title: String
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @State private var query = ""
    @State private var hint = 0
    @State private var bell = false
    /// Bumped when Return is pressed in the search field; the palette runs its top row.
    @State private var submits = 0

    /// SHORT_HINTS (app-shell/rotating-hint.tsx).
    private static let hints = ["Search or ask", "Try “lab”", "Try “grades”", "Ask “due?”", "Try “dark”"]

    func body(content: Content) -> some View {
        PaletteSwitch(query: $query, submits: submits) { content }
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(Self.hints[hint]))
            // Must sit outside .searchable to receive the field's Return.
            .onSubmit(of: .search) { submits += 1 }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            // A plain, even material behind the bar, ending at its bottom edge,
            // instead of the tall progressive blur that reaches into the page.
            .scrollEdgeEffectStyle(.hard, for: .top)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) { DocketLogo(size: 28) }
                    .sharedBackgroundVisibility(.hidden)
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button { router.sheet = .ask("") } label: { AskOrb(size: 26) }
                        .accessibilityLabel("Ask Docket")
                    Button("Notifications", systemImage: "bell") { bell = true }
                        .badge(store.unread)
                }
                ToolbarSpacer(.fixed, placement: .topBarTrailing)
                ToolbarItem(placement: .topBarTrailing) { AccountMenu() }
                    .sharedBackgroundVisibility(.hidden)
            }
            .sheet(isPresented: $bell) { NotificationsSheet() }
            .task {
                while !Task.isCancelled {
                    try? await Task.sleep(for: .seconds(4))
                    hint = (hint + 1) % Self.hints.count
                }
            }
    }
}

extension View {
    func docketTopBar(_ title: String = "") -> some View { modifier(TopBar(title: title)) }
}

/// The page, or the command palette while the search field is active.
private struct PaletteSwitch<Page: View>: View {
    @Binding var query: String
    let submits: Int
    @ViewBuilder let page: Page
    @Environment(\.isSearching) private var isSearching

    var body: some View {
        if isSearching { CommandPalette(query: $query, submits: submits) } else { page }
    }
}

/// The avatar and its account menu (topbar.tsx).
private struct AccountMenu: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router

    var body: some View {
        Menu {
            Section(store.me?.email ?? "") {
                Button("Rewards", systemImage: "flame") { router.open(.rewards) }
                Button("Theme and background", systemImage: "paintpalette") { router.open(.settings) }
                Button("Settings", systemImage: "gearshape") { router.open(.settings) }
                Button("Sync with Canvas", systemImage: "arrow.clockwise") { Task { await store.syncCanvas() } }
            }
            Button("Sign out", systemImage: "rectangle.portrait.and.arrow.right", role: .destructive) { Task { await store.signOut() } }
        } label: {
            Avatar(name: store.me?.name, size: 34)
        }
        .accessibilityLabel("Your account")
    }
}

/// The bell: what's new from teachers (the inbox feed), unread first.
private struct NotificationsSheet: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List(store.inbox.sorted { $0.unread && !$1.unread }) { item in
                InboxRow(item: item)
            }
            .overlay { if store.inbox.isEmpty { ContentUnavailableView("You're all caught up", systemImage: "bell") } }
            .navigationTitle("Notifications")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } }
                ToolbarItem(placement: .primaryAction) { Button("Inbox") { dismiss(); router.tab = .inbox } }
            }
        }
        .presentationDetents([.medium, .large])
    }
}

struct InboxRow: View {
    let item: InboxItem
    @Environment(\.theme) private var theme
    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: item.symbol).font(.body).foregroundStyle(theme.accent).frame(width: 28)
            VStack(alignment: .leading, spacing: 3) {
                Text(item.title).font(.body.weight(item.unread ? .semibold : .medium)).lineLimit(2)
                Text(item.subtitle).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
            }
            Spacer(minLength: 0)
            if item.unread { Circle().fill(theme.accent).frame(width: 8, height: 8).padding(.top, 6).accessibilityLabel("New") }
        }
        .padding(.vertical, 8)
    }
}
