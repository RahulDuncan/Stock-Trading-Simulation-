import type { BotSnapshot, Candle, IndicatorPoint, PortfolioState } from '../types/market';
import {
  applyFill,
  createInitialPortfolio,
  FRICTION_RATE,
  markToMarket,
  roundShares,
} from '../engine/portfolioMath';
import type { TradingBot } from './types';

export class TrendFollowingBot implements TradingBot {
  readonly id = 'trend_follower' as const;
  readonly name = 'Trend Bot';
  readonly strategySummary =
    'Buys when 20-SMA > 50-SMA & RSI < 65; exits to cash when 20-SMA < 50-SMA or RSI > 78.';

  private portfolio: PortfolioState = createInitialPortfolio();
  private latestRationale = 'Waiting for 50-day SMA warm-up before taking signals.';

  reset(): void {
    this.portfolio = createInitialPortfolio();
    this.latestRationale = 'Waiting for 50-day SMA warm-up before taking signals.';
  }

  onDay(candle: Candle, indicator: IndicatorPoint, frictionEnabled: boolean): void {
    const { sma20, sma50, rsi14 } = indicator;

    if (sma20 !== null && sma50 !== null && rsi14 !== null) {
      const feeRate = frictionEnabled ? FRICTION_RATE : 0;

      if (this.portfolio.shares === 0) {
        // Entry: Golden trend alignment with non-overheated RSI
        if (sma20 > sma50 && rsi14 < 65 && this.portfolio.cash > 10) {
          const shares = roundShares(this.portfolio.cash / (candle.close * (1 + feeRate)));
          const rationale = `Bought: 20-day SMA ($${sma20.toFixed(2)}) crossed above 50-day SMA ($${sma50.toFixed(2)}) while RSI (${rsi14.toFixed(1)}) < 65.`;
          const fill = applyFill({
            portfolio: this.portfolio,
            orderId: `trend-buy-d${candle.dayIndex}`,
            dayIndex: candle.dayIndex,
            side: 'buy',
            type: 'market',
            requestedShares: shares,
            executionPrice: candle.close,
            frictionEnabled,
            gapFill: false,
            rationale,
          });
          if (fill) {
            this.latestRationale = rationale;
          }
        }
      } else {
        // Exit: Trend breakdown or extreme overbought exhaustion
        const trendBroken = sma20 < sma50;
        const overbought = rsi14 > 78;
        if (trendBroken || overbought) {
          const reason = trendBroken
            ? `20-day SMA ($${sma20.toFixed(2)}) fell below 50-day SMA ($${sma50.toFixed(2)})`
            : `RSI (${rsi14.toFixed(1)}) spiked above 78 overbought threshold`;
          const rationale = `Sold: ${reason} — moved to cash @ $${candle.close.toFixed(2)}.`;
          const fill = applyFill({
            portfolio: this.portfolio,
            orderId: `trend-sell-d${candle.dayIndex}`,
            dayIndex: candle.dayIndex,
            side: 'sell',
            type: 'market',
            requestedShares: this.portfolio.shares,
            executionPrice: candle.close,
            frictionEnabled,
            gapFill: false,
            rationale,
          });
          if (fill) {
            this.latestRationale = rationale;
          }
        }
      }
    }

    markToMarket(this.portfolio, candle.close, true);
  }

  getSnapshot(): BotSnapshot {
    return {
      id: this.id,
      name: this.name,
      strategySummary: this.strategySummary,
      portfolio: this.portfolio,
      latestRationale: this.latestRationale,
    };
  }
}
