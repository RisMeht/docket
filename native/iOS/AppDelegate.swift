import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        // Press and hold the Home Screen icon, like the web app's shortcuts.
        application.shortcutItems = [
            UIApplicationShortcutItem(type: "new-task", localizedTitle: "New Task", localizedSubtitle: nil, icon: UIApplicationShortcutIcon(systemImageName: "plus.circle"), userInfo: nil),
            UIApplicationShortcutItem(type: "calendar", localizedTitle: "Calendar", localizedSubtitle: nil, icon: UIApplicationShortcutIcon(systemImageName: "calendar"), userInfo: nil),
            UIApplicationShortcutItem(type: "inbox", localizedTitle: "Inbox", localizedSubtitle: nil, icon: UIApplicationShortcutIcon(systemImageName: "tray"), userInfo: nil),
        ]
        return true
    }

    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "Docket", sessionRole: session.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        let controller = WebViewController()
        window.rootViewController = controller
        window.makeKeyAndVisible()
        self.window = window
        if let shortcut = options.shortcutItem { controller.handle(shortcut: shortcut.type) }
    }

    func windowScene(_ scene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        (window?.rootViewController as? WebViewController)?.handle(shortcut: shortcutItem.type)
        completionHandler(true)
    }
}
