import Link from "next/link";
import { DemoLogin } from "@/components/demo-login";
import { currentUser } from "@/lib/auth";
import { ensureDemoData } from "@/lib/demo-data";
import { filterOptions, listReports, type Filters } from "@/lib/reports";
import { SPECIALTIES, specialtyLabel, type Specialty } from "@/lib/specialties";

export default async function Home({ searchParams }: { searchParams: Promise<Filters> }) {
  const user = await currentUser();
  if (!user) return <Welcome />;

  await ensureDemoData(user.id);
  const filters = await searchParams;
  const [rows, options] = await Promise.all([listReports(user.id, filters), filterOptions(user.id)]);
  const active = Object.values(filters).some(Boolean);

  // Timeline: seskupení podle roku zprávy.
  const byYear = new Map<string, typeof rows>();
  for (const r of rows) {
    const year = r.reportDate?.slice(0, 4) ?? "Bez data";
    byYear.set(year, [...(byYear.get(year) ?? []), r]);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{filters.stitek ? `Vše k tématu „${filters.stitek}“` : "Moje zprávy"}</h1>
        <Link href="/zpravy/nova" className="btn-primary">
          + Přidat zprávu
        </Link>
      </div>

      {options.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {options.tags.map((t) => (
            <Link
              key={t}
              href={`/?stitek=${encodeURIComponent(t)}`}
              className={`rounded-full px-3 py-1 ${filters.stitek === t ? "bg-teal-700 text-white" : "bg-teal-100"}`}
            >
              {t}
            </Link>
          ))}
        </div>
      )}

      <form className="card grid gap-3 sm:grid-cols-3">
        <input name="q" defaultValue={filters.q} placeholder="Hledat v textu zpráv…" className="input sm:col-span-3" />
        <Select name="rok" label="Rok" value={filters.rok} options={options.years.map((v) => [v, v])} />
        <Select name="lekar" label="Lékař" value={filters.lekar} options={options.doctors.map((v) => [v, v])} />
        <Select name="obor" label="Obor" value={filters.obor} options={options.specialties.map((v) => [v, SPECIALTIES[v as Specialty] ?? v])} />
        <Select name="diagnoza" label="Diagnóza" value={filters.diagnoza} options={options.diagnoses.map((v) => [v, v])} />
        <Select name="stitek" label="Štítek" value={filters.stitek} options={options.tags.map((v) => [v, v])} />
        <div className="flex gap-2 self-end">
          <button className="btn-primary">Filtrovat</button>
          {active && (
            <Link href="/" className="btn">
              Zrušit
            </Link>
          )}
        </div>
      </form>

      {rows.length === 0 && (
        <p className="card text-lg">{active ? "Nic nenalezeno." : "Zatím tu nejsou žádné zprávy. Přidejte první."}</p>
      )}

      {[...byYear].map(([year, items]) => (
        <section key={year}>
          <h2 className="mb-2 text-xl font-semibold text-slate-600">{year}</h2>
          <ul className="space-y-3">
            {items.map((r) => (
              <li key={r.id}>
                <Link href={`/zpravy/${r.id}`} className="card block hover:border-teal-600">
                  <span className="block text-lg font-semibold">{r.title}</span>
                  <span className="block text-slate-600">
                    {r.reportDate ? new Date(r.reportDate).toLocaleDateString("cs-CZ") : "Datum neuvedeno"} ·{" "}
                    {specialtyLabel(r.specialty)}
                    {r.doctorName && ` · ${r.doctorName}`}
                    {r.status === "review" && " · čeká na potvrzení"}
                    {r.status === "processing" && " · zpracovává se"}
                    {r.status === "error" && " · chyba zpracování"}
                  </span>
                  {r.tags.length > 0 && (
                    <span className="mt-2 flex flex-wrap gap-1">
                      {r.tags.map((t) => (
                        <span key={t} className="rounded-full bg-teal-100 px-2 text-base">
                          {t}
                        </span>
                      ))}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Select(props: { name: string; label: string; value?: string; options: string[][] }) {
  return (
    <label>
      <span className="label">{props.label}</span>
      <select name={props.name} defaultValue={props.value ?? ""} className="input">
        <option value="">Vše</option>
        {props.options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Welcome() {
  return (
    <div className="space-y-6 py-6 text-center">
      <h1 className="text-4xl font-bold text-teal-800">Lékařské zprávy srozumitelně</h1>
      <p className="mx-auto max-w-xl text-xl text-slate-700">
        Vyfoťte zprávu od lékaře. Uložíme ji, přepíšeme, přeložíme zkratky a latinu do běžné češtiny a vysvětlíme, co
        nálezy znamenají. Všechny zprávy pak najdete na jednom místě.
      </p>
      <div className="flex justify-center gap-3">
        <Link href="/auth/sign-up" className="btn-primary text-lg">
          Založit účet
        </Link>
        <Link href="/auth/sign-in" className="btn text-lg">
          Přihlásit se
        </Link>
      </div>
      {process.env.DEMO_PASSWORD && (
        <div className="mx-auto max-w-md">
          <DemoLogin />
        </div>
      )}
      <p>
        <Link href="/o-demu" className="text-teal-800 underline">
          O tomto demu: co funguje a co je simulované
        </Link>
      </p>
      <p className="text-slate-500">Ukázková verze – nahrávejte jen vymyšlené zprávy, ne skutečná zdravotní data.</p>
    </div>
  );
}
