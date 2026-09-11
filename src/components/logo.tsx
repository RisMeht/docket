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
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <rect x="8" y="8.5" width="16" height="2.4" rx="1.2" fill="white" fillOpacity="0.55" />
      <path d="M10 17.5L14 21.5L22 12.5" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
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
