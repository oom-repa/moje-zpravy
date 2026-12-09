import assert from "node:assert/strict";
import { test } from "node:test";
import { issueFor, parseFeedback } from "../lib/feedback.ts";

const meta = { version: "abc1234", ref: "jana", user: { email: "demo@moje-zpravy-demo.cz", role: "demo účet" } };

test("hodnocení vrstvy: jen číslo vrstvy, žádný text zprávy", () => {
  const fb = parseFeedback({
    kind: "hodnoceni",
    rating: -1,
    context: { layer: "prepis", page: "https://x.cz/zpravy/1?q=fraktura", transcript: "Fraktura radia l. sin." },
  });
  assert.ok(fb);
  assert.deepEqual(fb.context, { layer: "prepis", page: "https://x.cz/zpravy/1" });
  const issue = issueFor(fb, meta);
  assert.match(issue.title, /👎 2 – Přepis/);
  assert.doesNotMatch(issue.body, /Fraktura|fraktura/);
  assert.match(issue.body, /jana/);
  assert.deepEqual(issue.labels, ["moje-zpravy"]);
});

test("špatně vysvětlený termín nese jen označený termín", () => {
  const fb = parseFeedback({ kind: "hodnoceni", rating: -1, context: { layer: "preklad", term: "l. sin." } });
  assert.ok(fb);
  assert.match(issueFor(fb, { version: null, ref: null, user: null }).title, /„l. sin.“/);
});

test("neplatná zpětná vazba se odmítne", () => {
  assert.equal(parseFeedback({ kind: "chyba", message: "  " }), null);
  assert.equal(parseFeedback({ kind: "hodnoceni" }), null);
  assert.equal(parseFeedback({ kind: "spam", message: "x" }), null);
  assert.equal(parseFeedback(null), null);
});
