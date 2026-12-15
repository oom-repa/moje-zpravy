import { auth } from "@/lib/auth";
import { isEmailAllowed } from "@/lib/allowed-emails";
import { resolveDemoLogin } from "@/lib/demo-account";
import { createDemoAccount, requestOrigin } from "@/lib/demo-auth";

type Context = { params: Promise<{ path: string[] }> };

export function GET(request: Request, context: Context) {
  return auth().handler().GET(request, context);
}

export async function POST(request: Request, context: Context) {
  const pathname = new URL(request.url).pathname;
  // Registrace jen pro povolené e-maily (env ALLOWED_EMAILS); přihlášení beze změny.
  if (pathname.endsWith("/sign-up/email")) {
    const body = (await request.clone().json().catch(() => null)) as { email?: unknown } | null;
    if (!isEmailAllowed(String(body?.email ?? ""), process.env.ALLOWED_EMAILS)) {
      return Response.json({ message: "Registrace je jen pro pozvané" }, { status: 403 });
    }
  }
  if (pathname.endsWith("/sign-in/email")) return signIn(request, context);
  return auth().handler().POST(request, context);
}

// Přihlášení jménem demo účtu a heslem `demo` přeloží na demo účet; jeho heslo je jen v env DEMO_PASSWORD.
// Když demo účet ještě neexistuje, založí ho a přihlásí znovu (demo funguje bez ruční registrace).
async function signIn(request: Request, context: Context) {
  const body = (await request.clone().json().catch(() => null)) as Record<string, unknown> | null;
  const login = body && resolveDemoLogin(String(body.email ?? ""), String(body.password ?? ""), process.env.DEMO_PASSWORD);
  if (!body || !login?.account) return auth().handler().POST(request, context);

  const demoRequest = () =>
    new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify({ ...body, email: login.email, password: login.password }),
    });
  const response = await auth().handler().POST(demoRequest(), context);
  if (response.status !== 401) return response;
  if (!(await createDemoAccount(login.account, requestOrigin(request)))) return response;
  return auth().handler().POST(demoRequest(), context);
}
