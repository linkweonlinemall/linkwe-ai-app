# Vendor Help & Tutorials: Add a product

Help & Tutorials opens the course home: a small collection of real lessons, existing review progress and a resume action. Browse all tutorials opens the full existing searchable catalog and learning paths, with the underlying lesson content and progress unchanged. The Add a product card opens a separate lesson with Rex’s audio, transcript and actionable steps. Its CTA opens the existing vendor product form and does not save or create anything. If the vendor is already filling out a new product, Close and Continue leave the same form mounted and keep its entered values. Other workspaces are protected by a leave confirmation.

The form's existing Save as draft path creates a real unpublished listing. Scroll to the bottom of the native form for **Save as draft**. To continue, use **Creation Zone → Products → Drafts → Edit & manage** for that same listing. Choose **Save and publish** in that editor only when ready. Publishing and checking availability are independent vendor actions. Neither lesson views nor clicking Add a product marks a listing complete, published or buyable.

## Optional narration

The approved Rex recording is bundled at `public/tutorials/rex-add-product.mp3`. No environment or secret is needed. Playback starts only when the vendor presses play. A failed audio load leaves the transcript available.

## Review checklist

Run `node --test scripts/test-add-product-starter-lesson.cjs` (Node 24 or an equivalent version with strip-types support). This verifies route/launch behavior and contract checks, not a live save.

With a test vendor signed in to a staging workspace with its own database:

1. On desktop and mobile open Help & Tutorials. Verify the course home and progress appear before any lesson detail. Browse all tutorials should still open the searchable collection. Open the Add a product card, then tab through the controls and check audio starts only on play.
2. Start a product, type a distinct name, open Help & Tutorials, choose Continue with this product and verify the name stayed without retyping. Close also preserves the current workspace.
3. Fill required fields and Save as draft. Verify an unpublished Draft exists in Creation Zone and reopen it by its own edit link. Verify title, photo, price and stock persisted. Do not create another listing.
4. Keep the fixture unpublished in this test. Separately, when a vendor chooses to publish a real listing, they can check visibility, stock and that adding to a cart works in a private browser window without creating an order. A store awaiting approval can still have a published listing that customers cannot buy.
