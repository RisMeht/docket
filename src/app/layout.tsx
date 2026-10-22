import { ThemeColorSync } from "@/components/theme-color-sync";
import { splashStartupImages } from "@/lib/splash";
import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/components/theme-provider";
import { SceneBackground } from "@/components/scene-background";
import { AppToaster } from "@/components/app-toaster";
import { DESIGN, isEditions } from "@/lib/design";
import { EditionsBackdrop } from "@/components/editions/backdrop";
import "./globals.css";
import "./editions.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});
// The Editions redesign's display serif and mono figures.
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-mono", subsets: ["latin"], display: "swap" });

const SITE_URL = "https://docketplanner.me";
const DESCRIPTION =
  "Docket is a free planner for Canvas. It pulls in your assignments, due dates and grades, so you can see what's due and what's missing in one place.";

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
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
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
    { media: "(prefers-color-scheme: light)", color: isEditions ? "#ece9e2" : "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: isEditions ? "#121110" : "#191919" },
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
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-design={DESIGN} className={`${inter.variable} ${isEditions ? `${serif.variable} ${mono.variable}` : ""} h-full`} suppressHydrationWarning>
      <head>
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground antialiased" suppressHydrationWarning>
        <ThemeProvider>
          {isEditions ? <EditionsBackdrop /> : <SceneBackground />}
          <div className="wco-drag" aria-hidden="true" />
          <ThemeColorSync />
          {children}
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
