# LinkWe Academy: full tutorial course

Open **Help & tutorials** from the vendor dashboard. The six featured cards remain on the home screen. **Explore all lessons** shows four learning paths with all 36 catalogue tutorials, plus search and category filters. The separate, hands-on **Add a product** starter still opens the existing four-step draft workspace in the course and preserves the approved Rex narration.

Every catalogue card now opens a course screen instead of launching the old side panel. The lesson shows one step at a time, with a compact outline, an outcome to check, expandable help, and an explicit link to the relevant vendor workspace. Those links open in a new tab so the course stays open and vendors do not have to enter information twice. Existing dashboard tools still control saving, publishing, payments and customer messages. Marking a step reviewed changes only course progress.

Course progress uses the existing per-store browser storage, including checkpoints reviewed before this update. It is not synced across devices. The contextual help shortcuts elsewhere in the dashboard are unchanged. Additional lessons do not replay the first product narration or require an AI provider.

## Verification

Run `node --test scripts/test-{academy-course,add-product-starter-lesson,vendor-tutorials,vendor-tutorial-motion}.cjs` and `tsc --noEmit`. With a test vendor in an isolated database, open the course from the real dashboard, check the 36 cards and their workspaces, then review one step and reload to confirm resume. Confirm the hands-on product lesson and its optional audio still open in place, and check the layout at phone width. Do not publish, send customer messages, generate AI media, or test real payments as part of course navigation.
