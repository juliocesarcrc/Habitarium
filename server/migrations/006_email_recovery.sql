ALTER TABLE accounts
  ADD COLUMN verified_email text UNIQUE,
  ADD COLUMN pending_email text,
  ADD COLUMN verification_hash bytea UNIQUE,
  ADD COLUMN verification_until timestamptz,
  ADD COLUMN reset_hash bytea UNIQUE,
  ADD COLUMN reset_until timestamptz;
