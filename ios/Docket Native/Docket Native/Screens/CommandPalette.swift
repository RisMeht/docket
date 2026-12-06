import SwiftUI

/// The web's search sheet (app-shell/command-palette.tsx), shown while the top
/// bar's search field is active. Empty: Jump to, Ask Docket, Up next, Recent,
/// Actions. Typing: pages and settings, actions, best matches (assignments,
/// classes, inbox, tasks, notes, and people, files, pages and events from
/// /api/search), Ask Docket, and Create task.
struct CommandPalette: View {
    @Binding var query: String
    /// Bumped by the top bar when Return is pressed in the search field.
    var submits = 0
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme
    @Environment(\.dismissSearch) private var dismissSearch
    @Environment(\.openURL) private var openURL
    @AppStorage("recentSearches") private var recentRaw = ""
    @State private var server: SearchHits?

    private var q: String { query.trimmingCharacters(in: .whitespaces) }
    private var recent: [String] { recentRaw.split(separator: "\n").map(String.init) }

    var body: some View {
        List {
            if q.isEmpty { empty } else { results }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(.hidden)
        .background { Wallpaper() }
        .scrollDismissesKeyboard(.immediately)
        .onChange(of: submits) { runTop() }
        .task(id: q) {
            guard q.count >= 2 else { server = nil; return }
            try? await Task.sleep(for: .milliseconds(220))
            server = await store.search(q)
        }
        .task { if store.notes.isEmpty { await store.loadNotes() } }
    }

    // MARK: Empty

    private struct Jump: Identifiable { let id: String; let label: String; let symbol: String; let tint: String }
    private let jumps = [
        Jump(id: "today", label: "Today", symbol: "sun.max.fill", tint: "#ff9f0a"),
        Jump(id: "calendar", label: "Calendar", symbol: "calendar", tint: "#ff453a"),
        Jump(id: "inbox", label: "Inbox", symbol: "envelope.fill", tint: "#0a84ff"),
        Jump(id: "grades", label: "Grades", symbol: "graduationcap.fill", tint: "#30d158"),
        Jump(id: "missing", label: "Missing", symbol: "checklist", tint: "#ff375f"),
        Jump(id: "notes", label: "Notes", symbol: "note.text", tint: "#ffcc00"),
    ]

    /// Up next: the three soonest upcoming assignments.
    private var nextUp: [Item] {
        Array(store.board.week.flatMap(\.items).filter { $0.kind == .assignment && $0.due != nil }.sorted { $0.due! < $1.due! }.prefix(3))
    }

    /// What to offer to ask, from what's on their plate.
    private var smart: [String] {
        var out: [String] = []
        let missing = store.board.catchUp.count { $0.kind == .assignment }
        if missing > 0 { out.append(missing == 1 ? "How do I catch up on my missing work?" : "Which of my \(missing) missing assignments first?") }
        if let n = nextUp.first { out.append("Help me start \(n.title)") }
        out.append("What should I work on tonight?")
        for f in ["What's due this week?", "Make me a study plan"] where out.count < 3 && !out.contains(f) { out.append(f) }
        return Array(out.prefix(3))
    }

    @ViewBuilder private var empty: some View {
        Section("Jump to") {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3), spacing: 14) {
                ForEach(jumps) { j in
                    Button { jump(j.id) } label: {
                        VStack(spacing: 6) {
                            Image(systemName: j.symbol)
                                .font(.system(size: 22, weight: .semibold))
                                .foregroundStyle(.white)
                                .frame(width: 52, height: 52)
                                .background(LinearGradient(colors: [Color(hex: j.tint).opacity(0.85), Color(hex: j.tint)], startPoint: .top, endPoint: .bottom), in: .rect(cornerRadius: 14, style: .continuous))
                            Text(j.label).font(.caption.weight(.medium)).foregroundStyle(theme.ink)
                        }
                        .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.vertical, 6)
        }
        Section("Ask Docket") {
            ForEach(smart, id: \.self) { text in
                row(title: text) { AskOrb(size: 26) } action: { ask(text) }
            }
        }
        if !nextUp.isEmpty {
            Section("Up next") {
                ForEach(nextUp) { item in
                    row(title: item.title, meta: "\(item.course ?? "") · \(relative(item.due))") { tile("book", color: item.color) } action: { openItem(item) }
                }
            }
        }
        if !recent.isEmpty {
            Section("Recent") {
                ForEach(recent, id: \.self) { r in row(title: r) { tile("clock") } action: { query = r } }
            }
        }
        Section("Actions") {
            row(title: "New task") { tile("plus") } action: { close(); router.sheet = .newTask() }
            row(title: "Sync with Canvas") { tile("arrow.clockwise") } action: { close(); Task { await store.syncCanvas() } }
        }
    }

    // MARK: Results

    private enum Hit: Identifiable {
        case item(Item), course(Course), inbox(InboxItem), note(Note), person(SearchHits.Person), file(SearchHits.FileHit), page(SearchHits.PageHit), event(SearchHits.EventHit)
        var id: String {
            switch self {
            case .item(let i): i.id
            case .course(let c): "c:\(c.id)"
            case .inbox(let i): "i:\(i.id)"
            case .note(let n): "n:\(n.id)"
            case .person(let p): "p:\(p.id)"
            case .file(let f): "f:\(f.id)"
            case .page(let p): "pg:\(p.id)"
            case .event(let e): "e:\(e.id)"
            }
        }
    }

    /// Same scoring as the web (lib/search-score.ts, run as-is).
    private var matches: [Hit] {
        guard !q.isEmpty else { return [] }
        var out: [(Hit, Double)] = []
        let items = store.board.all.flatMap(\.items) + store.board.catchUp + store.board.done
        var seen = Set<String>()
        for i in items where seen.insert(i.id).inserted {
            let s = max(WebLogic.score(i.title, q), WebLogic.score(i.course, q) * 0.5)
            if s > 0 { out.append((.item(i), s + (i.done ? 0 : i.kind == .assignment ? 8 : 6))) }
        }
        for c in store.courses {
            let s = max(WebLogic.score(c.name, q), WebLogic.score(c.courseCode, q))
            if s > 0 { out.append((.course(c), s + 10)) }
        }
        for i in store.inbox {
            let s = max(WebLogic.score(i.title, q), WebLogic.score(i.subtitle, q) * 0.7)
            if s > 0 { out.append((.inbox(i), s)) }
        }
        for n in store.notes {
            let s = max(WebLogic.score(n.title, q), WebLogic.score(n.body, q) * 0.5)
            if s > 0 { out.append((.note(n), s)) }
        }
        if let server {
            out += server.people.map { (.person($0), $0.score * 0.8) }
            out += (server.files ?? []).map { (.file($0), $0.score * 0.9) }
            out += (server.pages ?? []).map { (.page($0), $0.score * 0.9) }
            out += (server.events ?? []).map { (.event($0), $0.score * 0.85) }
        }
        return Array(out.sorted { $0.1 > $1.1 }.prefix(24).map(\.0))
    }

    private struct Page: Identifiable { let id: String; let label: String; let symbol: String; let keywords: String; var action = false }
    private let pages = [
        Page(id: "today", label: "Today", symbol: "sun.max", keywords: "home dashboard due today planner this week to do upcoming"),
        Page(id: "calendar", label: "Calendar", symbol: "calendar", keywords: "schedule week month events dates deadlines"),
        Page(id: "inbox", label: "Inbox", symbol: "envelope", keywords: "messages announcements teachers comments mail feedback"),
        Page(id: "grades", label: "Grades", symbol: "graduationcap", keywords: "scores marks gpa what if report card percent"),
        Page(id: "missing", label: "Missing", symbol: "checklist", keywords: "late work overdue behind missed past due"),
        Page(id: "notes", label: "Notes", symbol: "note.text", keywords: "notebook write ideas"),
        Page(id: "settings", label: "Settings", symbol: "gearshape", keywords: "account profile preferences options"),
        Page(id: "classes", label: "Classes", symbol: "books.vertical", keywords: "courses subjects modules syllabus"),
        Page(id: "done", label: "Done", symbol: "checkmark", keywords: "finished submitted completed turned in"),
        Page(id: "rewards", label: "Rewards progress", symbol: "flame", keywords: "xp level streak quests progress rewards"),
        Page(id: "theme", label: "Theme and background", symbol: "paintpalette", keywords: "theme background scene wallpaper accent color appearance dark mode"),
        Page(id: "more", label: "More", symbol: "square.grid.2x2", keywords: "everything tools menu all pages explore"),
        Page(id: "task", label: "New task", symbol: "plus", keywords: "add create todo reminder", action: true),
        Page(id: "sync", label: "Sync with Canvas", symbol: "arrow.clockwise", keywords: "refresh update reload pull latest", action: true),
        Page(id: "focus", label: "Focus mode", symbol: "timer", keywords: "focus timer pomodoro concentrate study session", action: true),
        Page(id: "plan", label: "Plan tonight", symbol: "clock", keywords: "plan schedule tonight homework time estimate", action: true),
    ]

    private var matchingPages: [Page] {
        pages.map { ($0, max(WebLogic.score($0.label, q) * 1.1, WebLogic.score($0.keywords, q) * 0.9)) }
            .filter { $0.1 > 0 }.sorted { $0.1 > $1.1 }.map(\.0)
    }

    private var looksLikeQuestion: Bool {
        q.wholeMatch(of: /(?i).*\?\s*/) != nil || q.firstMatch(of: /(?i)^(what|whats|what's|when|where|which|who|how|why|should|do|does|did|can|could|is|are|am|summari[sz]e|explain|help|plan|tell|give)\b/) != nil
    }

    @ViewBuilder private var results: some View {
        let pageHits = matchingPages.filter { !$0.action }.prefix(6)
        let actionHits = matchingPages.filter(\.action).prefix(3)
        let hits = matches
        if !pageHits.isEmpty {
            Section("Pages and settings") {
                ForEach(pageHits) { p in row(title: p.label, meta: p.id == "theme" ? "Setting" : nil) { tile(p.symbol) } action: { jump(p.id) } }
            }
        }
        if !actionHits.isEmpty {
            Section("Actions") {
                ForEach(actionHits) { p in row(title: p.label) { tile(p.symbol) } action: { jump(p.id) } }
            }
        }
        if looksLikeQuestion { assistant }
        if !hits.isEmpty {
            Section("Best matches") { ForEach(hits) { hit in hitRow(hit) } }
        }
        if !looksLikeQuestion { assistant }
        if hits.isEmpty && pageHits.isEmpty && actionHits.isEmpty {
            Section {
                VStack(spacing: 4) {
                    Text("No matches yet").font(.subheadline.weight(.medium))
                    Text("Try a class name or a shorter phrase, or ask Docket.").font(.caption).foregroundStyle(theme.secondaryInk)
                }
                .frame(maxWidth: .infinity).padding(.vertical, 8)
            }
        }
        let parsed = WebLogic.parseTask(q, timeZone: store.calendar.timeZone)
        Section("Add") {
            row(title: "Create task “\(parsed.title.isEmpty ? q : parsed.title)”", meta: [parsed.label, parsed.priority.map { "\($0) priority" }].compactMap { $0 }.joined(separator: " · ").nonEmpty ?? "No date") { tile("plus") } action: { createTask(parsed) }
        }
    }

    private var assistant: some View {
        Section("Assistant") {
            row(title: "Ask Docket", meta: "“\(q)”") { AskOrb(size: 26) } action: { ask(q) }
        }
    }

    @ViewBuilder private func hitRow(_ hit: Hit) -> some View {
        switch hit {
        case .item(let i):
            row(title: i.title, meta: [i.kind == .task ? "Your task" : i.course, i.done ? "Done" : relative(i.due)].compactMap { $0 }.joined(separator: " · ")) { tile(i.kind == .task ? "checkmark.circle" : "book", color: i.color) } action: { openItem(i) }
        case .course(let c):
            row(title: className(c), meta: "Class") { tile("books.vertical", color: c.color) } action: { close(); router.tab = .classes }
        case .inbox(let i):
            row(title: i.title, meta: i.subtitle) { tile(i.symbol) } action: { close(); router.tab = .inbox }
        case .note(let n):
            row(title: n.title.isEmpty ? "Untitled note" : n.title, meta: "Note") { tile("note.text") } action: { close(); router.open(.notes) }
        case .person(let p):
            row(title: p.name, meta: [p.role?.capitalized, p.course?.courseCode ?? p.course?.name].compactMap { $0 }.joined(separator: " · ")) { tile("person") } action: { web("courses/\(p.courseId)?tab=people") }
        case .file(let f):
            row(title: f.displayName, meta: f.course?.courseCode ?? f.course?.name ?? "File") { tile("doc") } action: { web("files") }
        case .page(let p):
            row(title: p.title, meta: p.course?.courseCode ?? p.course?.name ?? "Page") { tile("doc.richtext") } action: { web("courses/\(p.courseId)") }
        case .event(let e):
            row(title: e.title, meta: ISO.date(e.startAt).map { Formats(store.calendar).due($0) } ?? "Event") { tile("calendar") } action: { close(); router.tab = .calendar }
        }
    }

    /// Return runs the top row, as Enter does on the web (cmdk picks the
    /// first item): pages, then actions, then Ask when it reads like a
    /// question, then the best match, and otherwise Ask Docket.
    private func runTop() {
        guard !q.isEmpty else { return }
        remember()
        if let p = matchingPages.first(where: { !$0.action }) { jump(p.id); return }
        if let p = matchingPages.first(where: \.action) { jump(p.id); return }
        if looksLikeQuestion { ask(q); return }
        if let first = matches.first { activate(first); return }
        ask(q)
    }

    private func activate(_ hit: Hit) {
        switch hit {
        case .item(let i): openItem(i)
        case .course: close(); router.tab = .classes
        case .inbox: close(); router.tab = .inbox
        case .note: close(); router.open(.notes)
        case .person(let p): web("courses/\(p.courseId)?tab=people")
        case .file: web("files")
        case .page(let p): web("courses/\(p.courseId)")
        case .event: close(); router.tab = .calendar
        }
    }

    // MARK: Pieces

    private func row<Icon: View>(title: String, meta: String? = nil, @ViewBuilder icon: () -> Icon, action: @escaping () -> Void) -> some View {
        Button {
            remember()
            action()
        } label: {
            HStack(spacing: 12) {
                icon().frame(width: 32, height: 32)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(theme.ink).lineLimit(1)
                    if let meta, !meta.isEmpty { Text(meta).font(.caption).foregroundStyle(theme.secondaryInk).lineLimit(1) }
                }
                Spacer(minLength: 0)
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }

    private func tile(_ symbol: String, color: String? = nil) -> some View {
        Image(systemName: symbol)
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(color == nil ? theme.secondaryInk : .white)
            .frame(width: 32, height: 32)
            .background(color.map { Color(hex: $0) } ?? theme.ink.opacity(0.07), in: .rect(cornerRadius: 9, style: .continuous))
    }

    private func relative(_ d: Date?) -> String {
        guard let d else { return "No due date" }
        return d.formatted(.relative(presentation: .named))
    }

    private func remember() {
        guard !q.isEmpty else { return }
        recentRaw = ([q] + recent.filter { $0.lowercased() != q.lowercased() }).prefix(5).joined(separator: "\n")
    }

    private func close() {
        query = ""
        dismissSearch()
    }

    private func jump(_ id: String) {
        close()
        switch id {
        case "today": router.tab = .today
        case "calendar": router.tab = .calendar
        case "inbox": router.tab = .inbox
        case "classes": router.tab = .classes
        case "missing": router.filter = .missing; router.tab = .today
        case "done": router.filter = .done; router.tab = .today
        case "grades": router.open(.grades)
        case "notes": router.open(.notes)
        case "rewards": router.open(.rewards)
        case "settings", "theme": router.open(.settings)
        case "more": router.tab = .more; router.morePath = NavigationPath()
        case "task": router.sheet = .newTask()
        case "sync": Task { await store.syncCanvas() }
        case "focus": if let pick = store.board.picks.first { router.sheet = .focus(pick.item) }
        case "plan": web("today?plan=tonight")
        default: break
        }
    }

    private func ask(_ text: String) {
        let t = text.trimmingCharacters(in: .whitespaces)
        guard !t.isEmpty else { return }
        remember()
        close()
        router.sheet = .ask(t)
    }

    private func openItem(_ item: Item) {
        close()
        openURL(item.openURL)
    }

    private func web(_ path: String) {
        close()
        if let url = URL(string: path, relativeTo: docketURL) { openURL(url) }
    }

    private func createTask(_ parsed: WebLogic.Parsed) {
        let title = parsed.title.isEmpty ? q : parsed.title
        close()
        Task {
            try? await store.addTask(["title": title, "dueAt": parsed.due ?? NSNull(), "priority": parsed.priority ?? NSNull()])
        }
    }
}

extension String {
    var nonEmpty: String? { isEmpty ? nil : self }
}

extension Item {
    /// Where "Open" goes: the assignment on Canvas (where it's turned in), or
    /// the task on docketplanner.me.
    var openURL: URL {
        if kind == .assignment, let url { return url }
        return URL(string: "today?\(kind == .task ? "task" : "assignment")=\(rawId)", relativeTo: docketURL)!.absoluteURL
    }
}
