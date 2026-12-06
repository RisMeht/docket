import SwiftUI

struct RootView: View {
    @Environment(Store.self) private var store
    @Environment(\.scenePhase) private var phase
    /// Bloom by default; More will offer the others. `-theme night` picks one at launch.
    @AppStorage("theme") private var themeID = Theme.ID.bloom.rawValue

    var body: some View {
        let theme = Theme.named(themeID)
        ThemedRoot()
            .environment(\.theme, theme)
            .preferredColorScheme(theme.scheme)
            .task { await store.load() }
            .onChange(of: phase) { _, new in
                if new == .active { Task { await store.refreshIfStale(); store.rebuild() } }
            }
    }
}

private struct ThemedRoot: View {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme

    var body: some View {
        Group {
            switch store.signedIn {
            case nil: ZStack { Wallpaper(); ProgressView().controlSize(.large) }
            case false?: SignInView()
            default: MainTabs()
            }
        }
        .tint(theme.accent)
    }
}

private struct MainTabs: View {
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff

    var body: some View {
        TabView {
            Tab("Today", systemImage: "sun.max") { TodayView() }
            Tab("Calendar", systemImage: "calendar") { ComingSoon(title: "Calendar", symbol: "calendar") }
            Tab("Classes", systemImage: "books.vertical") { ComingSoon(title: "Classes", symbol: "books.vertical") }
            Tab("Rewards", systemImage: "diamond") { ComingSoon(title: "Rewards", symbol: "diamond") }
            Tab("More", systemImage: "square.grid.2x2") { MoreView() }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
        .overlay { if checkOff.celebrating { Celebration() } }
        .sensoryFeedback(.impact(weight: .light), trigger: checkOff.taps)
        .alert("Couldn't save", isPresented: Binding(get: { store.error != nil && store.signedIn == true }, set: { if !$0 { store.error = nil } })) {
            Button("OK") { store.error = nil }
        } message: { Text(store.error ?? "") }
    }
}
