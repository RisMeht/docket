import type { HolidayArt } from "@/lib/rewards/catalog";
import { Fluent } from "@/components/rewards/fluent";

/** Holiday profile icons, drawn on a 64x64 grid inside the gradient disc. */
/** Holiday art as Fluent Emoji 3D (MIT); the old drawings stay below as a fallback. */
// Only where Fluent has the real thing. It has no candy cane, gingerbread
// person, ornament, snow globe or wreath (it was showing a wrapped sweet, a
// round cookie, a tree and a snowman for them), so those use the drawings.
const HOLIDAY_FLUENT: Partial<Record<HolidayArt, string>> = { cocoa: "hot-beverage", snowman: "snowman", star: "star", gift: "wrapped-gift" };
export function HolidayGlyph({ art, className }: { art: HolidayArt; className?: string }) {
  const fluent = HOLIDAY_FLUENT[art];
  if (fluent) return <Fluent name={fluent} className={className} />;
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {art === "candycane" ? (
        <>
          <path d="M26 56V22a10 10 0 0 1 20 0v4" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
          <path d="M26 56V22a10 10 0 0 1 20 0v4" stroke="#e11d48" strokeWidth="9" strokeLinecap="round" strokeDasharray="5 6" />
        </>
      ) : art === "gingerbread" ? (
        <>
          <path d="M32 8a8 8 0 0 1 8 8 8 8 0 0 1-2 5h10a4 4 0 0 1 0 8h-8v8l6 12a4 4 0 0 1-7 4l-7-11-7 11a4 4 0 0 1-7-4l6-12v-8h-8a4 4 0 0 1 0-8h10a8 8 0 0 1-2-5 8 8 0 0 1 8-8z" fill="#c2773f" />
          <circle cx="29" cy="15" r="1.4" fill="#3b1d0e" /><circle cx="35" cy="15" r="1.4" fill="#3b1d0e" />
          <path d="M28.5 19q3.5 2.5 7 0" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="32" cy="29" r="1.8" fill="#ef4444" /><circle cx="32" cy="35" r="1.8" fill="#22c55e" />
          <path d="M18 25h4M42 25h4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : art === "ornament" ? (
        <>
          <rect x="27" y="9" width="10" height="7" rx="1.5" fill="#fbbf24" />
          <circle cx="32" cy="38" r="20" fill="#2563eb" />
          <path d="M13 34q19 8 38 0" stroke="#fde68a" strokeWidth="2.5" />
          <path d="M14 43q18 7 36 0" stroke="#fde68a" strokeWidth="1.5" strokeDasharray="2 3" />
          <ellipse cx="25" cy="29" rx="5" ry="3" fill="#fff" fillOpacity=".45" transform="rotate(-30 25 29)" />
        </>
      ) : art === "snowglobe" ? (
        <>
          <rect x="16" y="48" width="32" height="8" rx="2" fill="#7c2d12" />
          <circle cx="32" cy="30" r="20" fill="#bae6fd" fillOpacity=".55" stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" />
          <path d="M18 40h28v4H18z" fill="#fff" />
          <path d="M24 40v-8l5-4 5 4v8z" fill="#b91c1c" /><path d="M36 40l4-10 4 10z" fill="#166534" />
          {[[22, 20], [30, 15], [38, 22], [42, 30], [26, 27]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="#fff" />)}
        </>
      ) : art === "cocoa" ? (
        <>
          <path d="M14 26h30v18a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10z" fill="#f8fafc" />
          <path d="M44 30h3a6 6 0 0 1 0 12h-3" stroke="#f8fafc" strokeWidth="4" />
          <ellipse cx="29" cy="27" rx="14" ry="3.5" fill="#7c4a2d" />
          <rect x="21" y="22" width="6" height="6" rx="1.5" fill="#fff" /><rect x="29" y="21" width="6" height="6" rx="1.5" fill="#fff" />
          <path d="M24 16q3-4 0-8M32 16q3-4 0-8" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
          <path d="M18 38h22" stroke="#ef4444" strokeWidth="3" />
        </>
      ) : art === "snowman" ? (
        <>
          <circle cx="32" cy="44" r="13" fill="#fff" /><circle cx="32" cy="24" r="9" fill="#fff" />
          <path d="M22 31h20v4H22z" fill="#dc2626" /><path d="M36 33v9h4v-9z" fill="#dc2626" />
          <circle cx="29" cy="22" r="1.3" fill="#1e293b" /><circle cx="35" cy="22" r="1.3" fill="#1e293b" />
          <path d="M32 25l7 2-7 1z" fill="#f97316" />
          <circle cx="32" cy="41" r="1.4" fill="#1e293b" /><circle cx="32" cy="47" r="1.4" fill="#1e293b" />
          <path d="M24 10h16v4H24z M27 4h10v8H27z" fill="#1e293b" />
        </>
      ) : art === "wreath" ? (
        <>
          <circle cx="32" cy="32" r="17" stroke="#16a34a" strokeWidth="10" />
          <circle cx="32" cy="32" r="17" stroke="#4ade80" strokeWidth="3" strokeDasharray="3 7" />
          {[[18, 26], [42, 20], [46, 38], [24, 46], [34, 15]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.4" fill="#ef4444" />)}
          <path d="M32 47l-8 8M32 47l8 8" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
          <path d="M24 44q8-6 16 0q-8 6-16 0z" fill="#dc2626" />
        </>
      ) : art === "star" ? (
        <path d="M32 6l7.6 16.4L57 24.6 44 37l3.4 18L32 46.2 16.6 55 20 37 7 24.6l17.4-2.2z" fill="#fde047" stroke="#fff7d6" strokeWidth="2" strokeLinejoin="round" />
      ) : (
        <>
          <rect x="12" y="26" width="40" height="28" rx="3" fill="#ef4444" />
          <rect x="9" y="19" width="46" height="10" rx="2" fill="#f87171" />
          <path d="M32 19v35" stroke="#fde68a" strokeWidth="6" />
          <path d="M32 19q-14-14-14-4 0 4 14 4q14 0 14-4 0-10-14 4z" fill="#fde68a" />
        </>
      )}
    </svg>
  );
}

export const HOLIDAY_ARTS = new Set(["candycane", "gingerbread", "ornament", "snowglobe", "cocoa", "snowman", "wreath", "star", "gift"]);
