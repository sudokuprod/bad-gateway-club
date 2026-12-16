// Run with node tests/review.cjs. Pure simulations do not touch the live desk.
"use strict";
const assert = require("node:assert/strict");
const {models, forCase, compare} = require("../web/review.js");

const trials = {
  // For each revision: a shortest witness, expected reference and candidate
  // facts, and a positive control that exercises the same service.
  delivery: [
    ["A restart A", ["A","A, A"], ["A, A","A, A"], "A A B"],
    ["A B", ["A, B","A, B"], ["A","A, A"], "A restart A"]
  ],
  modelgate: [
    ["quality decide", ["EN 3/4 · 8300 / RU 4/4 · 8300 · 8/8","v1"],
      ["EN 3/4 · 8300 / RU 4/4 · 8300 · 8/8","v2"], "replace decide"],
    ["replace decide", ["EN 4/4 · 8300 / RU 3/4 · 8300 · 7/8","v1"],
      ["EN 4/4 · 8300 / RU 3/4 · 8300 · 7/8","v2"], "cost decide"]
  ],
  probes: [
    ["db probe", ["false","false"], ["false","true"], "hang probe recover probe"],
    ["db probe", ["false","false"], ["true","false"], "hang probe recover probe"]
  ],
  queue: [
    ["submit claim crash", ["1","—"], ["—","—"], "submit claim send ack crash"],
    ["submit claim send crash claim send", ["1","1"], ["1","1, 1"], "submit claim crash claim send ack"]
  ],
  profile: [
    ["save author", ["v1 · v0","primary v1"], ["v1 · v0","replica v0"], "save sync author"],
    ["save guest", ["v1 · v0","replica v0"], ["v1 · v0","primary v1"], "save author sync guest"]
  ],
  alerts: [
    ["high low high high", ["4 · 9%","false"], ["4 · 9%","true"], "high high high low"],
    ["edge high high", ["3 · 9%","true"], ["3 · 9%","false"], "high high high low"]
  ],
  deploy: [
    ["release rollback finish2", ["v1","v1"], ["v1","v2"], "release finish2 rollback finish1"],
    ["release rollback finish2", ["v1","v1"], ["v1","v2"], "release finish2"]
  ]
};

function pair(value) {
  assert.equal(value.length,2);
  assert(value.every(v => typeof v === "string" && v.trim().length > 0));
}

function witness(id, rev, input, baseline, actual) {
  const steps = Object.freeze(input.split(" "));
  const result = compare(id, rev, steps);
  assert.equal(result.first,steps.length-1, id + rev);
  assert.equal(result.minimal,true);
  assert.deepEqual(result.reference.at(-1), baseline);
  assert.deepEqual(result.candidate.at(-1),actual);
  assert.deepEqual(result.reference.slice(0,-1), result.candidate.slice(0,-1));
  assert.equal(result.reference.length,steps.length);
  for (const row of [...result.reference,...result.candidate]) pair(row);
  pair(result.consequence);
  for (let i=0; i<steps.length; i++) {
    assert.equal(compare(id,rev,steps.filter((_, n) => n !== i)).first,-1);
  }
  // An irrelevant suffix and a redundant prefix both invalidate minimality.
  const extended = compare(id,rev,[...steps,steps[0]]);
  assert.equal(extended.first,result.first);
  assert.equal(extended.minimal,false);
  assert.equal(compare(id,rev,[steps[0],...steps]).minimal,false);
  assert.deepEqual(compare(id,rev,steps),result);
}

assert.deepEqual(models.map(m=>m.id),Object.keys(trials));
for (const model of models) {
  const id = model.id;
  pair(model.title);
  pair(model.brief);
  assert.equal(model.columns.length,2);
  model.columns.forEach(pair);
  assert.equal(new Set(model.actions.map(a => a.id)).size,model.actions.length);
  assert.equal(forCase(id),id);
  for (const {label,id:action} of model.actions) {
    pair(label);
    for (const revision of ["A","B"]) {
      assert.equal(compare(id,revision,[action]).first,-1);
      assert.equal(compare(id,revision,Array(8).fill(action)).candidate.length,8);
    }
  }
  for (const [i,rev] of ["A","B"].entries()) {
    const {question,code} = model.patches[rev];
    pair(question);
    assert(code.trim() && code.split("\n").length <= 3);
    const [input,baseline,actual,control] = trials[id][i];
    witness(id,rev,input,baseline,actual);
    const matched = compare(id,rev,control.split(" "));
    assert.equal(matched.first,-1);
    assert.equal(matched.minimal,false);
    assert.deepEqual(matched.candidate,matched.reference);
    pair(matched.consequence);
  }
}

assert.equal(compare("modelgate","A",["cost","decide"]).first,1);
assert.equal(compare("modelgate","A",["decide","cost"]).first,-1);
assert.equal(compare("modelgate","A",["cost","quality","decide"]).minimal,false);
assert.equal(compare("modelgate","B",["quality","replace","decide"]).first,-1);
assert.equal(compare("deploy","B",["release","finish2","rollback","finish1"]).first,3);
assert.equal(compare("queue","B",["submit","claim","send","ack","crash","claim","send"]).first,-1);
assert.equal(compare("delivery","A",["A","restart","A","B","restart","B"]).minimal,false);
for (const id of ["modelgate", "copilot", "evals", "inference"]) assert.equal(forCase(id),"modelgate");
for (const id of ["checkout", "checkout:repeat", "delivery", "future"]) assert.equal(forCase(id),"delivery");
for (const bad of [[], new Array(1), Array(9).fill("A"), null, "A", ["A","invalid"], [{}], ["__proto__"]]) {
  assert.throws(() => compare("delivery","A",bad), RangeError);
}
for (const bad of ["__proto__","constructor","missing",null]) {
  assert.throws(() => compare(bad,"A",["A"]), RangeError);
  assert.throws(() => compare("delivery",bad,["A"]), RangeError);
}
console.log("PASS 7 review models · 14 patches · minimal counterexamples, positive controls, bilingual copy, bounded inputs");
