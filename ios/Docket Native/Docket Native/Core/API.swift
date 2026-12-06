import Foundation
import Security

/// Same server and endpoints as the website and the Expo app (mobile/src/lib/api.ts).
nonisolated let docketURL = URL(string: "https://docketplanner.me")!

nonisolated struct APIError: LocalizedError {
    let message: String
    let status: Int
    var errorDescription: String? { message }
}

/// The session token (Docket's `docket_session` cookie value) lives only in the Keychain.
nonisolated enum Keychain {
    private static let base: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "me.docketplanner.docketnative",
        kSecAttrAccount as String: "docket_session",
    ]

    static var token: String? {
        get {
            var q = base
            q[kSecReturnData as String] = true
            var out: CFTypeRef?
            guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
            return String(data: data, encoding: .utf8)
        }
        set {
            SecItemDelete(base as CFDictionary)
            guard let newValue else { return }
            var q = base
            q[kSecValueData as String] = Data(newValue.utf8)
            q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
            SecItemAdd(q as CFDictionary, nil)
        }
    }
}

nonisolated enum API {
    private static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.httpShouldSetCookies = false
        c.httpCookieAcceptPolicy = .never
        c.timeoutIntervalForRequest = 30
        return URLSession(configuration: c)
    }()

    @discardableResult
    static func data(_ path: String, method: String = "GET", json: [String: Any]? = nil) async throws -> Data {
        var req = URLRequest(url: URL(string: path, relativeTo: docketURL)!)
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        req.setValue("app-ios", forHTTPHeaderField: "X-Docket-Client")
        if let token = Keychain.token { req.setValue("docket_session=\(token)", forHTTPHeaderField: "Cookie") }
        if let json {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: json)
        }
        let result: (Data, URLResponse)
        do { result = try await session.data(for: req) }
        catch { throw APIError(message: "You're offline. Check your connection and try again.", status: 0) }
        guard let http = result.1 as? HTTPURLResponse else { throw APIError(message: "Something went wrong.", status: 0) }
        // Sign-in (and any refresh) arrives as a Set-Cookie header.
        if let headers = http.allHeaderFields as? [String: String],
           let cookie = HTTPCookie.cookies(withResponseHeaderFields: headers, for: docketURL).first(where: { $0.name == "docket_session" }) {
            Keychain.token = cookie.value.isEmpty ? nil : cookie.value
        }
        guard (200..<300).contains(http.statusCode) else {
            let message = (try? JSONSerialization.jsonObject(with: result.0) as? [String: Any])?["error"] as? String
            throw APIError(message: message ?? "Something went wrong. Try again in a moment.", status: http.statusCode)
        }
        return result.0
    }

    /// Lines of an NDJSON stream (Ask Docket's answers, word by word).
    static func lines(_ path: String, json: [String: Any]) -> AsyncThrowingStream<[String: Any], Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    var req = URLRequest(url: URL(string: path, relativeTo: docketURL)!)
                    req.httpMethod = "POST"
                    req.timeoutInterval = 120
                    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
                    req.setValue("app-ios", forHTTPHeaderField: "X-Docket-Client")
                    if let token = Keychain.token { req.setValue("docket_session=\(token)", forHTTPHeaderField: "Cookie") }
                    req.httpBody = try JSONSerialization.data(withJSONObject: json)
                    let (bytes, response) = try await session.bytes(for: req)
                    let http = response as? HTTPURLResponse
                    if !(200..<300).contains(http?.statusCode ?? 0) || !(http?.value(forHTTPHeaderField: "Content-Type") ?? "").contains("ndjson") {
                        var data = Data()
                        for try await b in bytes { data.append(b) }
                        let obj = (try? JSONSerialization.jsonObject(with: data) as? [String: Any]) ?? [:]
                        if (200..<300).contains(http?.statusCode ?? 0) { continuation.yield(obj.merging(["type": "done"]) { a, _ in a }) }
                        else { throw APIError(message: obj["error"] as? String ?? "Couldn't get an answer", status: http?.statusCode ?? 0) }
                        continuation.finish()
                        return
                    }
                    for try await line in bytes.lines where !line.isEmpty {
                        if let obj = try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? [String: Any] { continuation.yield(obj) }
                    }
                    continuation.finish()
                } catch { continuation.finish(throwing: error) }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    /// Decodes off the main thread so large lists never hitch a scroll.
    @concurrent static func get<T: Decodable & Sendable>(_ path: String, as type: T.Type = T.self) async throws -> T {
        try JSONDecoder().decode(T.self, from: await data(path))
    }

    @concurrent static func send<T: Decodable & Sendable>(_ path: String, method: String, body: Data) async throws -> T {
        let json = try JSONSerialization.jsonObject(with: body) as? [String: Any]
        return try JSONDecoder().decode(T.self, from: await data(path, method: method, json: json))
    }
}
