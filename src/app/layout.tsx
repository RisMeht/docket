import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/components/theme-provider";
import { SceneBackground } from "@/components/scene-background";
import { LiquidGlassFilter } from "@/components/liquid-glass-filter";
import { AppToaster } from "@/components/app-toaster";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Docket",
  description:
    "Docket connects to Canvas LMS and turns your assignments into a calm, intelligent planner — accurate due dates, real priorities, and a workload you can actually see.",
  appleWebApp: {
    capable: true,
    title: "Docket",
    // "black-translucent" lets the app draw under the iOS status bar
    // instead of pushing content below a solid bar — the glass chrome
    // (see globals.css/.glass) shows through it, which is the point; the
    // top safe-area inset (added on TopBar/MobileNav) keeps real content
    // clear of the notch/status-bar itself.
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#191919" },
  ],
  width: "device-width",
  initialScale: 1,
  // Lets the page draw into the iOS notch/status-bar and home-indicator
  // areas (required for env(safe-area-inset-*) to resolve to anything
  // other than 0) so the standalone home-screen app can go edge-to-edge.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground antialiased" suppressHydrationWarning>
        <ThemeProvider>
          <LiquidGlassFilter />
          <SceneBackground />
          {children}
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
