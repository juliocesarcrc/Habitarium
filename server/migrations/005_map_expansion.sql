ALTER TABLE seal_ledger DROP CONSTRAINT seal_entry_kind,
  ADD CONSTRAINT seal_entry_kind CHECK (
    (kind='opening' AND reference='003' AND delta>=0) OR
    (kind IN ('victory','weekly','sale','admin') AND delta>0) OR
    (kind IN ('purchase','expansion') AND delta<0)
  );

-- An expansion debit belongs to exactly one new edge pair of this colony.
CREATE FUNCTION verify_expansion_debit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  completed integer;
BEGIN
  SELECT COALESCE(jsonb_array_length(state->'expansions'),0)
    INTO STRICT completed FROM colonies WHERE id=NEW.colony_id FOR UPDATE;
  IF NEW.reference <> (completed+1)::text OR NEW.delta <> -(5+completed) THEN
    RAISE EXCEPTION 'Invalid expansion price or step' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER expansion_price BEFORE INSERT ON seal_ledger
  FOR EACH ROW WHEN (NEW.kind='expansion') EXECUTE FUNCTION verify_expansion_debit();

CREATE FUNCTION reconcile_expansions() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cid uuid;
  completed integer;
BEGIN
  IF TG_TABLE_NAME='colonies' THEN
    cid := NEW.id;
  ELSE
    cid := NEW.colony_id;
  END IF;
  SELECT COALESCE(jsonb_array_length(state->'expansions'),0)
    INTO STRICT completed FROM colonies WHERE id=cid;
  IF completed <> (SELECT count(*) FROM seal_ledger WHERE colony_id=cid AND kind='expansion') THEN
    RAISE EXCEPTION 'Expansion history mismatch' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER expansion_entry AFTER INSERT ON seal_ledger
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.kind='expansion')
  EXECUTE FUNCTION reconcile_expansions();
CREATE CONSTRAINT TRIGGER expansion_state AFTER UPDATE OF state ON colonies
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  WHEN ((OLD.state->'expansions') IS DISTINCT FROM (NEW.state->'expansions'))
  EXECUTE FUNCTION reconcile_expansions();
