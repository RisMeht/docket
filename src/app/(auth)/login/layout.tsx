import type { Metadata } from "next";
import type { ReactNode } from "react";

// Kept out of search results: the landing page and sign-up are what
// someone searching should land on.
export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to Docket, the free student planner for Canvas.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: true },
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
