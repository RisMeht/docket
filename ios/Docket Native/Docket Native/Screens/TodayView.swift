import SwiftUI

/// Today, ported from the website's phone layout (src/app/(app)/today/page.tsx):
/// the greeting card, Up next, Catch up, This week, Starred, then the list.
struct TodayView: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var board: Board { store.board }
    private var spring: Animation? { reduceMotion ? nil : .spring(duration: 0.45, bounce: 0.15) }

    var body: some View {
        @Bindable var router = router
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        HeaderCard().stagger(0)
                        if store.snap.canvas?.lastSyncStatus == "error" { syncWarning }
                        UpNextCard().stagger(1)
                        if !board.catchUp.isEmpty { CatchUpCard().stagger(2) }
                        WeekCard().stagger(3)
                        if !board.starred.isEmpty { StarredCard().stagger(4) }
                        TaskList().id("list").stagger(5)
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)
                    .padding(.bottom, 32)
                }
                .scrollIndicators(.hidden)
                .onChange(of: router.jumpDay) { _, day in
                    guard let day else { return }
                    withAnimation(spring) { proxy.scrollTo(day == "list" ? "list" : "day-\(day)", anchor: .top) }
                    router.jumpDay = nil
                }
            }
            .background { Wallpaper() }
            .docketTopBar()
            .refreshable { await store.load() }
            .animation(spring, value: router.filter)
            .onChange(of: router.filter) { store.releaseHeld() }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) { UndoBar() }
    }

    private var syncWarning: some View {
        Label {
            VStack(alignment: .leading, spacing: 2) {
                Text("Canvas couldn't sync").font(.subheadline.weight(.semibold))
                Text(store.snap.canvas?.lastSyncError ?? "Reconnect Canvas on docketplanner.me.").font(.footnote).foregroundStyle(theme.secondaryInk)
            }
        } icon: { Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(theme.warning) }
        .card(padding: 16)
    }
}

// MARK: Surfaces

extension View {
    /// The web's `.glass` card: Liquid Glass behind the text, radius 26 (--radius-xl).
    func card(_ radius: CGFloat = 26, padding: CGFloat = 18) -> some View {
        self.padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .glassEffect(.regular, in: .rect(cornerRadius: radius, style: .continuous))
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
        VStack(alignment: .leading, spacing: 10) {
            Text(eyebrow).font(.subheadline).foregroundStyle(theme.secondaryInk)
            Text(first.map { "\(greeting), \($0)" } ?? greeting)
                .font(.system(.title, weight: .semibold))
                .tracking(-0.6)
                .foregroundStyle(theme.ink)
                .accessibilityAddTraits(.isHeader)

            ViewThatFits(in: .horizontal) {
                HStack(spacing: 4) { stats(board) }
                VStack(alignment: .leading, spacing: 4) { stats(board) }
            }
            .padding(.leading, -6)

            HStack(spacing: 8) {
                if board.missingCount > 0 {
                    Button("Catch up") { router.sheet = .catchUp }
                        .font(.subheadline.weight(.semibold))
                        .buttonStyle(.glassProminent)
                        .tint(theme.danger)
                }
                Button { openURL(URL(string: "today?plan=tonight", relativeTo: docketURL)!) } label: {
                    Label("Plan tonight", systemImage: "clock").font(.subheadline.weight(.medium))
                }
                .buttonStyle(.glass)
                .tint(theme.ink)
                Spacer(minLength: 4)
                if let p = store.progress {
                    Button { router.open(.rewards) } label: {
                        HStack(spacing: 4) {
                            FlameArt(lit: p.streak > 0, size: 32)
                            CountUp(value: p.streak)
                                .font(.system(size: 26, weight: .semibold, design: .rounded))
                                .foregroundStyle(p.streak > 0 ? theme.flame : theme.secondaryInk)
                        }
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(p.streak) day streak. Open Rewards")
                }
            }

            if let p = store.progress {
                Button { router.open(.rewards) } label: { LevelLine(p: p) }
                    .buttonStyle(.plain)
                    .padding(.top, 2)
            }
        }
        .card()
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
                Text(formatMinutes(rounded)).font(.subheadline.weight(.semibold)).monospacedDigit().foregroundStyle(theme.ink)
                Text("of work").font(.subheadline).foregroundStyle(theme.secondaryInk)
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
                CountUp(value: value).font(.subheadline.weight(.semibold))
                Text(label).font(.subheadline).fontWeight(alert ? .medium : .regular)
            }
            .foregroundStyle(alert ? theme.danger : theme.ink)
            .padding(.horizontal, alert ? 9 : 6)
            .padding(.vertical, 4)
            .background { if alert { Capsule().fill(theme.danger.opacity(0.1)) } }
            .fixedSize()
        }
        .buttonStyle(.plain)
        .overlay(alignment: .leading) { EmptyView() }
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
                Text(p.levelTitle).font(.footnote.weight(.semibold)).foregroundStyle(theme.ink)
                Text("Level \(p.level)").font(.caption.weight(.medium)).foregroundStyle(theme.secondaryInk)
                Spacer(minLength: 8)
                (Text("\(into) ").foregroundStyle(theme.ink) + Text("/ \(span) XP").foregroundStyle(theme.secondaryInk))
                    .font(.caption.weight(.medium)).monospacedDigit()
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
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 12) {
                Capsule().fill(Color(hex: pick?.item.color, fallback: theme.accent)).frame(width: 4)
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 5) {
                        Text("Up next").fontWeight(.semibold).foregroundStyle(theme.accent)
                        if let pick {
                            Text("·").foregroundStyle(theme.secondaryInk)
                            Text(pick.item.kind == .task ? (pick.item.course.map { "Your task · \($0)" } ?? "Your task") : (pick.item.course ?? "")).lineLimit(1)
                        }
                    }
                    .font(.footnote)
                    .foregroundStyle(theme.secondaryInk)
                    if let pick {
                        Button { openURL(pick.item.openURL) } label: {
                            Text(pick.item.title).font(.title3.weight(.semibold)).foregroundStyle(theme.ink).multilineTextAlignment(.leading).lineLimit(3)
                        }
                        .buttonStyle(.plain)
                        TimelineView(.periodic(from: .now, by: 60)) { _ in dueLine(pick) }
                    } else {
                        Text("You're all clear").font(.title3.weight(.semibold)).foregroundStyle(theme.ink)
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
                        .buttonStyle(.glass)
                        .buttonBorderShape(.circle)
                    }
                    Button { router.sheet = .focus(pick.item) } label: {
                        Label("Focus", systemImage: "clock").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.glassProminent)
                    Button { openURL(pick.item.openURL) } label: {
                        Text(pick.item.kind == .assignment && pick.item.turnIn ? "Turn it in" : "Open").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.glass)
                    .tint(theme.ink)
                }
                .font(.subheadline.weight(.semibold))
                .controlSize(.large)
            } else {
                Button("Add a task", systemImage: "plus") { router.sheet = .newTask() }
                    .buttonStyle(.glass).font(.subheadline.weight(.semibold))
            }

            // The why, with Ask right where the question is.
            HStack(spacing: 10) {
                Image("Owl").resizable().scaledToFit().frame(width: 28, height: 28).accessibilityHidden(true)
                Text(pick?.reason ?? "Nothing is due in the next two weeks.")
                    .font(.footnote).foregroundStyle(theme.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Button { router.sheet = .ask(askPrompt(picks)) } label: {
                    HStack(spacing: 5) { AskOrb(size: 16); Text("Ask") }
                        .font(.footnote.weight(.semibold)).foregroundStyle(theme.accent)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Ask Docket for a plan")
            }
            .padding(10)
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
                .font(.footnote)
                .padding(.leading, 4)
            }
        }
        .card(18, padding: 16)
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
        .font(.footnote)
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
                VStack(alignment: .leading, spacing: 1) {
                    Text("missing").font(.subheadline.weight(.semibold)).foregroundStyle(theme.ink)
                    if let oldest {
                        let late = lateLabel(oldest, cal: store.calendar)
                        Text(items.count == 1 ? late : "Oldest is \(late)").font(.caption).foregroundStyle(theme.secondaryInk).lineLimit(1)
                    }
                }
                Spacer(minLength: 8)
                Button("Catch up") { router.sheet = .catchUp }
                    .font(.subheadline.weight(.semibold))
                    .buttonStyle(.glassProminent)
                    .tint(theme.danger)
            }
            .padding(.horizontal, 14).padding(.vertical, 12)
            .background(theme.danger.opacity(0.1), in: .rect(cornerRadius: 16, style: .continuous))

            ForEach(items.prefix(5)) { CatchUpRow(item: $0) }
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

private struct CatchUpRow: View {
    let item: Item
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL

    var body: some View {
        HStack(alignment: .top, spacing: 6) {
            CheckCircle(done: item.done, tint: theme.accent, title: item.title, tick: theme.onAccent, ring: theme.secondaryInk) { checkOff.toggle(item, in: store) }
                .padding(.top, -8)
            VStack(alignment: .leading, spacing: 2) {
                StrikeText(text: item.title, done: item.done).font(.subheadline.weight(.medium)).lineLimit(2)
                HStack(spacing: 6) {
                    Circle().fill(Color(hex: item.color, fallback: theme.secondaryInk)).frame(width: 6, height: 6)
                    Text(item.course ?? "Your task").lineLimit(1)
                    Text("·")
                    if let due = item.due { Text(lateLabel(due, cal: store.calendar)).fontWeight(.semibold).foregroundStyle(theme.danger).fixedSize() }
                }
                .font(.caption)
                .foregroundStyle(theme.secondaryInk)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(.rect)
            .onTapGesture { openURL(item.openURL) }
            if item.kind == .assignment {
                Button("Hide, I won't do it", systemImage: "eye.slash") { Task { await store.hide(item) } }
                    .labelStyle(.iconOnly).font(.footnote).foregroundStyle(theme.secondaryInk)
                    .frame(width: 32, height: 32).buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 4).padding(.vertical, 4)
    }
}

// MARK: This week (WeekGlance + WeekStrip)

private struct WeekCard: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme

    private struct Day: Identifiable { let id: String; let weekday: String; let day: String; let count: Int; let today: Bool }

    var body: some View {
        let board = store.board
        let cal = store.calendar
        let fmt = Formats(cal)
        let today = cal.startOfDay(for: .now)
        let open = (board.week + board.next).flatMap(\.items).filter { !$0.done }
        let days: [Day] = (0..<7).map { i in
            let d = cal.date(byAdding: .day, value: i, to: today)!
            let n = open.count { $0.due.map { cal.isDate($0, inSameDayAs: d) } ?? false } + (i == 0 ? board.catchUp.count { $0.kind == .task } : 0)
            var s = Date.FormatStyle.dateTime.weekday(.abbreviated); s.timeZone = cal.timeZone
            var dd = Date.FormatStyle.dateTime.day(); dd.timeZone = cal.timeZone
            return Day(id: fmt.key(d), weekday: d.formatted(s), day: d.formatted(dd), count: n, today: i == 0)
        }
        let left = board.weekCount, done = board.doneThisWeek, total = left + done
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text("This week").font(.subheadline.weight(.semibold)).foregroundStyle(theme.ink)
                Spacer()
                Group {
                    if total == 0 { Text("Nothing due") }
                    else if left == 0 { Text("All done") }
                    else { Text("\(left)").fontWeight(.semibold).foregroundStyle(theme.ink) + Text(" left · \(done) done") }
                }
                .font(.footnote).monospacedDigit().foregroundStyle(theme.secondaryInk)
            }
            .padding(.horizontal, 4)
            HStack(spacing: 0) {
                ForEach(days) { d in
                    Button {
                        router.filter = .week
                        router.jumpDay = d.id
                    } label: {
                        VStack(spacing: 4) {
                            Text(d.weekday).font(.caption2.weight(.medium)).foregroundStyle(d.today ? theme.accent : theme.secondaryInk)
                            Text(d.day)
                                .font(.subheadline.weight(.semibold)).monospacedDigit()
                                .foregroundStyle(d.today ? theme.onAccent : d.count == 0 ? theme.secondaryInk : theme.ink)
                                .frame(width: 32, height: 32)
                                .background { if d.today { Circle().fill(theme.accent) } }
                            Circle().fill(d.count == 0 ? .clear : d.count >= 3 ? theme.accent : theme.secondaryInk).frame(width: 4, height: 4)
                        }
                        .frame(maxWidth: .infinity)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .disabled(d.count == 0)
                    .accessibilityLabel("\(d.today ? "Today" : d.weekday) \(d.day): \(d.count == 0 ? "nothing due" : "\(d.count) due")")
                }
            }
            if total > 0 {
                ProgressView(value: Double(done), total: Double(total))
                    .tint(left == 0 ? theme.success : theme.accent)
                    .padding(.horizontal, 4)
            }
        }
        .card(26, padding: 14)
    }
}

// MARK: Starred (SidePanel)

private struct StarredCard: View {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme

    var body: some View {
        let items = store.board.starred
        let shown = Array(items.filter { $0.kind == .assignment }.prefix(5) + items.filter { $0.kind == .task }.prefix(5))
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 8) {
                Image(systemName: "star.fill").font(.footnote).foregroundStyle(theme.warning)
                Text("Starred").font(.subheadline.weight(.semibold)).foregroundStyle(theme.ink)
                Text("\(items.count)").font(.footnote.weight(.medium)).monospacedDigit().foregroundStyle(theme.secondaryInk)
            }
            .padding(.horizontal, 10).padding(.top, 6).padding(.bottom, 2)
            ForEach(shown) { ItemRow(item: $0, compact: true) }
        }
        .card(26, padding: 8)
    }
}

// MARK: The list (Week, Next, All, Missing, Done)

private struct TaskList: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme

    var body: some View {
        @Bindable var router = router
        let board = store.board
        VStack(alignment: .leading, spacing: 0) {
            Picker("Show", selection: $router.filter) {
                ForEach(TaskFilter.allCases) { f in
                    Text(label(f, board)).tag(f)
                }
            }
            .pickerStyle(.segmented)
            .padding(4)

            content(board)
        }
        .card(26, padding: 8)
        .sensoryFeedback(.selection, trigger: router.filter)
    }

    private func label(_ f: TaskFilter, _ b: Board) -> String {
        let n: Int
        switch f {
        case .week: n = b.weekCount
        case .next: n = b.nextCount
        case .all: n = b.allCount
        case .missing: n = b.missingCount
        case .done: return f.short
        }
        return n > 0 ? "\(f.short) \(n)" : f.short
    }

    @ViewBuilder private func content(_ b: Board) -> some View {
        switch router.filter {
        case .week:
            if b.week.isEmpty { WeekDone() } else { groups(b.week, timeOnly: true) }
        case .next:
            if b.next.isEmpty { emptyLine("Nothing due next week yet.", add: true) } else { groups(b.next, timeOnly: true) }
        case .all:
            if b.all.isEmpty { emptyLine("Nothing left to do. You're all caught up.", add: true) } else { groups(b.all, timeOnly: false) }
        case .missing:
            if b.missing.isEmpty { emptyLine("Nothing missing. Everything is turned in, excused or not due yet.") } else { groups(b.missing, timeOnly: false) }
        case .done:
            if b.done.isEmpty { emptyLine("Nothing finished yet.") }
            else { VStack(spacing: 0) { ForEach(b.done.prefix(60)) { ItemRow(item: $0) } }.padding(.top, 8) }
        }
    }

    private func groups(_ gs: [DayGroup], timeOnly: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(gs.enumerated()), id: \.element.id) { i, g in
                VStack(alignment: .leading, spacing: 0) {
                    DayHeader(group: g)
                    ForEach(g.items) { ItemRow(item: $0, timeOnly: timeOnly && !g.id.hasPrefix("w") && g.id != "undated") }
                }
                .id("day-\(g.id)")
                .padding(.bottom, 4)
                .overlay(alignment: .bottom) { if i < gs.count - 1 { Rectangle().fill(theme.ink.opacity(0.08)).frame(height: 0.5).padding(.horizontal, 12) } }
            }
        }
    }

    private func emptyLine(_ text: String, add: Bool = false) -> some View {
        VStack(spacing: 14) {
            Text(text).font(.subheadline.weight(.medium)).foregroundStyle(theme.ink).multilineTextAlignment(.center)
            if add { Button("Add a task") { router.sheet = .newTask() }.buttonStyle(.glass).font(.subheadline.weight(.semibold)) }
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 24).padding(.vertical, 40)
    }
}

/// "Today  ·  Dec 5         2": the day in words, its date, a quiet count.
private struct DayHeader: View {
    let group: DayGroup
    @Environment(\.theme) private var theme
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            if let c = group.color { Circle().fill(Color(hex: c)).frame(width: 10, height: 10).alignmentGuide(.firstTextBaseline) { $0[.bottom] - 1 } }
            Text(group.title).font(.headline).tracking(-0.2).foregroundStyle(group.isToday ? theme.accent : theme.ink)
            if !group.isToday, !group.date.isEmpty { Text(group.date).font(.footnote).foregroundStyle(theme.secondaryInk).lineLimit(1) }
            Spacer()
            CountUp(value: group.items.count).font(.footnote.weight(.medium)).foregroundStyle(theme.secondaryInk)
        }
        .padding(.horizontal, 12)
        .padding(.top, 18)
        .padding(.bottom, 2)
        .accessibilityAddTraits(.isHeader)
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
            Text("You're done for the week").font(.title3.weight(.semibold)).foregroundStyle(theme.ink).padding(.top, 12)
            Text((b.doneThisWeek > 0 ? "\(b.doneThisWeek) thing\(b.doneThisWeek == 1 ? "" : "s") finished this week. " : "Nothing left due through Sunday. ")
                 + (b.missingCount > 0 ? "When you're ready, \(b.missingCount) missing \(b.missingCount == 1 ? "thing is" : "things are") waiting in Catch up." : "Enjoy it."))
                .font(.subheadline).foregroundStyle(theme.secondaryInk).multilineTextAlignment(.center)
            HStack(spacing: 8) {
                if b.missingCount > 0 { Button("Catch up on \(b.missingCount)") { router.sheet = .catchUp }.buttonStyle(.glassProminent).tint(theme.danger) }
                if b.nextCount > 0 { Button("Next week \(b.nextCount)") { router.filter = .next }.buttonStyle(.glass) }
            }
            .font(.subheadline.weight(.semibold))
            .padding(.top, 14)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 20).padding(.vertical, 36)
    }
}
