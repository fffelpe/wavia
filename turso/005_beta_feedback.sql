-- Dedicated beta only, after 004_beta_age.sql. No public database client.
CREATE TABLE IF NOT EXISTS beta_feedback (
  member_id TEXT PRIMARY KEY REFERENCES beta_members(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (typeof(rating)='integer' AND rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '' CHECK (length(comment)<=1000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
