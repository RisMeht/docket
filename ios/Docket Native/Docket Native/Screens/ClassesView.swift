import SwiftUI

enum ClassTab: String, CaseIterable, Identifiable, Hashable {
    case work, updates, materials, grades
    var id: String { rawValue }
    var label: String { rawValue.capitalized }
}

/// One class's numbers, worked out once per body from what the board has.
@MainActor
struct ClassSummary {
    let course: Course
    let items: [Item]
    let open: [Item]
    let missing: [Item]
    let done: [Item]
    let assignments: [Assignment]
    let standing: Grades.Standing?

    init(_ c: Course, store: Store, model: GradeModel? = nil) {
        course = c
        items = store.board.everything.filter { $0.courseId == c.id }
        open = items.filter { !$0.done && !$0.missing }.sorted { ($0.due ?? .distantFuture) < ($1.due ?? .distantFuture) }
        missing = items.filter { $0.missing && !$0.done }
        done = items.filter(\.done).sorted { ($0.due ?? .distantPast) > ($1.due ?? .distantPast) }
        assignments = store.snap.assignments.filter { $0.courseId == c.id }
        standing = Grades.standing(c, assignments: assignments, model: model)
    }

    var progress: Double { items.isEmpty ? 0 : Double(done.count) / Double(items.count) }
    var toDo: Int { open.count + missing.count }
    var graded: [Assignment] {
        assignments.filter { $0.excused != true && ($0.score != nil || $0.grade != nil) }
            .sorted { ($0.submittedAt ?? $0.dueAt ?? "") > ($1.submittedAt ?? $1.dueAt ?? "") }
    }
}

/// The class's square badge: its color with short initials.
struct ClassBadge: View {
    let course: Course
    var size: CGFloat = 44

    var body: some View {
        RoundedRectangle(cornerRadius: size * 0.3, style: .continuous)
            .fill(Color(hex: course.color, fallback: .accentColor).gradient)
            .frame(width: size, height: size)
            .overlay {
                Text(Self.initials(course))
                    .font(.system(size: size * 0.36, weight: .bold, design: .rounded))
                    .foregroundStyle(.white)
            }
            .accessibilityHidden(true)
    }

    static func initials(_ c: Course) -> String {
        let words = className(c).split(separator: " ").filter { $0.first?.isLetter == true || $0.first?.isNumber == true }
        return String(words.prefix(2).compactMap(\.first)).uppercased()
    }
}

extension View {
    /// Lists here open right under the top bar (no grouped-list header gap).
    func tightTop() -> some View {
        environment(\.defaultMinListHeaderHeight, 0)
            .contentMargins(.top, 4, for: .scrollContent)
    }
}

func canvasCourseURL(_ courseId: String, store: Store) -> URL {
    if let u = store.snap.assignments.first(where: { $0.courseId == courseId && $0.htmlUrl != nil })?.htmlUrl,
       let r = u.range(of: "/assignments") {
        return URL(string: String(u[..<r.lowerBound])) ?? docketURL.appending(path: "courses/\(courseId)")
    }
    return docketURL.appending(path: "courses/\(courseId)")
}

// MARK: Classes tab

/// The web's Classes page (app/(app)/courses/page.tsx): a card per class
/// with its color, what's left and how far through it you are, and the
/// Classes | Grades switch.
struct ClassesView: View {
    enum Shows: String { case classes, grades }
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @State private var path = NavigationPath()
    @AppStorage("classesShows") private var shows: Shows = .classes
    @AppStorage("gradesPast") private var past = false

    var body: some View {
        DocketStack(path: $path) {
            List {
                Section { header }.bareRow()
                if shows == .classes { ClassCards() } else { GradesSections(termPicker: false) }
            }
            .wallpaperList()
            .tightTop()
            .docketTopBar()
            .refreshable { await store.load() }
            #if DEBUG
            .task {
                let args = ProcessInfo.processInfo.arguments
                if args.contains("-grades") { shows = .grades }
                if let i = args.firstIndex(of: "-class"), i + 1 < args.count { path.append(ClassRoute(courseId: args[i + 1], tab: args.contains("-classGrades") ? .grades : .work)) }
            }
            #endif
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(shows == .classes ? "Classes" : "Grades")
                    .serif(26, relativeTo: .title)
                    .foregroundStyle(theme.ink)
                if shows == .classes {
                    Text("\(store.courses.count) this term")
                        .font(.subheadline)
                        .foregroundStyle(theme.secondaryInk)
                } else {
                    Menu {
                        Picker("Term", selection: $past.animation(.snappy)) {
                            Text("This term").tag(false)
                            Text("Past classes").tag(true)
                        }
                    } label: {
                        HStack(spacing: 4) {
                            Text(past ? "Past classes" : "This term")
                            Image(systemName: "chevron.down").font(.caption.weight(.semibold))
                        }
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(theme.accent)
                    }
                }
            }
            Picker("Show", selection: $shows.animation(.snappy)) {
                Text("Classes").tag(Shows.classes)
                Text("Grades").tag(Shows.grades)
            }
            .pickerStyle(.segmented)
        }
        .padding(.top, 4)
    }
}

private struct ClassCards: View {
    @Environment(Store.self) private var store

    var body: some View {
        if store.courses.isEmpty {
            Section {
                ContentUnavailableView("No classes yet", systemImage: "books.vertical", description: Text("Connect Canvas on docketplanner.me to see your classes."))
            }
            .bareRow()
        }
        ForEach(store.courses) { c in
            Section { ClassCard(summary: ClassSummary(c, store: store)) }.bareRow()
        }
    }
}

private struct ClassCard: View {
    let summary: ClassSummary
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @Environment(\.openClass) private var openClass
    @Environment(\.openURL) private var openURL
    @State private var whatIf = false

    var body: some View {
        let c = summary.course
        let tint = Color(hex: c.color, fallback: theme.accent)
        Button { openClass(c.id) } label: {
            VStack(alignment: .leading, spacing: 14) {
                HStack(alignment: .center, spacing: 14) {
                    ClassBadge(course: c)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(className(c))
                            .font(.system(size: 17, weight: .semibold))
                            .foregroundStyle(theme.ink)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                        subtitle
                            .font(.subheadline)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 8)
                    if let s = summary.standing {
                        VStack(alignment: .trailing, spacing: 1) {
                            Text(s.letter).font(.rounded(.title3, weight: .bold)).foregroundStyle(theme.ink)
                            Text(Grades.pct(s.pct)).font(.footnote).monospacedDigit().foregroundStyle(theme.secondaryInk)
                        }
                    }
                }
                VStack(alignment: .leading, spacing: 6) {
                    ProgressView(value: summary.progress).tint(tint)
                    Text(summary.items.isEmpty ? "Nothing assigned yet" : "\(Int((summary.progress * 100).rounded()))% done · \(summary.done.count) of \(summary.items.count)")
                        .font(.footnote)
                        .monospacedDigit()
                        .foregroundStyle(theme.secondaryInk)
                }
            }
            .card(28, padding: 18)
            .contentShape(.rect(cornerRadius: 28))
        }
        .buttonStyle(.plain)
        .contextMenu {
            Button("Grades", systemImage: "graduationcap") { openClass(c.id, tab: .grades) }
            Button("Try what-if scores", systemImage: "wand.and.stars") { whatIf = true }
            Button("Open in Canvas", systemImage: "safari") { openURL(canvasCourseURL(c.id, store: store)) }
        }
        .sheet(isPresented: $whatIf) { WhatIfSheet(course: c) }
    }

    private var subtitle: Text {
        var parts: [Text] = []
        if let t = summary.course.term, !t.isEmpty { parts.append(Text(t)) }
        if !summary.missing.isEmpty { parts.append(Text("\(summary.missing.count) missing").foregroundStyle(theme.danger)) }
        parts.append(Text(summary.open.isEmpty ? "All caught up" : "\(summary.open.count) to do"))
        var out = Text("")
        for (i, p) in parts.enumerated() { out = i == 0 ? p : Text("\(out) · \(p)") }
        return out.foregroundStyle(theme.secondaryInk)
    }
}

// MARK: Class page

/// The web's class page (app/(app)/courses/[courseId]/page.tsx): who teaches
/// it, a plain-words "Right now", four numbers, and Work, Updates,
/// Materials and Grades.
struct ClassPage: View {
    enum Sheet: Identifiable {
        case syllabus, people, whatIf, topic(Topic)
        var id: String {
            switch self {
            case .syllabus: "syllabus"
            case .people: "people"
            case .whatIf: "whatIf"
            case .topic(let t): "topic-\(t.id)"
            }
        }
    }

    let route: ClassRoute
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @State private var tab: ClassTab
    @State private var sheet: Sheet?

    init(route: ClassRoute) {
        self.route = route
        _tab = State(initialValue: route.tab)
    }

    var body: some View {
        if let c = store.snap.courses.first(where: { $0.id == route.courseId }) {
            page(c)
        } else {
            ContentUnavailableView("Class not found", systemImage: "book")
        }
    }

    private func page(_ c: Course) -> some View {
        let x = store.extras[c.id]
        let s = ClassSummary(c, store: store, model: x?.model)
        return List {
            Section { ClassHero(course: c, extras: x, sheet: $sheet) }.bareRow()
            Section { RightNow(summary: s) }.bareRow()
            Section { ClassStats(summary: s) }.bareRow()
            Section {
                Picker("Section", selection: $tab.animation(.snappy)) {
                    ForEach(ClassTab.allCases) { Text($0.label).tag($0) }
                }
                .pickerStyle(.segmented)
            }
            .bareRow()
            switch tab {
            case .work: ClassWork(summary: s)
            case .updates: ClassUpdates(courseId: c.id, sheet: $sheet)
            case .materials: ClassMaterials(extras: x, sheet: $sheet)
            case .grades: ClassGrades(summary: s, sheet: $sheet)
            }
        }
        .wallpaperList()
        .tightTop()
        .navigationTitle(className(c))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            // The hero shows the name; the title stays for the back menu.
            ToolbarItem(placement: .principal) { Color.clear.frame(width: 1, height: 1) }
            ToolbarItem(placement: .topBarTrailing) {
                Menu("More", systemImage: "ellipsis") {
                    Button("Syllabus", systemImage: "doc.text") { sheet = .syllabus }
                    Button("People", systemImage: "person.2") { sheet = .people }
                    Button("Try what-if scores", systemImage: "wand.and.stars") { sheet = .whatIf }
                    Link(destination: canvasCourseURL(c.id, store: store)) { Label("Open in Canvas", systemImage: "safari") }
                }
            }
        }
        .task { await store.loadExtras(c.id) }
        .refreshable { await store.loadExtras(c.id, force: true) }
        .sheet(item: $sheet) { s in
            switch s {
            case .syllabus: HTMLSheet(title: "Syllabus", html: x?.syllabus, empty: "No syllabus posted", link: canvasCourseURL(c.id, store: store).appending(path: "assignments/syllabus"))
            case .people: PeopleSheet(people: x?.people ?? [])
            case .whatIf: WhatIfSheet(course: c)
            case .topic(let t): HTMLSheet(title: t.title, subtitle: topicLine(t), html: t.message, empty: "No message", link: t.htmlUrl.flatMap(URL.init(string:)))
            }
        }
    }
}

func topicLine(_ t: Topic) -> String {
    let who = t.authorName ?? (t.isAnnouncement == true ? "Announcement" : "Discussion")
    guard let at = ISO.date(t.postedAt) else { return who }
    return "\(who) · \(at.formatted(.relative(presentation: .named, unitsStyle: .abbreviated)))"
}

private struct ClassHero: View {
    let course: Course
    let extras: ClassExtras?
    @Binding var sheet: ClassPage.Sheet?
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme

    var body: some View {
        let teachers = (extras?.people ?? []).filter { ($0.role ?? "") == "teacher" }.map(\.name)
        let count = extras?.people.count ?? 0
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 10) {
                ClassBadge(course: course, size: 32)
                Text(course.term ?? "This term").font(.subheadline.weight(.medium)).foregroundStyle(theme.secondaryInk)
            }
            Text(className(course))
                .serif(28, relativeTo: .title)
                .foregroundStyle(theme.ink)
                .fixedSize(horizontal: false, vertical: true)
            if !teachers.isEmpty || count > 0 {
                Text([teachers.joined(separator: ", "), count > 0 ? "\(count) people" : ""].filter { !$0.isEmpty }.joined(separator: " · "))
                    .font(.subheadline)
                    .foregroundStyle(theme.secondaryInk)
                    .lineLimit(2)
            }
            GlassEffectContainer(spacing: 8) {
                HStack(spacing: 8) {
                    Button("Syllabus") { sheet = .syllabus }
                    Button("People") { sheet = .people }
                    Link("Canvas", destination: canvasCourseURL(course.id, store: store))
                }
                .font(.subheadline.weight(.semibold))
                .lineLimit(1)
                .buttonStyle(.glass)
            }
            .padding(.top, 2)
        }
        .padding(.top, 4)
    }
}

private struct RightNow: View {
    let summary: ClassSummary
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Right now").font(.subheadline.weight(.semibold)).foregroundStyle(theme.accent)
            Text(Grades.brief(missing: summary.missing.count, upcoming: summary.open, cal: store.calendar))
                .font(.system(size: 17))
                .foregroundStyle(theme.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
        .card(28, padding: 18)
    }
}

private struct ClassStats: View {
    let summary: ClassSummary
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme

    var body: some View {
        let cal = weekCal
        let now = Date.now
        let weekEnd = cal.dateInterval(of: .weekOfYear, for: now)?.end ?? now
        let thisWeek = summary.open.filter { ($0.due ?? .distantFuture) < weekEnd }
        let after = summary.open.filter { ($0.due ?? .distantFuture) >= weekEnd }
        let twoWeeks = summary.open.filter { ($0.due ?? .distantFuture) < now.addingTimeInterval(14 * 86_400) }
        let minutes = twoWeeks.reduce(0) { $0 + ($1.estimate ?? 30) }
        let busiest = Dictionary(grouping: twoWeeks.compactMap(\.due)) { cal.startOfDay(for: $0) }.max { ($0.value.count, $1.key) < ($1.value.count, $0.key) }?.key
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                if let s = summary.standing {
                    stat("Grade", s.letter, Grades.pct(s.pct))
                } else {
                    stat("Done", "\(Int((summary.progress * 100).rounded()))%", "\(summary.done.count) of \(summary.items.count)")
                }
                Divider()
                stat("Missing", "\(summary.missing.count)", summary.missing.isEmpty ? "None" : "Catch up", tint: summary.missing.isEmpty ? nil : theme.danger)
            }
            Divider()
            HStack(spacing: 0) {
                stat("Due this week", "\(thisWeek.count)", after.isEmpty ? "That's all" : "\(after.count) after that")
                Divider()
                stat("Next two weeks", twoWeeks.isEmpty ? "0h" : hours(minutes), busiest.map { "Busiest \(Grades.dayWord($0, cal: cal))" } ?? "Nothing due")
            }
        }
        .card(28, padding: 0)
    }

    /// Weeks start Monday here, as in the web's class brief.
    private var weekCal: Calendar {
        var c = store.calendar
        c.firstWeekday = 2
        return c
    }

    private func hours(_ m: Int) -> String {
        m < 60 ? "\(m)m" : (m % 60 == 0 ? "\(m / 60)h" : String(format: "%.1fh", Double(m) / 60))
    }

    private func stat(_ label: String, _ value: String, _ sub: String, tint: Color? = nil) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label).font(.footnote).foregroundStyle(theme.secondaryInk).lineLimit(1)
            Text(value).font(.rounded(.title2, weight: .bold)).foregroundStyle(tint ?? theme.ink).lineLimit(1)
            Text(sub).font(.footnote).foregroundStyle(tint ?? theme.secondaryInk).lineLimit(1).minimumScaleFactor(0.85)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
    }
}

// MARK: Class page tabs

private struct ClassWork: View {
    let summary: ClassSummary
    @Environment(Store.self) private var store
    @State private var allDone = false

    var body: some View {
        let groups = weekGroups(summary.open)
        if summary.items.isEmpty {
            Section { ContentUnavailableView("Nothing assigned yet", systemImage: "checkmark.circle") }.bareRow()
        }
        if !summary.missing.isEmpty {
            Section("Missing") { ForEach(summary.missing) { ItemRow(item: $0).equatable() } }.panelRow()
        }
        ForEach(groups, id: \.0) { g in
            Section(g.0) { ForEach(g.1) { ItemRow(item: $0).equatable() } }.panelRow()
        }
        if !summary.done.isEmpty {
            Section {
                ForEach(allDone ? summary.done : Array(summary.done.prefix(5))) { ItemRow(item: $0).equatable() }
                if summary.done.count > 5 {
                    Button(allDone ? "Show less" : "Show all \(summary.done.count)") { withAnimation(.snappy) { allDone.toggle() } }
                        .font(.subheadline.weight(.semibold))
                }
            } header: { Text("Done") }
            .panelRow()
        }
    }

    /// This week, Next week, Later, No due date (weeks start Monday).
    private func weekGroups(_ items: [Item]) -> [(String, [Item])] {
        var cal = store.calendar
        cal.firstWeekday = 2
        let start = cal.dateInterval(of: .weekOfYear, for: .now)?.end ?? .now
        let next = cal.date(byAdding: .weekOfYear, value: 1, to: start) ?? start
        var out: [(String, [Item])] = []
        let buckets: [(String, (Item) -> Bool)] = [
            ("This week", { ($0.due ?? .distantFuture) < start }),
            ("Next week", { guard let d = $0.due else { return false }; return d >= start && d < next }),
            ("Later", { guard let d = $0.due else { return false }; return d >= next }),
            ("No due date", { $0.due == nil }),
        ]
        for (label, test) in buckets {
            let hit = items.filter { label == "This week" ? $0.due != nil && test($0) : test($0) }
            if !hit.isEmpty { out.append((label, hit)) }
        }
        return out
    }
}

private struct ClassUpdates: View {
    let courseId: String
    @Binding var sheet: ClassPage.Sheet?
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme

    var body: some View {
        let topics = store.topics.filter { $0.courseId == courseId }
        let announcements = topics.filter { $0.isAnnouncement == true }
        let discussions = topics.filter { $0.isAnnouncement != true }
        if topics.isEmpty {
            Section { ContentUnavailableView("No updates yet", systemImage: "megaphone", description: Text("Announcements and discussions from this class show up here.")) }.bareRow()
        }
        if !announcements.isEmpty {
            Section("From your teacher") { ForEach(announcements) { row($0) } }.panelRow()
        }
        if !discussions.isEmpty {
            Section("Discussions") { ForEach(discussions) { row($0) } }.panelRow()
        }
    }

    private func row(_ t: Topic) -> some View {
        Button { sheet = .topic(t) } label: {
            VStack(alignment: .leading, spacing: 4) {
                Text(t.title).font(.system(size: 17, weight: .medium)).foregroundStyle(theme.ink).lineLimit(2)
                Text(topicLine(t)).font(.footnote).foregroundStyle(theme.secondaryInk)
                if let preview = t.message.map(CanvasText.plain), !preview.isEmpty {
                    Text(preview).font(.subheadline).foregroundStyle(theme.secondaryInk).lineLimit(2)
                }
            }
            .padding(.vertical, 4)
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}

private struct ClassMaterials: View {
    let extras: ClassExtras?
    @Binding var sheet: ClassPage.Sheet?
    @Environment(\.theme) private var theme

    var body: some View {
        if let x = extras {
            Section {
                Button { sheet = .syllabus } label: { linkRow("Syllabus", "doc.text", sub: (x.syllabus ?? "").isEmpty ? "Not posted" : nil) }
                    .buttonStyle(.plain)
            }
            .panelRow()
            if !x.modules.isEmpty {
                Section("Modules") {
                    ForEach(x.modules) { m in
                        DisclosureGroup {
                            ForEach(Array((m.items ?? []).enumerated()), id: \.offset) { _, it in
                                if let u = it.htmlUrl.flatMap(URL.init(string:)) {
                                    Link(destination: u) { linkRow(it.title ?? "Item", symbol(it.type), sub: it.type) }
                                } else {
                                    linkRow(it.title ?? "Item", symbol(it.type), sub: it.type)
                                }
                            }
                        } label: {
                            HStack {
                                Text(m.name).font(.system(size: 17, weight: .medium)).foregroundStyle(theme.ink).lineLimit(2)
                                Spacer()
                                if m.state == "completed" { Image(systemName: "checkmark.circle.fill").foregroundStyle(theme.success).accessibilityLabel("Done") }
                            }
                        }
                    }
                }
                .panelRow()
            }
            if !x.pages.isEmpty {
                Section("Pages") {
                    ForEach(x.pages) { p in
                        if let u = p.htmlUrl.flatMap(URL.init(string:)) { Link(destination: u) { linkRow(p.title, "doc.richtext") } } else { linkRow(p.title, "doc.richtext") }
                    }
                }
                .panelRow()
            }
            if !x.files.isEmpty {
                Section("Files") {
                    ForEach(x.files) { f in
                        let sub = [f.size.map { Int64($0).formatted(.byteCount(style: .file)) }, ISO.date(f.canvasUpdatedAt)?.formatted(.dateTime.month(.abbreviated).day())].compactMap { $0 }.joined(separator: " · ")
                        if let u = URL(string: f.url) { Link(destination: u) { linkRow(f.displayName, "doc", sub: sub) } } else { linkRow(f.displayName, "doc", sub: sub) }
                    }
                }
                .panelRow()
            }
            if x.modules.isEmpty && x.pages.isEmpty && x.files.isEmpty {
                Section { Text("No modules, pages or files in this class yet.").font(.callout).foregroundStyle(theme.secondaryInk) }.panelRow()
            }
        } else {
            Section { ProgressView().frame(maxWidth: .infinity).padding() }.bareRow()
        }
    }

    private func symbol(_ type: String?) -> String {
        switch type {
        case "Assignment": "pencil.and.list.clipboard"
        case "Quiz": "checklist"
        case "File": "doc"
        case "Page": "doc.richtext"
        case "Discussion": "bubble.left.and.bubble.right"
        case "ExternalUrl", "ExternalTool": "link"
        default: "square.stack"
        }
    }

    private func linkRow(_ title: String, _ symbol: String, sub: String? = nil) -> some View {
        HStack(spacing: 12) {
            Image(systemName: symbol).font(.body).foregroundStyle(theme.accent).frame(width: 24)
            VStack(alignment: .leading, spacing: 1) {
                Text(title).font(.system(size: 17)).foregroundStyle(theme.ink).lineLimit(2)
                if let sub, !sub.isEmpty { Text(sub).font(.footnote).foregroundStyle(theme.secondaryInk) }
            }
            Spacer(minLength: 0)
        }
        .frame(minHeight: 36)
        .contentShape(.rect)
    }
}

private struct ClassGrades: View {
    let summary: ClassSummary
    @Binding var sheet: ClassPage.Sheet?
    @Environment(\.theme) private var theme

    var body: some View {
        let graded = summary.graded
        let waiting = summary.assignments.filter { a in
            a.score == nil && a.grade == nil && a.excused != true && (a.submittedAt != nil || a.status == "completed") && (a.pointsPossible ?? 0) > 0
        }
        let full = !graded.isEmpty && graded.allSatisfy { a in (a.score ?? -1) >= (a.pointsPossible ?? .infinity) }
        Section {
            VStack(alignment: .leading, spacing: 16) {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Text(summary.standing?.letter ?? "None").serif(44, relativeTo: .largeTitle).foregroundStyle(theme.ink)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(summary.standing.map { Grades.pct($0.pct) } ?? "No grade yet").font(.rounded(.title3, weight: .bold)).foregroundStyle(theme.ink)
                        Text(sourceLine).font(.footnote).foregroundStyle(theme.secondaryInk)
                    }
                }
                HStack(spacing: 0) {
                    count("Graded", graded.count)
                    count("Waiting", waiting.count)
                    count("Missing", summary.missing.count, tint: summary.missing.isEmpty ? nil : theme.danger)
                }
                if full {
                    Text("Full marks on everything graded so far.").font(.subheadline).foregroundStyle(theme.success)
                }
                Button { sheet = .whatIf } label: {
                    Label("Try what-if scores", systemImage: "wand.and.stars").frame(maxWidth: .infinity)
                }
                .buttonStyle(.glassProminent)
                .controlSize(.large)
            }
            .card(28, padding: 20)
        }
        .bareRow()
        if !graded.isEmpty {
            Section("Graded") { ForEach(graded) { GradedRow(assignment: $0, showClass: false) } }.panelRow()
        }
    }

    private var sourceLine: String {
        switch summary.standing?.source {
        case "canvas": "As Canvas shows it"
        case "weighted": "Worked out from Canvas's categories"
        case "points": "Worked out from your scores"
        default: "Nothing graded yet"
        }
    }

    private func count(_ label: String, _ n: Int, tint: Color? = nil) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text("\(n)").font(.rounded(.title3, weight: .bold)).foregroundStyle(tint ?? theme.ink)
            Text(label).font(.footnote).foregroundStyle(theme.secondaryInk)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// A graded assignment: name, class and date, then % and score.
struct GradedRow: View {
    let assignment: Assignment
    var showClass = true
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @Environment(\.openItem) private var openItem

    var body: some View {
        let a = assignment
        let pct = a.score.flatMap { s in (a.pointsPossible ?? 0) > 0 ? s / a.pointsPossible! * 100 : nil }
        let when = ISO.date(a.submittedAt ?? a.dueAt)?.formatted(.dateTime.month(.abbreviated).day())
        Button {
            if let item = store.board.everything.first(where: { $0.id == "assignment:\(a.id)" }) { openItem(item) }
        } label: {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(a.name).font(.system(size: 17)).foregroundStyle(theme.ink).lineLimit(2)
                    Text([showClass ? className(a.course) : nil, when].compactMap { $0 }.joined(separator: " · "))
                        .font(.subheadline).foregroundStyle(theme.secondaryInk).lineLimit(1)
                }
                Spacer(minLength: 8)
                VStack(alignment: .trailing, spacing: 1) {
                    Text(pct.map(Grades.pct) ?? a.grade ?? "").font(.rounded(.body, weight: .semibold)).foregroundStyle(theme.ink)
                    if let s = a.score, let p = a.pointsPossible {
                        Text("\(Grades.points(s))/\(Grades.points(p))").font(.footnote).monospacedDigit().foregroundStyle(theme.secondaryInk)
                    }
                }
            }
            .frame(minHeight: 44)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}

// MARK: Grades

/// The web's Grades page (app/(app)/grades/page.tsx): the overall letter and
/// average, GPA, how many classes have grades, grades back this week, a
/// report card and what was graded lately.
struct GradesSections: View {
    var termPicker = true
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @AppStorage("gradesPast") private var past = false

    var body: some View {
        let courses = past ? store.snap.courses.filter { !($0.isActive ?? true) || ($0.archived ?? false) } : store.courses
        let rows = courses.map { ClassSummary($0, store: store, model: store.extras[$0.id]?.model) }
        let graded = rows.compactMap(\.standing)
        let ids = Set(courses.map(\.id))
        let all = store.snap.assignments.filter { ids.contains($0.courseId) && $0.score != nil && $0.excused != true && ($0.pointsPossible ?? 0) > 0 }
            .sorted { ($0.submittedAt ?? $0.dueAt ?? "") > ($1.submittedAt ?? $1.dueAt ?? "") }
        let weekAgo = Date.now.addingTimeInterval(-7 * 86_400)
        let backThisWeek = all.filter { (ISO.date($0.submittedAt ?? $0.dueAt) ?? .distantPast) > weekAgo }.count

        if termPicker {
            Section {
                Picker("Term", selection: $past.animation(.snappy)) {
                    Text("This term").tag(false)
                    Text("Past classes").tag(true)
                }
                .pickerStyle(.segmented)
            }
            .bareRow()
        }
        if courses.isEmpty {
            Section { ContentUnavailableView(past ? "No past classes" : "No classes yet", systemImage: "graduationcap") }.bareRow()
        } else {
            Section { overall(graded: graded, total: courses.count, back: backThisWeek) }.bareRow()
            Section("Report card") { ForEach(rows, id: \.course.id) { ReportRow(summary: $0) } }.panelRow()
            if !all.isEmpty {
                Section("Recently graded") { ForEach(all.prefix(6)) { GradedRow(assignment: $0) } }.panelRow()
            }
        }
    }

    private func overall(graded: [Grades.Standing], total: Int, back: Int) -> some View {
        let avg = graded.isEmpty ? nil : graded.reduce(0) { $0 + $1.pct } / Double(graded.count)
        let gpa = graded.isEmpty ? nil : graded.reduce(0) { $0 + Grades.gpaPoints($1.pct) } / Double(graded.count)
        return VStack(alignment: .leading, spacing: 16) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(avg.map(Grades.letter) ?? "None").serif(48, relativeTo: .largeTitle).foregroundStyle(theme.ink)
                VStack(alignment: .leading, spacing: 2) {
                    Text(avg.map(Grades.pct) ?? "No grades yet").font(.rounded(.title3, weight: .bold)).foregroundStyle(theme.ink)
                    Text(graded.isEmpty ? "Grades show up once Canvas has them" : "Average of \(graded.count) \(graded.count == 1 ? "class" : "classes")")
                        .font(.footnote).foregroundStyle(theme.secondaryInk)
                }
            }
            Divider()
            HStack(alignment: .top, spacing: 0) {
                mini("GPA", gpa.map { String(format: "%.2f", $0) } ?? "None", "Unweighted")
                mini("Graded", "\(graded.count)/\(total)", "classes")
                mini("This week", "\(back)", back == 1 ? "grade back" : "grades back")
            }
        }
        .card(28, padding: 20)
    }

    private func mini(_ label: String, _ value: String, _ sub: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(label).font(.footnote).foregroundStyle(theme.secondaryInk)
            Text(value).font(.rounded(.title3, weight: .bold)).foregroundStyle(theme.ink).lineLimit(1).minimumScaleFactor(0.8)
            Text(sub).font(.caption).foregroundStyle(theme.secondaryInk).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct ReportRow: View {
    let summary: ClassSummary
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @Environment(\.openClass) private var openClass
    @State private var whatIf = false

    var body: some View {
        let c = summary.course
        let latest = summary.graded.first
        let sub: String = {
            if let a = latest, let s = a.score, let p = a.pointsPossible, p > 0 { return "\(a.name) · \(Grades.pct(s / p * 100))" }
            if summary.standing == nil { return summary.items.isEmpty ? "Nothing graded yet" : "\(summary.done.count) of \(summary.items.count) complete" }
            return "Headed for \(summary.standing!.letter)"
        }()
        Button { openClass(c.id, tab: .grades) } label: {
            HStack(spacing: 12) {
                Circle().fill(Color(hex: c.color, fallback: theme.accent)).frame(width: 10, height: 10)
                VStack(alignment: .leading, spacing: 2) {
                    Text(className(c)).font(.system(size: 17, weight: .medium)).foregroundStyle(theme.ink).lineLimit(1)
                    Text(sub).font(.subheadline).foregroundStyle(theme.secondaryInk).lineLimit(1)
                }
                Spacer(minLength: 8)
                if let s = summary.standing {
                    VStack(alignment: .trailing, spacing: 1) {
                        Text(s.letter).font(.rounded(.headline, weight: .bold)).foregroundStyle(theme.ink)
                        Text(Grades.pct(s.pct)).font(.footnote).monospacedDigit().foregroundStyle(theme.secondaryInk)
                    }
                } else {
                    Text("None").font(.subheadline).foregroundStyle(theme.secondaryInk)
                }
            }
            .frame(minHeight: 48)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .contextMenu {
            Button("Try what-if scores", systemImage: "wand.and.stars") { whatIf = true }
        }
        .sheet(isPresented: $whatIf) { WhatIfSheet(course: c) }
    }
}

/// More > Grades: the same page on its own.
struct GradesPage: View {
    @Environment(\.theme) private var theme
    var body: some View {
        List { GradesSections() }
            .wallpaperList()
            .tightTop()
            .navigationTitle("Grades")
            .navigationBarTitleDisplayMode(.large)
    }
}

// MARK: What if

/// The web's what-if dialog: type scores and see where the class lands.
/// Nothing is saved.
struct WhatIfSheet: View {
    let course: Course
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @Environment(\.dismiss) private var dismiss
    @State private var model: GradeModel?
    @State private var loaded = false
    @State private var entries: [String: String] = [:]
    @FocusState private var focus: String?

    private var whatIf: [String: Double?] {
        entries.mapValues { Double($0.replacingOccurrences(of: ",", with: ".").trimmingCharacters(in: .whitespaces)) }
    }

    var body: some View {
        NavigationStack {
            Group {
                if let model {
                    form(model)
                } else if loaded {
                    ContentUnavailableView("No grade details yet", systemImage: "wand.and.stars", description: Text("Canvas hasn't shared this class's categories."))
                } else {
                    ProgressView()
                }
            }
            .navigationTitle("What if")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Reset") { withAnimation(.snappy) { entries = [:] } }.disabled(entries.isEmpty)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done", systemImage: "checkmark") { dismiss() }
                }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Done") { focus = nil }
                }
            }
        }
        .task {
            model = await store.loadModel(course.id)
            loaded = true
        }
    }

    private func form(_ m: GradeModel) -> some View {
        let now = Grades.classPercent(m.groups, weighted: m.weighted)
        let then = Grades.classPercent(m.groups, weighted: m.weighted, whatIf: whatIf)
        return List {
            Section {
                VStack(alignment: .leading, spacing: 6) {
                    Text(className(course)).font(.subheadline.weight(.semibold)).foregroundStyle(theme.secondaryInk)
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Text(then.map(Grades.pct) ?? "None").font(.rounded(.largeTitle, weight: .bold)).foregroundStyle(theme.ink).contentTransition(.numericText())
                        if let then { Text(Grades.letter(then)).font(.title2.weight(.semibold)).foregroundStyle(theme.secondaryInk) }
                    }
                    Text(changeLine(now: now, then: then)).font(.subheadline).foregroundStyle(changeTint(now: now, then: then))
                    Text(m.weighted ? "Categories are weighted, like Canvas." : "Every point counts the same.")
                        .font(.footnote).foregroundStyle(theme.secondaryInk)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, 6)
                .animation(.snappy, value: then)
            }
            ForEach(m.groups) { g in
                let items = g.items.filter { $0.omit != true && ($0.points ?? 0) > 0 }
                if !items.isEmpty {
                    Section {
                        ForEach(items) { row($0) }
                    } header: {
                        HStack {
                            Text(g.name)
                            Spacer()
                            if m.weighted, let w = g.weight { Text("\(Grades.points(w))%") }
                        }
                    }
                }
            }
            Section { } footer: { Text("Nothing here is saved. Canvas keeps your real grades.") }
        }
        .scrollDismissesKeyboard(.interactively)
    }

    private func row(_ it: GradeItem) -> some View {
        let edited = entries[it.id] != nil
        return HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 1) {
                Text(it.name).font(.system(size: 17)).foregroundStyle(theme.ink).lineLimit(2)
                if it.excused == true { Text("Excused").font(.footnote).foregroundStyle(theme.secondaryInk) }
                else if it.score == nil && !edited { Text("Not graded").font(.footnote).foregroundStyle(theme.secondaryInk) }
            }
            Spacer(minLength: 8)
            TextField("–", text: Binding(
                get: { entries[it.id] ?? it.score.map(Grades.points) ?? "" },
                set: { entries[it.id] = $0 }
            ))
            .keyboardType(.decimalPad)
            .multilineTextAlignment(.trailing)
            .font(.body.monospacedDigit().weight(edited ? .semibold : .regular))
            .foregroundStyle(edited ? theme.accent : theme.ink)
            .frame(width: 56)
            .focused($focus, equals: it.id)
            .disabled(it.excused == true)
            Text("/ \(Grades.points(it.points ?? 0))").font(.body.monospacedDigit()).foregroundStyle(theme.secondaryInk)
        }
    }

    private func changeLine(now: Double?, then: Double?) -> String {
        guard !entries.isEmpty else { return now.map { "Now \(Grades.pct($0)). Type a score to see what changes." } ?? "Type a score to see what changes." }
        guard let now, let then else { return "Type a score to see what changes." }
        let d = Grades.round1(then - now)
        if d == 0 { return "No change from \(Grades.pct(now))" }
        return "\(d > 0 ? "+" : "")\(Grades.points(d)) from \(Grades.pct(now))"
    }

    private func changeTint(now: Double?, then: Double?) -> Color {
        guard !entries.isEmpty, let now, let then else { return theme.secondaryInk }
        let d = then - now
        return abs(d) < 0.05 ? theme.secondaryInk : (d > 0 ? theme.success : theme.danger)
    }
}

// MARK: Sheets

/// Canvas HTML (a syllabus, an announcement) as native text.
struct HTMLSheet: View {
    let title: String
    var subtitle: String?
    let html: String?
    let empty: String
    var link: URL?
    @Environment(\.theme) private var theme
    @Environment(\.dismiss) private var dismiss
    @State private var text: AttributedString?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text(title).serif(26, relativeTo: .title).foregroundStyle(theme.ink).fixedSize(horizontal: false, vertical: true)
                    if let subtitle { Text(subtitle).font(.subheadline).foregroundStyle(theme.secondaryInk) }
                    if let text {
                        Text(text).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                    } else if (html ?? "").isEmpty {
                        Text(empty).font(.body).foregroundStyle(theme.secondaryInk)
                    } else {
                        ProgressView()
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(20)
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done", systemImage: "checkmark") { dismiss() } }
                if let link {
                    ToolbarItem(placement: .topBarLeading) { Link(destination: link) { Label("Open in Canvas", systemImage: "safari") } }
                }
            }
        }
        .presentationDetents([.medium, .large])
        .task {
            guard let html, !html.isEmpty, let ns = CanvasText.parse(html) else { return }
            text = CanvasText.styled(ns, size: 17, ink: theme.ink, link: theme.accent)
        }
    }
}

private struct PeopleSheet: View {
    let people: [CoursePerson]
    @Environment(\.theme) private var theme
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let teachers = people.filter { ["teacher", "ta"].contains($0.role ?? "") }
        let others = people.filter { !["teacher", "ta"].contains($0.role ?? "") }
        NavigationStack {
            List {
                if people.isEmpty { ContentUnavailableView("No people yet", systemImage: "person.2") }
                if !teachers.isEmpty { Section("Teachers") { ForEach(teachers) { person($0) } } }
                if !others.isEmpty { Section("Classmates") { ForEach(others) { person($0) } } }
            }
            .navigationTitle("People")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done", systemImage: "checkmark") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }

    private func person(_ p: CoursePerson) -> some View {
        HStack(spacing: 12) {
            Text(String(p.name.split(separator: " ").prefix(2).compactMap(\.first)).uppercased())
                .font(.footnote.weight(.semibold))
                .foregroundStyle(theme.accent)
                .frame(width: 34, height: 34)
                .background(theme.accent.opacity(0.14), in: .circle)
            Text(p.name).font(.system(size: 17)).foregroundStyle(theme.ink)
            Spacer()
            if p.role == "ta" { Text("TA").font(.footnote).foregroundStyle(theme.secondaryInk) }
        }
    }
}
