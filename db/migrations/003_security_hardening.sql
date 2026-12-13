-- Security hardening found in the security review.

-- 1) New settings: money only becomes withdrawable after a hold (so a reversal can still claw it back),
--    and withdrawals pause after a bank-account change (so a hijacked session can't redirect payouts).
insert into settings (key, value) values
  ('sale_hold_hours', 24),
  ('bank_change_hold_hours', 24)
on conflict (key) do nothing;

alter table payees add column bank_changed_at timestamptz;

-- audit_log must be tamper-evident, like the ledger
create trigger audit_log_append_only before update or delete on audit_log
  for each row execute function forbid_mutation();

-- 2) What a payee may actually withdraw: balance minus net sales still inside the hold window.
create or replace function payee_withdrawable(p_payee uuid) returns bigint language sql stable as $$
  select greatest(0, w.balance_kobo - coalesce((
    select sum(case when t.kind = 'reversal' then -(t.amount_kobo - t.fee_kobo) else t.amount_kobo - t.fee_kobo end)
      from transactions t
     where t.payee_id = p_payee
       and t.created_at > now() - make_interval(hours => app_setting('sale_hold_hours')::int)
  ), 0))
  from payees p join wallets w on w.id = p.wallet_id
  where p.id = p_payee
$$;

create or replace function request_settlement(p_payee uuid, p_amount_kobo bigint) returns uuid
language plpgsql as $$
declare pe payees%rowtype; w wallets%rowtype; v_id uuid;
begin
  select * into pe from payees where id = p_payee for update;
  if not found or pe.state <> 'active' then raise exception 'PAYEE_UNAVAILABLE'; end if;
  if pe.bank_account is null or pe.bank_code is null then raise exception 'BANK_REQUIRED'; end if;
  if pe.approved_at is null or pe.approved_at > now() - make_interval(hours => app_setting('settlement_min_age_hours')::int) then
    raise exception 'SETTLEMENT_TOO_EARLY';
  end if;
  if pe.bank_changed_at is not null
     and pe.bank_changed_at > now() - make_interval(hours => app_setting('bank_change_hold_hours')::int) then
    raise exception 'BANK_CHANGED_RECENTLY';
  end if;
  if p_amount_kobo < app_setting('min_settlement_kobo') then raise exception 'AMOUNT_OUT_OF_RANGE'; end if;
  select * into w from wallets where id = pe.wallet_id for update;
  if payee_withdrawable(p_payee) < p_amount_kobo then raise exception 'INSUFFICIENT_FUNDS'; end if;
  update wallets set balance_kobo = balance_kobo - p_amount_kobo, held_kobo = held_kobo + p_amount_kobo where id = w.id;
  insert into settlements (payee_id, amount_kobo, bank_snapshot)
    values (p_payee, p_amount_kobo, jsonb_build_object(
      'bank_code', pe.bank_code, 'bank_name', pe.bank_name,
      'account_number', pe.bank_account, 'account_name', pe.bank_account_name))
    returning id into v_id;
  return v_id;
end $$;

-- 3) pay_payee: the daily limit is now checked AFTER the payer's wallet is locked (concurrent payments could
--    each pass it before), a replayed key must match the payee, and a concurrent retry of the same key
--    returns the original transaction instead of an error.
create or replace function pay_payee(
  p_user uuid, p_code text, p_amount_kobo bigint, p_charge_id uuid, p_note text, p_idem text
) returns jsonb language plpgsql as $$
declare
  v_existing transactions%rowtype; pe payees%rowtype; ch charges%rowtype;
  v_amount bigint; v_fee bigint; v_daily bigint; v_balance bigint;
  v_payer_w uuid; v_plat uuid; v_lock uuid[]; v_tx transactions%rowtype; v_kind text;
begin
  select * into pe from payees where code = p_code;

  select * into v_existing from transactions where idempotency_key = p_idem;
  if found then
    if v_existing.payer_user <> p_user or (pe.id is not null and v_existing.payee_id <> pe.id) then
      raise exception 'IDEMPOTENCY_CONFLICT';
    end if;
    return tx_json(v_existing) || jsonb_build_object('replay', true);
  end if;

  if pe.id is null or pe.state <> 'active' then raise exception 'PAYEE_UNAVAILABLE'; end if;
  if pe.owner_id is not null and pe.owner_id = p_user then raise exception 'SELF_PAYMENT'; end if;

  if pe.fare_kobo is not null then
    v_amount := pe.fare_kobo;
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

  select id into v_payer_w from wallets where owner_kind = 'user' and owner_id = p_user;
  if v_payer_w is null then raise exception 'NO_WALLET'; end if;
  v_fee := (v_amount * pe.fee_bps) / 10000;
  v_lock := array[v_payer_w, pe.wallet_id];
  if v_fee > 0 then
    select id into v_plat from wallets where owner_kind = 'platform';
    v_lock := v_lock || v_plat;
  end if;
  perform 1 from wallets where id = any(v_lock) order by id for update;

  -- a concurrent request with the same key may have finished while we waited for the lock
  select * into v_existing from transactions where idempotency_key = p_idem;
  if found then
    if v_existing.payer_user <> p_user or v_existing.payee_id <> pe.id then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return tx_json(v_existing) || jsonb_build_object('replay', true);
  end if;

  select coalesce(sum(amount_kobo), 0) into v_daily from transactions
   where payer_user = p_user and kind in ('fare','purchase')
     and created_at >= (date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos');
  if v_daily + v_amount > app_setting('max_daily_spend_kobo') then raise exception 'DAILY_LIMIT'; end if;

  select balance_kobo into v_balance from wallets where id = v_payer_w;
  if v_balance < v_amount then
    raise exception 'INSUFFICIENT_FUNDS' using detail = (v_amount - v_balance)::text;
  end if;

  v_kind := case when pe.kind = 'transport' then 'fare' else 'purchase' end;
  begin
    insert into transactions (kind, payer_user, payee_id, amount_kobo, fee_kobo, note, receipt_no, charge_id, idempotency_key)
      values (v_kind, p_user, pe.id, v_amount, v_fee, nullif(left(p_note, 80), ''),
              'OP' || nextval('receipt_seq'), p_charge_id, p_idem)
      returning * into v_tx;
  exception when unique_violation then
    select * into v_existing from transactions where idempotency_key = p_idem;
    if found and v_existing.payer_user = p_user then
      return tx_json(v_existing) || jsonb_build_object('replay', true);
    end if;
    raise;
  end;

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
