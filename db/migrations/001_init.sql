-- OAU Pass schema. All money is integer kobo (₦1 = 100 kobo).
-- Runs unchanged on PostgreSQL (Supabase etc.) and on PGlite (demo mode).

create table profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  google_sub text unique,
  full_name text not null,
  phone text,
  matric_no text,
  role text not null default 'student' check (role in ('student','checker','admin')),
  onboarded boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- every holder of money has exactly one wallet
create table wallets (
  id uuid primary key default gen_random_uuid(),
  owner_kind text not null check (owner_kind in ('user','payee','platform')),
  owner_id uuid,
  balance_kobo bigint not null default 0 check (balance_kobo >= 0),
  held_kobo bigint not null default 0 check (held_kobo >= 0),   -- requested for settlement
  unique (owner_kind, owner_id)
);
create unique index wallets_one_platform on wallets (owner_kind) where owner_kind = 'platform';
insert into wallets (owner_kind) values ('platform');

create table virtual_accounts (
  user_id uuid primary key references profiles(id) on delete cascade,
  account_number text unique not null,
  bank_name text not null,
  account_name text,
  novac_reference text unique not null,
  created_at timestamptz not null default now()
);

-- buses and merchants are both payees
create sequence merchant_code_seq start 1;

create table payees (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('transport','merchant')),
  code text not null unique check (code ~ '^[A-Za-z0-9-]{2,24}$'),
  name text not null,
  category text,
  location text,
  owner_id uuid references profiles(id),
  wallet_id uuid not null references wallets(id),
  fare_kobo bigint check (fare_kobo is null or fare_kobo > 0),   -- fixed price; null = payer chooses
  route_name text,
  plate text,
  bank_code text,
  bank_name text,
  bank_account text,
  bank_account_name text,
  fee_bps int not null default 0 check (fee_bps between 0 and 500),
  state text not null default 'pending' check (state in ('pending','active','suspended')),
  sticker_version int not null default 1 check (sticker_version > 0),
  is_demo boolean not null default false,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind = 'merchant' or fare_kobo is not null)
);
create index payees_owner_idx on payees (owner_id);

-- Novac top-ups
create table payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  reference text not null unique,
  amount_kobo bigint not null check (amount_kobo > 0),
  channel text,
  source text not null default 'checkout' check (source in ('checkout','virtual_account')),
  status text not null default 'pending'
    check (status in ('pending','successful','failed','abandoned','reversed')),
  flagged boolean not null default false,
  flag_reason text,
  novac_domain text,
  novac_payload jsonb,
  created_at timestamptz not null default now(),
  verified_at timestamptz
);
create index payments_user_idx on payments (user_id, created_at desc);

create sequence receipt_seq start 100001;

create table transactions (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,                      -- cursor for live feeds
  kind text not null check (kind in ('fare','purchase','reversal')),
  payer_user uuid not null references profiles(id),
  payee_id uuid not null references payees(id),
  amount_kobo bigint not null check (amount_kobo > 0),
  fee_kobo bigint not null default 0 check (fee_kobo >= 0),
  note text,
  receipt_no text not null unique,
  charge_id uuid,
  reverses uuid references transactions(id),
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index transactions_payer_idx on transactions (payer_user, created_at desc);
create index transactions_payee_idx on transactions (payee_id, seq);
create unique index transactions_one_reversal on transactions (reverses) where reverses is not null;

-- append-only; every transaction's entries sum to zero
create table wallet_ledger (
  id bigserial primary key,
  wallet_id uuid not null references wallets(id),
  amount_kobo bigint not null,
  kind text not null check (kind in ('topup','fare','purchase','fee','reversal','settlement')),
  payment_id uuid unique references payments(id),               -- a top-up is credited once, ever
  transaction_id uuid references transactions(id),
  settlement_id uuid,
  created_at timestamptz not null default now()
);
create index wallet_ledger_wallet_idx on wallet_ledger (wallet_id);
create index wallet_ledger_tx_idx on wallet_ledger (transaction_id);

create function forbid_mutation() returns trigger language plpgsql as $$
begin raise exception 'APPEND_ONLY'; end $$;
create trigger wallet_ledger_append_only before update or delete on wallet_ledger
  for each row execute function forbid_mutation();
create trigger transactions_append_only before update or delete on transactions
  for each row execute function forbid_mutation();

-- the pass for a bus ride
create table trips (
  transaction_id uuid primary key references transactions(id),
  bus_id uuid not null references payees(id),
  pass_secret text not null,
  boarded_at timestamptz not null default now(),
  expires_at timestamptz not null,
  checked_at timestamptz,
  checked_by uuid references profiles(id)
);

-- seller-created, one-time, expiring
create table charges (
  id uuid primary key default gen_random_uuid(),
  payee_id uuid not null references payees(id),
  amount_kobo bigint not null check (amount_kobo > 0),
  note text,
  status text not null default 'open' check (status in ('open','paid','cancelled')),
  expires_at timestamptz not null,
  paid_by uuid references profiles(id),
  transaction_id uuid references transactions(id),
  created_at timestamptz not null default now()
);
create index charges_payee_idx on charges (payee_id, created_at desc);

create table settlements (
  id uuid primary key default gen_random_uuid(),
  payee_id uuid not null references payees(id),
  amount_kobo bigint not null check (amount_kobo > 0),
  bank_snapshot jsonb not null,
  status text not null default 'requested'
    check (status in ('requested','processing','paid','rejected')),
  transfer_ref text,
  reject_reason text,
  requested_at timestamptz not null default now(),
  paid_at timestamptz,
  paid_by uuid references profiles(id)
);
create index settlements_payee_idx on settlements (payee_id, requested_at desc);

create table problem_reports (
  id bigserial primary key,
  transaction_id uuid not null references transactions(id),
  reporter uuid not null references profiles(id),
  reason text not null,
  status text not null default 'open' check (status in ('open','resolved','rejected')),
  created_at timestamptz not null default now()
);

create table settings (
  key text primary key,
  value bigint not null
);
insert into settings (key, value) values
  ('max_tx_kobo',                 2000000),   -- ₦20,000 per payment
  ('min_tx_kobo',                    5000),   -- ₦50 minimum merchant payment
  ('max_daily_spend_kobo',        5000000),   -- ₦50,000 per student per day
  ('max_wallet_kobo',             5000000),   -- ₦50,000 wallet cap
  ('min_topup_kobo',                10000),   -- ₦100
  ('max_topup_kobo',              5000000),   -- ₦50,000
  ('min_settlement_kobo',          100000),   -- ₦1,000 minimum withdrawal
  ('settlement_min_age_hours',         24);   -- new merchants wait after approval

create table webhook_events (
  id bigserial primary key,
  source_ip text,
  payload jsonb not null,
  reference text,
  processed boolean not null default false,
  error text,
  received_at timestamptz not null default now()
);

create table audit_log (
  id bigserial primary key,
  actor uuid references profiles(id),
  action text not null,
  target text,
  detail jsonb,
  created_at timestamptz not null default now()
);

create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);

-- demo-only fake Novac gateway (used when no Novac keys are configured)
create table mock_novac (
  reference text primary key,
  amount_kobo bigint not null,
  status text not null default 'pending',
  channel text,
  email text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- ============================ functions ============================

create function app_setting(k text) returns bigint language sql stable as $$
  select value from settings where key = k
$$;

create function create_payee(
  p_kind text, p_code text, p_name text, p_category text, p_location text,
  p_owner uuid, p_fare bigint, p_route text, p_plate text, p_state text, p_is_demo boolean
) returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid(); v_wallet uuid;
begin
  insert into wallets (owner_kind, owner_id) values ('payee', v_id) returning id into v_wallet;
  insert into payees (id, kind, code, name, category, location, owner_id, wallet_id, fare_kobo,
                      route_name, plate, state, is_demo, approved_at)
  values (v_id, p_kind, p_code, p_name, p_category, p_location, p_owner, v_wallet, p_fare,
          p_route, p_plate, p_state, p_is_demo, case when p_state = 'active' then now() end);
  return v_id;
end $$;

-- Credits a verified top-up exactly once (idempotent: webhook + redirect + retries).
create function credit_payment(
  p_reference text, p_amount_kobo bigint, p_domain text, p_channel text, p_payload jsonb
) returns text language plpgsql as $$
declare pay payments%rowtype; w wallets%rowtype;
begin
  select * into pay from payments where reference = p_reference for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if pay.status = 'successful' then return 'ALREADY'; end if;
  if pay.amount_kobo <> p_amount_kobo then
    update payments
       set flagged = true,
           flag_reason = 'amount mismatch: expected ' || pay.amount_kobo || ' got ' || p_amount_kobo,
           novac_payload = p_payload
     where id = pay.id;
    return 'FLAGGED';
  end if;
  select * into w from wallets where owner_kind = 'user' and owner_id = pay.user_id for update;
  update payments
     set status = 'successful', verified_at = now(), novac_domain = p_domain,
         channel = coalesce(p_channel, channel), novac_payload = p_payload,
         flagged = (w.balance_kobo + w.held_kobo + pay.amount_kobo) > app_setting('max_wallet_kobo'),
         flag_reason = case when (w.balance_kobo + w.held_kobo + pay.amount_kobo) > app_setting('max_wallet_kobo')
                            then 'credited above wallet cap' end
   where id = pay.id;
  insert into wallet_ledger (wallet_id, amount_kobo, kind, payment_id)
    values (w.id, pay.amount_kobo, 'topup', pay.id);
  update wallets set balance_kobo = balance_kobo + pay.amount_kobo where id = w.id;
  return 'CREDITED';
end $$;

create function tx_json(t transactions) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'transaction_id', t.id, 'receipt_no', t.receipt_no, 'amount_kobo', t.amount_kobo,
    'fee_kobo', t.fee_kobo, 'payee_id', t.payee_id,
    'trip_id', (select tr.transaction_id from trips tr where tr.transaction_id = t.id))
$$;

-- THE one payment path for buses and merchants. Atomic: validate, lock, debit, credit, record.
create function pay_payee(
  p_user uuid, p_code text, p_amount_kobo bigint, p_charge_id uuid, p_note text, p_idem text
) returns jsonb language plpgsql as $$
declare
  v_existing transactions%rowtype; pe payees%rowtype; ch charges%rowtype;
  v_amount bigint; v_fee bigint; v_daily bigint; v_balance bigint;
  v_payer_w uuid; v_plat uuid; v_lock uuid[]; v_tx transactions%rowtype; v_kind text;
begin
  select * into v_existing from transactions where idempotency_key = p_idem;
  if found then
    if v_existing.payer_user <> p_user then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return tx_json(v_existing) || jsonb_build_object('replay', true);
  end if;

  select * into pe from payees where code = p_code;
  if not found or pe.state <> 'active' then raise exception 'PAYEE_UNAVAILABLE'; end if;
  if pe.owner_id is not null and pe.owner_id = p_user then raise exception 'SELF_PAYMENT'; end if;

  if pe.fare_kobo is not null then
    v_amount := pe.fare_kobo;                                  -- server decides bus fares
  elsif p_charge_id is not null then
    select * into ch from charges where id = p_charge_id for update;
    if not found or ch.payee_id <> pe.id then raise exception 'CHARGE_INVALID'; end if;
    if ch.status <> 'open' then raise exception 'CHARGE_USED'; end if;
    if ch.expires_at < now() then raise exception 'CHARGE_EXPIRED'; end if;
    v_amount := ch.amount_kobo;
  else
    v_amount := p_amount_kobo;
    if v_amount is null or v_amount < app_setting('min_tx_kobo') or v_amount > app_setting('max_tx_kobo') then
      raise exception 'AMOUNT_OUT_OF_RANGE';
    end if;
  end if;

  select coalesce(sum(amount_kobo), 0) into v_daily from transactions
   where payer_user = p_user and kind in ('fare','purchase')
     and created_at >= (date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos');
  if v_daily + v_amount > app_setting('max_daily_spend_kobo') then raise exception 'DAILY_LIMIT'; end if;

  select id into v_payer_w from wallets where owner_kind = 'user' and owner_id = p_user;
  if v_payer_w is null then raise exception 'NO_WALLET'; end if;
  v_fee := (v_amount * pe.fee_bps) / 10000;
  v_lock := array[v_payer_w, pe.wallet_id];
  if v_fee > 0 then
    select id into v_plat from wallets where owner_kind = 'platform';
    v_lock := v_lock || v_plat;
  end if;
  -- lock in a fixed (id) order so opposite-direction payments can never deadlock
  perform 1 from wallets where id = any(v_lock) order by id for update;

  select balance_kobo into v_balance from wallets where id = v_payer_w;
  if v_balance < v_amount then
    raise exception 'INSUFFICIENT_FUNDS' using detail = (v_amount - v_balance)::text;
  end if;

  v_kind := case when pe.kind = 'transport' then 'fare' else 'purchase' end;
  insert into transactions (kind, payer_user, payee_id, amount_kobo, fee_kobo, note, receipt_no, charge_id, idempotency_key)
    values (v_kind, p_user, pe.id, v_amount, v_fee, nullif(left(p_note, 80), ''),
            'OP' || nextval('receipt_seq'), p_charge_id, p_idem)
    returning * into v_tx;

  insert into wallet_ledger (wallet_id, amount_kobo, kind, transaction_id) values (v_payer_w, -v_amount, v_kind, v_tx.id);
  insert into wallet_ledger (wallet_id, amount_kobo, kind, transaction_id) values (pe.wallet_id, v_amount - v_fee, v_kind, v_tx.id);
  update wallets set balance_kobo = balance_kobo - v_amount where id = v_payer_w;
  update wallets set balance_kobo = balance_kobo + (v_amount - v_fee) where id = pe.wallet_id;
  if v_fee > 0 then
    insert into wallet_ledger (wallet_id, amount_kobo, kind, transaction_id) values (v_plat, v_fee, 'fee', v_tx.id);
    update wallets set balance_kobo = balance_kobo + v_fee where id = v_plat;
  end if;

  if p_charge_id is not null and pe.fare_kobo is null then
    update charges set status = 'paid', paid_by = p_user, transaction_id = v_tx.id where id = p_charge_id;
  end if;

  if pe.kind = 'transport' then
    insert into trips (transaction_id, bus_id, pass_secret, expires_at)
      values (v_tx.id, pe.id, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
              now() + interval '15 minutes');
  end if;

  return tx_json(v_tx) || jsonb_build_object('replay', false);
end $$;

-- Admin reversal: moves the money back from the seller to the student.
create function reverse_transaction(p_tx uuid, p_admin uuid, p_reason text) returns uuid
language plpgsql as $$
declare
  t transactions%rowtype; pe payees%rowtype; v_payer_w uuid; v_plat uuid; v_lock uuid[];
  v_net bigint; v_rev uuid;
begin
  select * into t from transactions where id = p_tx for update;
  if not found then raise exception 'TX_NOT_FOUND'; end if;
  if t.kind not in ('fare','purchase') then raise exception 'NOT_REVERSIBLE'; end if;
  if exists (select 1 from transactions where reverses = p_tx) then raise exception 'ALREADY_REVERSED'; end if;

  select * into pe from payees where id = t.payee_id;
  select id into v_payer_w from wallets where owner_kind = 'user' and owner_id = t.payer_user;
  v_net := t.amount_kobo - t.fee_kobo;
  v_lock := array[v_payer_w, pe.wallet_id];
  if t.fee_kobo > 0 then
    select id into v_plat from wallets where owner_kind = 'platform';
    v_lock := v_lock || v_plat;
  end if;
  perform 1 from wallets where id = any(v_lock) order by id for update;

  if (select balance_kobo from wallets where id = pe.wallet_id) < v_net then raise exception 'PAYEE_INSUFFICIENT'; end if;
  if t.fee_kobo > 0 and (select balance_kobo from wallets where id = v_plat) < t.fee_kobo then
    raise exception 'PLATFORM_INSUFFICIENT';
  end if;

  insert into transactions (kind, payer_user, payee_id, amount_kobo, fee_kobo, note, receipt_no, reverses, idempotency_key)
    values ('reversal', t.payer_user, t.payee_id, t.amount_kobo, t.fee_kobo, left(p_reason, 80),
            'OP' || nextval('receipt_seq'), p_tx, 'reversal:' || p_tx)
    returning id into v_rev;
  insert into wallet_ledger (wallet_id, amount_kobo, kind, transaction_id) values (v_payer_w, t.amount_kobo, 'reversal', v_rev);
  insert into wallet_ledger (wallet_id, amount_kobo, kind, transaction_id) values (pe.wallet_id, -v_net, 'reversal', v_rev);
  update wallets set balance_kobo = balance_kobo + t.amount_kobo where id = v_payer_w;
  update wallets set balance_kobo = balance_kobo - v_net where id = pe.wallet_id;
  if t.fee_kobo > 0 then
    insert into wallet_ledger (wallet_id, amount_kobo, kind, transaction_id) values (v_plat, -t.fee_kobo, 'reversal', v_rev);
    update wallets set balance_kobo = balance_kobo - t.fee_kobo where id = v_plat;
  end if;
  -- a reversed bus fare must not leave a usable pass behind
  update trips set expires_at = least(expires_at, now()) where transaction_id = p_tx;
  update problem_reports set status = 'resolved' where transaction_id = p_tx and status = 'open';
  insert into audit_log (actor, action, target, detail)
    values (p_admin, 'reverse_transaction', p_tx::text, jsonb_build_object('reason', p_reason, 'reversal', v_rev));
  return v_rev;
end $$;

create function request_settlement(p_payee uuid, p_amount_kobo bigint) returns uuid
language plpgsql as $$
declare pe payees%rowtype; w wallets%rowtype; v_id uuid;
begin
  select * into pe from payees where id = p_payee for update;
  if not found or pe.state <> 'active' then raise exception 'PAYEE_UNAVAILABLE'; end if;
  if pe.bank_account is null or pe.bank_code is null then raise exception 'BANK_REQUIRED'; end if;
  if pe.approved_at is null or pe.approved_at > now() - make_interval(hours => app_setting('settlement_min_age_hours')::int) then
    raise exception 'SETTLEMENT_TOO_EARLY';
  end if;
  if p_amount_kobo < app_setting('min_settlement_kobo') then raise exception 'AMOUNT_OUT_OF_RANGE'; end if;
  select * into w from wallets where id = pe.wallet_id for update;
  if w.balance_kobo < p_amount_kobo then raise exception 'INSUFFICIENT_FUNDS'; end if;
  update wallets set balance_kobo = balance_kobo - p_amount_kobo, held_kobo = held_kobo + p_amount_kobo where id = w.id;
  insert into settlements (payee_id, amount_kobo, bank_snapshot)
    values (p_payee, p_amount_kobo, jsonb_build_object(
      'bank_code', pe.bank_code, 'bank_name', pe.bank_name,
      'account_number', pe.bank_account, 'account_name', pe.bank_account_name))
    returning id into v_id;
  return v_id;
end $$;

-- Settlement states: requested -> (processing ->) paid | rejected
create function start_settlement(p_id uuid, p_ref text) returns void language plpgsql as $$
declare s settlements%rowtype;
begin
  select * into s from settlements where id = p_id for update;
  if not found then raise exception 'SETTLEMENT_NOT_FOUND'; end if;
  if s.status <> 'requested' then raise exception 'SETTLEMENT_STATE'; end if;
  update settlements set status = 'processing', transfer_ref = p_ref where id = p_id;
end $$;

create function finish_settlement(p_id uuid, p_ref text, p_admin uuid) returns void language plpgsql as $$
declare s settlements%rowtype; pe payees%rowtype;
begin
  select * into s from settlements where id = p_id for update;
  if not found then raise exception 'SETTLEMENT_NOT_FOUND'; end if;
  if s.status not in ('requested','processing') then raise exception 'SETTLEMENT_STATE'; end if;
  select * into pe from payees where id = s.payee_id;
  perform 1 from wallets where id = pe.wallet_id for update;
  update wallets set held_kobo = held_kobo - s.amount_kobo where id = pe.wallet_id;
  insert into wallet_ledger (wallet_id, amount_kobo, kind, settlement_id)
    values (pe.wallet_id, -s.amount_kobo, 'settlement', s.id);
  update settlements set status = 'paid', paid_at = now(), paid_by = p_admin,
         transfer_ref = coalesce(p_ref, transfer_ref) where id = p_id;
  insert into audit_log (actor, action, target, detail)
    values (p_admin, 'settlement_paid', p_id::text, jsonb_build_object('ref', p_ref, 'amount_kobo', s.amount_kobo));
end $$;

create function release_settlement(p_id uuid, p_admin uuid, p_reason text) returns void language plpgsql as $$
declare s settlements%rowtype; pe payees%rowtype;
begin
  select * into s from settlements where id = p_id for update;
  if not found then raise exception 'SETTLEMENT_NOT_FOUND'; end if;
  if s.status not in ('requested','processing') then raise exception 'SETTLEMENT_STATE'; end if;
  select * into pe from payees where id = s.payee_id;
  perform 1 from wallets where id = pe.wallet_id for update;
  update wallets set held_kobo = held_kobo - s.amount_kobo, balance_kobo = balance_kobo + s.amount_kobo
   where id = pe.wallet_id;
  update settlements set status = 'rejected', reject_reason = left(p_reason, 200) where id = p_id;
  insert into audit_log (actor, action, target, detail)
    values (p_admin, 'settlement_rejected', p_id::text, jsonb_build_object('reason', p_reason));
end $$;

-- Fixed-window rate limiter. Returns true while under the limit.
create function rate_hit(p_key text, p_window_seconds int, p_limit int) returns boolean
language plpgsql as $$
declare v_start timestamptz; v_hits int;
begin
  v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into rate_limits (key, window_start, hits) values (p_key, v_start, 1)
    on conflict (key, window_start) do update set hits = rate_limits.hits + 1
    returning hits into v_hits;
  if random() < 0.01 then delete from rate_limits where window_start < now() - interval '2 hours'; end if;
  return v_hits <= p_limit;
end $$;

-- Books must always balance. Everything below should be zero / equal.
create view reconcile as
select
  (select coalesce(sum(amount_kobo), 0) from payments where status = 'successful')::bigint as topups_kobo,
  (select coalesce(sum(amount_kobo), 0) from settlements where status = 'paid')::bigint as settled_kobo,
  (select coalesce(sum(balance_kobo + held_kobo), 0) from wallets)::bigint as wallets_kobo,
  (select coalesce(sum(amount_kobo), 0) from wallet_ledger)::bigint as ledger_kobo,
  (select count(*) from (
     select 1 from wallet_ledger where transaction_id is not null
      group by transaction_id having sum(amount_kobo) <> 0) x)::bigint as unbalanced_transactions,
  (select count(*) from wallets w
    where w.balance_kobo + w.held_kobo <>
          (select coalesce(sum(l.amount_kobo), 0) from wallet_ledger l where l.wallet_id = w.id))::bigint as wallet_mismatches;
