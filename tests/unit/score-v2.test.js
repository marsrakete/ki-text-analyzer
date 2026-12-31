import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../../src/analysis/analyze.js";
import { buildScores } from "../../src/analysis/scoring.js";
import { scorePath } from "../../src/ui/basis.js";

test("V2 protects very short samples", () => {
  for (const text of ["", "Hallo Welt!", "und ".repeat(49)]) {
    const r = analyze(text);
    assert.equal(r.score, 50);
    assert.match(scorePath(r), /Platzhalter/);
  }
});

test("V2 reference vector, signs and additive score", () => {
  const x = {ws: Array(400), functionWords: .3759504201356354,
    shortWords: .31908714085847323, avgWord: 6.404617726687103,
    burstiness: .5227109841806983};
  assert.equal(buildScores(x).score, 50);
  const base = buildScores(x).rawScore;
  for (const key of ["functionWords","shortWords","burstiness"]) {
    assert.ok(buildScores({...x,[key]:x[key]+.02}).rawScore < base);
  }
  assert.ok(buildScores({...x,avgWord:7}).rawScore > base);
  assert.ok(buildScores({...x,ws:Array(600)}).rawScore > base);
  for (const n of [50,79,80,149,150,500]) {
    const r=buildScores({...x,ws:Array(n)});
    assert.ok(Math.abs(r.scoreParts.reduce((v,p)=>v+p.delta,50)-r.adjustedScore)<1e-9);
  }
});
