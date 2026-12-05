"use client";

import { useState } from "react";
import { deleteAccount } from "@/app/actions";
import { authClient } from "@/lib/auth-client";

export function DeleteAccountButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (!confirm("Opravdu nevratně smazat účet a všechna data?")) return;
    setPending(true);
    setError("");
    try {
      await deleteAccount();
    } catch {
      setError("Smazání se nepovedlo, nic se nesmazalo. Zkus to prosím znovu.");
      setPending(false);
      return;
    }
    await authClient.signOut().catch(() => {});
    window.location.replace("/");
  }

  return (
    <>
      <button onClick={remove} disabled={pending} className="btn text-red-700">
        {pending ? "Mažu…" : "Smazat účet a všechna data"}
      </button>
      {error && <p className="text-red-700">{error}</p>}
    </>
  );
}
