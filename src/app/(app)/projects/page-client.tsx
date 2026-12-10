"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { ProjectsView } from "@/components/shared/projects";

function Projects() {
  const params = useSearchParams();
  return <ProjectsView openId={params.get("p")} />;
}

/** Shared tasks and group projects (behind the shared-projects flag). */
export default function ProjectsPage() {
  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading title="Projects" subtitle="Shared tasks and group projects with friends and classmates." />
      <div className="mt-4">
        <Suspense>
          <Projects />
        </Suspense>
      </div>
    </div>
  );
}
