import SwiftUI

/// Calendar: the coming weeks day by day (the web's Calendar agenda).
struct CalendarView: View {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @State private var path = NavigationPath()

    var body: some View {
        DocketStack(path: $path) {
            ScrollViewReader { proxy in
                List {
                    let groups = store.board.agenda
                    Section {
                        DayStrip(days: store.board.strip) { d in
                            withAnimation(.spring(duration: 0.45, bounce: 0.15)) { proxy.scrollTo(d.id, anchor: .top) }
                        }
                        .padding(.vertical, 12)
                        .glassEffect(.regular, in: .rect(cornerRadius: 28, style: .continuous))
                    }
                    .bareRow()
                    if groups.isEmpty { Text("Nothing coming up.").foregroundStyle(theme.secondaryInk).panelRow() }
                    ForEach(groups) { g in
                        Section {
                            ForEach(g.items) { ItemRow(item: $0, timeOnly: g.timeOnly).equatable() }
                        } header: {
                            HStack(alignment: .firstTextBaseline, spacing: 8) {
                                Text(g.title).foregroundStyle(g.isToday ? theme.accent : theme.ink).lineLimit(1)
                                if !g.isToday { Text(g.date).font(.subheadline).foregroundStyle(theme.secondaryInk).lineLimit(1) }
                            }
                            .font(.title3.weight(.semibold))
                            .textCase(nil)
                            .padding(.top, 8)
                        }
                        .panelRow()
                        .id(g.id)
                    }
                }
                .wallpaperList()
            }
            .docketTopBar("Calendar")
            .refreshable { await store.load() }
        }
    }
}

/// Inbox: announcements, discussions, messages and teacher comments.
struct InboxView: View {
    @Environment(Store.self) private var store

    var body: some View {
        NavigationStack {
            List {
                Section { ForEach(store.inbox) { InboxRow(item: $0) } }.panelRow()
            }
            .overlay { if store.inbox.isEmpty { ContentUnavailableView("Nothing new", systemImage: "tray", description: Text("Announcements and comments from your teachers show up here.")) } }
            .wallpaperList()
            .docketTopBar("Inbox")
            .refreshable { await store.load() }
        }
    }
}

/// Classes: each class with what's due, and its work.
struct ClassesView: View {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @State private var path = NavigationPath()

    var body: some View {
        DocketStack(path: $path) {
            List {
                Section {
                    ForEach(store.courses) { c in
                        let open = store.board.byCourse[c.id] ?? []
                        NavigationLink(value: c) {
                            HStack(spacing: 12) {
                                Circle().fill(Color(hex: c.color, fallback: theme.accent)).frame(width: 10, height: 10)
                                Text(className(c)).font(.body.weight(.medium))
                                Spacer()
                                if !open.isEmpty { Text("\(open.count) to do").font(.subheadline).foregroundStyle(theme.secondaryInk) }
                            }
                            .frame(minHeight: 48)
                        }
                    }
                }
                .panelRow()
            }
            .overlay { if store.courses.isEmpty { ContentUnavailableView("No classes yet", systemImage: "books.vertical", description: Text("Connect Canvas on docketplanner.me to see your classes.")) } }
            .wallpaperList()
            .docketTopBar("Classes")
            .navigationDestination(for: Course.self) { c in
                let items = store.board.byCourse[c.id] ?? []
                List {
                    Section { ForEach(items) { ItemRow(item: $0).equatable() } }.panelRow()
                }
                .overlay { if items.isEmpty { ContentUnavailableView("Nothing to do", systemImage: "checkmark.circle") } }
                .wallpaperList()
                .navigationTitle(className(c))
            }
            .refreshable { await store.load() }
        }
    }
}

/// More: Grades, Rewards, Notes, Settings and the rest, as on the web's More page.
struct MoreView: View {
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    @Environment(\.theme) private var theme

    var body: some View {
        @Bindable var router = router
        DocketStack(path: $router.morePath) {
            List {
                Section {
                    NavigationLink(value: MorePage.grades) { tile("Grades", "graduationcap.fill", "#30d158") }
                    NavigationLink(value: MorePage.rewards) { tile("Rewards", "flame.fill", "#ff9f0a") }
                    NavigationLink(value: MorePage.notes) { tile("Notes", "note.text", "#ffcc00") }
                    NavigationLink(value: MorePage.settings) { tile("Settings", "gearshape.fill", "#8e8e93") }
                }
                .panelRow()
                Section {
                    Link(destination: docketURL.appending(path: "more")) { tile("Everything else on the web", "safari.fill", "#0a84ff") }
                }
                .panelRow()
            }
            .wallpaperList()
            .docketTopBar("More")
            .navigationDestination(for: MorePage.self) { page in
                switch page {
                case .grades: WebPage(title: "Grades", path: "grades", symbol: "graduationcap")
                case .rewards: RewardsView()
                case .notes: NotesView()
                case .settings: SettingsView()
                }
            }
        }
    }

    private func tile(_ title: String, _ symbol: String, _ tint: String) -> some View {
        Label {
            Text(title).foregroundStyle(theme.ink)
        } icon: {
            Image(systemName: symbol).font(.footnote.weight(.semibold)).foregroundStyle(.white)
                .frame(width: 30, height: 30).background(Color(hex: tint), in: .rect(cornerRadius: 8, style: .continuous))
        }
    }
}

/// A page not built natively yet: one tap to the website.
private struct WebPage: View {
    let title: String
    let path: String
    let symbol: String
    var body: some View {
        ContentUnavailableView {
            Label(title, systemImage: symbol)
        } description: {
            Text("Opens on docketplanner.me for now.")
        } actions: {
            Link("Open \(title)", destination: docketURL.appending(path: path)).buttonStyle(.glassProminent)
        }
        .background { Wallpaper() }
        .navigationTitle(title)
    }
}

private struct RewardsView: View {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    var body: some View {
        List {
            if let p = store.progress {
                Section {
                    HStack(spacing: 14) {
                        FlameArt(lit: p.streak > 0, size: 52)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("\(p.streak) day streak").font(.title2.weight(.semibold)).foregroundStyle(p.streak > 0 ? theme.flame : theme.secondaryInk)
                            Text(p.streak == 0 ? "Finish one thing to start a streak" : p.streakAtRisk ? "Finish one thing today to keep your streak" : "Keep it going").font(.subheadline).foregroundStyle(theme.secondaryInk)
                        }
                    }
                    .padding(.vertical, 6)
                    VStack(alignment: .leading, spacing: 8) {
                        HStack { Text(p.levelTitle).font(.headline); Spacer(); Text("Level \(p.level)").foregroundStyle(theme.secondaryInk) }
                        ProgressView(value: Double(p.earned - p.levelFrom), total: Double(max(1, p.levelTo - p.levelFrom))).tint(theme.accent)
                        Text("\(p.earned - p.levelFrom) / \(p.levelTo - p.levelFrom) XP").font(.caption).monospacedDigit().foregroundStyle(theme.secondaryInk)
                    }
                    .padding(.vertical, 6)
                }
                .panelRow()
            } else {
                Text("Rewards start counting once you open them on docketplanner.me.").panelRow()
            }
            Section { Link("Shop, league and friends on the web", destination: docketURL.appending(path: "rewards")) }.panelRow()
        }
        .wallpaperList()
        .navigationTitle("Rewards")
    }
}

private struct NotesView: View {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    var body: some View {
        List {
            Section {
                ForEach(store.notes) { n in
                    VStack(alignment: .leading, spacing: 3) {
                        Text(n.title.isEmpty ? "Untitled note" : n.title).font(.body.weight(.semibold))
                        Text(n.body).font(.footnote).foregroundStyle(theme.secondaryInk).lineLimit(2)
                    }
                    .padding(.vertical, 2)
                }
            }
            .panelRow()
        }
        .overlay { if store.notes.isEmpty { ContentUnavailableView("No notes yet", systemImage: "note.text") } }
        .wallpaperList()
        .navigationTitle("Notes")
        .toolbar { Link(destination: docketURL.appending(path: "notes").appending(queryItems: [URLQueryItem(name: "new", value: "1")])) { Image(systemName: "square.and.pencil") } }
        .task { await store.loadNotes() }
        .refreshable { await store.loadNotes() }
    }
}

private struct SettingsView: View {
    @Environment(Store.self) private var store
    @AppStorage("theme") private var themeID = Theme.ID.bloom.rawValue
    var body: some View {
        List {
            Section("Account") {
                LabeledContent("Name", value: store.me?.name ?? "")
                LabeledContent("Email", value: store.me?.email ?? "")
            }
            .panelRow()
            Section("Theme") {
                Picker("Theme", selection: $themeID) {
                    ForEach(Theme.ID.allCases, id: \.self) { Text(Theme.named($0.rawValue).name).tag($0.rawValue) }
                }
                .pickerStyle(.inline)
                .labelsHidden()
            }
            .panelRow()
            Section {
                Button("Sync with Canvas", systemImage: "arrow.clockwise") { Task { await store.syncCanvas() } }
                Link(destination: docketURL.appending(path: "settings")) { Label("All settings on the web", systemImage: "safari") }
            }
            .panelRow()
            Section {
                Button("Sign out", systemImage: "rectangle.portrait.and.arrow.right", role: .destructive) { Task { await store.signOut() } }
            }
            .panelRow()
        }
        .wallpaperList()
        .navigationTitle("Settings")
    }
}
