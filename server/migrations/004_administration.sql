ALTER TABLE accounts
  ADD COLUMN banned boolean NOT NULL DEFAULT false,
  ADD COLUMN suspended_until timestamptz,
  ADD CONSTRAINT single_restriction CHECK (NOT banned OR suspended_until IS NULL);

-- Role assignment is local and explicit, never part of game registration.
CREATE TABLE administrators (
  account_id uuid PRIMARY KEY REFERENCES accounts(id),
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE admin_sessions (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash)=32),
  account_id uuid NOT NULL REFERENCES administrators(account_id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT clock_timestamp()+interval '30 minutes'
);
CREATE TABLE admin_events (
  id uuid PRIMARY KEY,
  actor uuid NOT NULL REFERENCES accounts(id),
  colony_id uuid NOT NULL REFERENCES colonies(id),
  kind text NOT NULL CHECK (kind IN ('seals','egg','creature','suspend','ban','restore')),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10000),
  species text,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 250),
  details jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((kind IN ('egg','creature')) = (species IS NOT NULL))
);
CREATE INDEX admin_history ON admin_events(colony_id,created_at DESC);
CREATE FUNCTION protect_admin_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Immutable administration history' USING ERRCODE='23514';
END $$;
CREATE TRIGGER admin_history_guard BEFORE UPDATE OR DELETE OR TRUNCATE ON admin_events
  FOR EACH STATEMENT EXECUTE FUNCTION protect_admin_history();

ALTER TABLE seal_ledger DROP CONSTRAINT seal_ledger_check,
  ADD CONSTRAINT seal_entry_kind CHECK (
    (kind='opening' AND reference='003' AND delta>=0) OR
    (kind IN ('victory','weekly','sale','admin') AND delta>0) OR
    (kind='purchase' AND delta<0)
  );
CREATE FUNCTION verify_admin_credit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM admin_events e JOIN administrators a ON a.account_id=e.actor
    WHERE e.id=NEW.reference::uuid AND e.kind='seals' AND e.colony_id=NEW.colony_id
      AND e.quantity=NEW.delta AND e.id::text=NEW.reference
  ) THEN
    RAISE EXCEPTION 'Missing administrative authorization' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER admin_credit_guard BEFORE INSERT ON seal_ledger
  FOR EACH ROW WHEN (NEW.kind='admin') EXECUTE FUNCTION verify_admin_credit();

CREATE TABLE admin_role_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts(id),
  granted boolean NOT NULL,
  operator_name text NOT NULL DEFAULT current_user,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE FUNCTION record_admin_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO admin_role_history(account_id,granted)
  VALUES(COALESCE(NEW.account_id,OLD.account_id),TG_OP='INSERT');
  RETURN NULL;
END $$;
CREATE TRIGGER admin_role_log AFTER INSERT OR DELETE ON administrators
  FOR EACH ROW EXECUTE FUNCTION record_admin_role();
CREATE TRIGGER admin_role_history_guard BEFORE UPDATE OR DELETE OR TRUNCATE ON admin_role_history
  FOR EACH STATEMENT EXECUTE FUNCTION protect_admin_history();
