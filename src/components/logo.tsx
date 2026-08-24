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
      <rect width="32" height="32" rx="9" fill="#2383E2" />
      <rect x="10" y="4" width="3" height="7" rx="1.5" fill="white" />
      <rect x="19" y="4" width="3" height="7" rx="1.5" fill="white" />
      <rect x="7" y="9" width="18" height="17" rx="3" fill="white" fillOpacity="0.16" stroke="white" strokeWidth="1.6" />
      <line x1="7" y1="14.2" x2="25" y2="14.2" stroke="white" strokeWidth="1.6" />
      <rect x="12" y="17" width="8" height="6" rx="1.8" fill="white" />
      <path d="M13.8 20.1L15.2 21.5L18.3 18.2" stroke="#2383E2" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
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
