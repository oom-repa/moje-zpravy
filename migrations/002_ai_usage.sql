-- Denní počítadlo volání AI na uživatele (den podle Europe/Prague); limity hlídá lib/ai-limit.ts.
CREATE TABLE ai_usage (
  user_id text NOT NULL,
  day date NOT NULL,
  count int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
