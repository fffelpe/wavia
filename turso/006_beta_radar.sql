-- Closed beta only. A single cooldown per member, no city, coordinates or search history.
CREATE TABLE IF NOT EXISTS beta_radar_quota (
  member_id TEXT PRIMARY KEY REFERENCES beta_members(id) ON DELETE CASCADE,
  next_allowed_at INTEGER NOT NULL CHECK (typeof(next_allowed_at)='integer')
);
