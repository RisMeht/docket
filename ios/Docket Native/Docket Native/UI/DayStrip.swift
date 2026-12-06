import SwiftUI

/// Seven days from today; a dot means something is due. Lives on Calendar,
/// where tapping a day scrolls the agenda to it.
struct DayStrip: View {
    let days: [StripDay]
    let go: (StripDay) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(spacing: 0) {
            ForEach(days) { d in
                Button { go(d) } label: {
                    VStack(spacing: 5) {
                        Text(d.weekday)
                            .font(.footnote.weight(.medium))
                            .foregroundStyle(d.isToday ? theme.accent : theme.secondaryInk)
                            .lineLimit(1)
                        Text(d.day)
                            .font(.body.weight(.semibold)).monospacedDigit()
                            .foregroundStyle(d.isToday ? theme.onAccent : theme.ink)
                            .frame(width: 36, height: 36)
                            .background { if d.isToday { Circle().fill(theme.accent) } }
                        Circle()
                            .fill(d.count == 0 ? .clear : theme.accent)
                            .frame(width: 5, height: 5)
                    }
                    .frame(maxWidth: .infinity)
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .disabled(d.count == 0)
                .accessibilityLabel("\(d.isToday ? "Today" : d.weekday) \(d.day): \(d.count == 0 ? "nothing due" : "\(d.count) due")")
            }
        }
    }
}
