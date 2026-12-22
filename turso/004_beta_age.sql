-- Apply only to the closed beta. Issue one random invitation per approved account.
CREATE TABLE IF NOT EXISTS beta_access (
  member_id TEXT PRIMARY KEY REFERENCES beta_members(id) ON DELETE CASCADE,
  seat INTEGER NOT NULL UNIQUE CHECK (seat BETWEEN 1 AND 12),
  invite_hash TEXT UNIQUE CHECK (length(invite_hash)=64),
  session_hash TEXT UNIQUE CHECK (length(session_hash)=64),
  expires_at INTEGER NOT NULL CHECK (expires_at > 0),
  attempt TEXT UNIQUE,
  yoti_id TEXT UNIQUE,
  pending_until INTEGER,
  CHECK (invite_hash IS NULL OR session_hash IS NULL)
);
CREATE VIEW IF NOT EXISTS beta_eligible AS
 SELECT b.member_id, b.session_hash, b.expires_at, b.attempt, b.yoti_id, b.pending_until,
        c.status AS age_status, c.expires_at AS age_expiry, c.provider
 FROM beta_access b
 JOIN beta_members m ON m.id=b.member_id
 JOIN beta_applicants a ON a.id=m.applicant_id
 LEFT JOIN age_checks c ON c.member_id=m.id
 WHERE a.status='approved' AND m.disabled_at IS NULL
 AND b.expires_at > unixepoch() AND b.expires_at <= unixepoch()+604800;
