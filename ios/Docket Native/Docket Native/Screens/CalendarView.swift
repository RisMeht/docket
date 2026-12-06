import SwiftUI

/// The web's Calendar (app/(app)/calendar/page.tsx): Day, Week, Month and
/// List over the same things (class schedule and other events, Canvas and
/// Docket events, and assignments and tasks at their due time). Previous /
/// Today / next, a native segmented switch, swipes between periods, and a
/// tap opens the assignment page or the event.
struct CalendarView: View {
    enum Mode: String, CaseIterable, Identifiable {
        case day, week, month, list
        var id: String { rawValue }
        var label: String { rawValue.capitalized }
    }

    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @State private var path = NavigationPath()
    @AppStorage("calendarMode") private var mode: Mode = .week
    @AppStorage("calendarShowEvents") private var showEvents = true
    @AppStorage("calendarShowDue") private var showDue = true
    @State private var anchor = Date.now
    @State private var direction: Edge = .trailing
    @State private var event: CalEvent?
    @State private var newEvent = false

    /// Weeks start on Sunday here, as on the web's calendar.
    private var cal: Calendar {
        var c = store.calendar
        c.firstWeekday = 1
        return c
    }

    var body: some View {
        DocketStack(path: $path) {
            VStack(spacing: 12) {
                header
                content
                    .frame(maxHeight: .infinity, alignment: .top)
            }
            .background { Wallpaper() }
            .docketTopBar("Calendar")
            .sheet(item: $event) { EventSheet(event: $0, calendar: cal) }
            .sheet(isPresented: $newEvent) { NewEventSheet(day: anchor, calendar: cal) }
            .task { await store.loadEvents() }
            #if DEBUG
            .task {
                let args = ProcessInfo.processInfo.arguments
                if let i = args.firstIndex(of: "-calMode"), i + 1 < args.count, let m = Mode(rawValue: args[i + 1]) { mode = m }
            }
            #endif
        }
    }

    // MARK: Header: title, previous / Today / next, the mode switch, the menu

    private var header: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .serif(26, relativeTo: .title)
                        .foregroundStyle(theme.ink)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                    Text(subtitle)
                        .font(.subheadline)
                        .foregroundStyle(theme.secondaryInk)
                        .lineLimit(1)
                }
                Spacer(minLength: 4)
                HStack(spacing: 0) {
                    Button("Previous", systemImage: "chevron.left") { move(-1) }
                        .labelStyle(.iconOnly).frame(width: 40, height: 40)
                    Button("Today") { go(to: .now) }
                        .font(.subheadline.weight(.semibold))
                        .padding(.horizontal, 4)
                        .frame(height: 40)
                    Button("Next", systemImage: "chevron.right") { move(1) }
                        .labelStyle(.iconOnly).frame(width: 40, height: 40)
                }
                .buttonStyle(.plain)
                .foregroundStyle(theme.ink)
                .glassEffect(.regular.interactive(), in: .capsule)
            }
            HStack(spacing: 10) {
                Picker("View", selection: $mode.animation(.snappy)) {
                    ForEach(Mode.allCases) { Text($0.label).tag($0) }
                }
                .pickerStyle(.segmented)
                .controlSize(.large)
                Menu {
                    Button("New event", systemImage: "plus") { newEvent = true }
                    Section("Show") {
                        Toggle("Classes and events", systemImage: "calendar", isOn: $showEvents)
                        Toggle("Assignments and tasks", systemImage: "checklist", isOn: $showDue)
                    }
                    Link(destination: URL(string: "today?plan=tonight", relativeTo: docketURL)!) { Label("Plan tonight", systemImage: "moon") }
                } label: {
                    Image(systemName: "ellipsis")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(theme.ink)
                        .frame(width: 40, height: 40)
                        .contentShape(.circle)
                }
                .glassEffect(.regular.interactive(), in: .circle)
                .accessibilityLabel("Calendar options")
            }
        }
        .padding(.horizontal, 20)
        .padding(.top, 4)
    }

    @ViewBuilder private var content: some View {
        let entries = Entries(index: store.calIndex, cal: cal, events: showEvents, due: showDue)
        switch mode {
        case .day:
            DayMode(day: cal.startOfDay(for: anchor), entries: entries, cal: cal, onPick: { go(to: $0) }, onEvent: { event = $0 })
                .id("d" + key(anchor))
                .transition(.push(from: direction))
                .swipe { move($0) }
        case .week:
            WeekMode(start: weekStart, entries: entries, cal: cal, onDay: { d in go(to: d); withAnimation(.snappy) { mode = .day } }, onEvent: { event = $0 })
                .id("w" + key(weekStart))
                .transition(.push(from: direction))
                .swipe { move($0) }
        case .month:
            MonthMode(month: anchor, selected: cal.startOfDay(for: anchor), entries: entries, cal: cal, onPick: { d in withAnimation(.snappy) { anchor = d } }, onEvent: { event = $0 })
                .id("m" + monthKey)
                .transition(.push(from: direction))
                .swipe { move($0) }
        case .list:
            ListMode(start: cal.isDate(anchor, equalTo: .now, toGranularity: .weekOfYear) ? cal.startOfDay(for: .now) : weekStart, entries: entries, cal: cal, onEvent: { event = $0 })
                .id("l" + key(weekStart))
                .transition(.push(from: direction))
                .swipe { move($0) }
        }
    }

    // MARK: Moving

    private var weekStart: Date { cal.dateInterval(of: .weekOfYear, for: anchor)!.start }
    private var monthKey: String { key(cal.dateInterval(of: .month, for: anchor)!.start) }
    private func key(_ d: Date) -> String { Formats(cal).key(d) }

    private func move(_ step: Int) {
        let next: Date = switch mode {
        case .day: cal.date(byAdding: .day, value: step, to: anchor)!
        case .week, .list: cal.date(byAdding: .day, value: 7 * step, to: anchor)!
        case .month: cal.date(byAdding: .month, value: step, to: cal.dateInterval(of: .month, for: anchor)!.start)!
        }
        direction = step > 0 ? .trailing : .leading
        withAnimation(.smooth(duration: 0.32)) { anchor = next }
    }

    private func go(to d: Date) {
        direction = d > anchor ? .trailing : .leading
        withAnimation(.smooth(duration: 0.32)) { anchor = d }
    }

    // MARK: Titles

    private func style(_ f: Date.FormatStyle) -> Date.FormatStyle { var s = f; s.timeZone = cal.timeZone; return s }

    private var title: String {
        switch mode {
        case .day:
            return anchor.formatted(style(.dateTime.weekday(.wide).month(.abbreviated).day()))
        case .week, .list:
            let end = cal.date(byAdding: .day, value: 6, to: weekStart)!
            if cal.isDate(weekStart, equalTo: end, toGranularity: .month) { return weekStart.formatted(style(.dateTime.month(.wide).year())) }
            return "\(weekStart.formatted(style(.dateTime.month(.abbreviated)))) to \(end.formatted(style(.dateTime.month(.abbreviated).year())))"
        case .month:
            return anchor.formatted(style(.dateTime.month(.wide).year()))
        }
    }

    /// "2 due · 18 events" for the days on screen; "Pick a day" in Month.
    private var subtitle: String {
        let days: [Date]
        switch mode {
        case .day: days = [cal.startOfDay(for: anchor)]
        case .month:
            let m = cal.dateInterval(of: .month, for: anchor)!
            days = (0..<(cal.range(of: .day, in: .month, for: anchor)?.count ?? 30)).map { cal.date(byAdding: .day, value: $0, to: m.start)! }
        default: days = (0..<7).map { cal.date(byAdding: .day, value: $0, to: weekStart)! }
        }
        let fmt = Formats(cal)
        var due = 0, events = 0
        for d in days {
            for e in store.calIndex.on(fmt.key(d)) { if e.isDue { if !e.done { due += 1 } } else { events += 1 } }
        }
        let duePart = due == 0 ? "Nothing due" : "\(due) due"
        return events == 0 ? duePart : "\(duePart) · \(events) event\(events == 1 ? "" : "s")"
    }
}

/// The day buckets with the Show filter applied.
private struct Entries {
    let index: CalIndex
    let cal: Calendar
    let events: Bool
    let due: Bool

    func on(_ d: Date) -> [CalEntry] {
        index.on(Formats(cal).key(d)).filter { $0.isDue ? due : events }
    }
}

// MARK: Swipes

private struct Swipe: ViewModifier {
    let action: (Int) -> Void
    func body(content: Content) -> some View {
        content.simultaneousGesture(
            DragGesture(minimumDistance: 24)
                .onEnded { v in
                    let dx = v.translation.width, dy = v.translation.height
                    guard abs(dx) > 60, abs(dx) > abs(dy) * 1.6 else { return }
                    action(dx < 0 ? 1 : -1)
                }
        )
    }
}

private extension View {
    func swipe(_ action: @escaping (Int) -> Void) -> some View { modifier(Swipe(action: action)) }
}

// MARK: Week: seven columns over an hour grid

private enum Grid {
    static let hour: CGFloat = 48
    static let gutter: CGFloat = 38
}

private struct WeekMode: View {
    let start: Date
    let entries: Entries
    let cal: Calendar
    let onDay: (Date) -> Void
    let onEvent: (CalEvent) -> Void
    @Environment(\.theme) private var theme

    private var days: [Date] { (0..<7).map { cal.date(byAdding: .day, value: $0, to: start)! } }

    var body: some View {
        VStack(spacing: 8) {
            HStack(spacing: 0) {
                Color.clear.frame(width: Grid.gutter, height: 1)
                ForEach(days, id: \.self) { d in
                    let today = cal.isDateInToday(d)
                    let open = entries.on(d).count { $0.isDue && !$0.done }
                    Button { onDay(d) } label: {
                        VStack(spacing: 3) {
                            Text(d.formatted(style(.dateTime.weekday(.narrow))))
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(today ? theme.accent : theme.secondaryInk)
                            Text(d.formatted(style(.dateTime.day())))
                                .font(.callout.weight(.semibold)).monospacedDigit()
                                .foregroundStyle(today ? theme.onAccent : theme.ink)
                                .frame(width: 30, height: 30)
                                .background { if today { Circle().fill(theme.accent) } }
                            Circle().fill(open > 0 ? theme.accent : .clear).frame(width: 4, height: 4)
                        }
                        .frame(maxWidth: .infinity)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(d.formatted(style(.dateTime.weekday(.wide).month().day()))), \(open) due")
                }
            }
            .padding(.horizontal, 20)
            AllDayRow(days: days, entries: entries, onEvent: onEvent).padding(.horizontal, 20)
            Timeline(days: days, entries: entries, cal: cal, compact: true, onEvent: onEvent)
        }
    }

    private func style(_ f: Date.FormatStyle) -> Date.FormatStyle { var s = f; s.timeZone = cal.timeZone; return s }
}

/// All-day events and multi-day ones, one small capsule per day.
private struct AllDayRow: View {
    let days: [Date]
    let entries: Entries
    let onEvent: (CalEvent) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        let lists = days.map { entries.on($0).filter(\.allDay) }
        if lists.contains(where: { !$0.isEmpty }) {
            HStack(spacing: 2) {
                Text("all-day").font(.caption2).foregroundStyle(theme.secondaryInk).frame(width: Grid.gutter - 2, alignment: .leading)
                ForEach(Array(lists.enumerated()), id: \.offset) { _, list in
                    VStack(spacing: 2) {
                        ForEach(list.prefix(2)) { e in
                            Button { if let ev = e.event { onEvent(ev) } } label: {
                                Text(e.title).font(.system(size: 10, weight: .semibold)).lineLimit(1)
                                    .padding(.horizontal, 3)
                                    .frame(maxWidth: .infinity, minHeight: 16, alignment: .leading)
                                    .background(Color(hex: e.color, fallback: theme.accent).opacity(0.25), in: .rect(cornerRadius: 4))
                            }
                            .buttonStyle(.plain)
                            .foregroundStyle(theme.ink)
                        }
                        if list.count > 2 { Text("+\(list.count - 2)").font(.system(size: 9)).foregroundStyle(theme.secondaryInk) }
                    }
                    .frame(maxWidth: .infinity, alignment: .top)
                }
            }
        }
    }
}

/// Hour rows with blocks laid out in lanes when they overlap, and the
/// current-time line on today. Starts scrolled to the morning.
private struct Timeline: View {
    let days: [Date]
    let entries: Entries
    let cal: Calendar
    let compact: Bool
    let onEvent: (CalEvent) -> Void
    @Environment(\.theme) private var theme
    @Environment(\.openItem) private var openItem

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                ZStack(alignment: .topLeading) {
                    hours
                    GeometryReader { geo in
                        let width = (geo.size.width - Grid.gutter) / CGFloat(days.count)
                        ForEach(Array(days.enumerated()), id: \.offset) { i, d in
                            column(d, width: width)
                                .frame(width: width, height: Grid.hour * 24, alignment: .topLeading)
                                .offset(x: Grid.gutter + CGFloat(i) * width)
                        }
                        nowLine(width: width)
                    }
                    .frame(height: Grid.hour * 24)
                }
                .padding(.horizontal, compact ? 12 : 20)
                .padding(.top, 8)
            }
            .scrollIndicators(.hidden)
            .scrollEdgeEffectStyle(.soft, for: .top)
            .onAppear {
                let first = days.flatMap { entries.on($0) }.filter { !$0.allDay }.map { cal.component(.hour, from: $0.start) }.min() ?? 8
                // Today during the day: an hour before now. Otherwise the first thing (or 7 AM).
                let hour = cal.component(.hour, from: .now)
                let target = days.contains(where: cal.isDateInToday) && (8...22).contains(hour) ? hour - 1 : max(0, min(first, 8) - 1)
                proxy.scrollTo("h\(min(target, 16))", anchor: .top)
            }
        }
    }

    private var hours: some View {
        VStack(spacing: 0) {
            ForEach(0..<24, id: \.self) { h in
                HStack(alignment: .top, spacing: 4) {
                    Text(label(h))
                        .font(.system(size: 10, weight: .medium)).monospacedDigit()
                        .foregroundStyle(theme.secondaryInk)
                        .frame(width: Grid.gutter - 4, alignment: .trailing)
                        .offset(y: -6)
                    Rectangle().fill(theme.ink.opacity(0.08)).frame(height: 0.5)
                }
                .frame(height: Grid.hour, alignment: .top)
                .id("h\(h)")
            }
        }
    }

    private func label(_ h: Int) -> String {
        h == 0 ? "" : h == 12 ? "Noon" : h < 12 ? "\(h) AM" : "\(h - 12) PM"
    }

    private func column(_ day: Date, width: CGFloat) -> some View {
        let dayStart = cal.startOfDay(for: day)
        let placed = Lanes.place(entries.on(day).filter { !$0.allDay }, dayStart: dayStart)
        return ZStack(alignment: .topLeading) {
            if cal.isDateInToday(day) { Rectangle().fill(theme.accent.opacity(0.05)) }
            ForEach(placed, id: \.entry.id) { p in
                let laneWidth = (width - 2) / CGFloat(p.lanes)
                Block(entry: p.entry, compact: compact, cal: cal)
                    .frame(width: max(8, laneWidth - 2), height: max(compact ? 18 : 24, CGFloat(p.minutes) / 60 * Grid.hour - 2))
                    .offset(x: 1 + CGFloat(p.lane) * laneWidth, y: CGFloat(p.offset) / 60 * Grid.hour + 1)
                    .onTapGesture {
                        if let item = p.entry.item { openItem(item) } else if let e = p.entry.event { onEvent(e) }
                    }
            }
        }
    }

    @ViewBuilder private func nowLine(width: CGFloat) -> some View {
        if let i = days.firstIndex(where: cal.isDateInToday) {
            TimelineView(.periodic(from: .now, by: 60)) { ctx in
                let mins = ctx.date.timeIntervalSince(cal.startOfDay(for: ctx.date)) / 60
                let y = CGFloat(mins) / 60 * Grid.hour
                ZStack(alignment: .leading) {
                    Rectangle().fill(theme.danger).frame(width: compact ? width : width, height: 1.5)
                    Circle().fill(theme.danger).frame(width: 8, height: 8).offset(x: -4)
                }
                .offset(x: Grid.gutter + CGFloat(i) * width, y: y - 0.75)
            }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}

/// Overlapping blocks side by side: greedy lanes within each cluster.
private enum Lanes {
    struct Placed { let entry: CalEntry; let offset: Double; let minutes: Double; var lane: Int; var lanes: Int }

    static func place(_ list: [CalEntry], dayStart: Date) -> [Placed] {
        let sorted = list.sorted { ($0.start, $0.end) < ($1.start, $1.end) }
        var out: [Placed] = []
        var laneEnds: [Double] = []
        var clusterStart = 0
        var clusterEnd = -1.0
        func close() {
            let n = max(1, laneEnds.count)
            for k in clusterStart..<out.count { out[k].lanes = n }
            laneEnds = []
            clusterStart = out.count
        }
        for e in sorted {
            let s = max(0, e.start.timeIntervalSince(dayStart) / 60)
            let f = min(24 * 60, max(s + 15, e.end.timeIntervalSince(dayStart) / 60))
            // A few minutes' overlap (a due time just after a class starts) shares a lane.
            if s >= clusterEnd - 10 && !out.isEmpty { close() }
            var lane = laneEnds.firstIndex { $0 <= s + 10 } ?? laneEnds.count
            if lane == laneEnds.count { laneEnds.append(f) } else { laneEnds[lane] = f }
            lane = min(lane, laneEnds.count - 1)
            clusterEnd = max(clusterEnd, f)
            out.append(Placed(entry: e, offset: s, minutes: f - s, lane: lane, lanes: 1))
        }
        close()
        return out
    }
}

/// One block: tinted fill with a bar in the class or calendar color.
private struct Block: View {
    let entry: CalEntry
    let compact: Bool
    let cal: Calendar
    @Environment(\.theme) private var theme

    var body: some View {
        let color = entry.late ? theme.danger : Color(hex: entry.color, fallback: theme.accent)
        HStack(spacing: 0) {
            Rectangle().fill(color).frame(width: 3)
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 3) {
                    if entry.isDue { Image(systemName: entry.done ? "checkmark.circle.fill" : "circle").font(.system(size: compact ? 8 : 12)) }
                    Text(entry.title).strikethrough(entry.done)
                }
                .font(.system(size: compact ? 10 : 15, weight: .semibold))
                .lineLimit(compact ? 3 : 2)
                if !compact {
                    Text(timeText).font(.system(size: 13)).foregroundStyle(theme.secondaryInk).lineLimit(1)
                }
            }
            .foregroundStyle(entry.done ? theme.secondaryInk : theme.ink)
            .padding(.horizontal, compact ? 3 : 8)
            .padding(.vertical, 2)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
        .background(color.opacity(entry.done ? 0.1 : 0.2))
        .clipShape(.rect(cornerRadius: compact ? 5 : 8, style: .continuous))
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(entry.title), \(timeText)")
        .accessibilityAddTraits(.isButton)
    }

    private var timeText: String {
        var s = Date.FormatStyle.dateTime.hour().minute()
        s.timeZone = cal.timeZone
        if entry.isDue { return "Due \(entry.end.formatted(s)) · \(entry.source)" }
        return "\(entry.start.formatted(s)) to \(entry.end.formatted(s))" + (entry.event?.location.map { " · \($0)" } ?? "")
    }
}

// MARK: Day: the week strip and one day's timeline

private struct DayMode: View {
    let day: Date
    let entries: Entries
    let cal: Calendar
    let onPick: (Date) -> Void
    let onEvent: (CalEvent) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        let start = cal.dateInterval(of: .weekOfYear, for: day)!.start
        let week = (0..<7).map { cal.date(byAdding: .day, value: $0, to: start)! }
        VStack(spacing: 8) {
            HStack(spacing: 0) {
                ForEach(week, id: \.self) { d in
                    let on = cal.isDate(d, inSameDayAs: day)
                    let today = cal.isDateInToday(d)
                    let open = entries.on(d).count { $0.isDue && !$0.done }
                    Button { onPick(d) } label: {
                        VStack(spacing: 4) {
                            Text(d.formatted(style(.dateTime.weekday(.abbreviated))))
                                .font(.footnote.weight(.medium))
                                .foregroundStyle(today ? theme.accent : theme.secondaryInk)
                            Text(d.formatted(style(.dateTime.day())))
                                .font(.body.weight(.semibold)).monospacedDigit()
                                .foregroundStyle(on ? theme.onAccent : today ? theme.accent : theme.ink)
                                .frame(width: 36, height: 36)
                                .background { if on { Circle().fill(theme.accent) } }
                            Circle().fill(open > 0 ? theme.accent : .clear).frame(width: 5, height: 5)
                        }
                        .frame(maxWidth: .infinity)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.vertical, 8)
            .glassEffect(.regular, in: .rect(cornerRadius: 24, style: .continuous))
            .padding(.horizontal, 20)
            .sensoryFeedback(.selection, trigger: day)
            AllDayRow(days: [day], entries: entries, onEvent: onEvent).padding(.horizontal, 20)
            Timeline(days: [day], entries: entries, cal: cal, compact: false, onEvent: onEvent)
        }
    }

    private func style(_ f: Date.FormatStyle) -> Date.FormatStyle { var s = f; s.timeZone = cal.timeZone; return s }
}

// MARK: Month: the grid with dots, and the glass day panel

private struct MonthMode: View {
    let month: Date
    let selected: Date
    let entries: Entries
    let cal: Calendar
    let onPick: (Date) -> Void
    let onEvent: (CalEvent) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        let first = cal.dateInterval(of: .month, for: month)!.start
        let gridStart = cal.dateInterval(of: .weekOfYear, for: first)!.start
        let last = cal.date(byAdding: .day, value: -1, to: cal.dateInterval(of: .month, for: month)!.end)!
        let weeks = (cal.dateComponents([.day], from: gridStart, to: last).day! / 7) + 1
        ScrollView {
            VStack(spacing: 16) {
                VStack(spacing: 6) {
                    HStack(spacing: 0) {
                        ForEach(0..<7, id: \.self) { i in
                            Text(cal.veryShortStandaloneWeekdaySymbols[(i + cal.firstWeekday - 1) % 7])
                                .font(.caption.weight(.semibold)).foregroundStyle(theme.secondaryInk)
                                .frame(maxWidth: .infinity)
                        }
                    }
                    ForEach(0..<weeks, id: \.self) { w in
                        HStack(spacing: 0) {
                            ForEach(0..<7, id: \.self) { i in
                                let d = cal.date(byAdding: .day, value: w * 7 + i, to: gridStart)!
                                cell(d, inMonth: cal.isDate(d, equalTo: first, toGranularity: .month))
                            }
                        }
                    }
                }
                .padding(.vertical, 12)
                .padding(.horizontal, 8)
                .glassEffect(.regular, in: .rect(cornerRadius: 28, style: .continuous))
                .sensoryFeedback(.selection, trigger: selected)

                DayPanel(day: selected, entries: entries.on(selected), cal: cal, onEvent: onEvent)
            }
            .padding(.horizontal, 20)
            .padding(.top, 4)
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .scrollEdgeEffectStyle(.soft, for: .top)
    }

    private func cell(_ d: Date, inMonth: Bool) -> some View {
        let list = entries.on(d)
        let due = list.filter(\.isDue)
        let events = list.count - due.count
        let on = cal.isDate(d, inSameDayAs: selected)
        let today = cal.isDateInToday(d)
        var dayStyle = Date.FormatStyle.dateTime.day(); dayStyle.timeZone = cal.timeZone
        return Button { onPick(d) } label: {
            VStack(spacing: 4) {
                Text(d.formatted(dayStyle))
                    .font(.callout.weight(today || on ? .bold : .medium)).monospacedDigit()
                    .foregroundStyle(on ? theme.onAccent : today ? theme.accent : inMonth ? theme.ink : theme.secondaryInk.opacity(0.5))
                    .frame(width: 34, height: 34)
                    .background { if on { Circle().fill(theme.accent) } else if today { Circle().strokeBorder(theme.accent, lineWidth: 1.5) } }
                HStack(spacing: 3) {
                    ForEach(due.prefix(3)) { e in
                        Circle().fill(e.late ? theme.danger : Color(hex: e.color, fallback: theme.accent)).opacity(e.done ? 0.35 : 1).frame(width: 5, height: 5)
                    }
                    if due.isEmpty && events > 0 { Capsule().fill(theme.secondaryInk.opacity(0.35)).frame(width: 10, height: 3) }
                }
                .frame(height: 5)
            }
            .frame(maxWidth: .infinity, minHeight: 50)
            .contentShape(.rect)
            .opacity(inMonth ? 1 : 0.6)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(d.formatted(.dateTime.weekday(.wide).month().day())), \(due.count) due, \(events) events")
    }
}

/// One day's things: what's due (tick to finish, tap to open), then the schedule.
private struct DayPanel: View {
    let day: Date
    let entries: [CalEntry]
    let cal: Calendar
    let onEvent: (CalEvent) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        let due = entries.filter(\.isDue)
        let schedule = entries.filter { !$0.isDue }
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(cal.isDateInToday(day) ? "Today" : day.formatted(style(.dateTime.weekday(.wide))))
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(cal.isDateInToday(day) ? theme.accent : theme.ink)
                Text(day.formatted(style(.dateTime.month(.abbreviated).day()))).font(.subheadline).foregroundStyle(theme.secondaryInk)
                Spacer()
            }
            .padding(.horizontal, 16)
            .padding(.top, 16)
            .padding(.bottom, 8)
            if entries.isEmpty {
                Text("Nothing on this day.").font(.callout).foregroundStyle(theme.secondaryInk).padding(.horizontal, 16).padding(.bottom, 16)
            }
            if !due.isEmpty {
                label("Due")
                ForEach(Array(due.enumerated()), id: \.element.id) { i, e in
                    if i > 0 { RowDivider() }
                    if let item = e.item { ItemRow(item: item, timeOnly: true).equatable() }
                }
            }
            if !schedule.isEmpty {
                label("Schedule")
                ForEach(Array(schedule.enumerated()), id: \.element.id) { i, e in
                    if i > 0 { RowDivider() }
                    EventRow(entry: e, cal: cal) { if let ev = e.event { onEvent(ev) } }
                }
            }
        }
        .padding(.bottom, 4)
        .glassEffect(.regular, in: .rect(cornerRadius: 28, style: .continuous))
    }

    private func label(_ text: String) -> some View {
        Text(text).font(.footnote.weight(.semibold)).foregroundStyle(theme.secondaryInk).textCase(.uppercase)
            .padding(.horizontal, 16).padding(.top, 8)
    }

    private func style(_ f: Date.FormatStyle) -> Date.FormatStyle { var s = f; s.timeZone = cal.timeZone; return s }
}

/// An event in a list: color bar, title (17pt), time and place.
private struct EventRow: View {
    let entry: CalEntry
    let cal: Calendar
    let action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Button(action: action) {
            HStack(spacing: 12) {
                Capsule().fill(Color(hex: entry.color, fallback: theme.accent)).frame(width: 4, height: 36)
                    .frame(width: 44)
                VStack(alignment: .leading, spacing: 3) {
                    Text(entry.title).font(.system(size: 17, weight: .medium)).foregroundStyle(theme.ink).lineLimit(2)
                    Text(meta).font(.subheadline).foregroundStyle(theme.secondaryInk).lineLimit(1)
                }
                Spacer(minLength: 0)
            }
            .padding(.vertical, 12)
            .padding(.trailing, 16)
            .frame(minHeight: 64)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }

    private var meta: String {
        var s = Date.FormatStyle.dateTime.hour().minute(); s.timeZone = cal.timeZone
        let time = entry.allDay ? "All day" : "\(entry.start.formatted(s)) to \(entry.end.formatted(s))"
        return [time, entry.event?.location ?? entry.source].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
    }
}

// MARK: List: two weeks, day by day

private struct ListMode: View {
    let start: Date
    let entries: Entries
    let cal: Calendar
    let onEvent: (CalEvent) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        let days = (0..<14).map { cal.date(byAdding: .day, value: $0, to: start)! }.filter { !entries.on($0).isEmpty }
        ScrollView {
            LazyVStack(spacing: 16) {
                if days.isEmpty {
                    ContentUnavailableView("Nothing coming up", systemImage: "calendar", description: Text("Due dates and events for these two weeks show up here."))
                }
                ForEach(days, id: \.self) { d in
                    DayPanel(day: d, entries: entries.on(d), cal: cal, onEvent: onEvent)
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 4)
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .scrollEdgeEffectStyle(.soft, for: .top)
    }
}

// MARK: Event detail and New event

private struct EventSheet: View {
    let event: CalEvent
    let calendar: Calendar
    @Environment(\.theme) private var theme
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 8) {
                            Circle().fill(Color(hex: event.color, fallback: theme.accent)).frame(width: 10, height: 10)
                            Text(event.source).font(.subheadline.weight(.medium)).foregroundStyle(theme.secondaryInk)
                        }
                        Text(event.title).serif(24, relativeTo: .title2).foregroundStyle(theme.ink)
                        Text(when).font(.body).foregroundStyle(theme.secondaryInk)
                    }
                    .padding(.vertical, 6)
                    if let loc = event.location, !loc.isEmpty { Label(loc, systemImage: "mappin.and.ellipse") }
                }
                if let notes = event.notes, !CanvasText.plain(notes).isEmpty {
                    Section("Notes") { Text(CanvasText.plain(notes)).textSelection(.enabled) }
                }
                if let link = event.url.flatMap(URL.init(string:)) {
                    Section { Link(destination: link) { Label(event.kind == .canvas ? "Open in Canvas" : "Open", systemImage: "arrow.up.right") } }
                }
            }
            .navigationTitle("Event")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }

    private var when: String {
        var day = Date.FormatStyle.dateTime.weekday(.wide).month(.abbreviated).day(); day.timeZone = calendar.timeZone
        var time = Date.FormatStyle.dateTime.hour().minute(); time.timeZone = calendar.timeZone
        if event.allDay { return "\(event.start.formatted(day)) · All day" }
        return "\(event.start.formatted(day)) · \(event.start.formatted(time)) to \(event.end.formatted(time))"
    }
}

/// + Event: a Docket event (docket-event-dialog.tsx, POST /api/events).
private struct NewEventSheet: View {
    let day: Date
    let calendar: Calendar
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var title = ""
    @State private var allDay = false
    @State private var start = Date.now
    @State private var end = Date.now
    @State private var location = ""
    @State private var notes = ""
    @State private var saving = false
    @FocusState private var focused: Bool

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Title", text: $title).focused($focused).submitLabel(.done)
                    TextField("Location", text: $location)
                }
                Section {
                    Toggle("All day", isOn: $allDay)
                    DatePicker("Starts", selection: $start, displayedComponents: allDay ? [.date] : [.date, .hourAndMinute])
                        .onChange(of: start) { old, new in end = end.addingTimeInterval(new.timeIntervalSince(old)) }
                    DatePicker("Ends", selection: $end, in: start..., displayedComponents: allDay ? [.date] : [.date, .hourAndMinute])
                }
                .environment(\.timeZone, calendar.timeZone)
                Section { TextField("Notes", text: $notes, axis: .vertical).lineLimit(3...8) }
            }
            .navigationTitle("New event")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel", systemImage: "xmark") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add", systemImage: "checkmark") { Task { await save() } }
                        .buttonStyle(.glassProminent)
                        .disabled(title.trimmingCharacters(in: .whitespaces).isEmpty || saving)
                }
            }
            .onAppear {
                let hour = calendar.isDateInToday(day) ? calendar.component(.hour, from: .now) + 1 : 9
                start = calendar.date(bySettingHour: min(hour, 23), minute: 0, second: 0, of: day) ?? day
                end = start.addingTimeInterval(3600)
                focused = true
            }
        }
        .presentationDetents([.large])
    }

    private func save() async {
        saving = true
        defer { saving = false }
        var s = start, e = end
        if allDay {
            s = calendar.startOfDay(for: start)
            e = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: end))!
        }
        do {
            try await store.addEvent(title: title.trimmingCharacters(in: .whitespaces), start: s, end: e, allDay: allDay, location: location, notes: notes)
            dismiss()
        } catch { store.error = error.localizedDescription }
    }
}
