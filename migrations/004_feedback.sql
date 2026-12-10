-- Zpětná vazba z appky (tlačítko „Zpětná vazba“, otázka, hodnocení vrstev zprávy).
-- Nikdy neobsahuje obsah zprávy ani fotku; jen typ, text od uživatele a technický kontext.
CREATE TABLE feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,            -- chyba | napad | dojem | hodnoceni
  rating smallint,               -- 1 = palec nahoru, -1 = dolů (jen u hodnocení)
  message text,
  who text,                      -- nepovinné „Kdo jste“
  ref text,                      -- ?od=jmeno z odkazu (cookie)
  user_id text,
  user_email text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  github_issue_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
