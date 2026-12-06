import SwiftUI

/// New task, ported from the web's quick add (app-shell/quick-add-dialog.tsx):
/// one focused field where "essay due friday 5pm high priority" lifts the date
/// and priority out into chips as you type (the web's parse-task.ts, run as-is),
/// then date chips, class chips and the grouped options. Add sits in the top
/// toolbar so the keyboard never covers it.
struct NewTaskSheet: View {
    var initial = ""

    private enum Field: Hashable { case title, notes, step, link }
    private enum Repeats: String, CaseIterable { case daily, weekdays, weekly, biweekly, monthly
        /// REPEAT_LABEL (lib/task-repeat.ts).
        var label: String {
            switch self {
            case .daily: "Every day"
            case .weekdays: "Every weekday"
            case .weekly: "Every week"
            case .biweekly: "Every 2 weeks"
            case .monthly: "Every month"
            }
        }
    }
    private struct Reminder: Identifiable, Hashable { let id: String; let label: String; let at: Date }

    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.theme) private var theme
    @FocusState private var focus: Field?

    @State private var text = ""
    /// nil follows what was typed; .some(nil) is explicitly no date.
    @State private var dueOverride: Date??
    @State private var priorityOverride: String??
    @State private var courseId: String?
    @State private var reminderKey: String?
    @State private var repeats: Repeats?
    @State private var notes = ""
    @State private var steps: [String] = []
    @State private var step = ""
    @State private var links: [String] = []
    @State private var link = ""
    @State private var busy = false
    @State private var message: String?

    private var tz: TimeZone { store.calendar.timeZone }
    private var parsed: WebLogic.Parsed { WebLogic.parseTask(text, timeZone: tz) }
    private var due: Date? { dueOverride ?? parsed.dueDate }
    private var priority: String? { priorityOverride ?? parsed.priority }
    private var title: String { (parsed.title.isEmpty ? text : parsed.title).trimmingCharacters(in: .whitespacesAndNewlines) }
    private var course: Course? { store.courses.first { $0.id == courseId } }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    VStack(alignment: .leading, spacing: 10) {
                        TextField("Enter task here", text: $text, axis: .vertical)
                            .font(.title2.weight(.semibold))
                            .foregroundStyle(theme.ink)
                            .focused($focus, equals: .title)
                            .submitLabel(.done)
                            .onSubmit(add)
                            .padding(.horizontal, 20)
                            .padding(.vertical, 16)
                            .glassEffect(.regular, in: .rect(cornerRadius: 22, style: .continuous))
                        lifted
                    }
                    .padding(.horizontal, 20)

                    chips {
                        ForEach(presets, id: \.0) { p in
                            Chip(label: p.0, symbol: p.1, on: due.map { store.calendar.isDate($0, inSameDayAs: p.2) } ?? false) {
                                withAnimation(.snappy) { dueOverride = .some(p.2) }
                            }
                        }
                        if let due {
                            DatePicker("Due", selection: Binding(get: { due }, set: { dueOverride = .some($0) }))
                                .labelsHidden()
                                .environment(\.timeZone, tz)
                                .transition(.scale(scale: 0.8).combined(with: .opacity))
                        }
                    }

                    if !store.courses.isEmpty {
                        chips {
                            ForEach(store.courses) { c in
                                Chip(label: className(c), on: courseId == c.id, color: c.color) {
                                    withAnimation(.snappy) { courseId = courseId == c.id ? nil : c.id }
                                }
                            }
                        }
                    }

                    options.padding(.horizontal, 20)
                }
                .padding(.top, 8)
                .padding(.bottom, 32)
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(action: add) {
                        Text("Add").fontWeight(.semibold)
                    }
                    .buttonStyle(.glassProminent)
                    .disabled(title.isEmpty || busy)
                    .accessibilityLabel("Add task")
                }
            }
            .alert("Couldn't add that task", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
                Button("OK") {}
            } message: { Text(message ?? "") }
            .defaultFocus($focus, .title)
            .task {
                if text.isEmpty { text = initial }
                try? await Task.sleep(for: .milliseconds(300))
                focus = .title
            }
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .interactiveDismissDisabled(!title.isEmpty)
        .sensoryFeedback(.selection, trigger: [courseId ?? "", due?.description ?? "", priority ?? ""])
    }

    /// What lifted out of the title (or what was picked), each with an x.
    @ViewBuilder private var lifted: some View {
        let any = due != nil || priority != nil || course != nil || reminderKey != nil || repeats != nil
        if any {
            ScrollView(.horizontal) {
                HStack(spacing: 6) {
                    if let due { LiftedChip(text: WebLogic.describeDue(due, timeZone: tz), symbol: "calendar", tint: theme.accent) { dueOverride = .some(nil) } }
                    if let priority { LiftedChip(text: "\(priority.capitalized) priority", symbol: "flag.fill", tint: priority == "high" ? theme.danger : priority == "medium" ? theme.warning : theme.accent) { priorityOverride = .some(nil) } }
                    if let course { LiftedChip(text: className(course), dot: course.color, tint: Color(hex: course.color, fallback: theme.accent)) { courseId = nil } }
                    if let r = reminders.first(where: { $0.id == reminderKey }) { LiftedChip(text: r.label, symbol: "bell", tint: theme.secondaryInk) { reminderKey = nil } }
                    if let repeats { LiftedChip(text: repeats.label, symbol: "repeat", tint: theme.secondaryInk) { self.repeats = nil } }
                }
                .padding(.horizontal, 4)
            }
            .scrollIndicators(.hidden)
            .transition(.opacity)
        } else if text.isEmpty {
            Text("Try “essay due friday 5pm high priority”")
                .font(.footnote).foregroundStyle(theme.secondaryInk)
                .padding(.horizontal, 6)
        }
    }

    /// Today, Tomorrow, Weekend, Next week (presetDates).
    private var presets: [(String, String, Date)] {
        let cal = store.calendar
        let today = cal.startOfDay(for: .now)
        func eod(_ d: Date) -> Date { cal.date(bySettingHour: 23, minute: 59, second: 0, of: d)! }
        let weekday = cal.component(.weekday, from: today) // 1 Sun ... 7 Sat
        let toSat = weekday == 7 || weekday == 1 ? 0 : 7 - weekday
        let nextMonday = cal.date(byAdding: .day, value: 7, to: cal.dateInterval(of: .weekOfYear, for: today)!.start)!
        return [
            ("Today", "sun.max", eod(today)),
            ("Tomorrow", "sunrise", eod(cal.date(byAdding: .day, value: 1, to: today)!)),
            ("Weekend", "calendar", eod(cal.date(byAdding: .day, value: toSat, to: today)!)),
            ("Next week", "calendar.badge.clock", cal.date(bySettingHour: 9, minute: 0, second: 0, of: nextMonday)!),
        ]
    }

    /// reminderOptions (lib/task-reminders.ts).
    private var reminders: [Reminder] {
        let cal = store.calendar, now = Date.now
        var out: [Reminder] = []
        if let due {
            out.append(Reminder(id: "due", label: "At due time", at: due))
            out.append(Reminder(id: "hour", label: "1 hour before", at: due.addingTimeInterval(-3600)))
            let morning = cal.date(bySettingHour: 8, minute: 0, second: 0, of: due)!
            if morning < due { out.append(Reminder(id: "morning", label: "Morning of", at: morning)) }
            out.append(Reminder(id: "day", label: "1 day before", at: cal.date(byAdding: .day, value: -1, to: due)!))
        }
        if cal.component(.hour, from: now) < 20 { out.append(Reminder(id: "tonight", label: "Tonight 8 PM", at: cal.date(bySettingHour: 20, minute: 0, second: 0, of: now)!)) }
        out.append(Reminder(id: "tomorrow", label: "Tomorrow 8 AM", at: cal.date(bySettingHour: 8, minute: 0, second: 0, of: cal.date(byAdding: .day, value: 1, to: now)!)!))
        return out.filter { $0.at > now }
    }

    // MARK: Grouped options

    private var options: some View {
        VStack(spacing: 0) {
            option("Priority", "flag") {
                Picker("Priority", selection: Binding(get: { priority ?? "none" }, set: { priorityOverride = .some($0 == "none" ? nil : $0) })) {
                    Text("No priority").tag("none")
                    Text("High").tag("high")
                    Text("Medium").tag("medium")
                    Text("Low").tag("low")
                }
            }
            divider
            option("Reminder", "bell") {
                Picker("Reminder", selection: $reminderKey) {
                    Text("None").tag(String?.none)
                    ForEach(reminders) { Text($0.label).tag(Optional($0.id)) }
                }
            }
            divider
            option("Repeat", "repeat") {
                Picker("Repeat", selection: $repeats) {
                    Text("Doesn't repeat").tag(Repeats?.none)
                    ForEach(Repeats.allCases, id: \.self) { Text($0.label).tag(Optional($0)) }
                }
            }
            divider
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: "text.alignleft").foregroundStyle(theme.secondaryInk).frame(width: 22)
                TextField("Notes, instructions, what to bring", text: $notes, axis: .vertical)
                    .lineLimit(1...6)
                    .focused($focus, equals: .notes)
            }
            .padding(.vertical, 12)
            divider
            VStack(alignment: .leading, spacing: 6) {
                ForEach(Array(steps.enumerated()), id: \.offset) { i, s in removable(s, "circle") { steps.remove(at: i) } }
                HStack(spacing: 12) {
                    Image(systemName: "list.bullet").foregroundStyle(theme.secondaryInk).frame(width: 22)
                    TextField(steps.isEmpty ? "Break it into steps, Return after each" : "Add another step", text: $step)
                        .focused($focus, equals: .step)
                        .submitLabel(.next)
                        .onSubmit(addStep)
                }
            }
            .padding(.vertical, 12)
            divider
            VStack(alignment: .leading, spacing: 6) {
                ForEach(Array(links.enumerated()), id: \.offset) { i, l in removable(l, "link") { links.remove(at: i) } }
                HStack(spacing: 12) {
                    Image(systemName: "link").foregroundStyle(theme.secondaryInk).frame(width: 22)
                    TextField("Paste a link", text: $link)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focus, equals: .link)
                        .onSubmit(addLink)
                }
            }
            .padding(.vertical, 12)
        }
        .font(.body)
        .foregroundStyle(theme.ink)
        .padding(.horizontal, 16)
        .glassEffect(.regular, in: .rect(cornerRadius: 22, style: .continuous))
    }

    private var divider: some View { Rectangle().fill(theme.ink.opacity(0.08)).frame(height: 0.5).padding(.leading, 34) }

    private func option<C: View>(_ title: String, _ symbol: String, @ViewBuilder _ control: () -> C) -> some View {
        LabeledContent {
            control().labelsHidden().pickerStyle(.menu).tint(theme.secondaryInk)
        } label: {
            Label { Text(title) } icon: { Image(systemName: symbol).foregroundStyle(theme.secondaryInk) }
        }
        .padding(.vertical, 4)
    }

    private func removable(_ text: String, _ symbol: String, remove: @escaping () -> Void) -> some View {
        HStack(spacing: 12) {
            Image(systemName: symbol).foregroundStyle(theme.secondaryInk).frame(width: 22)
            Text(text).lineLimit(1)
            Spacer()
            Button("Remove", systemImage: "xmark.circle.fill", action: remove).labelStyle(.iconOnly).foregroundStyle(theme.secondaryInk).buttonStyle(.borderless)
        }
    }

    private func chips<C: View>(@ViewBuilder _ content: () -> C) -> some View {
        ScrollView(.horizontal) {
            GlassEffectContainer(spacing: 8) {
                HStack(spacing: 8, content: content)
            }
        }
        .contentMargins(.horizontal, 20, for: .scrollContent)
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
    }

    private func addStep() {
        let v = step.trimmingCharacters(in: .whitespaces)
        guard !v.isEmpty else { return }
        steps.append(v)
        step = ""
        focus = .step
    }

    private func addLink() {
        var v = link.trimmingCharacters(in: .whitespaces)
        guard !v.isEmpty else { return }
        if !v.lowercased().hasPrefix("http") { v = "https://" + v }
        guard URL(string: v)?.host()?.contains(".") == true else { message = "That doesn't look like a link. Paste a web address that starts with https://"; return }
        links.append(v)
        link = ""
    }

    private func add() {
        guard !title.isEmpty, !busy else { return }
        addStep()
        if !link.isEmpty { addLink() }
        busy = true
        func id() -> String { String(UUID().uuidString.prefix(8)).lowercased() }
        let body: [String: Any] = [
            "title": title,
            "description": notes.trimmingCharacters(in: .whitespaces).isEmpty ? NSNull() : notes,
            "dueAt": due.map(ISO.string) ?? NSNull(),
            "priority": priority ?? NSNull(),
            "courseId": courseId ?? NSNull(),
            "subtasks": steps.map { ["id": id(), "title": $0, "done": false] as [String: Any] },
            "links": links.map { ["id": id(), "url": $0, "title": NSNull()] as [String: Any] },
            "reminderAt": reminders.first { $0.id == reminderKey }.map { ISO.string($0.at) } ?? NSNull(),
            "repeat": repeats?.rawValue ?? NSNull(),
        ]
        Task {
            defer { busy = false }
            do {
                try await store.addTask(body)
                dismiss()
            } catch {
                message = error.localizedDescription
            }
        }
    }
}

/// A glass capsule; the picked one is prominent in the accent.
private struct Chip: View {
    let label: String
    var symbol: String?
    let on: Bool
    var color: String?
    let action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        let button = Button(action: action) {
            HStack(spacing: 6) {
                if let color { Circle().fill(Color(hex: color)).frame(width: 8, height: 8) }
                if let symbol { Image(systemName: symbol) }
                Text(label).lineLimit(1)
            }
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(on ? theme.onAccent : theme.ink)
            .frame(minHeight: 28)
        }
        .accessibilityAddTraits(on ? .isSelected : [])
        if on { button.buttonStyle(.glassProminent) } else { button.buttonStyle(.glass) }
    }
}

/// A chip for what lifted out of the title, tinted, with an x to clear it.
private struct LiftedChip: View {
    let text: String
    var symbol: String?
    var dot: String?
    let tint: Color
    let clear: () -> Void

    var body: some View {
        HStack(spacing: 5) {
            if let dot { Circle().fill(Color(hex: dot)).frame(width: 7, height: 7) }
            if let symbol { Image(systemName: symbol).font(.caption) }
            Text(text).font(.footnote.weight(.semibold))
            Button("Remove", systemImage: "xmark", action: clear).labelStyle(.iconOnly).font(.caption2.weight(.bold)).buttonStyle(.plain).opacity(0.7)
        }
        .foregroundStyle(tint)
        .padding(.horizontal, 10).padding(.vertical, 6)
        .background(tint.opacity(0.12), in: .capsule)
    }
}
