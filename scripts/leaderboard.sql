-- 1UP global leaderboards (D1 database: 1up-leaderboard, binding LEADERBOARD_DB)
-- One best score per player per game + variant. Keep separate from analytics.

CREATE TABLE IF NOT EXISTS profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL CHECK (platform IN ('x', 'ig')),
  handle TEXT NOT NULL,
  handle_norm TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS scores (
  profile_id INTEGER NOT NULL,
  game TEXT NOT NULL,
  variant TEXT NOT NULL DEFAULT '',
  value REAL NOT NULL,
  rank_value REAL NOT NULL,
  display TEXT NOT NULL,
  label TEXT NOT NULL,
  hi INTEGER NOT NULL DEFAULT 0,
  details TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (profile_id, game, variant),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_scores_board ON scores (game, variant, rank_value, updated_at);
CREATE INDEX IF NOT EXISTS idx_profiles_handle ON profiles (handle_norm);
