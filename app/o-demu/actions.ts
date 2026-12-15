"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { resetDemoData } from "@/lib/demo-data";

/** „Přegenerovat demo data“: demo účty do výchozího stavu (lib/demo-data.ts). Demo účty jsou veřejné, proto bez přihlášení. */
export async function regenerateDemoData(): Promise<{ ok: boolean; message: string }> {
  if (!process.env.DEMO_PASSWORD) return { ok: false, message: "Demo není zapnuté (chybí DEMO_PASSWORD)." };
  const h = await headers();
  const origin = h.get("origin") || `https://${h.get("x-forwarded-host") || h.get("host")}`;
  try {
    await resetDemoData(origin);
  } catch (error) {
    console.error("Přegenerování demo dat selhalo", error);
    return { ok: false, message: "Přegenerování se nepovedlo. Zkuste to prosím znovu." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Hotovo. Demo je ve výchozím stavu." };
}
