import { eq, inArray } from "drizzle-orm";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildExportZip } from "@/lib/export";
import { reportDiagnoses, reportPages, reports, reportTags, reportTerms, tags } from "@/lib/schema";
import { readObject } from "@/lib/storage";

export const maxDuration = 300;

/** GDPR export: všechna data přihlášeného uživatele jako ZIP (fotky + JSON). */
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Nepřihlášen" }, { status: 401 });

  const reportRows = await db().select().from(reports).where(eq(reports.userId, user.id));
  const ids = reportRows.map((r) => r.id);
  const [pages, terms, diagnoses, tagRows, links] = ids.length
    ? await Promise.all([
        db().select().from(reportPages).where(inArray(reportPages.reportId, ids)),
        db().select().from(reportTerms).where(inArray(reportTerms.reportId, ids)),
        db().select().from(reportDiagnoses).where(inArray(reportDiagnoses.reportId, ids)),
        db().select().from(tags).where(eq(tags.userId, user.id)),
        db().select().from(reportTags).where(inArray(reportTags.reportId, ids)),
      ])
    : [[], [], [], await db().select().from(tags).where(eq(tags.userId, user.id)), []];

  const data = {
    exportedAt: new Date().toISOString(),
    user: { id: user.id, email: user.email, name: user.name },
    reports: reportRows.map((r) => ({
      ...r,
      pages: pages.filter((p) => p.reportId === r.id).map((p) => ({ ...p, file: `fotky/${p.storagePath}` })),
      terms: terms.filter((t) => t.reportId === r.id),
      diagnoses: diagnoses.filter((d) => d.reportId === r.id),
      tags: links.filter((l) => l.reportId === r.id).map((l) => tagRows.find((t) => t.id === l.tagId)?.name),
    })),
    tags: tagRows.map((t) => t.name),
  };
  const files = await Promise.all(pages.map(async (p) => ({ path: p.storagePath, file: await readObject(p.storagePath) })));

  return new Response(Buffer.from(buildExportZip(data, files)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="moje-zpravy-export.zip"',
    },
  });
}
