import SwiftUI

@main struct DocketApp: App {
    @State private var store = Store()
    @State private var checkOff = CheckOff()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .environment(checkOff)
        }
    }
}
