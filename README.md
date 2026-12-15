# Moje zprávy

Pacientská appka na lékařské zprávy: vyfotíte zprávu mobilem, appka ji uloží a zdigitalizuje ve čtyřech vrstvách – **fotka → přepis → přeložené zkratky a termíny → laické vysvětlení** – a zprávy třídí podle roku, lékaře, oboru, diagnóz a vlastních štítků.

> **Prototyp.** Na demu jen vymyšlené zprávy. Vercel Hobby a Neon Free nejsou prostředí pro skutečná zdravotní data. Nejde o lékařskou radu.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres (Frankfurt) + Drizzle, Neon Auth (e-mail + heslo), Neon Object Storage (privátní bucket, jen krátkodobé presigned URL), Anthropic API (Claude s vision). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

Vyzkoušení: na úvodní i přihlašovací stránce tlačítko „Vyzkoušet jako pacient (Jan Ukázkový)“ přihlásí jedním kliknutím. Ručně jde jméno `jan` (nebo dřívější `demo`) a heslo `demo`; server je přeloží na demo účet `demo@moje-zpravy-demo.cz` a jeho skutečné heslo bere z env `DEMO_PASSWORD` (`lib/demo-account.ts`). Demo účet, který ještě neexistuje, server při prvním přihlášení sám založí v Neon Auth (`lib/demo-auth.ts`), registrace ani seed nejsou potřeba. Bez `DEMO_PASSWORD` jsou demo tlačítka skrytá.

Každý uživatel, který ještě nemá vlastní zprávy, dostane po přihlášení jednou 2 fiktivní ukázkové zprávy ze `seed/` (`lib/demo-data.ts`, značka v tabulce `demo_seeded`).

## Kontext

Co appka řeší a proč. Tahle sekce je zadání pro vývojáře a coding agenty; zbytek README popisuje, co je hotové a jak to spustit.

### Problém
Pacient dostane od lékaře zprávu plnou zkratek, překlepů a latinských termínů, kterým nerozumí, a význam si dohledává sám. Zprávy má roztroušené po papírech. Lidé dnes zprávy fotí a vkládají do obecného chatbota, bez struktury, historie a důvěry.

### Pro koho
Pacienti, včetně seniorů a lidí s více obtížemi a lékaři.

### Co má appka dělat
- Nahrání zprávy: vyfotit nebo nahrát jednu či více stránek.
- Zpracování ve čtyřech vrstvách: fotka, přepis, přepis s přeloženými zkratkami a termíny do srozumitelné češtiny (fraktura → zlomenina), laické vysvětlení a shrnutí v několika větách.
- AI navrhne údaje o zprávě (datum, lékař nebo zařízení, odbornost, diagnózy); uživatel je potvrdí nebo opraví.
- Zobrazení s přepínačem vrstev; ve vrstvě s překladem jsou termíny zvýrazněné a klepnutí ukáže vysvětlení.
- Knihovna: časová osa, filtry rok, lékař, obor, diagnóza, hledání v přepisech, vlastní štítky napříč obory („záda“, „koleno“).
- Ruční oprava přepisu i údajů, možnost spustit zpracování znovu.
- Každý vidí výhradně svá data; export všech dat a smazání účtu se vším.
- Viditelné upozornění, že nejde o lékařskou radu.

### Co záměrně není v rozsahu
- Připomínky léků a termínů, interakce léčiv, souhrnná zpráva pro lékaře, sdílení s rodinou nebo lékařem, napojení na státní zdravotní systémy, platby, nativní appka.

### Hotovo, když
1. Vyfotím zprávu mobilem, po zpracování vidím všechny čtyři vrstvy a potvrdím údaje.
2. Klepnutí na zvýrazněný termín ukáže laické vysvětlení.
3. Najdu všechny zprávy se štítkem „záda“ napříč obory a roky.
4. Vyexportuju svá data a cizí uživatel se k nim nedostane.

### Kde je potenciál a co má prototyp ověřit
- Samostatně pro pacienty slabý byznys: potřeba je jednorázová a náhrada zdarma existuje. Silnější cesta je přes laboratoře, nemocnice a pojišťovny, které pacientům posílají výsledky s vysvětlením.
- Dává smysl jako součást jednoho základu s nástrojem na kódování diagnóz: stejné čtení české lékařské zprávy, dva produkty.
- Ověřit: je přepis a vysvětlení dost přesné, aby mu pacient věřil? Ukládají lidé zprávy opakovaně?
- Možné rozšíření: sledování vývoje laboratorních hodnot, složka pro celou rodinu.

### Rizika a hranice
- Držet se překladu a vysvětlení, ne interpretace a doporučení. Jinak jde o zdravotnický prostředek.
- Zvlášť citlivé údaje: přísné oddělení dat, úložiště v EU. Bezplatné tarify hostingu nejsou prostředí pro skutečná zdravotní data, na demu jen vymyšlené zprávy.
- Chybné vysvětlení od AI je reputační riziko.
- Prompty pro přepis a vysvětlení jsou jediné vlastní know-how a jsou ve veřejném repu.

### Zásady pro prototyp
- Řeší se hlavní průchod, ne okrajové stavy. Appka má vypadat jako hotový produkt, uvnitř zůstat jednoduchá.
- Nemusí být v produkční kvalitě, ale musí jít snadno hlásit a rychle opravovat chyby.
- Rozhoduje, jestli prototyp ukáže podnikatelský potenciál nápadu.
- Repo je veřejné: žádná tajemství, v seedu jen vymyšlená data.

## Jak to funguje

1. **Nahrání** (`/zpravy/nova`): prohlížeč zmenší fotky (JPEG, max. 2000 px), server action `createReport` založí zprávu a vrátí presigned PUT URL pro každou stránku.
2. **AI zpracování** (`lib/ai.ts`): každá stránka = jedno volání (`/api/zpravy/[id]/stranky/[n]`) → přepis + termíny; potom `/api/zpravy/[id]/shrnuti` → shrnutí, vysvětlení a návrh metadat. Stav `review` = čeká na potvrzení uživatelem (`/zpravy/[id]/upravit`).
3. **Zobrazení** (`components/report-layers.tsx`): přepínač vrstev; ve vrstvě „Přeloženo“ klepnutí na zvýrazněný termín ukáže bublinu s vysvětlením.
4. **Knihovna** (`/`): timeline podle data zprávy, filtry (rok, lékař, obor, diagnóza, štítek), fulltext v přepisech bez diakritiky (`unaccent`).
5. **Zpětná vazba** (`components/feedback.tsx`, `app/api/feedback`): tlačítko „Zpětná vazba“ na každé stránce i bez přihlášení (Chyba / Nápad / Dojem, diktování, nepovinné „Kdo jste“), pod každou vrstvou zprávy „Je to správně?“ 👍/👎, v bublině termínu „Špatně vysvětleno“ a na detailu zprávy jednou za návštěvu otázka „Věříte přepisu a vysvětlení?“. Samo se přiloží stránka (bez query), verze (commit), účet a role, prohlížeč, okno a poslední chyba z konzole; nikdy text zprávy ani fotka, jen číslo vrstvy a termín, který uživatel sám označil. `?od=jmeno` se uloží do cookie a přidá ke všemu, co člověk pošle. Ukládá se do tabulky `feedback` a s `FEEDBACK_GITHUB_TOKEN` i jako issue do `FEEDBACK_GITHUB_REPO` (výchozí `oom-repa/zpetna-vazba`) se štítkem `moje-zpravy`.
6. **Účet** (`/ucet`): export ZIP (fotky + `data.json`) a smazání účtu se všemi daty (data i `neon_auth."user"` v jedné transakci, protože Neon Auth samoobslužné `deleteUser` nenabízí; soubory až po úspěchu).

**Soukromí:** každý dotaz filtruje podle přihlášeného uživatele (`lib/reports.ts`, `app/actions.ts`); cizí zpráva vrací 404. Soubory leží pod `<userId>/<reportId>/` a presigned URL (5 min) vydává server až po kontrole vlastníka. Data zůstávají v Neon projektu provozovatele (EU, Frankfurt); Anthropic API data z API ve výchozím stavu nepoužívá k trénování.

## Struktura

- `app/` – stránky, server actions (`app/actions.ts`), API pro AI zpracování a export, `app/api/health`
- `lib/` – `ai.ts` (prompty a JSON schémata), `reports.ts` (přístup k datům s kontrolou vlastníka), `storage.ts` (S3), `highlight.ts`, `export.ts`, `schema.ts` (zrcadlí migrace)
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); nasazenou migraci needitovat, přidat novou
- `seed/` + `scripts/seed.mjs` – 2 fiktivní zprávy s hotovými vrstvami pro účet `SEED_EMAIL`
- `tests/` – `node --test`; `access.test.ts` (cizí uživatel zprávu nedostane) běží jen s `DATABASE_URL`

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole (Connect → Postgres / Auth / Storage) a Anthropic
npm install
npm run db:migrate
npm run dev                   # zaregistrujte demo účet
SEED_EMAIL=demo@moje-zpravy-demo.cz npm run db:seed
npm test && npm run lint && npm run build
```

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, Node 22, proměnné z `.env.example` jako *sensitive* (`ANTHROPIC_API_KEY` jako sdílená proměnná týmu). V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

**Registrace a limity:** zaregistrovat se jde jen s e-mailem z `ALLOWED_EMAILS` (celé adresy nebo domény `@firma.cz`, čárkami; prázdné = nikdo, přihlášení existujících účtů funguje dál; kontrola v `app/api/auth/[...path]/route.ts`). Skutečnou kontrolu dělá blokující webhook Neon Auth `user.before_create` v `app/api/neon-auth-webhook/route.ts` (kontrola v `app/api/auth` jde obejít přímým voláním Neon Auth, dává jen hezčí hlášku); URL webhooku `https://<adresa appky>/api/neon-auth-webhook` se nastavuje v Neon Auth (*Settings → Better Auth → Webhooks*, událost `user.before_create`). Volání AI hlídá denní strop `AI_DAILY_LIMIT_PER_USER` (výchozí 30) a `AI_DAILY_LIMIT_TOTAL` (výchozí 300 za všechny uživatele) v tabulce `ai_usage` (`lib/ai-limit.ts`, den podle Europe/Prague).

Prompty pro přepis, překlad a vysvětlení jsou v `lib/ai.ts` a repo je veřejné. Pokud mají zůstat interní, přesunout na Cloud Run se soukromým repem.
