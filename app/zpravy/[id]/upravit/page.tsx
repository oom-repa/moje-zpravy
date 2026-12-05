import Link from "next/link";
import { notFound } from "next/navigation";
import { saveReport } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getReportDetail } from "@/lib/reports";
import { SPECIALTIES } from "@/lib/specialties";

export default async function EditReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const detail = await getReportDetail(user.id, id);
  if (!detail) notFound();
  const { report, pages, diagnoses } = detail;

  return (
    <form action={saveReport.bind(null, report.id)} className="space-y-5">
      <h1 className="text-3xl font-bold">Údaje o zprávě</h1>
      <p className="text-slate-700">AI údaje jen předvyplnila. Zkontrolujte je, případně opravte, a uložte.</p>

      <div className="card grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="label">Název</span>
          <input name="title" defaultValue={report.title} className="input" />
        </label>
        <label>
          <span className="label">Datum zprávy</span>
          <input name="report_date" type="date" defaultValue={report.reportDate ?? ""} className="input" />
        </label>
        <label>
          <span className="label">Odbornost</span>
          <select name="specialty" defaultValue={report.specialty ?? "jine"} className="input">
            {Object.entries(SPECIALTIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Lékař</span>
          <input name="doctor_name" defaultValue={report.doctorName ?? ""} className="input" />
        </label>
        <label>
          <span className="label">Zařízení</span>
          <input name="facility" defaultValue={report.facility ?? ""} className="input" />
        </label>
        <label className="sm:col-span-2">
          <span className="label">Diagnózy (každá na řádek, kód MKN-10 za svislítkem, např. „Bolest zad | M54.5“)</span>
          <textarea
            name="diagnoses"
            rows={3}
            defaultValue={diagnoses.map((d) => (d.icd10Code ? `${d.name} | ${d.icd10Code}` : d.name)).join("\n")}
            className="input"
          />
        </label>
      </div>

      {pages.map((p) => (
        <label key={p.id} className="block">
          <span className="label">Přepis – stránka {p.pageNo}</span>
          <textarea name={`transcript_${p.pageNo}`} rows={12} defaultValue={p.transcript ?? ""} className="input font-mono text-base" />
        </label>
      ))}

      <div className="flex gap-3">
        <button className="btn-primary">Potvrdit a uložit</button>
        <Link href={`/zpravy/${report.id}`} className="btn">
          Zpět
        </Link>
      </div>
    </form>
  );
}
