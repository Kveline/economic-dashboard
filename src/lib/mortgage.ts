/** Monthly repayment on a 30-year principal-and-interest loan. */
export function monthly(loan: number, annualRate: number): number {
  const r = annualRate / 100 / 12;
  const n = 360;
  return r === 0 ? loan / n : (loan * r) / (1 - Math.pow(1 + r, -n));
}

/** Variable home-loan rates sit roughly this many points above the cash rate (a rough guide). */
export const MORTGAGE_MARGIN = 2.6;
