import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { DemoLogin } from "@/components/demo-login";
import { DEMO_ACCOUNTS } from "@/lib/demo-account";

export default function SignInPage() {
  // Demo je zapnuté, jen když má server heslo demo účtů (env DEMO_PASSWORD).
  const demo = !!process.env.DEMO_PASSWORD;
  const demoHint = demo
    ? `Demo ručně: jméno ${DEMO_ACCOUNTS.map((a) => `„${a.login}“`).join(", ")}, heslo „demo“.`
    : undefined;
  return (
    <div className="mx-auto max-w-sm space-y-8">
      {demo && (
        <div className="mt-6 space-y-2">
          <DemoLogin />
          <Link href="/o-demu" className="block text-center text-teal-800 underline">
            O tomto demu: co funguje a co je simulované
          </Link>
        </div>
      )}
      <AuthForm mode="sign-in" demoHint={demoHint} />
    </div>
  );
}
