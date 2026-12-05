"use client";

import { startProcessing } from "@/app/actions";

/** Spustí AI zpracování: každá stránka zvlášť, potom shrnutí. Průběh hlásí přes onProgress. */
export async function runProcessing(reportId: string, pageCount: number, onProgress: (text: string) => void) {
  await startProcessing(reportId);
  for (let page = 1; page <= pageCount; page++) {
    onProgress(`Přepisuji a překládám stránku ${page} z ${pageCount}…`);
    const res = await fetch(`/api/zpravy/${reportId}/stranky/${page}`, { method: "POST" });
    if (!res.ok) throw new Error((await res.json()).error ?? "Zpracování stránky selhalo");
  }
  onProgress("Připravuji shrnutí a vysvětlení…");
  const res = await fetch(`/api/zpravy/${reportId}/shrnuti`, { method: "POST" });
  if (!res.ok) throw new Error((await res.json()).error ?? "Shrnutí selhalo");
}
