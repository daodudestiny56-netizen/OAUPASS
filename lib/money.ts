// All money is integer kobo (₦1 = 100 kobo). Never use floats for money.

export const KOBO_PER_NAIRA = 100;

export function nairaToKobo(naira: number): number {
  if (!Number.isFinite(naira)) throw new Error("Invalid amount");
  return Math.round(naira * KOBO_PER_NAIRA);
}

export function koboToNaira(kobo: number): number {
  return kobo / KOBO_PER_NAIRA;
}

export function formatNaira(kobo: number): string {
  const naira = kobo / KOBO_PER_NAIRA;
  const hasKobo = kobo % KOBO_PER_NAIRA !== 0;
  return (
    "₦" +
    naira.toLocaleString("en-NG", {
      minimumFractionDigits: hasKobo ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

/** Platform fee in basis points (100 bps = 1%), rounded down. */
export function feeKobo(amountKobo: number, feeBps: number): number {
  return Math.floor((amountKobo * feeBps) / 10000);
}

/** The ONE place where Novac's amount unit is handled. A day-1 test checkout decides this. */
export type NovacUnit = "naira" | "kobo";
export const NOVAC_AMOUNT_UNIT: NovacUnit = "naira"; // TODO: confirm by test checkout (PRD §20 Q1)

export function toNovacAmount(kobo: number): number {
  return NOVAC_AMOUNT_UNIT === "naira" ? kobo / KOBO_PER_NAIRA : kobo;
}

export function fromNovacAmount(amount: number): number {
  return NOVAC_AMOUNT_UNIT === "naira" ? Math.round(amount * KOBO_PER_NAIRA) : Math.round(amount);
}
