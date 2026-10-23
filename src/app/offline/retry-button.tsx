"use client";

export function RetryButton() {
  return (
    <div className="mt-2 flex gap-2">
      <button onClick={() => location.reload()} className="h-11 rounded-full bg-accent px-6 text-[15px] font-semibold text-accent-foreground">
        Try again
      </button>
      <a href="/today" className="flex h-11 items-center rounded-full bg-overlay-hover px-6 text-[15px] font-semibold text-foreground">
        Open Today
      </a>
    </div>
  );
}
