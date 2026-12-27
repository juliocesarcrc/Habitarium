CREATE TABLE player_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter uuid NOT NULL REFERENCES colonies(id),
  target uuid NOT NULL REFERENCES colonies(id),
  reason text NOT NULL CHECK (reason IN ('spam','assedio','ofensa','outro')),
  message_id uuid,
  message_text text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (reporter <> target),
  CHECK (num_nonnulls(message_id,message_text,sent_at) IN (0,3)),
  UNIQUE (reporter,message_id)
);
CREATE INDEX reports_by_sender ON player_reports(reporter,created_at);
