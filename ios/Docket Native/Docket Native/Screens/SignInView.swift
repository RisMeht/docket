import AuthenticationServices
import SwiftUI

/// Sign in. The top 38% is a soft pastel gradient with the Docket mark, the
/// serif wordmark and the tagline; a white sheet with 28pt top corners is
/// anchored to the bottom with Log in / Sign up, labeled fields, a black
/// Log in pill, then Apple and Google side by side.
///
/// It fits without scrolling on every iPhone: the sheet keeps its natural
/// height and the gradient takes what is left (up to 38%), stepping down to a
/// smaller header when space is short. The ScrollView only keeps the focused
/// field clear of the keyboard.
struct SignInView: View {
    private enum Mode: Hashable { case login, signup }
    private enum Field: Hashable { case name, email, password }

    /// The login's own light palette (it shows before any theme or accent).
    private enum P {
        static let ink = Color(hex: "#1D1B2E")
        static let muted = Color(hex: "#5E5B72")
        static let accent = Color(hex: "#5856D6")
        /// Docket's blue-lavender, for the selected segment.
        static let lavender = Color(hex: "#C3C1FB")
        static let track = Color(hex: "#F1F0F8")
        static let border = Color(hex: "#E2E1EC")
    }

    @Environment(Store.self) private var store
    @Environment(\.webAuthenticationSession) private var web
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var focus: Field?
    @Namespace private var segment
    @State private var mode = Mode.login
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var reveal = false
    @State private var busy = false
    @State private var message: String?
    @State private var sheetHeight: CGFloat = 0
    /// The tallest the screen has been (the height without the keyboard).
    @State private var fullHeight: CGFloat = 0
    @State private var shown = false

    private var creating: Bool { mode == .signup }
    private var ready: Bool { email.contains("@") && !password.isEmpty && (!creating || !name.isEmpty) }

    var body: some View {
        GeometryReader { geo in
            let height = geo.size.height
            let full = max(fullHeight, height)
            let screen = full + geo.safeAreaInsets.top + geo.safeAreaInsets.bottom
            let compact = screen < 760
            let heroMax = screen * 0.38 - geo.safeAreaInsets.top
            let hero = max(84, min(heroMax, height - sheetHeight))
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(spacing: 0) {
                        Hero(compact: compact)
                            .frame(height: hero)
                            .frame(maxWidth: .infinity)
                            .opacity(shown ? 1 : 0)
                            .offset(y: shown || reduceMotion ? 0 : -12)
                        sheet(compact: compact)
                            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { sheetHeight = $0 }
                            .frame(maxHeight: .infinity, alignment: .top)
                            .background(alignment: .top) {
                                // Runs past the bottom edge so the sheet always meets it.
                                UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28, style: .continuous)
                                    .fill(.white)
                                    .shadow(color: Color(hex: "#5856D6").opacity(0.10), radius: 20, y: -4)
                                    .padding(.bottom, -1000)
                            }
                            .offset(y: shown || reduceMotion ? 0 : 80)
                            .opacity(shown ? 1 : 0)
                    }
                    .frame(minHeight: height)
                }
                .scrollIndicators(.hidden)
                .scrollDismissesKeyboard(.interactively)
                .scrollBounceBehavior(.basedOnSize)
                .onChange(of: focus) { _, field in
                    guard let field else { return }
                    withAnimation(.spring(duration: 0.4)) { proxy.scrollTo(field, anchor: UnitPoint(x: 0.5, y: 0.6)) }
                }
            }
            // With the keyboard up the page can scroll; keep the status bar clear.
            .overlay(alignment: .top) {
                LinearGradient(colors: [Color(hex: "#C7D6FF"), Color(hex: "#D8D0FF"), Color(hex: "#F5D3EA")], startPoint: .leading, endPoint: .trailing)
                    .frame(height: geo.safeAreaInsets.top)
                    .offset(y: -geo.safeAreaInsets.top)
                    .opacity(height < full - 60 ? 1 : 0)
                    .allowsHitTesting(false)
            }
            .onAppear { fullHeight = max(fullHeight, height) }
            .onChange(of: height) { _, h in fullHeight = max(fullHeight, h) }
        }
        .background { LoginGradient() }
        .environment(\.colorScheme, .light)
        .onAppear {
            withAnimation(reduceMotion ? .easeOut(duration: 0.25) : .spring(duration: 0.7, bounce: 0.18).delay(0.05)) { shown = true }
        }
        .alert("Couldn't sign in", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
            Button("OK") {}
        } message: { Text(message ?? "") }
    }

    // MARK: Sheet

    private func sheet(compact: Bool) -> some View {
        let fieldHeight: CGFloat = compact ? 48 : 52
        let gap: CGFloat = compact ? 12 : 16
        return VStack(spacing: 0) {
            segmented(compact: compact)
                .padding(.bottom, gap + 2)

            VStack(spacing: compact ? 10 : 14) {
                if creating {
                    field("Name", symbol: "person", key: .name, height: fieldHeight) {
                        TextField("Your name", text: $name)
                            .textContentType(.name)
                            .submitLabel(.next)
                            .onSubmit { moveFocus(to: .email) }
                    }
                    .transition(.move(edge: .top).combined(with: .opacity))
                }
                field("Email", symbol: "envelope", key: .email, height: fieldHeight) {
                    TextField("Enter your email", text: $email)
                        .textContentType(.emailAddress)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .submitLabel(.next)
                        .onSubmit { moveFocus(to: .password) }
                }
                field("Password", symbol: "lock", key: .password, height: fieldHeight, bindsFocus: false) {
                    Group {
                        if reveal { TextField("Your password", text: $password) } else { SecureField("Your password", text: $password) }
                    }
                    // Only the field takes focus, not the eye button beside it.
                    .focused($focus, equals: .password)
                    .textContentType(creating ? .newPassword : .password)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.go)
                    .onSubmit { if ready { submit() } }
                    Button(reveal ? "Hide password" : "Show password", systemImage: reveal ? "eye" : "eye.slash") { reveal.toggle() }
                        .labelStyle(.iconOnly)
                        .font(.body)
                        .foregroundStyle(P.muted)
                        .frame(width: 36, height: 36)
                        .contentShape(.rect)
                        .buttonStyle(.plain)
                        .contentTransition(.symbolEffect(.replace))
                }
            }

            if !creating {
                Link("Forgot password?", destination: docketURL.appending(path: "forgot-password"))
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(P.accent)
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .frame(minHeight: 32)
                    .padding(.top, 4)
                    .transition(.opacity)
            }

            Button(action: submit) {
                ZStack {
                    if busy { ProgressView().tint(.white) } else { Text(creating ? "Create account" : "Log in") }
                }
                .font(.body.weight(.semibold))
                .foregroundStyle(.white.opacity(ready || busy ? 1 : 0.55))
                .frame(maxWidth: .infinity)
                .frame(height: compact ? 50 : 54)
                .background(.black.opacity(ready || busy ? 1 : 0.82), in: .capsule)
                .contentShape(.capsule)
            }
            .buttonStyle(PressScale())
            .disabled(!ready || busy)
            .padding(.top, creating ? gap + 4 : (compact ? 6 : 10))

            HStack(spacing: 12) {
                Rectangle().fill(P.border).frame(height: 1)
                Text(creating ? "Or sign up with" : "Or log in with").font(.subheadline).foregroundStyle(P.muted).fixedSize()
                Rectangle().fill(P.border).frame(height: 1)
            }
            .padding(.vertical, gap)

            HStack(spacing: 12) {
                SignInWithAppleButton(creating ? .signUp : .signIn) { request in
                    request.requestedScopes = [.fullName, .email]
                } onCompletion: { apple($0) }
                    .signInWithAppleButtonStyle(.white)
                    .frame(height: fieldHeight)
                    .clipShape(.capsule)
                    .overlay { Capsule().strokeBorder(P.border, lineWidth: 1).allowsHitTesting(false) }
                    .id(mode)
                Button(action: google) {
                    HStack(spacing: 8) {
                        Image("GoogleG").resizable().scaledToFit().frame(width: 18, height: 18)
                        Text("Google").font(.body.weight(.medium)).foregroundStyle(P.ink)
                    }
                    .frame(maxWidth: .infinity)
                    .frame(height: fieldHeight)
                    .background(.white, in: .capsule)
                    .overlay { Capsule().strokeBorder(P.border, lineWidth: 1) }
                    .contentShape(.capsule)
                }
                .buttonStyle(PressScale())
                .accessibilityLabel("Continue with Google")
            }
            .disabled(busy)
        }
        .padding(.horizontal, 24)
        .padding(.top, compact ? 20 : 28)
        .padding(.bottom, compact ? 12 : 16)
    }

    private func segmented(compact: Bool) -> some View {
        HStack(spacing: 0) {
            ForEach([Mode.login, .signup], id: \.self) { m in
                let on = mode == m
                Button {
                    withAnimation(reduceMotion ? nil : .spring(duration: 0.4, bounce: 0.15)) { mode = m }
                } label: {
                    Text(m == .login ? "Log in" : "Sign up")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(on ? P.ink : P.muted)
                        .frame(maxWidth: .infinity)
                        .frame(height: compact ? 40 : 44)
                        .background {
                            if on { Capsule().fill(P.lavender).matchedGeometryEffect(id: "pill", in: segment) }
                        }
                        .contentShape(.capsule)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(4)
        .background(P.track, in: .capsule)
        .sensoryFeedback(.selection, trigger: mode)
    }

    private func field<C: View>(_ label: String, symbol: String, key: Field, height: CGFloat, bindsFocus: Bool = true, @ViewBuilder content: () -> C) -> some View {
        let on = focus == key
        return VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(P.ink)
            HStack(spacing: 10) {
                Image(systemName: symbol)
                    .font(.body)
                    .foregroundStyle(on ? P.accent : P.muted)
                    .frame(width: 22)
                    .accessibilityHidden(true)
                Group {
                    if bindsFocus { content().focused($focus, equals: key) } else { content() }
                }
                .font(.body)
                .foregroundStyle(P.ink)
                .accessibilityLabel(label)
            }
            .padding(.leading, 14)
            .padding(.trailing, 8)
            .frame(height: height)
            .background(.white, in: .rect(cornerRadius: 16, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(on ? P.accent : P.border, lineWidth: on ? 1.5 : 1)
            }
            .contentShape(.rect)
            .onTapGesture { focus = key }
            .animation(.easeOut(duration: 0.15), value: on)
        }
        .id(key)
    }

    // MARK: Actions

    /// Return resigns the field on its way out, so the next one takes focus
    /// a beat later or the change is lost.
    private func moveFocus(to field: Field) {
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(50))
            focus = field
        }
    }

    private func submit() {
        focus = nil
        busy = true
        Task {
            defer { busy = false }
            do {
                if creating { try await store.signUp(name: name, email: email, password: password) }
                else { try await store.signIn(email: email, password: password) }
            } catch {
                message = error.localizedDescription
            }
        }
    }

    private func google() {
        busy = true
        Task {
            defer { busy = false }
            do {
                try await GoogleSignIn.run(with: web)
                await store.finishSignIn()
            } catch ASWebAuthenticationSessionError.canceledLogin {
            } catch {
                message = error.localizedDescription
            }
        }
    }

    /// Stub: Docket's server has no Apple sign-in yet, and the app has no
    /// Sign in with Apple capability (a free team can't add it). The button is
    /// the real one so it can be wired up later.
    private func apple(_ result: Result<ASAuthorization, Error>) {
        if case .failure(let error as ASAuthorizationError) = result, error.code == .canceled { return }
        message = "Sign in with Apple is coming soon. Use Google or email for now."
    }
}

/// The header: the Docket mark, the serif wordmark and the tagline, stepping
/// down to a smaller layout when the sheet needs the room.
private struct Hero: View {
    let compact: Bool
    private let ink = Color(hex: "#1D1B2E")
    private let muted = Color(hex: "#4E4B63")

    var body: some View {
        ViewThatFits(in: .vertical) {
            VStack(spacing: 12) {
                mark(compact ? 60 : 72)
                VStack(spacing: 6) {
                    Text("Docket").serif(compact ? 40 : 46).foregroundStyle(ink)
                    tagline
                }
            }
            .padding(.vertical, 12)
            VStack(spacing: 6) {
                mark(44)
                Text("Docket").serif(32).foregroundStyle(ink)
                tagline
            }
            .padding(.vertical, 8)
            HStack(spacing: 10) {
                mark(36)
                Text("Docket").serif(30).foregroundStyle(ink)
            }
        }
        .padding(.horizontal, 24)
    }

    private var tagline: some View {
        Text("All your Canvas work. One calm place.")
            .serif(18, weight: .regular, italic: true, relativeTo: .title3)
            .foregroundStyle(muted)
            .multilineTextAlignment(.center)
            .lineLimit(2)
            .minimumScaleFactor(0.85)
    }

    private func mark(_ size: CGFloat) -> some View {
        DocketLogo(size: size)
            .padding(size * 0.18)
            .background(.white.opacity(0.7), in: .rect(cornerRadius: size * 0.36, style: .continuous))
            .shadow(color: Color(hex: "#5856D6").opacity(0.18), radius: 14, y: 6)
    }
}

/// Soft blue, lavender and pink with fine grain. Static.
private struct LoginGradient: View {
    var body: some View {
        MeshGradient(width: 3, height: 3, points: [
            [0, 0], [0.5, 0], [1, 0],
            [0, 0.45], [0.55, 0.4], [1, 0.5],
            [0, 1], [0.5, 1], [1, 1],
        ], colors: [
            Color(hex: "#C7D6FF"), Color(hex: "#D8D0FF"), Color(hex: "#F5D3EA"),
            Color(hex: "#BCCDFF"), Color(hex: "#E0D5FF"), Color(hex: "#F8D9E9"),
            Color(hex: "#E2E5FF"), Color(hex: "#ECDDFF"), Color(hex: "#FDE3EE"),
        ], smoothsColors: true)
        .overlay { FilmGrain() }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }
}

/// A gentle press: scales to 97%.
private struct PressScale: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(duration: 0.25), value: configuration.isPressed)
    }
}
