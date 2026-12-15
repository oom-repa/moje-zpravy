import assert from "node:assert/strict";
import { test } from "node:test";
import { decodePng, demoReports, fillDates, renderDemoPage, slotText } from "../lib/demo-seed.ts";

const today = new Date(2026, 11, 15);

test("data ukázkových zpráv jsou relativní k dnešku", () => {
  assert.equal(slotText("datum", 30, today), "15. 11. 2026");
  assert.equal(slotText("mesic", 420, today), "10/2025");
  assert.equal(fillDates("Datum: {{datum:0}}, St.p. {{mesic:31}}.", today), "Datum: 15. 12. 2026, St.p. 11/2026.");

  const reports = demoReports(today);
  assert.equal(reports.length, 2);
  for (const r of reports) {
    assert.ok(r.reportDate < "2026-12-16" && r.reportDate > "2025-01-01", r.reportDate);
    assert.doesNotMatch(r.transcript, /\{\{/);
    const [y, m, d] = r.reportDate.split("-").map(Number);
    assert.ok(r.transcript.includes(`Datum: ${d}. ${m}. ${y}`), "datum v přepisu sedí s datem zprávy");
  }
  // „napříč roky“: zprávy jsou vždy z různých let
  for (const day of [new Date(2027, 0, 5), new Date(2027, 6, 1), new Date(2027, 11, 31)]) {
    const years = new Set(demoReports(day).map((r) => r.reportDate.slice(0, 4)));
    assert.equal(years.size, 2);
  }
});

test("výchozí sada neobsahuje testovací zbytky", () => {
  const text = JSON.stringify(demoReports(today));
  assert.doesNotMatch(text, /\bTEST\b|\bE2E\b/);
  assert.doesNotMatch(text, /lorem ipsum|asdf|qwerty/i);
});

test("fotka stránky má dokreslené datum a liší se podle dne", () => {
  const a = renderDemoPage("zprava-2.png", today);
  const b = renderDemoPage("zprava-2.png", new Date(2027, 4, 3));
  const pa = decodePng(a);
  assert.equal(pa.width, 1400);
  assert.equal(pa.height, 1900);
  assert.notDeepEqual(pa.pixels, decodePng(b).pixels);
});
