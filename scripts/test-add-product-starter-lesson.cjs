const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const lesson = require("../lib/vendor/add-product-starter-lesson.ts");
const read = path => readFileSync(join(__dirname, "..", path), "utf8");

test("the lesson launches the real existing product creation route", () => {
  assert.equal(lesson.ADD_PRODUCT_HREF, "/dashboard/vendor/creation/new?type=product");
  assert.equal(lesson.addProductLaunchMode("/dashboard/vendor", null), "open");
  const page = read("app/(dashboard)/dashboard/vendor/creation/new/page.tsx");
  assert.match(page, /if\(type==="product"\)[^;]*<ProductForm/);
});

test("an existing product form resumes without a route change", () => {
  assert.equal(lesson.addProductLaunchMode("/dashboard/vendor/creation/new", "product"), "resume-here");
  assert.equal(lesson.addProductLaunchMode("/dashboard/vendor/creation/new/", "product"), "resume-here");
  assert.equal(lesson.addProductLaunchMode("/dashboard/vendor/creation/new", "service"), "confirm");
  assert.equal(lesson.addProductLaunchMode("/dashboard/vendor/creation/product/other", null), "confirm");
});

test("course home opens a distinct lesson and preserves secondary full catalog browsing", () => {
  const library = read("components/vendor/TutorialLibrary.tsx");
  assert.match(library, /useState<Screen>\("home"\)/);
  assert.match(library, /course\.map/);
  assert.match(library, /name === "add-product" \? setScreen\("product"\) : choose\(name\)/);
  assert.match(library, /screen === "product" \? <>[\s\S]+?<AddProductStarterLesson/);
  assert.match(library, /Browse all tutorials/);
  assert.match(library, /matchingTutorials\(query, category\)/);
  assert.match(library, /learningPaths\.map/);
  assert.doesNotMatch(library, /Make it yours|Learn it\. Try it\./);
  const component = read("components/vendor/AddProductStarterLesson.tsx");
  assert.doesNotMatch(component, /<(form|input|textarea)\b|publishProduct\(|createProduct\(/);
  assert.match(component, /onNavigate\(ADD_PRODUCT_HREF\)/);
  assert.match(component, /Scroll to the bottom[\s\S]+Save as draft[\s\S]+Creation Zone → Products → Drafts[\s\S]+Edit &amp; manage[\s\S]+Save and publish/);
  assert.match(component, /Check it as a shopper/);
});

test("narration is optional, never autoplayed and the transcript stays available", () => {
  const component = read("components/vendor/AddProductStarterLesson.tsx");
  assert.doesNotMatch(component, /process\.env/);
  assert.match(component, /const canPlay = !audioFailed/);
  assert.match(component, /<audio[^>]+controls preload="none"/);
  assert.doesNotMatch(component, /autoPlay|\.play\(/);
  assert.match(component, /<p>\{ADD_PRODUCT_NARRATION\}<\/p>/);
  assert.match(lesson.ADD_PRODUCT_NARRATION, /^Hey, I’m Rex\./);
  assert.match(lesson.ADD_PRODUCT_NARRATION, /publish the same listing/);
});

test("the unmodified product form posts draft intent and returns to the product library", () => {
  const form = read("app/(dashboard)/dashboard/vendor/products/new/product-form.tsx");
  const action = read("app/actions/product.ts");
  const query = read("lib/vendor/creation/query.ts");
  assert.match(form, /name="intent"\s+value="draft"/);
  assert.match(action, /isPublished = intent === "publish"/);
  assert.ok(action.includes('redirect(`/dashboard/vendor/creation?type=product&saved=1`)'));
  assert.match(query, /product\.isPublished\?"Published":"Draft"/);
  assert.match(query, /editHref:creationEditHref\(kind,product\.id\)/);
});
