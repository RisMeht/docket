import { DocketWordmark } from "@/components/logo";

export function MaintenanceScreen({ message }: { message: string | null }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <DocketWordmark size={30} />
      <h1 className="mt-2 text-[20px] font-semibold tracking-tight text-foreground">We&apos;ll be right back</h1>
      <p className="max-w-sm text-[14px] leading-relaxed text-foreground-muted">
        {message || "Docket is undergoing some quick maintenance. Check back in a few minutes."}
      </p>
    </div>
  );
}
