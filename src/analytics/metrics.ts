import { STARTING_CASH } from '../engine/portfolioMath';
import type { PerformanceMetrics, PortfolioState } from '../types/market';

export function computePerformanceMetrics(
  portfolio: PortfolioState,
  startingCash = STARTING_CASH
): PerformanceMetrics {
  const curve = portfolio.equityCurve.length > 0 ? portfolio.equityCurve : [startingCash];
  const finalEquity = curve[curve.length - 1];
  const totalReturnPct = Number((((finalEquity - startingCash) / startingCash) * 100).toFixed(2));

  // Compound Annual Growth Rate (252 trading days/year)
  const tradingDays = Math.max(0, curve.length - 1);
  let cagrPct = 0;
  if (tradingDays >= 1 && startingCash > 0) {
    cagrPct =
      finalEquity <= 0
        ? -100
        : Number((((finalEquity / startingCash) ** (252 / tradingDays) - 1) * 100).toFixed(2));
  }

  // Max Drawdown % across equity curve
  let peak = curve[0];
  let maxDrawdownPct = 0;
  for (const eq of curve) {
    if (eq > peak) peak = eq;
    if (peak > 0) {
      const dd = ((eq - peak) / peak) * 100;
      if (dd < maxDrawdownPct) maxDrawdownPct = dd;
    }
  }

  // Win rate across closed sell fills (null when no closed sells exist)
  const sellTrades = portfolio.trades.filter((t) => t.side === 'sell');
  const winningSells = sellTrades.filter((t) => t.realizedPnL > 0).length;
  const winRatePct =
    sellTrades.length > 0
      ? Number(((winningSells / sellTrades.length) * 100).toFixed(1))
      : null;

  // Daily returns for Volatility, Sharpe Ratio, and Sortino Ratio (Rf = 0%)
  const dailyReturns: number[] = [];
  for (let i = 1; i < curve.length; i++) {
    const prev = curve[i - 1];
    if (prev > 0) {
      dailyReturns.push((curve[i] - prev) / prev);
    }
  }

  let annualizedVolPct = 0;
  let sharpeRatio: number | null = null;
  let sortinoRatio: number | null = null;

  if (dailyReturns.length >= 2) {
    const mean = dailyReturns.reduce((acc, r) => acc + r, 0) / dailyReturns.length;
    const variance =
      dailyReturns.reduce((acc, r) => acc + (r - mean) ** 2, 0) / (dailyReturns.length - 1);
    const std = Math.sqrt(variance);
    annualizedVolPct = Number((std * Math.sqrt(252) * 100).toFixed(2));

    if (std > 1e-9) {
      sharpeRatio = Number(((mean / std) * Math.sqrt(252)).toFixed(2));
    }

    const negativeReturns = dailyReturns.filter((r) => r < 0);
    if (negativeReturns.length >= 2) {
      const downsideSqSum = dailyReturns.reduce((acc, r) => acc + (r < 0 ? r * r : 0), 0);
      const downsideStd = Math.sqrt(downsideSqSum / dailyReturns.length);
      if (downsideStd > 1e-9) {
        sortinoRatio = Number(((mean / downsideStd) * Math.sqrt(252)).toFixed(2));
      }
    }
  }

  // Total traded notional / starting capital
  const totalNotional = portfolio.trades.reduce(
    (sum, t) => sum + t.shares * t.executionPrice,
    0
  );
  const turnoverRatio = Number((totalNotional / startingCash).toFixed(2));

  return {
    totalReturnPct,
    cagrPct,
    annualizedVolPct,
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
    winRatePct,
    sharpeRatio,
    sortinoRatio,
    tradeCount: portfolio.trades.length,
    totalFeesPaid: portfolio.totalFeesPaid,
    turnoverRatio,
  };
}
