// Prints the 30-day posting plan (markdown) for docs/marketing/VIDEOS-V3.md.
// Run: node scripts/plan.mjs > /tmp/plan.md
const base = {
  "v01-pov-canvas": { cap: "if your school uses Canvas you already know 😭 so I use Docket instead (free)", tags: "#canvas #studytok #highschool #homework #fyp", title: "POV: your school uses Canvas", sounds: ["Gonna Make You Sweat (Everybody Dance Now)", "Whatcha Say - Jason Derulo"] },
  "v02-race": { cap: "same homework, two apps. it wasn't close", tags: "#canvas #studytok #productivity #college #studyhacks", title: "Canvas vs Docket: who finds tonight's homework first?", sounds: ["You Spin Me Round (sped up)", "Gonna Make You Sweat (Everybody Dance Now)"] },
  "v03-not-bad-at-school": { cap: "you're not bad at school. Canvas is just bad at showing you what's due", tags: "#canvas #studytok #highschool #studymotivation #adhd", title: "You're not bad at school, Canvas is just confusing", sounds: ["Coming Up Roses - Harry Styles", "original sound - sweetdreams01.0"] },
  "v04-should-have": { cap: "4 things Canvas should have done years ago. Docket does all 4 (free)", tags: "#canvas #studytok #highschool #college #studytips", title: "4 things Canvas should've done", sounds: ["Whatcha Say - Jason Derulo", "You Spin Me Round (sped up)"] },
  "v05-delete-the-app": { cap: "assignments, grades, messages, turn in, calendar. all in one free app", tags: "#canvas #studytok #college #highschool #apps", title: "Delete the Canvas app. Use this instead.", sounds: ["Gonna Make You Sweat (Everybody Dance Now)", "Whatcha Say - Jason Derulo"] },
  "v06-notification-hell": { cap: "14 notifications and none of them tell you what to do first", tags: "#canvas #studytok #finalsweek #highschool #college", title: "Canvas notifications vs Docket", sounds: ["You Spin Me Round (sped up)", "original sound - sweetdreams01.0"] },
  "v07-missing": { cap: "the worst word on Canvas. Docket shows missing work first so it never sneaks up", tags: "#canvas #missingassignment #studytok #highschool #grades", title: "The worst word on Canvas", sounds: ["original sound - sweetdreams01.0", "Gonna Make You Sweat (Everybody Dance Now)"] },
  "v08-three-seconds": { cap: "every due date this week, color coded, in one tap", tags: "#canvas #studytok #planner #college #organization", title: "Everything due this week in 3 seconds", sounds: ["Whatcha Say - Jason Derulo", "Coming Up Roses - Harry Styles"] },
  "v09-speedrun": { cap: "8 things my planner does in 8 seconds. free, works with your Canvas", tags: "#canvas #studytok #apps #productivity #highschool", title: "8 things Docket does in 8 seconds", sounds: ["You Spin Me Round (sped up)", "Gonna Make You Sweat (Everybody Dance Now)"] },
  "v10-planner-pays-you": { cap: "homework but you get XP, streaks and a weekly league 💎", tags: "#studytok #gamification #canvas #studymotivation #highschool", title: "Your planner pays you", sounds: ["All I Want for Christmas Is You (Dec only)", "Whatcha Say - Jason Derulo"] },
  "v11-ask-docket": { cap: "asked my planner what to do tonight and it knew my actual classes", tags: "#canvas #ai #studytok #homework #college", title: "I asked my planner what to do tonight", sounds: ["Coming Up Roses - Harry Styles", "original sound - sweetdreams01.0"] },
  "v12-finals": { cap: "finals plan: see which class needs you, flashcards from your notes, focus timer. free", tags: "#finals #finalsweek #canvas #studytok #studytips", title: "Finals in 2 weeks and Canvas still has 6 tabs", sounds: ["Last Christmas - Wham! (Dec only)", "Gonna Make You Sweat (Everybody Dance Now)"] },
};
const order = [
  "v12-finals", "v07-missing", "v02-race", "v01-pov-canvas", "v06-notification-hell", "v04-should-have", "v11-ask-docket",
  "v12-finals-hookB", "v09-speedrun", "v10-planner-pays-you", "v03-not-bad-at-school", "v08-three-seconds", "v05-delete-the-app",
  "v07-missing-hookB", "v01-pov-canvas-hookB", "v10-planner-pays-you-hookB", "v06-notification-hell-hookB", "v02-race-hookB",
  "v04-should-have-hookB", "v09-speedrun-hookB", "v11-ask-docket-hookB", "v03-not-bad-at-school-hookB", "v05-delete-the-app-hookB",
  "v12-finals-hookC", "v08-three-seconds-hookB", "v01-pov-canvas-hookC", "v07-missing-hookC", "v02-race-hookC",
  "v06-notification-hell-hookC", "v04-should-have-hookC",
];
const start = new Date(Date.UTC(2026, 11, 9)); // Wed Dec 9, 2026
const rows = order.map((id, i) => {
  const b = base[id.replace(/-hook[BC]$/, "")];
  const d = new Date(start.getTime() + i * 86400000);
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const utm = `docketplanner.me/?utm_source=SOURCE&utm_medium=social&utm_campaign=videos_v3&utm_content=${id}`;
  return `| ${i + 1} | ${day} | \`${id}.mp4\` | ${b.cap} | ${b.tags} | ${b.sounds.join("; ")} | ${b.title} | ${utm} |`;
});
console.log("| # | Date | File (out/final) | Caption | Hashtags | Trending sounds to try | Shorts title | UTM link |");
console.log("|---|---|---|---|---|---|---|---|");
console.log(rows.join("\n"));
