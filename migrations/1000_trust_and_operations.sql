CREATE TABLE IF NOT EXISTS platform_preferences (
  user_id TEXT PRIMARY KEY,
  notifications JSONB NOT NULL DEFAULT '{"orders":true,"security":true,"marketing":false,"email":false}',
  accessibility JSONB NOT NULL DEFAULT '{"fontScale":"normal","contrast":"normal","reduceMotion":false}',
  daily_limit NUMERIC(14,2) CHECK (daily_limit > 0),
  monthly_limit NUMERIC(14,2) CHECK (monthly_limit > 0),
  step_up_threshold NUMERIC(14,2) NOT NULL DEFAULT 500 CHECK (step_up_threshold > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS platform_factors (
  user_id TEXT PRIMARY KEY,
  totp_secret TEXT,
  pending_secret TEXT,
  enabled BOOLEAN NOT NULL DEFAULT false,
  last_totp_step BIGINT NOT NULL DEFAULT -1,
  recovery_hashes JSONB NOT NULL DEFAULT '[]',
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS platform_passkeys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter BIGINT NOT NULL DEFAULT 0,
  transports JSONB NOT NULL DEFAULT '[]',
  label TEXT NOT NULL DEFAULT 'Passkey',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS platform_passkeys_user ON platform_passkeys(user_id);
CREATE TABLE IF NOT EXISTS platform_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  session_hash TEXT NOT NULL,
  purpose TEXT NOT NULL,
  challenge TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '5 minutes'
);
CREATE TABLE IF NOT EXISTS platform_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device TEXT NOT NULL DEFAULT 'Unknown browser',
  ip_hash TEXT NOT NULL,
  mfa_verified_at TIMESTAMPTZ,
  elevated_until TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS platform_sessions_user ON platform_sessions(user_id);
CREATE TABLE IF NOT EXISTS platform_admins (
  user_id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('owner','finance','support','content','operations')),
  granted_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS platform_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info','warning','critical')),
  title TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}',
  read_at TIMESTAMPTZ,
  acknowledged_by TEXT,
  resolution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS platform_events_user ON platform_events(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS platform_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  event_id UUID REFERENCES platform_events(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed','skipped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error TEXT
);
CREATE TABLE IF NOT EXISTS platform_audit (
  sequence BIGSERIAL PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  canonical_payload TEXT NOT NULL,
  previous_hash TEXT NOT NULL,
  entry_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE OR REPLACE FUNCTION platform_reject_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Audit entries are append-only'; END;
$$;
DROP TRIGGER IF EXISTS platform_audit_append_only ON platform_audit;
CREATE TRIGGER platform_audit_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON platform_audit FOR EACH STATEMENT EXECUTE FUNCTION platform_reject_audit_mutation();
CREATE TABLE IF NOT EXISTS platform_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('refund','deletion','data_access','kyc')),
  reference TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewing','approved','rejected','completed','cancelled')),
  payload JSONB NOT NULL DEFAULT '{}',
  due_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 days',
  reviewed_by TEXT,
  review_note TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS platform_requests_open_refund ON platform_requests(user_id, reference) WHERE kind = 'refund' AND status IN ('pending','reviewing','approved');
CREATE TABLE IF NOT EXISTS platform_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  payload JSONB NOT NULL,
  payload_hash TEXT NOT NULL,
  reason TEXT NOT NULL,
  required_permission TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','executed','rejected','failed','cancelled')),
  approved_by TEXT,
  execute_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days',
  result JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (actor_id IS DISTINCT FROM approved_by)
);
CREATE TABLE IF NOT EXISTS platform_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_id UUID REFERENCES platform_approvals(id),
  bundle_id TEXT NOT NULL,
  previous_price NUMERIC(14,2) NOT NULL,
  new_price NUMERIC(14,2) NOT NULL CHECK (new_price > 0),
  actor_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  activated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS platform_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'investigating' CHECK (status IN ('investigating','identified','monitoring','resolved')),
  pause_purchases BOOLEAN NOT NULL DEFAULT false,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ,
  actor_id TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS platform_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL CHECK (provider IN ('paystack','datamart')),
  event_key TEXT NOT NULL,
  event_type TEXT NOT NULL,
  reference TEXT,
  encrypted_payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','completed','failed','queued')),
  attempts INTEGER NOT NULL DEFAULT 1,
  last_error TEXT,
  next_attempt_at TIMESTAMPTZ,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(provider,event_key)
);
CREATE TABLE IF NOT EXISTS platform_provider_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('healthy','degraded','unavailable','not_configured')),
  latency_ms INTEGER,
  balance NUMERIC(16,2),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS platform_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  key_name TEXT NOT NULL,
  owner TEXT NOT NULL,
  rotated_at TIMESTAMPTZ,
  rotate_after TIMESTAMPTZ NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(provider,key_name)
);
CREATE TABLE IF NOT EXISTS platform_backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL CHECK (status IN ('pending','verified','failed')),
  artifact_hash TEXT,
  storage_path TEXT,
  database_label TEXT NOT NULL,
  restored_tables INTEGER,
  restore_verified_at TIMESTAMPTZ,
  evidence JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS platform_kyc_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  request_id UUID REFERENCES platform_requests(id),
  storage_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','deleted')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '90 days',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS platform_reconciliation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL,
  expected_amount NUMERIC(14,2) NOT NULL,
  gateway_amount NUMERIC(14,2),
  currency TEXT,
  status TEXT NOT NULL CHECK (status IN ('matched','mismatch','unavailable','not_paid')),
  checked_by TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE OR REPLACE FUNCTION platform_enforce_spending() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  row_data JSONB := to_jsonb(NEW);
  account_id TEXT;
  purchase_type TEXT;
  amount_value NUMERIC;
  daily_value NUMERIC;
  monthly_value NUMERIC;
  preferences platform_preferences%ROWTYPE;
BEGIN
  purchase_type := LOWER(COALESCE(row_data->>'type',''));
  IF purchase_type IN ('deposit','refund','bonus','referral','wallet_deposit','wallet_funding') THEN RETURN NEW; END IF;
  account_id := COALESCE(row_data->>'user_id', row_data->>'userId');
  IF account_id IS NULL THEN RETURN NEW; END IF;
  amount_value := COALESCE((row_data->>'amount')::numeric,0);
  IF amount_value <= 0 THEN RAISE EXCEPTION 'Purchase amount must be positive'; END IF;
  IF EXISTS (SELECT 1 FROM platform_incidents WHERE pause_purchases AND status <> 'resolved' AND starts_at <= NOW() AND (ends_at IS NULL OR ends_at > NOW()) AND (service = 'all' OR service = CASE WHEN purchase_type IN ('bill_payment','bills') THEN 'bills' WHEN purchase_type LIKE 'verification%%' THEN 'verification' ELSE purchase_type END)) THEN RAISE EXCEPTION 'This service is temporarily paused'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('spending:' || account_id));
  SELECT * INTO preferences FROM platform_preferences WHERE user_id = account_id;
  IF amount_value >= COALESCE(preferences.step_up_threshold,500) AND NOT (
    EXISTS (SELECT 1 FROM platform_sessions WHERE token_hash = current_setting('topchart.session_hash',true) AND user_id = account_id AND elevated_until > NOW()) OR
    EXISTS (SELECT 1 FROM platform_approvals WHERE id::text = row_data->'metadata'->>'approval_id' AND id::text = current_setting('topchart.approval_id',true) AND status = 'approved' AND approved_by IS NOT NULL AND actor_id <> approved_by)
  ) THEN RAISE EXCEPTION 'Confirm your identity in Security before this purchase'; END IF;
  IF preferences.user_id IS NULL THEN RETURN NEW; END IF;
  SELECT COALESCE(SUM((to_jsonb(t)->>'amount')::numeric) FILTER (WHERE (to_jsonb(t)->>'created_at')::timestamptz >= date_trunc('day',NOW())),0), COALESCE(SUM((to_jsonb(t)->>'amount')::numeric),0)
  INTO daily_value,monthly_value FROM transactions t WHERE COALESCE(to_jsonb(t)->>'user_id',to_jsonb(t)->>'userId') = account_id AND (to_jsonb(t)->>'created_at')::timestamptz >= date_trunc('month',NOW()) AND LOWER(COALESCE(to_jsonb(t)->>'type','')) NOT IN ('deposit','refund','bonus','referral','wallet_deposit','wallet_funding') AND LOWER(COALESCE(to_jsonb(t)->>'status','')) NOT IN ('failed','refunded','cancelled');
  IF preferences.daily_limit IS NOT NULL AND daily_value + amount_value > preferences.daily_limit THEN RAISE EXCEPTION 'Your daily spending limit would be exceeded'; END IF;
  IF preferences.monthly_limit IS NOT NULL AND monthly_value + amount_value > preferences.monthly_limit THEN RAISE EXCEPTION 'Your monthly spending limit would be exceeded'; END IF;
  IF (preferences.daily_limit IS NOT NULL AND daily_value < preferences.daily_limit * 0.8 AND daily_value + amount_value >= preferences.daily_limit * 0.8) OR (preferences.monthly_limit IS NOT NULL AND monthly_value < preferences.monthly_limit * 0.8 AND monthly_value + amount_value >= preferences.monthly_limit * 0.8) THEN INSERT INTO platform_events(user_id,kind,severity,title,details) VALUES(account_id,'budget_warning','warning','You have reached 80% of a purchase limit',jsonb_build_object('daily',daily_value + amount_value,'monthly',monthly_value + amount_value)); END IF;
  IF amount_value >= 1000 OR daily_value + amount_value >= 5000 THEN INSERT INTO platform_events(user_id,kind,severity,title,details) VALUES(account_id,'large_purchase','warning','Large purchase requires review',jsonb_build_object('amount',amount_value,'reference',row_data->>'reference')); END IF;
  RETURN NEW;
END;
$$;
DO $$ BEGIN
  IF to_regclass('public.transactions') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS platform_spending_limits ON transactions;
    CREATE TRIGGER platform_spending_limits BEFORE INSERT ON transactions FOR EACH ROW EXECUTE FUNCTION platform_enforce_spending();
  END IF;
END $$;
CREATE OR REPLACE FUNCTION platform_nonnegative_wallet() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF COALESCE((to_jsonb(NEW)->>'wallet_balance')::numeric,0) < 0 THEN RAISE EXCEPTION 'Insufficient wallet balance'; END IF;
  RETURN NEW;
END;
$$;
DO $$ BEGIN
  IF to_regclass('public.users') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS platform_wallet_nonnegative ON users;
    CREATE TRIGGER platform_wallet_nonnegative BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION platform_nonnegative_wallet();
  END IF;
END $$;
ALTER TABLE platform_events ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
CREATE OR REPLACE FUNCTION platform_order_notice() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  row_data JSONB := to_jsonb(NEW);
  account_id TEXT;
  event_id UUID;
  prefs JSONB;
BEGIN
  IF TG_OP = 'UPDATE' AND LOWER(COALESCE(to_jsonb(OLD)->>'status','')) = LOWER(COALESCE(row_data->>'status','')) THEN RETURN NEW; END IF;
  account_id := COALESCE(row_data->>'user_id',row_data->>'userId');
  IF account_id IS NULL THEN RETURN NEW; END IF;
  SELECT notifications INTO prefs FROM platform_preferences WHERE user_id = account_id;
  IF COALESCE((prefs->>'orders')::boolean,true) THEN
    INSERT INTO platform_events(user_id,kind,title,details) VALUES(account_id,'order_status','Order status updated',jsonb_build_object('reference',row_data->>'reference','status',row_data->>'status')) RETURNING id INTO event_id;
    IF COALESCE((prefs->>'email')::boolean,false) THEN INSERT INTO platform_outbox(user_id,event_id) VALUES(account_id,event_id); END IF;
  END IF;
  RETURN NEW;
END;
$$;
DO $$ BEGIN
  IF to_regclass('public.transactions') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS platform_order_notifications ON transactions;
    CREATE TRIGGER platform_order_notifications AFTER INSERT OR UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION platform_order_notice();
  END IF;
END $$;
