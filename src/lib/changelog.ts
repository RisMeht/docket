/**
 * What's new in Docket: the version, and every release in plain language.
 *
 * Add a release at the TOP of RELEASES whenever something ships, and bump
 * VERSION to match (a test fails if they drift). Everything on the What's
 * new page, the sidebar badge and the admin "announce this release" button
 * comes from here.
 */
export const VERSION = "1.10.2";

/** Icon names the What's new page knows how to draw. */
export type HighlightIcon = "zap" | "phone" | "sparkles" | "layers" | "mail" | "calendar" | "bug" | "shield" | "target" | "palette" | "bell" | "file";
export type Highlight = { icon: HighlightIcon; title: string; text: string };
export type Release = {
  version: string;
  date: string;
  title: string;
  /** One sentence under the title. */
  summary: string;
  /** The big ones, drawn as tiles. Optional for older releases. */
  highlights?: Highlight[];
  /** The full list. */
  items: string[];
};

export const RELEASES: Release[] = [
  {
    version: "1.10.2",
    date: "2026-10-25",
    title: "More reliable assignment handling",
    summary: "Submission controls, saved drafts and the assistant now agree more closely with your planner.",
    items: [
      "Link, file and text submissions stay available when Canvas has a grade but no recorded submission, or when you marked work done in Docket.",
      "Submission panels explain closed, not-yet-open and excused work instead of saying there is nothing to hand in.",
      "Switching assignments keeps each draft and private note with the right assignment. Successful submissions stay cleared from saved drafts.",
      "The assistant uses the same missing count as Today, including older overdue work. A simple hello no longer generates an unsolicited workload summary.",
    ],
  },
  {
    version: "1.10.1",
    date: "2026-10-25",
    title: "A clearer setup screen",
    summary: "Connect Canvas in a focused space, with simpler instructions and room to follow along.",
    items: [
      "Canvas setup has its own screen before you enter the planner, with a visible Skip for now option.",
      "Shorter instruction cards keep the next action easier to reach on smaller screens.",
      "Real Canvas close-ups show the buttons to find. Date and time have separate instructions, and Watch this step jumps straight to the matching video chapter.",
      "Press Enter after pasting your token to connect. If something goes wrong, your token and progress stay ready to retry.",
    ],
  },
  {
    version: "1.10.0",
    date: "2026-10-25",
    title: "An easier start with Canvas",
    summary: "Connect at your own pace, with one short instruction at a time and a narrated video.",
    highlights: [
      { icon: "file", title: "Follow along", text: "A one-minute video, captions and simple instructions show exactly what to do in Canvas." },
      { icon: "shield", title: "Sign in through Canvas", text: "Schools with Docket access enabled can connect by signing in and approving access, with no token to copy." },
      { icon: "zap", title: "Steadier motion", text: "Buttons, tabs and windows feel steadier when you move through Docket quickly." },
    ],
    items: [
      "Paste any Canvas class or assignment link to choose your school. Search results stay in sync while you type.",
      "The setup guide waits for you at every instruction. It explains required expiration dates and times, including school limits.",
      "Watch a narrated video in a larger window, pause whenever you need, and return to the same instruction.",
      "If connecting fails, your token and progress stay ready for another try.",
      "Canvas sign-in is available in sign-up, onboarding and Settings when your school has enabled Docket's developer key.",
      "Page changes keep your current screen readable while the next one loads. Reduced-motion preferences apply to more of the interface.",
    ],
  },
  {
    version: "1.9.0",
    date: "2026-10-23",
    title: "Plan tonight",
    summary: "Pick what you'll do tonight, say how long each takes, and see when you'll be done.",
    highlights: [
      { icon: "target", title: "Plan tonight", text: "Choose tonight's work, set a finish time and get a timeline with breaks. Move anything that won't fit to tomorrow." },
      { icon: "calendar", title: "Time it'll take", text: "Every assignment can have an estimate and a day you'll work on it." },
      { icon: "layers", title: "Your plan on Today", text: "Tonight's plan sits at the top of Today, in order, with the total time." },
    ],
    items: [
      "The plan button says Plan tonight until 9 PM, then Plan tomorrow. Switch between them in the window.",
      "Set Time it'll take and Work on it in any assignment's window. Estimates show on the assignment's row.",
      "Tomorrow's top 3 now become tomorrow's plan on Today.",
    ],
  },
  {
    version: "1.8.1",
    date: "2026-10-23",
    title: "Hide an assignment from Today",
    summary: "Don't need to see something on Today? Hide it there, and bring it back any time.",
    items: [
      "Hover an assignment and tap the eye to hide it from Today, or use the eye at the top of its window.",
      "It still shows in its class, the calendar and Missing, with an Unhide button.",
      "Everything you've hidden is listed under More, Hidden. There's an Undo right after you hide something, too.",
    ],
  },
  {
    version: "1.8.0",
    date: "2026-10-22",
    title: "Rewards you can actually see",
    summary: "Check-off effects now fill the screen, and everything in Rewards is in one place.",
    highlights: [
      { icon: "sparkles", title: "Big check-off effects", text: "Fireworks, gold coins, a cosmic shockwave, confetti and more burst from the check you just tapped." },
      { icon: "layers", title: "One Rewards hub", text: "Shop, My stuff, League, Badges, Invite, Guide and History are tabs on one page, and Rewards is in the sidebar." },
      { icon: "palette", title: "My stuff", text: "Everything you own by slot. One tap to wear it, with a preview of how you look on the league board." },
    ],
    items: [
      "Every check-off effect was redrawn as a full-screen burst you can't miss. It plays only when something is really done.",
      "Tap any effect in the shop to try it before you buy.",
      "New My stuff tab: wear or take off icons, frames, titles, effects, flames, glows and sounds in one tap.",
      "Rewards has its own sidebar row, and Invite and Guide live inside Rewards as tabs.",
      "The league board shows everyone's icon, frame, title and Guide star.",
      "Invite: a QR code friends can scan off your phone.",
      "New Guides get the whole Guide set in their locker right away.",
      "Turn off Rewards moved into Rewards settings so it isn't one tap away by accident.",
    ],
  },
  {
    version: "1.7.1",
    date: "2026-10-21",
    title: "Tidier greeting card",
    summary: "Your streak and XP no longer overlap Plan tomorrow.",
    items: ["On a new account, or a quiet week, the streak, level and XP sat on top of the Plan tomorrow button. They now stack neatly in one column."],
  },
  {
    version: "1.7.0",
    date: "2026-10-21",
    title: "Invite friends, get 300 gems each",
    summary: "Share your link. When a friend sticks around, you both get gems, and you unlock rewards nobody can buy.",
    highlights: [
      { icon: "sparkles", title: "300 gems each", text: "For you and your friend once they connect Canvas and use Docket on 3 days." },
      { icon: "palette", title: "Invite-only rewards", text: "Recruiter, Squad, the Ambassador frame, the Wildfire flame and Party mode." },
      { icon: "layers", title: "Track your friends", text: "See where each friend is: joined, Canvas, days, paid." },
      { icon: "target", title: "Top inviters", text: "A board of who has brought the most friends." },
    ],
    items: [
      "Find your link under Invite friends in the profile menu or on More.",
      "Friends who join with your link see who invited them, and get the Plus one icon too.",
      "Your own accounts and workspaces don't count, and gems are paid for up to 25 friends.",
    ],
  },
  {
    version: "1.6.0",
    date: "2026-10-21",
    title: "A much bigger shop, and Guide powers",
    summary: "Over 60 new items, a daily deal, mystery boxes, and a dashboard for Docket Guides.",
    highlights: [
      { icon: "sparkles", title: "Mystery box", text: "150 gems for a random item you don't own yet. Could be legendary." },
      { icon: "zap", title: "Deal of the day", text: "One item, 40% off, until midnight." },
      { icon: "palette", title: "60+ new items", text: "Icons, frames, flames, effects, glows, sounds, titles, freeze packs and a Freeze vault." },
      { icon: "target", title: "Guide dashboard", text: "Guides get a weekly stipend, kudos to give, a league shout and a vote." },
    ],
    items: [
      "The shop has filters (All, Can buy, Owned), a Guide shelf of free exclusive items for Docket Guides, and a Gifts from Docket shelf.",
      "Docket Guides have a dashboard: claim a weekly gem stipend, give up to 3 kudos a week to people in their league, post one shout on the league board, and vote in the Guide Council.",
      "Guide shouts show at the top of the league board.",
      "Docket can now gift gems, items and streak freezes.",
    ],
  },
  {
    version: "1.5.14",
    date: "2026-10-21",
    title: "Admin: Rewards, Features and Guides",
    summary: "The admin dashboard now covers the newer parts of Docket.",
    items: ["Admin has new Rewards (streaks, levels, badges, shop, leagues), Features (adoption) and Guides sections, and each student's profile shows their Rewards."],
  },
  {
    version: "1.5.13",
    date: "2026-10-21",
    title: "Docket Guides",
    summary: "A role for loyal students.",
    items: ["Guides get a gold mark on their avatar, a Guide desk in Settings, and a direct line: their ideas and bug reports go to the top, tagged Guide."],
  },
  {
    version: "1.5.12",
    date: "2026-10-16",
    title: "Windows close cleanly",
    summary: "Badge, level-up and what-if windows no longer flash an empty box as they close.",
    items: ["Their contents now stay in place while the window fades away."],
  },
  {
    version: "1.5.11",
    date: "2026-10-16",
    title: "Everyone shows up in the league",
    summary: "Anyone with Canvas connected who used Docket this week is on the board.",
    items: [
      "The league no longer waits for each student to open Rewards. Everyone who connected Canvas and used Docket in the past week is added automatically, and again when a new week starts.",
      "Groups now hold up to 100 students, so you can see everyone in your league.",
    ],
  },
  {
    version: "1.5.10",
    date: "2026-10-16",
    title: "Leagues fill up on their own",
    summary: "Everyone with Rewards on is added to this week's league each day.",
    items: ["Students no longer have to open Docket first. Anyone who hasn't opted out is placed in a league automatically."],
  },
  {
    version: "1.5.9",
    date: "2026-10-15",
    title: "Everyone is in a league",
    summary: "Weekly leagues are on by default. You can still opt out.",
    items: ["You're placed in a league automatically when you open Docket. Leave it any time under Rewards, then League, and rejoin whenever you like."],
  },
  {
    version: "1.5.8",
    date: "2026-10-15",
    title: "More ways to add a Google Calendar",
    summary: "Public calendar links work, not just iCal links.",
    items: ["Paste a Google calendar's Public URL, its embed code, or its calendar ID and Docket finds the feed. The calendar needs to be public."],
  },
  {
    version: "1.5.7",
    date: "2026-10-15",
    title: "Smoother toggles",
    summary: "Toggle switches slide across and fade to color.",
    items: ["The thumb glides with a soft spring and the color fades in, instead of snapping."],
  },
  {
    version: "1.5.4",
    date: "2026-10-15",
    title: "Rubric scores on Grades",
    summary: "Work worth 0 points but scored on a rubric now shows its rubric score.",
    items: ["Grades lists a rubric-only assignment as, for example, 3/4 rubric. It still doesn't count toward the class percent, same as Canvas."],
  },
  {
    version: "1.5.3",
    date: "2026-10-15",
    title: "Easier to read badges",
    summary: "Badge tiles on the Rewards page are solid now, so names and numbers are clear on any theme.",
    items: ["Earned badges have a warm solid tile and bolder progress text.", "Unearned badges are no longer see-through."],
  },
  {
    version: "1.5.2",
    date: "2026-10-15",
    title: "Grades show up in your Inbox",
    summary: "The All tab now includes grades, so nothing hides behind a filter.",
    items: [
      "Inbox All shows posted grades alongside announcements, messages and comments, newest first.",
      "The Feedback filter is still there for just grades and teacher notes.",
    ],
  },
  {
    version: "1.5.1",
    date: "2026-10-15",
    title: "Notifications, redesigned",
    summary: "One clear list, unread first, with a symbol so you can tell at a glance.",
    items: [
      "New things come first, marked with a dot, a NEW tag and a tinted row. Earlier ones sit below.",
      "Each row says what it is (grade, comment, new assignment, due date change, missing, announcement, message), which class, and how long ago.",
      "Tap a row to open it. Mark all read clears everything, and closing the menu after looking clears the rest.",
      "A second tab, Needs you, lists what's missing, due today and due in the next 48 hours.",
      "The bell shows how many are unread, and a small amber dot when something is missing but nothing is new.",
    ],
  },
  {
    version: "1.5.0",
    date: "2026-10-14",
    title: "Quizzes, discussions and a better phone",
    summary: "Take quizzes, join discussions, review classmates and share a family page, all in Docket.",
    highlights: [
      { icon: "target", title: "Take quizzes here", text: "Classic Canvas quizzes with saved answers, a timer and your score." },
      { icon: "layers", title: "Discussions", text: "A Discuss tab with threads, replies, likes and group spaces." },
      { icon: "mail", title: "Smarter Inbox", text: "Attach files, star, archive, delete, search, and drafts that save." },
      { icon: "phone", title: "Phone fixes", text: "A file viewer that works on phones, scrollable class tabs and a tidier More page." },
    ],
    items: [
      "Quizzes run in Docket when Canvas allows it. New Quizzes and lockdown quizzes still open on Canvas, and say so.",
      "The Discuss tab in each class: unread counts, nested replies, likes, starting a discussion, your groups, live sessions and shared docs.",
      "Peer reviews show up in the assignment window with the work to read and a box to review it.",
      "Inbox: attach files, star, archive and delete, search, and Starred, Sent and Archived folders. Drafts of new messages are kept.",
      "PDFs and photos open in a full screen viewer that scrolls and zooms on phones, including files you turned in.",
      "Take a class with you: save pages, the syllabus and files for offline, or download everything as a zip.",
      "Family view: a private read-only page for a parent, with an optional weekly email (Settings, Connections).",
      "Learning outcomes show on each class Grades tab when the class uses them.",
      "More has clearer labels, class tabs scroll sideways on phones, and the class header is shorter on small screens.",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-10-14",
    title: "More of Canvas, inside Docket",
    summary: "Files, syllabus dates, grade tools, activity and office hours, all without leaving.",
    highlights: [
      { icon: "file", title: "Real file browser", text: "Folders, search, sort and bulk download for every class, plus My files with upload." },
      { icon: "calendar", title: "Syllabus dates", text: "Every date in a syllabus becomes a one tap task." },
      { icon: "target", title: "Grade tools", text: "A grade trend, where your points come from, and what you need on a final." },
      { icon: "bell", title: "Notification settings", text: "Choose what pings you, and set quiet hours." },
    ],
    items: [
      "Assignments show attempts left, when they open and close, allowed file types, the late policy, group and peer review notes, and the rubric before it is graded.",
      "Handouts linked in the instructions show up as files you can open or download.",
      "Recent activity gathers grades, feedback, announcements, discussions and messages in one place, and Inbox has a Feedback filter.",
      "Grades has past classes with a GPA estimate, and each class has a Grades tab.",
      "Office hours: sign up for the time slots your teachers open.",
      "A private calendar link puts your due dates in Apple, Google or Outlook Calendar (Settings, Connections).",
      "Notification settings in Settings let you mute kinds of notifications and pick quiet hours.",
      "More is now in the sidebar too.",
    ],
  },
  {
    version: "1.3.1",
    date: "2026-10-14",
    title: "No more pop-ups on load",
    summary: "The welcome screen is gone.",
    items: [
      "Removed the Welcome to Docket 1.0 pop-up, so nothing opens by itself when you load the app.",
      "The Rewards tutorial is still there when you want it, in Settings and on the Rewards page.",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-10-14",
    title: "Know what your teachers do",
    summary: "More notifications, and a simpler way to hand work in.",
    highlights: [
      { icon: "bell", title: "Grades posted", text: "A notification the moment a grade lands or changes." },
      { icon: "calendar", title: "Due date changes", text: "You hear when a teacher moves a deadline." },
      { icon: "file", title: "New assignments", text: "New work shows up with its due date." },
      { icon: "shield", title: "Excused and missing", text: "Know when something is excused or marked missing." },
    ],
    items: [
      "Notifications appear in the bell and as a push, and tapping one opens the assignment.",
      "Teacher comments, announcements and messages notify as before.",
      "The hand-in prompt is simpler: Submit, or Mark done anyway. It no longer sends you to Canvas.",
    ],
  },
  {
    version: "1.2.8",
    date: "2026-10-14",
    title: "Long links no longer break windows",
    summary: "Comments and notes with long links wrap instead of being cut off.",
    items: [
      "Links in comments are tappable and shown shortened.",
      "Long words wrap in comments, notes, announcements and instructions, so nothing is clipped.",
    ],
  },
  {
    version: "1.2.7",
    date: "2026-10-14",
    title: "Photos to PDF, and clearer text",
    summary: "Turn photos into a PDF when you hand work in, and text reads on any background.",
    items: [
      "Attach photos or screenshots, then tap Turn into a PDF. Several photos become one PDF, one per page.",
      "Titles and notes on Rewards and What's new now sit on glass, so they're readable on every theme.",
      "A calmer, more professional Rewards header.",
    ],
  },
  {
    version: "1.2.6",
    date: "2026-10-14",
    title: "Turning Rewards back on",
    summary: "Rewards can always be turned back on.",
    items: [
      "The profile menu shows Turn on Rewards when it's off.",
      "More, the Rewards page and Settings all have a way back in.",
    ],
  },
  {
    version: "1.2.5",
    date: "2026-10-14",
    title: "Better moments",
    summary: "Badges, quests and streak days get a proper little notification.",
    items: [
      "A compact banner drops in for each badge, quest and streak day, with its own artwork.",
      "It disappears on its own, and you can swipe it away or tap it to open Rewards.",
    ],
  },
  {
    version: "1.2.4",
    date: "2026-10-14",
    title: "Quieter XP",
    summary: "No more pop-ups when you finish something.",
    items: [
      "XP now counts up right in your greeting, with a small +10 beside it.",
      "Your title (like Rookie) sits under the streak, and XP is a little easier to read.",
      "New badges show as a quiet toast instead of a large card.",
    ],
  },
  {
    version: "1.2.3",
    date: "2026-10-14",
    title: "Back to your greeting",
    summary: "The greeting card looks like it did, with your streak in the corner.",
    items: [
      "A flame and your streak sit in the top right of the greeting, with a tiny level line under it.",
    ],
  },
  {
    version: "1.2.2",
    date: "2026-10-14",
    title: "A calmer streak card",
    summary: "The streak leads, and level and XP stay quiet.",
    items: [
      "A big flame and streak count sit in your greeting, with the week as seven dots.",
      "Level and XP are one small line underneath.",
    ],
  },
  {
    version: "1.2.1",
    date: "2026-10-14",
    title: "Rings in your greeting",
    summary: "Your progress is now part of the greeting card itself.",
    items: [
      "Three rings beside your greeting show your level, today's quests and this week, with your streak flame in the middle.",
      "The numbers sit next to the rings, and tapping them opens Rewards.",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-10-14",
    title: "Weekly leagues, and Rewards inside your greeting",
    summary: "Compete with other students each week, with progress built right into the Today card.",
    highlights: [
      { icon: "target", title: "Weekly leagues", text: "Ten leagues from Bronze to Diamond, groups of up to 30, reset every Monday." },
      { icon: "shield", title: "Fair by design", text: "Only confirmed work counts in leagues. Half-done check-offs earn half XP." },
      { icon: "layers", title: "One card", text: "Level, streak, week and quests now live inside your greeting." },
      { icon: "bell", title: "Opt out, clearly", text: "Turn Rewards off from the Rewards page, any time." },
    ],
    items: [
      "Leagues are opt-in and show only your first name and last initial. Leave any time.",
      "Ticking off work that Canvas hasn't seen a turn-in for now pays half XP until it's confirmed.",
      "Promotion and demotion happen each Monday, with a recap of how last week went.",
      "A Turn off Rewards button sits right on the Rewards page.",
    ],
  },
  {
    version: "1.1.1",
    date: "2026-10-14",
    title: "Liquid glass Rewards",
    summary: "A new XP toast, and a more refined Today card and Rewards page.",
    items: [
      "The XP pop-up is now a glass toast under the top bar, with a counting number and a burst.",
      "The Today progress card is a liquid glass panel with a segmented quest track.",
      "The Rewards page uses the same lit glass surfaces and XP bar.",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-10-14",
    title: "A bigger shop, and Rewards your way",
    summary: "More worth unlocking, calmer motion, and Rewards can be turned down or off.",
    highlights: [
      { icon: "palette", title: "Flame skins", text: "Blue, emerald, violet, ghost, gold and inferno flames." },
      { icon: "sparkles", title: "New effects", text: "Fireworks, cosmic shockwaves and petals on every check-off." },
      { icon: "shield", title: "Real upgrades", text: "A bigger freeze stash and a free freeze every Monday." },
      { icon: "bell", title: "Sounds", text: "Soft synthesized chimes when you finish something." },
      { icon: "layers", title: "Glows and frames", text: "Color your Today card, and ten avatar frames to collect." },
      { icon: "target", title: "Your choice", text: "Turn Rewards off, shrink the card, or switch on calm mode." },
    ],
    items: [
      "Rewards can be turned off completely. Your progress is kept.",
      "The Today progress card can be hidden or made compact, in Customize or Settings.",
      "The repeating shine and flicker animations are gone; shines play once.",
      "Ten new frames, seven effects, six flame skins, five card glows and four sounds.",
      "New icons drawn as art: Ember, Gemstone and Frost.",
      "Titles you can buy, not only earn.",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-10-14",
    title: "Docket 1.0: Rewards, redesigned",
    summary: "The whole Rewards experience was redrawn, with its own artwork, smoother motion and a tutorial.",
    highlights: [
      { icon: "sparkles", title: "Brand new look", text: "Custom flame, gem, medals and level shield, drawn from scratch." },
      { icon: "target", title: "Quest track", text: "Three daily quests with a bonus for finishing them all." },
      { icon: "layers", title: "A real shop", text: "Rarity tiles with live previews of icons, frames and effects." },
      { icon: "zap", title: "Level-up moments", text: "A proper celebration, and what you unlocked." },
      { icon: "file", title: "Badge details", text: "Tap any badge to see how to earn it and how close you are." },
      { icon: "bell", title: "A tutorial", text: "A one minute walkthrough, any time from Rewards or Settings." },
    ],
    items: [
      "A progress card on Today with a level ring, XP bar, streak flame and the week.",
      "Streak nodes light up in sequence, with freezes shown as ice crystals.",
      "Medals have tiers (bronze, silver, gold, diamond) and a progress arc when locked.",
      "The shop has a sticky balance bar and quick section chips.",
      "Rewards got a welcome sheet and a six step tutorial.",
    ],
  },
  {
    version: "0.10.0",
    date: "2026-10-14",
    title: "Rewards: XP, streaks, badges and a shop",
    summary: "Finishing your work now earns XP, builds streaks and unlocks things worth having.",
    highlights: [
      { icon: "zap", title: "XP for what you finish", text: "Assignments, tasks, early turn-ins and clean days all earn XP." },
      { icon: "target", title: "Daily streaks", text: "Weekends are free, and a streak freeze can save a missed day." },
      { icon: "sparkles", title: "Levels and quests", text: "Level up, and chase three small quests every day." },
      { icon: "layers", title: "24 badges", text: "From your first check-off to a 60 day streak." },
      { icon: "palette", title: "A shop", text: "Spend XP on profile icons, frames, check-off effects and themes." },
      { icon: "shield", title: "Fair by design", text: "Undoing work takes its XP back, and daily limits stop farming." },
    ],
    items: [
      "A progress card on Today with your level, streak, week and quests.",
      "A Rewards page with badges, a shop and your XP history.",
      "Profile icons and avatar frames, shown in the top bar.",
      "Five cinematic themes are now unlocked with XP. The theme you use today stays yours.",
      "Check-off effects: gold, rainbow, stars and confetti.",
      "Titles you earn with badges.",
    ],
  },
  {
    version: "0.9.0",
    date: "2026-10-13",
    title: "Faster windows, a floating tab bar, a glassier assistant",
    summary: "Docket should now feel quick and smooth everywhere, on a computer and on your phone.",
    highlights: [
      { icon: "zap", title: "Windows open instantly", text: "Assignments and tasks open the moment you tap, and close cleanly." },
      { icon: "phone", title: "A floating tab bar", text: "Glass lens that follows your finger on phones." },
      { icon: "sparkles", title: "A glassier assistant", text: "A clearer orb, and only the orb is tappable." },
      { icon: "layers", title: "Smooth page switches", text: "Pages crossfade instead of flashing." },
      { icon: "target", title: "What if grades", text: "Try a score and see how it moves your class grade." },
      { icon: "file", title: "Rubric feedback", text: "See exactly how a teacher scored each criterion." },
    ],
    items: [
      "Assignments and tasks open instantly, and close cleanly without flashes or leftovers.",
      "New floating glass tab bar on phones with a lens that follows your finger.",
      "The assistant orb is glassier, and its tap area is exactly the orb.",
      "Page switches crossfade smoothly instead of flashing.",
      "The installed desktop app opens full screen with no title bar.",
      "See your teacher's rubric feedback, and try What if on any class's grade.",
      "Privacy policy and terms are now part of the site.",
      "Moving between pages no longer reloads the whole app, and it uses much less data.",
      "What's new lives in Settings, so you can always see what changed.",
      "Switching between classes and pages feels quicker: class pages are loaded ahead of your tap, and a slow switch shows a thin progress line instead of freezing.",
      "The iPhone home-screen app now fills the whole screen, with no bare strip at the bottom.",
      "Background pictures are kept on your device, so themes show up even on slow Wi-Fi.",
      "Marking a task done from its window now checks it off smoothly in your list.",
    ],
  },
  {
    version: "0.8.0",
    date: "2026-10-11",
    title: "Write to teachers, reply to posts",
    summary: "Talk to your teachers without leaving Docket.",
    items: [
      "Start a new Canvas message to a teacher from the Inbox.",
      "Reply to discussions and announcements without leaving Docket.",
      "Files attached to messages and announcements show up in the Inbox.",
      "A tab bar for phones, and the app's title bar follows your theme.",
      "A restyled assistant orb in your theme's colors.",
    ],
  },
  {
    version: "0.7.0",
    date: "2026-10-07",
    title: "Tasks, focus and an assistant that knows more",
    summary: "Tasks became first class, and the assistant got a lot more useful.",
    items: [
      "A full task window: steps, class, reminders, repeating tasks, time estimate and a focus timer.",
      "Files, pages and materials open in Docket instead of downloading.",
      "A new check-off animation, and rows fold away together once you're done checking.",
      "An Everything tab on Today, sorted by date or by class.",
      "A stronger assistant: it covers your calendar, teachers and settings, and helps with general study questions.",
      "Cinematic backgrounds for every theme, with a live preview and quick switching.",
      "An admin command center: overview, live view, student detail, messages, broadcasts and usage.",
    ],
  },
  {
    version: "0.6.0",
    date: "2026-10-06",
    title: "A smarter assistant and calmer Today",
    summary: "A smarter assistant and a calmer Today.",
    items: [
      "The assistant answers with tappable assignment cards, and only opens links from your own data.",
      "Today tabs are This week, Next week, Later and Done; Missing is always one tap away.",
      "A big alert on Today when Canvas stops syncing or your token expires.",
      "Calendar: a separate all-day row, and '+N more' opens in place.",
      "The assignment window shows the class, property chips, a calendar-style due card and a score ring.",
      "Faster, lighter syncing that only writes what changed.",
    ],
  },
  {
    version: "0.5.0",
    date: "2026-10-03",
    title: "A real phone app and a new look",
    summary: "Docket became a real phone app, with a fresh look.",
    items: [
      "Docket works like a phone app: full-height layout, offline mode, home-screen badge and pull to sync.",
      "A new landing page, a living assistant orb and a floating glass sidebar and top bar.",
      "Seventeen animated backgrounds, with a live theme studio and photo themes of your own.",
      "Workspaces with their own colors, logos and themes, and sharing with another Docket account.",
      "Teacher comments in the Inbox, with replies and links straight to the comment.",
      "A hands-on tutorial, and calmer, plainer wording across the app.",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-10-01",
    title: "Calendar overhaul and search",
    summary: "A real calendar, and search that finds everything.",
    items: [
      "A real week and day time grid, with your school calendars, Canvas events and assignments together.",
      "Calendar links bring in past days with no limit on events.",
      "Instant search of everything, with a preview pane, Ask Docket and jump-to tiles.",
      "Teacher comments, uploads over 4 MB, and symbols for how each assignment is turned in.",
      "Plan tomorrow and the theme studio were rebuilt.",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-09-30",
    title: "Turning work in, simply",
    summary: "Handing work in got simple.",
    items: [
      "Turn in files, photos, text or links from Docket, with progress, previews and drafts that save.",
      "Phone camera scan, and big photos shrink to fit.",
      "Past classes and their work are hidden automatically.",
      "Rows collapse smoothly everywhere.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-09-29",
    title: "A simpler app",
    summary: "A shorter, quieter app.",
    items: [
      "A shorter sidebar with Classes, and a top bar with just search, new task, updates and you.",
      "Custom accent colors, and the option to pause the background.",
      "Numbers roll like an odometer, and marking done is one continuous motion.",
      "A friendlier error page that retries on its own.",
    ],
  },
];

/** The build this page is running (set at build time from the git commit). */
export const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "dev";
