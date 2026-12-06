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
        for i in s.courses.indices { s.courses[i].term = "Fall 2026"; s.courses[i].hasSyllabus = true }
        s.courses[0].currentScore = 91.4; s.courses[0].currentGrade = "A-"
        s.courses[1].currentScore = 96.2; s.courses[1].currentGrade = "A"
        s.courses[2].currentScore = 84.7; s.courses[2].currentGrade = "B"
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
        // Graded work from the last few weeks.
        var graded = [
            a("g1", math, "Quiz 4: Radians", -3, 9, "completed", types: ["on_paper"]),
            a("g2", math, "Handout 16: Arc Length", -6, 23, "completed"),
            a("g3", eng, "Essay: The Odyssey, Book 9", -4, 23, "completed"),
            a("g4", hist, "Unit 3 Test", -5, 10, "completed", types: ["on_paper"]),
            a("g5", hist, "Map Quiz: Mesopotamia", -9, 10, "completed", types: ["on_paper"]),
            a("g6", chem, "Lab 3: Density", -8, 23, "completed"),
            a("g7", eng, "Vocabulary Quiz 6", -10, 9, "completed", types: ["on_paper"]),
        ]
        let marks: [(Double, Double)] = [(18, 20), (20, 20), (47, 50), (41, 50), (17, 20), (23, 25), (10, 10)]
        for i in graded.indices {
            graded[i].pointsPossible = marks[i].1
            graded[i].score = marks[i].0
            graded[i].submittedAt = graded[i].dueAt
        }
        s.assignments += graded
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

    static let topics = [
        Topic(id: "d1", title: "Test 3 moved to Thursday", authorName: "Ms. Krishnan", isAnnouncement: true, postedAt: ISO.string(.now.addingTimeInterval(-5 * 3600)), courseId: "c1", message: "<p>Test 3 is now on <strong>Thursday</strong>. Review handouts 10 to 12 and 14.</p>"),
        Topic(id: "d2", title: "Lab safety reminder", authorName: "Mr. Okafor", isAnnouncement: true, postedAt: ISO.string(.now.addingTimeInterval(-26 * 3600)), courseId: "c4", message: "<p>Goggles on for every lab, no exceptions.</p>"),
        Topic(id: "d3", title: "Book 10 discussion", authorName: "Mrs. Hale", isAnnouncement: false, postedAt: ISO.string(.now.addingTimeInterval(-50 * 3600)), courseId: "c2", message: "<p>Post one question about Circe by Friday.</p>"),
        Topic(id: "d4", title: "Welcome to Unit 4", authorName: "Ms. Krishnan", isAnnouncement: true, postedAt: ISO.string(.now.addingTimeInterval(-6 * 86_400)), courseId: "c1", message: "<p>We start functions this week.</p>"),
    ]

    static func extras(_ courseId: String) -> ClassExtras {
        let teacher = ["c1": "Priya Krishnan", "c2": "Ellen Hale", "c3": "David Moreno", "c4": "Chidi Okafor"][courseId] ?? "Teacher"
        var x = ClassExtras()
        x.people = [CoursePerson(id: "p0", name: teacher, role: "teacher")] + (1...23).map { CoursePerson(id: "p\($0)", name: "Student \($0)", role: "student") }
        x.syllabus = "<p><strong>Welcome!</strong> Homework is due at 11:59 PM. Late work loses 10% a day.</p><ul><li>Tests 50%</li><li>Quizzes 30%</li><li>Homework 20%</li></ul>"
        x.files = [CourseFile(id: "f1", displayName: "Unit 4 Review.pdf", url: "https://example.com/f1", contentType: "application/pdf", size: 482_000, canvasUpdatedAt: ISO.string(.now.addingTimeInterval(-2 * 86_400))),
                   CourseFile(id: "f2", displayName: "Handout 17.pdf", url: "https://example.com/f2", contentType: "application/pdf", size: 210_000, canvasUpdatedAt: ISO.string(.now.addingTimeInterval(-3 * 86_400)))]
        x.pages = [CoursePage(id: "pg1", title: "Class expectations", htmlUrl: "https://example.com/pg1")]
        x.modules = [CourseModule(id: "m1", name: "Unit 4: Functions", state: "started", items: [ModuleItem(title: "Handout 17", type: "Assignment"), ModuleItem(title: "Unit 4 Review", type: "File")]),
                     CourseModule(id: "m2", name: "Unit 3: Trigonometry", state: "completed", items: [ModuleItem(title: "Test 3", type: "Assignment")])]
        x.model = GradeModel(weighted: true, groups: [
            GradeGroup(id: "gr1", name: "Tests", weight: 50, items: [GradeItem(id: "x1", name: "Test 1", points: 100, score: 88), GradeItem(id: "x2", name: "Test 2", points: 100, score: 93), GradeItem(id: "a4", name: "Test 3: Unit Circle Trigonometry", points: 100, score: nil)]),
            GradeGroup(id: "gr2", name: "Quizzes", weight: 30, items: [GradeItem(id: "g1", name: "Quiz 4: Radians", points: 20, score: 18), GradeItem(id: "x3", name: "Quiz 3", points: 20, score: 19)]),
            GradeGroup(id: "gr3", name: "Homework", weight: 20, items: [GradeItem(id: "g2", name: "Handout 16: Arc Length", points: 20, score: 20), GradeItem(id: "a1", name: "Handout 17: Intro to Functions", points: 20, score: nil)]),
        ])
        return x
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
