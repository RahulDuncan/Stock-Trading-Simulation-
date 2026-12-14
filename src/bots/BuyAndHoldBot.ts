import type { BotSnapshot, Candle, IndicatorPoint, PortfolioState } from '../types/market';
import {
  applyFill,
  createInitialPortfolio,
  FRICTION_RATE,
  markToMarket,
  roundShares,
} from '../engine/portfolioMath';
import type { TradingBot } from './types';

export class BuyAndHoldBot implements TradingBot {
  readonly id = 'buy_and_hold' as const;
  readonly name = 'Buy & Hold';
  readonly strategySummary =
    'Invests 100% of capital on Day 1 and holds through every drawdown and rally.';

  private portfolio: PortfolioState = createInitialPortfolio();
  private latestRationale = 'Waiting for Day 1 market close.';

  reset(): void {
    this.portfolio = createInitialPortfolio();
    this.latestRationale = 'Waiting for Day 1 market close.';
  }

  onDay(candle: Candle, _indicator: IndicatorPoint, frictionEnabled: boolean): void {
    if (candle.dayIndex === 0 && this.portfolio.shares === 0 && this.portfolio.cash > 0) {
      const feeRate = frictionEnabled ? FRICTION_RATE : 0;
      const shares = roundShares(this.portfolio.cash / (candle.close * (1 + feeRate)));
      const fill = applyFill({
        portfolio: this.portfolio,
        orderId: 'bh-day0',
        dayIndex: candle.dayIndex,
        side: 'buy',
        type: 'market',
        requestedShares: shares,
        executionPrice: candle.close,
        frictionEnabled,
        gapFill: false,
        rationale: `Bought 100% on Day 1 at $${candle.close.toFixed(2)} to capture full market exposure.`,
      });
      if (fill) {
        this.latestRationale = fill.rationale!;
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
