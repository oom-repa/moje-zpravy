import assert from "node:assert/strict";
import { test } from "node:test";
import { isEmailAllowed } from "../lib/allowed-emails.ts";
import { DEMO_EMAIL } from "../lib/demo-account.ts";

test("prázdný nebo chybějící seznam nepustí nikoho", () => {
  assert.equal(isEmailAllowed("jan@firma.cz", undefined), false);
  assert.equal(isEmailAllowed("jan@firma.cz", ""), false);
  assert.equal(isEmailAllowed("jan@firma.cz", " , "), false);
});

test("celý e-mail i doména, bez ohledu na velikost písmen a mezery", () => {
  const list = " Jan@Firma.cz , @Example.org ";
  assert.equal(isEmailAllowed("jan@firma.cz", list), true);
  assert.equal(isEmailAllowed("  JAN@FIRMA.CZ ", list), true);
  assert.equal(isEmailAllowed("eva@firma.cz", list), false);
  assert.equal(isEmailAllowed("kdokoli@example.org", list), true);
  assert.equal(isEmailAllowed("kdokoli@sub.example.org", list), false);
  assert.equal(isEmailAllowed("example.org", list), false);
});

test("demo účet smí vždy", () => {
  assert.equal(isEmailAllowed(DEMO_EMAIL, undefined), true);
  assert.equal(isEmailAllowed(DEMO_EMAIL.toUpperCase(), "jan@firma.cz"), true);
});
