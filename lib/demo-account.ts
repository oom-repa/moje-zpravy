/**
 * Demo účty pro zájemce: každá role má vlastní účet s osobním jménem a heslem `demo`.
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth/[...path])
 * přeloží jméno + `demo` na e-mail a skutečné heslo demo účtu. To je jen v env `DEMO_PASSWORD`, ne v kódu.
 * Účet, který ještě neexistuje, server při prvním přihlášení sám založí (lib/demo-auth.ts).
 */
export const DEMO_PASSWORD_INPUT = "demo";

export type DemoAccount = {
  /** Přihlašovací jméno (bez diakritiky, malými písmeny). */
  login: string;
  /** Další jména, která vedou na stejný účet (zpětná kompatibilita: `demo`). */
  aliases: string[];
  email: string;
  /** Jméno v Neon Auth (smyšlená osoba ze seed/zpravy.json). */
  name: string;
  role: string;
  /** Jedna věta na přihlašovací stránce: co role v demu uvidí. */
  description: string;
};

// Appka má jednu roli (pacient). Další role přidat sem; přihlášení, tlačítka i přegenerování dat je převezmou.
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    login: "jan",
    aliases: ["demo"],
    email: "demo@moje-zpravy-demo.cz",
    name: "Jan Ukázkový",
    role: "pacient",
    description:
      "Uvidíte knihovnu pana Ukázkového se dvěma vymyšlenými zprávami, přepnete vrstvy od fotky po laické vysvětlení a můžete nahrát vlastní fotku zprávy.",
  },
];

/** Původní jediný demo účet (dál platí `demo` / `demo`). */
export const DEMO_EMAIL = DEMO_ACCOUNTS[0].email;

const normalize = (value: string) => value.trim().toLowerCase();

/** Demo účet podle přihlašovacího jména (nebo aliasu), jinak undefined. */
export function findDemoAccount(login: string): DemoAccount | undefined {
  const name = normalize(login);
  return DEMO_ACCOUNTS.find((a) => a.login === name || a.aliases.includes(name));
}

/** Je e-mail některého demo účtu? */
export function isDemoEmail(email: string): boolean {
  const address = normalize(email);
  return DEMO_ACCOUNTS.some((a) => a.email === address);
}

/** Jméno demo účtu + heslo `demo` → e-mail a heslo demo účtu (když je heslo k dispozici), jinak beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string; account?: DemoAccount } {
  const account = findDemoAccount(email);
  if (demoPassword && account && password === DEMO_PASSWORD_INPUT) {
    return { email: account.email, password: demoPassword, account };
  }
  return { email, password };
}
