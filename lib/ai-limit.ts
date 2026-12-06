import { sql } from "drizzle-orm";
import { db } from "./db";

// Denní strop volání AI (kvůli nákladům): na uživatele a celkem za všechny. Den podle Europe/Prague.

export const AI_LIMIT_MESSAGE = "Dnešní limit AI je vyčerpaný, zkus to zítra";

export class AiLimitError extends Error {
  constructor() {
    super(AI_LIMIT_MESSAGE);
  }
}

const perUserLimit = () => Number(process.env.AI_DAILY_LIMIT_PER_USER) || 30;
const totalLimit = () => Number(process.env.AI_DAILY_LIMIT_TOTAL) || 300;
const today = sql`(now() AT TIME ZONE 'Europe/Prague')::date`;

/** Atomicky ověří oba limity a započte jedno volání; při překročení vyhodí AiLimitError. */
export async function reserveAiCall(userId: string) {
  await db().transaction(async (tx) => {
    // Zámek na celý den, ať dvě souběžná volání nepřetáhnou celkový limit.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('ai_usage'), hashtext(${today}::text))`);
    const { rows } = await tx.execute<{ mine: number; total: number }>(sql`
      SELECT coalesce(sum(count) FILTER (WHERE user_id = ${userId}), 0)::int AS mine,
             coalesce(sum(count), 0)::int AS total
      FROM ai_usage WHERE day = ${today}`);
    if (rows[0].mine >= perUserLimit() || rows[0].total >= totalLimit()) throw new AiLimitError();
    await tx.execute(sql`
      INSERT INTO ai_usage (user_id, day, count) VALUES (${userId}, ${today}, 1)
      ON CONFLICT (user_id, day) DO UPDATE SET count = ai_usage.count + 1`);
  });
}

/** Neúspěšné volání AI se do limitu nepočítá. */
export async function releaseAiCall(userId: string) {
  await db().execute(sql`
    UPDATE ai_usage SET count = greatest(count - 1, 0) WHERE user_id = ${userId} AND day = ${today}`);
}
