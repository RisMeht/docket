import AppKit
import WebKit

/// Docket's window: the web app edge to edge under a title bar that takes
/// the page's own color, plus the bits a browser tab can't do.
final class MainWindowController: NSWindowController, NSWindowDelegate {
    let browser = Browser(role: .main)
    private var popups: [ObjectIdentifier: PopupWindowController] = [:]
    private let awayBar = AwayBar()
    private let offline = OfflineView()
    private var awayHeight: NSLayoutConstraint!

    init() {
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1280, height: 820),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false)
        window.title = "Docket"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.minSize = NSSize(width: 420, height: 560)
        window.tabbingMode = .disallowed
        window.collectionBehavior.insert(.fullScreenPrimary)
        window.isReleasedWhenClosed = false
        window.backgroundColor = .windowBackgroundColor
        window.center()
        window.setFrameAutosaveName("DocketMain")
        super.init(window: window)
        window.delegate = self
        browser.ui = self
        layout()
        Downloads.shared.finished = { file in
            // Bounces the Downloads stack in the Dock, as Safari does.
            DistributedNotificationCenter.default().post(name: .init("com.apple.DownloadFileFinished"), object: file.path)
        }
        Downloads.shared.failed = { [weak self] message in
            self?.sheet("The download didn't finish.", detail: message)
        }
        let zoom = UserDefaults.standard.double(forKey: "pageZoom")
        if zoom > 0 { browser.webView.pageZoom = zoom }
        browser.load(DocketSite.lastPage)
    }

    required init?(coder: NSCoder) { fatalError() }

    private func layout() {
        let content = NSView()
        let web = browser.webView
        web.alphaValue = 0
        for view in [awayBar, web, offline] as [NSView] {
            view.translatesAutoresizingMaskIntoConstraints = false
            content.addSubview(view)
        }
        awayHeight = awayBar.heightAnchor.constraint(equalToConstant: 0)
        NSLayoutConstraint.activate([
            awayBar.topAnchor.constraint(equalTo: content.topAnchor),
            awayBar.leadingAnchor.constraint(equalTo: content.leadingAnchor),
            awayBar.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            awayHeight,
            web.topAnchor.constraint(equalTo: awayBar.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: content.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            offline.topAnchor.constraint(equalTo: content.topAnchor),
            offline.leadingAnchor.constraint(equalTo: content.leadingAnchor),
            offline.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            offline.bottomAnchor.constraint(equalTo: content.bottomAnchor),
        ])
        offline.isHidden = true
        offline.retry = { [weak self] in self?.browser.retry() }
        awayBar.isHidden = true
        awayBar.back = { [weak self] in self?.backToDocket() }
        awayBar.openInBrowser = { [weak self] in
            if let url = self?.browser.webView.url { NSWorkspace.shared.open(url) }
        }
        window?.contentView = content
        // A blank window shouldn't sit there forever if the first page is slow.
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in self?.reveal() }
    }

    private func reveal() {
        let web = browser.webView
        guard web.alphaValue < 1 else { return }
        NSAnimationContext.runAnimationGroup { context in
            context.duration = 0.2
            web.animator().alphaValue = 1
        }
    }

    /// Back to the last Docket page in this window's history.
    private func backToDocket() {
        let web = browser.webView
        if let item = web.backForwardList.backList.last(where: { DocketSite.owns($0.url) }) {
            web.go(to: item)
        } else {
            browser.load(DocketSite.lastPage)
        }
    }

    // MARK: Commands

    func zoom(by step: CGFloat) { zoom(to: browser.webView.pageZoom + step) }

    func zoom(to value: CGFloat) {
        let zoom = min(max(value, 0.5), 2)
        browser.webView.pageZoom = zoom
        UserDefaults.standard.set(zoom, forKey: "pageZoom")
    }

    func printPage() {
        guard let window else { return }
        let operation = browser.webView.printOperation(with: .shared)
        operation.view?.frame = browser.webView.bounds
        operation.runModal(for: window, delegate: nil, didRun: nil, contextInfo: nil)
    }

    // MARK: Closing keeps Docket ready to come back

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        sender.orderOut(nil)
        return false
    }

    fileprivate func sheet(_ message: String, detail: String? = nil, in window: NSWindow? = nil) {
        let alert = NSAlert()
        alert.messageText = message
        alert.informativeText = detail ?? ""
        if let window = window ?? self.window, window.isVisible { alert.beginSheetModal(for: window) } else { alert.runModal() }
    }

    fileprivate func forget(_ popup: PopupWindowController) {
        popups.removeValue(forKey: ObjectIdentifier(popup.browser))
    }
}

// MARK: - BrowserUI

extension MainWindowController: BrowserUI {
    func openExternally(_ url: URL) {
        NSWorkspace.shared.open(url)
    }

    func present(_ popup: Browser) {
        let controller = PopupWindowController(browser: popup, owner: self)
        popups[ObjectIdentifier(popup)] = controller
        controller.showWindow(nil)
    }

    func close(_ popup: Browser) {
        popups[ObjectIdentifier(popup)]?.close()
    }

    func alert(_ message: String, confirm: Bool, in browser: Browser, done: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "OK")
        if confirm { alert.addButton(withTitle: "Cancel") }
        guard let window = browser.webView.window else { return done(alert.runModal() == .alertFirstButtonReturn) }
        alert.beginSheetModal(for: window) { done($0 == .alertFirstButtonReturn) }
    }

    func prompt(_ message: String, defaultText: String?, in browser: Browser, done: @escaping (String?) -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        let field = NSTextField(string: defaultText ?? "")
        field.frame = NSRect(x: 0, y: 0, width: 260, height: 24)
        alert.accessoryView = field
        alert.window.initialFirstResponder = field
        let finish: (NSApplication.ModalResponse) -> Void = { done($0 == .alertFirstButtonReturn ? field.stringValue : nil) }
        guard let window = browser.webView.window else { return finish(alert.runModal()) }
        alert.beginSheetModal(for: window, completionHandler: finish)
    }

    func chooseFiles(_ parameters: WKOpenPanelParameters, in browser: Browser, done: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.canChooseFiles = true
        guard let window = browser.webView.window else { return done(panel.runModal() == .OK ? panel.urls : nil) }
        panel.beginSheetModal(for: window) { done($0 == .OK ? panel.urls : nil) }
    }

    func changed(_ browser: Browser) {
        if browser !== self.browser {
            popups[ObjectIdentifier(browser)]?.update()
            return
        }
        guard let window else { return }
        let web = browser.webView
        window.title = web.title.flatMap { $0.isEmpty ? nil : $0 } ?? "Docket"
        window.backgroundColor = web.themeColor ?? .windowBackgroundColor
        if browser.hasLoaded { reveal() }
        offline.isHidden = browser.loadError == nil
        let away = browser.isAway
        awayBar.isHidden = !away
        awayBar.host = web.url?.host ?? ""
        awayHeight.constant = away ? 40 : 0
    }

    func setBadge(_ count: Int) {
        NSApp.dockTile.badgeLabel = count > 0 ? (count > 99 ? "99+" : "\(count)") : nil
    }
}

// MARK: - A window Docket opened

final class PopupWindowController: NSWindowController, NSWindowDelegate {
    let browser: Browser
    private weak var mainWindow: MainWindowController?

    init(browser: Browser, owner: MainWindowController) {
        self.browser = browser
        self.mainWindow = owner
        let canvas: Bool
        if case .canvas = browser.role { canvas = true } else { canvas = false }
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: canvas ? 1000 : 960, height: canvas ? 760 : 720),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.tabbingMode = .disallowed
        window.minSize = NSSize(width: 420, height: 480)
        window.title = canvas ? "Connect Canvas" : "Docket"
        window.contentView = browser.webView
        if let main = owner.window {
            window.setFrameTopLeftPoint(NSPoint(x: main.frame.minX + 40, y: main.frame.maxY - 40))
        } else {
            window.center()
        }
        super.init(window: window)
        window.delegate = self
        if !canvas { addOpenInBrowser() }
        update()
    }

    required init?(coder: NSCoder) { fatalError() }

    private func addOpenInBrowser() {
        let button = NSButton(title: "Open in Browser", target: self, action: #selector(openInBrowser))
        button.bezelStyle = .accessoryBarAction
        button.controlSize = .small
        let holder = NSView(frame: NSRect(x: 0, y: 0, width: 130, height: 28))
        button.frame = NSRect(x: 0, y: 3, width: 122, height: 22)
        holder.addSubview(button)
        let accessory = NSTitlebarAccessoryViewController()
        accessory.view = holder
        accessory.layoutAttribute = .trailing
        window?.addTitlebarAccessoryViewController(accessory)
    }

    @objc private func openInBrowser() {
        if let url = browser.webView.url { NSWorkspace.shared.open(url) }
    }

    func update() {
        guard let window else { return }
        let web = browser.webView
        if case .canvas = browser.role {
            window.subtitle = browser.status ?? ""
        } else {
            window.title = web.title.flatMap { $0.isEmpty ? nil : $0 } ?? "Docket"
            window.subtitle = web.url?.host ?? ""
        }
    }

    func windowWillClose(_ notification: Notification) {
        browser.webView.stopLoading()
        mainWindow?.forget(self)
    }
}

// MARK: - Pieces

/// Shown when the window has wandered off Docket (a school's sign-in page).
final class AwayBar: NSView {
    var back: (() -> Void)?
    var openInBrowser: (() -> Void)?
    var host: String = "" { didSet { label.stringValue = host } }
    private let label = NSTextField(labelWithString: "")

    override init(frame: NSRect) {
        super.init(frame: frame)
        wantsLayer = true
        layer?.backgroundColor = NSColor.windowBackgroundColor.cgColor
        clipsToBounds = true
        let backButton = NSButton(title: "Back to Docket", image: NSImage(systemSymbolName: "chevron.left", accessibilityDescription: nil)!, target: self, action: #selector(tapBack))
        backButton.bezelStyle = .accessoryBarAction
        let open = NSButton(title: "Open in Browser", target: self, action: #selector(tapOpen))
        open.bezelStyle = .accessoryBarAction
        label.textColor = .secondaryLabelColor
        label.lineBreakMode = .byTruncatingMiddle
        label.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        let divider = NSBox()
        divider.boxType = .separator
        for view in [backButton, label, open, divider] as [NSView] {
            view.translatesAutoresizingMaskIntoConstraints = false
            addSubview(view)
        }
        NSLayoutConstraint.activate([
            backButton.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 10),
            backButton.centerYAnchor.constraint(equalTo: topAnchor, constant: 20),
            label.leadingAnchor.constraint(equalTo: backButton.trailingAnchor, constant: 12),
            label.centerYAnchor.constraint(equalTo: backButton.centerYAnchor),
            open.leadingAnchor.constraint(greaterThanOrEqualTo: label.trailingAnchor, constant: 12),
            open.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -10),
            open.centerYAnchor.constraint(equalTo: backButton.centerYAnchor),
            divider.leadingAnchor.constraint(equalTo: leadingAnchor),
            divider.trailingAnchor.constraint(equalTo: trailingAnchor),
            divider.bottomAnchor.constraint(equalTo: bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) { fatalError() }

    override var wantsUpdateLayer: Bool { true }
    override func updateLayer() {
        layer?.backgroundColor = NSColor.windowBackgroundColor.cgColor
    }

    @objc private func tapBack() { back?() }
    @objc private func tapOpen() { openInBrowser?() }
}

/// When Docket can't be reached at all.
final class OfflineView: NSView {
    var retry: (() -> Void)?

    override init(frame: NSRect) {
        super.init(frame: frame)
        wantsLayer = true
        let icon = NSImageView(image: NSImage(systemSymbolName: "wifi.slash", accessibilityDescription: nil)!)
        icon.symbolConfiguration = .init(pointSize: 34, weight: .regular)
        icon.contentTintColor = .secondaryLabelColor
        let title = NSTextField(labelWithString: "Can't reach Docket")
        title.font = .systemFont(ofSize: 20, weight: .semibold)
        let body = NSTextField(wrappingLabelWithString: "Check your internet connection, then try again.")
        body.alignment = .center
        body.textColor = .secondaryLabelColor
        let button = NSButton(title: "Try Again", target: self, action: #selector(tapRetry))
        button.keyEquivalent = "\r"
        button.controlSize = .large
        let stack = NSStackView(views: [icon, title, body, button])
        stack.orientation = .vertical
        stack.spacing = 10
        stack.setCustomSpacing(18, after: body)
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: centerYAnchor),
            stack.widthAnchor.constraint(lessThanOrEqualToConstant: 360),
        ])
    }

    required init?(coder: NSCoder) { fatalError() }

    override var wantsUpdateLayer: Bool { true }
    override func updateLayer() {
        layer?.backgroundColor = NSColor.windowBackgroundColor.cgColor
    }

    @objc private func tapRetry() { retry?() }
}
