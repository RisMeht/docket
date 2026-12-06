import SwiftUI

@main struct DocketApp: App {
    @State private var store = Store()
    @State private var checkOff = CheckOff()
    @State private var router = Router()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .environment(checkOff)
                .environment(router)
        }
    }
}
