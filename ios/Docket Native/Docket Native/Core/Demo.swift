#if DEBUG
import Foundation

/// Sample data for simulator screenshots only (launch with -demo). Never in Release builds.
enum Demo {
    static var snapshot: Snapshot {
        let cal = Calendar.current
        func at(_ day: Int, _ hour: Int, _ minute: Int = 0) -> String {
            let d = cal.date(byAdding: .day, value: day, to: cal.startOfDay(for: .now))!
            return ISO.string(cal.date(bySettingHour: hour, minute: minute, second: 0, of: d)!)
        }
        let bio = Course(id: "c1", name: "AP Biology", courseCode: "AP Biology", color: "#34C759")
        let eng = Course(id: "c2", name: "English 10", courseCode: "English 10", color: "#FF9500")
        let math = Course(id: "c3", name: "Precalculus", courseCode: "Precalculus", color: "#5856D6")
        func a(_ id: String, _ c: Course, _ name: String, _ day: Int, _ hour: Int, _ status: String, star: Bool = false) -> Assignment {
            Assignment(id: id, courseId: c.id, course: c, name: name, pointsPossible: 40, submissionTypes: ["online_upload"], dueAt: at(day, hour, hour == 23 ? 59 : 0), status: status, starred: star)
        }
        var s = Snapshot()
        s.me = Me(id: "demo", name: "Sam Rivera", email: "sam@example.com", timezone: TimeZone.current.identifier)
        s.courses = [bio, eng, math]
        s.assignments = [
            a("a1", bio, "Lab report: Enzyme activity", 0, 23, "due_today", star: true),
            a("a2", eng, "Reading response, Chapter 7", 0, 23, "due_today"),
            a("a3", math, "Problem set 4.2", 1, 8, "upcoming"),
            a("a4", bio, "Cell transport quiz", 1, 15, "upcoming"),
            a("a5", math, "Unit 4 review", -2, 23, "missing"),
            a("a6", eng, "Essay outline", 4, 23, "upcoming"),
            a("a7", math, "Problem set 4.1", -1, 8, "completed"),
        ]
        s.tasks = [DocketTask(id: "t1", title: "Email Ms. Chen about the lab", dueAt: at(0, 20), completed: false)]
        return s
    }

    static let inbox = [InboxItem(id: "i1", title: "Lab safety reminder", subtitle: "Ms. Chen", symbol: "megaphone", at: .now, unread: true)]
}
#endif
