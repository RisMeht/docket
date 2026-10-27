type ClassItem = { courseId: string | null };

/** Shared by every Today tab. Personal work has no class; it must not
 * disappear from All or leak into a specific class's work. */
export function matchesTodayClass(item: ClassItem, filter: string) {
  return filter === "all" || (filter === "personal" ? !item.courseId : item.courseId === filter);
}

export function filterTodayGroups<A extends ClassItem, T extends ClassItem, G extends { assignments: A[]; tasks: T[] }>(groups: readonly G[], filter: string): G[] {
  if (filter === "all") return [...groups];
  return groups.map(group => ({
    ...group,
    assignments: group.assignments.filter(item => matchesTodayClass(item, filter)),
    tasks: group.tasks.filter(item => matchesTodayClass(item, filter)),
  })).filter(group => group.assignments.length + group.tasks.length > 0);
}
