import SwiftUI

enum TaskFilter: String, CaseIterable, Identifiable {
    case week, next, all, missing, done, starred
    var id: String { rawValue }
    var title: String {
        switch self {
        case .week: "This week"
        case .next: "Next week"
        case .all: "Everything"
        case .missing: "Missing"
        case .done: "Done"
        case .starred: "Starred"
        }
    }
}

/// Today: greeting and headline, classes, Up next, this week, tasks.
struct TodayView: View {
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.openAppSheet) private var openSheet
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AppStorage("todayFilter") private var filter = TaskFilter.week
    @Namespace private var weekNS
    @State private var day: Date?
    @State private var lingering: Set<String> = []
    @State private var showCompleted = false
    @State private var allClasses = false
    @State private var catchingUp = false
    @State private var focusSoon = false
    @State private var skipped = 0
    @State private var doneLimit = 30

    private var board: Board { store.board }
    private var cal: Calendar { store.calendar }
    private var spring: Animation? { reduceMotion ? nil : .spring(duration: 0.45, bounce: 0.15) }

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 28) {
                    header.stagger(0)
                    if store.snap.canvas?.lastSyncStatus == "error" { syncWarning }
                    classes.stagger(1)
                    upNext.stagger(2)
                    week.stagger(3)
                    tasks.stagger(4)
                }
                .padding(.horizontal, 24)
                .padding(.top, 8)
                .padding(.bottom, 40)
            }
            .scrollIndicators(.hidden)
            .background { Wallpaper() }
            .appToolbar()
            .refreshable { await store.load() }
            .animation(spring, value: filter)
            .animation(spring, value: lingering)
            .onChange(of: filter) { store.releaseHeld(); doneLimit = 30; day = nil }
            .onChange(of: checkOff.taps) { linger() }
            .sheet(isPresented: $catchingUp) { CatchUpSheet() }
            .alert("Focus timer", isPresented: $focusSoon) { Button("OK") {} } message: { Text("The focus timer is coming to the app soon.") }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) { UndoBar() }
    }

    /// A checked row stays put while its tick draws, then slides into Completed.
    private func linger() {
        guard let id = checkOff.last?.id else { return }
        lingering.insert(id)
        Task {
            try? await Task.sleep(for: .milliseconds(700))
            lingering.remove(id)
        }
    }

    // MARK: Greeting and headline

    private var greeting: String {
        let c = cal.dateComponents([.month, .day, .hour], from: .now)
        let xmas = Theme.season() && store.snap.xmas?.xmas != false
        if xmas && c.month == 12 && c.day == 25 { return "Merry Christmas" }
        if xmas && c.month == 12 && c.day == 24 { return "Merry Christmas Eve" }
        if xmas && ((c.month == 12 && c.day == 31) || (c.month == 1 && c.day == 1)) { return "Happy New Year" }
        return c.hour! < 12 ? "Good morning" : c.hour! < 18 ? "Good afternoon" : "Good evening"
    }

    private var firstName: String? { store.me?.name.split(separator: " ").first.map(String.init) }

    private var eyebrow: String {
        var line = Formats(cal).longDay(.now)
        let c = cal.dateComponents([.month, .day], from: .now)
        if Theme.season() && store.snap.xmas?.xmas != false && c.month == 12 && c.day! < 25 {
            let n = 25 - c.day!
            line += " · \(n) \(n == 1 ? "day" : "days") to Christmas"
        }
        return line
    }

    /// Streak and level aren't computed natively yet; sample values in -demo only.
    private var progress: (streak: Int, level: Int)? {
        #if DEBUG
        if store.demo { return (43, 15) }
        #endif
        return nil
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center) {
                Text(firstName.map { "\(greeting), \($0)" } ?? greeting)
                    .font(.body.weight(.semibold))
                    .foregroundStyle(theme.ink)
                Spacer()
                if let progress {
                    HStack(spacing: 6) {
                        Image(systemName: "flame.fill").foregroundStyle(.orange.gradient)
                        CountUp(value: progress.streak)
                        Text("·").foregroundStyle(theme.secondaryInk)
                        Text("Lv \(progress.level)")
                    }
                    .font(.rounded(.subheadline))
                    .foregroundStyle(theme.ink)
                    .padding(.horizontal, 14)
                    .frame(minHeight: 34)
                    .glassEffect(.regular, in: .capsule)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(progress.streak) day streak, level \(progress.level)")
                }
            }
            VStack(alignment: .leading, spacing: 6) {
                Text(eyebrow)
                    .font(.subheadline)
                    .foregroundStyle(theme.secondaryInk)
                headline
            }
            if board.missingCount > 0 {
                Button { catchingUp = true } label: {
                    Label("Catch up on \(board.missingCount) missing", systemImage: "exclamationmark.circle")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(theme.danger)
                }
                .buttonStyle(.glass)
                .padding(.top, 4)
            }
        }
    }

    private var headline: some View {
        let n = board.dueToday
        let lead = n == 0 ? "Nothing left" : "You have \(n) \(n == 1 ? "task" : "tasks")"
        return Text("\(Text(lead).foregroundStyle(theme.secondaryInk))\n\(Text("due today.").italic().foregroundStyle(theme.ink))")
            .serif(42)
            .lineSpacing(-4)
            .contentTransition(.numericText(value: Double(n)))
            .accessibilityAddTraits(.isHeader)
    }

    private var syncWarning: some View {
        HStack(spacing: 12) {
            Label("Canvas sync is failing", systemImage: "exclamationmark.triangle.fill")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(theme.ink)
            Spacer()
            Button("Try again") { Task { await store.syncCanvas() } }.buttonStyle(.glass)
        }
        .glassPanel(Radius.inner, padding: 14)
    }

    // MARK: Classes

    private struct ClassStat: Identifiable {
        let course: Course
        let due: Int
        let done: Int
        var id: String { course.id }
        var progress: Double { due + done == 0 ? 0 : Double(done) / Double(due + done) }
    }

    private var classStats: [ClassStat] {
        let week = cal.dateInterval(of: .weekOfYear, for: .now)!
        let open = board.week.flatMap(\.items).filter { !$0.done }
        let finished = board.done.filter { $0.due.map(week.contains) ?? false }
        return store.courses.map { c in
            ClassStat(course: c, due: open.count { $0.courseId == c.id }, done: finished.count { $0.courseId == c.id })
        }
        .sorted { ($1.due, className($0.course)) < ($0.due, className($1.course)) }
    }

    @ViewBuilder private var classes: some View {
        let stats = classStats
        if !stats.isEmpty {
            VStack(alignment: .leading, spacing: 16) {
                SectionTitle(title: "Classes") {
                    if stats.count > 4 {
                        Button(allClasses ? "Show less" : "See all") { withAnimation(spring) { allClasses.toggle() } }
                            .font(.subheadline.weight(.semibold))
                    }
                }
                LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                    ForEach(Array((allClasses ? stats : Array(stats.prefix(4))).enumerated()), id: \.element.id) { i, stat in
                        ClassTile(stat: stat, fill: theme.tile(i))
                            .transition(.scale(scale: 0.92).combined(with: .opacity))
                    }
                }
            }
        }
    }

    private struct ClassTile: View {
        let stat: ClassStat
        let fill: Color
        @Environment(\.theme) private var theme

        var body: some View {
            VStack(alignment: .leading, spacing: 0) {
                Circle().fill(Color(hex: stat.course.color, fallback: theme.accent)).frame(width: 10, height: 10)
                    .padding(.bottom, 8)
                Text(className(stat.course))
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(theme.ink)
                    .lineLimit(2)
                    .minimumScaleFactor(0.85)
                Spacer(minLength: 10)
                HStack(alignment: .firstTextBaseline) {
                    Text(stat.due == 0 ? "All clear" : "\(stat.due) due").font(.subheadline)
                    Spacer()
                    Text("\(stat.done)/\(stat.due + stat.done)").font(.rounded(.subheadline))
                }
                .foregroundStyle(theme.secondaryInk)
                ProgressView(value: stat.progress)
                    .tint(theme.ink)
                    .scaleEffect(y: 0.8)
                    .padding(.top, 8)
            }
            .padding(16)
            .frame(maxWidth: .infinity, minHeight: 120, alignment: .topLeading)
            .surface(theme, radius: 28, fill: fill)
            .cardScroll()
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(className(stat.course)), \(stat.due) due this week, \(stat.done) done")
        }
    }

    // MARK: Up next

    @ViewBuilder private var upNext: some View {
        if !board.picks.isEmpty {
            let pick = board.picks[skipped % board.picks.count]
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Up next").font(.subheadline.weight(.semibold)).foregroundStyle(theme.accent)
                    Spacer()
                    if board.picks.count > 1 {
                        Button("Something else", systemImage: "arrow.triangle.2.circlepath") { withAnimation(spring) { skipped += 1 } }
                            .labelStyle(.iconOnly)
                            .font(.body.weight(.medium))
                            .foregroundStyle(theme.secondaryInk)
                            .buttonStyle(.borderless)
                    }
                }
                VStack(alignment: .leading, spacing: 10) {
                    Text(pick.item.title)
                        .serif(30, relativeTo: .title)
                        .foregroundStyle(theme.ink)
                        .lineLimit(3)
                        .id(pick.id)
                        .transition(.push(from: .trailing))
                    HStack(spacing: 6) {
                        Circle().fill(Color(hex: pick.item.color, fallback: theme.secondaryInk)).frame(width: 8, height: 8)
                        Text(pick.item.course ?? "Your task").foregroundStyle(theme.secondaryInk).lineLimit(1)
                        if let due = pick.item.due {
                            Text("·").foregroundStyle(theme.secondaryInk)
                            TimelineView(.everyMinute) { context in
                                Text(countdown(to: due, now: context.date))
                                    .foregroundStyle(due.timeIntervalSince(context.date) < 3 * 3600 ? theme.danger : theme.secondaryInk)
                                    .monospacedDigit()
                                    .contentTransition(.numericText())
                            }
                        }
                    }
                    .font(.subheadline.weight(.medium))
                }
                GlassEffectContainer(spacing: 12) {
                    HStack(spacing: 12) {
                        Button { focusSoon = true } label: {
                            Label("Focus", systemImage: "timer").font(.headline).foregroundStyle(theme.onAccent).frame(maxWidth: .infinity, minHeight: 30)
                        }
                        .buttonStyle(.glassProminent)
                        if let url = pick.item.url {
                            Link(destination: url) {
                                Text("Open").font(.headline).foregroundStyle(theme.ink).frame(maxWidth: .infinity, minHeight: 30)
                            }
                            .buttonStyle(.glass)
                        }
                    }
                    .controlSize(.large)
                }
                HStack(alignment: .center, spacing: 12) {
                    AskOrb(size: 22)
                    Text(pick.reason)
                        .font(.subheadline)
                        .foregroundStyle(theme.secondaryInk)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 0)
                    Button("Ask") { openSheet(.ask) }
                        .font(.subheadline.weight(.semibold))
                        .buttonStyle(.borderless)
                }
                .padding(14)
                .background(theme.field.opacity(0.6), in: .rect(cornerRadius: Radius.inner))
            }
            .padding(24)
            .glassEffect(.regular, in: .rect(cornerRadius: Radius.card))
            .cardScroll()
        }
    }

    private func countdown(to due: Date, now: Date) -> String {
        let s = due.timeIntervalSince(now)
        if s <= 0 { return "Late" }
        let min = max(1, Int((s / 60).rounded()))
        if min < 60 { return "in \(min) min" }
        let h = min / 60
        if h < 24 { return min % 60 == 0 ? "in \(h) h" : "in \(h) h \(min % 60) min" }
        let days = cal.dateComponents([.day], from: cal.startOfDay(for: now), to: cal.startOfDay(for: due)).day ?? 1
        return days == 1 ? "Tomorrow" : "in \(days) days"
    }

    // MARK: This week

    private var stripDays: [Date] {
        let today = cal.startOfDay(for: .now)
        return (0..<7).map { cal.date(byAdding: .day, value: $0, to: today)! }
    }

    private var week: some View {
        let fmt = Formats(cal)
        let busy = Set(board.all.map(\.id))
        let selected = day ?? cal.startOfDay(for: .now)
        let left = board.weekCount
        return VStack(alignment: .leading, spacing: 16) {
            SectionTitle(title: "This week") {
                Text("\(left) left · \(board.doneThisWeek) done")
                    .font(.subheadline)
                    .foregroundStyle(theme.secondaryInk)
                    .contentTransition(.numericText())
            }
            HStack(spacing: 0) {
                ForEach(stripDays, id: \.self) { d in
                    let on = cal.isDate(d, inSameDayAs: selected)
                    Button {
                        withAnimation(reduceMotion ? nil : .spring(duration: 0.4, bounce: 0.2)) {
                            day = (day.map { cal.isDate($0, inSameDayAs: d) } ?? false) ? nil : d
                        }
                    } label: {
                        VStack(spacing: 6) {
                            Text(d.formatted(.dateTime.weekday(.abbreviated)))
                                .font(.footnote.weight(on ? .semibold : .regular))
                                .foregroundStyle(on ? theme.ink : theme.secondaryInk)
                            Text(d.formatted(.dateTime.day()))
                                .font(.rounded(.body, weight: on ? .bold : .medium))
                                .foregroundStyle(theme.ink)
                            Circle()
                                .fill(busy.contains(fmt.key(d)) ? theme.accent : .clear)
                                .frame(width: 5, height: 5)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background {
                            if on {
                                Capsule().fill(.clear)
                                    .glassEffect(.regular, in: .capsule)
                                    .matchedGeometryEffect(id: "day", in: weekNS)
                            }
                        }
                        .contentShape(.capsule)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(fmt.longDay(d))
                    .accessibilityAddTraits(on ? .isSelected : [])
                }
            }
            .padding(6)
            .surface(theme, radius: Radius.card)
        }
        .sensoryFeedback(.selection, trigger: day)
    }

    // MARK: Tasks

    private func count(_ f: TaskFilter) -> Int {
        switch f {
        case .week: board.weekCount
        case .next: board.nextCount
        case .all: board.allCount
        case .missing: board.missingCount
        case .done: board.done.count
        case .starred: board.starred.count
        }
    }

    private var groups: [DayGroup] {
        if let day {
            let key = Formats(cal).key(day)
            return board.all.filter { $0.id == key }
        }
        switch filter {
        case .week: return board.week
        case .next: return board.next
        case .all: return board.all
        case .missing: return board.missing
        case .done: return []
        case .starred: return board.starred.isEmpty ? [] : [DayGroup(id: "starred", title: "", date: "", items: board.starred)]
        }
    }

    private func open(_ items: [Item]) -> [Item] { items.filter { !$0.done || lingering.contains($0.id) } }

    /// Finished this week, newest first.
    private var completed: [Item] {
        let week = cal.dateInterval(of: .weekOfYear, for: .now)!
        let recent = Date.now.addingTimeInterval(-7 * 86_400)
        return board.done.filter { !lingering.contains($0.id) && (($0.due.map(week.contains) ?? false) || ($0.finishedAt.map { $0 >= recent } ?? false)) }
    }

    private var tasks: some View {
        VStack(alignment: .leading, spacing: 16) {
            SectionTitle(title: day.map { Formats(cal).weekday($0) } ?? "Tasks") {
                if day != nil {
                    Button("Show all") { withAnimation(spring) { day = nil } }
                        .font(.subheadline.weight(.semibold))
                        .buttonStyle(.glass)
                } else {
                    Menu {
                        Picker("Show", selection: $filter) {
                            ForEach(TaskFilter.allCases) { f in
                                Text("\(f.title)  \(count(f))").tag(f)
                            }
                        }
                    } label: {
                        HStack(spacing: 6) {
                            Text(filter.title)
                            Text(count(filter), format: .number).font(.rounded(.subheadline)).foregroundStyle(theme.secondaryInk).contentTransition(.numericText())
                            Image(systemName: "chevron.down").font(.caption.weight(.bold)).foregroundStyle(theme.secondaryInk)
                        }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(theme.ink)
                    }
                    .buttonStyle(.glass)
                }
            }

            VStack(alignment: .leading, spacing: 0) {
                if filter == .done && day == nil {
                    if board.done.isEmpty { emptyState.padding(.vertical, 24) }
                    rows(Array(board.done.prefix(doneLimit)), showCourse: true)
                    if board.done.count > doneLimit {
                        Button("Show more") { doneLimit += 30 }.font(.subheadline.weight(.semibold)).padding(16)
                    }
                } else {
                    let shown = groups.map { ($0, open($0.items)) }.filter { !$0.1.isEmpty }
                    if shown.isEmpty { emptyState.padding(.vertical, 24) }
                    ForEach(Array(shown.enumerated()), id: \.element.0.id) { index, pair in
                        let (group, items) = pair
                        if !group.title.isEmpty && day == nil {
                            HStack(spacing: 8) {
                                if let color = group.color { Circle().fill(Color(hex: color)).frame(width: 8, height: 8) }
                                Text(group.date.isEmpty ? group.title : "\(group.title) · \(group.date)")
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(group.isToday ? theme.accent : theme.secondaryInk)
                                Spacer()
                                Text(items.count, format: .number).font(.rounded(.subheadline, weight: .medium)).foregroundStyle(theme.secondaryInk)
                            }
                            .padding(.horizontal, 20)
                            .padding(.top, index == 0 ? 18 : 22)
                            .padding(.bottom, 4)
                            .accessibilityAddTraits(.isHeader)
                        }
                        rows(items, showCourse: group.color == nil)
                    }
                    .padding(.top, day != nil || filter == .starred ? 6 : 0)

                    let finished = completed
                    if !finished.isEmpty {
                        Divider().overlay(theme.hairline).padding(.top, 8)
                        DisclosureGroup(isExpanded: $showCompleted.animation(spring)) {
                            rows(Array(finished.prefix(20)), showCourse: true)
                        } label: {
                            HStack(spacing: 8) {
                                Text("Completed").font(.body.weight(.semibold)).foregroundStyle(theme.ink)
                                Text(finished.count, format: .number).font(.rounded(.subheadline)).foregroundStyle(theme.secondaryInk).contentTransition(.numericText())
                            }
                        }
                        .padding(.horizontal, 20)
                        .padding(.vertical, 14)
                    }
                }
            }
            .padding(.bottom, 6)
            .surface(theme, radius: Radius.card)
        }
    }

    private func rows(_ items: [Item], showCourse: Bool) -> some View {
        ForEach(items) { item in
            ItemRow(item: item, showCourse: showCourse)
                .padding(.leading, 8)
                .padding(.trailing, 20)
                .padding(.vertical, 4)
                .transition(.asymmetric(insertion: .opacity.combined(with: .move(edge: .top)), removal: .opacity.combined(with: .move(edge: .bottom))))
        }
    }

    @ViewBuilder private var emptyState: some View {
        Group {
            if day != nil {
                ContentUnavailableView("Nothing due this day", systemImage: "calendar")
            } else {
                switch filter {
                case .week:
                    ContentUnavailableView {
                        Label("You're done for the week", systemImage: "checkmark.circle")
                    } description: {
                        Text(board.doneThisWeek > 0 ? "\(board.doneThisWeek) finished this week." : "Nothing left due through Sunday.")
                    } actions: {
                        if board.nextCount > 0 { Button("Next week") { filter = .next }.buttonStyle(.glass) }
                    }
                case .next: ContentUnavailableView("Nothing due next week yet.", systemImage: "calendar")
                case .missing: ContentUnavailableView("Nothing missing", systemImage: "checkmark.seal", description: Text("Everything is turned in, excused or not due yet."))
                case .done: ContentUnavailableView("Nothing finished yet", systemImage: "checkmark.circle")
                case .starred: ContentUnavailableView("Nothing starred", systemImage: "star", description: Text("Swipe or long-press a task to star it."))
                case .all: ContentUnavailableView("You're all caught up", systemImage: "sparkles", description: Text("Nothing left to do."))
                }
            }
        }
        .foregroundStyle(theme.secondaryInk)
    }
}

/// Missing work, one at a time.
private struct CatchUpSheet: View {
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var queue: [Item] = []
    @State private var index = 0

    var body: some View {
        NavigationStack {
            Group {
                if index < queue.count {
                    let item = queue[index]
                    VStack(spacing: 16) {
                        Text("\(index + 1) of \(queue.count)").font(.footnote).foregroundStyle(.secondary)
                        Text(item.title).serif(30, relativeTo: .title).multilineTextAlignment(.center)
                        Text("\(item.course ?? "Your task") · \(Formats(store.calendar).due(item.due))").foregroundStyle(.secondary)
                        Spacer()
                        if let url = item.url { Button("Open it", systemImage: "safari") { openURL(url) }.buttonStyle(.glass) }
                        Button {
                            checkOff.toggle(item, in: store)
                            advance()
                        } label: { Text(item.kind == .assignment ? "Done / Turned in" : "Done").frame(maxWidth: .infinity) }
                            .buttonStyle(.glassProminent)
                        HStack {
                            if item.kind == .assignment {
                                Button("Won't do") { Task { await store.hide(item) }; advance() }.frame(maxWidth: .infinity)
                            }
                            Button("Skip") { advance() }.frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.glass)
                    }
                    .controlSize(.large)
                    .padding(24)
                    .id(item.id)
                    .transition(.push(from: .trailing))
                } else {
                    ContentUnavailableView("That's all of them", systemImage: "checkmark.seal")
                }
            }
            .navigationTitle("Catch up")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
        .onAppear { queue = store.board.catchUp }
    }

    private func advance() { withAnimation(.snappy) { index += 1 } }
}
