import type { Candle, IndicatorPoint } from '../types/market';

/**
 * Computes SMA(20), SMA(50), Wilder's RSI(14), and running peak drawdown
 * for an array of daily OHLCV candles.
 */
export function computeIndicators(candles: Candle[]): IndicatorPoint[] {
  const result: IndicatorPoint[] = [];
  if (candles.length === 0) return result;

  let runningPeak = candles[0].close;
  let sum20 = 0;
  let sum50 = 0;

  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 0; i < candles.length; i++) {
    const close = candles[i].close;
    sum20 += close;
    if (i >= 20) sum20 -= candles[i - 20].close;

    sum50 += close;
    if (i >= 50) sum50 -= candles[i - 50].close;

    const sma20 = i >= 19 ? Number((sum20 / 20).toFixed(4)) : null;
    const sma50 = i >= 49 ? Number((sum50 / 50).toFixed(4)) : null;

    let rsi14: number | null = null;
    if (i > 0) {
      const change = close - candles[i - 1].close;
      const gain = change > 0 ? change : 0;
      const loss = change < 0 ? -change : 0;

      if (i <= 14) {
        avgGain += gain;
        avgLoss += loss;
        if (i === 14) {
          avgGain /= 14;
          avgLoss /= 14;
          rsi14 = computeRsiValue(avgGain, avgLoss);
        }
      } else {
        avgGain = (avgGain * 13 + gain) / 14;
        avgLoss = (avgLoss * 13 + loss) / 14;
        rsi14 = computeRsiValue(avgGain, avgLoss);
      }
    }

    if (close > runningPeak) {
      runningPeak = close;
    }
    const drawdownPct =
      runningPeak > 0 ? Number((((close - runningPeak) / runningPeak) * 100).toFixed(2)) : 0;

    result.push({
      dayIndex: candles[i].dayIndex,
      sma20,
      sma50,
      rsi14,
      drawdownPct,
    });
  }

  return result;
}

function computeRsiValue(avgGain: number, avgLoss: number): number {
  if (avgGain === 0 && avgLoss === 0) return 50;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(2));
}
