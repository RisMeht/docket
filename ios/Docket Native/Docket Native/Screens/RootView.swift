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
/// end. A native TabView holds the tabs with its own bar hidden (iPhone caps it
/// at five items, so a plus would push More into an overflow menu); the dock
/// floats over it, and every tab reserves room for it with a bottom inset so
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
            let room = Dock.height + 10 + lift
            TabView(selection: $router.tab) {
                Tab("Today", systemImage: "sun.max", value: AppTab.today) { TodayView().tabPage(room) }
                Tab("Calendar", systemImage: "calendar", value: AppTab.calendar) { CalendarView().tabPage(room) }
                Tab("Inbox", systemImage: "envelope", value: AppTab.inbox) { InboxView().tabPage(room) }
                Tab("Classes", systemImage: "book", value: AppTab.classes) { ClassesView().tabPage(room) }
                Tab("More", systemImage: "square.grid.2x2", value: AppTab.more) { MoreView().tabPage(room) }
            }
            .tabBarMinimizeBehavior(.never)
            .overlay(alignment: .bottom) {
                VStack(spacing: 10) {
                    UndoBar()
                    Dock()
                }
                .padding(.bottom, lift)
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

/// The dock: five tabs in a glass capsule with a glass lens behind the
/// current one, and the accent glass plus beside it. The lens springs to a
/// tapped tab, and follows a finger dragged along the bar, selecting the tab
/// under it on release with a light tick for each tab it passes.
private struct Dock: View {
    static let height: CGFloat = 64

    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var width: CGFloat = 0
    /// The finger's x while dragging along the bar.
    @State private var dragX: CGFloat?
    /// The tab under the finger.
    @State private var hover: AppTab?

    private static let tabs: [(AppTab, String, String)] = [
        (.today, "Today", "sun.max"), (.calendar, "Calendar", "calendar"), (.inbox, "Inbox", "envelope"),
        (.classes, "Classes", "book"), (.more, "More", "square.grid.2x2"),
    ]
    private static let inset: CGFloat = 4

    private var spring: Animation { reduceMotion ? .easeOut(duration: 0.15) : .spring(duration: 0.38, bounce: 0.22) }

    var body: some View {
        HStack(spacing: 10) {
            bar
            Button { router.sheet = .newTask() } label: {
                Image(systemName: "plus")
                    .font(.system(size: 24, weight: .semibold))
                    .foregroundStyle(theme.onAccent)
                    .frame(width: Self.height, height: Self.height)
                    .contentShape(.circle)
            }
            .buttonStyle(.plain)
            .glassEffect(.regular.tint(theme.accent).interactive(), in: .circle)
            .accessibilityLabel("New task")
        }
        .padding(.horizontal, 16)
        .sensoryFeedback(.selection, trigger: hover) { old, new in new != nil && old != new }
    }

    private var bar: some View {
        let slot = width / CGFloat(Self.tabs.count)
        let current = hover ?? router.tab
        let index = CGFloat(Self.tabs.firstIndex { $0.0 == current } ?? 0)
        let x = dragX.map { min(max($0 - slot / 2, 0), max(0, width - slot)) } ?? index * slot
        return ZStack(alignment: .leading) {
            // The lens: a tinted glass capsule that slides between tabs.
            if width > 0 {
                Capsule()
                    .fill(theme.accent.opacity(0.12))
                    .glassEffect(.clear.tint(theme.accent.opacity(0.10)), in: .capsule)
                    .frame(width: slot, height: Self.height - Self.inset * 2)
                    .offset(x: x)
                    .allowsHitTesting(false)
            }
            HStack(spacing: 0) {
                ForEach(Self.tabs, id: \.0) { tab, title, symbol in
                    label(tab, title, symbol, on: current == tab)
                }
            }
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .contentShape(.capsule)
        .gesture(
            DragGesture(minimumDistance: 0)
                .onChanged { v in
                    let t = tab(at: v.location.x)
                    if dragX != nil || abs(v.translation.width) > 8 {
                        withAnimation(.interactiveSpring(duration: 0.22)) { dragX = v.location.x }
                    }
                    if hover != t { withAnimation(spring) { hover = t } }
                }
                .onEnded { v in
                    let t = tab(at: v.location.x)
                    withAnimation(spring) {
                        dragX = nil
                        hover = nil
                        router.tab = t
                    }
                }
        )
        .padding(Self.inset)
        .glassEffect(.regular.interactive(), in: .capsule)
    }

    private func tab(at x: CGFloat) -> AppTab {
        guard width > 0 else { return router.tab }
        let i = Int((x / width * CGFloat(Self.tabs.count)).rounded(.down))
        return Self.tabs[min(max(i, 0), Self.tabs.count - 1)].0
    }

    private func label(_ tab: AppTab, _ title: String, _ symbol: String, on: Bool) -> some View {
        VStack(spacing: 3) {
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
        .frame(maxWidth: .infinity)
        .frame(height: Self.height - Self.inset * 2)
        .contentShape(.rect)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(title)
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
        .accessibilityAction { router.tab = tab }
    }
}
