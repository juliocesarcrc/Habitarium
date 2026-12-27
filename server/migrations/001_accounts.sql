CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,32}$'),
  password_hash text NOT NULL CHECK (length(password_hash) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  account_id uuid NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
  revoked_at timestamptz
);
CREATE INDEX sessions_account ON sessions(account_id);

CREATE TABLE colonies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL UNIQUE REFERENCES accounts(id),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 18),
  state jsonb NOT NULL CHECK (jsonb_typeof(state) = 'object'),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  produced_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE inventory (
  colony_id uuid NOT NULL REFERENCES colonies(id),
  resource text NOT NULL CHECK (resource IN ('madeira','pedra','agua','polen','cristal')),
  quantity integer NOT NULL CHECK (quantity >= 0),
  PRIMARY KEY (colony_id, resource)
);
