import Foundation

/// Calendar events from each source, read the way calendar-data.tsx reads
/// them. Timed events without an end last an hour. All-day events are dates
/// with an exclusive end.
nonisolated enum EventParse {
    private static func list(_ data: Data?, key: String = "events") -> [[String: Any]] {
        guard let data, let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return [] }
        return obj[key] as? [[String: Any]] ?? []
    }

    /// "2026-12-05" as midnight in the student's zone, or a full ISO instant.
    static func date(_ value: Any?, tz: TimeZone, allDay: Bool) -> Date? {
        guard let s = value as? String else { return nil }
        if s.count == 10 {
            var cal = Calendar(identifier: .gregorian)
            cal.timeZone = tz
            let p = s.split(separator: "-").compactMap { Int($0) }
            guard p.count == 3 else { return nil }
            return cal.date(from: DateComponents(year: p[0], month: p[1], day: p[2]))
        }
        guard let d = ISO.date(s) else { return nil }
        if allDay {
            // An all-day instant (Canvas sends midnight UTC): keep its calendar date.
            var utc = Calendar(identifier: .gregorian)
            utc.timeZone = TimeZone(identifier: "UTC")!
            let c = utc.dateComponents([.year, .month, .day], from: d)
            var cal = Calendar(identifier: .gregorian)
            cal.timeZone = tz
            return cal.date(from: c)
        }
        return d
    }

    private static func make(_ id: String, _ e: [String: Any], start: Any?, end: Any?, tz: TimeZone, color: String?, source: String, kind: CalEvent.Kind, notes: Any?, url: Any?) -> CalEvent? {
        let allDay = e["allDay"] as? Bool ?? false
        guard let st = date(start, tz: tz, allDay: allDay) else { return nil }
        var en = date(end, tz: tz, allDay: allDay) ?? st.addingTimeInterval(allDay ? 86_400 : 3600)
        if en <= st { en = st.addingTimeInterval(allDay ? 86_400 : 3600) }
        return CalEvent(id: id, title: e["title"] as? String ?? "Event", start: st, end: en, allDay: allDay, color: color, source: source, location: e["location"] as? String, notes: notes as? String, url: url as? String, kind: kind)
    }

    static func canvas(_ data: Data?, tz: TimeZone, colors: [String: String?]) -> [CalEvent] {
        list(data).compactMap { e in
            let course = e["course"] as? [String: Any]
            let source = course?["courseCode"] as? String ?? e["contextName"] as? String ?? "Canvas"
            return make("c-\(e["id"] ?? "")", e, start: e["startAt"], end: e["endAt"], tz: tz, color: course?["color"] as? String, source: source, kind: .canvas, notes: e["description"], url: e["htmlUrl"])
        }
    }

    static func docket(_ data: Data?, tz: TimeZone) -> [CalEvent] {
        list(data).compactMap { e in
            make("d-\(e["id"] ?? "")", e, start: e["startAt"], end: e["endAt"], tz: tz, color: e["color"] as? String ?? "#3b82f6", source: "Docket", kind: .docket, notes: e["notes"], url: nil)
        }
    }

    /// Linked calendar feeds and Google calendars.
    static func feed(_ data: Data?, tz: TimeZone, key: String, start: String, label: String, prefix: String, fallback: String?) -> [CalEvent] {
        list(data, key: key).compactMap { e in
            make("\(prefix)-\(e["id"] ?? "")", e, start: e[start], end: e["end"], tz: tz, color: e["color"] as? String ?? fallback, source: e[label] as? String ?? "Calendar", kind: .event, notes: e["description"], url: e["htmlLink"])
        }
    }
}

/// One thing on Calendar: an event, or an assignment or task at its due time.
nonisolated struct CalEntry: Identifiable, Hashable, Sendable {
    let id: String
    var title: String
    var start: Date
    var end: Date
    var allDay: Bool
    var color: String?
    var source: String
    var done: Bool
    var late: Bool
    /// An assignment or task (tick to finish, tap to open its page).
    var item: Item?
    var event: CalEvent?
    var isDue: Bool { item != nil }
}

/// Everything on Calendar bucketed by day once per change, so every view
/// (day, week, month, list) shows exactly the same things.
nonisolated struct CalIndex {
    var days: [String: [CalEntry]] = [:]

    init() {}

    init(items: [Item], events: [CalEvent], calendar cal: Calendar) {
        let fmt = Formats(cal)
        var map: [String: [CalEntry]] = [:]
        // A Canvas feed repeats every assignment as an event; drop those copies.
        var dueKeys = Set<String>()
        for i in items where i.kind == .assignment { if let d = i.due { dueKeys.insert(fmt.key(d) + "|" + i.title.lowercased()) } }
        for e in events {
            if dueKeys.contains(fmt.key(e.start) + "|" + e.title.lowercased()) { continue }
            let entry = CalEntry(id: e.id, title: e.title, start: e.start, end: e.end, allDay: e.allDay, color: e.color, source: e.source, done: false, late: false, event: e)
            if e.allDay {
                var d = cal.startOfDay(for: e.start)
                var guardCount = 0
                while d < e.end && guardCount < 60 {
                    map[fmt.key(d), default: []].append(entry)
                    d = cal.date(byAdding: .day, value: 1, to: d)!
                    guardCount += 1
                }
            } else {
                map[fmt.key(e.start), default: []].append(entry)
            }
        }
        for i in items {
            guard let due = i.due else { continue }
            let late = i.missing && !i.done
            map[fmt.key(due), default: []].append(CalEntry(id: i.id, title: i.title, start: due.addingTimeInterval(-1800), end: due, allDay: false, color: i.color, source: i.course ?? "Task", done: i.done, late: late, item: i))
        }
        for k in map.keys {
            map[k]!.sort { a, b in
                let x = a.allDay ? Date.distantPast : (a.isDue ? a.end : a.start)
                let y = b.allDay ? Date.distantPast : (b.isDue ? b.end : b.start)
                return (x, a.title) < (y, b.title)
            }
        }
        days = map
    }

    func on(_ key: String) -> [CalEntry] { days[key] ?? [] }
}
