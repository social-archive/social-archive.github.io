import { test } from "node:test";
import { equal, ok, deepEqual } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyze, why, journey, standings, leanings, majority } from "./public/jnj/rp.js";

const ev = JSON.parse(readFileSync("public/jnj/data/korea2026.json", "utf8"));
test("published window and majority match the judges' marks", () => {
  for (const round of ev.rounds) for (const row of round.rows) {
    const a = analyze(round, row);
    equal(a.order[a.maj - 1].mark <= row.topN, true, `${round.name} ${row.name}`);
    equal(row.marks.filter(x => x <= row.topN).length, row.k);
    ok(row.k >= majority(row.m));
  }
});
test("final leaders: window, then bigger majority, then sum", () => {
  const f = ev.rounds.find(r => r.final && r.role === "leader");
  equal(why(f.rows[0], f.rows[1]), "window");
  equal(why(f.rows[2], f.rows[3]), "majority");
  equal(why(f.rows[3], f.rows[4]), "sum");
  equal(analyze(f, f.rows[0]).total, 15);
});
test("journey, standings and leanings", () => {
  const steps = journey(ev, "leader", "1");
  deepEqual(steps.map(s => s.row.rank), [1, 1, 1, 1]);
  const s = standings(ev, "leader");
  equal(s.length, 68); equal(s[0].row.bib, "1"); equal(s[6].round.name, "Semifinals");
  const one = journey(ev, "leader", "67");
  equal(one.length, 1); equal(analyze(one[0].round, one[0].row).inCut, 1);
  const l = leanings(steps);
  ok(l.higher.every(x => x.avg < 0) && l.lower.every(x => x.avg > 0));
});
import { matches, skeleton } from "./public/jnj/rp.js";
test("Korean search finds romanized names", () => {
  const leaders = standings(ev, "leader").map(s => s.row), hit = q => leaders.filter(r => matches(q, r)).map(r => r.bib);
  ok(hit("강대우").includes("1")); deepEqual(hit("대우"), ["1"]); ok(hit("어텐션").length === 1);
  ok(hit("서마빈").includes("67")); ok(hit("마빈").includes("67")); ok(hit("권민용").includes("9"));
  deepEqual(hit("강대우"), ["1"]); deepEqual(hit("마빈"), ["67"]);
  deepEqual(hit("marvin"), ["67"]); deepEqual(hit("#67"), ["67"]);
  equal(leaders.filter(r => matches("한국", r)).length, leaders.filter(r => r.country.startsWith("Korea")).length);
  equal(skeleton("Kweon"), skeleton("권")); equal(hit("").length, 68);
});
