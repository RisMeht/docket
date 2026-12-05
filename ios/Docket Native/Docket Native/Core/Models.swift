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

    var due: Date? { ISO.date(dueAt) }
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
