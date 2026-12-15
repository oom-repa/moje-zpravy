"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD_INPUT } from "@/lib/demo-account";

/** Tlačítka „Vyzkoušet jako …“: jedno kliknutí přihlásí do demo účtu dané role bez psaní hesla. */
export function DemoLogin() {
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");

  async function signIn(login: string) {
    setPending(login);
    setError("");
    try {
      // Server (app/api/auth) přeloží jméno + `demo` na demo účet a případně ho založí.
      const { error } = await authClient.signIn.email({ email: login, password: DEMO_PASSWORD_INPUT });
      if (error) throw error;
      window.location.replace("/");
    } catch {
      setError("Demo se teď nepodařilo otevřít. Zkuste to prosím za chvíli znovu.");
      setPending("");
    }
  }

  return (
    <section className="card space-y-3 text-left">
      <h2 className="text-xl font-semibold">Vyzkoušet bez registrace</h2>
      <ul className="space-y-3">
        {DEMO_ACCOUNTS.map((a) => (
          <li key={a.login} className="space-y-1">
            <button onClick={() => signIn(a.login)} disabled={!!pending} className="btn-primary w-full text-lg">
              {pending === a.login ? "Přihlašuji…" : `Vyzkoušet jako ${a.role} (${a.name})`}
            </button>
            <p className="text-slate-600">{a.description}</p>
          </li>
        ))}
      </ul>
      {error && <p className="text-red-600">{error}</p>}
    </section>
  );
}
