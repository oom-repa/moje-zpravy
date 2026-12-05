"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createReport } from "@/app/actions";
import { runProcessing } from "@/lib/process-client";

/** Zmenší fotku z mobilu na rozumnou velikost (JPEG, max. 2000 px), aby šla rychle nahrát i zpracovat. */
async function prepare(file: File): Promise<Blob> {
  if (file.type === "application/pdf") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.85));
}

export function UploadForm() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  function addFiles(list: FileList | null) {
    if (list) setFiles((current) => [...current, ...Array.from(list)]);
  }

  async function submit() {
    setError("");
    let reportId = "";
    try {
      setProgress("Nahrávám stránky…");
      const blobs = await Promise.all(files.map(prepare));
      const { id, uploads } = await createReport(blobs.map((b) => b.type || "image/jpeg"));
      reportId = id;
      await Promise.all(
        uploads.map((u, i) =>
          fetch(u.url, { method: "PUT", body: blobs[i], headers: { "Content-Type": u.contentType } }).then((r) => {
            if (!r.ok) throw new Error("Nahrání se nepovedlo");
          }),
        ),
      );
      await runProcessing(id, uploads.length, setProgress);
      router.push(`/zpravy/${id}`);
    } catch (e) {
      setProgress("");
      setError(String(e instanceof Error ? e.message : e));
      if (reportId) router.push(`/zpravy/${reportId}`);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="btn-primary cursor-pointer py-5 text-center text-lg">
          📷 Vyfotit stránku
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => addFiles(e.target.files)} />
        </label>
        <label className="btn cursor-pointer py-5 text-center text-lg">
          Vybrat soubory (fotky, PDF)
          <input
            type="file"
            accept="image/*,application/pdf"
            multiple
            className="hidden"
            data-testid="file-input"
            onChange={(e) => addFiles(e.target.files)}
          />
        </label>
      </div>

      {files.length > 0 && (
        <ol className="card list-decimal space-y-1 pl-10">
          {files.map((f, i) => (
            <li key={i}>
              {f.name}{" "}
              <button className="ml-2 text-base text-slate-500 underline" onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                odebrat
              </button>
            </li>
          ))}
        </ol>
      )}

      {progress ? (
        <p className="card text-lg" role="status">
          ⏳ {progress}
        </p>
      ) : (
        <button disabled={files.length === 0} onClick={submit} className="btn-primary w-full py-4 text-lg">
          Uložit a zpracovat ({files.length} {files.length === 1 ? "stránka" : files.length < 5 && files.length > 0 ? "stránky" : "stránek"})
        </button>
      )}
      {error && <p className="text-red-700">{error}</p>}
    </div>
  );
}
