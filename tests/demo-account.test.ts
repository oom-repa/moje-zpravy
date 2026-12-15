import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_ACCOUNTS, DEMO_EMAIL, findDemoAccount, isDemoEmail, resolveDemoLogin } from "../lib/demo-account.ts";

const secret = "vymyslene-heslo-pro-test";

test("osobní jméno i původní `demo` s heslem demo se přeloží na demo účet", () => {
  for (const login of ["jan", " Jan ", "demo", " Demo "]) {
    const result = resolveDemoLogin(login, "demo", secret);
    assert.equal(result.email, DEMO_EMAIL);
    assert.equal(result.password, secret);
    assert.equal(result.account?.login, "jan");
  }
});

test("ostatní přihlášení a chybějící heslo zůstanou beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "spatne", secret), { email: "demo", password: "spatne" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "demo", secret), { email: "jan@firma.cz", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", ""), { email: "demo", password: "demo" });
});

test("každá role má vlastní účet, jméno a popis", () => {
  const logins = DEMO_ACCOUNTS.flatMap((a) => [a.login, ...a.aliases]);
  assert.equal(new Set(logins).size, logins.length);
  assert.equal(new Set(DEMO_ACCOUNTS.map((a) => a.email)).size, DEMO_ACCOUNTS.length);
  assert.equal(new Set(DEMO_ACCOUNTS.map((a) => a.role)).size, DEMO_ACCOUNTS.length);
  for (const a of DEMO_ACCOUNTS) {
    assert.ok(a.description.length > 20);
    assert.equal(findDemoAccount(a.login), a);
    assert.ok(isDemoEmail(a.email.toUpperCase()));
  }
  assert.equal(isDemoEmail("jan@firma.cz"), false);
});
