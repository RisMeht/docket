import Foundation

// Shapes returned by Docket's web API (see mobile/src/lib/types.ts). Dates stay ISO strings.

nonisolated enum ISO {
    static func date(_ s: String?) -> Date? {
        guard let s else { return nil }
        if let d = try? Date(s, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)) { return d }
        return try? Date(s, strategy: Date.ISO8601FormatStyle())
    }
    static func string(_ d: Date) -> String { d.formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true)) }
}

nonisolated struct Course: Codable, Sendable, Identifiable, Hashable {
    let id: String
    var name: String
    var courseCode: String?
    var color: String?
    var isActive: Bool?
    var archived: Bool?
    var term: String?
    var currentGrade: String?
    var currentScore: Double?
    var hasSyllabus: Bool?
    var badgeLabel: String?
}

nonisolated struct Assignment: Codable, Sendable, Identifiable {
    let id: String
    var courseId: String
    var course: Course
    var name: String
    var htmlUrl: String?
    var pointsPossible: Double?
    var submissionTypes: [String]?
    var dueAt: String?
    var submittedAt: String?
    var priority: String?
    var completedOverride: Bool?
    var completedAt: String?
    var hidden: Bool?
    var status: String
    var starred: Bool?
    var estimateMinutes: Int?
    var excused: Bool?
    var personalNotes: String?
    var reminderAt: String?
    var plannedFor: String?
    var score: Double?
    var grade: String?
    var lockAt: String?
    var unlockAt: String?
    var submissionStatus: String?
    var late: Bool?

    var due: Date? { ISO.date(dueAt) }
    var isDone: Bool { status == "completed" || status == "excused" }
    var isMissingLike: Bool { status == "missing" || status == "overdue" }
}

nonisolated struct Subtask: Codable, Sendable, Identifiable, Hashable {
    var id: String
    var title: String
    var done: Bool
    var minutes: Int?
}

nonisolated struct DocketTask: Codable, Sendable, Identifiable {
    let id: String
    var title: String
    var description: String?
    var dueAt: String?
    var completed: Bool
    var completedAt: String?
    var priority: String?
    var courseId: String?
    var starred: Bool?
    var subtasks: [Subtask]?
    var estimateMinutes: Int?
    var status: String?
    var createdAt: String?
    var focusMinutes: Int?
    var reminderAt: String?
    var `repeat`: String?
    var links: [TaskLink]?
    var listId: String?

    var due: Date? { ISO.date(dueAt) }
}

nonisolated struct TaskLink: Codable, Sendable, Identifiable, Hashable {
    var id: String
    var url: String
    var title: String?
}

nonisolated struct DocketList: Codable, Sendable, Identifiable, Hashable {
    let id: String
    var name: String
}

nonisolated struct Look: Codable, Sendable {
    var theme: String?
    var auto: Bool?
    var scene: String?
    var accent: String?
}

nonisolated struct Me: Codable, Sendable {
    let id: String
    var name: String
    var email: String
    var timezone: String?
    var look: Look?
}

nonisolated struct CanvasConnection: Codable, Sendable {
    var lastSyncStatus: String?
    var lastSyncError: String?
}

nonisolated struct PlanEntry: Codable, Sendable {
    var kind: String
    var id: String
    var plannedFor: String
    var position: Int?
}

nonisolated struct InboxThread: Codable, Sendable, Identifiable {
    let id: String
    var subject: String?
    var preview: String?
    var workflowState: String?
    var lastMessageAt: String?
}

nonisolated struct Topic: Codable, Sendable, Identifiable {
    let id: String
    var title: String
    var authorName: String?
    var isAnnouncement: Bool?
    var postedAt: String?
    var courseId: String?
    var message: String?
    var htmlUrl: String?
}

// MARK: A class page's extras (/api/courses/:id/...)

nonisolated struct GradeItem: Codable, Sendable, Identifiable, Hashable {
    let id: String
    var name: String
    var points: Double?
    var score: Double?
    var excused: Bool?
    var omit: Bool?
}

nonisolated struct GradeGroup: Codable, Sendable, Identifiable, Hashable {
    let id: String
    var name: String
    var weight: Double?
    var items: [GradeItem]
}

/// GET /api/courses/:id/grade-model.
nonisolated struct GradeModel: Codable, Sendable, Hashable {
    var weighted: Bool
    var groups: [GradeGroup]
}

nonisolated struct CoursePerson: Codable, Sendable, Identifiable, Hashable {
    let id: String
    var name: String
    var role: String?
}

nonisolated struct CourseFile: Codable, Sendable, Identifiable, Hashable {
    let id: String
    var displayName: String
    var url: String
    var contentType: String?
    var size: Int?
    var canvasUpdatedAt: String?
}

nonisolated struct CoursePage: Codable, Sendable, Identifiable, Hashable {
    let id: String
    var title: String
    var htmlUrl: String?
    var canvasUpdatedAt: String?
}

nonisolated struct ModuleItem: Codable, Sendable, Hashable {
    var title: String?
    var type: String?
    var htmlUrl: String?
}

nonisolated struct CourseModule: Codable, Sendable, Identifiable, Hashable {
    let id: String
    var name: String
    var state: String?
    var items: [ModuleItem]?
}

/// Everything a class page shows beyond the board, fetched when it opens.
nonisolated struct ClassExtras: Sendable {
    var model: GradeModel?
    var people: [CoursePerson] = []
    var files: [CourseFile] = []
    var pages: [CoursePage] = []
    var modules: [CourseModule] = []
    var syllabus: String?
}

nonisolated struct SubmissionComment: Codable, Sendable {
    let id: Int
    var author: String?
    var mine: Bool?
    var body: String?
    var createdAt: String
}

nonisolated struct Submission: Codable, Sendable { var comments: [SubmissionComment]? }

nonisolated struct MeResponse: Codable, Sendable { var user: Me?; var canvasConnection: CanvasConnection? }
nonisolated struct AssignmentsResponse: Codable, Sendable { var assignments: [Assignment] }
nonisolated struct TasksResponse: Codable, Sendable { var tasks: [DocketTask] }
nonisolated struct CoursesResponse: Codable, Sendable { var courses: [Course] }
nonisolated struct ListsResponse: Codable, Sendable { var lists: [DocketList] }
nonisolated struct PlanResponse: Codable, Sendable { var items: [PlanEntry] }
nonisolated struct TaskResponse: Codable, Sendable { var task: DocketTask }
nonisolated struct TaskPatchResponse: Codable, Sendable { var next: DocketTask? }
nonisolated struct ThreadsResponse: Codable, Sendable { var threads: [InboxThread] }
nonisolated struct TopicsResponse: Codable, Sendable { var topics: [Topic] }
nonisolated struct SubmissionsResponse: Codable, Sendable { var byAssignment: [String: Submission]? }
nonisolated struct ReadStateResponse: Codable, Sendable { var itemIds: [String] }
nonisolated struct RewardsPrefs: Codable, Sendable { var xmas: Bool?; var xmasScene: Bool? }
nonisolated struct RewardsStateSlim: Codable, Sendable { var prefs: RewardsPrefs? }
nonisolated struct RewardsResponse: Codable, Sendable { var state: RewardsStateSlim? }

/// Everything cached between launches, so the first frame draws instantly.
nonisolated struct Snapshot: Codable, Sendable {
    var me: Me?
    var canvas: CanvasConnection?
    var assignments: [Assignment] = []
    var tasks: [DocketTask] = []
    var courses: [Course] = []
    var lists: [DocketList] = []
    var plan: [PlanEntry] = []
    var xmas: RewardsPrefs?
    /// The raw /api/rewards state, fed to the website's engine as-is.
    var rewardsState: String?
    /// Classes, Canvas, Docket, Google and linked-feed events for Calendar.
    var events: [CalEvent]?
    var loadedAt: Date = .distantPast
}

nonisolated struct InboxItem: Identifiable, Sendable {
    let id: String
    var title: String
    var subtitle: String
    var symbol: String
    var at: Date?
    var unread: Bool
}

/// Streak, level and XP, from the website's rewards engine (WebLogic).
nonisolated struct RewardsProgress: Codable, Sendable, Equatable {
    var streak: Int
    var streakAtRisk: Bool
    var level: Int
    var levelTitle: String
    var earned: Int
    var levelFrom: Int
    var levelTo: Int
    var todayDone: Int
}

nonisolated struct Note: Codable, Sendable, Identifiable {
    let id: String
    var title: String
    var body: String
    var courseId: String?
    var pinned: Bool?
    var updatedAt: String?
}
nonisolated struct NotesResponse: Codable, Sendable { var notes: [Note] }

nonisolated struct CourseRef: Codable, Sendable, Hashable { var name: String?; var courseCode: String?; var color: String? }
/// People, class files, class pages and calendar events (/api/search?q=).
nonisolated struct SearchHits: Codable, Sendable {
    struct Person: Codable, Sendable { var id: String; var name: String; var role: String?; var courseId: String; var course: CourseRef?; var score: Double }
    struct FileHit: Codable, Sendable { var id: String; var displayName: String; var course: CourseRef?; var score: Double }
    struct PageHit: Codable, Sendable { var id: String; var title: String; var courseId: String; var course: CourseRef?; var score: Double }
    struct EventHit: Codable, Sendable { var id: String; var title: String; var startAt: String?; var course: CourseRef?; var score: Double }
    var people: [Person]
    var files: [FileHit]?
    var pages: [PageHit]?
    var events: [EventHit]?
}

/// One event on Calendar, from any source (calendar-data.tsx).
nonisolated struct CalEvent: Codable, Sendable, Identifiable, Hashable {
    enum Kind: String, Codable, Sendable { case event, canvas, docket }
    let id: String
    var title: String
    var start: Date
    var end: Date
    var allDay: Bool
    var color: String?
    var source: String
    var location: String?
    var notes: String?
    var url: String?
    var kind: Kind
}
