import SwiftUI

/// Today, kept calm: the greeting, Up next, the glass Week / Next / All /
/// Missing / Done slider (pinned under the top bar once you scroll past it),
/// then the list by day. Rewards, the day strip and the missing card live
/// elsewhere (Rewards, Calendar, Catch up and the Missing filter).
struct TodayView: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The scroll view's top inset (below the top bar), where the slider pins.
    @State private var topInset: CGFloat = 0

    private var spring: Animation? { reduceMotion ? nil : .spring(duration: 0.45, bounce: 0.15) }

    var body: some View {
        let board = store.board
        let filter = router.filter
        let groups = board.groups(filter)
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    // Every block and every day panel is its own lazy child, so
                    // only what is on screen is built.
                    LazyVStack(alignment: .leading, spacing: 16, pinnedViews: [.sectionHeaders]) {
                        GlassEffectContainer(spacing: 16) {
                            VStack(spacing: 16) {
                                HeroCard()
                                if store.snap.canvas?.lastSyncStatus == "error" { syncWarning }
                                UpNextCard()
                            }
                        }
                        Section {
                            if groups.isEmpty {
                                EmptyList(filter: filter).transition(.opacity)
                            } else {
                                ForEach(groups) { g in
                                    DaySection(group: g, filter: filter).equatable()
                                        .id("day-\(g.id)")
                                        .transition(.asymmetric(insertion: .opacity.combined(with: .offset(y: 14)), removal: .opacity))
                                }
                            }
                            Color.clear.frame(height: 1).id("end")
                        } header: {
                            FilterBar(topInset: topInset).id("list")
                        }
                    }
                    .padding(.horizontal, 20)
                    .padding(.top, 8)
                    .padding(.bottom, 24)
                    .animation(spring, value: filter)
                }
                .scrollIndicators(.hidden)
                .onScrollGeometryChange(for: CGFloat.self) { $0.contentInsets.top } action: { _, new in topInset = new }
                .onChange(of: router.jumpDay) { _, day in
                    guard let day else { return }
                    router.jumpDay = nil
                    // A filter change may land in the same tick; let its sections exist first.
                    Task { @MainActor in
                        try? await Task.sleep(for: .milliseconds(60))
                        withAnimation(spring) { proxy.scrollTo(day == "list" || day == "end" ? day : "day-\(day)", anchor: day == "end" ? .bottom : .top) }
                    }
                }
            }
            .background { Wallpaper() }
            .docketTopBar()
            .refreshable { await store.load() }
            .onChange(of: router.filter) { store.releaseHeld() }
        }
    }

    private var syncWarning: some View {
        Label {
            VStack(alignment: .leading, spacing: 2) {
                Text("Canvas couldn't sync").font(.body.weight(.semibold))
                Text(store.snap.canvas?.lastSyncError ?? "Reconnect Canvas on docketplanner.me.").font(.subheadline).foregroundStyle(theme.secondaryInk)
            }
        } icon: { Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(theme.warning) }
        .glassCard(padding: 18)
    }
}

extension View {
    /// Today's glass surface: Liquid Glass in a 28pt rounded rectangle.
    func glassCard(padding: CGFloat = 22) -> some View {
        self.padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .glassEffect(.regular, in: .rect(cornerRadius: 28, style: .continuous))
    }
}

// MARK: Hero

private struct HeroCard: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme

    private var cal: Calendar { store.calendar }
    private var xmas: Bool { Theme.season() && store.snap.xmas?.xmas != false }

    private var greeting: String {
        let c = cal.dateComponents([.month, .day, .hour], from: .now)
        if xmas && c.month == 12 && c.day == 25 { return "Merry Christmas" }
        if xmas && c.month == 12 && c.day == 24 { return "Merry Christmas Eve" }
        if xmas && ((c.month == 12 && c.day == 31) || (c.month == 1 && c.day == 1)) { return "Happy New Year" }
        return c.hour! < 12 ? "Good morning" : c.hour! < 18 ? "Good afternoon" : "Good evening"
    }

    private var countdown: String? {
        let c = cal.dateComponents([.month, .day], from: .now)
        guard xmas, c.month == 12, c.day! < 25 else { return nil }
        let n = 25 - c.day!
        return "\(n) \(n == 1 ? "day" : "days") to Christmas"
    }

    var body: some View {
        let board = store.board
        let first = store.me?.name.split(separator: " ").first.map(String.init)
        let day = Formats(cal).longDay(.now)
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .center, spacing: 10) {
                // One line always: the countdown drops off before anything wraps.
                ViewThatFits(in: .horizontal) {
                    if let countdown { Text("\(day) · \(countdown)").lineLimit(1) }
                    Text(day).lineLimit(1)
                }
                .font(.subheadline.weight(.medium))
                .foregroundStyle(theme.secondaryInk)
                .frame(maxWidth: .infinity, alignment: .leading)
                if let p = store.progress { streak(p) }
            }

            Text(first.map { "\(greeting), \($0)" } ?? greeting)
                .serif(32, weight: .semibold)
                .tracking(-0.4)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .foregroundStyle(theme.ink)
                .accessibilityAddTraits(.isHeader)

            summary(board)

            if board.missingCount > 0 { catchUp(board) }
        }
        .padding(.vertical, 2)
        .glassCard(padding: 20)
    }

    private func streak(_ p: RewardsProgress) -> some View {
        Button { router.open(.rewards) } label: {
            HStack(spacing: 3) {
                FlameArt(lit: p.streak > 0, size: 18)
                CountUp(value: p.streak)
                    .font(.system(.subheadline, design: .rounded, weight: .semibold))
                    .foregroundStyle(p.streak > 0 ? theme.flame : theme.secondaryInk)
            }
            .padding(.leading, 8).padding(.trailing, 10).padding(.vertical, 5)
            .background((p.streak > 0 ? theme.flame : theme.secondaryInk).opacity(0.12), in: .capsule)
            .fixedSize()
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(p.streak) day streak. Open Rewards")
    }

    /// "1 due today · 1 missing · 6h of work", one quiet line.
    private func summary(_ board: Board) -> some View {
        let m = board.workMinutes
        let work = m >= 15 ? formatMinutes(m < 60 ? (m / 5) * 5 : Int((Double(m) / 30).rounded()) * 30) + " of work" : nil
        return ViewThatFits(in: .horizontal) {
            summaryLine(board, work: work)
            summaryLine(board, work: nil)
        }
        .font(.callout)
        .foregroundStyle(theme.secondaryInk)
    }

    private func summaryLine(_ board: Board, work: String?) -> some View {
        HStack(spacing: 6) {
            Button("\(board.dueToday) due today") {
                router.filter = .week; router.jumpDay = Formats(store.calendar).key(.now)
            }
            if board.missingCount > 0 {
                dot
                Button("\(board.missingCount) missing") { router.filter = .missing; router.jumpDay = "list" }
                    .foregroundStyle(theme.danger)
            }
            if let work { dot; Text(work) }
        }
        .buttonStyle(.plain)
        .lineLimit(1)
        .fixedSize()
        .monospacedDigit()
    }

    private var dot: some View { Text("·").accessibilityHidden(true) }

    /// The slim red row that opens Catch up.
    private func catchUp(_ board: Board) -> some View {
        let oldest = board.catchUp.compactMap(\.due).min()
        return Button { router.sheet = .catchUp } label: {
            HStack(spacing: 8) {
                Image(systemName: "exclamationmark.circle.fill")
                Text("Catch up").fontWeight(.semibold)
                if let oldest {
                    let late = lateLabel(oldest, cal: store.calendar)
                    Text(board.catchUp.count == 1 ? late : "Oldest is \(late)")
                        .foregroundStyle(theme.danger.opacity(0.8))
                        .lineLimit(1)
                }
                Spacer(minLength: 4)
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold))
            }
            .font(.subheadline)
            .foregroundStyle(theme.danger)
            .padding(.horizontal, 14)
            .frame(minHeight: 36)
            .background(theme.danger.opacity(0.11), in: .capsule)
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .padding(.top, 4)
        .accessibilityLabel("Catch up on \(board.missingCount) missing")
    }
}

// MARK: Up next (today/whats-next.tsx)

private struct UpNextCard: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL

    var body: some View {
        let pick = store.board.picks.first
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text("Up next").font(.subheadline.weight(.semibold)).foregroundStyle(theme.accent)
                Spacer()
                Menu {
                    if let pick {
                        Button("Ask Docket about this", systemImage: "sparkles") { router.sheet = .ask(askPrompt(pick)) }
                    }
                    Button("Plan tonight", systemImage: "moon") { openURL(URL(string: "today?plan=tonight", relativeTo: docketURL)!) }
                } label: {
                    Image(systemName: "ellipsis")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(theme.secondaryInk)
                        .frame(width: 44, height: 28)
                        .contentShape(.rect)
                }
                .accessibilityLabel("More for Up next")
                .padding(.trailing, -10)
            }

            if let pick {
                Button { openURL(pick.item.openURL) } label: {
                    Text(pick.item.title)
                        .font(.title2.weight(.semibold))
                        .foregroundStyle(theme.ink)
                        .multilineTextAlignment(.leading)
                        .lineLimit(2)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(.plain)
                TimelineView(.periodic(from: .now, by: 60)) { _ in dueLine(pick) }

                HStack(spacing: 10) {
                    Button { router.sheet = .focus(pick.item) } label: {
                        Label("Focus", systemImage: "timer").lineLimit(1).frame(maxWidth: .infinity).padding(.vertical, 4)
                    }
                    .buttonStyle(.borderedProminent)
                    Button { openURL(pick.item.openURL) } label: {
                        Text(pick.item.kind == .assignment && pick.item.turnIn ? "Turn it in" : "Open").lineLimit(1).frame(maxWidth: .infinity).padding(.vertical, 4)
                    }
                    .buttonStyle(.bordered)
                    .tint(theme.accent)
                }
                .buttonBorderShape(.capsule)
                .font(.body.weight(.semibold))
                .controlSize(.regular)
                .padding(.top, 10)
            } else {
                Text("You're all clear").font(.title2.weight(.semibold)).foregroundStyle(theme.ink)
                Text("Nothing is due in the next two weeks.").font(.subheadline).foregroundStyle(theme.secondaryInk)
                Button("Add a task", systemImage: "plus") { router.sheet = .newTask() }
                    .buttonStyle(.bordered).buttonBorderShape(.capsule).font(.body.weight(.semibold))
                    .padding(.top, 8)
            }
        }
        .glassCard(padding: 20)
    }

    private func dueLine(_ p: Pick) -> some View {
        let fmt = Formats(store.calendar)
        let color = p.tone == .danger ? theme.danger : theme.warning
        return Group {
            if p.why == .late {
                Text(p.when.prefix(1).uppercased() + p.when.dropFirst()).fontWeight(.semibold).foregroundStyle(theme.danger)
            } else if p.tone == .calm {
                Text(fmt.due(p.item.due)).foregroundStyle(theme.secondaryInk)
            } else {
                Text(fmt.due(p.item.due)).foregroundStyle(theme.secondaryInk) + Text(" · \(p.when)").fontWeight(.semibold).foregroundStyle(color)
            }
        }
        .font(.subheadline)
        .lineLimit(1)
        .minimumScaleFactor(0.85)
        .monospacedDigit()
    }

    private func askPrompt(_ p: Pick) -> String {
        "Help me get started on “\(p.item.title)”\(p.when.isEmpty ? "" : " (\(p.when))")."
    }
}

private extension Item {
    /// Handed in through Canvas (so "Turn it in" rather than "Open").
    var turnIn: Bool { how.map { ["File upload", "Text answer", "Website link", "Audio or video", "Annotation"].contains(where: $0.contains) } ?? false }
}

func lateLabel(_ due: Date, cal: Calendar, now: Date = .now) -> String {
    let days = cal.dateComponents([.day], from: cal.startOfDay(for: due), to: cal.startOfDay(for: now)).day ?? 0
    if days <= 0 { return "Due earlier today" }
    if days == 1 { return "1 day late" }
    if days < 14 { return "\(days) days late" }
    return "\(days / 7) weeks late"
}

// MARK: The slider (Week, Next, All, Missing, Done)

/// The list's glass slider. Pinned under the top bar once scrolled past,
/// over a frosted band so rows never show through behind it.
private struct FilterBar: View {
    let topInset: CGFloat
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @State private var pinned = false

    var body: some View {
        @Bindable var router = router
        let b = store.board
        GlassSlider(values: TaskFilter.allCases, selection: $router.filter, height: 48, tint: theme.accent) { f, on in
            let n = count(f, b)
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(f.short)
                    .font(.system(size: 15, weight: on ? .semibold : .medium))
                    .foregroundStyle(on ? theme.accent : theme.ink)
                if n > 0 {
                    Text("\(n)")
                        .font(.system(size: 12, weight: .medium))
                        .monospacedDigit()
                        .foregroundStyle(f == .missing ? theme.danger : theme.secondaryInk)
                }
            }
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .padding(.horizontal, 2)
        } accessibilityLabel: { f in
            let n = count(f, b)
            return "\(f.short), \(n)"
        }
        .padding(.vertical, 8)
        .background {
            // The frosted band behind the pinned slider, reaching up under the top bar.
            Rectangle()
                .fill(.ultraThinMaterial)
                .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .black, location: 0.8), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom))
                .padding(.top, -topInset)
                .padding(.bottom, -10)
                .padding(.horizontal, -20)
                .opacity(pinned ? 1 : 0)
                .animation(.easeOut(duration: 0.18), value: pinned)
        }
        .onGeometryChange(for: Bool.self) { $0.frame(in: .scrollView).minY <= topInset + 0.5 } action: { pinned = $0 }
    }

    private func count(_ f: TaskFilter, _ b: Board) -> Int {
        switch f {
        case .week: b.weekCount
        case .next: b.nextCount
        case .all: b.allCount
        case .missing: b.missingCount
        case .done: b.done.count
        }
    }
}

/// One day: a quiet header, then the day's rows in one glass panel with
/// hairlines between them.
private struct DaySection: View, Equatable {
    let group: DayGroup
    let filter: TaskFilter
    @Environment(\.theme) private var theme

    nonisolated static func == (a: Self, b: Self) -> Bool { a.group == b.group && a.filter == b.filter }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                if let c = group.color { Circle().fill(Color(hex: c)).frame(width: 10, height: 10) }
                Text(group.title).font(.title3.weight(.semibold)).foregroundStyle(group.isToday ? theme.accent : theme.ink).lineLimit(1)
                if !group.isToday, !group.date.isEmpty { Text(group.date).font(.subheadline).foregroundStyle(theme.secondaryInk).lineLimit(1) }
                Spacer()
                Text("\(group.items.count)").font(.subheadline.weight(.medium)).monospacedDigit().foregroundStyle(theme.secondaryInk)
            }
            .padding(.horizontal, 6)
            .accessibilityAddTraits(.isHeader)
            RowPanel(items: group.items, timeOnly: group.timeOnly)
        }
        .padding(.top, 4)
    }
}

/// What a tab says when it has nothing.
private struct EmptyList: View {
    let filter: TaskFilter
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme

    var body: some View {
        Group {
            switch filter {
            case .week: WeekDone()
            case .next: line("Nothing due next week yet.", add: true)
            case .all: line("Nothing left to do. You're all caught up.", add: true)
            case .missing: line("Nothing missing. Everything is turned in, excused or not due yet.")
            case .done: line("Nothing finished yet.")
            }
        }
        .glassCard(padding: 0)
    }

    private func line(_ text: String, add: Bool = false) -> some View {
        VStack(spacing: 14) {
            Text(text).font(.body.weight(.medium)).foregroundStyle(theme.ink).multilineTextAlignment(.center)
            if add { Button("Add a task") { router.sheet = .newTask() }.buttonStyle(.bordered).buttonBorderShape(.capsule).font(.body.weight(.semibold)) }
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 24).padding(.vertical, 40)
    }
}

/// The end of the week: everything due through Sunday is done.
private struct WeekDone: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme

    var body: some View {
        let b = store.board
        VStack(spacing: 8) {
            Image(systemName: "checkmark")
                .font(.system(size: 28, weight: .bold))
                .foregroundStyle(theme.success)
                .frame(width: 64, height: 64)
                .background(theme.success.opacity(0.15), in: .circle)
                .symbolEffect(.bounce, value: b.doneThisWeek)
            Text("You're done for the week").font(.title2.weight(.semibold)).foregroundStyle(theme.ink).padding(.top, 12)
            Text((b.doneThisWeek > 0 ? "\(b.doneThisWeek) thing\(b.doneThisWeek == 1 ? "" : "s") finished this week. " : "Nothing left due through Sunday. ")
                 + (b.missingCount > 0 ? "When you're ready, \(b.missingCount) missing \(b.missingCount == 1 ? "thing is" : "things are") waiting in Catch up." : "Enjoy it."))
                .font(.body).foregroundStyle(theme.secondaryInk).multilineTextAlignment(.center)
            HStack(spacing: 8) {
                if b.missingCount > 0 { Button("Catch up on \(b.missingCount)") { router.sheet = .catchUp }.buttonStyle(.borderedProminent).buttonBorderShape(.capsule).tint(theme.danger) }
                if b.nextCount > 0 { Button("Next week \(b.nextCount)") { router.filter = .next }.buttonStyle(.bordered).buttonBorderShape(.capsule) }
            }
            .font(.callout.weight(.semibold))
            .padding(.top, 14)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 20).padding(.vertical, 36)
    }
}
