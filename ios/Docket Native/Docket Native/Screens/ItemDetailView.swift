import SwiftUI

/// The web's assignment and task window (assignment-detail.tsx,
/// task-detail.tsx) as a pushed page: class, big serif title, one facts
/// line, the journey, Focus (the one primary action) beside Mark done, a
/// glass summary card (Due, Class), then Instructions / Notes / Comments,
/// turning it in, and the details. Edits send the web's own PATCH bodies.
struct ItemDetailView: View {
    let route: ItemRoute
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let parts = route.id.split(separator: ":", maxSplits: 1).map(String.init)
        let item = store.board.everything.first { $0.id == route.id }
        Group {
            if parts.count == 2, let item {
                if parts[0] == "assignment", let a = store.assignment(parts[1]) {
                    DetailPage(item: item, assignment: a, task: nil)
                } else if parts[0] == "task", let t = store.task(parts[1]) {
                    DetailPage(item: item, assignment: nil, task: t)
                } else { gone }
            } else { gone }
        }
        .background { Wallpaper() }
        .navigationBarTitleDisplayMode(.inline)
    }

    private var gone: some View {
        ContentUnavailableView("Not here anymore", systemImage: "tray", description: Text("It was deleted or hidden."))
    }
}

private enum Pane: String, CaseIterable { case instructions, notes, comments }

private struct DetailPage: View {
    let item: Item
    let assignment: Assignment?
    let task: DocketTask?

    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.theme) private var theme
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    @State private var pane: Pane = .instructions
    @State private var notes = ""
    @State private var savedNotes = ""
    @State private var title = ""
    @State private var html: NSAttributedString?
    @State private var plainDescription: String?
    @State private var loadingDescription = true
    @State private var descriptionFailed = false
    @State private var summary: String?
    @State private var summarizing = false
    @State private var comments: [SubmissionComment]?
    @State private var dueSheet = false
    @State private var confirmDelete = false
    @State private var confirmDone = false
    @State private var newStep = ""
    @State private var newLink = ""
    @AppStorage("descSize") private var textSize: Double = 17
    @FocusState private var titleFocused: Bool

    private var isTask: Bool { task != nil }
    private var classColor: Color { Color(hex: item.color, fallback: theme.accent) }
    private var fmt: Formats { Formats(store.calendar) }
    private var accepts: Bool { !Set(assignment?.submissionTypes ?? []).isDisjoint(with: ["online_upload", "online_text_entry", "online_url", "media_recording", "online_quiz", "discussion_topic", "student_annotation", "external_tool"]) }
    private var submitted: Bool { assignment?.submittedAt != nil }
    private var needsSubmission: Bool { accepts && !submitted && !(assignment?.excused ?? false) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                header
                actions
                summaryCard
                if isTask { taskBody } else { assignmentBody }
                detailsCard
            }
            .padding(.horizontal, 20)
            .padding(.top, 8)
            .padding(.bottom, 32)
        }
        .scrollDismissesKeyboard(.interactively)
        .scrollEdgeEffectStyle(.soft, for: .top)
        .toolbar { toolbar }
        .sheet(isPresented: $dueSheet) {
            DuePicker(due: item.due, calendar: store.calendar) { newDue in save(task: ["dueAt": newDue.map(ISO.string) ?? NSNull()]) { t in t.dueAt = newDue.map(ISO.string) } }
        }
        .confirmationDialog("Delete this task?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete", role: .destructive) { Task { await store.deleteTask(item.rawId) }; dismiss() }
        }
        .confirmationDialog("Canvas still needs your work", isPresented: $confirmDone, titleVisibility: .visible) {
            if let url = item.url { Button("Turn it in on Canvas") { openURL(url) } }
            Button("Mark done anyway") { checkOff.toggle(item, in: store) }
        } message: {
            Text("Marking it done here doesn't turn it in. Your teacher won't see it until you submit on Canvas.")
        }
        .onAppear {
            notes = assignment?.personalNotes ?? task?.description ?? ""
            savedNotes = notes
            title = task?.title ?? ""
            if isTask { pane = .notes }
        }
        .onDisappear { flushNotes() }
        .task(id: notes) {
            guard notes != savedNotes else { return }
            try? await Task.sleep(for: .milliseconds(700))
            if !Task.isCancelled { flushNotes() }
        }
        .task { if !isTask { await loadDescription() } }
    }

    // MARK: Header

    private var header: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 6) {
                Circle().fill(classColor).frame(width: 8, height: 8)
                Text(item.course ?? "Your task").lineLimit(1)
            }
            .font(.footnote.weight(.semibold))
            .foregroundStyle(theme.ink.opacity(0.85))
            .padding(.horizontal, 10)
            .frame(minHeight: 28)
            .background(classColor.opacity(0.14), in: .capsule)

            if isTask {
                TextField("Task name", text: $title, axis: .vertical)
                    .serif(28, relativeTo: .title)
                    .foregroundStyle(item.done ? theme.secondaryInk : theme.ink)
                    .focused($titleFocused)
                    .submitLabel(.done)
                    .onChange(of: title) { _, v in
                        // Return ends editing (the field is multi-line only to wrap).
                        if v.contains("\n") { title = v.replacingOccurrences(of: "\n", with: ""); titleFocused = false }
                    }
                    .onChange(of: titleFocused) { _, on in if !on { saveTitle() } }
            } else {
                Text(item.title)
                    .serif(28, relativeTo: .title)
                    .foregroundStyle(item.done ? theme.secondaryInk : theme.ink)
                    .fixedSize(horizontal: false, vertical: true)
                    .textSelection(.enabled)
            }

            if !facts.characters.isEmpty {
                Text(facts)
                    .font(.subheadline)
                    .foregroundStyle(theme.secondaryInk)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if !isTask { Journey(steps: journey, color: classColor).padding(.top, 4) }
        }
    }

    /// "Due in 2 days · 20 points · File upload" (the web's one plain line).
    private var facts: AttributedString {
        var parts: [AttributedString] = []
        if let due = item.due, !item.done {
            let rel = due.formatted(.relative(presentation: .named, unitsStyle: .wide))
            var s = AttributedString(due < .now ? "Was due \(rel)" : "Due \(rel)")
            if item.missing { s.foregroundColor = theme.danger; s.font = .subheadline.weight(.semibold) }
            parts.append(s)
        }
        if item.done { parts.append(AttributedString(item.kind == .task ? "Done" : submitted ? "Turned in" : "Done")) }
        if let a = assignment, let pts = a.pointsPossible {
            parts.append(AttributedString(a.score.map { "\(num($0)) of \(num(pts)) points" } ?? "\(num(pts)) points"))
        }
        if let how = item.how, !isTask { parts.append(AttributedString(how)) }
        if assignment?.excused == true { parts.append(AttributedString("Excused")) }
        var out = AttributedString()
        for (i, p) in parts.enumerated() {
            if i > 0 { out.append(AttributedString(" · ")) }
            out.append(p)
        }
        return out
    }

    private var journey: [Journey.Step] {
        let a = assignment
        let done = item.done
        return [
            .init(label: "Planned", done: a?.plannedFor != nil || done || submitted),
            .init(label: "Working", done: !notes.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || done || submitted),
            .init(label: accepts ? "Turned in" : "Done", done: submitted || done),
            .init(label: "Graded", done: a?.score != nil),
        ]
    }

    // MARK: Actions: Focus (primary) and Mark done

    private var actions: some View {
        HStack(spacing: 12) {
            Button {
                if item.done || !needsSubmission { checkOff.toggle(item, in: store) } else { confirmDone = true }
            } label: {
                HStack(spacing: 8) {
                    DoneGlyph(done: item.done, tint: theme.success)
                    Text(item.done ? "Done" : "Mark done").lineLimit(1)
                }
                .font(.body.weight(.semibold))
                .foregroundStyle(item.done ? theme.success : theme.ink)
                .frame(maxWidth: .infinity, minHeight: 50)
                .contentShape(.capsule)
            }
            .buttonStyle(.plain)
            .glassEffect(.regular.interactive(), in: .capsule)
            .accessibilityLabel(item.done ? "Mark not done" : "Mark done")

            if !item.done {
                Button { router.sheet = .focus(item) } label: {
                    Label("Focus", systemImage: "timer")
                        .font(.body.weight(.semibold))
                        .frame(maxWidth: .infinity, minHeight: 50)
                        .contentShape(.capsule)
                }
                .buttonStyle(.plain)
                .foregroundStyle(theme.onAccent)
                .glassEffect(.regular.tint(theme.accent).interactive(), in: .capsule)
            }
        }
        .sensoryFeedback(.success, trigger: item.done) { _, new in new }
    }

    // MARK: Summary card: Due and Class

    private var summaryCard: some View {
        VStack(spacing: 0) {
            if isTask {
                Button { dueSheet = true } label: {
                    PropRow(symbol: "calendar", label: "Due", value: dueText, tone: item.missing && !item.done ? theme.danger : nil, chevron: true)
                }
                .buttonStyle(.plain)
            } else {
                PropRow(symbol: "calendar", label: "Due", value: dueText, tone: item.missing && !item.done ? theme.danger : nil)
            }
            Hairline()
            if isTask {
                Menu {
                    Picker("Class", selection: Binding(get: { task?.courseId ?? "" }, set: { v in save(task: ["courseId": v.isEmpty ? NSNull() : v]) { $0.courseId = v.isEmpty ? nil : v } })) {
                        Text("No class").tag("")
                        ForEach(store.courses) { c in Text(className(c)).tag(c.id) }
                    }
                } label: {
                    PropRow(symbol: "book", label: "Class", value: item.course ?? "No class", dot: item.color, chevron: true)
                }
                .buttonStyle(.plain)
            } else {
                PropRow(symbol: "book", label: "Class", value: item.course ?? "", dot: item.color)
            }
        }
        .glassEffect(.regular, in: .rect(cornerRadius: 28, style: .continuous))
    }

    private var dueText: String {
        guard let d = item.due else { return "No due date" }
        var s = Date.FormatStyle.dateTime.weekday(.abbreviated).month(.abbreviated).day().hour().minute()
        s.timeZone = store.calendar.timeZone
        return d.formatted(s)
    }

    // MARK: Assignment: Instructions, Notes, Comments, turning it in

    @ViewBuilder private var assignmentBody: some View {
        VStack(alignment: .leading, spacing: 16) {
            Picker("Show", selection: $pane) {
                Text("Instructions").tag(Pane.instructions)
                Text(notes.isEmpty ? "Notes" : "Notes •").tag(Pane.notes)
                Text("Comments").tag(Pane.comments)
            }
            .pickerStyle(.segmented)
            .controlSize(.large)

            switch pane {
            case .instructions: instructions
            case .notes: notesEditor(hint: "Only you can see these.")
            case .comments: commentsPane
            }
        }
        turnInCard
    }

    private var instructions: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let plainDescription {
                HStack(spacing: 8) {
                    Text("\(max(1, plainDescription.split(separator: " ").count / 220)) min read")
                        .font(.subheadline).foregroundStyle(theme.secondaryInk)
                    Spacer()
                    Button { textSize = textSize < 16 ? 17 : textSize < 18 ? 19 : 15 } label: {
                        HStack(alignment: .firstTextBaseline, spacing: 1) { Text("A").font(.caption.weight(.semibold)); Text("A").font(.body.weight(.semibold)) }
                            .frame(minWidth: 44, minHeight: 36)
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(theme.secondaryInk)
                    .accessibilityLabel("Text size")
                    Button { Task { await summarize() } } label: {
                        Label(summary == nil ? "Summarize" : "Again", systemImage: "text.alignleft")
                            .font(.subheadline.weight(.semibold))
                            .padding(.horizontal, 12).frame(minHeight: 36)
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(theme.accent)
                    .background(theme.accent.opacity(0.12), in: .capsule)
                    .disabled(summarizing)
                }
            }
            if summarizing || summary != nil {
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Label(summarizing ? "Reading the instructions" : "Summary", systemImage: "sparkles").font(.footnote.weight(.semibold)).foregroundStyle(theme.accent)
                        Spacer()
                        if !summarizing { Button("Hide summary", systemImage: "xmark") { withAnimation(.snappy) { summary = nil } }.labelStyle(.iconOnly).font(.footnote).foregroundStyle(theme.secondaryInk) }
                    }
                    if summarizing { ProgressView().frame(maxWidth: .infinity, alignment: .leading) } else if let summary { Text(summary).font(.callout).foregroundStyle(theme.ink) }
                }
                .card(18)
                .transition(.opacity.combined(with: .move(edge: .top)))
            }
            if let html {
                Text(CanvasText.styled(html, size: textSize, ink: theme.ink, link: theme.accent))
                    .lineSpacing(textSize * 0.35)
                    .textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .fixedSize(horizontal: false, vertical: true)
            } else if loadingDescription {
                ProgressView().frame(maxWidth: .infinity, minHeight: 80)
            } else {
                VStack(alignment: .leading, spacing: 12) {
                    Text(descriptionFailed ? "We couldn't load the instructions. Your work and notes are still here." : "No instructions came through from Canvas for this assignment.")
                        .font(.callout).foregroundStyle(theme.secondaryInk)
                    HStack(spacing: 16) {
                        if descriptionFailed { Button("Try again") { Task { await loadDescription() } }.buttonStyle(.glass) }
                        if let url = item.url { Link("View in Canvas", destination: url).font(.callout.weight(.medium)) }
                    }
                }
                .card(18)
            }
        }
        .animation(.snappy, value: summary)
        .animation(.snappy, value: summarizing)
    }

    private func notesEditor(hint: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(hint).font(.footnote).foregroundStyle(theme.secondaryInk)
            TextField("What the teacher said, ideas, links", text: $notes, axis: .vertical)
                .font(.body)
                .lineLimit(3...30)
                .card(18)
            if notes != savedNotes { Text("Saving").font(.caption).foregroundStyle(theme.secondaryInk) }
        }
    }

    private var commentsPane: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let comments {
                if comments.isEmpty {
                    Text("No comments yet. Your teacher's feedback shows up here.").font(.callout).foregroundStyle(theme.secondaryInk).card(18)
                } else {
                    ForEach(comments, id: \.id) { c in
                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text(c.mine == true ? "You" : c.author ?? "Teacher").font(.subheadline.weight(.semibold))
                                Spacer()
                                if let d = ISO.date(c.createdAt) { Text(d, format: .relative(presentation: .named)).font(.caption).foregroundStyle(theme.secondaryInk) }
                            }
                            Text(c.body ?? "").font(.body).foregroundStyle(theme.ink).textSelection(.enabled)
                        }
                        .card(18)
                    }
                }
                if let url = item.url { Link("Reply on Canvas", destination: url).font(.callout.weight(.medium)).padding(.leading, 4) }
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 60)
            }
        }
        .task { if comments == nil { comments = await store.comments(item.rawId) } }
    }

    @ViewBuilder private var turnInCard: some View {
        if let a = assignment {
            if submitted {
                HStack(spacing: 14) {
                    Image(systemName: "checkmark.icloud").font(.title3).foregroundStyle(theme.success).frame(width: 32)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Turned in").font(.body.weight(.semibold))
                        let at = ISO.date(a.submittedAt)
                        Text((at.map { "Submitted \($0.formatted(.relative(presentation: .named)))" } ?? "Canvas has your submission") + ((a.late ?? false) ? " · late" : ""))
                            .font(.subheadline).foregroundStyle(theme.secondaryInk)
                    }
                    Spacer(minLength: 0)
                }
                .card(22)
            } else if a.excused == true {
                Text("Your teacher excused this assignment. You don't need to submit it.").font(.callout).foregroundStyle(theme.secondaryInk).card(22)
            } else if accepts {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Turn it in on Canvas").font(.body.weight(.semibold))
                    Text("\(item.how ?? "Canvas handles this submission.") It'll show as done here once you finish.")
                        .font(.subheadline).foregroundStyle(theme.secondaryInk)
                        .fixedSize(horizontal: false, vertical: true)
                    if let url = item.url {
                        Link(destination: url) { Label("Open in Canvas", systemImage: "arrow.up.right").frame(maxWidth: .infinity) }
                            .buttonStyle(.glass).controlSize(.large)
                    }
                }
                .card(22)
            }
        }
    }

    // MARK: Task: Notes, Steps, Links

    @ViewBuilder private var taskBody: some View {
        notesEditor(hint: "Details, what to bring. Only you can see these.")
        VStack(alignment: .leading, spacing: 8) {
            SectionTitle("Steps")
            VStack(spacing: 0) {
                let steps = task?.subtasks ?? []
                ForEach(Array(steps.enumerated()), id: \.element.id) { i, step in
                    if i > 0 { Hairline() }
                    HStack(spacing: 12) {
                        Button { setSteps(steps.map { $0.id == step.id ? Subtask(id: $0.id, title: $0.title, done: !$0.done, minutes: $0.minutes) : $0 }) } label: {
                            Image(systemName: step.done ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(step.done ? theme.accent : theme.secondaryInk)
                                .frame(width: 44, height: 44)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(step.done ? "Mark step not done" : "Mark step done")
                        Text(step.title).font(.body).strikethrough(step.done).foregroundStyle(step.done ? theme.secondaryInk : theme.ink)
                        Spacer(minLength: 0)
                        Button("Remove step", systemImage: "xmark") { setSteps(steps.filter { $0.id != step.id }) }
                            .labelStyle(.iconOnly).font(.footnote).foregroundStyle(theme.secondaryInk).frame(width: 44, height: 44)
                    }
                    .padding(.trailing, 4)
                }
                if !steps.isEmpty { Hairline() }
                HStack(spacing: 12) {
                    Image(systemName: "plus").foregroundStyle(theme.accent).frame(width: 44, height: 44)
                    TextField(steps.isEmpty ? "Add the first step" : "Add a step", text: $newStep)
                        .submitLabel(.done)
                        .onSubmit {
                            let t = newStep.trimmingCharacters(in: .whitespaces)
                            guard !t.isEmpty else { return }
                            setSteps(steps + [Subtask(id: shortID(), title: t, done: false)])
                            newStep = ""
                        }
                }
                .frame(minHeight: 52)
            }
            .card(22, padding: 0)
        }
        VStack(alignment: .leading, spacing: 8) {
            SectionTitle("Links")
            VStack(spacing: 0) {
                let links = task?.links ?? []
                ForEach(Array(links.enumerated()), id: \.element.id) { i, l in
                    if i > 0 { Hairline() }
                    HStack(spacing: 12) {
                        Image(systemName: "link").foregroundStyle(theme.accent).frame(width: 44, height: 44)
                        if let url = URL(string: l.url.contains("://") ? l.url : "https://\(l.url)") {
                            Link(l.title?.isEmpty == false ? l.title! : l.url, destination: url).lineLimit(1).foregroundStyle(theme.ink)
                        } else { Text(l.url).lineLimit(1) }
                        Spacer(minLength: 0)
                        Button("Remove link", systemImage: "xmark") { setLinks(links.filter { $0.id != l.id }) }
                            .labelStyle(.iconOnly).font(.footnote).foregroundStyle(theme.secondaryInk).frame(width: 44, height: 44)
                    }
                    .padding(.trailing, 4)
                }
                if !links.isEmpty { Hairline() }
                HStack(spacing: 12) {
                    Image(systemName: "plus").foregroundStyle(theme.accent).frame(width: 44, height: 44)
                    TextField("Paste a link", text: $newLink)
                        .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                        .submitLabel(.done)
                        .onSubmit {
                            let t = newLink.trimmingCharacters(in: .whitespaces)
                            guard !t.isEmpty else { return }
                            setLinks(links + [TaskLink(id: shortID(), url: t, title: nil)])
                            newLink = ""
                        }
                }
                .frame(minHeight: 52)
            }
            .card(22, padding: 0)
        }
    }

    // MARK: Details: priority, reminder, repeat, time, plan, points

    private var detailsCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionTitle("Details")
            VStack(spacing: 0) {
                Menu {
                    Picker("Priority", selection: Binding(get: { item.priority ?? "" }, set: { setPriority($0.isEmpty ? nil : $0) })) {
                        Text("None").tag("")
                        Label("Low", systemImage: "flag").tag("low")
                        Label("Medium", systemImage: "flag").tag("medium")
                        Label("High", systemImage: "flag.fill").tag("high")
                    }
                } label: {
                    PropRow(symbol: "flag", label: "Priority", value: item.priority.map { $0.capitalized } ?? "None", tone: item.priority == "high" ? theme.danger : nil, chevron: true)
                }
                .buttonStyle(.plain)
                Hairline()
                reminderRow
                if isTask {
                    Hairline()
                    Menu {
                        Picker("Repeat", selection: Binding(get: { task?.repeat ?? "" }, set: { v in save(task: ["repeat": v.isEmpty ? NSNull() : v]) { $0.repeat = v.isEmpty ? nil : v } })) {
                            Text("Never").tag("")
                            ForEach(Self.repeats, id: \.0) { Text($0.1).tag($0.0) }
                        }
                    } label: {
                        PropRow(symbol: "repeat", label: "Repeat", value: Self.repeats.first { $0.0 == task?.repeat }?.1 ?? "Never", chevron: true)
                    }
                    .buttonStyle(.plain)
                }
                Hairline()
                Menu {
                    Picker("Time it'll take", selection: Binding(get: { item.estimate ?? 0 }, set: { setEstimate($0 == 0 ? nil : $0) })) {
                        Text("Not set").tag(0)
                        ForEach(Self.estimates, id: \.self) { Text(formatMinutes($0)).tag($0) }
                    }
                } label: {
                    PropRow(symbol: "clock", label: "Time it'll take", value: item.estimate.map(formatMinutes) ?? "Not set", chevron: true)
                }
                .buttonStyle(.plain)
                if let a = assignment {
                    Hairline()
                    Menu {
                        Picker("Work on it", selection: Binding(get: { a.plannedFor ?? "" }, set: { setPlan($0.isEmpty ? nil : $0) })) {
                            Text("Not planned").tag("")
                            ForEach(planDays, id: \.self) { Text(planLabel($0)).tag($0) }
                        }
                    } label: {
                        PropRow(symbol: "calendar.badge.clock", label: "Work on it", value: a.plannedFor.map(planLabel) ?? "Not planned", chevron: true)
                    }
                    .buttonStyle(.plain)
                    if let how = item.how {
                        Hairline()
                        PropRow(symbol: "tray.and.arrow.up", label: "Turn in by", value: how)
                    }
                    if let score = a.score, let pts = a.pointsPossible, pts > 0 {
                        Hairline()
                        PropRow(symbol: "checkmark.seal", label: "Grade", value: "\(num(score)) of \(num(pts)) · \(a.grade ?? "\(Int((score / pts * 100).rounded()))%")", tone: theme.success)
                    }
                }
            }
            .card(22, padding: 0)
        }
    }

    private var reminderRow: some View {
        let options = reminderOptions
        let current = reminderAt
        let key = options.first { o in current.map { abs($0.timeIntervalSince(o.at)) < 60 } ?? false }?.id
        return Menu {
            Picker("Reminder", selection: Binding(get: { key ?? (current == nil ? "" : "custom") }, set: { k in
                if k.isEmpty { setReminder(nil) } else if let o = options.first(where: { $0.id == k }) { setReminder(o.at) }
            })) {
                Text("None").tag("")
                ForEach(options, id: \.id) { Text($0.label).tag($0.id) }
                if key == nil, let current { Text(fmt.dueShort(current)).tag("custom") }
            }
        } label: {
            PropRow(symbol: "bell", label: "Reminder", value: key.flatMap { k in options.first { $0.id == k }?.label } ?? current.map { fmt.dueShort($0) } ?? "None", chevron: true)
        }
        .buttonStyle(.plain)
    }

    // MARK: Toolbar: star and the menu

    @ToolbarContentBuilder private var toolbar: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button(item.starred ? "Unstar" : "Star", systemImage: item.starred ? "star.fill" : "star") { Task { await store.toggleStar(item) } }
                .tint(item.starred ? theme.warning : theme.ink)
                .sensoryFeedback(.selection, trigger: item.starred)
        }
        ToolbarItem(placement: .topBarTrailing) {
            Menu {
                Button("Ask Docket about this", systemImage: "sparkles") { router.sheet = .ask("Help me get started on “\(item.title)”") }
                ShareLink("Share", item: item.openURL, subject: Text(item.title), message: Text(item.title))
                if let url = item.url { Link(destination: url) { Label("Open in Canvas", systemImage: "arrow.up.right") } }
                if isTask {
                    Button("Duplicate", systemImage: "plus.square.on.square") { Task { await store.duplicateTask(item.rawId) } }
                    Divider()
                    Button("Delete", systemImage: "trash", role: .destructive) { confirmDelete = true }
                } else {
                    Divider()
                    Button("Hide from Today", systemImage: "eye.slash") { Task { await store.hide(item) }; dismiss() }
                }
            } label: { Label("More", systemImage: "ellipsis") }
        }
    }

    // MARK: Saving

    private func save(task json: [String: Any], _ local: @escaping (inout DocketTask) -> Void) {
        Task { await store.updateTask(item.rawId, json, local: local) }
    }

    private func save(assignment json: [String: Any], _ local: @escaping (inout Assignment) -> Void) {
        Task { await store.updateAssignment(item.rawId, json, local: local) }
    }

    private func flushNotes() {
        guard notes != savedNotes else { return }
        let value = notes
        savedNotes = value
        if isTask { save(task: ["description": value]) { $0.description = value } }
        else { save(assignment: ["personalNotes": value]) { $0.personalNotes = value } }
    }

    private func saveTitle() {
        let t = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard isTask, !t.isEmpty, t != task?.title else { if t.isEmpty { title = task?.title ?? "" }; return }
        save(task: ["title": t]) { $0.title = t }
    }

    private func setPriority(_ p: String?) {
        if isTask { save(task: ["priority": p ?? NSNull()]) { $0.priority = p } }
        else { save(assignment: ["priority": p ?? NSNull()]) { $0.priority = p } }
    }

    private func setEstimate(_ m: Int?) {
        if isTask { save(task: ["estimateMinutes": m ?? NSNull()]) { $0.estimateMinutes = m } }
        else { save(assignment: ["estimateMinutes": m ?? NSNull()]) { $0.estimateMinutes = m } }
    }

    private func setPlan(_ day: String?) { save(assignment: ["plannedFor": day ?? NSNull()]) { $0.plannedFor = day } }

    private func setReminder(_ at: Date?) {
        let v: Any = at.map(ISO.string) ?? NSNull()
        if isTask { save(task: ["reminderAt": v]) { $0.reminderAt = at.map(ISO.string) } }
        else { save(assignment: ["reminderAt": v]) { $0.reminderAt = at.map(ISO.string) } }
    }

    private func setSteps(_ steps: [Subtask]) {
        let json = steps.map { s -> [String: Any] in ["id": s.id, "title": s.title, "done": s.done, "minutes": s.minutes ?? NSNull()] }
        save(task: ["subtasks": json]) { $0.subtasks = steps }
    }

    private func setLinks(_ links: [TaskLink]) {
        let json = links.map { l -> [String: Any] in ["id": l.id, "url": l.url, "title": l.title ?? NSNull()] }
        save(task: ["links": json]) { $0.links = links }
    }

    private func loadDescription() async {
        loadingDescription = true
        descriptionFailed = false
        do {
            if let raw = try await store.description(item.rawId), !CanvasText.plain(raw).isEmpty {
                plainDescription = CanvasText.plain(raw)
                html = CanvasText.parse(raw)
            }
        } catch { descriptionFailed = true }
        loadingDescription = false
    }

    private func summarize() async {
        summarizing = true
        defer { summarizing = false }
        do { summary = try await store.summarize(item.rawId, description: plainDescription) }
        catch { store.error = error.localizedDescription }
    }

    // MARK: Options (the web's lists)

    static let estimates = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240]
    static let repeats = [("daily", "Every day"), ("weekdays", "Every weekday"), ("weekly", "Every week"), ("biweekly", "Every 2 weeks"), ("monthly", "Every month")]

    private var reminderAt: Date? { ISO.date(assignment?.reminderAt ?? task?.reminderAt) }

    /// reminderOptions (lib/task-reminders.ts): only times still ahead.
    private var reminderOptions: [(id: String, label: String, at: Date)] {
        let cal = store.calendar
        let now = Date.now
        var out: [(id: String, label: String, at: Date)] = []
        if let due = item.due {
            out.append(("due", "At due time", due))
            out.append(("hour", "1 hour before", due.addingTimeInterval(-3600)))
            if let morning = cal.date(bySettingHour: 8, minute: 0, second: 0, of: due), morning < due { out.append(("morning", "Morning of", morning)) }
            out.append(("day", "1 day before", cal.date(byAdding: .day, value: -1, to: due)!))
        }
        if cal.component(.hour, from: now) < 20, let t = cal.date(bySettingHour: 20, minute: 0, second: 0, of: now) { out.append(("tonight", "Tonight 8 PM", t)) }
        if let tm = cal.date(byAdding: .day, value: 1, to: now), let t = cal.date(bySettingHour: 8, minute: 0, second: 0, of: tm) { out.append(("tomorrow", "Tomorrow 8 AM", t)) }
        return out.filter { $0.at > now }
    }

    /// Tonight through the due day (a week at most, at least tomorrow).
    private var planDays: [String] {
        let cal = store.calendar
        let today = cal.startOfDay(for: .now)
        let dueDay = item.due.map { cal.startOfDay(for: $0) }
        let last = dueDay.map { $0 > today ? min($0, cal.date(byAdding: .day, value: 6, to: today)!) : cal.date(byAdding: .day, value: 1, to: today)! } ?? cal.date(byAdding: .day, value: 1, to: today)!
        var out: [String] = []
        var d = today
        while d <= last { out.append(fmt.key(d)); d = cal.date(byAdding: .day, value: 1, to: d)! }
        return out
    }

    /// planDayLabel (lib/plan.ts): Tonight, Tomorrow, weekday, or the date.
    private func planLabel(_ key: String) -> String {
        let cal = store.calendar
        let p = key.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3, let d = cal.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) else { return key }
        let n = cal.dateComponents([.day], from: cal.startOfDay(for: .now), to: d).day ?? 0
        if n == 0 { return "Tonight" }
        if n == 1 { return "Tomorrow" }
        if n > 1 && n < 7 { return fmt.weekday(d) }
        return n < 0 ? "\(fmt.monthDay(d)) (past)" : fmt.monthDay(d)
    }

    private func num(_ v: Double) -> String { v.rounded() == v ? String(Int(v)) : String(format: "%.1f", v) }
    private func shortID() -> String { String(UUID().uuidString.prefix(8)).lowercased() }
}

// MARK: Pieces

/// One property: symbol and label on the left, value on the right (17pt).
private struct PropRow: View {
    let symbol: String
    let label: String
    let value: String
    var tone: Color? = nil
    var dot: String? = nil
    var chevron = false
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: symbol).font(.body).foregroundStyle(theme.secondaryInk).frame(width: 24)
            Text(label).foregroundStyle(theme.ink).lineLimit(1).layoutPriority(1)
            Spacer(minLength: 8)
            if let dot { Circle().fill(Color(hex: dot, fallback: theme.accent)).frame(width: 8, height: 8) }
            Text(value)
                .foregroundStyle(tone ?? theme.secondaryInk)
                .fontWeight(tone == nil ? .regular : .semibold)
                .lineLimit(1)
                .truncationMode(.tail)
            if chevron { Image(systemName: "chevron.up.chevron.down").font(.caption.weight(.semibold)).foregroundStyle(theme.secondaryInk.opacity(0.8)) }
        }
        .font(.body)
        .padding(.horizontal, 16)
        .frame(minHeight: 52)
        .contentShape(.rect)
    }
}

private struct Hairline: View {
    @Environment(\.theme) private var theme
    var body: some View { Rectangle().fill(theme.ink.opacity(0.09)).frame(height: 0.5).padding(.leading, 52) }
}

/// The check that springs and draws, as in rows (the shared check-off look).
private struct DoneGlyph: View {
    let done: Bool
    let tint: Color
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            Circle().strokeBorder(done ? tint : theme.secondaryInk.opacity(0.75), lineWidth: 1.75)
            Circle().fill(tint).scaleEffect(done ? 1 : 0.01).opacity(done ? 1 : 0)
            Image(systemName: "checkmark").font(.system(size: 12, weight: .bold)).foregroundStyle(.white)
                .scaleEffect(done ? 1 : 0.4).opacity(done ? 1 : 0)
        }
        .frame(width: 24, height: 24)
        .animation(reduceMotion ? .easeOut(duration: 0.15) : .spring(duration: 0.4, bounce: 0.45), value: done)
    }
}

/// Planned, Working on it, Turned in, Graded (detail/journey.tsx).
struct Journey: View {
    struct Step: Hashable { let label: String; let done: Bool }
    let steps: [Step]
    let color: Color
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(alignment: .top, spacing: 6) {
            ForEach(steps, id: \.label) { s in
                VStack(alignment: .leading, spacing: 6) {
                    Capsule().fill(s.done ? color : theme.ink.opacity(0.1)).frame(height: 4)
                    Text(s.label)
                        .font(.caption.weight(s.done ? .semibold : .regular))
                        .foregroundStyle(s.done ? theme.ink : theme.secondaryInk)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Due: quick dates, then the graphical date and time picker (native sheet).
struct DuePicker: View {
    let calendar: Calendar
    let onSave: (Date?) -> Void
    @State private var date: Date
    @State private var hasDate: Bool
    @Environment(\.dismiss) private var dismiss

    init(due: Date?, calendar: Calendar, onSave: @escaping (Date?) -> Void) {
        self.calendar = calendar
        self.onSave = onSave
        let fallback = calendar.date(bySettingHour: 23, minute: 59, second: 0, of: .now) ?? .now
        _date = State(initialValue: due ?? fallback)
        _hasDate = State(initialValue: due != nil)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack(spacing: 8) {
                        quick("Today", 0)
                        quick("Tomorrow", 1)
                        quick("Weekend", weekendOffset)
                        quick("Next week", nextWeekOffset)
                    }
                    .listRowInsets(EdgeInsets(top: 12, leading: 12, bottom: 12, trailing: 12))
                }
                Section {
                    DatePicker("Due", selection: Binding(get: { date }, set: { date = $0; hasDate = true }), displayedComponents: [.date, .hourAndMinute])
                        .datePickerStyle(.graphical)
                        .environment(\.timeZone, calendar.timeZone)
                }
                if hasDate {
                    Section { Button("Clear due date", role: .destructive) { onSave(nil); dismiss() } }
                }
            }
            .navigationTitle("Due")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel", systemImage: "xmark") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Done", systemImage: "checkmark") { onSave(date); dismiss() }.buttonStyle(.glassProminent) }
            }
        }
        .presentationDetents([.large])
    }

    private var weekendOffset: Int {
        let wd = calendar.component(.weekday, from: .now)
        return wd == 7 ? 7 : (7 - wd)
    }

    /// Days until next Monday.
    private var nextWeekOffset: Int {
        let n = (2 - calendar.component(.weekday, from: .now) + 7) % 7
        return n == 0 ? 7 : n
    }

    private func quick(_ title: String, _ days: Int) -> some View {
        Button {
            let d = calendar.date(byAdding: .day, value: days, to: calendar.startOfDay(for: .now))!
            date = calendar.date(bySettingHour: days == 0 || days == 1 ? 23 : (title == "Weekend" ? 12 : 9), minute: days == 0 || days == 1 ? 59 : 0, second: 0, of: d) ?? d
            hasDate = true
        } label: {
            Text(title).font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.75)
                .frame(maxWidth: .infinity, minHeight: 36)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.capsule)
    }
}
