import Foundation

/// One row on screen: an assignment or one of your tasks.
nonisolated struct Item: Identifiable, Hashable, Sendable {
    enum Kind: String, Sendable { case assignment, task }
    let kind: Kind
    let rawId: String
    var id: String { "\(kind.rawValue):\(rawId)" }
    var title: String
    var course: String?
    var courseId: String?
    var color: String?
    var due: Date?
    var done: Bool
    var missing: Bool
    var starred: Bool
    var priority: String?
    var estimate: Int?
    var points: Double?
    var how: String?
    var url: URL?
    var finishedAt: Date?
    /// Due wording, made once per rebuild so rows do no date math in body:
    /// "3:30 PM" inside a day group, "Friday, 8:00 AM" elsewhere, and
    /// "2 days late" for missing work.
    var whenTime = ""
    var whenFull = ""
}

nonisolated struct DayGroup: Identifiable, Equatable {
    let id: String
    var title: String
    var date: String
    var items: [Item]
    var color: String?
    var isToday = false
    /// Rows show only the time (the day is in the header).
    var timeOnly = false
}

/// One day in Today's strip (Sat to Fri from today): a dot when anything is due.
nonisolated struct StripDay: Identifiable, Equatable {
    let id: String
    let weekday: String
    let day: String
    let count: Int
    let isToday: Bool
    /// The list tab that holds this day's section, if any.
    let filter: TaskFilter?
}

/// Everything Today shows, with the website's rules (src/app/(app)/today/page.tsx, lib/counts.ts).
struct Board {
    var week: [DayGroup] = []
    var next: [DayGroup] = []
    var all: [DayGroup] = []
    var missing: [DayGroup] = []
    var done: [Item] = []
    var catchUp: [Item] = []
    var plan: [Item] = []
    var starred: [Item] = []
    var picks: [Pick] = []
    var dueToday = 0
    var leftToday = 0
    var doneThisWeek = 0
    var workMinutes = 0
    var doneGroups: [DayGroup] = []
    var strip: [StripDay] = []
    /// Calendar's agenda: day by day, then weeks.
    var agenda: [DayGroup] = []
    /// Open work per class id, for Classes.
    var byCourse: [String: [Item]] = [:]
    /// Every visible assignment and task, done or not (Calendar).
    var everything: [Item] = []
    var weekCount = 0
    var nextCount = 0
    var allCount = 0
    var missingCount: Int { catchUp.count }

    func groups(_ f: TaskFilter) -> [DayGroup] {
        switch f {
        case .week: week
        case .next: next
        case .all: all
        case .missing: missing
        case .done: doneGroups
        }
    }

    init() {}

    init(snap: Snapshot, calendar cal: Calendar, held: Set<String>, now: Date = .now) {
        let fmt = Formats(cal)
        let courses = Dictionary(snap.courses.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        var items: [Item] = []
        var hidden = Set<String>()
        for a in snap.assignments {
            let item = Item(kind: .assignment, rawId: a.id, title: a.name, course: className(a.course), courseId: a.courseId, color: a.course.color, due: a.due, done: a.isDone, missing: a.isMissingLike, starred: a.starred ?? false, priority: a.priority, estimate: a.estimateMinutes, points: a.pointsPossible, how: submissionLabel(a.submissionTypes ?? []), url: a.htmlUrl.flatMap(URL.init(string:)), finishedAt: ISO.date(a.completedAt ?? a.submittedAt))
            if a.hidden == true { hidden.insert(item.id) }
            items.append(item)
        }
        let today = cal.startOfDay(for: now)
        for t in snap.tasks {
            let course = t.courseId.flatMap { courses[$0] }
            let due = t.due
            let steps = t.subtasks ?? []
            let how = t.status == "doing" ? "In progress" : steps.isEmpty ? "Your task" : "\(steps.count(where: \.done)) of \(steps.count) steps"
            items.append(Item(kind: .task, rawId: t.id, title: t.title, course: course.map(className), courseId: t.courseId, color: course?.color, due: due, done: t.completed, missing: !t.completed && due.map { $0 < today } == true, starred: t.starred ?? false, priority: t.priority, estimate: t.estimateMinutes, how: how, finishedAt: ISO.date(t.completedAt)))
        }

        for i in items.indices {
            guard let due = items[i].due else { items[i].whenTime = "No due date"; items[i].whenFull = "No due date"; continue }
            if items[i].missing && !items[i].done {
                let late = lateLabel(due, cal: cal, now: now)
                items[i].whenTime = late; items[i].whenFull = late
            } else {
                items[i].whenTime = fmt.time(due)
                items[i].whenFull = fmt.dueShort(due, now: now)
            }
        }

        let visible = items.filter { !hidden.contains($0.id) }
        everything = visible
        let open = visible.filter { !$0.done || held.contains($0.id) }
        let upcoming = open.filter { !$0.missing }
        func rank(_ p: String?) -> Int { p == "high" ? 0 : p == "medium" ? 1 : p == "low" ? 2 : 3 }
        func sorted(_ list: [Item]) -> [Item] { list.sorted { (rank($0.priority), $0.due ?? .distantFuture, $0.title) < (rank($1.priority), $1.due ?? .distantFuture, $1.title) } }

        let weekStart = cal.dateInterval(of: .weekOfYear, for: now)!.start
        let nextStart = cal.date(byAdding: .day, value: 7, to: weekStart)!
        let laterStart = cal.date(byAdding: .day, value: 14, to: weekStart)!
        let byDay = Dictionary(grouping: upcoming.filter { $0.due != nil }) { cal.startOfDay(for: $0.due!) }
        func days(_ from: Date, _ to: Date) -> [DayGroup] {
            var out: [DayGroup] = []
            var d = from
            while d < to {
                if let list = byDay[d], !list.isEmpty {
                    let isToday = d == today
                    let tomorrow = cal.isDate(d, inSameDayAs: cal.date(byAdding: .day, value: 1, to: today)!)
                    out.append(DayGroup(id: fmt.key(d), title: isToday ? "Today" : tomorrow ? "Tomorrow" : fmt.weekday(d), date: fmt.monthDay(d), items: sorted(list), isToday: isToday, timeOnly: true))
                }
                d = cal.date(byAdding: .day, value: 1, to: d)!
            }
            return out
        }
        week = days(today, nextStart)
        next = days(nextStart, laterStart)
        let weeks = Dictionary(grouping: upcoming.filter { $0.due.map { $0 >= laterStart } == true }) { cal.dateInterval(of: .weekOfYear, for: $0.due!)!.start }
        var later = weeks.keys.sorted().map { start in
            DayGroup(id: "w" + fmt.key(start), title: "Week of \(fmt.monthDay(start))", date: "", items: sorted(weeks[start]!))
        }
        let undated = upcoming.filter { $0.due == nil }
        if !undated.isEmpty { later.append(DayGroup(id: "undated", title: "No due date", date: "Anytime", items: sorted(undated))) }
        all = week + next + later

        // Missing: assignments by class (most first), then your own tasks past their date.
        let missingOpen = items.filter { $0.missing && (!$0.done || held.contains($0.id)) }
        let byClass = Dictionary(grouping: missingOpen.filter { $0.kind == .assignment }) { $0.courseId ?? "" }
        missing = byClass.map { DayGroup(id: "m" + $0.key, title: $0.value[0].course ?? "Class", date: "", items: $0.value, color: $0.value[0].color) }
            .sorted { ($1.items.count, $0.title) < ($0.items.count, $1.title) }
        let late = missingOpen.filter { $0.kind == .task }
        if !late.isEmpty { missing.append(DayGroup(id: "own", title: "Your tasks", date: "Past their date", items: late)) }

        catchUp = visible.filter { $0.missing && !$0.done }.sorted { ($0.due ?? .distantPast) > ($1.due ?? .distantPast) }
        done = items.filter(\.done).sorted { ($0.finishedAt ?? .distantPast) > ($1.finishedAt ?? .distantPast) }
        // Done, most recent first, by the day it was finished.
        var doneOut: [DayGroup] = []
        for item in done.prefix(80) {
            let day = cal.startOfDay(for: item.finishedAt ?? item.due ?? now)
            let key = "d" + fmt.key(day)
            if doneOut.last?.id == key { doneOut[doneOut.count - 1].items.append(item); continue }
            let n = cal.dateComponents([.day], from: day, to: today).day ?? 0
            let title = n == 0 ? "Today" : n == 1 ? "Yesterday" : n < 7 ? fmt.weekday(day) : fmt.monthDay(day)
            doneOut.append(DayGroup(id: key, title: title, date: n < 7 && n > 1 ? fmt.monthDay(day) : "", items: [item]))
        }
        doneGroups = doneOut

        let left = visible.filter { !$0.done && !$0.missing && $0.due.map { cal.isDate($0, inSameDayAs: now) } == true }
        leftToday = left.count
        dueToday = left.count
        let recent = now.addingTimeInterval(-7 * 86_400)
        doneThisWeek = done.count { ($0.due.map { $0 >= weekStart && $0 < nextStart } ?? false) || ($0.finishedAt.map { $0 >= recent } ?? false) }

        weekCount = week.reduce(0) { $0 + $1.items.count }
        nextCount = next.reduce(0) { $0 + $1.items.count }
        allCount = all.reduce(0) { $0 + $1.items.count }
        agenda = week + next + all.filter { $0.id.hasPrefix("w") }
        byCourse = Dictionary(grouping: catchUp + all.flatMap(\.items)) { $0.courseId ?? "" }

        // The strip: seven days from today, a dot for each day with open work.
        let weekKeys = Set(week.map(\.id)), nextKeys = Set(next.map(\.id))
        var weekdayStyle = Date.FormatStyle.dateTime.weekday(.abbreviated); weekdayStyle.timeZone = cal.timeZone
        var dayStyle = Date.FormatStyle.dateTime.day(); dayStyle.timeZone = cal.timeZone
        let lateTasks = catchUp.count { $0.kind == .task }
        strip = (0..<7).map { i in
            let d = cal.date(byAdding: .day, value: i, to: today)!
            let key = fmt.key(d)
            let n = (byDay[d]?.count { !$0.done } ?? 0) + (i == 0 ? lateTasks : 0)
            let filter: TaskFilter? = weekKeys.contains(key) ? .week : nextKeys.contains(key) ? .next : nil
            return StripDay(id: key, weekday: d.formatted(weekdayStyle), day: d.formatted(dayStyle), count: n, isToday: i == 0, filter: filter)
        }

        let todayKey = fmt.key(today)
        let byId = Dictionary(items.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        let planned = snap.plan.filter { $0.plannedFor == todayKey }.sorted { ($0.position ?? 0) < ($1.position ?? 0) }
        plan = planned.compactMap { byId["\($0.kind):\($0.id)"] }.filter { !$0.done || held.contains($0.id) }
        starred = Array(items.filter { $0.starred && !$0.done }.prefix(10))

        // "X of work": the next seven days, from estimates or a guess from points.
        let horizon = cal.date(byAdding: .day, value: 7, to: today)!
        let plannedDay = Dictionary(snap.plan.map { ("\($0.kind):\($0.id)", $0.plannedFor) }, uniquingKeysWith: { a, _ in a })
        let lastKey = fmt.key(horizon)
        workMinutes = visible.filter { !$0.done }.reduce(0) { sum, i in
            guard let day = plannedDay[i.id] ?? i.due.map(fmt.key) else { return sum }
            return max(day, todayKey) < lastKey ? sum + (i.estimate ?? (i.kind == .task ? 25 : guessMinutes(i.points))) : sum
        }

        let order = Dictionary(planned.enumerated().map { ("\($0.element.kind):\($0.element.id)", $0.offset) }, uniquingKeysWith: { a, _ in a })
        let submitted = Set(snap.assignments.filter { $0.submittedAt != nil || $0.status == "excused" }.map { "assignment:\($0.id)" })
        picks = rankNext(visible.filter { !$0.done && !submitted.contains($0.id) }, plan: order, calendar: cal, now: now)
    }
}

nonisolated func guessMinutes(_ points: Double?) -> Int {
    guard let p = points else { return 30 }
    return p <= 10 ? 20 : p <= 30 ? 30 : p <= 60 ? 45 : p <= 100 ? 60 : 90
}

nonisolated func formatMinutes(_ m: Int) -> String {
    m < 60 ? "\(m)m" : m % 60 == 0 ? "\(m / 60)h" : "\(m / 60)h \(m % 60)m"
}

/// Website's friendlyCourseName (src/lib/course-name.ts).
nonisolated func className(_ c: Course) -> String {
    let source = (c.courseCode ?? c.name).trimmingCharacters(in: .whitespaces)
    let parts = source.split(separator: /\s+[-|–—]\s+/).map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
    if parts.count <= 1 { return source }
    let pick = parts.first { p in
        p.count >= 3 && p.contains(where: \.isLowercase) && p.wholeMatch(of: /[A-Z]{2,}[A-Z0-9-]*\d[A-Z0-9-]*/) == nil
    }
    return pick ?? parts[0]
}

nonisolated func submissionLabel(_ types: [String]) -> String? {
    let names = ["online_upload": "File upload", "online_text_entry": "Text answer", "online_url": "Website link", "media_recording": "Audio or video", "online_quiz": "Quiz", "discussion_topic": "Discussion post", "student_annotation": "Annotation", "on_paper": "On paper or in class", "external_tool": "External tool", "wiki_page": "Wiki page", "none": "No submission needed", "not_graded": "No submission needed"]
    let list = types.map { names[$0] ?? $0.replacingOccurrences(of: "_", with: " ") }
    if list.count <= 1 { return list.first }
    return list.dropLast().joined(separator: ", ") + " or " + list.last!.lowercased()
}

/// Date wording in the student's own time zone.
struct Formats {
    let cal: Calendar
    init(_ cal: Calendar) { self.cal = cal }
    private func style(_ f: Date.FormatStyle) -> Date.FormatStyle {
        var s = f
        s.timeZone = cal.timeZone
        return s
    }
    func key(_ d: Date) -> String {
        let c = cal.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }
    func weekday(_ d: Date) -> String { d.formatted(style(.dateTime.weekday(.wide))) }
    func monthDay(_ d: Date) -> String { d.formatted(style(.dateTime.month(.abbreviated).day())) }
    func longDay(_ d: Date) -> String { d.formatted(style(.dateTime.weekday(.wide).month(.wide).day())) }
    func time(_ d: Date) -> String { d.formatted(style(.dateTime.hour().minute())) }

    /// "Today 11:59 PM", "Friday 8:00 AM", "Dec 14 3:00 PM".
    func due(_ d: Date?, now: Date = .now) -> String {
        guard let d else { return "No due date" }
        let n = cal.dateComponents([.day], from: cal.startOfDay(for: now), to: cal.startOfDay(for: d)).day ?? 0
        let day = n == 0 ? "Today" : n == 1 ? "Tomorrow" : n == -1 ? "Yesterday" : (n > 1 && n < 7) ? weekday(d) : monthDay(d)
        return "\(day) at \(time(d))"
    }
}
