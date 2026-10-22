/** What anyone but the admin sees on the private preview build. */
export function PrivatePreview() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-6">
      <div className="glass flex max-w-sm flex-col items-center rounded-[var(--radius-xl)] px-8 py-10 text-center">
        <h1 className="text-[24px] font-semibold tracking-tight text-foreground">This is a private preview</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-foreground-muted">Your planner is where you left it.</p>
        <a href="https://docketplanner.me/today" className="glass-tint mt-6 flex h-11 items-center rounded-full px-6 text-[15px] font-semibold text-accent-foreground">
          Go to Docket
        </a>
      </div>
    </main>
  );
}
