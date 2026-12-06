import { and, eq } from "drizzle-orm";
import { processPage } from "@/lib/ai";
import { AiLimitError, releaseAiCall, reserveAiCall } from "@/lib/ai-limit";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOwnedReport } from "@/lib/reports";
import { reportPages, reports, reportTerms } from "@/lib/schema";
import { readObject } from "@/lib/storage";

export const maxDuration = 300;

/** AI zpracování jedné stránky: přepis (vrstva 2) a termíny s překladem (vrstva 3). */
export async function POST(_request: Request, ctx: { params: Promise<{ id: string; page: string }> }) {
  const { id, page } = await ctx.params;
  const user = await currentUser();
  const report = user && (await getOwnedReport(user.id, id));
  if (!report || !user) return Response.json({ error: "Nenalezeno" }, { status: 404 });

  const [row] = await db()
    .select()
    .from(reportPages)
    .where(and(eq(reportPages.reportId, report.id), eq(reportPages.pageNo, Number(page))));
  if (!row) return Response.json({ error: "Nenalezeno" }, { status: 404 });

  try {
    await reserveAiCall(user.id);
  } catch (error) {
    if (!(error instanceof AiLimitError)) throw error;
    await db().update(reports).set({ status: "error", error: error.message }).where(eq(reports.id, report.id));
    return Response.json({ error: error.message }, { status: 429 });
  }
  try {
    const result = await processPage(await readObject(row.storagePath), row.contentType);
    await db().update(reportPages).set({ transcript: result.transcript }).where(eq(reportPages.id, row.id));
    if (result.terms.length) {
      await db().insert(reportTerms).values(result.terms.map((t) => ({ reportId: report.id, ...t })));
    }
    return Response.json({ ok: true });
  } catch (error) {
    await releaseAiCall(user.id);
    await db().update(reports).set({ status: "error", error: String(error) }).where(eq(reports.id, report.id));
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
