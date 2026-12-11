const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
require.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {getRexIncludedUsagePolicy,rexIncludedRemainingPercent,getRexIncludedUsageStartOn}=require("../lib/finance/rex-allowance-policy.ts");
const {PLAN_LIMITS,PLAN_PRICE_MINOR}=require("../lib/finance/plan-limits.ts");
const {AI_TOPUP_BUNDLES}=require("../lib/finance/ai-topup-bundles.ts");
const day=(d)=>new Date(d+"T16:00:00Z");
const result=(plan, anchor, asOf, cutover="2027-01-11")=>getRexIncludedUsagePolicy(plan,PLAN_LIMITS[plan],anchor?day(anchor):null,cutover,day(asOf));

test("paid cycles retain original benefits until the first eligible reset",()=>{
  assert.deepEqual(result("PRO","2027-01-17","2027-01-12"),{allowance:1000,periodKey:"renew-2026-12-17",changeNoticeDate:"2027-01-11"});
  assert.deepEqual(result("PRO","2027-01-17","2027-01-17"),{allowance:500,periodKey:"renew-2027-01-17",changeNoticeDate:null});
  assert.deepEqual(result("GROWTH","2027-01-09","2027-02-02"),{allowance:300,periodKey:"renew-2027-01-09",changeNoticeDate:"2027-01-11"});
  assert.deepEqual(result("GROWTH","2027-02-09","2027-02-09"),{allowance:150,periodKey:"renew-2027-02-09",changeNoticeDate:null});
});
test("the scheduled default is active at the cutoff, but blank or invalid dates preserve old limits",()=>{
  assert.equal(getRexIncludedUsageStartOn(undefined),"2027-01-11");
  assert.equal(getRexIncludedUsagePolicy("PRO", PLAN_LIMITS.PRO, null, undefined, day("2027-01-20")).allowance,1000);
  assert.equal(getRexIncludedUsagePolicy("PRO", PLAN_LIMITS.PRO, null, undefined, day("2027-02-01")).allowance,500);
  for(const bad of ["","garbage","2027-02-30","2027-1-1"]){
    assert.equal(result("PRO",null,"2027-03-01",bad).allowance,1000);
    assert.equal(result("GROWTH",null,"2027-03-01",bad).allowance,300);
  }
});
test("calendars and short months keep the existing reset boundaries",()=>{
  assert.equal(result("PRO",null,"2027-01-20").allowance,1000);
  assert.equal(result("PRO",null,"2027-02-01").allowance,500);
  assert.equal(result("GROWTH","2027-03-31","2027-02-27").periodKey,"renew-2027-01-31");
  assert.equal(result("GROWTH","2027-03-31","2027-02-28").periodKey,"renew-2027-02-28");
  assert.equal(result("GROWTH","2027-03-31","2027-02-28","2027-02-28").allowance,150);
});
test("free grants, prices and purchased top-up packs are unchanged",()=>{
  for(const p of ["STARTER","SERVICES"])assert.deepEqual(result(p,null,"2027-03-01"),{allowance:5,periodKey:"starter-lifetime",changeNoticeDate:null});
  assert.equal(PLAN_PRICE_MINOR.GROWTH,30000);
  assert.equal(PLAN_PRICE_MINOR.PRO,50000);
  assert.deepEqual(Object.values(AI_TOPUP_BUNDLES).map(p=>[p.uses,p.priceMinor]),[[50,5000],[150,12000],[400,28000]]);
  assert.ok(1000/300>3 && PLAN_LIMITS.PRO.aiMonthlyAllowance/PLAN_LIMITS.GROWTH.aiMonthlyAllowance>3);
});
test("vendor-facing usage can stay in percentages without hiding usable capacity",()=>{
  assert.equal(rexIncludedRemainingPercent(500,1),1);
  assert.equal(rexIncludedRemainingPercent(500,0),0);
  assert.equal(rexIncludedRemainingPercent(150,75),50);
  const route=fs.readFileSync("app/api/vendor-ai/route.ts","utf8");
  const action=fs.readFileSync("app/actions/ai-vendor.ts","utf8");
  assert.match(route,/JSON.stringify\(\{ aiRemainingPercent, aiTopupRemaining:/);
  assert.doesNotMatch(route,/JSON.stringify\(\{ aiRemaining:/);
  assert.match(action,/return \{ ok: true, remainingPercent, topupRemaining, lifetime:/);
});
