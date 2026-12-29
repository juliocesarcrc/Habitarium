-- Preserve the current balance once. Legacy games without a wallet earned
-- only first-win rewards, using the amounts in force before this migration.
LOCK TABLE colonies IN SHARE ROW EXCLUSIVE MODE;
UPDATE colonies c SET state = jsonb_set(state, '{exchange}',
  COALESCE(state->'exchange','{}'::jsonb) || jsonb_build_object('seals',(
    SELECT COALESCE(sum(amount),0) FROM (VALUES
      ('grove',2),('marsh',3),('ridge',5),('siege',4)
    ) AS rewards(encounter,amount)
    WHERE (c.state #> '{combat,cleared}') ? encounter
  )))
WHERE state #> '{exchange,seals}' IS NULL AND state #> '{exchange,listings}' IS NULL;

CREATE TABLE seal_ledger (
  colony_id uuid NOT NULL REFERENCES colonies(id),
  kind text NOT NULL,
  reference text NOT NULL CHECK (length(reference) BETWEEN 1 AND 100),
  delta bigint NOT NULL CHECK (delta BETWEEN -9007199254740991 AND 9007199254740991),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (colony_id, kind, reference),
  CHECK (
    (kind='opening' AND reference='003' AND delta>=0) OR
    (kind IN ('victory','weekly','sale') AND delta>0) OR
    (kind='purchase' AND delta<0)
  )
);
CREATE UNIQUE INDEX seal_listing_once ON seal_ledger(kind,reference)
  WHERE kind IN ('purchase','sale');

INSERT INTO seal_ledger(colony_id,kind,reference,delta)
SELECT id,'opening','003',(state #>> '{exchange,seals}')::bigint FROM colonies;

-- Reject malformed balances, including fractional values and numeric strings.
ALTER TABLE colonies ADD CONSTRAINT seal_amount CHECK (
  jsonb_typeof(state #> '{exchange,seals}') IS NOT DISTINCT FROM 'number'
  AND (state #>> '{exchange,seals}')::bigint BETWEEN 0 AND 9007199254740991
);

CREATE FUNCTION seal_history_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Seal history is append-only' USING ERRCODE='23514';
END $$;
CREATE TRIGGER seal_history_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON seal_ledger
  FOR EACH STATEMENT EXECUTE FUNCTION seal_history_guard();
-- The app posts rewards before changing the colony. This also protects
-- victories and patrols already included in the opening balance.
CREATE FUNCTION seal_before_entry() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  saved jsonb;
BEGIN
  SELECT state INTO STRICT saved FROM colonies WHERE id=NEW.colony_id FOR UPDATE;
  IF NEW.kind='opening'
    OR (NEW.kind='victory' AND (saved #> '{combat,cleared}') ? NEW.reference)
    OR (NEW.kind='weekly' AND saved #> '{progress,patrol,claimed}'='true'::jsonb
        AND NEW.reference='patrol_' || (saved #>> '{progress,patrol,week}')) THEN
    RAISE EXCEPTION 'Seal event already settled' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER seal_new_entry BEFORE INSERT ON seal_ledger
  FOR EACH ROW EXECUTE FUNCTION seal_before_entry();

-- Both sides must reconcile at commit, including a seller who is offline.
CREATE FUNCTION reconcile_seals() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cid uuid;
  balance bigint;
  total numeric;
  saved jsonb;
BEGIN
  IF TG_TABLE_NAME='colonies' THEN
    cid := NEW.id;
  ELSE
    cid := NEW.colony_id;
  END IF;
  SELECT state, (state #>> '{exchange,seals}')::bigint INTO saved, balance
    FROM colonies WHERE id=cid FOR UPDATE;
  SELECT COALESCE(sum(delta),0) INTO total FROM seal_ledger WHERE colony_id=cid;
  IF balance IS DISTINCT FROM total THEN
    RAISE EXCEPTION 'Seal balance mismatch' USING ERRCODE='23514';
  END IF;
  IF TG_TABLE_NAME='seal_ledger' THEN
    IF NEW.kind='victory' AND ((saved #> '{combat,cleared}') ? NEW.reference) IS NOT TRUE THEN
      RAISE EXCEPTION 'Missing victory' USING ERRCODE='23514';
    END IF;
    IF NEW.kind='weekly' AND (
      (saved #> '{progress,patrol,claimed}') IS DISTINCT FROM 'true'::jsonb
      OR NEW.reference IS DISTINCT FROM 'patrol_' || (saved #>> '{progress,patrol,week}')
    ) THEN
      RAISE EXCEPTION 'Missing weekly claim' USING ERRCODE='23514';
    END IF;
    IF NEW.kind IN ('purchase','sale') AND NOT EXISTS (
      SELECT FROM seal_ledger buyer JOIN seal_ledger seller USING(reference)
      JOIN colonies b ON b.id=buyer.colony_id
      JOIN colonies s ON s.id=seller.colony_id
      WHERE buyer.kind='purchase' AND seller.kind='sale'
        AND buyer.reference=NEW.reference AND buyer.colony_id<>seller.colony_id
        AND seller.delta <= -buyer.delta
        AND b.state #>> '{exchange,history,0,listing}' = NEW.reference
        AND s.state #>> '{exchange,history,0,listing}' = NEW.reference
        AND (b.state #>> '{exchange,history,0,price}')::bigint = -buyer.delta
        AND (s.state #>> '{exchange,history,0,price}')::bigint = -buyer.delta
        AND (s.state #>> '{exchange,history,0,fee}')::bigint = -buyer.delta - seller.delta
    ) THEN
      RAISE EXCEPTION 'Unpaired seal transfer' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER seal_entry_check AFTER INSERT ON seal_ledger
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reconcile_seals();
CREATE CONSTRAINT TRIGGER seal_creation_check AFTER INSERT ON colonies
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reconcile_seals();
CREATE CONSTRAINT TRIGGER seal_change_check AFTER UPDATE OF state ON colonies
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  WHEN ((OLD.state #> '{exchange,seals}') IS DISTINCT FROM (NEW.state #> '{exchange,seals}'))
  EXECUTE FUNCTION reconcile_seals();

-- Read-only reconciliation, including wallets with no entries yet.
CREATE VIEW seal_discrepancies AS
  SELECT c.id AS colony_id, (c.state #>> '{exchange,seals}')::bigint AS stored,
         COALESCE(sum(l.delta),0) AS expected
  FROM colonies c LEFT JOIN seal_ledger l ON l.colony_id=c.id
  GROUP BY c.id
  HAVING (c.state #>> '{exchange,seals}')::bigint IS DISTINCT FROM COALESCE(sum(l.delta),0);
