#if DEBUG
import Foundation

/// Sample data for simulator screenshots only: launch with -demo while signed
/// out. A signed-in account always shows its own data. Never in Release builds.
enum Demo {
    static var snapshot: Snapshot {
        let cal = Calendar.current
        func at(_ day: Int, _ hour: Int, _ minute: Int = 0) -> String {
            let d = cal.date(byAdding: .day, value: day, to: cal.startOfDay(for: .now))!
            return ISO.string(cal.date(bySettingHour: hour, minute: minute, second: 0, of: d)!)
        }
        let math = Course(id: "c1", name: "Core Math Intensive Y", courseCode: "Core Math Intensive Y", color: "#E5484D")
        let eng = Course(id: "c2", name: "English 9", courseCode: "English 9", color: "#F5A524")
        let hist = Course(id: "c3", name: "History 9", courseCode: "History 9", color: "#30A46C")
        let chem = Course(id: "c4", name: "CHEM101 Fall 2026", courseCode: "CHEM101 Fall 2026", color: "#7CB342")
        func a(_ id: String, _ c: Course, _ name: String, _ day: Int, _ hour: Int, _ status: String, star: Bool = false, types: [String] = ["online_upload"]) -> Assignment {
            Assignment(id: id, courseId: c.id, course: c, name: name, pointsPossible: 20, submissionTypes: types, dueAt: at(day, hour, hour == 23 ? 59 : 0), completedAt: status == "completed" ? at(day, hour) : nil, status: status, starred: star)
        }
        var s = Snapshot()
        s.me = Me(id: "demo", name: "Alex Rivera", email: "alex@example.com", timezone: TimeZone.current.identifier)
        s.courses = [math, eng, hist, chem]
        s.assignments = [
            a("a1", math, "Handout 17: Intro to Functions", 1, 23, "upcoming", star: true),
            a("a2", hist, "Second Province Reading & Questions", 2, 23, "upcoming"),
            a("a3", eng, "HW for Tuesday 12/8", 2, 8, "upcoming", star: true, types: ["none"]),
            a("a4", math, "Test 3: Unit Circle Trigonometry", 4, 9, "upcoming", star: true, types: ["on_paper"]),
            a("a5", chem, "Mole Conversions Problem Set", 3, 23, "upcoming"),
            a("a6", eng, "In Class Work for Friday 12/4", -1, 15, "completed"),
            a("a7", chem, "CW: Mole Ratios Problem Set", -1, 13, "completed"),
            a("a8", eng, "HW for Friday 12/4", -1, 9, "completed"),
        ]
        s.tasks = [
            DocketTask(id: "t1", title: "Send the field trip waiver", dueAt: at(0, 23, 59), completed: false),
            DocketTask(id: "t2", title: "Get lab images and fill out the experimental design activity", dueAt: at(-1, 23, 59), completed: false),
            DocketTask(id: "t3", title: "Pack gym clothes", dueAt: at(0, 7), completed: true, completedAt: at(0, 7)),
        ]
        s.loadedAt = .now
        return s
    }

    static let inbox = [InboxItem(id: "i1", title: "Lab safety reminder", subtitle: "Announcement", symbol: "megaphone", at: .now, unread: true)]

    static let notes = [Note(id: "n1", title: "Chem lab ideas", body: "Measure reaction time at three temperatures.")]
}
#endif
