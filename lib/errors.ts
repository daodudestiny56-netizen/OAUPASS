export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** Database exceptions raised by our SQL functions, mapped to friendly API errors. */
const DB_ERRORS: Record<string, [number, string]> = {
  PAYMENT_NOT_FOUND: [404, "We couldn't find that payment."],
  PAYEE_UNAVAILABLE: [404, "This place isn't accepting OAU Pass payments right now."],
  SELF_PAYMENT: [400, "You can't pay your own shop."],
  CHARGE_INVALID: [404, "This payment request isn't valid."],
  CHARGE_USED: [409, "This payment request has already been paid."],
  CHARGE_EXPIRED: [410, "This payment request has expired. Ask the seller for a new one."],
  AMOUNT_OUT_OF_RANGE: [400, "That amount is outside the allowed range."],
  DAILY_LIMIT: [429, "You've reached today's spending limit."],
  NO_WALLET: [409, "Your wallet isn't set up yet. Finish onboarding first."],
  INSUFFICIENT_FUNDS: [402, "Not enough balance. Top up and try again."],
  IDEMPOTENCY_CONFLICT: [409, "That request key was already used."],
  TX_NOT_FOUND: [404, "Transaction not found."],
  NOT_REVERSIBLE: [400, "This transaction can't be reversed."],
  ALREADY_REVERSED: [409, "This transaction was already reversed."],
  PAYEE_INSUFFICIENT: [409, "The seller no longer has enough balance to reverse this."],
  PLATFORM_INSUFFICIENT: [409, "The platform balance can't cover the fee reversal."],
  BANK_REQUIRED: [400, "Add your bank account details before withdrawing."],
  BANK_CHANGED_RECENTLY: [403, "You changed your bank details recently. For your safety, withdrawals resume 24 hours after a change."],
  SETTLEMENT_TOO_EARLY: [403, "New sellers can withdraw 24 hours after approval."],
  SETTLEMENT_NOT_FOUND: [404, "Settlement not found."],
  SETTLEMENT_STATE: [409, "This settlement can't be changed any more."],
};

export function mapDbError(e: unknown): AppError | null {
  const msg = e instanceof Error ? e.message : "";
  const code = msg.split(/\s/)[0];
  const hit = DB_ERRORS[code];
  if (!hit) return null;
  const detail = (e as { detail?: string }).detail;
  return new AppError(hit[0], code, hit[1], detail ? { detail } : undefined);
}
