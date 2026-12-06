import SwiftUI

/// Ask Docket: the same assistant as the web's orb (agent/agent-drawer.tsx),
/// streamed word by word from POST /api/ai/agent.
struct AskSheet: View {
    var question = ""
    private struct Message: Identifiable { let id = UUID(); let role: String; var content: String }

    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @Environment(\.dismiss) private var dismiss
    @State private var messages: [Message] = []
    @State private var input = ""
    @State private var live = ""
    @State private var status: String?
    @State private var loading = false
    @State private var error: String?
    @FocusState private var focused: Bool

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        if messages.isEmpty && !loading {
                            VStack(spacing: 12) {
                                AskOrb(size: 64)
                                Text("Ask Docket anything").font(.title3.weight(.semibold)).foregroundStyle(theme.ink)
                                Text("What's due, what to do first, a study plan, or a quick explanation.").font(.subheadline).foregroundStyle(theme.secondaryInk).multilineTextAlignment(.center)
                            }
                            .frame(maxWidth: .infinity).padding(.top, 40)
                        }
                        ForEach(messages) { bubble($0).id($0.id) }
                        if loading {
                            HStack(alignment: .top, spacing: 10) {
                                AskOrb(size: 24)
                                if live.isEmpty {
                                    Text(status ?? "Thinking…").font(.subheadline).foregroundStyle(theme.secondaryInk)
                                        .phaseAnimator([0.45, 1]) { v, o in v.opacity(o) } animation: { _ in .easeInOut(duration: 0.8) }
                                } else {
                                    Text(markdown(live)).font(.body).foregroundStyle(theme.ink).frame(maxWidth: .infinity, alignment: .leading)
                                }
                            }
                            .id("live")
                        }
                        if let error { Text(error).font(.footnote).foregroundStyle(theme.danger) }
                    }
                    .padding(20)
                }
                .onChange(of: live) { proxy.scrollTo("live", anchor: .bottom) }
                .onChange(of: messages.count) {
                    withAnimation(.snappy) {
                        if loading { proxy.scrollTo("live", anchor: .bottom) } else if let last = messages.last { proxy.scrollTo(last.id, anchor: .bottom) }
                    }
                }
            }
            .safeAreaInset(edge: .bottom) {
                HStack(spacing: 10) {
                    TextField("Ask a question", text: $input, axis: .vertical)
                        .lineLimit(1...4)
                        .focused($focused)
                        .submitLabel(.send)
                        .onSubmit { send(input) }
                        // Return sends rather than adding a line.
                        .onChange(of: input) { _, new in
                            guard new.contains(where: \.isNewline) else { return }
                            let t = new.split(whereSeparator: \.isNewline).joined(separator: " ")
                            input = t
                            if !t.trimmingCharacters(in: .whitespaces).isEmpty { send(t) }
                        }
                    Button("Send", systemImage: "arrow.up") { send(input) }
                        .labelStyle(.iconOnly)
                        .buttonStyle(.glassProminent)
                        .buttonBorderShape(.circle)
                        .disabled(input.trimmingCharacters(in: .whitespaces).isEmpty || loading)
                }
                .padding(.leading, 18).padding(.trailing, 6).padding(.vertical, 6)
                .glassEffect(.regular.interactive(), in: .capsule)
                .padding(.horizontal, 16).padding(.bottom, 8)
            }
            .navigationTitle("Ask Docket")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
            .task {
                if !question.isEmpty && messages.isEmpty { send(question) } else {
                    // Wait for the sheet to land, or the focus is dropped.
                    try? await Task.sleep(for: .milliseconds(350))
                    focused = true
                }
            }
        }
        .presentationDetents([.medium, .large])
    }

    private func bubble(_ m: Message) -> some View {
        HStack(alignment: .top, spacing: 10) {
            if m.role == "user" {
                Spacer(minLength: 48)
                Text(m.content).font(.body).foregroundStyle(theme.onAccent)
                    .padding(.horizontal, 14).padding(.vertical, 10)
                    .background(theme.accent, in: .rect(cornerRadius: 18, style: .continuous))
            } else {
                AskOrb(size: 24)
                Text(markdown(m.content)).font(.body).foregroundStyle(theme.ink).textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private func markdown(_ s: String) -> AttributedString {
        (try? AttributedString(markdown: s, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(s)
    }

    private func send(_ text: String) {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !t.isEmpty, !loading else { return }
        error = nil
        messages.append(Message(role: "user", content: t))
        input = ""
        // Return resigns the field on its way out; take focus back right after
        // so the keyboard stays up for the next question.
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(80))
            focused = true
        }
        loading = true
        live = ""
        status = nil
        let history = messages.map { ["role": $0.role, "content": $0.content] }
        Task {
            defer { loading = false; live = "" }
            if store.demo {
                try? await Task.sleep(for: .seconds(1))
                messages.append(Message(role: "assistant", content: "Sign in to ask Docket about your own work."))
                return
            }
            do {
                var text = ""
                for try await event in API.lines("/api/ai/agent", json: ["messages": history, "page": "/today", "stream": true]) {
                    switch event["type"] as? String {
                    case "status": status = event["text"] as? String
                    case "delta": text += event["text"] as? String ?? ""; live = text
                    case "reset": text = ""; live = ""
                    case "error": throw APIError(message: event["error"] as? String ?? "Couldn't get an answer", status: 0)
                    case "done":
                        messages.append(Message(role: "assistant", content: event["reply"] as? String ?? text))
                        if !((event["actions"] as? [Any]) ?? []).isEmpty { await store.load() }
                        return
                    default: break
                    }
                }
                throw APIError(message: "The answer was cut off. Try again.", status: 0)
            } catch {
                self.error = error.localizedDescription
                if messages.last?.role == "user" { input = messages.removeLast().content }
            }
        }
    }
}

/// Focus: a calm timer for one thing (the web's focus room, simplified).
struct FocusSheet: View {
    let item: Item
    @Environment(\.theme) private var theme
    @Environment(\.dismiss) private var dismiss
    @State private var minutes = 25
    @State private var endsAt: Date?
    @State private var left: TimeInterval = 25 * 60

    var body: some View {
        NavigationStack {
            VStack(spacing: 24) {
                VStack(spacing: 6) {
                    Text(item.course ?? "Your task").font(.footnote.weight(.medium)).foregroundStyle(theme.secondaryInk)
                    Text(item.title).font(.title3.weight(.semibold)).foregroundStyle(theme.ink).multilineTextAlignment(.center)
                }
                TimelineView(.periodic(from: .now, by: 1)) { ctx in
                    let remaining = endsAt.map { max(0, $0.timeIntervalSince(ctx.date)) } ?? left
                    Text(Duration.seconds(remaining).formatted(.time(pattern: .minuteSecond)))
                        .font(.system(size: 64, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                        .contentTransition(.numericText(countsDown: true))
                        .foregroundStyle(theme.ink)
                }
                if endsAt == nil {
                    Picker("Length", selection: $minutes) {
                        ForEach([10, 15, 25, 45, 60], id: \.self) { Text("\($0) min").tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .onChange(of: minutes) { left = Double(minutes) * 60 }
                }
                Button(endsAt == nil ? "Start" : "Pause") {
                    if let e = endsAt { left = max(0, e.timeIntervalSinceNow); endsAt = nil } else { endsAt = .now.addingTimeInterval(left) }
                }
                .buttonStyle(.glassProminent)
                .controlSize(.extraLarge)
            }
            .padding(24)
            .navigationTitle("Focus")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
        }
        .presentationDetents([.medium])
    }
}
