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
/// end. A native TabView holds the tabs; its own bar can't take the plus
/// (iPhone caps it at five items, so a sixth search-slot tab sends More into
/// an overflow menu), so the same glass dock the web draws sits in its place.
private struct MainTabs: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(CheckOff.self) private var checkOff

    var body: some View {
        @Bindable var router = router
        TabView(selection: $router.tab) {
            Tab("Today", systemImage: "sun.max", value: AppTab.today) { TodayView().hideSystemTabBar() }
            Tab("Calendar", systemImage: "calendar", value: AppTab.calendar) { CalendarView().hideSystemTabBar() }
            Tab("Inbox", systemImage: "envelope", value: AppTab.inbox) { InboxView().hideSystemTabBar() }
            Tab("Classes", systemImage: "book", value: AppTab.classes) { ClassesView().hideSystemTabBar() }
            Tab("More", systemImage: "square.grid.2x2", value: AppTab.more) { MoreView().hideSystemTabBar() }
        }
        .tabBarMinimizeBehavior(.never)
        .safeAreaInset(edge: .bottom, spacing: 0) { Dock() }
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
        }
        #endif
    }
}

private extension View {
    func hideSystemTabBar() -> some View { toolbarVisibility(.hidden, for: .tabBar) }
}

/// The dock: a glass capsule with the five tabs and a glass lens behind the
/// current one, and the accent glass plus beside it.
private struct Dock: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Namespace private var lens

    private let tabs: [(AppTab, String, String)] = [
        (.today, "Today", "sun.max"), (.calendar, "Calendar", "calendar"), (.inbox, "Inbox", "envelope"),
        (.classes, "Classes", "book"), (.more, "More", "square.grid.2x2"),
    ]

    var body: some View {
        GlassEffectContainer(spacing: 10) {
            HStack(spacing: 10) {
                HStack(spacing: 0) {
                    ForEach(tabs, id: \.0) { tab, title, symbol in
                        let on = router.tab == tab
                        Button {
                            withAnimation(reduceMotion ? nil : .spring(duration: 0.42, bounce: 0.18)) { router.tab = tab }
                        } label: {
                            VStack(spacing: 3) {
                                Image(systemName: symbol)
                                    .font(.system(size: 20, weight: on ? .semibold : .regular))
                                    .symbolVariant(on ? .fill : .none)
                                    .scaleEffect(on ? 1 : 0.95)
                                    .overlay(alignment: .topTrailing) {
                                        if tab == .inbox, store.unread > 0 {
                                            Text("\(store.unread)").font(.system(size: 11, weight: .bold)).foregroundStyle(.white)
                                                .padding(.horizontal, 5).frame(minWidth: 17, minHeight: 17)
                                                .background(Color.red, in: .capsule).offset(x: 10, y: -6)
                                        }
                                    }
                                Text(title).font(.system(size: 10, weight: .semibold)).tracking(-0.1)
                            }
                            .foregroundStyle(on ? theme.accent : theme.ink.opacity(0.72))
                            .frame(maxWidth: .infinity, minHeight: 54)
                            .background {
                                if on { Capsule().fill(theme.ink.opacity(0.07)).matchedGeometryEffect(id: "lens", in: lens) }
                            }
                            .contentShape(.capsule)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(title)
                        .accessibilityAddTraits(on ? .isSelected : [])
                    }
                }
                .padding(4)
                .glassEffect(.regular.interactive(), in: .capsule)

                Button { router.sheet = .newTask() } label: {
                    Image(systemName: "plus")
                        .font(.system(size: 24, weight: .semibold))
                        .foregroundStyle(theme.onAccent)
                        .frame(width: 62, height: 62)
                        .contentShape(.circle)
                }
                .buttonStyle(.plain)
                .glassEffect(.regular.tint(theme.accent).interactive(), in: .circle)
                .accessibilityLabel("New task")
            }
        }
        .padding(.horizontal, 16)
        .sensoryFeedback(.selection, trigger: router.tab)
    }
}
