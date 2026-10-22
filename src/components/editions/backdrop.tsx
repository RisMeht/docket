/**
 * The Editions backdrop: warm paper, a coral glow that drifts very slowly,
 * fine grain, and a sheaf of thin lines sweeping across one corner. All
 * static CSS and SVG, animated by transform only, so it costs nothing to
 * scroll over. Stands in for the scene picker's backgrounds.
 */
export function EditionsBackdrop() {
  // Rounded to 0.1 so the server and browser draw the same path.
  const lines = Array.from({ length: 26 }, (_, i) => {
    const o = i * 9;
    const d = `M -40 ${(620 - o * 0.6).toFixed(1)} C 260 ${(560 - o).toFixed(1)}, 520 ${(160 + o * 0.8).toFixed(1)}, 1240 ${(40 + o * 0.35).toFixed(1)}`;
    return <path key={i} d={d} style={{ opacity: (0.18 + (i / 26) * 0.55).toFixed(2) }} />;
  });
  return (
    <div aria-hidden className="ed-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="ed-glow ed-glow-a" />
      <div className="ed-glow ed-glow-b" />
      <svg className="ed-lines" viewBox="0 0 1200 640" preserveAspectRatio="none" fill="none">
        <defs>
          <linearGradient id="ed-line" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--ed-line-a)" stopOpacity="0" />
            <stop offset="0.45" stopColor="var(--ed-line-a)" />
            <stop offset="1" stopColor="var(--ed-line-b)" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <g stroke="url(#ed-line)" strokeWidth="1">{lines}</g>
      </svg>
      <div className="scene-grain ed-grain" />
    </div>
  );
}
