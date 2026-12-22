import { GITHUB_TIMEOUT_MS } from "./feedback-limit.ts";

/**
 * Zpětná vazba z appky: tlačítko „Zpětná vazba“, jedna otázka ve správnou chvíli
 * a hodnocení vrstev zprávy. Ukládá se do tabulky `feedback` a s tokenem
 * `FEEDBACK_GITHUB_TOKEN` zároveň jako issue do soukromého repa (`FEEDBACK_GITHUB_REPO`).
 *
 * Obsah zprávy ani fotka se nepřikládají nikdy: kontext má pevný seznam polí
 * (stránka bez query, prohlížeč, okno, poslední chyba, číslo vrstvy, termín, který uživatel sám označil).
 */

export const APP_NAME = "moje-zpravy";
export const DEFAULT_FEEDBACK_REPO = "oom-repa/zpetna-vazba";
/** Cookie s `?od=jmeno` z odkazu pro konkrétního člověka. */
export const REF_COOKIE = "fb_od";

export const KIND_LABELS = {
  chyba: "Chyba",
  napad: "Nápad",
  dojem: "Dojem",
  hodnoceni: "Hodnocení",
} as const;
export type FeedbackKind = keyof typeof KIND_LABELS;

/** Vrstvy zprávy, které jde ohodnotit; číslo = pořadí v přepínači (1 = fotka). */
export const LAYER_LABELS = {
  prepis: "2 – Přepis",
  preklad: "3 – Přeložené termíny",
  vysvetleni: "4 – Vysvětlení",
} as const;
export type RatedLayer = keyof typeof LAYER_LABELS;

const CONTEXT_KEYS = ["page", "userAgent", "viewport", "lastError", "layer", "term", "question"] as const;
type ContextKey = (typeof CONTEXT_KEYS)[number];
export type FeedbackContext = Partial<Record<ContextKey, string>>;

export type FeedbackInput = {
  kind: FeedbackKind;
  rating: 1 | -1 | null;
  message: string | null;
  who: string | null;
  context: FeedbackContext;
};

function clip(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  return v ? v.slice(0, max) : null;
}

/** Ověří tělo požadavku z prohlížeče a ponechá jen povolená pole. */
export function parseFeedback(body: unknown): FeedbackInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (typeof b.kind !== "string" || !(b.kind in KIND_LABELS)) return null;
  const kind = b.kind as FeedbackKind;
  const rating = b.rating === 1 || b.rating === -1 ? b.rating : null;
  const message = clip(b.message, 4000);
  if (kind === "hodnoceni" ? rating === null : !message) return null;

  const raw = (b.context && typeof b.context === "object" ? b.context : {}) as Record<string, unknown>;
  const context: FeedbackContext = {};
  for (const key of CONTEXT_KEYS) {
    const v = clip(raw[key], key === "lastError" || key === "userAgent" ? 500 : 200);
    if (v) context[key] = v;
  }
  if (context.page) context.page = context.page.split(/[?#]/)[0]; // query může obsahovat hledaný text
  if (context.layer && !(context.layer in LAYER_LABELS)) delete context.layer;

  return { kind, rating, message, who: clip(b.who, 200), context };
}

export type FeedbackMeta = {
  version: string | null;
  ref: string | null;
  user: { email: string; role: string } | null;
};

/** Titulek a tělo issue v repu se zpětnou vazbou. */
export function issueFor(fb: FeedbackInput, meta: FeedbackMeta) {
  const c = fb.context;
  const what =
    fb.kind === "hodnoceni"
      ? `${fb.rating === 1 ? "👍" : "👎"} ${c.layer ? LAYER_LABELS[c.layer as RatedLayer] : (c.question ?? "otázka")}${c.term ? ` – „${c.term}“` : ""}`
      : (fb.message ?? "").split("\n")[0].slice(0, 70);
  const title = `[${APP_NAME}] ${KIND_LABELS[fb.kind]}: ${what}`;

  const rows: [string, string | null | undefined][] = [
    ["Typ", KIND_LABELS[fb.kind]],
    ["Hodnocení", fb.rating === null ? null : fb.rating === 1 ? "👍 ano" : "👎 ne"],
    ["Vrstva", c.layer ? LAYER_LABELS[c.layer as RatedLayer] : null],
    ["Označený termín", c.term],
    ["Otázka", c.question],
    ["Kdo", fb.who],
    ["Odkaz od", meta.ref],
    ["Účet", meta.user ? `${meta.user.email} (${meta.user.role})` : "nepřihlášený"],
    ["Stránka", c.page],
    ["Verze", meta.version],
    ["Prohlížeč", c.userAgent],
    ["Okno", c.viewport],
    ["Poslední chyba", c.lastError],
  ];
  const table = rows
    .filter(([, v]) => v)
    .map(([k, v]) => `| ${k} | ${String(v).replace(/\|/g, "\\|").replace(/\n/g, " ")} |`)
    .join("\n");
  const body = `${fb.message ? `${fb.message}\n\n` : ""}| | |\n|---|---|\n${table}\n`;
  return { title, body, labels: [APP_NAME] };
}

/** Založí issue přes GitHub REST API; vrací URL issue, nebo null. */
export async function createGithubIssue(issue: ReturnType<typeof issueFor>, token: string, repo: string) {
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": APP_NAME,
    },
    body: JSON.stringify(issue),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()) as { html_url?: string }).html_url ?? null;
}
