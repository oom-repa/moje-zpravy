import { DeleteAccountButton } from "@/components/delete-account-button";
import { requireUser } from "@/lib/auth";

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Můj účet</h1>
      <p className="text-lg">Přihlášen(a) jako {user.email}</p>

      <section className="card space-y-3">
        <h2 className="text-xl font-semibold">Export dat</h2>
        <p>Stáhněte si všechny své zprávy: fotky a všechna data (přepisy, překlady, štítky) v souboru JSON, zabalené v ZIP.</p>
        <a href="/api/export" className="btn-primary" download>
          Stáhnout všechna data (ZIP)
        </a>
      </section>

      <section className="card space-y-3 border-red-200">
        <h2 className="text-xl font-semibold">Smazání účtu</h2>
        <p>Nevratně smaže účet, všechny zprávy, fotky i štítky.</p>
        <DeleteAccountButton />
      </section>
    </div>
  );
}
