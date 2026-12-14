import { test } from "node:test";
import { equal, ok, deepEqual } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyze, why, journey, standings, leanings, majority } from "./public/jnj/rp.js";

const ev = JSON.parse(readFileSync("public/jnj/data/wcf2026.json", "utf8"));
test("published window and majority match the judges' marks", () => {
  for (const round of ev.rounds) for (const row of round.rows) {
    const a = analyze(round, row);
    equal(a.order[a.maj - 1].mark <= row.topN, true, `${round.name} ${row.name}`);
    equal(row.marks.filter(x => x <= row.topN).length, row.k);
    ok(row.k >= majority(row.m));
  }
});
test("finals leaders: majority at top 2, then tie broken by sum", () => {
  const f = ev.rounds.find(r => r.final && r.role === "leader");
  equal(why(f.rows[0], f.rows[1]), "window");
  equal(why(f.rows[1], f.rows[2]), "sum");
  equal(analyze(f, f.rows[1]).total, 55);
});
test("journey, standings and leanings", () => {
  const steps = journey(ev, "leader", "57");
  deepEqual(steps.map(s => s.row.rank), [8, 13, 5, 2]);
  const s = standings(ev, "leader");
  equal(s.length, 90); equal(s[1].row.bib, "57"); equal(s[6].round.name, "Semifinals");
  const l = leanings(steps);
  ok(l.higher.every(x => x.avg < 0) && l.lower.every(x => x.avg > 0));
});
