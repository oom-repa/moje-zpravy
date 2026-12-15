import { eq, sql } from "drizzle-orm";
import { db } from "./db";
import { DEMO_ACCOUNTS } from "./demo-account";
import { createDemoAccount } from "./demo-auth";
import { demoReports, renderDemoPage } from "./demo-seed";
import { demoSeeded, reportDiagnoses, reportPages, reports, reportTags, reportTerms, tags } from "./schema";
import { deletePrefix, pageKey, putObject } from "./storage";

// Ukázkové FIKTIVNÍ zprávy (seed/zpravy.json, data vůči dnešku – lib/demo-seed.ts) pro nového uživatele,
// ať po přihlášení nevidí prázdnou časovou osu. Soubory se nahrají pod jeho id jako jeho vlastní.

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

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
      await insertDemoReports(tx, userId);
    });
  } catch (error) {
    console.error("Ukázková data se nepodařilo založit", error); // appka funguje i bez nich
  }
}

/**
 * „Přegenerovat demo data“: všem demo účtům (lib/demo-account.ts) smaže zprávy, štítky a soubory
 * a nahraje výchozí ukázkové zprávy s daty vůči dnešku. Chybějící demo účet založí.
 * Účty ostatních uživatelů, zpětnou vazbu ani denní počítadlo AI (jinak by šel obejít limit) nemění. `origin` = adresa appky (pro Neon Auth).
 */
export async function resetDemoData(origin: string) {
  for (const account of DEMO_ACCOUNTS) {
    let userId = await userIdByEmail(account.email);
    if (!userId) {
      await createDemoAccount(account, origin);
      userId = await userIdByEmail(account.email);
    }
    if (!userId) throw new Error(`Demo účet ${account.login} neexistuje a nepodařilo se ho založit`);

    await deletePrefix(`${userId}/`);
    await db().transaction(async (tx) => {
      await tx.delete(reports).where(eq(reports.userId, userId)); // stránky, termíny, diagnózy, štítky zpráv kaskádou
      await tx.delete(tags).where(eq(tags.userId, userId));
      await tx.delete(demoSeeded).where(eq(demoSeeded.userId, userId));
      await tx.insert(demoSeeded).values({ userId });
      await insertDemoReports(tx, userId);
    });
  }
}

async function userIdByEmail(email: string): Promise<string | undefined> {
  const result = await db().execute<{ id: string }>(sql`select id::text as id from neon_auth."user" where lower(email) = ${email}`);
  return result.rows[0]?.id;
}

async function insertDemoReports(tx: Tx, userId: string) {
  const today = new Date();
  for (const r of demoReports(today)) {
    const [report] = await tx
      .insert(reports)
      .values({
        userId,
        title: r.title,
        reportDate: r.reportDate,
        doctorName: r.doctor_name,
        facility: r.facility,
        specialty: r.specialty,
        status: "done",
        summary: r.summary,
        explanation: r.explanation,
      })
      .returning({ id: reports.id });
    const key = pageKey(userId, report.id, 1, "image/png");
    await putObject(key, renderDemoPage(r.file, today), "image/png");
    await tx.insert(reportPages).values({ reportId: report.id, pageNo: 1, storagePath: key, contentType: "image/png", transcript: r.transcript });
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
}
