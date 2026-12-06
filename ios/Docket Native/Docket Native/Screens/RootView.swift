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

/// The web's phone tab bar (app-shell/mobile-nav.tsx): Today, Calendar,
/// Inbox, Classes, More in a floating Liquid Glass capsule that never
/// minimizes, and the New task plus as a round glass button at its trailing
/// end. A native TabView holds the tabs with its own bar hidden: iPhone caps
/// the native bar at five items, and a plus as a sixth `Tab(role: .search)`
/// turns into a "•••" overflow tab (checked again on iOS 26.5). The dock
/// (GlassTabBar, a copy of the native behavior) floats over it, and every tab reserves room for it with a bottom inset so
/// the last rows always scroll clear of the bar.
private struct MainTabs: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(CheckOff.self) private var checkOff

    var body: some View {
        @Bindable var router = router
        GeometryReader { geo in
            // No home indicator (iPhone SE): lift the dock off the edge.
            let lift: CGFloat = geo.safeAreaInsets.bottom > 0 ? 0 : 8
            let room = Dock.height + 24 + lift
            TabView(selection: $router.tab) {
                Tab("Today", systemImage: "sun.max", value: AppTab.today) { TodayView().tabPage(room) }
                Tab("Calendar", systemImage: "calendar", value: AppTab.calendar) { CalendarView().tabPage(room) }
                Tab("Inbox", systemImage: "envelope", value: AppTab.inbox) { InboxView().tabPage(room) }
                Tab("Classes", systemImage: "book", value: AppTab.classes) { ClassesView().tabPage(room) }
                Tab("More", systemImage: "square.grid.2x2", value: AppTab.more) { MoreView().tabPage(room) }
            }
            .overlay(alignment: .bottom) {
                // Reaches the screen's bottom edge, under the home indicator too.
                BottomScrim(height: Dock.height + 8 + lift + geo.safeAreaInsets.bottom)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                    .ignoresSafeArea()
            }
            .overlay(alignment: .bottom) {
                VStack(spacing: 10) {
                    UndoBar()
                    Dock()
                }
                .padding(.bottom, lift)
                // The keyboard covers the dock rather than pushing it up.
                .ignoresSafeArea(.keyboard, edges: .bottom)
            }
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
                router.tab = ["calendar": .calendar, "inbox": .inbox, "classes": .classes, "more": .more][args[i + 1]] ?? .today
            }
            if args.contains("-scrollEnd") { router.jumpDay = "end" }
            if args.contains("-scrollList") { router.jumpDay = "list" }
        }
        #endif
    }
}

private extension View {
    /// A tab's page: the system bar hidden, and room at the bottom of every
    /// scroll view in it (pushed pages too) so the last rows scroll clear of
    /// the dock. Content margins flow through NavigationStack; a safe area
    /// inset applied out here does not.
    func tabPage(_ room: CGFloat) -> some View {
        toolbarVisibility(.hidden, for: .tabBar)
            .contentMargins(.bottom, room, for: .scrollContent)
    }
}

/// The dock: five tabs in GlassTabBar, and the accent glass plus
/// beside it at the same height, centered on the same line.
private struct Dock: View {
    static let height: CGFloat = 64

    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Namespace private var glass

    private static let tabs: [AppTab] = [.today, .calendar, .inbox, .classes, .more]
    private static let meta: [AppTab: (String, String)] = [
        .today: ("Today", "sun.max"), .calendar: ("Calendar", "calendar"), .inbox: ("Inbox", "envelope"),
        .classes: ("Classes", "book"), .more: ("More", "square.grid.2x2"),
    ]

    var body: some View {
        @Bindable var router = router
        GlassEffectContainer(spacing: 10) {
            HStack(alignment: .center, spacing: 10) {
                GlassTabBar(tabs: Self.tabs, selection: $router.tab, height: Self.height, tint: theme.accent, namespace: glass) { tab, on in
                    label(tab, on: on)
                } accessibilityLabel: { Self.meta[$0]?.0 ?? "" }
                Button { router.sheet = .newTask() } label: {
                    Image(systemName: "plus")
                        .font(.system(size: 24, weight: .semibold))
                        .foregroundStyle(theme.onAccent)
                        .frame(width: Self.height, height: Self.height)
                        .contentShape(.circle)
                }
                .buttonStyle(.plain)
                .glassEffect(.regular.tint(theme.accent).interactive(), in: .circle)
                .glassEffectID("plus", in: glass)
                .frame(width: Self.height, height: Self.height)
                .accessibilityLabel("New task")
            }
        }
        .padding(.horizontal, 16)
    }

    private func label(_ tab: AppTab, on: Bool) -> some View {
        let (title, symbol) = Self.meta[tab] ?? ("", "circle")
        return VStack(spacing: 3) {
            Image(systemName: symbol)
                .font(.system(size: 21, weight: on ? .semibold : .regular))
                .symbolVariant(on ? .fill : .none)
                .frame(height: 24)
                .overlay(alignment: .topTrailing) {
                    if tab == .inbox, store.unread > 0 {
                        Text("\(store.unread)").font(.system(size: 11, weight: .bold)).foregroundStyle(.white)
                            .padding(.horizontal, 5).frame(minWidth: 17, minHeight: 17)
                            .background(Color.red, in: .capsule).offset(x: 10, y: -6)
                    }
                }
            Text(title)
                .font(.system(size: 11, weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .foregroundStyle(on ? theme.accent : theme.ink.opacity(0.75))
    }
}

/// Behind the dock: frosted wallpaper from just above the dock down to the
/// screen edge, so rows never peek between the bar and the plus or under the
/// home indicator. One material layer with a short fade at its top edge.
private struct BottomScrim: View {
    let height: CGFloat

    var body: some View {
        Rectangle()
            .fill(.thinMaterial)
            .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: min(1, 16 / max(height, 1)))], startPoint: .top, endPoint: .bottom))
            .frame(height: height)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
