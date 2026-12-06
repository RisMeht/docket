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
        s.assignments[3].personalNotes = ""
        s.assignments[3].estimateMinutes = 60
        s.assignments[0].score = nil
        s.assignments[5].score = 19
        s.assignments[5].grade = "95%"
        s.tasks[0].subtasks = [Subtask(id: "s1", title: "Print the form", done: true), Subtask(id: "s2", title: "Get it signed", done: false)]
        s.tasks[0].links = [TaskLink(id: "l1", url: "https://example.com/waiver", title: "Waiver form")]
        s.tasks[0].repeat = nil
        // A class schedule (a linked calendar feed) and one Docket event.
        func ev(_ id: String, _ title: String, _ day: Int, _ h: Int, _ m: Int, _ mins: Int, _ color: String) -> CalEvent {
            let d = cal.date(byAdding: .day, value: day, to: cal.startOfDay(for: .now))!
            let st = cal.date(bySettingHour: h, minute: m, second: 0, of: d)!
            return CalEvent(id: id, title: title, start: st, end: st.addingTimeInterval(Double(mins) * 60), allDay: false, color: color, source: "School", location: "Room 204", kind: .event)
        }
        var events: [CalEvent] = []
        for day in -6...13 {
            let wd = cal.component(.weekday, from: cal.date(byAdding: .day, value: day, to: .now)!)
            guard (2...6).contains(wd) else { continue }
            events.append(ev("e\(day)a", "Core Math Intensive", day, 8, 55, 75, "#E5484D"))
            events.append(ev("e\(day)b", "English 9A, Block 6", day, 10, 15, 75, "#F5A524"))
            events.append(ev("e\(day)c", "Lunch", day, 12, 0, 35, "#8E8E93"))
            events.append(ev("e\(day)d", wd % 2 == 0 ? "Chemistry A, Block 8" : "History 9", day, 12, 35, 75, wd % 2 == 0 ? "#7CB342" : "#30A46C"))
        }
        events.append(ev("run", "Long run", 0, 12, 30, 70, "#AF52DE"))
        s.events = events
        s.loadedAt = .now
        return s
    }

    static let inbox = [InboxItem(id: "i1", title: "Lab safety reminder", subtitle: "Announcement", symbol: "megaphone", at: .now, unread: true)]

    static let description = """
    <p>Test 3: Unit Circle Trigonometry, Proofs of Trigonometric Identities, Simplify Trigonometric Expressions and Solving Trig Equations on Thu 12/10 (Block 1) and Fri 12/11 (Block 7).</p>
    <p>Here is a <a href="https://example.com/review">review</a> to prepare for the test. Please review handouts <strong>#10-12 and 14</strong>.</p>
    <ul><li><strong>Radian measure and angles:</strong> define and interpret radian measure; convert between degrees and radians.</li><li><strong>The unit circle:</strong> exact values for special angles.</li></ul>
    """

    static let notes = [Note(id: "n1", title: "Chem lab ideas", body: "Measure reaction time at three temperatures.")]
}
#endif
