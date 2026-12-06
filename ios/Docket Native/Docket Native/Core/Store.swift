import SwiftUI

@Observable final class Store {
    private(set) var snap = Snapshot()
    /// nil while the first check is running.
    private(set) var signedIn: Bool?
    private(set) var inbox: [InboxItem] = []
    var error: String?
    let demo: Bool

    private var loading: Task<Void, Never>?
    private nonisolated static let cacheURL = URL.cachesDirectory.appending(path: "snapshot.json")

    init() {
        #if DEBUG
        // Sample data only for screenshots when no one is signed in: a signed-in
        // account always shows its own data.
        demo = ProcessInfo.processInfo.arguments.contains("-demo") && Keychain.token == nil
        #else
        demo = false
        #endif
        #if DEBUG
        if demo { snap = Demo.snapshot; inbox = Demo.inbox; notes = Demo.notes; signedIn = true; rebuild(); return }
        #endif
        if Keychain.token == nil { signedIn = false; return }
        if let data = try? Data(contentsOf: Self.cacheURL), let cached = try? JSONDecoder().decode(Snapshot.self, from: data) {
            snap = cached
            signedIn = cached.me != nil ? true : nil
        }
        rebuild()
    }

    // MARK: Derived (rebuilt once per change, never inside a view body)

    private(set) var board = Board()
    var unread: Int { inbox.count(where: \.unread) }
    var me: Me? { snap.me }
    var courses: [Course] { snap.courses.filter { ($0.isActive ?? true) && !($0.archived ?? false) }.sorted { className($0) < className($1) } }
    /// The student's calendar, made once per change (not on every read: rows
    /// and cards read it a lot).
    private(set) var calendar = Store.makeCalendar(nil)

    private static func makeCalendar(_ zone: String?) -> Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = zone.flatMap(TimeZone.init(identifier:)) ?? .current
        c.firstWeekday = 2
        c.minimumDaysInFirstWeek = 4
        return c
    }

    func rebuild() {
        let cal = Self.makeCalendar(snap.me?.timezone)
        if cal != calendar { calendar = cal }
        board = Board(snap: snap, calendar: calendar, held: held)
        progress = computeProgress()
    }

    /// Streak, level and XP, by the website's own engine.
    private(set) var progress: RewardsProgress?
    private(set) var notes: [Note] = []

    private func computeProgress() -> RewardsProgress? {
        #if DEBUG
        if demo { return RewardsProgress(streak: 43, streakAtRisk: false, level: 15, levelTitle: "Overachiever", earned: 4815, levelFrom: 4500, levelTo: 4978, todayDone: 2) }
        #endif
        guard let raw = snap.rewardsState, let state = try? JSONSerialization.jsonObject(with: Data(raw.utf8)),
              let a = try? JSONSerialization.jsonObject(with: JSONEncoder().encode(snap.assignments)),
              let t = try? JSONSerialization.jsonObject(with: JSONEncoder().encode(snap.tasks)),
              let input = try? JSONSerialization.data(withJSONObject: ["state": state, "assignments": a, "tasks": t, "timezone": calendar.timeZone.identifier, "now": ISO.string(.now)]) else { return nil }
        return WebLogic.progress(input)
    }

    /// The account's own accent (Settings, Theme), as on the web.
    var accentHex: String? { snap.me?.look?.accent }

    /// Checked-off rows stay where they are until the student moves on.
    private(set) var held: Set<String> = []
    func releaseHeld() {
        guard !held.isEmpty else { return }
        held = []
        rebuild()
    }

    private func change(_ edit: (inout Snapshot) -> Void) {
        edit(&snap)
        rebuild()
        persist()
    }

    private func persist() {
        guard !demo else { return }
        let copy = snap
        Task.detached(priority: .utility) {
            if let data = try? JSONEncoder().encode(copy) { try? data.write(to: Self.cacheURL, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
        }
    }

    // MARK: Loading. Never polls: launch, pull to refresh, and return after 5 minutes.

    func refreshIfStale() async {
        if Date.now.timeIntervalSince(snap.loadedAt) > 300 { await load() }
    }

    func load() async {
        if demo || Keychain.token == nil { return }
        if let loading { return await loading.value }
        let task = Task { await fetchAll() }
        loading = task
        await task.value
        loading = nil
    }

    private func fetchAll() async {
        do {
            let me: MeResponse = try await API.get("/api/auth/me")
            guard let user = me.user else { return reset() }
            async let a: AssignmentsResponse = API.get("/api/assignments")
            async let t: TasksResponse = API.get("/api/tasks")
            async let c: CoursesResponse = API.get("/api/courses")
            var next = snap
            next.me = user
            next.canvas = me.canvasConnection
            next.assignments = try await a.assignments
            next.tasks = try await t.tasks
            next.courses = try await c.courses
            next.lists = (try? await API.get("/api/lists", as: ListsResponse.self))?.lists ?? next.lists
            next.plan = (try? await API.get("/api/plan", as: PlanResponse.self))?.items ?? next.plan
            if let raw = try? await API.data("/api/rewards") {
                next.xmas = (try? JSONDecoder().decode(RewardsResponse.self, from: raw))?.state?.prefs
                if let obj = try? JSONSerialization.jsonObject(with: raw) as? [String: Any], let state = obj["state"], !(state is NSNull),
                   let data = try? JSONSerialization.data(withJSONObject: state) { next.rewardsState = String(data: data, encoding: .utf8) }
            }
            next.loadedAt = .now
            held = []
            change { $0 = next }
            signedIn = true
            error = nil
            await loadInbox()
        } catch let e as APIError where e.status == 401 {
            reset()
        } catch {
            self.error = error.localizedDescription
            if signedIn == nil { signedIn = false }
        }
    }

    private func loadInbox() async {
        async let threads = try? API.get("/api/inbox", as: ThreadsResponse.self)
        async let topics = try? API.get("/api/discussions", as: TopicsResponse.self)
        async let subs = try? API.get("/api/submissions", as: SubmissionsResponse.self)
        async let read = try? API.get("/api/feed/read-state", as: ReadStateResponse.self)
        let seen = Set(await read?.itemIds ?? [])
        // Same rules as the website's inbox feed: posts and comments are new for a week.
        let cutoff = Date.now.addingTimeInterval(-7 * 86_400)
        var out: [InboxItem] = []
        for t in await topics?.topics ?? [] {
            let at = ISO.date(t.postedAt)
            out.append(InboxItem(id: t.id, title: t.title, subtitle: t.authorName ?? (t.isAnnouncement == true ? "Announcement" : "Discussion"), symbol: t.isAnnouncement == true ? "megaphone" : "bubble.left.and.bubble.right", at: at, unread: (at ?? .distantPast) > cutoff && !seen.contains(t.id)))
        }
        for t in await threads?.threads ?? [] {
            out.append(InboxItem(id: t.id, title: t.subject ?? "Message", subtitle: t.preview ?? "", symbol: "envelope", at: ISO.date(t.lastMessageAt), unread: t.workflowState == "unread"))
        }
        let names = Dictionary(snap.assignments.map { ($0.id, $0.name) }, uniquingKeysWith: { a, _ in a })
        for (assignmentId, sub) in await subs?.byAssignment ?? [:] {
            guard let name = names[assignmentId], let latest = (sub.comments ?? []).filter({ $0.mine != true }).max(by: { $0.createdAt < $1.createdAt }) else { continue }
            let at = ISO.date(latest.createdAt)
            let id = "comment-\(assignmentId)"
            out.append(InboxItem(id: id, title: name, subtitle: "\(latest.author ?? "Teacher") commented", symbol: "text.bubble", at: at, unread: (at ?? .distantPast) > cutoff && !seen.contains("\(id):\(latest.id)")))
        }
        inbox = out.sorted { ($0.at ?? .distantPast) > ($1.at ?? .distantPast) }
    }

    // MARK: Sign in and out

    func signIn(email: String, password: String) async throws {
        try await API.data("/api/auth/login", method: "POST", json: ["email": email.trimmingCharacters(in: .whitespaces), "password": password])
        await finishSignIn()
    }

    func signUp(name: String, email: String, password: String) async throws {
        try await API.data("/api/auth/signup", method: "POST", json: ["name": name.trimmingCharacters(in: .whitespaces), "email": email.trimmingCharacters(in: .whitespaces), "password": password, "timezone": TimeZone.current.identifier])
        await finishSignIn()
    }

    func finishSignIn() async {
        signedIn = nil
        await load()
    }

    func signOut() async {
        _ = try? await API.data("/api/auth/logout", method: "POST")
        reset()
    }

    private func reset() {
        Keychain.token = nil
        try? FileManager.default.removeItem(at: Self.cacheURL)
        snap = Snapshot()
        inbox = []
        held = []
        rebuild()
        signedIn = false
    }

    // MARK: Changes (optimistic, rolled back on failure)

    func isDone(_ item: Item) -> Bool {
        switch item.kind {
        case .assignment: snap.assignments.first { $0.id == item.rawId }?.isDone ?? false
        case .task: snap.tasks.first { $0.id == item.rawId }?.completed ?? false
        }
    }

    func setDone(_ item: Item, _ done: Bool) async {
        held.insert(item.id)
        switch item.kind {
        case .assignment:
            guard let before = snap.assignments.first(where: { $0.id == item.rawId }) else { return }
            var next = before
            next.completedOverride = done ? true : nil
            next.status = done ? "completed" : statusWithoutDone(before)
            next.completedAt = done ? ISO.string(.now) : nil
            replace(next)
            await attempt(rollback: { self.replace(before) }) {
                try await API.data("/api/assignments/\(before.id)", method: "PATCH", json: ["completedOverride": done ? true : NSNull()])
            }
        case .task:
            guard let before = snap.tasks.first(where: { $0.id == item.rawId }) else { return }
            var next = before
            next.completed = done
            next.completedAt = done ? ISO.string(.now) : nil
            replace(next)
            await attempt(rollback: { self.replace(before) }) {
                let data = try await API.data("/api/tasks/\(before.id)", method: "PATCH", json: ["completed": done])
                // A repeating task, finished: the next one appears.
                if let new = (try? JSONDecoder().decode(TaskPatchResponse.self, from: data))?.next { self.change { $0.tasks.append(new) } }
                return ()
            }
        }
    }

    func toggleStar(_ item: Item) async {
        let value = !item.starred
        switch item.kind {
        case .assignment:
            guard let before = snap.assignments.first(where: { $0.id == item.rawId }) else { return }
            var next = before; next.starred = value; replace(next)
            await attempt(rollback: { self.replace(before) }) { try await API.data("/api/assignments/\(before.id)", method: "PATCH", json: ["starred": value]) }
        case .task:
            guard let before = snap.tasks.first(where: { $0.id == item.rawId }) else { return }
            var next = before; next.starred = value; replace(next)
            await attempt(rollback: { self.replace(before) }) { try await API.data("/api/tasks/\(before.id)", method: "PATCH", json: ["starred": value]) }
        }
    }

    /// "Won't do": hide an assignment from Today.
    func hide(_ item: Item) async {
        guard item.kind == .assignment, let before = snap.assignments.first(where: { $0.id == item.rawId }) else { return }
        var next = before; next.hidden = true; replace(next)
        await attempt(rollback: { self.replace(before) }) { try await API.data("/api/assignments/\(before.id)", method: "PATCH", json: ["hidden": true]) }
    }

    func loadNotes() async {
        if demo || Keychain.token == nil { return }
        if let r = try? await API.get("/api/notes", as: NotesResponse.self) { notes = r.notes }
    }

    /// People, class files, pages and events, as the web's search sheet.
    func search(_ q: String) async -> SearchHits? {
        guard !demo, q.count >= 2, let enc = q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) else { return nil }
        return try? await API.get("/api/search?q=\(enc)", as: SearchHits.self)
    }

    func addTask(_ body: [String: Any]) async throws {
        if demo { return }
        let data = try await API.data("/api/tasks", method: "POST", json: body)
        let task = try JSONDecoder().decode(TaskResponse.self, from: data).task
        change { $0.tasks.append(task) }
    }

    func addList(_ name: String) async throws -> DocketList {
        struct R: Decodable { var list: DocketList }
        let data = try await API.data("/api/lists", method: "POST", json: ["name": name])
        let list = try JSONDecoder().decode(R.self, from: data).list
        change { $0.lists.append(list) }
        return list
    }

    func syncCanvas() async {
        await attempt(rollback: {}) { try await API.data("/api/canvas/sync?force=1", method: "POST") }
        await load()
    }

    private func replace(_ a: Assignment) { change { s in if let i = s.assignments.firstIndex(where: { $0.id == a.id }) { s.assignments[i] = a } } }
    private func replace(_ t: DocketTask) { change { s in if let i = s.tasks.firstIndex(where: { $0.id == t.id }) { s.tasks[i] = t } } }

    private func attempt<T>(rollback: () -> Void, _ work: () async throws -> T) async {
        if demo { return }
        do { _ = try await work() }
        catch {
            rollback()
            self.error = error.localizedDescription
        }
    }

    private func statusWithoutDone(_ a: Assignment) -> String {
        guard let due = a.due else { return "no_due_date" }
        if due < .now { return a.submittedAt != nil ? "completed" : "overdue" }
        return calendar.isDateInToday(due) ? "due_today" : "upcoming"
    }
}
