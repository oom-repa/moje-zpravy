import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "./db.ts";
import { reportDiagnoses, reportPages, reports, reportTags, reportTerms, tags } from "./schema.ts";

// Veškerý přístup k datům zpráv. Každá funkce dostává userId a filtruje podle něj:
// cizí zpráva se chová, jako by neexistovala (stránka pak vrátí 404).

export type Filters = { rok?: string; lekar?: string; obor?: string; diagnoza?: string; stitek?: string; q?: string };

/** Zpráva jen pro vlastníka, jinak null. */
export async function getOwnedReport(userId: string, reportId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) return null;
  const [report] = await db()
    .select()
    .from(reports)
    .where(and(eq(reports.id, reportId), eq(reports.userId, userId)));
  return report ?? null;
}

/** Zpráva se vším (stránky, termíny, diagnózy, štítky) pro vlastníka, jinak null. */
export async function getReportDetail(userId: string, reportId: string) {
  const report = await getOwnedReport(userId, reportId);
  if (!report) return null;
  const [pages, terms, diagnoses, reportTagRows] = await Promise.all([
    db().select().from(reportPages).where(eq(reportPages.reportId, report.id)).orderBy(asc(reportPages.pageNo)),
    db().select().from(reportTerms).where(eq(reportTerms.reportId, report.id)).orderBy(asc(reportTerms.term)),
    db().select().from(reportDiagnoses).where(eq(reportDiagnoses.reportId, report.id)),
    db()
      .select({ id: tags.id, name: tags.name })
      .from(reportTags)
      .innerJoin(tags, eq(tags.id, reportTags.tagId))
      .where(eq(reportTags.reportId, report.id))
      .orderBy(asc(tags.name)),
  ]);
  return { report, pages, terms, diagnoses, tags: reportTagRows };
}

/** Knihovna: zprávy uživatele podle filtrů, řazené podle data zprávy (nejnovější nahoře). */
export async function listReports(userId: string, f: Filters) {
  const where: SQL[] = [eq(reports.userId, userId)];
  if (f.rok) where.push(sql`extract(year from ${reports.reportDate}) = ${Number(f.rok)}`);
  if (f.lekar) where.push(eq(reports.doctorName, f.lekar));
  if (f.obor) where.push(eq(reports.specialty, f.obor));
  if (f.diagnoza) {
    where.push(
      sql`exists (select 1 from report_diagnoses d where d.report_id = ${reports.id} and d.name = ${f.diagnoza})`,
    );
  }
  if (f.stitek) {
    where.push(
      sql`exists (select 1 from report_tags rt join tags t on t.id = rt.tag_id
                  where rt.report_id = ${reports.id} and t.name = ${f.stitek})`,
    );
  }
  if (f.q) {
    const like = `%${f.q}%`;
    where.push(sql`(
      unaccent(${reports.title}) ilike unaccent(${like})
      or unaccent(coalesce(${reports.summary}, '')) ilike unaccent(${like})
      or exists (select 1 from report_pages p where p.report_id = ${reports.id}
                 and unaccent(coalesce(p.transcript, '')) ilike unaccent(${like})))`);
  }

  const rows = await db()
    .select()
    .from(reports)
    .where(and(...where))
    .orderBy(sql`${reports.reportDate} desc nulls first`, desc(reports.createdAt));

  const ids = rows.map((r) => r.id);
  const tagRows = ids.length
    ? await db()
        .select({ reportId: reportTags.reportId, name: tags.name })
        .from(reportTags)
        .innerJoin(tags, eq(tags.id, reportTags.tagId))
        .where(inArray(reportTags.reportId, ids))
    : [];
  return rows.map((r) => ({ ...r, tags: tagRows.filter((t) => t.reportId === r.id).map((t) => t.name) }));
}

/** Hodnoty pro filtry knihovny (jen z vlastních dat). */
export async function filterOptions(userId: string) {
  const [years, doctors, specialties, diagnoses, tagNames] = await Promise.all([
    db().execute<{ v: string }>(
      sql`select distinct extract(year from report_date)::int::text as v from reports
          where user_id = ${userId} and report_date is not null order by v desc`,
    ),
    db().execute<{ v: string }>(
      sql`select distinct doctor_name as v from reports where user_id = ${userId} and doctor_name <> '' order by v`,
    ),
    db().execute<{ v: string }>(
      sql`select distinct specialty as v from reports where user_id = ${userId} and specialty is not null order by v`,
    ),
    db().execute<{ v: string }>(
      sql`select distinct d.name as v from report_diagnoses d join reports r on r.id = d.report_id
          where r.user_id = ${userId} order by v`,
    ),
    db().execute<{ v: string }>(sql`select name as v from tags where user_id = ${userId} order by name`),
  ]);
  const values = (r: { rows: { v: string }[] }) => r.rows.map((x) => x.v);
  return {
    years: values(years),
    doctors: values(doctors),
    specialties: values(specialties),
    diagnoses: values(diagnoses),
    tags: values(tagNames),
  };
}
