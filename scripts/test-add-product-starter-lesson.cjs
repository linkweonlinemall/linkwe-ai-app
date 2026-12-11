const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const lesson = require("../lib/vendor/add-product-starter-lesson.ts");
const model = require("../lib/vendor/guided-product-draft.ts");
const read = path => readFileSync(join(__dirname, "..", path), "utf8");

test("the course keeps its home and distinct narrated intro, then opens the guided form in place", () => {
  const library = read("components/vendor/TutorialLibrary.tsx");
  assert.match(library, /course\.map/);
  assert.match(library, /name === "add-product" \? setScreen\("product"\) : choose\(name, event\.currentTarget\)/);
  assert.match(library, /<AddProductStarterLesson onStartForm=\{\(\) => openGuide\(false\)\}/);
  assert.match(library, /<GuidedProductForm startAtDrafts=\{openDrafts\}/);
  assert.match(library, /Explore all lessons/);
  assert.match(library, /Keep editing/);
  assert.doesNotMatch(library, /Make it yours|Learn it\. Try it\./);
  const intro = read("components/vendor/AddProductStarterLesson.tsx");
  assert.doesNotMatch(intro, /router\.push|ADD_PRODUCT_HREF|product-form/);
});

test("narration stays user-initiated and is not repeated in the wizard", () => {
  const intro = read("components/vendor/AddProductStarterLesson.tsx");
  assert.match(intro, /<audio[^>]+controls preload="none"/);
  assert.doesNotMatch(intro, /autoPlay|\.play\(/);
  assert.match(intro, /<p>\{ADD_PRODUCT_NARRATION\}<\/p>/);
  assert.match(lesson.ADD_PRODUCT_NARRATION, /^Hey, I’m Rex\./);
  assert.doesNotMatch(read("components/vendor/GuidedProductForm.tsx"), /<audio|ADD_PRODUCT_NARRATION|autoPlay/);
});

test("guided validation enforces required details without blocking optional draft fields", () => {
  assert.deepEqual(Object.keys(model.validateGuidedProduct(model.EMPTY_GUIDED_PRODUCT)).sort(), ["condition", "name", "price"]);
  const filled = { ...model.EMPTY_GUIDED_PRODUCT, name: "Fixture tee", condition: "NEW", price: "125.50" };
  assert.deepEqual(model.validateGuidedProduct(filled), {});
  assert.match(model.validateGuidedProduct({ ...filled, price: "1.333", stock: "-1" }).price, /valid price/);
  assert.match(model.validateGuidedProduct({ ...filled, stock: "0.5" }).stock, /whole number/);
  assert.deepEqual(model.validateGuidedProduct({ ...filled, allowDelivery: true, weight: "1.8", weightUnit: "KG" }), {});
  assert.match(model.validateGuidedProduct({ ...filled, allowDelivery: true, weight: "1.8" }).weightUnit, /kilograms/);
});

test("guide only serializes displayed fields, and allows valid product media", () => {
  const good = new File(["photo"], "photo.png", { type: "image/png" });
  const bad = new File(["not a photo"], "file.txt", { type: "text/plain" });
  assert.equal(model.guidedPhotoError([good], 0), undefined);
  assert.match(model.guidedPhotoError([bad], 0), /JPG/);
  assert.match(model.guidedPhotoError([good], 10), /10 photos/);
  const values = { ...model.EMPTY_GUIDED_PRODUCT, name: "Fixture", price: "1", condition: "USED", allowPickup: true };
  const form = model.guidedProductFormData(values, [good]);
  assert.equal(form.has("intent"), false);
  assert.equal(form.has("storeId"), false);
  assert.equal(form.has("hasVariants"), false);
  assert.deepEqual(model.guidedValuesFromForm(form), values);
});

test("server launch keeps the old redirect, reuses the save path, and scopes guided updates", () => {
  const action = read("app/actions/product.ts");
  assert.match(action, /async function createProductRecord/);
  assert.match(action, /export async function createProduct\([\s\S]*?createProductRecord\(formData\)[\s\S]*?redirect\(/);
  assert.match(action, /exact\.set\("intent", "draft"\)/);
  assert.match(action, /createProductRecord\(exact\)/);
  assert.match(action, /isPublished: false, isArchived: false, isService: false, isDigital: false/);
  assert.match(action, /where: \{ id: draftId, storeId, \.\.\.guidedDraftState, updatedAt: previous\.updatedAt \}/);
  assert.match(action, /if \(!saved\.count\) return guidedDraftFailed\(draftStale\)/);
  const oldForm = read("app/(dashboard)/dashboard/vendor/products/new/product-form.tsx");
  assert.match(oldForm, /name="intent"\s+value="draft"/);
});
