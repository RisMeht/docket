/* The composer's icons: Docket's set, plus the few text-formatting marks
   it doesn't have, drawn on the same 24px grid and stroke. */
export { AlertTriangle, Bell, Check, ChevronDown, Eye, LayoutDashboard, Lightbulb, Link2, Mail, Megaphone, Gift, Search, Send, Smartphone, Star, X } from "@/components/icons";

type P = { className?: string };
const Svg = ({ className, children }: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    {children}
  </svg>
);
export const Bold = (p: P) => <Svg {...p}><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" strokeWidth={2.2} /></Svg>;
export const Italic = (p: P) => <Svg {...p}><path d="M14 5h4M6 19h4M15 5l-5 14" /></Svg>;
export const List = (p: P) => <Svg {...p}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="18" r="1" fill="currentColor" /></Svg>;
export const ListOrdered = (p: P) => <Svg {...p}><path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1V9M3.5 14.5a1.3 1.3 0 0 1 2.4.7c0 .9-2.4 2-2.4 2.8h2.6" /></Svg>;
export const Save = (p: P) => <Svg {...p}><path d="M6 4h9l3 3v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z" /><path d="M9 4v4h5M9 20v-5h6v5" /></Svg>;
