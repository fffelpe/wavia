-- Run in the Turso SQL editor AFTER applying schema.sql.
-- Expected: 7 rows; each name below must appear exactly once.
SELECT name FROM sqlite_master
WHERE type = 'table' AND name IN (
 'beta_applicants', 'beta_members', 'age_checks', 'beta_preferences',
 'beta_music_tastes', 'beta_blocks', 'beta_age_webhook_events'
)
ORDER BY name;

-- Expected: 0 (no real tester accounts yet).
SELECT COUNT(*) AS approved_testers FROM beta_applicants WHERE status = 'approved';

-- Expected: 1 (foreign-key enforcement is enabled for this SQL session).
PRAGMA foreign_keys = ON;
PRAGMA foreign_keys;
