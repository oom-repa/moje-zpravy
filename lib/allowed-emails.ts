import { isDemoEmail } from "./demo-account.ts";

/**
 * Smí se e-mail zaregistrovat? `list` = obsah env ALLOWED_EMAILS: čárkami oddělené
 * celé e-maily (`jan@firma.cz`) nebo domény se zavináčem (`@firma.cz`).
 * Prázdný nebo chybějící seznam = registrace pro nikoho. Demo účty (`DEMO_ACCOUNTS`) smí vždy.
 */
export function isEmailAllowed(email: string, list: string | undefined): boolean {
  const address = email.trim().toLowerCase();
  if (isDemoEmail(address)) return true;
  const at = address.lastIndexOf("@");
  if (at <= 0) return false;
  const domain = address.slice(at);
  return (list ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .some((item) => item !== "" && (item.startsWith("@") ? item === domain : item === address));
}
