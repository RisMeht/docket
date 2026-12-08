import { DocketMark } from "@/components/logo";

const TASKS = [
  { title: "Read chapter 6 for AP Bio", meta: "Due tonight" },
  { title: "Outline the Reconstruction DBQ", meta: "Due Thursday" },
  { title: "Turn in Lab 3 on Canvas", meta: "Due Friday" },
];

// Small glass cards drifting around the logo floor. One ticks itself off.
const FLOATS = [
  { title: "Problem set 4", meta: "Calculus · Due tomorrow", done: true },
  { title: "Vocab quiz", meta: "Spanish II · Friday", done: false },
];

// Which cells of the 4×4 glass floor have a tile (the rest stay open, so the
// floor steps away like a staircase). The logo sits on cell 6.
const CELLS = [0, 1, 2, 4, 5, 6, 8, 9, 12];

/**
 * The right half of log in and sign up: a headline, Docket's logo as a
 * raised tile on a floor of glass, and three tasks quietly getting done.
 * Pure CSS (no JS), so it's there from first paint.
 */
export function AuthShowcase() {
  return (
    <aside className="auth-panel" aria-hidden>
      <div className="auth-panel-copy">
        <p className="auth-panel-title">All your Canvas work. One calm place.</p>
        <p className="auth-panel-sub">Every class, every due date, sorted into one list for you.</p>
      </div>

      <div className="auth-iso">
        <div className="auth-iso-plane">
          {Array.from({ length: 16 }, (_, i) => (
            <span key={i} className={CELLS.includes(i) ? "auth-tile" : "auth-tile is-empty"}>
              {i === 6 && (
                <span className="auth-logo-tile">
                  <DocketMark size={112} />
                </span>
              )}
            </span>
          ))}
        </div>
      </div>

      {FLOATS.map((f, i) => (
        <div key={f.title} className={`auth-float auth-float-${i + 1}`} data-done={f.done || undefined}>
          <span className="auth-float-check">
            <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.4 6.6 11.4 12.5 4.8" pathLength={1} />
            </svg>
          </span>
          <span className="min-w-0">
            <b>{f.title}</b>
            <small>{f.meta}</small>
          </span>
        </div>
      ))}

      <ul className="auth-tasks">
        {TASKS.map((t) => (
          <li key={t.title} className="auth-task">
            <span className="auth-task-dot">
              <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.5 8.4 6.6 11.4 12.5 4.8" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <b>{t.title}</b>
              <small>{t.meta}</small>
            </span>
            <span className="auth-task-state">
              <span className="auth-task-work">Working<i /></span>
              <span className="auth-task-done">Done ✓</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
