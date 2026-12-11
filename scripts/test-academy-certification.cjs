const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
require.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {ACADEMY_STEP_KEYS,academyStepKey,academyCourseComplete,academyLessonReviews}=require("../lib/vendor/academy-certification.ts");
const {hasAcademyBadge}=require("../lib/store/academy-badge.ts");

test("certification requires every unique real course checkpoint",()=>{
  assert.equal(ACADEMY_STEP_KEYS.length,188);
  assert.equal(new Set(ACADEMY_STEP_KEYS).size,188);
  assert.equal(academyCourseComplete([]),false);
  assert.equal(academyCourseComplete([...ACADEMY_STEP_KEYS.slice(0,-1), ACADEMY_STEP_KEYS[0],"forged:key"]),false);
  assert.equal(academyCourseComplete(ACADEMY_STEP_KEYS),true);
  assert.equal(academyStepKey("bookings","find"),"bookings:find");
  assert.equal(academyStepKey("__proto__","find"),undefined);
  assert.equal(academyStepKey("bookings",["find"]),undefined);
  assert.deepEqual(academyLessonReviews({reviewedSteps:["finance:bank","bookings:find"],certified:false},"bookings"),["find"]);
});
test("badge is awarded only to the owner whose course was certified",()=>{
  assert.equal(hasAcademyBadge("vendor",null),false);
  assert.equal(hasAcademyBadge("vendor",{ownerId:"vendor",certifiedAt:null}),false);
  assert.equal(hasAcademyBadge("vendor",{ownerId:"other",certifiedAt:new Date()}),false);
  assert.equal(hasAcademyBadge("vendor",{ownerId:"vendor",certifiedAt:new Date()}),true);
});
