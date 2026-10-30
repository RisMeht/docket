import UIKit
import WebKit
import SafariServices
import UserNotifications

/// Docket edge to edge, the way the Home Screen web app looks, with the
/// status bar following the page's theme.
final class WebViewController: UIViewController {
    let browser = Browser(role: .main)
    private let awayBar = AwayBar()
    private let offline = OfflineView()
    private var webTop: NSLayoutConstraint!
    private var webTopAway: NSLayoutConstraint!
    private var statusStyle: UIStatusBarStyle = .default

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "LaunchBackground")
        let web = browser.webView
        web.alpha = 0
        for subview in [web, awayBar, offline] as [UIView] {
            subview.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(subview)
        }
        webTop = web.topAnchor.constraint(equalTo: view.topAnchor)
        webTopAway = web.topAnchor.constraint(equalTo: awayBar.bottomAnchor)
        NSLayoutConstraint.activate([
            webTop,
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            awayBar.topAnchor.constraint(equalTo: view.topAnchor),
            awayBar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            awayBar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            awayBar.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 44),
            offline.topAnchor.constraint(equalTo: view.topAnchor),
            offline.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            offline.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            offline.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])
        awayBar.isHidden = true
        awayBar.back = { [weak self] in self?.backToDocket() }
        awayBar.openInSafari = { [weak self] in
            if let url = self?.browser.webView.url { UIApplication.shared.open(url) }
        }
        offline.isHidden = true
        offline.retry = { [weak self] in self?.browser.retry() }

        browser.ui = self
        Downloads.shared.finished = { [weak self] file in self?.share(file) }
        Downloads.shared.failed = { [weak self] message in
            self?.show(UIAlertController(title: "The download didn't finish.", message: message, preferredStyle: .alert), ok: true)
        }
        browser.load(DocketSite.lastPage)
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in self?.reveal() }
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { statusStyle }

    private func reveal() {
        let web = browser.webView
        guard web.alpha < 1 else { return }
        UIView.animate(withDuration: 0.2) { web.alpha = 1 }
    }

    private func backToDocket() {
        let web = browser.webView
        if let item = web.backForwardList.backList.last(where: { DocketSite.owns($0.url) }) {
            web.go(to: item)
        } else {
            browser.load(DocketSite.lastPage)
        }
    }

    /// Home Screen shortcuts. Before the first page is up, the web app's
    /// own `?action=` link opens the window once it's ready.
    func handle(shortcut type: String) {
        switch type {
        case "new-task":
            if browser.hasLoaded, DocketSite.owns(browser.webView.url) { browser.openUi("new-task") } else { browser.load(DocketSite.url("/today?action=new-task")) }
        case "calendar": browser.hasLoaded ? browser.go("/calendar") : browser.load(DocketSite.url("/calendar"))
        case "inbox": browser.hasLoaded ? browser.go("/inbox") : browser.load(DocketSite.url("/inbox"))
        default: break
        }
    }

    // A hardware keyboard on iPad.
    override var keyCommands: [UIKeyCommand]? {
        [
            UIKeyCommand(title: "New Task", action: #selector(newTask), input: "n", modifierFlags: .command),
            UIKeyCommand(title: "Today", action: #selector(goToday), input: "1", modifierFlags: .command),
            UIKeyCommand(title: "Calendar", action: #selector(goCalendar), input: "2", modifierFlags: .command),
            UIKeyCommand(title: "Inbox", action: #selector(goInbox), input: "3", modifierFlags: .command),
            UIKeyCommand(title: "Reload", action: #selector(reload), input: "r", modifierFlags: .command),
        ]
    }

    @objc private func newTask() { browser.openUi("new-task") }
    @objc private func goToday() { browser.go("/today") }
    @objc private func goCalendar() { browser.go("/calendar") }
    @objc private func goInbox() { browser.go("/inbox") }
    @objc private func reload() { browser.retry() }

    // MARK: Presenting

    private var top: UIViewController {
        var top: UIViewController = self
        while let next = top.presentedViewController { top = next }
        return top
    }

    private func show(_ alert: UIAlertController, ok: Bool = false) {
        if ok { alert.addAction(UIAlertAction(title: "OK", style: .default)) }
        top.present(alert, animated: true)
    }

    private func share(_ file: URL) {
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
        top.present(sheet, animated: true)
    }
}

// MARK: - BrowserUI

extension WebViewController: BrowserUI {
    func openExternally(_ url: URL) {
        if url.scheme == "http" || url.scheme == "https" {
            let safari = SFSafariViewController(url: url)
            safari.dismissButtonStyle = .done
            top.present(safari, animated: true)
        } else {
            UIApplication.shared.open(url)
        }
    }

    func present(_ popup: Browser) {
        let controller = PopupViewController(browser: popup)
        let navigation = UINavigationController(rootViewController: controller)
        navigation.presentationController?.delegate = controller
        top.present(navigation, animated: true)
    }

    func close(_ popup: Browser) {
        var controller: UIViewController? = presentedViewController
        while let current = controller {
            if let navigation = current as? UINavigationController, (navigation.viewControllers.first as? PopupViewController)?.browser === popup {
                current.presentingViewController?.dismiss(animated: true)
                return
            }
            controller = current.presentedViewController
        }
    }

    func alert(_ message: String, confirm: Bool, in browser: Browser, done: @escaping (Bool) -> Void) {
        guard !(top is UIAlertController) else { return done(false) }
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        if confirm { alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done(false) }) }
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done(true) })
        top.present(alert, animated: true)
    }

    func prompt(_ message: String, defaultText: String?, in browser: Browser, done: @escaping (String?) -> Void) {
        guard !(top is UIAlertController) else { return done(nil) }
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addTextField { $0.text = defaultText }
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done(nil) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { [weak alert] _ in done(alert?.textFields?.first?.text ?? "") })
        top.present(alert, animated: true)
    }

    func changed(_ browser: Browser) {
        guard browser === self.browser else {
            (presentedViewController as? UINavigationController).flatMap { $0.viewControllers.first as? PopupViewController }?.update()
            return
        }
        let web = browser.webView
        if browser.hasLoaded { reveal() }
        offline.isHidden = browser.loadError == nil
        let away = browser.isAway
        if awayBar.isHidden == away {
            awayBar.isHidden = !away
            NSLayoutConstraint.deactivate([away ? webTop : webTopAway])
            NSLayoutConstraint.activate([away ? webTopAway : webTop])
        }
        awayBar.host = web.url?.host ?? ""
        let color = away ? nil : web.themeColor
        web.underPageBackgroundColor = color ?? .systemBackground
        let style: UIStatusBarStyle = color.map { $0.isDark ? .lightContent : .darkContent } ?? .default
        if style != statusStyle {
            statusStyle = style
            setNeedsStatusBarAppearanceUpdate()
        }
    }

    func setBadge(_ count: Int) {
        // Only once the student has allowed badges; the app doesn't ask just for this.
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            guard settings.badgeSetting == .enabled else { return }
            UNUserNotificationCenter.current().setBadgeCount(count)
        }
    }
}

private extension UIColor {
    var isDark: Bool {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        guard getRed(&r, green: &g, blue: &b, alpha: &a) else { return false }
        return 0.299 * r + 0.587 * g + 0.114 * b < 0.55
    }
}

// MARK: - A window Docket opened, as a sheet

final class PopupViewController: UIViewController, UIAdaptivePresentationControllerDelegate {
    let browser: Browser
    private let status = UILabel()

    init(browser: Browser) {
        self.browser = browser
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError() }

    private var isCanvas: Bool {
        if case .canvas = browser.role { return true }
        return false
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        let web = browser.webView
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)

        status.font = .preferredFont(forTextStyle: .footnote)
        status.textColor = .secondaryLabel
        status.textAlignment = .center
        status.numberOfLines = 0
        let header = UIView()
        header.backgroundColor = .secondarySystemBackground
        header.translatesAutoresizingMaskIntoConstraints = false
        status.translatesAutoresizingMaskIntoConstraints = false
        header.addSubview(status)
        view.addSubview(header)
        header.isHidden = !isCanvas

        NSLayoutConstraint.activate([
            header.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            header.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            header.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            status.topAnchor.constraint(equalTo: header.topAnchor, constant: 10),
            status.bottomAnchor.constraint(equalTo: header.bottomAnchor, constant: -10),
            status.leadingAnchor.constraint(equalTo: header.layoutMarginsGuide.leadingAnchor),
            status.trailingAnchor.constraint(equalTo: header.layoutMarginsGuide.trailingAnchor),
            web.topAnchor.constraint(equalTo: isCanvas ? header.bottomAnchor : view.safeAreaLayoutGuide.topAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])

        navigationItem.leftBarButtonItem = UIBarButtonItem(systemItem: isCanvas ? .cancel : .done, primaryAction: UIAction { [weak self] _ in
            self?.dismiss(animated: true)
        })
        if !isCanvas {
            navigationItem.rightBarButtonItem = UIBarButtonItem(image: UIImage(systemName: "safari"), primaryAction: UIAction { [weak self] _ in
                if let url = self?.browser.webView.url { UIApplication.shared.open(url) }
            })
        }
        navigationItem.title = isCanvas ? "Connect Canvas" : nil
        update()
    }

    func update() {
        guard isViewLoaded else { return }
        if isCanvas {
            status.text = browser.status
        } else {
            navigationItem.title = browser.webView.title
        }
    }

    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        browser.webView.stopLoading()
    }
}

// MARK: - Pieces

/// Shown when the app has wandered off Docket (a school's sign-in page).
final class AwayBar: UIVisualEffectView {
    var back: (() -> Void)?
    var openInSafari: (() -> Void)?
    var host: String = "" { didSet { label.text = host } }
    private let label = UILabel()

    init() {
        super.init(effect: UIBlurEffect(style: .systemChromeMaterial))
        var config = UIButton.Configuration.plain()
        config.title = "Docket"
        config.image = UIImage(systemName: "chevron.left")
        config.imagePadding = 4
        let backButton = UIButton(configuration: config, primaryAction: UIAction { [weak self] _ in self?.back?() })
        let safari = UIButton(configuration: .plain(), primaryAction: UIAction { [weak self] _ in self?.openInSafari?() })
        safari.setImage(UIImage(systemName: "safari"), for: .normal)
        safari.accessibilityLabel = "Open in Safari"
        label.font = .preferredFont(forTextStyle: .footnote)
        label.textColor = .secondaryLabel
        label.textAlignment = .center
        label.lineBreakMode = .byTruncatingMiddle
        for subview in [backButton, label, safari] as [UIView] {
            subview.translatesAutoresizingMaskIntoConstraints = false
            contentView.addSubview(subview)
        }
        NSLayoutConstraint.activate([
            backButton.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 4),
            backButton.bottomAnchor.constraint(equalTo: contentView.bottomAnchor, constant: -4),
            safari.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -4),
            safari.centerYAnchor.constraint(equalTo: backButton.centerYAnchor),
            label.centerXAnchor.constraint(equalTo: contentView.centerXAnchor),
            label.centerYAnchor.constraint(equalTo: backButton.centerYAnchor),
            label.leadingAnchor.constraint(greaterThanOrEqualTo: backButton.trailingAnchor, constant: 8),
            label.trailingAnchor.constraint(lessThanOrEqualTo: safari.leadingAnchor, constant: -8),
        ])
    }

    required init?(coder: NSCoder) { fatalError() }
}

/// When Docket can't be reached at all.
final class OfflineView: UIView {
    var retry: (() -> Void)?

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .systemBackground
        var content = UIContentUnavailableConfiguration.empty()
        content.image = UIImage(systemName: "wifi.slash")
        content.text = "Can't reach Docket"
        content.secondaryText = "Check your internet connection, then try again."
        var button = UIButton.Configuration.borderedProminent()
        button.title = "Try Again"
        content.button = button
        content.buttonProperties.primaryAction = UIAction { [weak self] _ in self?.retry?() }
        let view = UIContentUnavailableView(configuration: content)
        view.translatesAutoresizingMaskIntoConstraints = false
        addSubview(view)
        NSLayoutConstraint.activate([
            view.topAnchor.constraint(equalTo: topAnchor),
            view.bottomAnchor.constraint(equalTo: bottomAnchor),
            view.leadingAnchor.constraint(equalTo: leadingAnchor),
            view.trailingAnchor.constraint(equalTo: trailingAnchor),
        ])
    }

    required init?(coder: NSCoder) { fatalError() }
}
