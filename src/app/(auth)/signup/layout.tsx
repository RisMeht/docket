import type { Metadata } from "next";
import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

// The page itself is a client component, so its metadata lives here.
export const metadata: Metadata = pageMeta({
  title: "Sign up free",
  description: "Make a free Docket account and see your Canvas assignments, due dates and grades in one calm student planner in about a minute.",
  path: "/signup",
});

export default function SignupLayout({ children }: { children: ReactNode }) {
  return children;
}
