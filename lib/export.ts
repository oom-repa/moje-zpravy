import { zipSync } from "fflate";

export type ExportPage = { path: string; file: Uint8Array };

/** ZIP s daty uživatele: data.json + fotky stránek ve složce fotky/. */
export function buildExportZip(data: unknown, pages: ExportPage[]) {
  const files: Record<string, Uint8Array> = {
    "data.json": new TextEncoder().encode(JSON.stringify(data, null, 2)),
  };
  for (const page of pages) files[`fotky/${page.path}`] = page.file;
  return zipSync(files);
}
