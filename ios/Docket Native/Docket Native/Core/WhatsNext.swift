import Foundation

/// The website's What's next ranking (src/lib/whats-next.ts).
struct Pick: Identifiable {
    enum Why: Int { case urgent, planned, today, late, tomorrow, flagged, big, ahead }
    var id: String { item.id }
    let item: Item
    let why: Why
    let reason: String
    let when: String
    /// The web's tone: late or under 3 hours is red, under a day amber.
    enum Tone { case danger, warning, calm }
    var tone: Tone {
        guard let due = item.due else { return .calm }
        let left = due.timeIntervalSinceNow
        return why == .late || left < 3 * 3600 ? .danger : left < 86_400 ? .warning : .calm
    }
}

private func about(_ m: Int) -> String {
    m < 60 ? "about \(m) min" : "about \(m / 60) h\(m % 60 == 0 ? "" : " \(m % 60) min")"
}

private func until(_ seconds: TimeInterval, days: Int) -> String {
    let min = max(1, Int((seconds / 60).rounded()))
    if min < 60 { return "in \(min) min" }
    let h = min / 60
    if h < 24 { return min % 60 == 0 ? "in \(h) h" : "in \(h) h \(min % 60) min" }
    if h < 48 { return h == 24 ? "in 1 day" : "in 1 day \(h - 24) h" }
    return "in \(days) day\(days == 1 ? "" : "s")"
}

func rankNext(_ items: [Item], plan: [String: Int], calendar cal: Calendar, now: Date) -> [Pick] {
    let today = cal.startOfDay(for: now)
    let evening = cal.component(.hour, from: now) >= 15
    func days(to d: Date) -> Int { cal.dateComponents([.day], from: today, to: cal.startOfDay(for: d)).day ?? 0 }

    func classify(_ c: Item) -> Pick.Why? {
        if c.missing {
            guard let due = c.due, now.timeIntervalSince(due) <= 7 * 86_400 else { return nil }
            return .late
        }
        if let due = c.due, due <= now { return nil }
        if let due = c.due, due.timeIntervalSince(now) < 3 * 3600 { return .urgent }
        if plan[c.id] != nil { return .planned }
        guard let due = c.due, due.timeIntervalSince(now) <= 14 * 86_400 else { return nil }
        let n = days(to: due)
        if n == 0 { return .today }
        if n == 1 { return .tomorrow }
        if (c.priority == "high" || c.starred) && n <= 7 { return .flagged }
        if (c.estimate ?? 0) >= 90 && n <= 5 { return .big }
        return .ahead
    }

    func reason(_ why: Pick.Why, _ c: Item) -> String {
        let est = c.estimate.map { " It takes \(about($0))." } ?? ""
        switch why {
        case .urgent:
            if let e = c.estimate, Double(e) * 60 > c.due!.timeIntervalSince(now) { return "It's due soon and takes longer than the time left. Start now." }
            return "It's due soon, so this one comes first."
        case .planned:
            let name = evening ? "tonight's" : "today's"
            if plan[c.id] == 0 { return "First on \(name) plan\(plan.count > 1 ? ", with \(plan.count - 1) more after it" : "").\(est)" }
            return "Next on \(name) plan.\(est)"
        case .today: return "Finishing it early leaves the rest of today free.\(est)"
        case .late: return "Turning it in now is the quickest win you have."
        case .tomorrow: return evening ? "Finish it tonight and the morning stays easy." : "Doing it today keeps tomorrow light.\(est)"
        case .flagged: return "You \(c.priority == "high" ? "marked this high priority" : "starred this"), so it goes first."
        case .big: return "A big one (\(about(c.estimate!))). Starting today splits it across a few days."
        case .ahead: return "Nothing is due today. Getting ahead on this means a calmer \(Formats(cal).weekday(c.due!))."
        }
    }

    func when(_ c: Item) -> String {
        guard let due = c.due else { return "" }
        if due <= now {
            let d = -days(to: due)
            return d <= 0 ? "late" : d == 1 ? "1 day late" : "\(d) days late"
        }
        return until(due.timeIntervalSince(now), days: days(to: due))
    }

    let ranked = items.compactMap { c -> (Pick, Double)? in
        guard let why = classify(c) else { return nil }
        let key: Double = why == .planned ? Double(plan[c.id] ?? 0) : why == .late ? -(c.due?.timeIntervalSince1970 ?? 0) : (c.due?.timeIntervalSince1970 ?? .infinity)
        return (Pick(item: c, why: why, reason: reason(why, c), when: when(c)), key)
    }
    .sorted { ($0.0.why.rawValue, $0.1, $0.0.item.title) < ($1.0.why.rawValue, $1.1, $1.0.item.title) }
    // One late thing at most; the rest is Catch up's job.
    var late = 0
    return ranked.map(\.0).filter { p in
        if p.why != .late { return true }
        late += 1
        return late == 1
    }
}
