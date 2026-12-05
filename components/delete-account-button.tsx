"use client";

import { useState } from "react";
import { deleteAccount } from "@/app/actions";
import { authClient } from "@/lib/auth-client";

export function DeleteAccountButton() {
  const [pending, setPending] = useState(false);

  async function remove() {
    if (!confirm("Opravdu nevratně smazat účet a všechna data?")) return;
    setPending(true);
    await deleteAccount();
    await authClient.signOut().catch(() => {});
    window.location.href = "/";
  }

  return (
    <button onClick={remove} disabled={pending} className="btn text-red-700">
      {pending ? "Mažu…" : "Smazat účet a všechna data"}
    </button>
  );
}
