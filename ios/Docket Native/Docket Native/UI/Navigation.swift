import SwiftUI

/// An assignment or task page, by its Item id ("assignment:<id>", "task:<id>").
struct ItemRoute: Hashable { let id: String }

/// Opens an item's page on the current tab's stack.
struct OpenItemAction {
    var action: (Item) -> Void = { _ in }
    func callAsFunction(_ item: Item) { action(item) }
}

/// A class page, optionally opened on one of its tabs.
struct ClassRoute: Hashable { let courseId: String; var tab: ClassTab = .work }

struct OpenClassAction {
    var action: (ClassRoute) -> Void = { _ in }
    func callAsFunction(_ id: String, tab: ClassTab = .work) { action(ClassRoute(courseId: id, tab: tab)) }
}

extension EnvironmentValues {
    @Entry var openItem = OpenItemAction()
    @Entry var openClass = OpenClassAction()
}

/// A tab's NavigationStack that can push assignment and task pages from any
/// row on it, pushed pages included.
struct DocketStack<Root: View>: View {
    @Binding var path: NavigationPath
    @ViewBuilder var root: Root

    var body: some View {
        let p = $path
        NavigationStack(path: $path) {
            root
                .navigationDestination(for: ItemRoute.self) { ItemDetailView(route: $0) }
                .navigationDestination(for: ClassRoute.self) { ClassPage(route: $0) }
        }
        .environment(\.openItem, OpenItemAction { item in p.wrappedValue.append(ItemRoute(id: item.id)) })
        .environment(\.openClass, OpenClassAction { route in p.wrappedValue.append(route) })
    }
}
