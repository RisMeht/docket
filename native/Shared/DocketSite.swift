import Foundation

/// Where the app points, and which pages count as Docket's own.
enum DocketSite {
    /// docketplanner.me, unless the app is launched with
    /// `-DocketURL http://localhost:3000` (Xcode: Scheme > Run > Arguments).
    static let base: URL = {
        if let value = UserDefaults.standard.string(forKey: "DocketURL"),
           let url = URL(string: value), url.scheme != nil, url.host != nil {
            return url
        }
        return URL(string: "https://docketplanner.me")!
    }()

    static let origin: String = {
        var origin = "\(base.scheme!)://\(base.host!)"
        if let port = base.port { origin += ":\(port)" }
        return origin
    }()

    static let start = url("/today")

    static func url(_ path: String) -> URL {
        URL(string: origin + path)!
    }

    /// Docket's own pages stay in the app window; everything else is the
    /// wider web.
    static func owns(_ url: URL?) -> Bool {
        guard let url, let host = url.host?.lowercased(), let ours = base.host?.lowercased() else { return false }
        guard url.scheme == base.scheme, url.port == base.port else { return false }
        return host == ours || host == "www." + ours
    }

    static func owns(host: String, port: Int, scheme: String) -> Bool {
        guard let ours = base.host?.lowercased(), scheme == base.scheme else { return false }
        // WebKit reports a default port as 0.
        return host.lowercased() == ours && port == (base.port ?? 0)
    }

    static let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"

    #if os(macOS)
    static let platform = "mac"
    #else
    static let platform = "ios"
    #endif

    /// Canvas and other school sites check for a real Safari, so the app
    /// says it is one, plus its own name for Docket to recognize.
    #if os(macOS)
    static let userAgentSuffix = "Version/18.6 Safari/605.1.15 DocketApp/\(version)"
    #else
    static let userAgentSuffix = "Version/18.6 Mobile/15E148 Safari/604.1 DocketApp/\(version)"
    #endif

    /// The last Docket page, so the app reopens where the student left off.
    static var lastPage: URL {
        get {
            guard let path = UserDefaults.standard.string(forKey: "lastPath"), path.hasPrefix("/") else { return start }
            return url(path)
        }
        set {
            guard owns(newValue) else { return }
            let path = newValue.path
            // Sign-in screens and one-off handoffs aren't places to come back to.
            let skip = ["/login", "/signup", "/logout", "/canvas-connect", "/forgot-password", "/reset-password", "/verify-email", "/offline"]
            guard !path.hasPrefix("/api/"), !skip.contains(where: { path.hasPrefix($0) }) else { return }
            // Path only: a query like ?action=new-task shouldn't fire again.
            UserDefaults.standard.set(path, forKey: "lastPath")
        }
    }
}
