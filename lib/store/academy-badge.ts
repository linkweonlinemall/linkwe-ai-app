export const academyBadgeSelect = { select: { ownerId: true, certifiedAt: true } } as const;

export function hasAcademyBadge(ownerId: string, course: { ownerId: string; certifiedAt: Date | null } | null): boolean {
  return Boolean(course?.certifiedAt && course.ownerId === ownerId);
}
