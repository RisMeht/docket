import SwiftUI

extension View {
    /// A floating glass panel (never put another glass surface inside it).
    func glassPanel(_ radius: CGFloat = 24, padding: CGFloat = 16) -> some View {
        self.padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .glassEffect(.regular, in: .rect(cornerRadius: radius))
    }

    /// A row inside a grouped list: system material, so text reads over any wallpaper.
    func panelRow() -> some View {
        listRowBackground(Rectangle().fill(.thickMaterial))
    }

    /// A list row that draws its own surface.
    func bareRow() -> some View {
        listRowBackground(Color.clear)
            .listRowInsets(EdgeInsets())
            .listRowSeparator(.hidden)
    }

    /// List over the wallpaper with the brief's spacing.
    func wallpaperList() -> some View {
        listStyle(.insetGrouped)
            .listSectionSpacing(12)
            .scrollContentBackground(.hidden)
            .contentMargins(.horizontal, 16, for: .scrollContent)
            .background { Wallpaper() }
    }
}

/// "TODAY  Dec 5  ·  3": a section's heading, first row of its panel.
struct SectionHeading: View {
    let title: String
    var detail = ""
    var count: Int?
    var color: String?
    var highlight = false
    @Environment(\.theme) private var theme
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        HStack(spacing: 8) {
            if let color { Circle().fill(Color(hex: color)).frame(width: 8, height: 8) }
            Text(title.uppercased())
                .font(.caption.weight(.semibold))
                .tracking(1.2)
                .foregroundStyle(highlight ? AnyShapeStyle(theme.accent(scheme)) : AnyShapeStyle(.primary))
            if !detail.isEmpty { Text(detail).font(.footnote).foregroundStyle(.secondary) }
            Spacer()
            if let count { Text(count, format: .number).font(.footnote.weight(.medium)).monospacedDigit().foregroundStyle(.secondary).contentTransition(.numericText()) }
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}
