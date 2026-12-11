CREATE TABLE "store_academy_courses" (
  "store_id" TEXT NOT NULL,
  "owner_id" TEXT NOT NULL,
  "course_version" INTEGER NOT NULL,
  "reviewed_steps" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "certified_at" TIMESTAMP(3),
  CONSTRAINT "store_academy_courses_pkey" PRIMARY KEY ("store_id"),
  CONSTRAINT "store_academy_courses_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
