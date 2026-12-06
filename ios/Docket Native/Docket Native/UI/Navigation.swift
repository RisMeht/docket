import SwiftUI

/// An assignment or task page, by its Item id ("assignment:<id>", "task:<id>").
struct ItemRoute: Hashable { let id: String }

/// Opens an item's page on the current tab's stack.
struct OpenItemAction {
    var action: (Item) -> Void = { _ in }
    func callAsFunction(_ item: Item) { action(item) }
}

extension EnvironmentValues {
    @Entry var openItem = OpenItemAction()
    /// Room the dock takes at the bottom of each tab (scroll views add it).
    @Entry var dockRoom: CGFloat = 0
}

/// A tab's NavigationStack that can push assignment and task pages from any
/// row on it, pushed pages included.
struct DocketStack<Root: View>: View {
    @Binding var path: NavigationPath
    @ViewBuilder var root: Root

    var body: some View {
        let p = $path
        NavigationStack(path: $path) {
            root.navigationDestination(for: ItemRoute.self) { ItemDetailView(route: $0) }
        }
        .environment(\.openItem, OpenItemAction { item in p.wrappedValue.append(ItemRoute(id: item.id)) })
    }
}
