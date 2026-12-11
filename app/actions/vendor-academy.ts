"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { ACADEMY_COURSE_VERSION, academyCourseComplete, academyRecordedSteps, academyStepKey, type AcademyStatus } from "@/lib/vendor/academy-certification";

type AcademyResult = { ok: true; status: AcademyStatus } | { ok: false; error: string };
const unavailable = { ok: false, error: "Course progress is unavailable. Try again in a moment." } as const;
const forbidden = { ok: false, error: "Vendor sign-in is required." } as const;

export async function getVendorAcademyStatus(): Promise<AcademyResult> {
  const user = await getCurrentUser();
  if (user?.role !== "VENDOR") return forbidden;
  try {
    const store = await prisma.store.findUnique({
      where: { ownerId: user.id },
      select: { academyCourse: { select: { ownerId: true, courseVersion: true, reviewedSteps: true, certifiedAt: true } } },
    });
    if (!store) return forbidden;
    const record = store.academyCourse?.ownerId === user.id ? store.academyCourse : null;
    return { ok: true, status: {
      reviewedSteps: record?.courseVersion === ACADEMY_COURSE_VERSION ? academyRecordedSteps(record.reviewedSteps) : [],
      certified: Boolean(record?.certifiedAt),
    } };
  } catch { return unavailable; }
}

export async function reviewVendorAcademyStep(lesson: unknown, step: unknown): Promise<AcademyResult> {
  const key = academyStepKey(lesson, step);
  if (!key) return { ok: false, error: "This step isn’t part of the current course." };
  const user = await getCurrentUser();
  if (user?.role !== "VENDOR") return forbidden;
  let result;
  try {
    result = await prisma.$transaction(async tx => {
      // Serialize reviews across tabs and recheck the current store owner under the same lock.
      const [store] = await tx.$queryRaw<Array<{ id: string; slug: string }>>`
        SELECT id, slug FROM stores WHERE owner_id = ${user.id} FOR UPDATE`;
      if (!store) return null;
      const previous = await tx.storeAcademyCourse.findUnique({ where: { storeId: store.id } });
      const owned = previous?.ownerId === user.id ? previous : null;
      const reviewedSteps = academyRecordedSteps([
        ...(owned?.courseVersion === ACADEMY_COURSE_VERSION ? owned.reviewedSteps : []), key,
      ]);
      const earned = !owned?.certifiedAt && academyCourseComplete(reviewedSteps);
      const values = {
        ownerId: user.id,
        courseVersion: ACADEMY_COURSE_VERSION,
        reviewedSteps,
        certifiedAt: owned?.certifiedAt ?? (earned ? new Date() : null),
      };
      await tx.storeAcademyCourse.upsert({ where: { storeId: store.id }, create: { storeId: store.id, ...values }, update: values });
      return { slug: store.slug, earned, status: { reviewedSteps, certified: Boolean(values.certifiedAt) } };
    });
  } catch { return unavailable; }
  if (!result) return forbidden;
  if (result.earned) {
    revalidatePath("/");
    revalidatePath("/stores");
    revalidatePath(`/store/${result.slug}`);
    revalidatePath("/saved-stores");
    revalidatePath("/search");
  }
  return { ok: true, status: result.status };
}
