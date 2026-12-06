import { auth } from "@/lib/auth";
import { isEmailAllowed } from "@/lib/allowed-emails";

export function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  return auth().handler().GET(request, context);
}

export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  // Registrace jen pro povolené e-maily (env ALLOWED_EMAILS); přihlášení beze změny.
  if (new URL(request.url).pathname.endsWith("/sign-up/email")) {
    const body = (await request.clone().json().catch(() => null)) as { email?: unknown } | null;
    if (!isEmailAllowed(String(body?.email ?? ""), process.env.ALLOWED_EMAILS)) {
      return Response.json({ message: "Registrace je jen pro pozvané" }, { status: 403 });
    }
  }
  return auth().handler().POST(request, context);
}
