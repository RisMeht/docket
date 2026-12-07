import Link from "next/link";
import type { ReactNode } from "react";

/*
 * Guides for students at /resources. Each one answers a real question
 * students search for, works even if you never use Docket, and only then
 * shows where Docket helps. Keep them honest: describe Canvas as it is
 * (settings vary by school), and only name Docket features that exist.
 * Commercial pages ("Canvas planner", "MyStudyLife alternative") live in
 * GUIDES; these are the how-to side, so the two never compete in search.
 */
export type Article = {
  slug: string;
  title: string;
  description: string;
  eyebrow: string;
  published: string;
  updated?: string;
  minutes: number;
  related: { href: string; label: string }[];
  body: ReactNode;
};

const Tip = ({ children }: { children: ReactNode }) => (
  <p className="rounded-[16px] bg-[#0071e3]/[0.06] px-5 py-4 text-[16px] text-[#1d1d1f]/80">{children}</p>
);

export const ARTICLES: Article[] = [
  {
    slug: "see-all-canvas-assignments",
    title: "How to see all your Canvas assignments in one place",
    description: "Four ways to see every assignment across all your Canvas classes at once: the To Do list, List View, the Calendar and a calendar feed, plus what each one misses.",
    eyebrow: "Canvas how-to",
    published: "2026-12-01",
    minutes: 6,
    related: [{ href: "/canvas-to-do-list", label: "Canvas to-do list" }, { href: "/canvas-calendar", label: "Canvas calendar" }],
    body: (
      <>
        <p>Canvas organizes everything by class. That makes sense for teachers, who each run one course, but you take five to eight of them at once. Checking each class one by one is how assignments slip through. Here is how to get a single list of everything that is due, using only Canvas, and where each method falls short.</p>
        <h2>1. The To Do list on your Dashboard</h2>
        <p>On a computer, open your Canvas Dashboard. On the right side you will usually see a <b>To Do</b> list with upcoming assignments from all your classes. It is the fastest place to look.</p>
        <p>What it misses: it only shows a handful of items, it mixes in things to grade or review, and it only includes work your teachers gave a due date. If a teacher posts something as a page or an announcement instead of an assignment, it won&apos;t appear.</p>
        <h2>2. List View (the Canvas planner)</h2>
        <p>On the Dashboard, open the menu at the top right (the three dots) and choose <b>List View</b>, if your school has it turned on. You get a scrolling list of work by day across every class, and you can check items off.</p>
        <p>What it misses: checking something off in List View doesn&apos;t submit it, so it is easy to lose track of what is actually turned in. It also shows announcements and discussions inline, which makes long weeks hard to scan.</p>
        <h2>3. The Canvas Calendar</h2>
        <p>Click <b>Calendar</b> in the left menu. Each class is a color, and you can switch between week, month and agenda views. Agenda is the closest thing to a full list.</p>
        <p>What it misses: Canvas only lets you show a limited number of calendars at once, so if you have a lot of classes, some may be hidden until you tick them on. Undated work doesn&apos;t appear at all.</p>
        <h2>4. A calendar feed in Google, Apple or Outlook</h2>
        <p>In the Canvas Calendar, look for <b>Calendar Feed</b> (usually at the bottom right). Copy the link and add it to Google Calendar (Other calendars, then From URL) or Apple Calendar (New Calendar Subscription). Your due dates then show up next to everything else in your life.</p>
        <p>What it misses: feeds refresh slowly (Google can take many hours), you can&apos;t check anything off, and every assignment shows as an event at its due time, which clutters the calendar.</p>
        <h2>Which should you use?</h2>
        <p>If you only need a quick look, the To Do list is enough. If you want to actually plan your week, you need something that combines all of these: every class, sorted by when it&apos;s due, with a way to mark what is done and add your own tasks.</p>
        <Tip>That is what Docket was built for. It reads your Canvas and puts every assignment from every class in one list, soonest first, with what&apos;s missing at the top. You can add your own tasks beside them, and turn work in without opening Canvas. It&apos;s free. <Link href="/signup">Try it with your Canvas</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "avoid-missing-canvas-assignments",
    title: "How to stop missing Canvas assignments",
    description: "Why Canvas assignments get missed (hidden modules, late-posted work, notification overload) and a simple system to catch every one before it's due.",
    eyebrow: "Canvas how-to",
    published: "2026-12-01",
    minutes: 6,
    related: [{ href: "/canvas-reminders", label: "Canvas reminders" }, { href: "/canvas-to-do-list", label: "Canvas to-do list" }],
    body: (
      <>
        <p>Most missed assignments aren&apos;t forgotten. They were never seen in the first place. Knowing where they hide is half the fix.</p>
        <h2>Where assignments hide in Canvas</h2>
        <ul>
          <li><b>Inside modules.</b> Some teachers put work in a module page or a file instead of the Assignments list. It may have no due date in Canvas, so it never shows up on your To Do list or Calendar.</li>
          <li><b>Posted late at night.</b> An assignment added after you last checked a class only appears if you check that class again.</li>
          <li><b>In announcements.</b> &quot;Read chapter 4 before Thursday&quot; in an announcement is homework, but Canvas treats it as a message.</li>
          <li><b>Moved due dates.</b> When a teacher changes a date, the old one may still be in your head or your paper planner.</li>
          <li><b>Submitted, but not really.</b> A file that failed to upload, or a quiz that was started and not submitted, can count as missing.</li>
        </ul>
        <h2>Fix your Canvas notifications first</h2>
        <p>In Canvas, go to <b>Account</b>, then <b>Notifications</b>. Turn on notifications for <b>Due Date</b>, <b>Assignment Created</b>, <b>Announcement</b> and <b>Grading</b>, and set them to arrive right away or as a daily summary. Leave everything else on weekly or off. Too many emails is the most common reason students stop reading them.</p>
        <h2>A two-minute daily check</h2>
        <ol>
          <li>Look at everything due in the next three days, across every class.</li>
          <li>Skim new announcements for anything that sounds like homework, and write it down as a task with a date.</li>
          <li>Check your Grades page for anything marked missing. Teachers often accept late work if you ask early.</li>
          <li>Before you close your laptop, confirm that what you turned in today shows as submitted.</li>
        </ol>
        <h2>Give big assignments a start date</h2>
        <p>A due date tells you when it&apos;s too late. For anything that takes more than one night, pick the day you will start and put that on your list too.</p>
        <Tip>Docket does the daily check for you: it brings in new Canvas work every time it syncs, flags what&apos;s missing, shows teacher announcements beside your assignments, and can send reminders before things are due. <Link href="/signup">Get Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "organize-canvas-assignments",
    title: "How to stay organized when all your classes use Canvas",
    description: "A simple system for organizing Canvas assignments across every class: one list, everything captured, time estimates and a weekly reset that takes ten minutes.",
    eyebrow: "Organization",
    published: "2026-12-01",
    minutes: 5,
    related: [{ href: "/canvas-planner", label: "Canvas planner" }, { href: "/homework-planner", label: "Homework planner" }],
    body: (
      <>
        <p>When every class runs on Canvas, you might expect organization to be easy. In practice, each teacher uses Canvas differently: one posts everything in modules, another uses the calendar, a third mostly writes announcements. Your system has to work no matter how the teacher sets things up.</p>
        <h2>Rule 1: One list, not one per class</h2>
        <p>The biggest mistake is organizing by class. You don&apos;t do homework by class, you do it by night. Keep a single list sorted by due date, with the class as a label, not a folder.</p>
        <h2>Rule 2: Capture everything, even if Canvas doesn&apos;t</h2>
        <p>Anything a teacher says out loud, writes on the board or mentions in an announcement goes on the same list with a date. Club deadlines, forms and tests count too. If your list only holds what Canvas tracks, you&apos;ll still be surprised.</p>
        <h2>Rule 3: Estimate time, not just dates</h2>
        <p>Three assignments due tomorrow can mean thirty minutes or four hours. Give each a rough time estimate and you will see heavy nights coming days ahead.</p>
        <h2>Rule 4: A ten-minute weekly reset</h2>
        <ol>
          <li>Sunday evening, look at the next seven days.</li>
          <li>Add anything missing from your list.</li>
          <li>Spot the heaviest night and move work earlier.</li>
          <li>Pick a start day for every project and test.</li>
        </ol>
        <h2>Rule 5: Make turning in part of finishing</h2>
        <p>An assignment isn&apos;t done when you finish writing it. It&apos;s done when Canvas says submitted. Check it off only then.</p>
        <Tip>Docket is built around these rules: one list of every class&apos;s work, your own tasks beside it, time estimates that add up to how many hours of homework you have this week, and Plan tonight to pick what you&apos;ll do and when you&apos;ll finish. <Link href="/signup">Try Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "organize-your-school-week",
    title: "How to organize your school week (a plan that survives Wednesday)",
    description: "A realistic weekly planning routine for high-school and college students: see the whole week, find the heavy night early, plan each evening and leave room for life.",
    eyebrow: "Planning",
    published: "2026-12-01",
    minutes: 5,
    related: [{ href: "/canvas-calendar", label: "Canvas calendar" }, { href: "/homework-planner", label: "Homework planner" }],
    body: (
      <>
        <p>Most weekly plans fall apart by Wednesday because they plan the work but not the time. Here is a routine that plans both, in about fifteen minutes a week and five minutes a night.</p>
        <h2>Sunday: see the whole week</h2>
        <p>Write down every class, practice, shift and event first. Those are the hours you don&apos;t have. Then list every assignment and test due this week, with a rough estimate of how long each will take.</p>
        <h2>Find the heavy night before it finds you</h2>
        <p>Add up the estimates for each night. If Thursday has four hours of work and Monday has forty minutes, move something from Thursday to Monday now, while you still can.</p>
        <h2>Each evening: plan tonight, in order</h2>
        <ol>
          <li>Pick what you will do tonight. Usually that&apos;s what is due tomorrow, plus one piece of something bigger.</li>
          <li>Put it in order: start with something short to get moving, then the hardest thing while you have energy.</li>
          <li>Decide when you&apos;ll stop. A finish time protects sleep and makes the work go faster.</li>
        </ol>
        <h2>Work in focused blocks</h2>
        <p>Twenty-five to fifty minutes on one thing, then a short break, beats three hours of switching tabs. Put your phone in another room for the block.</p>
        <h2>Leave slack</h2>
        <p>Something always comes up. Plan five nights, not seven, and keep one evening light on purpose.</p>
        <Tip>In Docket, your week fills itself in from Canvas. It shows about how many hours of homework the next seven days hold, Plan tonight lets you pick tonight&apos;s work and see when you&apos;ll finish, and the Focus timer tracks your blocks. <Link href="/signup">Get Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "final-grade-calculator",
    title: "How to calculate the grade you need on your final",
    description: "The formula for the score you need on a final exam to reach a target grade, with worked examples for regular and weighted-category classes.",
    eyebrow: "Grades",
    published: "2026-12-01",
    minutes: 5,
    related: [{ href: "/canvas-grade-calculator", label: "Canvas grade calculator" }],
    body: (
      <>
        <p>You know your grade now and how much the final is worth. You want to know the one number that matters: what you need on the final to end up where you want.</p>
        <h2>The formula</h2>
        <p className="overflow-x-auto whitespace-nowrap rounded-[16px] bg-white px-4 py-4 font-mono text-[13px] sm:px-5 sm:text-[15px] shadow-[0_4px_20px_-14px_rgba(0,0,0,0.3)]">needed = (target − current × (1 − w)) ÷ w</p>
        <ul>
          <li><b>current</b> is your grade before the final, as a percent.</li>
          <li><b>target</b> is the final grade you want.</li>
          <li><b>w</b> is the final&apos;s weight, as a decimal (20% is 0.2).</li>
        </ul>
        <h2>Example 1</h2>
        <p>You have an 86% and the final is worth 20%. You want a 90%.</p>
        <p>needed = (90 − 86 × 0.8) ÷ 0.2 = (90 − 68.8) ÷ 0.2 = 21.2 ÷ 0.2 = <b>106%</b>. Out of reach without extra credit, so aim for an 88%: (88 − 68.8) ÷ 0.2 = <b>96%</b>.</p>
        <h2>Example 2</h2>
        <p>You have a 78% and the final is worth 30%. You want an 80%.</p>
        <p>needed = (80 − 78 × 0.7) ÷ 0.3 = (80 − 54.6) ÷ 0.3 = <b>84.7%</b>.</p>
        <h2>When your class uses weighted categories</h2>
        <p>Many classes weight categories, like Tests 50%, Homework 20%, Labs 30%. If the final is part of the Tests category instead of its own weight, the formula above doesn&apos;t apply directly. Work out its effective weight: the final&apos;s points divided by the category&apos;s total points (including the final), times the category weight. A 100-point final in a Tests category with 400 points so far is 100 ÷ 500 × 50% = 10% of your grade.</p>
        <h2>Check the syllabus, not just Canvas</h2>
        <p>The grade Canvas shows can be off if teachers haven&apos;t entered every score, if some assignments don&apos;t count yet, or if the teacher calculates the final grade differently. Your syllabus is the source of truth for weights.</p>
        <Tip>Canvas lets you try what-if scores on the Grades page when your teacher allows it. Docket shows every class&apos;s grade in one place, lets you try what-if scores, and estimates where each grade is heading. <Link href="/signup">Try Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "free-homework-planners",
    title: "Best free homework planners for students (an honest comparison)",
    description: "How the main free ways to plan homework compare: paper planners, Canvas itself, Google Calendar, general to-do apps, student planner apps and Canvas-connected planners.",
    eyebrow: "Comparisons",
    published: "2026-12-01",
    minutes: 6,
    related: [{ href: "/mystudylife-alternative", label: "MyStudyLife alternative" }, { href: "/canvas-student-app-alternative", label: "Canvas Student app alternative" }, { href: "/homework-planner", label: "Homework planner" }],
    body: (
      <>
        <p>The best homework planner is the one you&apos;ll still use in November. This is written by the student who makes Docket, so read it with that in mind. We have tried to be fair about where each option is the better choice.</p>
        <h2>Paper planner</h2>
        <p><b>Good for:</b> people who remember things by writing them down, and classes that don&apos;t use Canvas much. <b>Weak at:</b> anything that changes. Every new or moved assignment has to be copied by hand, and nothing reminds you.</p>
        <h2>Canvas on its own</h2>
        <p><b>Good for:</b> zero setup, and it&apos;s always the source of truth. <b>Weak at:</b> seeing everything together. The To Do list is short, the calendar can hide classes, and there&apos;s no place for work that isn&apos;t in Canvas. See <Link href="/resources/see-all-canvas-assignments">how to see all your Canvas assignments</Link>.</p>
        <h2>Google Calendar with the Canvas feed</h2>
        <p><b>Good for:</b> seeing schoolwork next to the rest of your life. <b>Weak at:</b> tracking work. You can&apos;t check anything off, and the feed can be many hours behind.</p>
        <h2>General to-do apps</h2>
        <p><b>Good for:</b> flexible lists and great mobile apps. <b>Weak at:</b> schoolwork specifically. You type in every assignment yourself, and nothing knows about grades or due date changes.</p>
        <h2>Student planner apps</h2>
        <p><b>Good for:</b> class schedules, timetables and terms, especially if your school doesn&apos;t use an LMS. <b>Weak at:</b> keeping up. Most still need you to enter homework by hand, so they drift out of date when teachers post or move work.</p>
        <h2>Canvas-connected planners (like Docket)</h2>
        <p><b>Good for:</b> students whose classes all use Canvas. Assignments, due dates and grades come in on their own, so the list stays right without typing. <b>Weak at:</b> anything outside Canvas still needs adding by hand, and if your school blocks the connection you&apos;ll need the guided setup.</p>
        <h2>How to choose</h2>
        <ul>
          <li>Most of your work is in Canvas: use a Canvas-connected planner.</li>
          <li>Your school barely uses Canvas: a student planner app or paper.</li>
          <li>You mainly want deadlines next to your schedule: the calendar feed.</li>
        </ul>
        <Tip>Docket is free, with no ads, and fills itself in from Canvas: every class&apos;s assignments, due dates and grades, plus your own tasks. <Link href="/signup">See if it fits you</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "student-productivity-system",
    title: "How to build a student productivity system that lasts",
    description: "A simple, realistic productivity system for students: one inbox for tasks, a weekly plan, nightly priorities, focused work blocks and a reason to keep going.",
    eyebrow: "Productivity",
    published: "2026-12-01",
    minutes: 5,
    related: [{ href: "/homework-planner", label: "Homework planner" }, { href: "/canvas-planner", label: "Canvas planner" }],
    body: (
      <>
        <p>Productivity systems fail for students for one reason: they take more effort to maintain than they save. A system that lasts has very few parts, and each one earns its place.</p>
        <h2>Part 1: One place for everything you have to do</h2>
        <p>Assignments, tests, forms, club deadlines and &quot;email Ms. Lee&quot; all go in one list. If you have two lists, you will trust neither.</p>
        <h2>Part 2: Let tools do the typing</h2>
        <p>Every minute spent copying assignments from Canvas into a planner is a minute that could have been homework. Automate the boring part so you only add what no tool can know.</p>
        <h2>Part 3: A weekly look ahead</h2>
        <p>Once a week, look at the next seven days and spot the crunch. Ten minutes on Sunday saves a panicked Thursday. Our <Link href="/resources/organize-your-school-week">weekly planning routine</Link> walks through it.</p>
        <h2>Part 4: Decide tonight&apos;s work before you start</h2>
        <p>Choose two to four things for tonight and the order you&apos;ll do them in. Starting is the hardest part, and a decision made in advance removes it.</p>
        <h2>Part 5: Focused blocks, then real breaks</h2>
        <p>Work on one thing at a time with a timer. Track how long assignments really take. After a few weeks your estimates get good, and planning gets easy.</p>
        <h2>Part 6: A reason to keep showing up</h2>
        <p>Streaks, a friend doing the same thing, or a small reward for finishing work all help on the days motivation runs out. Pick whatever works for you, but pick something.</p>
        <Tip>Docket was built as this system: Canvas work comes in on its own, your own tasks sit beside it, Plan tonight and the Focus timer handle the evening, and optional rewards (streaks, levels, a weekly league with friends and an avatar you can dress up) give you a reason to come back. <Link href="/signup">Try Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "canvas-notification-settings",
    title: "The best Canvas notification settings for students",
    description: "How to set Canvas notifications so you hear about new assignments, due dates and grades without drowning in email: which to turn on, which to turn off, and where to find them.",
    eyebrow: "Canvas how-to",
    published: "2026-12-07",
    minutes: 5,
    related: [{ href: "/canvas-reminders", label: "Canvas reminders" }, { href: "/canvas-due-dates", label: "Canvas due dates" }],
    body: (
      <>
        <p>Out of the box, Canvas sends a lot of email about some things and nothing about others. Ten minutes in your notification settings fixes that. Exact names vary a little by school and Canvas version, but the layout is the same everywhere.</p>
        <h2>Where to find them</h2>
        <p>On a computer, click <b>Account</b> in the left menu, then <b>Notifications</b>. You&apos;ll see a list of categories (Due Date, Grading, Announcement and so on) and, for each way Canvas can reach you (email, the Canvas app, text), a choice: right away, a daily summary, a weekly summary, or off.</p>
        <h2>Turn these on, right away</h2>
        <ul>
          <li><b>Due Date:</b> tells you when a teacher changes a due date. This is the one most students miss.</li>
          <li><b>Announcement:</b> teachers often post homework or test changes as announcements.</li>
          <li><b>Conversation Message:</b> messages from teachers.</li>
          <li><b>Submission Comment:</b> feedback on your work, which often asks you to fix something.</li>
        </ul>
        <h2>Daily summary is enough for these</h2>
        <ul>
          <li><b>New assignments and Course Content:</b> useful, but noisy if a class posts a lot.</li>
          <li><b>Grading:</b> a daily summary of new grades stops you refreshing the Grades page.</li>
        </ul>
        <h2>Usually safe to turn off</h2>
        <ul>
          <li>Discussion posts you didn&apos;t write (unless your class grades them).</li>
          <li>Account and calendar notifications you never act on.</li>
        </ul>
        <h2>Use one channel per thing</h2>
        <p>If the Canvas app sends push notifications, turn the same categories off in email, or you&apos;ll get everything twice and start ignoring both. Then make an email filter that puts the rest of Canvas mail in its own folder.</p>
        <Tip>Notifications tell you something changed, but not what to do about it. Docket turns the same Canvas updates into one list of what&apos;s due and can remind you before things are due, on your phone or computer. <Link href="/signup">Try Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "canvas-says-missing-but-i-submitted",
    title: "Canvas says an assignment is missing, but you turned it in. What now?",
    description: "Why Canvas marks work as missing when you submitted it, how to check what actually happened, and a short message to send your teacher to get it fixed.",
    eyebrow: "Canvas how-to",
    published: "2026-12-07",
    minutes: 4,
    related: [{ href: "/resources/avoid-missing-canvas-assignments", label: "How to stop missing Canvas assignments" }, { href: "/assignment-tracker", label: "Assignment tracker" }],
    body: (
      <>
        <p>Few things are more stressful than a red Missing label on work you know you did. Most of the time it has a simple cause and an easy fix. Work through these in order.</p>
        <h2>1. Check the submission itself</h2>
        <p>Open the assignment. On the right you should see <b>Submission details</b> or a submitted file with a date. If you see nothing there, Canvas didn&apos;t receive it. Common reasons: the upload didn&apos;t finish, you closed the page before clicking Submit, or a quiz was started but never submitted.</p>
        <h2>2. Check where you turned it in</h2>
        <p>Did you hand it in on paper, by email, or through another site (Google Classroom, Turnitin, a textbook site)? Canvas only knows about work turned in through Canvas. Teachers usually clear the Missing label once they grade the paper copy, which can take days.</p>
        <h2>3. Check the time</h2>
        <p>Canvas marks work missing right after the due time passes with no submission. If you submitted at 11:59 and it was due at 11:59, it may count as late. A Late label isn&apos;t the same as Missing, and many teachers don&apos;t mind a minute.</p>
        <h2>4. If it&apos;s really not there, resubmit</h2>
        <p>If the assignment still accepts submissions, turn it in again now. A late submission is almost always better than a zero.</p>
        <h2>5. Message your teacher, briefly</h2>
        <p>Keep it short and specific. For example:</p>
        <p><i>&quot;Hi Ms. Lee, the Chapter 4 worksheet shows as missing on Canvas. I handed in a paper copy on Tuesday in class. Could you check when you get a chance? Thank you!&quot;</i></p>
        <p>If you submitted on Canvas and it shows the file, include a screenshot of the submission details with the date.</p>
        <Tip>Docket shows missing work at the top of your list as soon as Canvas marks it, so you catch it in a day, not at the end of the quarter. <Link href="/signup">Get Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "email-teacher-for-extension",
    title: "How to ask a teacher for an extension (with examples)",
    description: "When to ask for more time on an assignment, what to say, and three short example emails or Canvas messages students can adapt.",
    eyebrow: "School skills",
    published: "2026-12-07",
    minutes: 4,
    related: [{ href: "/resources/organize-your-school-week", label: "How to organize your school week" }, { href: "/canvas-due-dates", label: "Canvas due dates" }],
    body: (
      <>
        <p>Asking for an extension feels awkward, but teachers get these requests all the time. A clear, early, honest message gets a yes far more often than a late, vague one.</p>
        <h2>Ask before the due date</h2>
        <p>The single biggest factor is timing. Asking two days early shows you&apos;re planning. Asking an hour after the deadline sounds like an excuse, even when it isn&apos;t.</p>
        <h2>What to include</h2>
        <ul>
          <li>Which assignment, by its exact name.</li>
          <li>A short, honest reason. You don&apos;t need to share private details.</li>
          <li>A specific new date you can actually meet.</li>
          <li>What you&apos;ve already done, if anything.</li>
        </ul>
        <h2>Example: a busy week</h2>
        <p><i>&quot;Hi Mr. Patel, I have three tests on Thursday and I&apos;m worried I won&apos;t do my best on the lab report due Friday. Would it be possible to turn it in Monday instead? I&apos;ve finished the data section already. Thanks for considering it.&quot;</i></p>
        <h2>Example: you were sick</h2>
        <p><i>&quot;Hi Ms. Rivera, I was out sick Tuesday and Wednesday and missed the instructions for the essay outline. Could I have until Friday to turn it in? Thank you.&quot;</i></p>
        <h2>Example: something came up at home</h2>
        <p><i>&quot;Hi Dr. Kim, something came up with my family this week and I&apos;m behind. Could I have two extra days on problem set 6? I can also come to office hours if that&apos;s easier.&quot;</i></p>
        <h2>Send it where your teacher reads</h2>
        <p>Many teachers prefer Canvas Inbox messages to email because they&apos;re tied to the class. Check the syllabus for the teacher&apos;s preference and late-work policy first.</p>
        <Tip>Most extension requests come from not seeing a crunch coming. Docket shows every Canvas due date for the week in one list, so you can spot a heavy Thursday on Sunday. <Link href="/signup">Try Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "finals-study-schedule",
    title: "How to make a finals study schedule that actually works",
    description: "A step-by-step way to plan finals week: list every exam, work backward from each date, split topics into small sessions and leave room for the unexpected.",
    eyebrow: "Study skills",
    published: "2026-12-07",
    minutes: 6,
    related: [{ href: "/resources/final-grade-calculator", label: "What do I need on my final?" }, { href: "/canvas-calendar", label: "Canvas calendar" }],
    body: (
      <>
        <p>Finals feel impossible when you think of them all at once. A schedule turns them into a list of small, doable study sessions. This takes about 30 minutes to set up and saves hours of panic.</p>
        <h2>Step 1: List every exam and big deadline</h2>
        <p>Write down each final with its date, time and what it covers. Add any projects or papers due the same weeks. Check Canvas and each syllabus, because some finals are posted only as announcements.</p>
        <h2>Step 2: Decide how much each one matters</h2>
        <p>Work out what each final is worth and what score you need. A final worth 40% of a grade on the edge of a letter deserves more time than one worth 10%. Our <Link href="/resources/final-grade-calculator">final grade guide</Link> shows how to do the math.</p>
        <h2>Step 3: Break each exam into topics</h2>
        <p>Use the review sheet, unit titles or textbook chapters. Each topic becomes a 30 to 60 minute study session.</p>
        <h2>Step 4: Work backward from each exam</h2>
        <p>Put the last review session the day before the exam, then spread the topic sessions over the days before that. Start with the exam that&apos;s first or matters most. Mix subjects within a day so you don&apos;t study one thing for five hours straight.</p>
        <h2>Step 5: Use active studying</h2>
        <p>Practice tests, flashcards and explaining a topic out loud work far better than rereading notes. Put the practice test in the schedule, not just &quot;review chapter 5&quot;.</p>
        <h2>Step 6: Leave empty space</h2>
        <p>Keep one or two blocks free every day. Something always takes longer than planned. If nothing does, you get a break.</p>
        <h2>Step 7: Sleep is part of the plan</h2>
        <p>Memory forms during sleep. An all-nighter before an exam usually costs more than it gains.</p>
        <Tip>Docket can hold the whole plan: Canvas exams and assignments come in on their own, you add study sessions as tasks with dates and time estimates, flashcards live next to them, and the Focus timer keeps sessions honest. <Link href="/signup">Get Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "canvas-weighted-grades",
    title: "How Canvas weighted grades work (and why your grade looks wrong)",
    description: "What assignment groups and weights mean in Canvas, how your total is calculated, and the common reasons a Canvas grade looks lower or higher than you expect.",
    eyebrow: "Grades",
    published: "2026-12-07",
    minutes: 5,
    related: [{ href: "/canvas-grade-calculator", label: "Canvas grade calculator" }, { href: "/resources/final-grade-calculator", label: "What do I need on my final?" }],
    body: (
      <>
        <p>If your Canvas grade doesn&apos;t match what you calculated, the answer is almost always weights. Here&apos;s how they work.</p>
        <h2>Assignment groups and weights</h2>
        <p>Teachers sort work into groups like Homework, Quizzes and Tests. With weighting turned on, each group counts for a set share of your grade, say Homework 20%, Quizzes 30%, Tests 50%. On your Grades page you can often see this in a small table of groups and percentages.</p>
        <h2>How the total is worked out</h2>
        <p>Canvas finds your percentage inside each group (points earned divided by points possible), multiplies it by that group&apos;s weight, and adds them up. So one test can move your grade much more than ten homework assignments.</p>
        <p>Example: Homework 95% at 20% weight, Quizzes 80% at 30%, Tests 70% at 50% gives 19 + 24 + 35 = 78%.</p>
        <h2>Why your grade looks wrong</h2>
        <ul>
          <li><b>Ungraded work counted as zero.</b> Some classes count missing work as zero right away; others leave it out until it&apos;s graded.</li>
          <li><b>A group with nothing graded yet.</b> If no tests are graded, Canvas may leave that group out, so your grade swings when the first test comes back.</li>
          <li><b>Dropped scores.</b> Some teachers drop your lowest quiz, which Canvas applies automatically.</li>
          <li><b>Hidden grades.</b> Teachers can hide totals or hold grades until everyone is graded.</li>
          <li><b>Extra credit</b> entered as its own assignment or group.</li>
        </ul>
        <h2>Try what-if scores</h2>
        <p>On the Grades page, many schools let you click a score and type a different one to see what would happen. It doesn&apos;t change your real grade.</p>
        <Tip>Docket shows every class&apos;s grade in one place, uses each class&apos;s real weights, and lets you try what-if scores to see what you need on the next test. <Link href="/signup">Try Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "what-homework-to-do-first",
    title: "What homework should you do first? A simple way to decide",
    description: "A quick method for choosing the order of tonight's homework: due date, weight, effort and energy, plus the mistakes that make evenings drag.",
    eyebrow: "Productivity",
    published: "2026-12-07",
    minutes: 4,
    related: [{ href: "/homework-planner", label: "Homework planner" }, { href: "/resources/organize-your-school-week", label: "How to organize your school week" }],
    body: (
      <>
        <p>Deciding what to do first often takes longer than it should, and it&apos;s easy to start with whatever is easiest. This four-question check takes a minute.</p>
        <h2>1. What&apos;s due soonest?</h2>
        <p>Anything due tomorrow morning goes first. Anything due in a week can wait unless it&apos;s big.</p>
        <h2>2. What counts the most?</h2>
        <p>Between two things due the same day, do the one worth more of your grade. A test tomorrow beats a 5-point worksheet.</p>
        <h2>3. What&apos;s big and due soon-ish?</h2>
        <p>A project due Friday needs a small piece done tonight, even if nothing else about it is urgent. Big work left to the last day is the main cause of all-nighters.</p>
        <h2>4. When do you have the most energy?</h2>
        <p>Put the hardest thing where your energy is highest. For most people that&apos;s right after a short break, not at 11 pm.</p>
        <h2>Then write the order down</h2>
        <p>List tonight&apos;s two to four things in order with a rough time for each. Seeing &quot;about 2 hours total&quot; makes starting easier.</p>
        <h2>Common mistakes</h2>
        <ul>
          <li>Doing all the quick things first and leaving the hard one for last.</li>
          <li>Switching between assignments every few minutes.</li>
          <li>Planning more than you can finish, then feeling behind.</li>
        </ul>
        <Tip>Docket&apos;s Plan tonight does this with you: pick tonight&apos;s work from every Canvas class, put it in order, and see when you&apos;ll finish. <Link href="/signup">Get Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "pomodoro-for-homework",
    title: "How to use the Pomodoro technique for homework",
    description: "How to use focused work blocks and short breaks for homework, which block lengths suit which tasks, and how to keep your phone from wrecking it.",
    eyebrow: "Study skills",
    published: "2026-12-07",
    minutes: 4,
    related: [{ href: "/resources/student-productivity-system", label: "Build a student productivity system" }, { href: "/homework-planner", label: "Homework planner" }],
    body: (
      <>
        <p>The Pomodoro technique is simple: work on one thing for a set time, take a short break, repeat. It works for homework because it turns &quot;do my homework&quot; into small, finishable chunks.</p>
        <h2>The basic version</h2>
        <ol>
          <li>Pick one assignment.</li>
          <li>Set a timer for 25 minutes and work only on that.</li>
          <li>Take a 5 minute break. Stand up, get water, don&apos;t open a feed.</li>
          <li>After four rounds, take a longer break of 15 to 30 minutes.</li>
        </ol>
        <h2>Adjust the length to the work</h2>
        <ul>
          <li><b>Reading and writing:</b> longer blocks (40 to 50 minutes) help you keep your train of thought.</li>
          <li><b>Problem sets and flashcards:</b> 25 minutes works well.</li>
          <li><b>Something you&apos;re dreading:</b> start with 10 minutes. Starting is the hard part.</li>
        </ul>
        <h2>Deal with your phone first</h2>
        <p>Put it in another room or turn on Focus or Do Not Disturb. One notification can cost several minutes of focus.</p>
        <h2>Track what you finish</h2>
        <p>Write down how many blocks each assignment took. After a couple of weeks you&apos;ll know that a lab report is three blocks, not one, and your plans get realistic.</p>
        <Tip>Docket has a Focus timer built in, right next to your Canvas assignments, and it keeps track of how long your work really takes. <Link href="/signup">Try Docket free</Link>.</Tip>
      </>
    ),
  },
  {
    slug: "set-up-semester",
    title: "Set up your semester in 20 minutes: a checklist for students",
    description: "A short start-of-semester checklist: collect every syllabus date, set up Canvas notifications, choose one planner, and plan the first two weeks.",
    eyebrow: "School skills",
    published: "2026-12-07",
    minutes: 5,
    related: [{ href: "/student-planner-for-canvas", label: "Student planner for Canvas" }, { href: "/resources/canvas-notification-settings", label: "Canvas notification settings" }],
    body: (
      <>
        <p>The first week of a semester decides a lot. Twenty minutes of setup now saves you from finding out about a project in week six. Work through this list once.</p>
        <h2>1. Collect the big dates (5 minutes)</h2>
        <p>Open each class&apos;s syllabus on Canvas. Write down every test, project, paper and final date, even rough ones. These are the dates that sneak up on you, because teachers often don&apos;t post them as assignments until much later.</p>
        <h2>2. Fix your Canvas notifications (5 minutes)</h2>
        <p>Turn on Due Date and Announcement notifications and cut the noise. Our <Link href="/resources/canvas-notification-settings">notification settings guide</Link> lists what to choose.</p>
        <h2>3. Choose one planner (5 minutes)</h2>
        <p>Paper, an app or a calendar: it doesn&apos;t matter which, as long as it&apos;s one. Put the big dates from step 1 in it. If it can fill itself in from Canvas, even better.</p>
        <h2>4. Note how each class works (3 minutes)</h2>
        <p>For each class, note where homework is posted, the late-work policy, and how the grade is weighted. See <Link href="/resources/canvas-weighted-grades">how Canvas weighted grades work</Link>.</p>
        <h2>5. Plan the first two weeks (2 minutes)</h2>
        <p>Look at the next 14 days and pick a regular homework time each day. Habits started in week one tend to stick.</p>
        <Tip>Docket handles most of this checklist for you: it pulls every class, assignment and grade from Canvas, puts them in one planner and calendar, and reminds you before things are due. Add the syllabus dates that aren&apos;t on Canvas yet as your own tasks. <Link href="/signup">Get Docket free</Link>.</Tip>
      </>
    ),
  },
];

export const articleBySlug = (slug: string) => ARTICLES.find((a) => a.slug === slug);
