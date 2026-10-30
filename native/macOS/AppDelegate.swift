import AppKit

@main @MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    private var main: MainWindowController!

    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        app.run()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = makeMenu()
        main = MainWindowController()
        main.showWindow(nil)
        NSApp.activate()
    }

    /// Clicking the Dock icon brings the window back, where it was.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag { main.showWindow(nil) }
        return true
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    func applicationDockMenu(_ sender: NSApplication) -> NSMenu? {
        let menu = NSMenu()
        menu.addItem(item("New Task", #selector(newTask), target: self))
        menu.addItem(.separator())
        menu.addItem(item("Today", #selector(goToday), target: self))
        menu.addItem(item("Calendar", #selector(goCalendar), target: self))
        menu.addItem(item("Inbox", #selector(goInbox), target: self))
        return menu
    }

    // MARK: Commands

    private var browser: Browser { main.browser }

    private func show() { main.showWindow(nil) }

    @objc func newTask() { show(); browser.openUi("new-task") }
    @objc func search() { show(); browser.openUi("search") }
    @objc func askDocket() { show(); browser.openUi("assistant") }
    @objc func planTomorrow() { show(); browser.openUi("plan-tomorrow") }
    @objc func reportProblem() { show(); browser.openUi("bug-report") }
    @objc func openSettings() { show(); browser.go("/settings") }
    @objc func goToday() { show(); browser.go("/today") }
    @objc func goCalendar() { show(); browser.go("/calendar") }
    @objc func goInbox() { show(); browser.go("/inbox") }
    @objc func goGrades() { show(); browser.go("/grades") }
    @objc func goNotes() { show(); browser.go("/notes") }
    @objc func goBack() { browser.webView.goBack() }
    @objc func goForward() { browser.webView.goForward() }
    @objc func reload() { browser.retry() }
    @objc func zoomIn() { main.zoom(by: 0.1) }
    @objc func zoomOut() { main.zoom(by: -0.1) }
    @objc func actualSize() { main.zoom(to: 1) }
    @objc func printPage() { main.printPage() }
    @objc func openWebsite() { NSWorkspace.shared.open(DocketSite.base) }

    // MARK: Menu bar

    private func item(_ title: String, _ action: Selector?, _ key: String = "", _ modifiers: NSEvent.ModifierFlags = .command, target: AnyObject? = nil) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
        item.keyEquivalentModifierMask = modifiers
        // No target: the responder chain, which ends at this delegate.
        item.target = target
        return item
    }

    private func menu(_ title: String, _ items: [NSMenuItem]) -> NSMenuItem {
        let menu = NSMenu(title: title)
        items.forEach(menu.addItem)
        let top = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        top.submenu = menu
        return top
    }

    private func makeMenu() -> NSMenu {
        let bar = NSMenu()
        let name = "Docket"

        let services = NSMenuItem(title: "Services", action: nil, keyEquivalent: "")
        services.submenu = NSMenu(title: "Services")
        NSApp.servicesMenu = services.submenu
        bar.addItem(menu(name, [
            item("About \(name)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), target: NSApp),
            .separator(),
            item("Settings…", #selector(openSettings), ","),
            .separator(),
            services,
            .separator(),
            item("Hide \(name)", #selector(NSApplication.hide(_:)), "h", target: NSApp),
            item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option], target: NSApp),
            item("Show All", #selector(NSApplication.unhideAllApplications(_:)), target: NSApp),
            .separator(),
            item("Quit \(name)", #selector(NSApplication.terminate(_:)), "q", target: NSApp),
        ]))

        bar.addItem(menu("File", [
            item("New Task", #selector(newTask), "n"),
            item("Plan Tomorrow", #selector(planTomorrow)),
            .separator(),
            item("Close Window", #selector(NSWindow.performClose(_:)), "w"),
            .separator(),
            item("Print…", #selector(printPage), "p"),
        ]))

        bar.addItem(menu("Edit", [
            item("Undo", Selector(("undo:")), "z"),
            item("Redo", Selector(("redo:")), "z", [.command, .shift]),
            .separator(),
            item("Cut", #selector(NSText.cut(_:)), "x"),
            item("Copy", #selector(NSText.copy(_:)), "c"),
            item("Paste", #selector(NSText.paste(_:)), "v"),
            item("Paste and Match Style", #selector(NSTextView.pasteAsPlainText(_:)), "v", [.command, .option, .shift]),
            item("Delete", #selector(NSText.delete(_:))),
            item("Select All", #selector(NSText.selectAll(_:)), "a"),
            .separator(),
            item("Search Docket…", #selector(search), "k"),
        ]))

        bar.addItem(menu("View", [
            item("Reload Page", #selector(reload), "r"),
            .separator(),
            item("Actual Size", #selector(actualSize), "0"),
            item("Zoom In", #selector(zoomIn), "+"),
            item("Zoom Out", #selector(zoomOut), "-"),
            .separator(),
            item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]),
        ]))

        bar.addItem(menu("Go", [
            item("Back", #selector(goBack), "["),
            item("Forward", #selector(goForward), "]"),
            .separator(),
            item("Today", #selector(goToday), "1"),
            item("Calendar", #selector(goCalendar), "2"),
            item("Inbox", #selector(goInbox), "3"),
            item("Grades", #selector(goGrades), "4"),
            item("Notes", #selector(goNotes), "5"),
            .separator(),
            item("Ask Docket", #selector(askDocket), "j"),
        ]))

        let window = menu("Window", [
            item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
            item("Zoom", #selector(NSWindow.performZoom(_:))),
            .separator(),
            item("Bring All to Front", #selector(NSApplication.arrangeInFront(_:)), target: NSApp),
        ])
        NSApp.windowsMenu = window.submenu
        bar.addItem(window)

        let help = menu("Help", [
            item("Report a Problem…", #selector(reportProblem)),
            item("Docket Website", #selector(openWebsite)),
        ])
        NSApp.helpMenu = help.submenu
        bar.addItem(help)
        return bar
    }
}
