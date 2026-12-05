import AuthenticationServices
import SwiftUI

struct SignInView: View {
    @Environment(Store.self) private var store
    @Environment(\.webAuthenticationSession) private var web
    @State private var busy = false
    @State private var email = false
    @State private var message: String?

    var body: some View {
        ZStack {
            Wallpaper()
            VStack(spacing: 16) {
                Spacer()
                VStack(spacing: 8) {
                    Text("Docket").font(.largeTitle.bold())
                    Text("All your Canvas work. One calm place.").font(.title3).foregroundStyle(.secondary).multilineTextAlignment(.center)
                }
                .padding(24)
                .frame(maxWidth: .infinity)
                .glassEffect(.regular, in: .rect(cornerRadius: 32))
                Spacer()
                GlassEffectContainer(spacing: 8) {
                    VStack(spacing: 12) {
                        Button(action: google) {
                            Label { Text("Continue with Google") } icon: { Image("GoogleG").resizable().scaledToFit().frame(width: 20, height: 20) }
                                .frame(maxWidth: .infinity, minHeight: 32)
                        }
                        Button { email = true } label: {
                            Label("Continue with email", systemImage: "envelope").frame(maxWidth: .infinity, minHeight: 32)
                        }
                    }
                    .buttonStyle(.glass)
                    .tint(.primary)
                    .controlSize(.large)
                    .disabled(busy)
                }
                Text("By continuing you agree to Docket's [Terms](https://docketplanner.me/terms) and [Privacy Policy](https://docketplanner.me/privacy).")
                    .font(.footnote)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                    .glassEffect(.regular, in: .capsule)
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 8)
        }
        .sheet(isPresented: $email) { EmailSheet() }
        .alert("Couldn't sign in", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
            Button("OK") {}
        } message: { Text(message ?? "") }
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
}

private struct EmailSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var creating = false
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var busy = false
    @State private var message: String?

    private var ready: Bool { email.contains("@") && !password.isEmpty && (!creating || !name.isEmpty) }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("Mode", selection: $creating) {
                        Text("Sign in").tag(false)
                        Text("Create account").tag(true)
                    }
                    .pickerStyle(.segmented)
                }
                Section {
                    if creating { TextField("Name", text: $name).textContentType(.name) }
                    TextField("Email", text: $email).textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                    SecureField("Password", text: $password).textContentType(creating ? .newPassword : .password)
                } footer: {
                    if let message { Text(message).foregroundStyle(.red) }
                }
                if !creating {
                    Link("Forgot password?", destination: docketURL.appending(path: "forgot-password"))
                }
            }
            .navigationTitle(creating ? "Create account" : "Sign in")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close", systemImage: "xmark") { dismiss() } } }
            .safeAreaInset(edge: .bottom) {
                Button(action: submit) {
                    Text(creating ? "Create account" : "Sign in").frame(maxWidth: .infinity, minHeight: 32)
                }
                .buttonStyle(.glassProminent)
                .controlSize(.large)
                .disabled(!ready || busy)
                .padding(16)
            }
        }
        .presentationDetents([.large])
    }

    private func submit() {
        busy = true
        message = nil
        Task {
            defer { busy = false }
            do {
                if creating { try await store.signUp(name: name, email: email, password: password) }
                else { try await store.signIn(email: email, password: password) }
                dismiss()
            } catch {
                message = error.localizedDescription
            }
        }
    }
}
