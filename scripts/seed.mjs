// Nahraje 2 FIKTIVNÍ ukázkové zprávy (seed/, data vůči dnešku – lib/demo-seed.ts) s hotovými vrstvami k účtu SEED_EMAIL.
// Účet musí existovat (zaregistrujte ho v appce). Spouštět ručně z kořene repa: npm run db:seed
// Demo účty to nepotřebují: založí se samy a „Přegenerovat demo data“ na /o-demu je vrátí do výchozího stavu.
// Potřebuje DATABASE_URL a STORAGE_* z .env.example.
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";
import { demoReports, renderDemoPage } from "../lib/demo-seed.ts";

const email = process.env.SEED_EMAIL || "demo@moje-zpravy-demo.cz";
const today = new Date();
const reports = demoReports(today);

const s3 = new S3Client({
  endpoint: process.env.STORAGE_ENDPOINT,
  region: process.env.STORAGE_REGION || "eu-central-1",
  credentials: { accessKeyId: process.env.STORAGE_ACCESS_KEY_ID, secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY },
  forcePathStyle: true,
});
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const { rows: users } = await client.query(`SELECT id::text FROM neon_auth."user" WHERE email = $1`, [email]);
if (!users.length) throw new Error(`Účet ${email} neexistuje – nejdřív se zaregistrujte.`);
const userId = users[0].id;

for (const r of reports) {
  const exists = await client.query("SELECT 1 FROM reports WHERE user_id = $1 AND title = $2", [userId, r.title]);
  if (exists.rowCount) {
    console.log(`seed: „${r.title}“ už existuje`);
    continue;
  }
  await client.query("BEGIN");
  const { rows } = await client.query(
    `INSERT INTO reports (user_id, title, report_date, doctor_name, facility, specialty, status, summary, explanation)
     VALUES ($1, $2, $3, $4, $5, $6, 'done', $7, $8) RETURNING id`,
    [userId, r.title, r.reportDate, r.doctor_name, r.facility, r.specialty, r.summary, r.explanation],
  );
  const reportId = rows[0].id;
  const key = `${userId}/${reportId}/1.png`;
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.STORAGE_BUCKET || "zpravy",
      Key: key,
      Body: renderDemoPage(r.file, today),
      ContentType: "image/png",
    }),
  );
  await client.query(
    "INSERT INTO report_pages (report_id, page_no, storage_path, content_type, transcript) VALUES ($1, 1, $2, 'image/png', $3)",
    [reportId, key, r.transcript],
  );
  for (const [term, translation, explanation] of r.terms) {
    await client.query("INSERT INTO report_terms (report_id, term, translation, explanation) VALUES ($1, $2, $3, $4)", [
      reportId, term, translation, explanation,
    ]);
  }
  for (const [name, code] of r.diagnoses) {
    await client.query("INSERT INTO report_diagnoses (report_id, name, icd10_code) VALUES ($1, $2, $3)", [reportId, name, code || null]);
  }
  for (const name of r.tags) {
    const { rows: t } = await client.query(
      `INSERT INTO tags (user_id, name) VALUES ($1, $2) ON CONFLICT (user_id, name) DO UPDATE SET name = excluded.name RETURNING id`,
      [userId, name],
    );
    await client.query("INSERT INTO report_tags (report_id, tag_id) VALUES ($1, $2)", [reportId, t[0].id]);
  }
  await client.query("COMMIT");
  console.log(`seed: „${r.title}“`);
}

await client.end();
console.log("seed: hotovo");
