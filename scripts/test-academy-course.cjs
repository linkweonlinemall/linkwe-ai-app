const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }}).outputText, file);
const {tutorialCatalog, learningPaths} = require("../lib/vendor/tutorial-catalog.ts");
const {courseStep, courseWorkspaceFor, recordCourseStep} = require("../lib/vendor/course-lesson.ts");
const {normalizeTutorialProgress} = require("../lib/vendor/tutorial-progress.ts");

test("all 36 lessons and 188 steps resolve inside the course and link to vendor workspaces", () => {
  const names = learningPaths.flatMap(path => path.lessons);
  assert.equal(names.length, 36);
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual([...names].sort(), Object.keys(tutorialCatalog).sort());
  let steps = 0;
  for (const name of names) for (const [index, step] of tutorialCatalog[name].steps.entries()) {
    const view = courseStep(name, step.id);
    assert.equal(view.index, index);
    assert.equal(view.step.id, step.id);
    assert.equal([view.lead, view.more].filter(Boolean).join(" ").replace(/\s+/g," "), step.body.replace(/\s+/g," "));
    assert.match(view.url, /^\/dashboard\/vendor(?:\/|\?|$)/);
    steps++;
  }
  assert.equal(steps, 188);
  assert.equal(courseStep("finance", "bank").url, "/dashboard/vendor/finance?tab=bank");
  assert.equal(courseStep("finance", "bad").index, 0);
});

test("reviewing every step completes a lesson; navigation and repeats do not", () => {
  for (const [name, lesson] of Object.entries(tutorialCatalog)) {
    let state;
    const first = lesson.steps[0].id, last = lesson.steps.at(-1).id;
    state = recordCourseStep(name, state, first, last, false, 1);
    assert.deepEqual(state.reviewed, []);
    assert.equal(state.complete, false);
    state = recordCourseStep(name, state, last, first, true, 2);
    assert.equal(state.complete, false);
    state = recordCourseStep(name, state, last, "__proto__", true, 3);
    assert.deepEqual(state.reviewed, [last]);
    assert.equal(state.stepId, first);
    for (const step of lesson.steps) state = recordCourseStep(name, state, step.id, step.id, true, 4);
    assert.equal(state.complete, true);
    assert.equal(state.reviewed.length, lesson.steps.length);
    assert.deepEqual(normalizeTutorialProgress({[name]:state})[name], state);
  }
});

test("practice keeps compatible records mounted and opens different workspaces", () => {
  assert.equal(courseWorkspaceFor("/dashboard/vendor", "bookings", 0), "/dashboard/vendor/service-desk?type=booking");
  assert.equal(courseWorkspaceFor("/dashboard/vendor/service-desk?type=booking&record=demo", "bookings", 0), undefined);
  assert.equal(courseWorkspaceFor("/dashboard/vendor/orders/demo", "orders", 1), undefined);
  assert.equal(courseWorkspaceFor("/dashboard/vendor/finance?tab=overview", "finance", 2), "/dashboard/vendor/finance?tab=bank");
});

test("academy uses the real workspace in the same tab without activating controls", () => {
  const library = fs.readFileSync("components/vendor/TutorialLibrary.tsx","utf8");
  const coach = fs.readFileSync("components/vendor/VendorGuidedTours.tsx","utf8");
  assert.match(library, /onStartLesson\(name\)/);
  assert.doesNotMatch(library, /window\.open|target="_blank"/);
  assert.match(coach, /Try it out/);
  assert.match(coach, /WORKSPACE FIELD/);
  assert.match(coach, /editedWorkspace\.current === route/);
  assert.match(coach, /Resume lesson/);
  assert.doesNotMatch(coach, /window\.open|\.click\(|\.submit\(|\.requestSubmit\(/);
});
