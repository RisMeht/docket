import SwiftUI

/// Today, ported from the website's phone layout (src/app/(app)/today/page.tsx):
/// the greeting card, Up next, Catch up, This week, Starred, then the list.
struct TodayView: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var spring: Animation? { reduceMotion ? nil : .spring(duration: 0.45, bounce: 0.15) }

    var body: some View {
        let board = store.board
        let filter = router.filter
        let groups = board.groups(filter)
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    // Every block and every day section is its own lazy child, so
                    // only what is on screen is built.
                    LazyVStack(alignment: .leading, spacing: 16) {
                        HeaderCard()
                        if store.snap.canvas?.lastSyncStatus == "error" { syncWarning }
                        UpNextCard()
                        if !board.catchUp.isEmpty { CatchUpCard() }
                        if !board.starred.isEmpty { StarredSection(items: board.starred) }
                        ListControls().id("list").padding(.top, 8)
                        if groups.isEmpty {
                            EmptyList(filter: filter)
                        } else {
                            ForEach(groups) { g in
                                DaySection(group: g, filter: filter).equatable().id("day-\(g.id)")
                            }
                        }
                        Color.clear.frame(height: 1).id("end")
                    }
                    .padding(.horizontal, 20)
                    .padding(.top, 8)
                    .padding(.bottom, 24)
                    .animation(reduceMotion ? nil : .snappy(duration: 0.28), value: filter)
                }
                .scrollIndicators(.hidden)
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
        .card(padding: 16)
    }
}

// MARK: Greeting (PageHeading + GreetingProgress)

private struct HeaderCard: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL

    private var cal: Calendar { store.calendar }
    private var xmas: Bool { Theme.season() && store.snap.xmas?.xmas != false }

    private var greeting: String {
        let c = cal.dateComponents([.month, .day, .hour], from: .now)
        if xmas && c.month == 12 && c.day == 25 { return "Merry Christmas" }
        if xmas && c.month == 12 && c.day == 24 { return "Merry Christmas Eve" }
        if xmas && ((c.month == 12 && c.day == 31) || (c.month == 1 && c.day == 1)) { return "Happy New Year" }
        return c.hour! < 12 ? "Good morning" : c.hour! < 18 ? "Good afternoon" : "Good evening"
    }

    private var eyebrow: String {
        var line = Formats(cal).longDay(.now)
        let c = cal.dateComponents([.month, .day], from: .now)
        if xmas && c.month == 12 && c.day! < 25 {
            let n = 25 - c.day!
            line += " · \(n) \(n == 1 ? "day" : "days") to Christmas"
        }
        return line
    }

    var body: some View {
        let board = store.board
        let first = store.me?.name.split(separator: " ").first.map(String.init)
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 12) {
                Text(eyebrow).font(.callout).foregroundStyle(theme.secondaryInk)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if let p = store.progress {
                    Button { router.open(.rewards) } label: {
                        HStack(spacing: 4) {
                            FlameArt(lit: p.streak > 0, size: 28)
                            CountUp(value: p.streak)
                                .font(.system(size: 24, weight: .semibold, design: .rounded))
                                .foregroundStyle(p.streak > 0 ? theme.flame : theme.secondaryInk)
                        }
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(p.streak) day streak. Open Rewards")
                }
            }
            Text(first.map { "\(greeting), \($0)" } ?? greeting)
                .font(.system(.largeTitle, weight: .bold))
                .tracking(-0.8)
                .fixedSize(horizontal: false, vertical: true)
                .foregroundStyle(theme.ink)
                .accessibilityAddTraits(.isHeader)

            Flow(spacing: 4, lineSpacing: 6) { stats(board) }
                .padding(.leading, -6)

            HStack(spacing: 8) {
                if board.missingCount > 0 {
                    Button("Catch up") { router.sheet = .catchUp }
                        .font(.callout.weight(.semibold))
                        .buttonStyle(.glassProminent)
                        .tint(theme.danger)
                }
                Button { openURL(URL(string: "today?plan=tonight", relativeTo: docketURL)!) } label: {
                    Label("Plan tonight", systemImage: "clock").font(.callout.weight(.semibold)).lineLimit(1)
                }
                .buttonStyle(.bordered)
                .buttonBorderShape(.capsule)
                .tint(theme.accent)
            }

            if let p = store.progress {
                Button { router.open(.rewards) } label: { LevelLine(p: p) }
                    .buttonStyle(.plain)
                    .padding(.top, 2)
            }
        }
        .card(26, padding: 20)
    }

    @ViewBuilder private func stats(_ board: Board) -> some View {
        Stat(value: board.dueToday, label: "due today") { router.filter = .week; router.jumpDay = Formats(store.calendar).key(.now) }
        if board.missingCount > 0 {
            Stat(value: board.missingCount, label: "missing", alert: true) { router.filter = .missing; router.jumpDay = "list" }
        }
        if board.workMinutes >= 15 {
            let m = board.workMinutes
            let rounded = m < 60 ? (m / 5) * 5 : Int((Double(m) / 30).rounded()) * 30
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(formatMinutes(rounded)).font(.callout.weight(.semibold)).monospacedDigit().foregroundStyle(theme.ink)
                Text("of work").font(.callout).foregroundStyle(theme.secondaryInk)
            }
            .padding(.horizontal, 6).padding(.vertical, 4)
            .fixedSize()
        }
    }
}

/// "1 due today", "1 missing": one quiet figure; only missing earns a color.
private struct Stat: View {
    let value: Int
    let label: String
    var alert = false
    let action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Button(action: action) {
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                CountUp(value: value).font(.callout.weight(.semibold))
                Text(label).font(.callout).fontWeight(alert ? .medium : .regular)
            }
            .foregroundStyle(alert ? theme.danger : theme.ink)
            .padding(.horizontal, alert ? 9 : 6)
            .padding(.vertical, 4)
            .background { if alert { Capsule().fill(theme.danger.opacity(0.1)) } }
            .fixedSize()
        }
        .buttonStyle(.plain)
    }
}

/// Level title, "Level N" and the XP bar, as GreetingProgress.
private struct LevelLine: View {
    let p: RewardsProgress
    @Environment(\.theme) private var theme
    var body: some View {
        let into = p.earned - p.levelFrom, span = max(1, p.levelTo - p.levelFrom)
        VStack(spacing: 6) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(p.levelTitle).font(.subheadline.weight(.semibold)).foregroundStyle(theme.ink)
                Text("Level \(p.level)").font(.footnote.weight(.medium)).foregroundStyle(theme.secondaryInk)
                Spacer(minLength: 8)
                (Text("\(into) ").foregroundStyle(theme.ink) + Text("/ \(span) XP").foregroundStyle(theme.secondaryInk))
                    .font(.footnote.weight(.medium)).monospacedDigit()
            }
            ProgressView(value: Double(into), total: Double(span)).tint(theme.accent)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(p.levelTitle), level \(p.level), \(into) of \(span) XP")
    }
}

// MARK: Up next (today/whats-next.tsx)

private struct UpNextCard: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL
    @State private var chosen: String?

    var body: some View {
        let picks = store.board.picks
        let at = max(0, picks.firstIndex { $0.id == chosen } ?? 0)
        let pick = picks.indices.contains(at) ? picks[at] : nil
        let after = Array(picks.enumerated().filter { $0.offset != at }.map(\.element).prefix(1))
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .top, spacing: 12) {
                Capsule().fill(Color(hex: pick?.item.color, fallback: theme.accent)).frame(width: 4)
                VStack(alignment: .leading, spacing: 5) {
                    HStack(spacing: 5) {
                        Text("Up next").fontWeight(.semibold).foregroundStyle(theme.accent)
                        if let pick {
                            Text("·").foregroundStyle(theme.secondaryInk)
                            Text(pick.item.kind == .task ? (pick.item.course.map { "Your task · \($0)" } ?? "Your task") : (pick.item.course ?? "")).lineLimit(1)
                        }
                    }
                    .font(.subheadline)
                    .foregroundStyle(theme.secondaryInk)
                    if let pick {
                        Button { openURL(pick.item.openURL) } label: {
                            Text(pick.item.title).font(.title2.weight(.semibold)).foregroundStyle(theme.ink).multilineTextAlignment(.leading).lineLimit(3)
                        }
                        .buttonStyle(.plain)
                        TimelineView(.periodic(from: .now, by: 60)) { _ in dueLine(pick) }
                    } else {
                        Text("You're all clear").font(.title2.weight(.semibold)).foregroundStyle(theme.ink)
                    }
                }
            }
            .fixedSize(horizontal: false, vertical: true)

            if let pick {
                HStack(spacing: 8) {
                    if picks.count > 1 {
                        Button("Something else", systemImage: "arrow.clockwise") {
                            withAnimation(.snappy) { chosen = picks[(at + 1) % picks.count].id }
                        }
                        .labelStyle(.iconOnly)
                        .buttonStyle(.bordered)
                        .buttonBorderShape(.circle)
                        .tint(theme.accent)
                    }
                    Button { router.sheet = .focus(pick.item) } label: {
                        Label("Focus", systemImage: "clock").lineLimit(1).fixedSize().frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.glassProminent)
                    Button { openURL(pick.item.openURL) } label: {
                        Text(pick.item.kind == .assignment && pick.item.turnIn ? "Turn it in" : "Open").lineLimit(1).fixedSize().frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.bordered)
                    .buttonBorderShape(.capsule)
                    .tint(theme.accent)
                }
                .font(.body.weight(.semibold))
                .controlSize(.large)
            } else {
                Button("Add a task", systemImage: "plus") { router.sheet = .newTask() }
                    .buttonStyle(.bordered).buttonBorderShape(.capsule).font(.body.weight(.semibold))
            }

            // The why, with Ask right where the question is.
            HStack(spacing: 10) {
                Image("Owl").resizable().scaledToFit().frame(width: 30, height: 30).accessibilityHidden(true)
                Text(pick?.reason ?? "Nothing is due in the next two weeks.")
                    .font(.subheadline).foregroundStyle(theme.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Button { router.sheet = .ask(askPrompt(picks)) } label: {
                    HStack(spacing: 5) { AskOrb(size: 18); Text("Ask") }
                        .font(.subheadline.weight(.semibold)).foregroundStyle(theme.accent)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Ask Docket for a plan")
            }
            .padding(12)
            .background(theme.ink.opacity(0.045), in: .rect(cornerRadius: 14, style: .continuous))

            if !after.isEmpty {
                HStack(spacing: 6) {
                    Text("Then").foregroundStyle(theme.secondaryInk)
                    ForEach(after) { x in
                        Button { withAnimation(.snappy) { chosen = x.id } } label: {
                            HStack(spacing: 6) {
                                Circle().fill(Color(hex: x.item.color, fallback: theme.secondaryInk)).frame(width: 6, height: 6)
                                Text(x.item.title).foregroundStyle(theme.ink).lineLimit(1)
                                Text(x.when).foregroundStyle(x.tone == .danger ? theme.danger : x.tone == .warning ? theme.warning : theme.secondaryInk).fixedSize()
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
                .font(.subheadline)
                .padding(.leading, 4)
            }
        }
        .card(26, padding: 18)
        .animation(.snappy, value: chosen)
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
        .monospacedDigit()
    }

    /// The question the web's Ask sends (lib/whats-next.ts askPrompt).
    private func askPrompt(_ picks: [Pick]) -> String {
        guard !picks.isEmpty else { return "What should I work on next?" }
        let list = picks.prefix(4).map { "\($0.item.title)\($0.when.isEmpty ? "" : " (\($0.when))")" }.joined(separator: ", ")
        return "Help me plan what to do next. My top things: \(list)."
    }
}

private extension Item {
    /// Handed in through Canvas (so "Turn it in" rather than "Open").
    var turnIn: Bool { how.map { ["File upload", "Text answer", "Website link", "Audio or video", "Annotation"].contains(where: $0.contains) } ?? false }
}

// MARK: Catch up (the rail's tinted card)

private struct CatchUpCard: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme

    var body: some View {
        let items = store.board.catchUp
        let oldest = items.compactMap(\.due).min()
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 12) {
                CountUp(value: items.count)
                    .font(.system(size: 30, weight: .semibold, design: .rounded))
                    .foregroundStyle(theme.danger)
                VStack(alignment: .leading, spacing: 2) {
                    Text("missing").font(.body.weight(.semibold)).foregroundStyle(theme.ink)
                    if let oldest {
                        let late = lateLabel(oldest, cal: store.calendar)
                        Text(items.count == 1 ? late : "Oldest is \(late)").font(.subheadline).foregroundStyle(theme.secondaryInk).lineLimit(1)
                    }
                }
                Spacer(minLength: 8)
                Button("Catch up") { router.sheet = .catchUp }
                    .font(.callout.weight(.semibold))
                    .buttonStyle(.glassProminent)
                    .tint(theme.danger)
            }
            .padding(.horizontal, 14).padding(.vertical, 14)
            .background(theme.danger.opacity(0.1), in: .rect(cornerRadius: 16, style: .continuous))

            ForEach(Array(items.prefix(5).enumerated()), id: \.element.id) { i, item in
                if i > 0 { RowDivider() }
                CatchUpRow(item: item).equatable()
            }
        }
        .card(26, padding: 8)
    }
}

func lateLabel(_ due: Date, cal: Calendar, now: Date = .now) -> String {
    let days = cal.dateComponents([.day], from: cal.startOfDay(for: due), to: cal.startOfDay(for: now)).day ?? 0
    if days <= 0 { return "Due earlier today" }
    if days == 1 { return "1 day late" }
    if days < 14 { return "\(days) days late" }
    return "\(days / 7) weeks late"
}

private struct CatchUpRow: View, Equatable {
    let item: Item
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL
    @ScaledMetric(relativeTo: .subheadline) private var metaSize: CGFloat = 14

    nonisolated static func == (a: Self, b: Self) -> Bool { a.item == b.item }

    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            CheckCircle(done: item.done, tint: theme.accent, title: item.title, tick: theme.onAccent, ring: theme.secondaryInk) { checkOff.toggle(item, in: store) }
            VStack(alignment: .leading, spacing: 4) {
                StrikeText(text: item.title, done: item.done).font(.body.weight(.medium)).lineLimit(2)
                HStack(spacing: 6) {
                    Circle().fill(Color(hex: item.color, fallback: theme.secondaryInk)).frame(width: 7, height: 7)
                    Text(item.course ?? "Your task").lineLimit(1)
                    Text("·")
                    Text(item.whenFull).fontWeight(.semibold).foregroundStyle(theme.danger).fixedSize()
                }
                .font(.system(size: metaSize))
                .foregroundStyle(theme.secondaryInk)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.vertical, 14)
            .contentShape(.rect)
            .onTapGesture { openURL(item.openURL) }
            if item.kind == .assignment {
                Button("Hide, I won't do it", systemImage: "eye.slash") { Task { await store.hide(item) } }
                    .labelStyle(.iconOnly).font(.body).foregroundStyle(theme.secondaryInk)
                    .frame(width: 44, height: 44).buttonStyle(.plain)
            }
        }
        .frame(minHeight: 64)
    }
}

// MARK: Starred (SidePanel)

private struct StarredSection: View {
    let items: [Item]
    @Environment(\.theme) private var theme

    var body: some View {
        let shown = Array(items.filter { $0.kind == .assignment }.prefix(5) + items.filter { $0.kind == .task }.prefix(5))
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Image(systemName: "star.fill").font(.body).foregroundStyle(theme.warning)
                Text("Starred").font(.title3.weight(.semibold)).foregroundStyle(theme.ink)
                Spacer()
                Text("\(items.count)").font(.subheadline.weight(.medium)).monospacedDigit().foregroundStyle(theme.secondaryInk)
            }
            .accessibilityAddTraits(.isHeader)
            .padding(.horizontal, 4)
            RowCard(items: shown, compact: true)
        }
        .padding(.top, 8)
    }
}

// MARK: The list (Week, Next, All, Missing, Done)

/// The list's header: its name and count, the day strip, then the
/// Week / Next / All / Missing / Done control.
private struct ListControls: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @ScaledMetric(relativeTo: .subheadline) private var metaSize: CGFloat = 14

    var body: some View {
        @Bindable var router = router
        let b = store.board
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .firstTextBaseline) {
                Text(title(router.filter)).font(.title3.weight(.semibold)).foregroundStyle(theme.ink)
                    .accessibilityAddTraits(.isHeader)
                    .contentTransition(.opacity)
                Spacer(minLength: 8)
                Text(count(router.filter, b)).font(.system(size: metaSize)).monospacedDigit().foregroundStyle(theme.secondaryInk)
                    .contentTransition(.numericText())
            }
            .padding(.horizontal, 4)

            DayStrip(days: b.strip)

            Picker("Show", selection: $router.filter) {
                ForEach(TaskFilter.allCases) { Text($0.short).tag($0) }
            }
            .pickerStyle(.segmented)
            .controlSize(.large)
        }
        .sensoryFeedback(.selection, trigger: router.filter)
    }

    private func title(_ f: TaskFilter) -> String {
        switch f {
        case .week: "This week"
        case .next: "Next week"
        case .all: "Everything"
        case .missing: "Missing"
        case .done: "Done"
        }
    }

    private func count(_ f: TaskFilter, _ b: Board) -> String {
        switch f {
        case .week:
            let left = b.weekCount, done = b.doneThisWeek
            if left + done == 0 { return "Nothing due" }
            return left == 0 ? "All done, \(done) finished" : "\(left) left, \(done) done"
        case .next: return b.nextCount == 0 ? "Nothing yet" : "\(b.nextCount) due"
        case .all: return "\(b.allCount) to do"
        case .missing: return b.missingCount == 0 ? "None" : "\(b.missingCount) missing"
        case .done: return "\(b.done.count) finished"
        }
    }
}

/// Seven days from today; a dot means something is due. Tapping a day
/// scrolls the list to that day's section.
private struct DayStrip: View {
    let days: [StripDay]
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(spacing: 0) {
            ForEach(days) { d in
                Button { go(d) } label: {
                    VStack(spacing: 5) {
                        Text(d.weekday)
                            .font(.footnote.weight(.medium))
                            .foregroundStyle(d.isToday ? theme.accent : theme.secondaryInk)
                        Text(d.day)
                            .font(.body.weight(.semibold)).monospacedDigit()
                            .foregroundStyle(d.isToday ? theme.onAccent : theme.ink)
                            .frame(width: 36, height: 36)
                            .background { if d.isToday { Circle().fill(theme.accent) } }
                        Circle()
                            .fill(d.count == 0 ? .clear : theme.accent)
                            .frame(width: 5, height: 5)
                    }
                    .frame(maxWidth: .infinity)
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .disabled(d.count == 0)
                .accessibilityLabel("\(d.isToday ? "Today" : d.weekday) \(d.day): \(d.count == 0 ? "nothing due" : "\(d.count) due")")
            }
        }
    }

    private func go(_ d: StripDay) {
        if let f = d.filter {
            if router.filter != f { router.filter = f }
            router.jumpDay = d.id
        } else {
            // Only late tasks today: they live under Missing.
            router.filter = .missing
            router.jumpDay = "list"
        }
    }
}

/// One day: a 20pt header with 24pt above it, then the day's rows in a card.
private struct DaySection: View, Equatable {
    let group: DayGroup
    let filter: TaskFilter
    @Environment(\.theme) private var theme

    nonisolated static func == (a: Self, b: Self) -> Bool { a.group == b.group && a.filter == b.filter }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                if let c = group.color { Circle().fill(Color(hex: c)).frame(width: 10, height: 10) }
                Text(group.title).font(.title3.weight(.semibold)).foregroundStyle(group.isToday ? theme.accent : theme.ink)
                if !group.isToday, !group.date.isEmpty { Text(group.date).font(.subheadline).foregroundStyle(theme.secondaryInk).lineLimit(1) }
                Spacer()
                Text("\(group.items.count)").font(.subheadline.weight(.medium)).monospacedDigit().foregroundStyle(theme.secondaryInk)
            }
            .padding(.horizontal, 4)
            .accessibilityAddTraits(.isHeader)
            RowCard(items: group.items, timeOnly: group.timeOnly)
        }
        .padding(.top, 8)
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
        .card(22, padding: 0)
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
                if b.missingCount > 0 { Button("Catch up on \(b.missingCount)") { router.sheet = .catchUp }.buttonStyle(.glassProminent).tint(theme.danger) }
                if b.nextCount > 0 { Button("Next week \(b.nextCount)") { router.filter = .next }.buttonStyle(.bordered).buttonBorderShape(.capsule) }
            }
            .font(.callout.weight(.semibold))
            .padding(.top, 14)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 20).padding(.vertical, 36)
    }
}

/// Lays children out left to right and wraps to a new line when full.
struct Flow: Layout {
    var spacing: CGFloat = 8
    var lineSpacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let rows = arrange(proposal.width ?? .infinity, subviews)
        let width = rows.map(\.width).max() ?? 0
        let height = rows.map(\.height).reduce(0, +) + CGFloat(max(0, rows.count - 1)) * lineSpacing
        return CGSize(width: proposal.width ?? width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for row in arrange(bounds.width, subviews) {
            var x = bounds.minX
            for i in row.items {
                let size = subviews[i].sizeThatFits(.unspecified)
                subviews[i].place(at: CGPoint(x: x, y: y + (row.height - size.height) / 2), proposal: .unspecified)
                x += size.width + spacing
            }
            y += row.height + lineSpacing
        }
    }

    private struct Row { var items: [Int] = []; var width: CGFloat = 0; var height: CGFloat = 0 }

    private func arrange(_ maxWidth: CGFloat, _ subviews: Subviews) -> [Row] {
        var rows = [Row()]
        for i in subviews.indices {
            let size = subviews[i].sizeThatFits(.unspecified)
            let extra = rows[rows.count - 1].items.isEmpty ? size.width : rows[rows.count - 1].width + spacing + size.width
            if extra > maxWidth, !rows[rows.count - 1].items.isEmpty { rows.append(Row()) }
            var r = rows[rows.count - 1]
            r.width = r.items.isEmpty ? size.width : r.width + spacing + size.width
            r.height = max(r.height, size.height)
            r.items.append(i)
            rows[rows.count - 1] = r
        }
        return rows
    }
}
