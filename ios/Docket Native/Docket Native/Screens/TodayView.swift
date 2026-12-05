import SwiftUI

enum Horizon: String, CaseIterable, Identifiable {
    case week = "Week", next = "Next", all = "All", missing = "Missing", done = "Done"
    var id: String { rawValue }
}

/// Today, section for section like the website at phone width.
struct TodayView: View {
    @Environment(Store.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AppStorage("todayTab") private var tab = Horizon.week
    @State private var catchingUp = false
    @State private var skipped = 0
    @State private var doneLimit = 30

    private var board: Board { store.board }

    var body: some View {
        NavigationStack {
            List {
                header
                whatsNext
                list
                side
            }
            .wallpaperList()
            .navigationTitle("Today")
            .appToolbar()
            .refreshable { await store.load() }
            .animation(reduceMotion ? nil : .spring(duration: 0.35, bounce: 0.15), value: tab)
            .onChange(of: tab) { store.releaseHeld(); doneLimit = 30 }
            .sheet(isPresented: $catchingUp) { CatchUpSheet() }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) { UndoBar() }
    }

    // MARK: Greeting and stats

    private var greeting: String {
        let cal = store.calendar
        let c = cal.dateComponents([.month, .day, .hour], from: .now)
        let xmas = Theme.season() && store.snap.xmas?.xmas != false
        if xmas && c.month == 12 && c.day == 25 { return "Merry Christmas" }
        if xmas && c.month == 12 && c.day == 24 { return "Merry Christmas Eve" }
        if xmas && ((c.month == 12 && c.day == 31) || (c.month == 1 && c.day == 1)) { return "Happy New Year" }
        return c.hour! < 12 ? "Good morning" : c.hour! < 18 ? "Good afternoon" : "Good evening"
    }

    private var firstName: String? { store.me?.name.split(separator: " ").first.map(String.init) }

    private var eyebrow: String {
        var line = Formats(store.calendar).longDay(.now)
        let c = store.calendar.dateComponents([.month, .day], from: .now)
        if Theme.season() && store.snap.xmas?.xmas != false && c.month == 12 && c.day! < 25 {
            let n = 25 - c.day!
            line += " · \(n) \(n == 1 ? "day" : "days") to Christmas"
        }
        return line
    }

    @ViewBuilder private var header: some View {
        Section {
            if board.missingCount > 0 {
                Button { catchingUp = true } label: {
                    Text("Catch up on \(board.missingCount)").font(.headline).foregroundStyle(.white).frame(maxWidth: .infinity)
                }
                .buttonStyle(.glassProminent)
                .tint(.red)
                .controlSize(.large)
                .bareRow()
            }
        } header: {
            GlassEffectContainer(spacing: 8) {
                VStack(spacing: 12) {
                    VStack(spacing: 4) {
                        Text(firstName.map { "\(greeting), \($0)" } ?? greeting)
                            .font(.title2.bold())
                            .multilineTextAlignment(.center)
                        Text(eyebrow).font(.footnote).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity)
                    .glassPanel()
                    HStack(spacing: 8) {
                        StatTile(value: "\(board.dueToday)", label: "due today", symbol: "calendar") { tab = .week }
                        if board.missingCount > 0 {
                            StatTile(value: "\(board.missingCount)", label: "missing", symbol: "exclamationmark.circle", alert: true) { tab = .missing }
                        }
                        StatTile(value: formatMinutes(roundedWork), label: "of work", symbol: "hourglass") { tab = .week }
                    }
                }
            }
            .textCase(nil)
            .foregroundStyle(.primary)
            .listRowInsets(EdgeInsets())
            .padding(.bottom, 4)
        }

        if store.snap.canvas?.lastSyncStatus == "error" {
            Section {
                Label("Canvas sync is failing", systemImage: "exclamationmark.triangle.fill").foregroundStyle(.orange)
                Button("Try again") { Task { await store.syncCanvas() } }
                Link("Fix", destination: docketURL.appending(path: "settings"))
            }
            .panelRow()
        }
    }

    private var roundedWork: Int {
        let m = board.workMinutes
        return m < 60 ? Int((Double(m) / 5).rounded()) * 5 : Int((Double(m) / 30).rounded()) * 30
    }

    // MARK: What's next

    @ViewBuilder private var whatsNext: some View {
        if !board.picks.isEmpty {
            let index = skipped % board.picks.count
            let pick = board.picks[index]
            Section {
                SectionHeading(title: "What's next", detail: pick.when, highlight: true)
                ItemRow(item: pick.item)
                VStack(alignment: .leading, spacing: 10) {
                    Text(pick.reason).font(.footnote).foregroundStyle(.secondary)
                    HStack(spacing: 8) {
                        if let url = pick.item.url {
                            Link(destination: url) { Text(pick.item.kind == .assignment && pick.item.how != "On paper or in class" ? "Turn it in" : "Open") }
                                .buttonStyle(.borderedProminent)
                        }
                        if board.picks.count > 1 {
                            Button("Something else") { withAnimation(.snappy) { skipped += 1 } }
                                .buttonStyle(.bordered)
                        }
                    }
                    .buttonBorderShape(.capsule)
                }
                .padding(.vertical, 4)
                let after = board.picks.enumerated().filter { $0.offset != index }.prefix(2).map(\.element)
                if !after.isEmpty {
                    ForEach(after) { next in
                        LabeledContent {
                            Text(next.when).font(.footnote)
                        } label: {
                            Text("Then: \(next.item.title)").font(.subheadline).lineLimit(1)
                        }
                    }
                }
            }
            .panelRow()
        }
    }

    // MARK: Week / Next / All / Missing / Done

    private var groups: [DayGroup] {
        switch tab {
        case .week: board.week
        case .next: board.next
        case .all: board.all
        case .missing: board.missing
        case .done: []
        }
    }

    @ViewBuilder private var list: some View {
        Section {
            Picker("Show", selection: $tab) {
                ForEach(Horizon.allCases) { h in
                    Text(count(h).map { "\(h.rawValue) \($0)" } ?? h.rawValue).tag(h)
                }
            }
            .pickerStyle(.segmented)
            .padding(6)
            .glassEffect(.regular, in: .capsule)
            .bareRow()
        }

        if tab == .done {
            Section {
                if board.done.isEmpty { Text("Nothing finished yet.").foregroundStyle(.secondary) }
                ForEach(board.done.prefix(doneLimit)) { ItemRow(item: $0) }
                if board.done.count > doneLimit { Button("Show more") { doneLimit += 30 } }
            }
            .panelRow()
        } else if groups.isEmpty {
            Section { empty }.panelRow()
        } else {
            ForEach(groups) { group in
                Section {
                    SectionHeading(title: group.title, detail: group.date, count: group.items.count, color: group.color, highlight: group.isToday)
                    ForEach(group.items) { ItemRow(item: $0, showCourse: group.color == nil) }
                }
                .panelRow()
            }
        }
    }

    private func count(_ h: Horizon) -> Int? {
        let n = switch h {
        case .week: board.weekCount
        case .next: board.nextCount
        case .all, .done: 0
        case .missing: board.missingCount
        }
        return n > 0 ? n : nil
    }

    @ViewBuilder private var empty: some View {
        switch tab {
        case .week:
            ContentUnavailableView {
                Label("You're done for the week", systemImage: "checkmark.circle")
            } description: {
                Text(board.doneThisWeek > 0 ? "\(board.doneThisWeek) finished this week." : "Nothing left due through Sunday.")
            } actions: {
                if board.nextCount > 0 { Button("Next week") { tab = .next }.buttonStyle(.bordered) }
            }
        case .next: ContentUnavailableView("Nothing due next week yet.", systemImage: "calendar")
        case .missing: ContentUnavailableView("Nothing missing", systemImage: "checkmark.seal", description: Text("Everything is turned in, excused or not due yet."))
        default: ContentUnavailableView("You're all caught up", systemImage: "sparkles", description: Text("Nothing left to do."))
        }
    }

    // MARK: Plan, Starred, From your teachers

    @ViewBuilder private var side: some View {
        if !board.plan.isEmpty {
            Section {
                let minutes = board.plan.reduce(0) { $0 + ($1.estimate ?? 30) }
                SectionHeading(title: store.calendar.component(.hour, from: .now) >= 15 ? "Tonight's plan" : "Today's plan", detail: "About \(formatMinutes(minutes))", count: board.plan.count)
                ForEach(board.plan) { ItemRow(item: $0) }
            }
            .panelRow()
        }
        if !board.starred.isEmpty {
            Section {
                SectionHeading(title: "Starred", count: board.starred.count)
                ForEach(board.starred) { ItemRow(item: $0) }
            }
            .panelRow()
        }
        let fresh = store.inbox.filter(\.unread)
        if !fresh.isEmpty {
            Section {
                SectionHeading(title: "From your teachers", count: fresh.count)
                ForEach(fresh.prefix(3)) { item in
                    Label {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(item.title).font(.body.weight(.medium)).lineLimit(1)
                            Text(item.subtitle).font(.footnote).foregroundStyle(.secondary).lineLimit(1)
                        }
                    } icon: { Image(systemName: item.symbol) }
                }
            }
            .panelRow()
        }
    }
}

private struct StatTile: View {
    let value: String
    let label: String
    let symbol: String
    var alert = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                Image(systemName: symbol).font(.subheadline)
                Text(value).font(.title2.bold()).monospacedDigit().contentTransition(.numericText()).lineLimit(1).minimumScaleFactor(0.7)
                Text(label).font(.footnote).foregroundStyle(alert ? AnyShapeStyle(.red) : AnyShapeStyle(.secondary))
            }
            .foregroundStyle(alert ? AnyShapeStyle(.red) : AnyShapeStyle(.primary))
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .contentShape(.rect(cornerRadius: 20))
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 20))
        .accessibilityElement(children: .combine)
    }
}

/// Missing work, one at a time.
private struct CatchUpSheet: View {
    @Environment(Store.self) private var store
    @Environment(CheckOff.self) private var checkOff
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var queue: [Item] = []
    @State private var index = 0

    var body: some View {
        NavigationStack {
            Group {
                if index < queue.count {
                    let item = queue[index]
                    VStack(spacing: 16) {
                        Text("\(index + 1) of \(queue.count)").font(.footnote).foregroundStyle(.secondary)
                        Text(item.title).font(.title.bold()).multilineTextAlignment(.center)
                        Text("\(item.course ?? "Your task") · \(Formats(store.calendar).due(item.due))").foregroundStyle(.secondary)
                        Spacer()
                        if let url = item.url { Button("Open it", systemImage: "safari") { openURL(url) }.buttonStyle(.bordered) }
                        Button {
                            checkOff.toggle(item, in: store)
                            advance()
                        } label: { Text(item.kind == .assignment ? "Done / Turned in" : "Done").frame(maxWidth: .infinity) }
                            .buttonStyle(.glassProminent)
                        HStack {
                            if item.kind == .assignment {
                                Button("Won't do") { Task { await store.hide(item) }; advance() }.frame(maxWidth: .infinity)
                            }
                            Button("Skip") { advance() }.frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.bordered)
                    }
                    .controlSize(.large)
                    .padding(24)
                    .id(item.id)
                    .transition(.push(from: .trailing))
                } else {
                    ContentUnavailableView("That's all of them", systemImage: "checkmark.seal")
                }
            }
            .navigationTitle("Catch up")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
        .onAppear { queue = store.board.catchUp }
    }

    private func advance() { withAnimation(.snappy) { index += 1 } }
}
