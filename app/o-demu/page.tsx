import type { Metadata } from "next";
import Link from "next/link";
import { RegenerateDemoButton } from "@/components/regenerate-demo-button";
import { currentUser } from "@/lib/auth";
import { DEMO_ACCOUNTS } from "@/lib/demo-account";

export const metadata: Metadata = { title: "O tomto demu – Moje zprávy" };

// Stejný obsah je v README v sekci „Demo“; při změně upravit obojí.

const WORKS = [
  "Přihlášení do dema jedním klikem, vlastní účet pro každou roli.",
  "Nahrání zprávy: fotka z mobilu nebo obrázek či PDF, i víc stránek.",
  "Skutečné zpracování umělou inteligencí (Claude): přepis, překlad zkratek a latiny, laické vysvětlení a návrh údajů o zprávě (datum, lékař, obor, diagnózy).",
  "Přepínání vrstev fotka → přepis → přeloženo → vysvětlení; klepnutí na zvýrazněný termín ukáže vysvětlení.",
  "Knihovna: časová osa, filtry podle roku, lékaře, oboru, diagnózy a štítku, hledání v textu zpráv (i bez diakritiky).",
  "Ruční oprava přepisu i údajů, nové spuštění zpracování, vlastní štítky.",
  "Export všech dat (ZIP s fotkami a daty) a smazání účtu se vším.",
  "Každý vidí jen svá data; cizí zpráva se nezobrazí.",
  "Zpětná vazba přímo z appky (tlačítko vpravo dole, palce u každé vrstvy).",
];

const SIMULATED = [
  "Dvě ukázkové zprávy pana Ukázkového jsou vymyšlené a předem zpracované; AI se u nich nevolá, dokud nezmáčknete „Znovu zpracovat AI“. Jejich data se počítají vůči dnešku, aby ukázka nezastarala.",
  "Všechny osoby, lékaři i zařízení ve zprávách jsou vymyšlené.",
  "Demo účet je společný pro všechny návštěvníky; co v něm změníte, uvidí i další. Tlačítko „Přegenerovat demo data“ níže ho vrátí do výchozího stavu.",
  "Registrace vlastního účtu je jen pro pozvané e-maily.",
  "Volání AI má denní strop na uživatele i celkem; po vyčerpání zpracování počká do dalšího dne.",
];

const MISSING = [
  "Role lékaře a sdílení zpráv s lékařem nebo rodinou.",
  "Připomínky léků a termínů, interakce léčiv, souhrnná zpráva pro lékaře.",
  "Napojení na státní zdravotní systémy, nativní mobilní appka.",
];

const STEPS = [
  "Klikněte na „Vyzkoušet jako pacient“ na přihlašovací stránce.",
  "Otevřete zprávu „Ortopedie – bolest v kříži“ a přepínejte vrstvy od fotky po vysvětlení. Ve vrstvě „Přeloženo“ klepněte na zvýrazněný termín, třeba „LBP“.",
  "Na hlavní stránce klepněte na štítek „záda“: ukáže obě zprávy z různých oborů a let. Zkuste i hledání, např. „lasegue“.",
  "Přes „+ Přidat zprávu“ vyfoťte mobilem libovolnou vymyšlenou zprávu, počkejte na zpracování a potvrďte údaje navržené AI.",
  "V „Můj účet“ stáhněte všechna data jako ZIP.",
];

export default async function AboutDemoPage() {
  const user = await currentUser().catch(() => null);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">O tomto demu</h1>
      <p className="text-lg">
        Moje zprávy pomáhají pacientům rozumět lékařským zprávám. Vyfotíte zprávu mobilem, appka ji přepíše, přeloží
        zkratky a latinu do běžné češtiny a laicky vysvětlí, co znamená. Všechny zprávy pak máte na jednom místě, seřazené
        podle času a s vlastními štítky.
      </p>

      <Section title="Role">
        <ul className="list-disc space-y-1 pl-6">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.login}>
              <strong>
                {a.role} – {a.name}
              </strong>{" "}
              (jméno <code>{a.login}</code>, heslo <code>demo</code>): {a.description}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Co je plně funkční">
        <List items={WORKS} />
      </Section>
      <Section title="Co je simulované">
        <List items={SIMULATED} />
      </Section>
      <Section title="Co zatím chybí">
        <List items={MISSING} />
      </Section>

      <Section title="Doporučený postup ukázky (5 minut)">
        <ol className="list-decimal space-y-1 pl-6">
          {STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </Section>

      <p>
        <Link href="/auth/sign-in" className="btn-primary">
          Vyzkoušet demo
        </Link>
      </p>

      {process.env.DEMO_PASSWORD && (
        <Section title="Přegenerovat demo data">
          <p>
            Smaže všechno, co se v demo účtech změnilo (nahrané zprávy, štítky, úpravy), a nahraje znovu výchozí ukázkové
            zprávy s daty vůči dnešku. Chybějící demo účty založí. Účty pozvaných uživatelů nemění.
          </p>
          {user ? (
            <RegenerateDemoButton />
          ) : (
            <p>
              <Link href="/auth/sign-in" className="underline">
                Přihlaste se
              </Link>{" "}
              (stačí demo účet) a tlačítko se tu objeví.
            </p>
          )}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-6">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}
