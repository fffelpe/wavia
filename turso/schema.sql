-- WAVIA beta: Turso/libSQL. Separate from production Supabase.
-- Execute only against the dedicated beta database.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS beta_applicants (
 id TEXT PRIMARY KEY,
 email_hash TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','revoked')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 decided_at TEXT
);
CREATE TABLE IF NOT EXISTS beta_members (
 id TEXT PRIMARY KEY,
 applicant_id TEXT NOT NULL UNIQUE REFERENCES beta_applicants(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 disabled_at TEXT
);
CREATE TABLE IF NOT EXISTS age_checks (
 member_id TEXT PRIMARY KEY REFERENCES beta_members(id) ON DELETE CASCADE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected','revoked')),
 provider TEXT,
 provider_reference TEXT UNIQUE,
 verified_at TEXT,
 expires_at TEXT,
 CHECK(status <> 'verified' OR (provider IS NOT NULL AND provider_reference IS NOT NULL AND verified_at IS NOT NULL AND expires_at IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS beta_preferences (
 member_id TEXT PRIMARY KEY REFERENCES beta_members(id) ON DELETE CASCADE,
 community_enabled INTEGER NOT NULL DEFAULT 1 CHECK(community_enabled IN (0,1)),
 dating_enabled INTEGER NOT NULL DEFAULT 0 CHECK(dating_enabled IN (0,1)),
 radar_enabled INTEGER NOT NULL DEFAULT 0 CHECK(radar_enabled IN (0,1)),
 location_enabled INTEGER NOT NULL DEFAULT 0 CHECK(location_enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS beta_music_tastes (
 member_id TEXT NOT NULL REFERENCES beta_members(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('artist','genre','recording','release')),
 musicbrainz_id TEXT,
 label TEXT NOT NULL,
 PRIMARY KEY(member_id,kind,label)
);
CREATE TABLE IF NOT EXISTS beta_blocks (
 actor_id TEXT NOT NULL REFERENCES beta_members(id) ON DELETE CASCADE,
 target_id TEXT NOT NULL REFERENCES beta_members(id) ON DELETE CASCADE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(actor_id,target_id),
 CHECK(actor_id <> target_id)
);
CREATE TABLE IF NOT EXISTS beta_age_webhook_events (
 provider TEXT NOT NULL,
 event_id TEXT NOT NULL,
 received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(provider,event_id)
);
CREATE INDEX IF NOT EXISTS beta_applicants_status ON beta_applicants(status);
CREATE INDEX IF NOT EXISTS beta_music_tastes_kind_label ON beta_music_tastes(kind,label);
-- IMPORTANT: SQLite does not implement Supabase RLS. Authorization must be enforced
-- by trusted backend on EVERY query; never expose Turso auth tokens to browser/app.
