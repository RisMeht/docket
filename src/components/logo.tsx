import { useId } from "react";
import { cn } from "@/lib/utils";

export function DocketMark({ className, size = 28 }: { className?: string; size?: number }) {
  const uid = useId();
  const bgId = `docket-bg-${uid}`;
  const glowId = `docket-glow-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--accent-hover)" />
        </linearGradient>
        <filter id={glowId} x="-75%" y="-75%" width="250%" height="250%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.75" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${bgId})`} />
      <rect x="1" y="1" width="30" height="30" rx="8" fill="none" stroke="white" strokeOpacity="0.14" />
      <path
        d="M9.5 16.6L13.8 20.8L22.5 11.4"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#${glowId})`}
      />
    </svg>
  );
}

export function DocketWordmark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <DocketMark size={size} />
      <span className="text-[17px] font-semibold tracking-tight text-foreground">Docket</span>
    </div>
  );
}
