import type { BotSnapshot, Candle, IndicatorPoint, PortfolioState } from '../types/market';
import {
  applyFill,
  createInitialPortfolio,
  FRICTION_RATE,
  markToMarket,
  roundShares,
} from '../engine/portfolioMath';
import type { TradingBot } from './types';

const TRANCHE_DOLLARS = 4_000;
const INTERVAL_DAYS = 20;

export class DCABot implements TradingBot {
  readonly id = 'dca' as const;
  readonly name = 'DCA Bot';
  readonly strategySummary =
    'Invests a fixed $4,000 tranche every 20 trading days regardless of headlines.';

  private portfolio: PortfolioState = createInitialPortfolio();
  private latestRationale = 'Ready to deploy $4,000 every 20 trading days.';

  reset(): void {
    this.portfolio = createInitialPortfolio();
    this.latestRationale = 'Ready to deploy $4,000 every 20 trading days.';
  }

  onDay(candle: Candle, _indicator: IndicatorPoint, frictionEnabled: boolean): void {
    if (candle.dayIndex % INTERVAL_DAYS === 0 && this.portfolio.cash > 10) {
      const budget = Math.min(TRANCHE_DOLLARS, this.portfolio.cash);
      const feeRate = frictionEnabled ? FRICTION_RATE : 0;
      const shares = roundShares(budget / (candle.close * (1 + feeRate)));

      const fill = applyFill({
        portfolio: this.portfolio,
        orderId: `dca-d${candle.dayIndex}`,
        dayIndex: candle.dayIndex,
        side: 'buy',
        type: 'market',
        requestedShares: shares,
        executionPrice: candle.close,
        frictionEnabled,
        gapFill: false,
      });

      if (fill) {
        const rationale = `DCA tranche #${this.portfolio.trades.length}: Bought ${fill.shares.toFixed(2)} sh @ $${candle.close.toFixed(2)} (avg cost $${this.portfolio.avgCostBasis.toFixed(2)}).`;
        fill.rationale = rationale;
        this.latestRationale = rationale;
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
