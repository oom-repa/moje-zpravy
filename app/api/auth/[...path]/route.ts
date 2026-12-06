import { auth } from "@/lib/auth";
import { isEmailAllowed } from "@/lib/allowed-emails";
import { resolveDemoLogin } from "@/lib/demo-account";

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
  return auth().handler().POST(await withDemoLogin(request), context);
}

// Přihlášení `demo` / `demo` přeloží na demo účet; jeho heslo je jen v env DEMO_PASSWORD.
async function withDemoLogin(request: Request): Promise<Request> {
  if (!new URL(request.url).pathname.endsWith("/sign-in/email")) return request;
  const body = (await request.clone().json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return request;
  const login = resolveDemoLogin(String(body.email ?? ""), String(body.password ?? ""), process.env.DEMO_PASSWORD);
  if (login.email === body.email) return request;
  return new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: JSON.stringify({ ...body, ...login }),
  });
}
