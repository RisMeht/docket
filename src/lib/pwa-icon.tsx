/** Shared mark used by every generated PWA/app icon (apple-icon.tsx and the
 * pwa-icon-* routes) so they all stay pixel-identical as the design
 * changes — see src/components/logo.tsx for the interactive (CSS-themed)
 * version of the same mark. */
export function pwaIconMark(padding = 0) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #2383E2 0%, #0B6FCC 100%)",
      }}
    >
      <svg width={`${70 - padding}%`} height={`${70 - padding}%`} viewBox="0 0 32 32" fill="none">
        <rect x="1" y="1" width="30" height="30" rx="8" fill="none" stroke="white" strokeOpacity="0.14" />
        <path
          d="M9.5 16.6L13.8 20.8L22.5 11.4"
          stroke="white"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
