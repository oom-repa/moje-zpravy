import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEMO_ACCOUNTS } from "@/lib/demo-account";
import { createGithubIssue, DEFAULT_FEEDBACK_REPO, issueFor, parseFeedback, REF_COOKIE } from "@/lib/feedback";
import { feedback } from "@/lib/schema";
import { takeFeedbackSlot } from "@/lib/feedback-limit";

/** Zpětná vazba z appky (i od nepřihlášených): uloží do DB a s tokenem založí issue v soukromém repu. */
export async function POST(request: NextRequest) {
  const fb = parseFeedback(await request.json().catch(() => null));
  if (!fb) return Response.json({ error: "Neplatná zpětná vazba" }, { status: 400 });

  const user = await currentUser().catch(() => null);
  const limited = await takeFeedbackSlot(db(), request.headers, user?.id);
  if (limited) return Response.json({ ok: false, error: limited }, { status: 429 });
  const ref = request.cookies.get(REF_COOKIE)?.value?.slice(0, 100) || null;
  const meta = {
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? process.env.APP_VERSION ?? null,
    ref,
    user: user ? { email: user.email, role: demoRole(user.email) } : null,
  };

  const [row] = await db()
    .insert(feedback)
    .values({
      kind: fb.kind,
      rating: fb.rating,
      message: fb.message,
      who: fb.who,
      ref,
      userId: user?.id ?? null,
      userEmail: user?.email ?? null,
      context: { ...fb.context, ...(meta.version ? { version: meta.version } : {}) },
    })
    .returning({ id: feedback.id });

  const token = process.env.FEEDBACK_GITHUB_TOKEN;
  if (token) {
    try {
      const url = await createGithubIssue(issueFor(fb, meta), token, process.env.FEEDBACK_GITHUB_REPO || DEFAULT_FEEDBACK_REPO);
      if (url) await db().update(feedback).set({ githubIssueUrl: url }).where(eq(feedback.id, row.id));
    } catch (error) {
      console.error("feedback github", error); // v DB je uloženo, issue jen chybí
    }
  }
  return Response.json({ ok: true });
}

function demoRole(email: string) {
  const account = DEMO_ACCOUNTS.find((a) => a.email === email.toLowerCase());
  return account ? `demo účet (${account.role})` : "uživatel";
}
