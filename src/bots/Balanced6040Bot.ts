import {
  createInitialPortfolio,
  markToMarket,
  rebalancePortfolio,
  STARTING_CASH,
} from '../engine/portfolioMath';
import type { BotSnapshot, Candle, IndicatorPoint, PortfolioState } from '../types/market';
import type { TradingBot } from './types';

const TARGET_60_40 = { equityPct: 60, bondPct: 40, cashPct: 0 };
const REBALANCE_INTERVAL_DAYS = 63; // Quarterly (~3 months)

export class Balanced6040Bot implements TradingBot {
  readonly id = 'balanced_60_40' as const;
  readonly name = '60/40 Balanced';
  readonly strategySummary =
    'Splits capital 60% Equities / 40% 10-Year Treasuries and rebalances quarterly (every 63d).';

  private portfolio: PortfolioState = createInitialPortfolio(STARTING_CASH);
  private latestRationale = 'Waiting for Day 1 initial 60/40 allocation.';
  private seq = 0;

  reset(): void {
    this.portfolio = createInitialPortfolio(STARTING_CASH);
    this.latestRationale = 'Waiting for Day 1 initial 60/40 allocation.';
    this.seq = 0;
  }

  onDay(candle: Candle, _indicator: IndicatorPoint, frictionEnabled: boolean): void {
    const isInitial = candle.dayIndex === 0;
    const isQuarterly = candle.dayIndex > 0 && candle.dayIndex % REBALANCE_INTERVAL_DAYS === 0;

    if (isInitial || isQuarterly) {
      const totalVal =
        this.portfolio.cash +
        this.portfolio.shares * candle.close +
        this.portfolio.bondShares * candle.bondClose;
      const curEqPct = totalVal > 0 ? ((this.portfolio.shares * candle.close) / totalVal) * 100 : 0;

      const rationale = isInitial
        ? `Day 1 institutional split: 60% Equities ($${candle.close.toFixed(2)}) / 40% 10Y Bonds ($${candle.bondClose.toFixed(2)}).`
        : `Quarterly rebalance (63d): Equity weight drifted to ${curEqPct.toFixed(1)}% -> reset to 60/40.`;

      rebalancePortfolio({
        portfolio: this.portfolio,
        dayIndex: candle.dayIndex,
        equityPrice: candle.close,
        bondPrice: candle.bondClose,
        target: TARGET_60_40,
        frictionEnabled,
        orderIdPrefix: `6040-${++this.seq}`,
        rationale,
      });
      this.latestRationale = rationale;
    } else {
      const totalVal = Math.max(1, this.portfolio.equity);
      const eqPct = ((this.portfolio.shares * candle.close) / totalVal) * 100;
      const bdPct = ((this.portfolio.bondShares * candle.bondClose) / totalVal) * 100;
      this.latestRationale = `Holding ${eqPct.toFixed(1)}% Eq / ${bdPct.toFixed(1)}% 10Y Bond (next rebalance Day ${
        Math.ceil((candle.dayIndex + 1) / REBALANCE_INTERVAL_DAYS) * REBALANCE_INTERVAL_DAYS + 1
      }).`;
    }

    markToMarket(this.portfolio, candle.close, true, candle.dayIndex, candle.bondClose);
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
