-- One row per completed check. No names, phone numbers, IPs or exact locations.
CREATE TABLE IF NOT EXISTS r (
  id      TEXT PRIMARY KEY,                         -- random id from the browser; retries cannot double-count
  ts      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,  -- UTC
  gov     TEXT NOT NULL,
  age     TEXT NOT NULL,
  sex     TEXT NOT NULL,
  contact TEXT NOT NULL,
  sym     TEXT NOT NULL,                            -- comma-separated symptom codes
  level   TEXT NOT NULL CHECK (level IN ('red', 'orange', 'green')),
  pathogen TEXT NOT NULL DEFAULT '',                -- contacts only: type of meningitis in the person they met
  pep     TEXT NOT NULL DEFAULT '',                 -- contacts only: preventive antibiotics yes / ask / no
  vax     TEXT NOT NULL DEFAULT ''                  -- comma-separated vaccine suggestions
);
-- added 2026-11-30 to an existing table with:
--   ALTER TABLE r ADD COLUMN pathogen TEXT NOT NULL DEFAULT ''; (and the same for pep, vax)
CREATE TABLE IF NOT EXISTS cache (k INTEGER PRIMARY KEY, j TEXT NOT NULL, at INTEGER NOT NULL);
