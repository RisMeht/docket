import Foundation

/// The website's grade maths (lib/grades.ts, lib/grade-insights.ts) and the
/// class page's plain-words brief (lib/class-brief.ts), ported as-is.
nonisolated enum Grades {
    static let letters: [(Double, String)] = [(93, "A"), (90, "A-"), (87, "B+"), (83, "B"), (80, "B-"), (77, "C+"), (73, "C"), (70, "C-"), (67, "D+"), (60, "D"), (0, "F")]

    static func letter(_ pct: Double) -> String {
        for (floor, l) in letters where pct >= floor { return l }
        return "F"
    }

    /// Unweighted 4.0 scale.
    static func gpaPoints(_ pct: Double) -> Double {
        switch pct {
        case 93...: 4
        case 90...: 3.7
        case 87...: 3.3
        case 83...: 3
        case 80...: 2.7
        case 77...: 2.3
        case 73...: 2
        case 70...: 1.7
        case 67...: 1.3
        case 60...: 1
        default: 0
        }
    }

    /// The class percent: weighted categories renormalised over those with
    /// graded work, or every point counting the same. `whatIf` overrides
    /// scores by item id (nil = ungraded).
    static func classPercent(_ groups: [GradeGroup], weighted: Bool, whatIf: [String: Double?] = [:]) -> Double? {
        let sums = groups.map { g -> (weight: Double, earned: Double, possible: Double) in
            var earned = 0.0, possible = 0.0
            for it in g.items {
                guard it.excused != true, it.omit != true, let pts = it.points, pts > 0 else { continue }
                let score: Double? = whatIf.keys.contains(it.id) ? whatIf[it.id]! : it.score
                guard let score else { continue }
                earned += score
                possible += pts
            }
            return (g.weight ?? 0, earned, possible)
        }
        if weighted {
            let used = sums.filter { $0.possible > 0 && $0.weight > 0 }
            let total = used.reduce(0) { $0 + $1.weight }
            guard total > 0 else { return nil }
            return used.reduce(0) { $0 + $1.earned / $1.possible * $1.weight } / total * 100
        }
        let earned = sums.reduce(0) { $0 + $1.earned }
        let possible = sums.reduce(0) { $0 + $1.possible }
        return possible > 0 ? earned / possible * 100 : nil
    }

    /// Where a class stands: Canvas's own total first, then the grade model,
    /// then points over the graded assignments Docket has.
    struct Standing: Hashable, Sendable {
        var pct: Double
        var letter: String
        /// "canvas", "weighted" or "points".
        var source: String
    }

    static func standing(_ course: Course, assignments: [Assignment], model: GradeModel? = nil) -> Standing? {
        if let s = course.currentScore {
            let g = course.currentGrade ?? ""
            let l = g.wholeMatch(of: /[A-F][+-]?/) != nil ? g : letter(s)
            return Standing(pct: round1(s), letter: l, source: "canvas")
        }
        if let model, let p = classPercent(model.groups, weighted: model.weighted) {
            return Standing(pct: round1(p), letter: letter(p), source: "weighted")
        }
        let scored = assignments.filter { $0.excused != true && $0.score != nil && ($0.pointsPossible ?? 0) > 0 }
        guard !scored.isEmpty else { return nil }
        let p = scored.reduce(0) { $0 + ($1.score ?? 0) } / scored.reduce(0) { $0 + ($1.pointsPossible ?? 0) } * 100
        return Standing(pct: round1(p), letter: letter(p), source: "points")
    }

    static func round1(_ x: Double) -> Double { (x * 10).rounded() / 10 }

    /// "94.5%", "100%".
    static func pct(_ x: Double) -> String {
        let r = round1(x)
        return r == r.rounded() ? "\(Int(r))%" : String(format: "%.1f%%", r)
    }

    static func points(_ x: Double) -> String {
        x == x.rounded() ? "\(Int(x))" : String(format: "%.1f", x)
    }

    // MARK: Brief

    /// "today", "tomorrow", "Friday" (this week) or "Dec 9".
    static func dayWord(_ d: Date, cal: Calendar, now: Date = .now) -> String {
        let diff = cal.dateComponents([.day], from: cal.startOfDay(for: now), to: cal.startOfDay(for: d)).day ?? 0
        switch diff {
        case 0: return "today"
        case 1: return "tomorrow"
        case -1: return "yesterday"
        case 2..<7:
            var f = Date.FormatStyle().weekday(.wide); f.calendar = cal; f.timeZone = cal.timeZone
            return d.formatted(f)
        default:
            var f = Date.FormatStyle().month(.abbreviated).day(); f.calendar = cal; f.timeZone = cal.timeZone
            return d.formatted(f)
        }
    }

    private static func dueWhen(_ d: Date, cal: Calendar, now: Date) -> String {
        let day = dayWord(d, cal: cal, now: now)
        let c = cal.dateComponents([.hour, .minute], from: d)
        let on = ["today", "tomorrow", "yesterday"].contains(day) ? day : "on \(day)"
        if c.hour == 23 && (c.minute ?? 0) >= 59 { return on }
        var f = Date.FormatStyle().hour(.defaultDigits(amPM: .abbreviated)); f.calendar = cal; f.timeZone = cal.timeZone
        if c.minute != 0 { f = f.minute() }
        return "\(on) at \(d.formatted(f))"
    }

    /// The class page's "Right now" sentence.
    static func brief(missing: Int, upcoming: [Item], cal: Calendar, now: Date = .now) -> String {
        var parts: [String] = []
        let dated = upcoming.filter { $0.due != nil }
        let soon = dated.filter { $0.due! <= now.addingTimeInterval(14 * 86_400) }
        if missing > 0 { parts.append(missing == 1 ? "One thing is missing, so start there." : "\(missing) things are missing, so start there.") }
        if let first = soon.first {
            var line = "\(first.title) is due \(dueWhen(first.due!, cal: cal, now: now))"
            if soon.count > 1 { line += ", then \(soon[1].title) \(dueWhen(soon[1].due!, cal: cal, now: now))" }
            parts.append(line + ".")
            if soon.count > 2 { parts.append("\(soon.count - 2) more in the next two weeks.") }
        } else if missing == 0 {
            parts.append(upcoming.isEmpty ? "You're all caught up in this class." : "Nothing due in the next two weeks.")
        }
        return parts.joined(separator: " ")
    }
}
