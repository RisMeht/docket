import SwiftUI

/// The web's five phone tabs (app-shell/mobile-nav.tsx), plus the New task slot.
enum AppTab: Hashable { case today, calendar, inbox, classes, more, newTask }

/// The Today list's tabs, as on the web: Week, Next, All, Missing, Done.
nonisolated enum TaskFilter: String, CaseIterable, Identifiable {
    case week, next, all, missing, done
    var id: String { rawValue }
    var short: String {
        switch self {
        case .week: "Week"
        case .next: "Next"
        case .all: "All"
        case .missing: "Missing"
        case .done: "Done"
        }
    }
}

enum AppSheet: Identifiable, Equatable {
    case newTask(String = "")
    case ask(String)
    case catchUp
    case focus(Item)
    var id: String {
        switch self {
        case .newTask: "new"
        case .ask(let q): "ask:\(q)"
        case .catchUp: "catchup"
        case .focus(let i): "focus:\(i.id)"
        }
    }
}

/// Where the app is: the tab, Today's list tab, and the sheet on top.
@Observable final class Router {
    var tab: AppTab = .today
    var sheet: AppSheet?
    var filter: TaskFilter {
        didSet { UserDefaults.standard.set(filter.rawValue, forKey: "todayFilter") }
    }
    /// A More page to open (Grades, Notes, Rewards, Settings).
    var morePath = NavigationPath()
    /// Bumped to scroll Today to a day ("1 due today", the week strip).
    var jumpDay: String?

    init() {
        filter = TaskFilter(rawValue: UserDefaults.standard.string(forKey: "todayFilter") ?? "") ?? .week
    }

    func open(_ page: MorePage) {
        tab = .more
        morePath = NavigationPath([page])
    }
}

enum MorePage: String, Hashable { case grades, rewards, notes, settings }
