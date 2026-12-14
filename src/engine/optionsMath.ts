import type { OptionType } from '../types/market';

export const CONTRACT_MULTIPLIER = 100;
const RISK_FREE_RATE = 0.04;
const DEFAULT_IV = 0.32;

/**
 * Standard normal CDF approximation (Abramowitz & Stegun).
 */
function normalCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp((-x * x) / 2);
  const prob =
    d *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - prob : prob;
}

/**
 * Black-Scholes option price per share.
 * @param spot Current underlying close price
 * @param strike Option strike price
 * @param daysToExpiry Trading days remaining until expiration
 * @param optionType 'call' | 'put'
 * @param iv Annualized implied volatility (default 0.32)
 */
export function priceOption(
  spot: number,
  strike: number,
  daysToExpiry: number,
  optionType: OptionType,
  iv = DEFAULT_IV
): number {
  if (spot <= 0 || strike <= 0) return 0;

  // At or past expiration: intrinsic value only
  if (daysToExpiry <= 0) {
    const intrinsic =
      optionType === 'call' ? Math.max(0, spot - strike) : Math.max(0, strike - spot);
    return Number(intrinsic.toFixed(2));
  }

  const T = daysToExpiry / 252;
  const sqrtT = Math.sqrt(T);
  const d1 =
    (Math.log(spot / strike) + (RISK_FREE_RATE + 0.5 * iv * iv) * T) / (iv * sqrtT);
  const d2 = d1 - iv * sqrtT;

  let price: number;
  if (optionType === 'call') {
    price = spot * normalCdf(d1) - strike * Math.exp(-RISK_FREE_RATE * T) * normalCdf(d2);
  } else {
    price =
      strike * Math.exp(-RISK_FREE_RATE * T) * normalCdf(-d2) - spot * normalCdf(-d1);
  }

  return Number(Math.max(0.01, price).toFixed(2));
}
