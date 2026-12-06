import { asc, eq } from "drizzle-orm";
import { summarize } from "@/lib/ai";
import { AiLimitError, releaseAiCall, reserveAiCall } from "@/lib/ai-limit";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOwnedReport } from "@/lib/reports";
import { reportDiagnoses, reportPages, reports } from "@/lib/schema";

export const maxDuration = 300;

/** Shrnutí a vysvětlení (vrstva 4) + návrh metadat, která pak uživatel potvrdí. */
export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  const report = user && (await getOwnedReport(user.id, id));
  if (!report || !user) return Response.json({ error: "Nenalezeno" }, { status: 404 });

  const pages = await db().select().from(reportPages).where(eq(reportPages.reportId, report.id)).orderBy(asc(reportPages.pageNo));
  try {
    await reserveAiCall(user.id);
  } catch (error) {
    if (!(error instanceof AiLimitError)) throw error;
    await db().update(reports).set({ status: "error", error: error.message }).where(eq(reports.id, report.id));
    return Response.json({ error: error.message }, { status: 429 });
  }
  try {
    const s = await summarize(pages.map((p) => p.transcript ?? ""));
    await db()
      .update(reports)
      .set({
        title: s.title,
        summary: s.summary,
        explanation: s.explanation,
        reportDate: /^\d{4}-\d{2}-\d{2}$/.test(s.report_date) ? s.report_date : null,
        doctorName: s.doctor_name || null,
        facility: s.facility || null,
        specialty: s.specialty,
        status: "review",
        error: null,
      })
      .where(eq(reports.id, report.id));
    await db().delete(reportDiagnoses).where(eq(reportDiagnoses.reportId, report.id));
    if (s.diagnoses.length) {
      await db()
        .insert(reportDiagnoses)
        .values(s.diagnoses.map((d) => ({ reportId: report.id, name: d.name, icd10Code: d.icd10_code || null })));
    }
    return Response.json({ ok: true });
  } catch (error) {
    await releaseAiCall(user.id);
    await db().update(reports).set({ status: "error", error: String(error) }).where(eq(reports.id, report.id));
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
