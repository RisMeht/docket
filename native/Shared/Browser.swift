import WebKit

/// The few things each platform shows its own way.
protocol BrowserUI: AnyObject {
    /// A link that leaves Docket: Safari's in-app view on iPhone, the
    /// default browser on a Mac.
    func openExternally(_ url: URL)
    /// A window Docket opened (a Docket page, or Canvas to connect).
    func present(_ popup: Browser)
    /// window.close(), or Canvas finished connecting.
    func close(_ popup: Browser)
    func alert(_ message: String, confirm: Bool, in browser: Browser, done: @escaping (Bool) -> Void)
    func prompt(_ message: String, defaultText: String?, in browser: Browser, done: @escaping (String?) -> Void)
    /// The address, title, theme color, load error or status changed.
    func changed(_ browser: Browser)
    func setBadge(_ count: Int)
    #if os(macOS)
    func chooseFiles(_ parameters: WKOpenPanelParameters, in browser: Browser, done: @escaping ([URL]?) -> Void)
    #endif
}

/// One web view and everything it decides: what stays in the app, what
/// opens elsewhere, downloads and the Canvas connect window.
@MainActor
final class Browser: NSObject {
    enum Role: Equatable {
        /// The app's own window.
        case main
        /// A window a Docket page opened.
        case popup
        /// The school's Canvas, opened to make Docket's Canvas key.
        case canvas(host: String)
    }

    let role: Role
    let webView: WKWebView
    weak var ui: BrowserUI?
    /// Where a popup sends its results (the app's own window).
    weak var opener: Browser?

    /// Set when the page couldn't load at all (offline, Docket down).
    private(set) var loadError: Error?
    /// The first page has drawn, so the web view can be shown.
    private(set) var hasLoaded = false
    /// For the Canvas window: what's happening, in a sentence.
    private(set) var status: String?

    private var committedOnce = false
    private var connecting = false
    private var observations: [NSKeyValueObservation] = []

    init(role: Role, configuration: WKWebViewConfiguration? = nil) {
        self.role = role
        let configuration = configuration ?? Browser.configuration(for: role)
        webView = WKWebView(frame: .zero, configuration: configuration)
        super.init()
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        #if DEBUG
        if #available(iOS 16.4, macOS 13.3, *) { webView.isInspectable = true }
        #endif
        #if os(iOS)
        webView.allowsLinkPreview = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        #endif
        if role == .main {
            // Popups share this configuration, so their messages come here too.
            configuration.userContentController.add(WeakMessageHandler(self), name: Bridge.handlerName)
        }
        observations = [
            webView.observe(\.url) { [weak self] _, _ in self?.notify() },
            webView.observe(\.title) { [weak self] _, _ in self?.notify() },
            webView.observe(\.themeColor) { [weak self] _, _ in self?.notify() },
        ]
    }

    private nonisolated func notify() {
        Task { @MainActor in self.ui?.changed(self) }
    }

    static func configuration(for role: Role) -> WKWebViewConfiguration {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.applicationNameForUserAgent = DocketSite.userAgentSuffix
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = true
        configuration.preferences.isElementFullscreenEnabled = true
        #if os(iOS)
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.dataDetectorTypes = []
        #endif
        // Canvas is someone else's site: nothing of Docket's runs there.
        if case .canvas = role {} else {
            configuration.userContentController.addUserScript(Bridge.userScript)
        }
        return configuration
    }

    // MARK: What the app asks of the page

    func load(_ url: URL) { webView.load(URLRequest(url: url)) }

    func openUi(_ target: String) { webView.evaluateJavaScript(Bridge.openUi(target)) }

    func go(_ path: String) {
        if DocketSite.owns(webView.url) {
            webView.evaluateJavaScript(Bridge.navigate(path))
        } else {
            load(DocketSite.url(path))
        }
    }

    func retry() {
        loadError = nil
        notify()
        if let url = webView.url, url.absoluteString != "about:blank" { webView.reload() } else { load(DocketSite.lastPage) }
    }

    /// The page is somewhere other than Docket (a school sign-in, a link
    /// that redirected away), so the window offers a way back.
    var isAway: Bool {
        guard role == .main, let url = webView.url, url.scheme?.hasPrefix("http") == true else { return false }
        return !DocketSite.owns(url)
    }

    // MARK: Canvas connect

    /// After each Canvas page loads: once the student is signed in, make
    /// the key with Docket's own connect script (the same one the bookmark
    /// runs on a computer).
    private func connectIfSignedIn() {
        guard case .canvas(let host) = role, !connecting, webView.url?.host?.lowercased() == host else { return }
        let check = "const r = await fetch('/api/v1/users/self', { credentials: 'same-origin', headers: { Accept: 'application/json' } }); return r.ok;"
        webView.callAsyncJavaScript(check, arguments: [:], in: nil, in: .defaultClient) { [weak self] result in
            guard let self, case .success(let value) = result, (value as? Bool) == true, !self.connecting else { return }
            self.connecting = true
            self.status = "Connecting Docket…"
            self.notify()
            Task { await self.runConnectScript() }
        }
    }

    private func runConnectScript() async {
        do {
            let (data, response) = try await URLSession.shared.data(from: DocketSite.url("/connect-docket.js"))
            guard (response as? HTTPURLResponse)?.statusCode == 200, let script = String(data: data, encoding: .utf8) else { throw URLError(.badServerResponse) }
            _ = try? await webView.evaluateJavaScript(script)
        } catch {
            connecting = false
            status = "Couldn't reach Docket. Check your connection."
            notify()
        }
    }

    /// The script finished and tried to open Docket's /canvas-connect page
    /// with the key in the fragment. Hand it to the app's window instead.
    private func finishCanvas(_ fragment: String) {
        guard let opener else { return }
        let handOff = "const f = window.__docketNativeCanvas; return typeof f === 'function' ? f(Object.fromEntries(new URLSearchParams(fragment))) === true : false;"
        opener.webView.callAsyncJavaScript(handOff, arguments: ["fragment": fragment], in: nil, in: .page) { result in
            if case .success(let value) = result, (value as? Bool) == true { return }
            // A page that isn't waiting for it: Docket's own handoff page connects it.
            opener.load(DocketSite.url("/canvas-connect#" + fragment))
        }
        ui?.close(self)
    }
}

// MARK: - Navigation

extension Browser: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if action.shouldPerformDownload { return decisionHandler(.download) }

        switch url.scheme?.lowercased() {
        case "http", "https": break
        case "about", "blob", "data", "javascript": return decisionHandler(.allow)
        default:
            // mailto:, tel:, zoommtg: and the like belong to other apps.
            ui?.openExternally(url)
            return decisionHandler(.cancel)
        }

        // Frames inside a page (Canvas files, videos, documents) load as is.
        guard action.targetFrame?.isMainFrame ?? true else { return decisionHandler(.allow) }

        switch role {
        case .main, .popup:
            if DocketSite.owns(url) { return decisionHandler(.allow) }
            // A link to another site opens there; redirects (signing in with
            // Google or a school's Canvas) stay here and come back on their own.
            if role == .main, action.navigationType == .linkActivated {
                ui?.openExternally(url)
                return decisionHandler(.cancel)
            }
            return decisionHandler(.allow)

        case .canvas(let host):
            guard DocketSite.owns(url) else { return decisionHandler(.allow) }
            decisionHandler(.cancel)
            let fromCanvas = action.sourceFrame.securityOrigin.host.lowercased() == host
            if url.path == "/canvas-connect", fromCanvas {
                finishCanvas(url.fragment ?? "")
            } else {
                // Canvas linked back to Docket: show it in the app's window.
                opener?.load(url)
                ui?.close(self)
            }
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping @MainActor (WKNavigationResponsePolicy) -> Void) {
        let disposition = (response.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition")?.lowercased() ?? ""
        if response.isForMainFrame, !response.canShowMIMEType || disposition.hasPrefix("attachment") {
            return decisionHandler(.download)
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = Downloads.shared
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = Downloads.shared
        // A window opened only to download a file has nothing left to show.
        if role == .popup, !committedOnce { ui?.close(self) }
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        committedOnce = true
        loadError = nil
        if role == .main, let url = webView.url { DocketSite.lastPage = url }
        notify()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if !hasLoaded { hasLoaded = true }
        notify()
        connectIfSignedIn()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    private func failed(_ error: Error) {
        let error = error as NSError
        // Cancelled, or turned into a download / handed elsewhere on purpose.
        if error.code == NSURLErrorCancelled || error.domain == "WebKitErrorDomain" { return }
        let unreachable: Set<Int> = [NSURLErrorNotConnectedToInternet, NSURLErrorTimedOut, NSURLErrorCannotFindHost, NSURLErrorCannotConnectToHost, NSURLErrorNetworkConnectionLost, NSURLErrorDNSLookupFailed, NSURLErrorInternationalRoamingOff, NSURLErrorDataNotAllowed, NSURLErrorSecureConnectionFailed]
        guard unreachable.contains(error.code) else { return }
        loadError = error
        hasLoaded = true
        notify()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}

// MARK: - Windows, dialogs, permissions

extension Browser: WKUIDelegate {
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        let url = action.request.url
        // A school's sign-in that opens its own window: keep it in this one.
        if case .canvas = role {
            webView.load(action.request)
            return nil
        }
        if let url, url.scheme?.hasPrefix("http") == true, !DocketSite.owns(url) {
            ui?.openExternally(url)
            return nil
        }
        // Docket opening one of its own pages (or a blank window it fills in
        // next): a window of the app's own that keeps window.opener working.
        let popup = Browser(role: .popup, configuration: configuration)
        popup.opener = opener ?? self
        popup.ui = ui
        ui?.present(popup)
        return popup.webView
    }

    func webViewDidClose(_ webView: WKWebView) {
        if role != .main { ui?.close(self) }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        guard let ui else { return completionHandler() }
        ui.alert(message, confirm: false, in: self) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        guard let ui else { return completionHandler(false) }
        ui.alert(message, confirm: true, in: self) { completionHandler($0) }
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (String?) -> Void) {
        guard let ui else { return completionHandler(nil) }
        ui.prompt(prompt, defaultText: defaultText, in: self) { completionHandler($0) }
    }

    /// Recording a voice or video answer: Docket itself doesn't need to ask
    /// twice (the system still asks once). Other sites ask as usual.
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
        decisionHandler(DocketSite.owns(host: origin.host, port: origin.port, scheme: origin.protocol) ? .grant : .prompt)
    }

    #if os(macOS)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        guard let ui else { return completionHandler(nil) }
        ui.chooseFiles(parameters, in: self) { completionHandler($0) }
    }
    #endif
}

// MARK: - Messages from Docket's pages

extension Browser: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, DocketSite.owns(host: origin.host, port: origin.port, scheme: origin.protocol),
              let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "badge":
            ui?.setBadge((body["count"] as? NSNumber)?.intValue ?? 0)
        case "connectCanvas":
            let host = (body["host"] as? String ?? "").lowercased()
            guard host.range(of: #"^[a-z0-9-]+(\.[a-z0-9-]+)+$"#, options: .regularExpression) != nil else { return }
            let canvas = Browser(role: .canvas(host: host))
            canvas.opener = self
            canvas.ui = ui
            canvas.status = "Sign in to Canvas. Docket connects as soon as you're in."
            ui?.present(canvas)
            canvas.load(URL(string: "https://\(host)/")!)
        default:
            break
        }
    }
}
