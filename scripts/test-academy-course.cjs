const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }}).outputText, file);
const {tutorialCatalog, learningPaths} = require("../lib/vendor/tutorial-catalog.ts");
const {courseStep, recordCourseStep} = require("../lib/vendor/course-lesson.ts");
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

test("academy cards open the step screen and workspaces do not post or leave the course", () => {
  const library = fs.readFileSync("components/vendor/TutorialLibrary.tsx","utf8");
  const view = fs.readFileSync("components/vendor/AcademyCourseLesson.tsx","utf8");
  assert.match(library, /<AcademyCourseLesson key=\{selection\}/);
  assert.doesNotMatch(library, /onStart\(|router\.push|location\.assign/);
  assert.match(view, /href=\{url\} target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(view, /<form|requestSubmit|fetch\(|autoPlay/);
});
