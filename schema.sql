-- AUREVIA / ASA — D1 schema
-- Recovered verbatim from the live D1 database `asa-db`
-- (uuid 332d0325-cab9-4b0a-ad90-65da9bf9acbe) via
--   SELECT type, name, sql FROM sqlite_master
--     WHERE type IN ('table','index','trigger','view') ORDER BY type, name;
-- The `_cf_KV` table is Cloudflare-internal and is included only for completeness.

CREATE TABLE applications (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'apply', name TEXT NOT NULL, email TEXT NOT NULL,
  phone TEXT, country TEXT, role TEXT, startup TEXT, website TEXT, summary TEXT, problem TEXT,
  industry TEXT, model TEXT, stage TEXT, assets TEXT, needs TEXT, budget TEXT, timeline TEXT,
  notes TEXT, status TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_app_created ON applications(created_at DESC);
CREATE INDEX idx_app_email ON applications(email);
CREATE INDEX idx_app_kind ON applications(kind);
CREATE INDEX idx_app_status ON applications(status);

-- Cloudflare-internal (created automatically by D1, not part of the app schema):
-- CREATE TABLE _cf_KV (
--         key TEXT PRIMARY KEY,
--         value BLOB
--       ) WITHOUT ROWID
