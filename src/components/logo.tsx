import { useId } from "react";
import { cn } from "@/lib/utils";

export function DocketMark({ className, size = 28 }: { className?: string; size?: number }) {
  const uid = useId();
  const bgId = `docket-bg-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 overflow-visible", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--docket-blue, #1b76d0)" />
          <stop offset="100%" stopColor="var(--docket-blue, #1b76d0)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${bgId})`} />
      <rect x="1" y="1" width="30" height="30" rx="8" fill="none" stroke="white" strokeOpacity="0.14" />
      <path
        d="M9.5 16.6L13.8 20.8L22.5 11.4"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Christmas mode only (CSS shows it): a small Santa hat. */}
      <g className="xmas-hat" transform="translate(2 -9) rotate(14 24 8)">
        <path d="M17 9 C 18 1, 27 -2, 32 4 L 34 1 L 31 9 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth=".6" />
        <rect x="17" y="7.6" width="15" height="3.6" rx="1.8" fill="#fff" />
        <circle cx="34" cy="1.5" r="2.4" fill="#fff" />
      </g>
    </svg>
  );
}

export function DocketWordmark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <DocketMark size={size} />
      <span className="text-[18px] font-semibold tracking-tight text-foreground">Docket</span>
    </div>
  );
}
