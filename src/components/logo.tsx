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
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path
        d="M9.5 16.6L13.8 20.8L22.5 11.4"
        stroke="white"
        strokeWidth="3.2"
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
