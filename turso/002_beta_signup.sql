-- Apply AFTER turso/schema.sql. Stores contact address encrypted by backend.
CREATE TABLE IF NOT EXISTS beta_applicant_contacts (
 applicant_id TEXT PRIMARY KEY REFERENCES beta_applicants(id) ON DELETE CASCADE,
 email_ciphertext TEXT NOT NULL,
 email_iv TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS beta_applicants_created ON beta_applicants(created_at);
