"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useIdlePreload, useOpenedOnce } from "@/lib/lazy";

/*
 * The assignment and task windows open from the URL (?assignment=<id>,
 * ?task=<id>). Their code (the submit panel, quiz viewer, writer, task
 * editor) is the biggest thing in the app and nobody needs it until a row
 * is tapped, so it loads then (and quietly in the background once the page
 * is idle), not in front of every first paint.
 */
const loadAssignment = () => import("@/components/assignment/assignment-deep-link");
const loadTask = () => import("@/components/task/task-detail");
const AssignmentDeepLink = dynamic(() => loadAssignment().then((m) => m.AssignmentDeepLink), { ssr: false });
const TaskDeepLink = dynamic(() => loadTask().then((m) => m.TaskDeepLink), { ssr: false });

function Gate() {
  const params = useSearchParams();
  const assignment = useOpenedOnce(params.has("assignment"));
  const task = useOpenedOnce(params.has("task"));
  useIdlePreload(loadAssignment, loadTask);
  return (
    <>
      {assignment && <AssignmentDeepLink />}
      {task && <TaskDeepLink />}
    </>
  );
}

export function DeepLinks() {
  return (
    <Suspense>
      <Gate />
    </Suspense>
  );
}
