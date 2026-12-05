-- Lékařské zprávy. Uživatelé žijí v neon_auth (Neon Auth); tady jen jejich id jako text.
-- Oprávnění se kontrolují v aplikaci: každý dotaz filtruje podle user_id.
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  title text NOT NULL DEFAULT 'Nová zpráva',
  report_date date,
  doctor_name text,
  facility text,
  specialty text,
  -- processing → review (AI hotovo, čeká na potvrzení) → done; error = zpracování selhalo
  status text NOT NULL DEFAULT 'processing',
  error text,
  summary text,
  explanation text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reports_user_idx ON reports (user_id, report_date DESC);

CREATE TABLE report_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
  page_no int NOT NULL,
  storage_path text NOT NULL,
  content_type text NOT NULL,
  transcript text,
  UNIQUE (report_id, page_no)
);

CREATE TABLE report_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
  term text NOT NULL,
  translation text NOT NULL,
  explanation text NOT NULL
);

CREATE TABLE report_diagnoses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
  name text NOT NULL,
  icd10_code text
);

CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  name text NOT NULL,
  UNIQUE (user_id, name)
);

CREATE TABLE report_tags (
  report_id uuid NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (report_id, tag_id)
);
