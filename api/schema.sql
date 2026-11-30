-- One row per completed check. No names, phone numbers, IPs or exact locations.
CREATE TABLE IF NOT EXISTS r (
  id      TEXT PRIMARY KEY,                         -- random id from the browser; retries cannot double-count
  ts      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,  -- UTC
  gov     TEXT NOT NULL,
  age     TEXT NOT NULL,
  sex     TEXT NOT NULL,
  contact TEXT NOT NULL,
  sym     TEXT NOT NULL,                            -- comma-separated symptom codes
  level   TEXT NOT NULL CHECK (level IN ('red', 'orange', 'green'))
);
CREATE TABLE IF NOT EXISTS cache (k INTEGER PRIMARY KEY, j TEXT NOT NULL, at INTEGER NOT NULL);
