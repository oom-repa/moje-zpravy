"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { runProcessing } from "@/lib/process-client";

export function ReprocessButton({ reportId, pageCount, label = "Znovu zpracovat AI" }: { reportId: string; pageCount: number; label?: string }) {
  const router = useRouter();
  const [progress, setProgress] = useState("");

  async function run() {
    try {
      await runProcessing(reportId, pageCount, setProgress);
    } catch {
      // chyba je uložená u zprávy a stránka ji zobrazí
    }
    setProgress("");
    router.refresh();
  }

  return progress ? (
    <span role="status" className="text-slate-700">
      ⏳ {progress}
    </span>
  ) : (
    <button onClick={run} className="btn">
      {label}
    </button>
  );
}
