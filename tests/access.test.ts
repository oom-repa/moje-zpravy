import assert from "node:assert/strict";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";

// Integrační test oprávnění: běží jen s DATABASE_URL (např. ve Vercel Sandboxu), jinak se přeskočí.
const skip = !process.env.DATABASE_URL && "bez DATABASE_URL";

test("cizí uživatel zprávu nedostane (stránka pak vrátí 404)", { skip }, async () => {
  const { db } = await import("../lib/db.ts");
  const { reports } = await import("../lib/schema.ts");
  const { getOwnedReport, getReportDetail, listReports } = await import("../lib/reports.ts");

  const [report] = await db().insert(reports).values({ userId: "test-owner", title: "Test oprávnění", status: "done" }).returning();
  try {
    assert.ok(await getOwnedReport("test-owner", report.id));
    assert.equal(await getOwnedReport("test-stranger", report.id), null);
    assert.equal(await getReportDetail("test-stranger", report.id), null);
    assert.equal((await listReports("test-stranger", {})).length, 0);
  } finally {
    await db().delete(reports).where(eq(reports.id, report.id));
  }
});

after(async () => {
  if (!skip) process.exit(0); // ukončí pool spojení
});
