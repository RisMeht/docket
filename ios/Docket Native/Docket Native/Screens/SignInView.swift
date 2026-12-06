import AuthenticationServices
import SwiftUI

/// Sign in: serif wordmark and hero over the grained mesh, then a glass sheet
/// with Log in / Sign up, email and password, and Apple or Google.
struct SignInView: View {
    private enum Mode: Hashable { case login, signup }
    private enum Field: Hashable { case name, email, password }

    @Environment(Store.self) private var store
    @Environment(\.webAuthenticationSession) private var web
    @Environment(\.theme) private var theme
    @FocusState private var focus: Field?
    @State private var mode = Mode.login
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var reveal = false
    @State private var busy = false
    @State private var message: String?

    private var creating: Bool { mode == .signup }
    private var ready: Bool { email.contains("@") && !password.isEmpty && (!creating || !name.isEmpty) }

    var body: some View {
        GeometryReader { geo in
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(spacing: 0) {
                        header
                            .padding(.top, 8)
                            .padding(.bottom, 32)
                            .stagger(0)
                        card
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                            .background(alignment: .top) { sheetGlass }
                            .stagger(2)
                    }
                    .frame(minHeight: geo.size.height)
                }
                .scrollIndicators(.hidden)
                .scrollDismissesKeyboard(.interactively)
                .scrollBounceBehavior(.basedOnSize)
                // The focused field always sits clear of the keyboard.
                .onChange(of: focus) { _, field in
                    guard let field else { return }
                    withAnimation(.spring(duration: 0.4)) { proxy.scrollTo(field, anchor: UnitPoint(x: 0.5, y: 0.35)) }
                }
            }
        }
        .background { Wallpaper(grain: true) }
        .alert("Couldn't sign in", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
            Button("OK") {}
        } message: { Text(message ?? "") }
    }

    // MARK: Header

    private var header: some View {
        VStack(spacing: 12) {
            LoginHero()
            VStack(spacing: 6) {
                Text("Docket")
                    .serif(46)
                    .foregroundStyle(theme.ink)
                Text("All your Canvas work. One calm place.")
                    .serif(20, weight: .regular, italic: true, relativeTo: .title3)
                    .foregroundStyle(theme.secondaryInk)
                    .multilineTextAlignment(.center)
            }
        }
        .padding(.horizontal, 24)
        .frame(maxWidth: .infinity)
    }

    // MARK: Sheet

    private var sheetGlass: some View {
        // Runs well past the bottom edge so the sheet meets the screen's edge.
        Color.clear
            .glassEffect(.regular, in: UnevenRoundedRectangle(topLeadingRadius: Radius.card, topTrailingRadius: Radius.card, style: .continuous))
            .padding(.bottom, -900)
    }

    private var card: some View {
        VStack(spacing: 16) {
            Picker("Mode", selection: $mode.animation(.spring(duration: 0.4, bounce: 0.15))) {
                Text("Log in").tag(Mode.login)
                Text("Sign up").tag(Mode.signup)
            }
            .pickerStyle(.segmented)
            .controlSize(.large)
            .padding(.bottom, 8)

            VStack(spacing: 12) {
                if creating {
                    pill("person", field: .name) {
                        TextField("Name", text: $name)
                            .textContentType(.name)
                            .submitLabel(.next)
                            .onSubmit { focus = .email }
                    }
                    .transition(.move(edge: .top).combined(with: .opacity))
                }
                pill("envelope", field: .email) {
                    TextField("Email", text: $email)
                        .textContentType(.emailAddress)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .submitLabel(.next)
                        .onSubmit { focus = .password }
                }
                pill("key", field: .password) {
                    Group {
                        if reveal { TextField("Password", text: $password) } else { SecureField("Password", text: $password) }
                    }
                    .textContentType(creating ? .newPassword : .password)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.go)
                    .onSubmit { if ready { submit() } }
                    Button(reveal ? "Hide password" : "Show password", systemImage: reveal ? "eye" : "eye.slash") { reveal.toggle() }
                        .labelStyle(.iconOnly)
                        .foregroundStyle(theme.secondaryInk)
                        .buttonStyle(.borderless)
                        .contentTransition(.symbolEffect(.replace))
                }
            }

            if !creating {
                Link("Forgot password?", destination: docketURL.appending(path: "forgot-password"))
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(theme.accent)
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .transition(.opacity)
            }

            Button(action: submit) {
                Group {
                    if busy { ProgressView().tint(theme.onAccent) } else { Text(creating ? "Create account" : "Log in") }
                }
                .font(.headline)
                .foregroundStyle(theme.onAccent)
                .frame(maxWidth: .infinity, minHeight: 36)
            }
            .buttonStyle(.glassProminent)
            .controlSize(.large)
            .disabled(!ready || busy)
            .padding(.top, 4)

            HStack(spacing: 12) {
                Rectangle().fill(theme.secondaryInk.opacity(0.3)).frame(height: 0.5)
                Text("Or continue with").font(.subheadline).foregroundStyle(theme.secondaryInk).fixedSize()
                Rectangle().fill(theme.secondaryInk.opacity(0.3)).frame(height: 0.5)
            }
            .padding(.vertical, 4)

            HStack(spacing: 12) {
                SignInWithAppleButton(.signIn) { request in
                    request.requestedScopes = [.fullName, .email]
                } onCompletion: { apple($0) }
                    .signInWithAppleButtonStyle(theme.scheme == .dark ? .white : .black)
                    .frame(height: 52)
                    .clipShape(.capsule)
                Button(action: google) {
                    Label { Text("Google").font(.headline) } icon: { Image("GoogleG").resizable().scaledToFit().frame(width: 18, height: 18) }
                        .foregroundStyle(theme.ink)
                        .frame(maxWidth: .infinity, minHeight: 36)
                }
                .buttonStyle(.glass)
                .controlSize(.large)
            }
            .disabled(busy)

            Text("By continuing you agree to Docket's [Terms](https://docketplanner.me/terms) and [Privacy Policy](https://docketplanner.me/privacy).")
                .font(.footnote)
                .foregroundStyle(theme.secondaryInk)
                .multilineTextAlignment(.center)
                .padding(.top, 4)
        }
        .padding(.horizontal, 24)
        .padding(.top, 28)
        .padding(.bottom, 16)
    }

    private func pill<C: View>(_ symbol: String, field: Field, @ViewBuilder content: () -> C) -> some View {
        HStack(spacing: 12) {
            Image(systemName: symbol)
                .font(.body)
                .foregroundStyle(focus == field ? theme.accent : theme.secondaryInk)
                .frame(width: 22)
                .accessibilityHidden(true)
            content()
                .font(.body)
                .foregroundStyle(theme.ink)
                .focused($focus, equals: field)
        }
        .padding(.horizontal, 18)
        .frame(minHeight: 52)
        .background {
            Capsule().fill(theme.field)
                .strokeBorder(focus == field ? theme.accent.opacity(0.6) : theme.hairline, lineWidth: focus == field ? 1 : 0.5)
        }
        .animation(.spring(duration: 0.3), value: focus)
        .id(field)
    }

    // MARK: Actions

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

    /// Stub: Docket's server has no Apple sign-in yet, and a free team can't
    /// add the capability. The button is real so it can be wired up later.
    private func apple(_ result: Result<ASAuthorization, Error>) {
        if case .failure(let error as ASAuthorizationError) = result, error.code == .canceled { return }
        message = "Sign in with Apple is coming soon. Use Google or email for now."
    }
}

/// The 200pt art slot. Drop an image named "LoginHero" into the asset
/// catalog and it replaces the gradient placeholder.
private struct LoginHero: View {
    @Environment(\.theme) private var theme

    var body: some View {
        Group {
            if UIImage(named: "LoginHero") != nil {
                Image("LoginHero").resizable().scaledToFit()
            } else {
                ZStack {
                    Circle().fill(theme.tile(0)).frame(width: 150).offset(x: -46, y: 14).blur(radius: 18)
                    Circle().fill(theme.tile(2)).frame(width: 130).offset(x: 52, y: -10).blur(radius: 18)
                    Circle().fill(theme.accent.opacity(0.35)).frame(width: 90).offset(x: 10, y: 40).blur(radius: 22)
                    Circle()
                        .fill(.clear)
                        .frame(width: 120, height: 120)
                        .glassEffect(.regular, in: .circle)
                        .overlay {
                            Image(systemName: "checkmark")
                                .font(.system(size: 44, weight: .semibold, design: .rounded))
                                .foregroundStyle(theme.accent)
                        }
                }
            }
        }
        .frame(height: 200)
        .frame(maxWidth: .infinity)
        .accessibilityHidden(true)
    }
}
