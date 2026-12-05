import assert from "node:assert/strict";
import { test } from "node:test";
import { splitByTerms } from "../lib/highlight.ts";

test("zvýrazní termíny bez ohledu na velikost písmen, delší mají přednost", () => {
  const segments = splitByTerms("Fraktura radia l. sin., fr. bez dislokace.", ["fraktura", "l. sin.", "fr."]);
  assert.deepEqual(segments, [
    { text: "Fraktura", term: 0 },
    { text: " radia " },
    { text: "l. sin.", term: 1 },
    { text: ", " },
    { text: "fr.", term: 2 },
    { text: " bez dislokace." },
  ]);
});

test("bez termínů vrátí celý text", () => {
  assert.deepEqual(splitByTerms("Bez nálezu.", []), [{ text: "Bez nálezu." }]);
});
