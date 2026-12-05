import SwiftUI

/// New task: title first, date and class chips, grouped options, one Add button.
struct NewTaskSheet: View {
    private enum When: String, CaseIterable { case today = "Today", tomorrow = "Tomorrow", week = "Next week", none = "No date" }
    private enum Reminder: String, CaseIterable { case none = "None", due = "At due time", hour = "1 hour before", day = "1 day before" }
    private enum Repeats: String, CaseIterable { case never = "Never", daily = "Daily", weekdays = "Weekdays", weekly = "Weekly", biweekly = "Every 2 weeks", monthly = "Monthly" }
    private enum Field: Hashable { case title, notes, step, link }

    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.theme) private var theme
    @Environment(\.colorScheme) private var scheme
    @FocusState private var focus: Field?

    @State private var title = ""
    @State private var notes = ""
    @State private var due: Date?
    @State private var courseId: String?
    @State private var priority = "none"
    @State private var starred = false
    @State private var listId: String?
    @State private var repeats = Repeats.never
    @State private var estimate = 0
    @State private var reminder = Reminder.none
    @State private var steps: [String] = []
    @State private var step = ""
    @State private var links: [String] = []
    @State private var link = ""
    @State private var newList = false
    @State private var listName = ""
    @State private var busy = false
    @State private var message: String?

    private var trimmed: String { title.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("What do you need to do?", text: $title, axis: .vertical)
                        .font(.title2.bold())
                        .focused($focus, equals: .title)
                    TextField("Notes", text: $notes, axis: .vertical)
                        .lineLimit(2...6)
                        .focused($focus, equals: .notes)
                }

                Section("When") {
                    chips {
                        ForEach(When.allCases, id: \.self) { w in
                            Chip(label: w.rawValue, on: isOn(w)) { due = date(for: w) }
                        }
                    }
                    if due != nil {
                        DatePicker("Due", selection: Binding(get: { due ?? .now }, set: { due = $0 }))
                            .environment(\.timeZone, store.calendar.timeZone)
                    }
                }

                Section("Class") {
                    chips {
                        Chip(label: "No class", on: courseId == nil) { courseId = nil }
                        ForEach(store.courses) { c in
                            Chip(label: className(c), on: courseId == c.id, color: c.color) { courseId = c.id }
                        }
                    }
                }

                Section("Details") {
                    Picker("Priority", systemImage: "flag", selection: $priority) {
                        Text("None").tag("none")
                        Text("High").tag("high")
                        Text("Medium").tag("medium")
                        Text("Low").tag("low")
                    }
                    Toggle("Star", systemImage: "star", isOn: $starred)
                    Picker("List", systemImage: "list.bullet", selection: $listId) {
                        Text("None").tag(String?.none)
                        ForEach(store.snap.lists) { Text($0.name).tag(Optional($0.id)) }
                    }
                    Button("New list", systemImage: "plus") { newList = true }
                    if due != nil {
                        Picker("Repeat", systemImage: "repeat", selection: $repeats) {
                            ForEach(Repeats.allCases, id: \.self) { Text($0.rawValue).tag($0) }
                        }
                    }
                    Picker("Time it takes", systemImage: "hourglass", selection: $estimate) {
                        Text("None").tag(0)
                        ForEach([15, 30, 45, 60, 90, 120, 180], id: \.self) { Text(formatMinutes($0)).tag($0) }
                    }
                    if due != nil {
                        Picker("Reminder", systemImage: "bell", selection: $reminder) {
                            ForEach(Reminder.allCases, id: \.self) { Text($0.rawValue).tag($0) }
                        }
                    }
                }

                Section("Steps") {
                    ForEach(Array(steps.enumerated()), id: \.offset) { Label($0.element, systemImage: "circle") }
                        .onDelete { steps.remove(atOffsets: $0) }
                    TextField("Add a step", text: $step)
                        .focused($focus, equals: .step)
                        .onSubmit(addStep)
                }

                Section("Links") {
                    ForEach(Array(links.enumerated()), id: \.offset) { Label($0.element, systemImage: "link").lineLimit(1) }
                        .onDelete { links.remove(atOffsets: $0) }
                    TextField("Paste a link", text: $link)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focus, equals: .link)
                        .onSubmit(addLink)
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationTitle("New task")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
            // Sits above the keyboard, and the form scrolls clear of it.
            .safeAreaInset(edge: .bottom, spacing: 0) {
                Button(action: add) {
                    Text("Add task").font(.headline).foregroundStyle(trimmed.isEmpty ? AnyShapeStyle(.secondary) : AnyShapeStyle(theme.onAccent(scheme))).frame(maxWidth: .infinity, minHeight: 32)
                }
                .buttonStyle(.glassProminent)
                .controlSize(.large)
                .disabled(trimmed.isEmpty || busy)
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
                .background(.bar)
            }
            .alert("New list", isPresented: $newList) {
                TextField("Name", text: $listName)
                Button("Cancel", role: .cancel) { listName = "" }
                Button("Add") {
                    let name = listName.trimmingCharacters(in: .whitespaces)
                    listName = ""
                    guard !name.isEmpty else { return }
                    Task {
                        do { listId = try await store.addList(name).id } catch { message = error.localizedDescription }
                    }
                }
            }
            .alert("Couldn't save", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
                Button("OK") {}
            } message: { Text(message ?? "") }
            .defaultFocus($focus, .title)
            .task {
                try? await Task.sleep(for: .milliseconds(350))
                focus = .title
            }
        }
        .presentationDetents([.large])
        .interactiveDismissDisabled(!trimmed.isEmpty)
        .sensoryFeedback(.selection, trigger: [courseId ?? "", due?.description ?? ""])
    }

    private func chips<C: View>(@ViewBuilder _ content: () -> C) -> some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8, content: content).padding(.horizontal, 16)
        }
        .scrollIndicators(.hidden)
        .listRowInsets(EdgeInsets(top: 10, leading: 0, bottom: 10, trailing: 0))
    }

    private func date(for w: When) -> Date? {
        let offset: Int
        switch w {
        case .today: offset = 0
        case .tomorrow: offset = 1
        case .week: offset = 7
        case .none: return nil
        }
        let cal = store.calendar
        let day = cal.date(byAdding: .day, value: offset, to: cal.startOfDay(for: .now))!
        return cal.date(bySettingHour: 23, minute: 59, second: 0, of: day)
    }

    private func isOn(_ w: When) -> Bool {
        guard let d = date(for: w) else { return due == nil }
        return due.map { store.calendar.isDate($0, inSameDayAs: d) } ?? false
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
        addStep()
        if !link.isEmpty { addLink() }
        busy = true
        let before: [Reminder: Double] = [.due: 0, .hour: 3600, .day: 86_400]
        func id() -> String { String(UUID().uuidString.prefix(8)).lowercased() }
        var body: [String: Any] = [
            "title": trimmed,
            "description": notes.isEmpty ? NSNull() : notes,
            "dueAt": due.map(ISO.string) ?? NSNull(),
            "courseId": courseId ?? NSNull(),
            "priority": priority == "none" ? NSNull() : priority,
            "starred": starred,
            "listId": listId ?? NSNull(),
            "repeat": due != nil && repeats != .never ? "\(repeats)" : NSNull(),
            "estimateMinutes": estimate > 0 ? estimate : NSNull(),
            "reminderAt": NSNull(),
            "status": NSNull(),
            "subtasks": steps.map { ["id": id(), "title": $0, "done": false, "minutes": NSNull()] as [String: Any] },
            "links": links.map { ["id": id(), "url": $0, "title": NSNull()] as [String: Any] },
        ]
        if let due, let offset = before[reminder] { body["reminderAt"] = ISO.string(due.addingTimeInterval(-offset)) }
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

/// A system capsule button; the picked one is filled.
private struct Chip: View {
    let label: String
    let on: Bool
    var color: String?
    let action: () -> Void
    @Environment(\.theme) private var theme
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let button = Button(action: action) {
            HStack(spacing: 6) {
                if let color { Circle().fill(Color(hex: color)).frame(width: 8, height: 8) }
                Text(label).lineLimit(1)
            }
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(on ? AnyShapeStyle(theme.onAccent(scheme)) : AnyShapeStyle(Color.primary))
        }
        .buttonBorderShape(.capsule)
        .controlSize(.regular)
        .frame(minHeight: 36)
        .accessibilityAddTraits(on ? .isSelected : [])

        if on { button.buttonStyle(.borderedProminent) } else { button.buttonStyle(.bordered).tint(.gray) }
    }
}
