-- Dedicated WAVIA beta DB only; apply after schema.sql and 002_beta_signup.sql.
-- One statement writes both rows or neither. The view never returns stored data.
CREATE VIEW IF NOT EXISTS beta_application_intake
  (applicant_id, email_hash, email_ciphertext, email_iv) AS
SELECT CAST(NULL AS TEXT), CAST(NULL AS TEXT), CAST(NULL AS TEXT), CAST(NULL AS TEXT) WHERE 0;

CREATE TRIGGER IF NOT EXISTS beta_application_intake_insert
INSTEAD OF INSERT ON beta_application_intake
BEGIN
  INSERT INTO beta_applicants(id, email_hash, status)
  SELECT NEW.applicant_id, NEW.email_hash, 'pending'
  WHERE (SELECT COUNT(*) FROM beta_applicants WHERE status = 'pending') < 200
    AND NOT EXISTS (SELECT 1 FROM beta_applicants WHERE email_hash = NEW.email_hash);

  INSERT INTO beta_applicant_contacts(applicant_id, email_ciphertext, email_iv)
  SELECT NEW.applicant_id, NEW.email_ciphertext, NEW.email_iv
  WHERE changes() = 1;
END;
