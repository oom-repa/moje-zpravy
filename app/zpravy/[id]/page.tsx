import Link from "next/link";
import { notFound } from "next/navigation";
import { addTag, deleteReport, removeTag } from "@/app/actions";
import { Disclaimer } from "@/components/disclaimer";
import { FeedbackQuestion } from "@/components/feedback";
import { ReportLayers } from "@/components/report-layers";
import { ReprocessButton } from "@/components/reprocess-button";
import { requireUser } from "@/lib/auth";
import { getReportDetail } from "@/lib/reports";
import { specialtyLabel } from "@/lib/specialties";
import { downloadUrl } from "@/lib/storage";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const detail = await getReportDetail(user.id, id);
  if (!detail) notFound(); // cizí i neexistující zpráva = 404

  const { report, terms, diagnoses, tags } = detail;
  const pages = await Promise.all(detail.pages.map(async (p) => ({ ...p, url: await downloadUrl(p.storagePath) })));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{report.title}</h1>
        <p className="mt-1 text-lg text-slate-600">
          {report.reportDate ? new Date(report.reportDate).toLocaleDateString("cs-CZ") : "Datum neuvedeno"} ·{" "}
          {specialtyLabel(report.specialty)}
          {report.doctorName && ` · ${report.doctorName}`}
          {report.facility && ` · ${report.facility}`}
        </p>
      </div>

      {report.status === "processing" && (
        <div className="card flex flex-wrap items-center gap-3">
          <span>Zpráva se zpracovává nebo zpracování nedoběhlo.</span>
          <ReprocessButton reportId={report.id} pageCount={pages.length} label="Zpracovat" />
        </div>
      )}
      {report.status === "error" && (
        <div className="card space-y-2 border-red-300 bg-red-50">
          <p className="font-semibold text-red-800">Zpracování se nepovedlo.</p>
          <p className="break-words text-sm text-red-800">{report.error}</p>
          <ReprocessButton reportId={report.id} pageCount={pages.length} label="Zkusit znovu" />
        </div>
      )}
      {report.status === "review" && (
        <div className="card flex flex-wrap items-center gap-3 border-teal-600 bg-teal-50">
          <span className="font-medium">Údaje o zprávě předvyplnila AI. Zkontrolujte je a potvrďte.</span>
          <Link href={`/zpravy/${report.id}/upravit`} className="btn-primary">
            Zkontrolovat a potvrdit údaje
          </Link>
        </div>
      )}

      <Disclaimer />

      <ReportLayers
        pages={pages.map((p) => ({ pageNo: p.pageNo, url: p.url, contentType: p.contentType, transcript: p.transcript }))}
        terms={terms.map((t) => ({ term: t.term, translation: t.translation, explanation: t.explanation }))}
        summary={report.summary}
        explanation={report.explanation}
      />

      {/* Co má prototyp ověřit: věří pacient přepisu a vysvětlení? Ukáže se nejvýš jednou za návštěvu. */}
      {report.summary && <FeedbackQuestion question="Věříte přepisu a vysvětlení této zprávy?" delayMs={30_000} />}

      <section className="card space-y-3">
        <h2 className="text-xl font-semibold">Diagnózy</h2>
        {diagnoses.length ? (
          <ul className="list-disc pl-6">
            {diagnoses.map((d) => (
              <li key={d.id}>
                <Link href={`/?diagnoza=${encodeURIComponent(d.name)}`} className="underline">
                  {d.name}
                </Link>
                {d.icd10Code && <span className="text-slate-500"> ({d.icd10Code})</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-600">Žádné diagnózy.</p>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="text-xl font-semibold">Moje štítky</h2>
        <div className="flex flex-wrap gap-2">
          {tags.map((t) => (
            <span key={t.id} className="flex items-center gap-1 rounded-full bg-teal-100 px-3 py-1">
              <Link href={`/?stitek=${encodeURIComponent(t.name)}`}>{t.name}</Link>
              <form action={removeTag.bind(null, report.id, t.id)}>
                <button aria-label={`Odebrat štítek ${t.name}`} className="px-1 text-slate-500">
                  ×
                </button>
              </form>
            </span>
          ))}
        </div>
        <form action={addTag.bind(null, report.id)} className="flex gap-2">
          <input name="name" placeholder="Nový štítek, např. záda" required className="input" />
          <button className="btn">Přidat</button>
        </form>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href={`/zpravy/${report.id}/upravit`} className="btn">
          Upravit přepis a údaje
        </Link>
        {report.status !== "processing" && <ReprocessButton reportId={report.id} pageCount={pages.length} />}
        <form action={deleteReport.bind(null, report.id)}>
          <button className="btn text-red-700">Smazat zprávu</button>
        </form>
      </div>
    </div>
  );
}
