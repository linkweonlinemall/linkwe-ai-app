import { tutorialCatalog, type TutorialName } from "./tutorial-catalog";
import { tutorialDestination, tutorialRouteMatches } from "./tutorial-navigation";
import type { LessonProgress } from "./tutorial-progress";

export function courseStep(name: TutorialName, requestedId?: string) {
  const lesson = tutorialCatalog[name];
  const index = Math.max(0, lesson.steps.findIndex(step => step.id === requestedId));
  const step = lesson.steps[index];
  const instructions = step.body.trim();
  const firstSentenceEnd = instructions.match(/(?<=[.!?])\s+(?=[A-Z“])/u)?.index;
  return {
    lesson, index, step,
    url: tutorialDestination(name, index),
    lead: firstSentenceEnd === undefined ? instructions : instructions.slice(0, firstSentenceEnd),
    more: firstSentenceEnd === undefined ? "" : instructions.slice(firstSentenceEnd).trim(),
  };
}

export function recordCourseStep(
  name: TutorialName, previous: LessonProgress | undefined,
  currentId: string, nextId: string, review: boolean, now: number,
): LessonProgress {
  const steps = tutorialCatalog[name].steps;
  const ids = new Set(steps.map(step => step.id));
  const reviewed = new Set(previous?.reviewed.filter(id => ids.has(id)));
  if (review && ids.has(currentId)) reviewed.add(currentId);
  return {
    stepId: ids.has(nextId) ? nextId : steps[0].id,
    reviewed: [...reviewed],
    complete: reviewed.size === steps.length,
    updatedAt: now,
  };
}

/** Keep exact compatible workspaces and real record editors mounted. */
export function courseWorkspaceFor(current: string, name: TutorialName, index: number): string | undefined {
  const destination = tutorialDestination(name, index);
  const currentPath = new URL(current, "https://linkwe.local").pathname;
  const recordPrefix = tutorialCatalog[name].steps[index].within;
  if (tutorialRouteMatches(current, destination) ||
      (recordPrefix && currentPath.startsWith(recordPrefix) && currentPath.length > recordPrefix.length)) return;
  return destination;
}
