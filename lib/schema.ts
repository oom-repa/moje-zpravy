import { date, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Zrcadlí migrations/*.sql – tabulky se zakládají migracemi, ne Drizzlem.

export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  reportDate: date("report_date"),
  doctorName: text("doctor_name"),
  facility: text("facility"),
  specialty: text("specialty"),
  status: text("status").notNull(),
  error: text("error"),
  summary: text("summary"),
  explanation: text("explanation"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reportPages = pgTable("report_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  reportId: uuid("report_id").notNull(),
  pageNo: integer("page_no").notNull(),
  storagePath: text("storage_path").notNull(),
  contentType: text("content_type").notNull(),
  transcript: text("transcript"),
});

export const reportTerms = pgTable("report_terms", {
  id: uuid("id").primaryKey().defaultRandom(),
  reportId: uuid("report_id").notNull(),
  term: text("term").notNull(),
  translation: text("translation").notNull(),
  explanation: text("explanation").notNull(),
});

export const reportDiagnoses = pgTable("report_diagnoses", {
  id: uuid("id").primaryKey().defaultRandom(),
  reportId: uuid("report_id").notNull(),
  name: text("name").notNull(),
  icd10Code: text("icd10_code"),
});

export const tags = pgTable("tags", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
});

export const reportTags = pgTable(
  "report_tags",
  {
    reportId: uuid("report_id").notNull(),
    tagId: uuid("tag_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.reportId, t.tagId] })],
);

export const aiUsage = pgTable(
  "ai_usage",
  {
    userId: text("user_id").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Uživatel už dostal ukázkové zprávy (lib/demo-data.ts). */
export const demoSeeded = pgTable("demo_seeded", {
  userId: text("user_id").primaryKey(),
  seededAt: timestamp("seeded_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Zpětná vazba (migrations/004_feedback.sql); nikdy neobsahuje obsah zprávy. */
export const feedback = pgTable("feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(),
  rating: smallint("rating"),
  message: text("message"),
  who: text("who"),
  ref: text("ref"),
  userId: text("user_id"),
  userEmail: text("user_email"),
  context: jsonb("context").$type<Record<string, string>>().notNull().default({}),
  githubIssueUrl: text("github_issue_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
