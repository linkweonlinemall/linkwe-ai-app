import { tutorialCatalog } from "./tutorial-catalog";
import { isTutorialName } from "./tutorial-progress";

export const ACADEMY_COURSE_VERSION = 1;
export const ACADEMY_STEP_KEYS = Object.entries(tutorialCatalog)
  .flatMap(([name, lesson]) => lesson.steps.map(step => `${name}:${step.id}`));
const validKeys = new Set(ACADEMY_STEP_KEYS);

export type AcademyStatus = { reviewedSteps: string[]; certified: boolean };
export function academyStepKey(name: unknown, stepId: unknown): string | undefined {
  if (!isTutorialName(name) || typeof stepId !== "string") return;
  const key = `${name}:${stepId}`;
  if (validKeys.has(key)) return key;
}
export function academyRecordedSteps(keys: string[]) {
  return [...new Set(keys.filter(key => validKeys.has(key)))];
}
export function academyCourseComplete(keys: string[]) {
  return academyRecordedSteps(keys).length === ACADEMY_STEP_KEYS.length;
}
export function academyLessonReviews(status: AcademyStatus | null, name: string) {
  return (status?.reviewedSteps ?? []).filter(key => key.startsWith(name + ":")).map(key => key.slice(name.length + 1));
}
