/** What anyone but the admin sees on the redesign's test site. */
export function PrivatePreview() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <p className="page-eyebrow text-[12px] uppercase">Private preview</p>
      <h1 className="page-title mt-4 max-w-xl text-balance text-[48px] leading-none text-foreground">
        Something new is <em>on the press.</em>
      </h1>
      <p className="mt-5 max-w-md text-[15px] leading-relaxed text-foreground-muted">This version of Docket is being tried out privately. Your planner is right where you left it.</p>
      <a href="https://docketplanner.me/today" className="glass-tint mt-8 flex h-12 items-center rounded-full px-6 text-[15px] font-semibold">
        Go to Docket
      </a>
    </main>
  );
}
