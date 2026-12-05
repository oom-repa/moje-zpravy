"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOwnedReport } from "@/lib/reports";
import { reportDiagnoses, reportPages, reports, reportTags, reportTerms, tags } from "@/lib/schema";
import { SPECIALTIES } from "@/lib/specialties";
import { deletePrefix, pageKey, uploadUrl } from "@/lib/storage";

// Server actions. Každá si ověří přihlášení a vlastnictví zprávy; cizí zpráva = „nenalezeno“.

async function ownedReport(reportId: string) {
  const user = await requireUser();
  const report = await getOwnedReport(user.id, reportId);
  if (!report) throw new Error("Zpráva nenalezena");
  return { user, report };
}

/** Založí zprávu ve stavu „zpracovává se“ a vrátí presigned URL pro nahrání stránek. */
export async function createReport(contentTypes: string[]) {
  const user = await requireUser();
  const [report] = await db().insert(reports).values({ userId: user.id, title: "Nová zpráva", status: "processing" }).returning();
  const uploads = await Promise.all(
    contentTypes.map(async (contentType, i) => {
      const key = pageKey(user.id, report.id, i + 1, contentType);
      await db().insert(reportPages).values({ reportId: report.id, pageNo: i + 1, storagePath: key, contentType });
      return { url: await uploadUrl(key, contentType), contentType };
    }),
  );
  return { id: report.id, uploads };
}

/** Před (opětovným) zpracováním smaže výsledky AI z minula. */
export async function startProcessing(reportId: string) {
  const { report } = await ownedReport(reportId);
  await db().delete(reportTerms).where(eq(reportTerms.reportId, report.id));
  await db().update(reports).set({ status: "processing", error: null }).where(eq(reports.id, report.id));
}

/** Uloží ručně upravená metadata, diagnózy a přepisy; tím uživatel údaje zároveň potvrdí. */
export async function saveReport(reportId: string, form: FormData) {
  const { report } = await ownedReport(reportId);
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const specialty = text("specialty");

  await db()
    .update(reports)
    .set({
      title: text("title") || "Lékařská zpráva",
      reportDate: text("report_date") || null,
      doctorName: text("doctor_name") || null,
      facility: text("facility") || null,
      specialty: specialty in SPECIALTIES ? specialty : null,
      status: "done",
    })
    .where(eq(reports.id, report.id));

  // Diagnózy: jeden řádek = „název | kód“ (kód nepovinný).
  const diagnoses = text("diagnoses")
    .split("\n")
    .map((line) => line.split("|").map((s) => s.trim()))
    .filter(([name]) => name);
  await db().delete(reportDiagnoses).where(eq(reportDiagnoses.reportId, report.id));
  if (diagnoses.length) {
    await db()
      .insert(reportDiagnoses)
      .values(diagnoses.map(([name, code]) => ({ reportId: report.id, name, icd10Code: code || null })));
  }

  for (const [key, value] of form.entries()) {
    const match = key.match(/^transcript_(\d+)$/);
    if (match) {
      await db()
        .update(reportPages)
        .set({ transcript: String(value) })
        .where(and(eq(reportPages.reportId, report.id), eq(reportPages.pageNo, Number(match[1]))));
    }
  }

  revalidatePath("/");
  redirect(`/zpravy/${report.id}`);
}

export async function addTag(reportId: string, form: FormData) {
  const { user, report } = await ownedReport(reportId);
  const name = String(form.get("name") ?? "").trim().toLocaleLowerCase("cs");
  if (!name) return;
  const [tag] = await db()
    .insert(tags)
    .values({ userId: user.id, name })
    .onConflictDoUpdate({ target: [tags.userId, tags.name], set: { name } })
    .returning();
  await db().insert(reportTags).values({ reportId: report.id, tagId: tag.id }).onConflictDoNothing();
  revalidatePath(`/zpravy/${report.id}`);
}

export async function removeTag(reportId: string, tagId: string) {
  const { report } = await ownedReport(reportId);
  await db().delete(reportTags).where(and(eq(reportTags.reportId, report.id), eq(reportTags.tagId, tagId)));
  revalidatePath(`/zpravy/${report.id}`);
}

export async function deleteReport(reportId: string) {
  const { user, report } = await ownedReport(reportId);
  await deletePrefix(`${user.id}/${report.id}/`);
  await db().delete(reports).where(eq(reports.id, report.id));
  revalidatePath("/");
  redirect("/");
}

/** GDPR: smaže soubory, všechna data a nakonec samotný účet v Neon Auth. */
export async function deleteAccount() {
  const user = await requireUser();
  await deletePrefix(`${user.id}/`);
  const ids = (await db().select({ id: reports.id }).from(reports).where(eq(reports.userId, user.id))).map((r) => r.id);
  if (ids.length) await db().delete(reports).where(inArray(reports.id, ids)); // stránky, termíny… kaskádou
  await db().delete(tags).where(eq(tags.userId, user.id));
  await db().transaction(async (tx) => {
    for (const table of ["session", "account", "member"]) {
      await tx.execute(sql`delete from ${sql.identifier("neon_auth")}.${sql.identifier(table)} where "userId"::text = ${user.id}`);
    }
    await tx.execute(sql`delete from neon_auth."user" where id::text = ${user.id}`);
  });
}
