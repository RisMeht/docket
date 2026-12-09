import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT } from "../theme";

/*
 * A recreated, generic "school LMS" page in the style students complain about:
 * gray, dense, tiny type, six tabs, red MISSING labels. Built from scratch:
 * no real Canvas page, no logos, no Instructure marks.
 */

const TABS = ["Dashboard", "AP Biology > Modules", "Assignments", "Grades", "Inbox (14)", "Calendar"];
const NAV = ["Account", "Dashboard", "Courses", "Calendar", "Inbox", "History", "Help"];
const COURSE_NAV = ["Home", "Announcements", "Modules", "Assignments", "Discussions", "Grades", "People", "Pages", "Files", "Syllabus", "Quizzes", "Outcomes", "Collaborations"];

type Row = { t: string; due: string; pts: string; flag?: "missing" | "late" | "" };
const ROWS: Row[] = [
  { t: "Cell respiration lab report", due: "Due Dec 4 at 11:59pm", pts: "50 pts", flag: "missing" },
  { t: "Unit 4 notecards", due: "Due Dec 9 at 11:59pm", pts: "10 pts" },
  { t: "Reading check: ch. 9 (Quiz)", due: "Available until Dec 10 | Due Dec 10 at 8am", pts: "5 pts" },
  { t: "Mitosis diagram", due: "Due Nov 30 at 11:59pm", pts: "10 pts", flag: "late" },
  { t: "Primary source analysis", due: "Due Dec 10 at 11:59pm", pts: "25 pts" },
  { t: "Unit 4 Test (Module 6, Week 14, Part B)", due: "Due Dec 11 at 9:59am", pts: "100 pts" },
  { t: "Gatsby chapter 5 annotations", due: "Due Dec 8 at 11:59pm", pts: "15 pts" },
  { t: "Discussion: Nick as narrator - reply to 2 peers", due: "Due Dec 3 at 11:59pm", pts: "10 pts", flag: "missing" },
  { t: "Stoichiometry worksheet", due: "Due Dec 9 at 11:59pm", pts: "20 pts" },
  { t: "Field trip form (ungraded)", due: "No due date", pts: "-- pts" },
  { t: "Problem set 7.3", due: "Due Dec 8 at 11:59pm", pts: "20 pts" },
  { t: "Lab: limiting reagents", due: "Due Dec 12 at 11:59pm", pts: "30 pts" },
  { t: "Vocab quiz: el viaje", due: "Due Dec 9 at 8:59am", pts: "15 pts" },
  { t: "Essay draft: the American Dream", due: "Due Dec 11 at 11:59pm", pts: "40 pts" },
];

export const Chaos: React.FC<{ variant?: "assignments" | "missing" | "tabs"; dim?: boolean }> = ({ variant = "assignments", dim }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const activeTab = variant === "tabs" ? Math.floor(frame / 5) % TABS.length : 2;
  const drift = interpolate(frame, [0, 90], [1.0, 1.06]);
  const shake = variant === "missing" && frame > 8 && frame < 20 ? Math.sin(frame * 2.3) * 9 : 0;
  const stamp = spring({ frame: frame - 8, fps, config: { damping: 9, mass: 0.6 } });
  const focus = variant === "missing" ? interpolate(spring({ frame, fps, config: { damping: 20 } }), [0, 1], [1, 1.55]) : 1;
  return (
    <div style={{ position: "absolute", inset: 0, background: "#c9cdd1", overflow: "hidden", fontFamily: "Helvetica, Arial, sans-serif", filter: dim ? "saturate(0.6) brightness(0.9)" : undefined }}>
      <div style={{ position: "absolute", left: -120, top: 140, width: 1320, transform: `scale(${drift * focus}) translateX(${shake}px)`, transformOrigin: variant === "missing" ? "45% 22%" : "50% 30%" }}>
        {/* browser tabs */}
        <div style={{ display: "flex", gap: 4, padding: "10px 10px 0", background: "#dfe1e5" }}>
          {TABS.map((t, i) => (
            <div key={t} style={{ flex: 1, padding: "14px 16px", fontSize: 20, color: "#3c4043", background: i === activeTab ? "#fff" : "#dfe1e5", borderRadius: "10px 10px 0 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", borderRight: "1px solid #c4c7cc" }}>
              ● {t}
            </div>
          ))}
        </div>
        <div style={{ background: "#fff", padding: "10px 20px", borderBottom: "1px solid #ddd", fontSize: 20, color: "#5f6368" }}>
          🔒 lms.yourschool.edu/courses/48213/{TABS[activeTab].toLowerCase().replace(/[^a-z]+/g, "_")}
        </div>
        <div style={{ display: "flex", background: "#fff", height: 1900 }}>
          {/* global nav */}
          <div style={{ width: 120, background: "#3b4650", paddingTop: 20 }}>
            {NAV.map((n) => (
              <div key={n} style={{ color: "#e8eaed", fontSize: 15, textAlign: "center", padding: "18px 0" }}>
                <div style={{ width: 40, height: 40, borderRadius: 20, border: "3px solid #e8eaed", margin: "0 auto 6px" }} />
                {n}
              </div>
            ))}
          </div>
          {/* course nav */}
          <div style={{ width: 230, padding: "24px 18px", borderRight: "1px solid #e5e5e5" }}>
            <div style={{ fontSize: 17, color: "#777", marginBottom: 12 }}>Fall 2026 - AP BIO-04 (Per. 3) SEC 2</div>
            {COURSE_NAV.map((n) => (
              <div key={n} style={{ fontSize: 21, color: n === "Assignments" ? "#000" : "#2d6ca2", padding: "9px 0", borderLeft: n === "Assignments" ? "4px solid #2d6ca2" : "4px solid transparent", paddingLeft: 10 }}>{n}</div>
            ))}
          </div>
          {/* main */}
          <div style={{ flex: 1, padding: "24px 26px" }}>
            <div style={{ fontSize: 18, color: "#2d6ca2", marginBottom: 14 }}>AP-BIO-04-F26 › Assignments</div>
            <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
              <div style={{ flex: 1, border: "1px solid #c7cdd1", borderRadius: 4, padding: "10px 12px", fontSize: 19, color: "#888" }}>Search for Assignment</div>
              <div style={{ border: "1px solid #c7cdd1", borderRadius: 4, padding: "10px 14px", fontSize: 19, color: "#333", background: "#f5f5f5" }}>Show By Date</div>
              <div style={{ border: "1px solid #c7cdd1", borderRadius: 4, padding: "10px 14px", fontSize: 19, color: "#333", background: "#f5f5f5" }}>Show By Type</div>
            </div>
            {["Overdue Assignments", "Upcoming Assignments", "Undated Assignments", "Past Assignments"].map((g, gi) => (
              <div key={g} style={{ marginBottom: 10 }}>
                <div style={{ background: "#f5f5f5", border: "1px solid #c7cdd1", padding: "12px 14px", fontSize: 20, fontWeight: 700, color: "#2d3b45" }}>▾ {g}</div>
                {ROWS.slice(gi * 4, gi * 4 + 4 + (gi === 3 ? 2 : 0)).map((r) => (
                  <div key={r.t} style={{ display: "flex", alignItems: "center", gap: 12, border: "1px solid #e3e3e3", borderTop: "none", padding: "12px 14px", borderLeft: "4px solid #2d6ca2" }}>
                    <div style={{ width: 22, height: 28, border: "2px solid #888", borderRadius: 3 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 21, color: "#2d6ca2" }}>{r.t}</div>
                      <div style={{ fontSize: 16, color: "#6b7780", marginTop: 3 }}>
                        <b>Multiple Due Dates</b> | {r.due} | {r.pts}
                      </div>
                    </div>
                    {r.flag === "missing" && <div style={{ color: "#e0061f", border: "2px solid #e0061f", borderRadius: 4, padding: "3px 8px", fontSize: 16, fontWeight: 700 }}>Missing</div>}
                    {r.flag === "late" && <div style={{ color: "#bf6d00", border: "2px solid #bf6d00", borderRadius: 4, padding: "3px 8px", fontSize: 16, fontWeight: 700 }}>Late</div>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {variant === "missing" && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 820, display: "flex", justifyContent: "center" }}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 190, color: "#e0061f", border: "14px solid #e0061f", borderRadius: 28, padding: "0 40px", background: "rgba(255,255,255,0.92)", transform: `rotate(-8deg) scale(${interpolate(stamp, [0, 1], [2.4, 1])})`, opacity: Math.min(1, stamp * 1.4), letterSpacing: -4 }}>
            MISSING
          </div>
        </div>
      )}
    </div>
  );
};

/** iPhone-style notification banners piling up until the screen is buried. */
export const Notifs: React.FC<{ every?: number }> = ({ every = 4 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = [
    ["AP Biology", "New announcement: Unit 4 test moved to Friday"],
    ["English 11", "Assignment due tomorrow: Gatsby ch. 5 annotations"],
    ["Precalculus", "Problem set 7.3 is due today at 11:59pm"],
    ["AP Biology", "Cell respiration lab report is MISSING"],
    ["Chemistry", "Ms. Lee posted a new discussion"],
    ["US History", "Grade posted: Primary source quiz"],
    ["Spanish III", "Vocab quiz: el viaje opens in 1 hour"],
    ["AP Biology", "Reminder: Unit 4 notecards due Thursday"],
    ["English 11", "Mr. Alvarez commented on your submission"],
    ["Precalculus", "Unit 7 test moved to 9:59am"],
    ["US History", "Discussion reply required: 2 peers"],
    ["Chemistry", "Lab: limiting reagents is due Saturday"],
    ["AP Biology", "New file in Modules > Week 14 > Part B"],
    ["Spanish III", "Presentación oral rubric updated"],
  ];
  const shown = Math.min(items.length, Math.floor(frame / every) + 1);
  return (
    <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#20263a, #0c0f18)", fontFamily: FONT }}>
      <div style={{ position: "absolute", top: 380, width: "100%", textAlign: "center", color: "#fff", fontSize: 150, opacity: 0.35, fontWeight: 600, letterSpacing: -6 }}>9:41</div>
      {items.slice(0, shown).map(([title, body], i) => {
        const s = spring({ frame: frame - i * every, fps, config: { damping: 14, mass: 0.5 } });
        const row = shown - 1 - i; // newest on top
        return (
          <div key={i} style={{ position: "absolute", left: 50, width: 900, top: 600 + row * 104, transform: `translateY(${interpolate(s, [0, 1], [-140, 0])}px) scale(${1 - Math.min(row, 6) * 0.012})`, opacity: s, background: "rgba(245,245,250,0.93)", borderRadius: 34, padding: "20px 26px", display: "flex", gap: 20, alignItems: "center", boxShadow: "0 8px 24px rgba(0,0,0,.35)" }}>
            <div style={{ width: 62, height: 62, borderRadius: 15, background: "#9aa3ad", flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 25, fontWeight: 700, color: "#111" }}>
                <span>School app · {title}</span>
                <span style={{ fontWeight: 500, color: "#777" }}>now</span>
              </div>
              <div style={{ fontSize: 26, color: "#222", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{body}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
