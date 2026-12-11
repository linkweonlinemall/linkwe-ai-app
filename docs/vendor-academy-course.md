# LinkWe Academy: full tutorial course

Open **Help & tutorials** from the vendor dashboard. The six featured cards remain on the home screen. **Explore all lessons** shows four learning paths with all 36 catalogue tutorials, plus search and category filters. The separate, hands-on **Add a product** starter still opens the existing four-step draft workspace in the course and preserves the approved Rex narration.

Every catalogue card opens a guide and puts the actual vendor workspace behind it in the same tab. When available, the target is brought into view without taking focus. The current workspace field stays labelled on both the full guide and the compact resume bar. **Try it out** collapses the guide and brings the real control into view when it is available. If the field requires a saved record, expanded section or specific option, the guide explains what to open manually. Edits stay in place while the guide is collapsed and reopened. When the next step needs another workspace, observed unsaved edits or an open workspace dialog require explicit confirmation before navigation. Existing dashboard tools still control saving, publishing, payments and customer messages. Marking a step reviewed changes only course progress.

Course progress uses the existing per-store browser storage, including checkpoints reviewed before this update. It is not synced across devices. The contextual help shortcuts elsewhere in the dashboard are unchanged. Additional lessons do not replay the first product narration or require an AI provider.

## Verification

Run `node --test scripts/test-{academy-course,add-product-starter-lesson,vendor-tutorials,vendor-tutorial-motion}.cjs` and `tsc --noEmit`. With a test vendor in an isolated database, open the course from the real dashboard, check the 36 cards and their workspaces, then review one step and reload to confirm resume. Confirm the hands-on product lesson and its optional audio still open in place, and check the layout at phone width. Do not publish, send customer messages, generate AI media, or test real payments as part of course navigation.
