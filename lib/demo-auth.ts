import type { DemoAccount } from "./demo-account.ts";

/**
 * Založí demo účet přímo v Neon Auth (registrace e-mailem a heslem z env DEMO_PASSWORD).
 * Webhook `user.before_create` demo e-maily vždy pustí (lib/allowed-emails.ts).
 * `origin` = adresa appky; Neon Auth ji kontroluje proti trusted domains.
 * Vrací true, když účet vznikl; false, když už existuje nebo registrace selhala.
 */
export async function createDemoAccount(account: DemoAccount, origin: string): Promise<boolean> {
  const password = process.env.DEMO_PASSWORD;
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  if (!password || !baseUrl) return false;
  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ email: account.email, password, name: account.name }),
  });
  if (!response.ok && response.status !== 422) {
    console.error(`Demo účet ${account.login} se nepodařilo založit: HTTP ${response.status}`, await response.text().catch(() => ""));
  }
  return response.ok;
}

/** Adresa appky, ze které požadavek přišel (stejně jako ji posílá proxy @neon/auth). */
export function requestOrigin(request: Request): string {
  return (
    request.headers.get("origin") ||
    request.headers.get("referer")?.split("/").slice(0, 3).join("/") ||
    new URL(request.url).origin
  );
}
