import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import demoReports from "../seed/zpravy.json";
import { db } from "./db";
import { demoSeeded, reportDiagnoses, reportPages, reports, reportTags, reportTerms, tags } from "./schema";
import { pageKey, putObject } from "./storage";

// Ukázkové FIKTIVNÍ zprávy pro nového uživatele (stejné jako seed demo účtu: seed/zpravy.json + skeny),
// ať po přihlášení nevidí prázdnou časovou osu. Soubory se nahrají pod jeho id jako jeho vlastní.

/** Založí uživateli ukázkové zprávy, pokud ještě žádné nedostal a nemá vlastní. Idempotentní. */
export async function ensureDemoData(userId: string) {
  try {
    const [done] = await db().select().from(demoSeeded).where(eq(demoSeeded.userId, userId));
    if (done) return;
    await db().transaction(async (tx) => {
      // Primární klíč demo_seeded: souběžný požadavek tu počká a pak nic nevloží.
      const marked = await tx.insert(demoSeeded).values({ userId }).onConflictDoNothing().returning();
      if (!marked.length) return;
      const [own] = await tx.select({ id: reports.id }).from(reports).where(eq(reports.userId, userId)).limit(1);
      if (own) return;

      for (const r of demoReports) {
        const [report] = await tx
          .insert(reports)
          .values({
            userId,
            title: r.title,
            reportDate: r.report_date,
            doctorName: r.doctor_name,
            facility: r.facility,
            specialty: r.specialty,
            status: "done",
            summary: r.summary,
            explanation: r.explanation,
          })
          .returning({ id: reports.id });
        const key = pageKey(userId, report.id, 1, "image/jpeg");
        await putObject(key, await readFile(path.join(process.cwd(), "seed", r.file)), "image/jpeg");
        await tx.insert(reportPages).values({ reportId: report.id, pageNo: 1, storagePath: key, contentType: "image/jpeg", transcript: r.transcript });
        await tx
          .insert(reportTerms)
          .values(r.terms.map(([term, translation, explanation]) => ({ reportId: report.id, term, translation, explanation })));
        await tx
          .insert(reportDiagnoses)
          .values(r.diagnoses.map(([name, code]) => ({ reportId: report.id, name, icd10Code: code || null })));
        for (const name of r.tags) {
          const [tag] = await tx
            .insert(tags)
            .values({ userId, name })
            .onConflictDoUpdate({ target: [tags.userId, tags.name], set: { name } })
            .returning({ id: tags.id });
          await tx.insert(reportTags).values({ reportId: report.id, tagId: tag.id });
        }
      }
    });
  } catch (error) {
    console.error("Ukázková data se nepodařilo založit", error); // appka funguje i bez nich
  }
}
