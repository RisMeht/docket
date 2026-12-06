import SwiftUI

struct RootView: View {
    @Environment(Store.self) private var store
    @Environment(\.scenePhase) private var phase
    /// Bloom by default; More will offer the others. `-theme night` picks one at launch.
    @AppStorage("theme") private var themeID = Theme.ID.bloom.rawValue

    var body: some View {
        let theme = Theme.named(themeID).withAccent(store.accentHex)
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

/// The tab bar is the system's own (iOS 26 Liquid Glass TabView bar):
/// Today, Calendar, Classes and More, with New task as the separate round
/// button at the trailing end (`Tab(role: .search)`, which the system draws
/// apart from the others). iPhone shows at most five items before adding a
/// "•••" overflow tab, so Inbox moved to the bell in the top bar, which
/// already lists every inbox item with the unread badge. Tapping the plus
/// never selects it: the selection binding opens the New task sheet instead.
private struct MainTabs: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(CheckOff.self) private var checkOff

    var body: some View {
        @Bindable var router = router
        let selection = Binding<AppTab>(
            get: { router.tab },
            set: { new in
                if new == .newTask { router.sheet = .newTask() } else { router.tab = new }
            }
        )
        TabView(selection: selection) {
            Tab("Today", systemImage: "sun.max", value: AppTab.today) { TodayView() }
            Tab("Calendar", systemImage: "calendar", value: AppTab.calendar) { CalendarView() }
            Tab("Classes", systemImage: "book", value: AppTab.classes) { ClassesView() }
            Tab("More", systemImage: "square.grid.2x2", value: AppTab.more) { MoreView() }
            Tab("New task", systemImage: "plus", value: AppTab.newTask, role: .search) { Color.clear }
        }
        .tabBarMinimizeBehavior(.never)
        .overlay(alignment: .bottom) {
            // Just above the tab bar.
            UndoBar().padding(.bottom, 64)
        }
        .overlay { if checkOff.celebrating { Celebration() } }
        .sensoryFeedback(.impact(weight: .light), trigger: checkOff.taps)
        .sheet(item: $router.sheet) { sheet in
            switch sheet {
            case .newTask(let text): NewTaskSheet(initial: text)
            case .ask(let q): AskSheet(question: q)
            case .catchUp: CatchUpSheet()
            case .focus(let item): FocusSheet(item: item)
            }
        }
        .alert("Couldn't save", isPresented: Binding(get: { store.error != nil && store.signedIn == true }, set: { if !$0 { store.error = nil } })) {
            Button("OK") { store.error = nil }
        } message: { Text(store.error ?? "") }
        #if DEBUG
        .task {
            let args = ProcessInfo.processInfo.arguments
            guard store.demo else { return }
            try? await Task.sleep(for: .milliseconds(600))
            if args.contains("-newTask") { router.sheet = .newTask() }
            if args.contains("-catchUp") { router.sheet = .catchUp }
            if let i = args.firstIndex(of: "-tab"), i + 1 < args.count {
                router.tab = ["calendar": .calendar, "classes": .classes, "more": .more][args[i + 1]] ?? .today
            }
            if args.contains("-scrollEnd") { router.jumpDay = "end" }
            if args.contains("-scrollList") { router.jumpDay = "list" }
        }
        #endif
    }
}
