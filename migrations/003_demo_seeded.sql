-- Značka, že uživatel už dostal ukázkové zprávy (lib/demo-data.ts). Primární klíč zaručí,
-- že se při souběžných požadavcích založí jen jednou; když je uživatel smaže, nevrátí se.
CREATE TABLE demo_seeded (
  user_id text PRIMARY KEY,
  seeded_at timestamptz NOT NULL DEFAULT now()
);
