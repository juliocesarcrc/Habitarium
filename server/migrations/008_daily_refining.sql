ALTER TABLE seal_ledger DROP CONSTRAINT seal_entry_kind,
  ADD CONSTRAINT seal_entry_kind CHECK (
    (kind='opening' AND reference='003' AND delta>=0) OR
    (kind IN ('victory','weekly','sale','admin') AND delta>0) OR
    (kind='daily' AND delta=1) OR
    (kind IN ('purchase','expansion') AND delta<0)
  );

-- The ledger primary key allows one daily credit per colony and day.
-- Claims and the updated colony state are committed in the same transaction.
CREATE FUNCTION verify_daily_credit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  daily jsonb;
BEGIN
  SELECT state #> '{progress,daily}' INTO STRICT daily
    FROM colonies WHERE id=NEW.colony_id FOR UPDATE;
  IF daily->'claimed' IS DISTINCT FROM 'true'::jsonb
     OR NEW.reference IS DISTINCT FROM 'refine_' || (daily->>'day') THEN
    RAISE EXCEPTION 'Missing daily claim' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER daily_credit_guard AFTER INSERT ON seal_ledger
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.kind='daily')
  EXECUTE FUNCTION verify_daily_credit();
