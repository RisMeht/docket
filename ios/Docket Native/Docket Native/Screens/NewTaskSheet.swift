import SwiftUI

/// New task: serif title, date and class chips, a large title field, notes,
/// and the rest under More options. Add lives in the toolbar.
struct NewTaskSheet: View {
    private enum When: String, CaseIterable { case today = "Today", tomorrow = "Tomorrow", week = "Next week", none = "No date" }
    private enum Reminder: String, CaseIterable { case none = "None", due = "At due time", hour = "1 hour before", day = "1 day before" }
    private enum Repeats: String, CaseIterable { case never = "Never", daily = "Daily", weekdays = "Weekdays", weekly = "Weekly", biweekly = "Every 2 weeks", monthly = "Monthly" }
    private enum Field: Hashable { case title, notes, step, link }

    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.theme) private var theme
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
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Text("New task")
                        .serif(34)
                        .foregroundStyle(theme.ink)
                        .padding(.horizontal, 24)
                        .accessibilityAddTraits(.isHeader)

                    chips {
                        ForEach(When.allCases, id: \.self) { w in
                            Chip(label: w.rawValue, on: isOn(w)) { withAnimation(.spring(duration: 0.35)) { due = date(for: w) } }
                        }
                        if due != nil {
                            DatePicker("Due", selection: Binding(get: { due ?? .now }, set: { due = $0 }))
                                .labelsHidden()
                                .environment(\.timeZone, store.calendar.timeZone)
                                .transition(.scale(scale: 0.8).combined(with: .opacity))
                        }
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        Text("Class").font(.subheadline.weight(.semibold)).foregroundStyle(theme.secondaryInk).padding(.horizontal, 24)
                        chips {
                            Chip(label: "No class", on: courseId == nil) { courseId = nil }
                            ForEach(store.courses) { c in
                                Chip(label: className(c), on: courseId == c.id, color: c.color) { courseId = c.id }
                            }
                        }
                    }

                    VStack(spacing: 12) {
                        TextField("What do you need to do?", text: $title, axis: .vertical)
                            .font(.title2.weight(.semibold))
                            .foregroundStyle(theme.ink)
                            .focused($focus, equals: .title)
                            .submitLabel(.done)
                            .field(theme)
                        TextField("Notes", text: $notes, axis: .vertical)
                            .lineLimit(2...6)
                            .foregroundStyle(theme.ink)
                            .focused($focus, equals: .notes)
                            .field(theme)
                    }
                    .padding(.horizontal, 24)

                    DisclosureGroup("More options") { details.padding(.top, 12) }
                        .font(.body.weight(.semibold))
                        .foregroundStyle(theme.ink)
                        .padding(.horizontal, 24)
                }
                .padding(.top, 4)
                .padding(.bottom, 32)
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } }
                // In the toolbar, so the keyboard can never cover it.
                ToolbarItem(placement: .confirmationAction) {
                    Button(action: add) { Text("Add").fontWeight(.semibold).foregroundStyle(trimmed.isEmpty ? theme.secondaryInk : theme.onAccent) }
                        .buttonStyle(.glassProminent)
                        .disabled(trimmed.isEmpty || busy)
                        .accessibilityLabel("Add task")
                }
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
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .interactiveDismissDisabled(!trimmed.isEmpty)
        .sensoryFeedback(.selection, trigger: [courseId ?? "", due?.description ?? ""])
    }

    /// Priority, star, list, repeat, time, reminder, steps and links.
    private var details: some View {
        VStack(alignment: .leading, spacing: 0) {
            option("Priority", "flag") {
                Picker("Priority", selection: $priority) {
                    Text("None").tag("none")
                    Text("High").tag("high")
                    Text("Medium").tag("medium")
                    Text("Low").tag("low")
                }
            }
            Toggle(isOn: $starred) { Label("Star", systemImage: "star") }.padding(.vertical, 10)
            Divider()
            option("List", "list.bullet") {
                Picker("List", selection: $listId) {
                    Text("None").tag(String?.none)
                    ForEach(store.snap.lists) { Text($0.name).tag(Optional($0.id)) }
                }
            }
            Button("New list", systemImage: "plus") { newList = true }.padding(.vertical, 12)
            Divider()
            if due != nil {
                option("Repeat", "repeat") {
                    Picker("Repeat", selection: $repeats) { ForEach(Repeats.allCases, id: \.self) { Text($0.rawValue).tag($0) } }
                }
            }
            option("Time it takes", "hourglass") {
                Picker("Time it takes", selection: $estimate) {
                    Text("None").tag(0)
                    ForEach([15, 30, 45, 60, 90, 120, 180], id: \.self) { Text(formatMinutes($0)).tag($0) }
                }
            }
            if due != nil {
                option("Reminder", "bell") {
                    Picker("Reminder", selection: $reminder) { ForEach(Reminder.allCases, id: \.self) { Text($0.rawValue).tag($0) } }
                }
            }

            Text("Steps").font(.subheadline.weight(.semibold)).foregroundStyle(theme.secondaryInk).padding(.top, 16).padding(.bottom, 4)
            ForEach(Array(steps.enumerated()), id: \.offset) { i, s in
                removable(s, "circle") { steps.remove(at: i) }
            }
            TextField("Add a step", text: $step)
                .focused($focus, equals: .step)
                .onSubmit(addStep)
                .field(theme)

            Text("Links").font(.subheadline.weight(.semibold)).foregroundStyle(theme.secondaryInk).padding(.top, 16).padding(.bottom, 4)
            ForEach(Array(links.enumerated()), id: \.offset) { i, l in
                removable(l, "link") { links.remove(at: i) }
            }
            TextField("Paste a link", text: $link)
                .keyboardType(.URL)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($focus, equals: .link)
                .onSubmit(addLink)
                .field(theme)
        }
        .font(.body)
        .fontWeight(.regular)
    }

    private func option<C: View>(_ title: String, _ symbol: String, @ViewBuilder _ control: () -> C) -> some View {
        VStack(spacing: 0) {
            LabeledContent {
                control().labelsHidden().pickerStyle(.menu)
            } label: {
                Label(title, systemImage: symbol)
            }
            .padding(.vertical, 6)
            Divider()
        }
    }

    private func removable(_ text: String, _ symbol: String, remove: @escaping () -> Void) -> some View {
        HStack {
            Label(text, systemImage: symbol).lineLimit(1)
            Spacer()
            Button("Remove", systemImage: "xmark.circle.fill", action: remove).labelStyle(.iconOnly).foregroundStyle(theme.secondaryInk).buttonStyle(.borderless)
        }
        .padding(.vertical, 6)
    }

    private func chips<C: View>(@ViewBuilder _ content: () -> C) -> some View {
        ScrollView(.horizontal) {
            GlassEffectContainer(spacing: 8) {
                HStack(spacing: 8, content: content)
            }
        }
        .contentMargins(.horizontal, 24, for: .scrollContent)
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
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

/// A glass capsule; the picked one is prominent in the accent.
private struct Chip: View {
    let label: String
    let on: Bool
    var color: String?
    let action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        let button = Button(action: action) {
            HStack(spacing: 6) {
                if let color { Circle().fill(Color(hex: color)).frame(width: 8, height: 8) }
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

private extension View {
    /// A roomy rounded field on a soft fill with a hairline.
    func field(_ theme: Theme) -> some View {
        padding(.horizontal, 18)
            .padding(.vertical, 14)
            .background {
                RoundedRectangle(cornerRadius: Radius.inner, style: .continuous)
                    .fill(theme.field)
                    .strokeBorder(theme.secondaryInk.opacity(0.22), lineWidth: 0.5)
            }
    }
}
