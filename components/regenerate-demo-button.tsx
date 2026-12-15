"use client";

import { useState, useTransition } from "react";
import { regenerateDemoData } from "@/app/o-demu/actions";

export function RegenerateDemoButton() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  function run() {
    if (!confirm("Smazat všechna data demo účtů a nahrát znovu výchozí ukázkové zprávy?")) return;
    setResult(null);
    startTransition(async () => setResult(await regenerateDemoData()));
  }

  return (
    <div className="space-y-2">
      <button onClick={run} disabled={pending} className="btn">
        {pending ? "Přegenerovávám…" : "Přegenerovat demo data"}
      </button>
      {result && (
        <p role="status" className={result.ok ? "text-teal-800" : "text-red-600"}>
          {result.message}
        </p>
      )}
    </div>
  );
}
