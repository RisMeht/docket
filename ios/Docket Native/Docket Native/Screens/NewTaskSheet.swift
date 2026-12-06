import SwiftUI

/// New task, ported from the web's quick add (app-shell/quick-add-dialog.tsx):
/// one focused field where "essay due friday 5pm high priority" fills the Due
/// and Priority rows live as you type (the web's parse-task.ts, run as-is),
/// then native rows: quick due buttons, Due, Class, Priority, Reminder,
/// Repeat and Notes. Add sits in the top toolbar so the keyboard never covers it.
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
    @State private var picking = false

    private var tz: TimeZone { store.calendar.timeZone }
    private var parsed: WebLogic.Parsed { WebLogic.parseTask(text, timeZone: tz) }
    private var due: Date? { dueOverride ?? parsed.dueDate }
    private var priority: String? { priorityOverride ?? parsed.priority }
    private var title: String { (parsed.title.isEmpty ? text : parsed.title).trimmingCharacters(in: .whitespacesAndNewlines) }
    private var course: Course? { store.courses.first { $0.id == courseId } }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Enter task here", text: $text, axis: .vertical)
                        .font(.title3.weight(.semibold))
                        .lineLimit(1...4)
                        .focused($focus, equals: .title)
                        .submitLabel(.done)
                        .onSubmit { focus = nil }
                        // A vertical field turns Return into a new line; here
                        // Return only puts the keyboard away, so Due, Class and
                        // the rest can still be set. Only Add saves (Notes keeps new lines).
                        .onChange(of: text) { _, new in
                            guard new.contains(where: \.isNewline) else { return }
                            text = new.split(whereSeparator: \.isNewline).joined(separator: " ")
                            focus = nil
                        }
                        .padding(.vertical, 6)
                } footer: {
                    if text.isEmpty { Text("Try “essay due friday 5pm high priority”") }
                }
                .listRowBackground(rowFill)

                Section {
                    Button { picking = true } label: {
                        LabeledContent {
                            Text(due.map { Formats(store.calendar).dueShort($0) } ?? "None")
                                .foregroundStyle(due == nil ? .secondary : theme.accent)
                                .contentTransition(.numericText())
                        } label: {
                            Label { Text("Due").foregroundStyle(Color.primary) } icon: { Image(systemName: "calendar") }
                        }
                    }
                    .accessibilityHint("Opens the date and time picker")
                    classRow
                } header: {
                    // The quick due buttons sit right above the Due row.
                    QuickDates(presets: presets, due: due, calendar: store.calendar) { date in
                        if let date { dueOverride = .some(date) } else { picking = true }
                    }
                    .textCase(nil)
                    .padding(.horizontal, -16)
                    .padding(.bottom, 12)
                }
                .listRowBackground(rowFill)

                Section {
                    Picker(selection: Binding(get: { priority ?? "none" }, set: { priorityOverride = .some($0 == "none" ? nil : $0) })) {
                        Text("None").tag("none")
                        Text("High").tag("high")
                        Text("Medium").tag("medium")
                        Text("Low").tag("low")
                    } label: { Label("Priority", systemImage: "flag") }
                    Picker(selection: $reminderKey) {
                        Text("None").tag(String?.none)
                        ForEach(reminders) { Text($0.label).tag(Optional($0.id)) }
                    } label: { Label("Reminder", systemImage: "bell") }
                    Picker(selection: $repeats) {
                        Text("Never").tag(Repeats?.none)
                        ForEach(Repeats.allCases, id: \.self) { Text($0.label).tag(Optional($0)) }
                    } label: { Label("Repeat", systemImage: "repeat") }
                }
                .pickerStyle(.menu)
                .listRowBackground(rowFill)

                Section {
                    TextField("Notes, instructions, what to bring", text: $notes, axis: .vertical)
                        .lineLimit(2...6)
                        .focused($focus, equals: .notes)
                    ForEach(Array(steps.enumerated()), id: \.offset) { i, s in removable(s, "circle") { steps.remove(at: i) } }
                    HStack(spacing: 12) {
                        Image(systemName: "list.bullet").foregroundStyle(.secondary).frame(width: 22)
                        TextField(steps.isEmpty ? "Break it into steps" : "Add another step", text: $step)
                            .focused($focus, equals: .step)
                            .submitLabel(.next)
                            .onSubmit(addStep)
                    }
                    ForEach(Array(links.enumerated()), id: \.offset) { i, l in removable(l, "link") { links.remove(at: i) } }
                    HStack(spacing: 12) {
                        Image(systemName: "link").foregroundStyle(.secondary).frame(width: 22)
                        TextField("Paste a link", text: $link)
                            .keyboardType(.URL)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .focused($focus, equals: .link)
                            .onSubmit(addLink)
                    }
                } header: {
                    Text("Notes")
                }
                .listRowBackground(rowFill)
            }
            .scrollContentBackground(.hidden)
            // One rhythm: 16pt between every group, hint and chips included.
            .listSectionSpacing(16)
            .scrollDismissesKeyboard(.interactively)
            .navigationTitle("New task")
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
            .sheet(isPresented: $picking) {
                DueSheet(
                    date: Binding(get: { due ?? presets[0].2 }, set: { dueOverride = .some($0) }),
                    clear: { dueOverride = .some(nil) },
                    timeZone: tz
                )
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

    /// Inset grouped rows on the sheet's glass: a soft fill, not a solid card.
    private var rowFill: Color { theme.scheme == .dark ? .white.opacity(0.08) : .black.opacity(0.045) }

    /// Class: a native menu; the row shows the class with its color dot.
    private var classRow: some View {
        Menu {
            Picker("Class", selection: $courseId) {
                Text("None").tag(String?.none)
                ForEach(store.courses) { c in
                    Label { Text(className(c)) } icon: { Image(uiImage: ColorDot.image(c.color)) }
                        .tag(Optional(c.id))
                }
            }
        } label: {
            LabeledContent {
                HStack(spacing: 6) {
                    if let course {
                        Circle().fill(Color(hex: course.color, fallback: theme.accent)).frame(width: 9, height: 9)
                        Text(className(course)).lineLimit(1)
                    } else {
                        Text("None")
                    }
                    Image(systemName: "chevron.up.chevron.down").font(.footnote.weight(.medium))
                }
                .foregroundStyle(theme.accent)
            } label: {
                Label { Text("Class").foregroundStyle(Color.primary) } icon: { Image(systemName: "book") }
            }
        }
        .disabled(store.courses.isEmpty)
    }

    /// Today, Tomorrow, This weekend (or Custom) at 11:59 PM.
    private var presets: [(String, String, Date)] {
        let cal = store.calendar
        let today = cal.startOfDay(for: .now)
        func eod(_ d: Date) -> Date { cal.date(bySettingHour: 23, minute: 59, second: 0, of: d)! }
        let weekday = cal.component(.weekday, from: today) // 1 Sun ... 7 Sat
        // Saturday means Sunday (today is already "Today"); Sunday means today.
        let toWeekend = weekday == 7 ? 1 : weekday == 1 ? 0 : 7 - weekday
        return [
            ("Today", "sun.max", eod(today)),
            ("Tomorrow", "sunrise", eod(cal.date(byAdding: .day, value: 1, to: today)!)),
            ("This weekend", "beach.umbrella", eod(cal.date(byAdding: .day, value: toWeekend, to: today)!)),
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

    private func removable(_ text: String, _ symbol: String, remove: @escaping () -> Void) -> some View {
        HStack(spacing: 12) {
            Image(systemName: symbol).foregroundStyle(.secondary).frame(width: 22)
            Text(text).lineLimit(1)
            Spacer()
            Button("Remove", systemImage: "xmark.circle.fill", action: remove).labelStyle(.iconOnly).foregroundStyle(.secondary).buttonStyle(.borderless)
        }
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
                focus = nil
                dismiss()
            } catch {
                message = error.localizedDescription
            }
        }
    }
}

/// Four quick due buttons in one row that never scrolls: Today, Tomorrow,
/// This weekend, Custom. The one matching the due day is filled.
private struct QuickDates: View {
    let presets: [(String, String, Date)]
    let due: Date?
    let calendar: Calendar
    /// A preset's date, or nil for Custom.
    let pick: (Date?) -> Void

    var body: some View {
        let matched = presets.firstIndex { p in due.map { calendar.isDate($0, inSameDayAs: p.2) } ?? false }
        ViewThatFits(in: .horizontal) {
            row(matched, font: .subheadline.weight(.semibold), pad: 12)
            row(matched, font: .subheadline.weight(.semibold), pad: 8)
            row(matched, font: .footnote.weight(.semibold), pad: 7)
            row(matched, font: .caption.weight(.semibold), pad: 5)
        }
    }

    private func row(_ matched: Int?, font: Font, pad: CGFloat) -> some View {
        HStack(spacing: 6) {
            ForEach(Array(presets.enumerated()), id: \.offset) { i, p in
                button(p.0, on: matched == i, font: font, pad: pad) { pick(p.2) }
            }
            button("Custom", on: due != nil && matched == nil, font: font, pad: pad) { pick(nil) }
        }
    }

    private func button(_ title: String, on: Bool, font: Font, pad: CGFloat, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(font)
                .lineLimit(1)
                .fixedSize()
                .foregroundStyle(on ? Color.white : Color.primary)
                .padding(.horizontal, pad)
                .frame(maxWidth: .infinity, minHeight: 36)
                .background(on ? AnyShapeStyle(Color.accentColor) : AnyShapeStyle(.fill.tertiary), in: .capsule)
                .contentShape(.capsule)
        }
        .buttonStyle(.borderless)
        .accessibilityAddTraits(on ? .isSelected : [])
        .animation(.snappy(duration: 0.2), value: on)
    }
}

/// The custom due date: the native graphical calendar with time.
private struct DueSheet: View {
    @Binding var date: Date
    let clear: () -> Void
    let timeZone: TimeZone
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                DatePicker("Due", selection: $date, displayedComponents: [.date, .hourAndMinute])
                    .datePickerStyle(.graphical)
                    .environment(\.timeZone, timeZone)
                    .padding(.horizontal, 16)
            }
            .scrollBounceBehavior(.basedOnSize)
            .navigationTitle("Due date")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("No date") { clear(); dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() }.fontWeight(.semibold) }
            }
        }
        .presentationDetents([.fraction(0.75), .large])
        .presentationDragIndicator(.visible)
    }
}

/// Class color dots for menus, drawn once per color and cached. Menus keep an
/// image's own colors only when it is rendered as original.
enum ColorDot {
    private static var cache: [String: UIImage] = [:]

    static func image(_ hex: String?) -> UIImage {
        let key = hex ?? "none"
        if let hit = cache[key] { return hit }
        let color = UIColor(Color(hex: hex, fallback: .gray))
        let img = UIGraphicsImageRenderer(size: CGSize(width: 12, height: 12)).image { ctx in
            color.setFill()
            ctx.cgContext.fillEllipse(in: CGRect(x: 1, y: 1, width: 10, height: 10))
        }.withRenderingMode(.alwaysOriginal)
        cache[key] = img
        return img
    }
}
