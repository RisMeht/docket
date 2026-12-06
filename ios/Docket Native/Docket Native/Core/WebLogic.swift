import Foundation
import JavaScriptCore

/// The website's own logic, run as-is: the rewards engine (streak, level, XP),
/// the New task parser and the search ranking. Resources/docket.js is an
/// esbuild bundle of src/lib/rewards/engine.ts, src/lib/parse-task.ts and
/// src/lib/search-score.ts (see docs/WEB_PORT.md), so the app never drifts.
enum WebLogic {
    private static let context: JSContext? = {
        guard let url = Bundle.main.url(forResource: "docket", withExtension: "js"),
              let source = try? String(contentsOf: url, encoding: .utf8),
              let ctx = JSContext() else { return nil }
        ctx.evaluateScript(source)
        return ctx
    }()

    private static func call(_ name: String, _ args: [Any]) -> JSValue? {
        context?.objectForKeyedSubscript(name)?.call(withArguments: args)
    }

    struct Parsed: Decodable {
        var title: String
        var due: String?
        var hasTime: Bool
        var priority: String?
        var label: String?
        var dueDate: Date? { ISO.date(due) }
    }

    static func parseTask(_ text: String, timeZone: TimeZone) -> Parsed {
        guard let json = call("docketParseTask", [text, timeZone.identifier])?.toString(),
              let parsed = try? JSONDecoder().decode(Parsed.self, from: Data(json.utf8)) else {
            return Parsed(title: text, hasTime: false)
        }
        return parsed
    }

    /// "Today", "Friday · 5 PM", "Mon, Dec 14".
    static func describeDue(_ date: Date, timeZone: TimeZone) -> String {
        call("docketDescribeDue", [ISO.string(date), timeZone.identifier])?.toString() ?? date.formatted()
    }

    static func score(_ text: String?, _ query: String) -> Double {
        guard let text, !text.isEmpty else { return 0 }
        return call("docketScore", [text, query])?.toDouble() ?? 0
    }

    static func progress(_ input: Data) -> RewardsProgress? {
        guard let json = String(data: input, encoding: .utf8),
              let out = call("docketProgress", [json])?.toString(), out != "null" else { return nil }
        return try? JSONDecoder().decode(RewardsProgress.self, from: Data(out.utf8))
    }
}
