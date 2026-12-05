import AuthenticationServices
import CryptoKit
import SwiftUI

/// Same hand-off as mobile/src/lib/google.ts: a PKCE pair, Google in Apple's
/// sign-in sheet, then the one-time code swapped for Docket's session.
enum GoogleSignIn {
    static func run(with web: WebAuthenticationSession) async throws {
        var bytes = [UInt8](repeating: 0, count: 32)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else { throw APIError(message: "Couldn't start sign-in.", status: 0) }
        let verifier = base64url(Data(bytes))
        let challenge = base64url(Data(SHA256.hash(data: Data(verifier.utf8))))
        var url = URLComponents(url: docketURL.appending(path: "api/auth/google"), resolvingAgainstBaseURL: false)!
        url.queryItems = [.init(name: "app_challenge", value: challenge), .init(name: "tz", value: TimeZone.current.identifier)]
        let callback = try await web.authenticate(using: url.url!, callbackURLScheme: "docket")
        let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
        if let error = items.first(where: { $0.name == "error" })?.value { throw APIError(message: error, status: 400) }
        guard let code = items.first(where: { $0.name == "code" })?.value else { throw APIError(message: "Google sign-in didn't finish. Try again.", status: 400) }
        try await API.data("/api/auth/app-exchange", method: "POST", json: ["code": code, "verifier": verifier])
    }

    private static func base64url(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}
