import { MOTION_STYLE } from "@/lib/motion";
import { MotionPreferences } from "@/components/motion/motion-preferences";
import { ThemeColorSync } from "@/components/theme-color-sync";
import { splashStartupImages } from "@/lib/splash";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/components/theme-provider";
import { SceneBackground } from "@/components/scene-background";
import { AppToaster } from "@/components/app-toaster";
import "./globals.css";
// The liquid glass design system: materials, type, radii and motion.
import "../styles/liquid-glass.css";
// Each wallpaper's accent and tint, after the system so they win.
import "../styles/themes.css";
// The Dec 2026 visual refresh (rounder, calmer, hero headings).
import "../styles/refresh.css";
// Phones: safe areas, the live viewport and sheet presentation.
import "../styles/mobile.css";
import { ViewportSync } from "@/components/viewport-sync";
import { LaunchSplash } from "@/components/launch-splash";
import { StaleBuildGuard } from "@/components/stale-build-guard";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  // "optional": the font is preloaded with the page, and if it is not
  // ready by the first paint that page keeps the size-matched fallback
  // instead of swapping (and reflowing every line) a moment later.
  display: "optional",
});

const SITE_URL = "https://docketplanner.me";
const DESCRIPTION =
  "Docket is a free student planner for Canvas. It pulls in your assignments, due dates and grades, so you can see what's due and what's missing in one place.";

const TEST_BUILD = process.env.VERCEL_ENV === "preview" || ["test", "staging"].includes(process.env.VERCEL_GIT_COMMIT_REF ?? "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Docket: a free planner for Canvas",
    template: "%s · Docket",
  },
  description: DESCRIPTION,
  applicationName: "Docket",
  keywords: [
    "Canvas planner",
    "Canvas planner app",
    "student planner app",
    "homework tracker",
    "Canvas LMS planner",
    "Canvas assignment tracker",
    "Canvas to-do list",
    "student planner",
    "homework planner",
    "assignment tracker for students",
    "Canvas due dates",
    "Canvas calendar",
    "study planner app",
  ],
  category: "education",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Docket",
    title: "Docket: a free planner for Canvas",
    description: DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Docket: a free planner for Canvas",
    description: DESCRIPTION,
  },
  // Test-site builds (the test/staging branches, Vercel previews) say noindex
  // in the page too, on top of the X-Robots-Tag header and robots.txt.
  robots: TEST_BUILD ? { index: false, follow: false } : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  appleWebApp: {
    capable: true,
    title: "Docket",
    // "black-translucent" lets the app draw under the iOS status bar
    // instead of pushing content below a solid bar — the glass chrome
    // (see globals.css/.glass) shows through it, which is the point; the
    // top safe-area inset (added on TopBar/MobileNav) keeps real content
    // clear of the notch/status-bar itself.
    statusBarStyle: "black-translucent",
    // Launch screens, so opening the app never flashes blank white.
    startupImage: splashStartupImages(),
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#191919" },
  ],
  width: "device-width",
  initialScale: 1,
  // App, not web page: no pinch/double-tap zoom (and no auto-zoom on
  // focusing a field in iOS).
  maximumScale: 1,
  userScalable: false,
  // Lets the page draw into the iOS notch/status-bar and home-indicator
  // areas (required for env(safe-area-inset-*) to resolve to anything
  // other than 0) so the standalone home-screen app can go edge-to-edge.
  viewportFit: "cover",
  // Android: the keyboard shrinks the page instead of covering it, the
  // way iOS sheets already behave (see ViewportSync).
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html style={MOTION_STYLE} lang="en" className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* A plain inline script, not next/script: "beforeInteractive" is
            queued until Next's runtime loads, after the page has painted
            once in the default look, so every load flashed blue buttons
            and the plain background before the student's theme. */}
        <script id="theme-init" dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground antialiased" suppressHydrationWarning>
        <LaunchSplash />
        <MotionPreferences>
        <ThemeProvider>
          <SceneBackground />
          <div className="wco-drag" aria-hidden="true" />
          <ThemeColorSync />
          <ViewportSync />
          <StaleBuildGuard />
          {children}
          <AppToaster />
        </ThemeProvider>
        </MotionPreferences>
      </body>
    </html>
  );
}
