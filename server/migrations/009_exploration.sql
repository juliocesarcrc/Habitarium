ALTER TABLE seal_ledger DROP CONSTRAINT seal_entry_kind,
  ADD CONSTRAINT seal_entry_kind CHECK (
    (kind='opening' AND reference='003' AND delta>=0) OR
    (kind IN ('victory','weekly','sale','admin','exploration') AND delta>0) OR
    (kind='daily' AND delta=1) OR
    (kind IN ('purchase','expansion') AND delta<0)
  );

CREATE FUNCTION verify_exploration_credit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE receipt jsonb;
BEGIN
  SELECT state #> '{adventure,receipt}' INTO STRICT receipt FROM colonies
    WHERE id=NEW.colony_id FOR UPDATE;
  IF receipt->>'id' IS DISTINCT FROM NEW.reference OR
     (receipt->>'seals')::integer IS DISTINCT FROM NEW.delta THEN
    RAISE EXCEPTION 'Missing exploration reward' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER exploration_credit_guard AFTER INSERT ON seal_ledger
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.kind='exploration')
  EXECUTE FUNCTION verify_exploration_credit();
