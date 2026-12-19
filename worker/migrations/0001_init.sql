CREATE TABLE events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  wallet     TEXT    NOT NULL,
  type       TEXT    NOT NULL,
  series     INTEGER NOT NULL,
  round_id   INTEGER NOT NULL,
  table_addr TEXT    NOT NULL,
  amount     TEXT,
  sig        TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (type, wallet, series, round_id, table_addr)
);
CREATE INDEX idx_events_wallet ON events (wallet, created_at DESC);

CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
