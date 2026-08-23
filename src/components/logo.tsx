import { cn } from "@/lib/utils";

export function DocketMark({ className, size = 28 }: { className?: string; size?: number }) {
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
        <linearGradient id="docket-mark-bg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6E93FF" />
          <stop offset="100%" stopColor="#3D63DB" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#docket-mark-bg)" />
      <rect width="32" height="32" rx="9" fill="white" fillOpacity="0.04" />
      <path
        d="M9 16.6L13.6 21L23 10"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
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
