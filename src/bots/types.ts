import type { BotId, BotSnapshot, Candle, IndicatorPoint } from '../types/market';

export interface TradingBot {
  readonly id: BotId;
  readonly name: string;
  readonly strategySummary: string;
  onDay(
    candle: Candle,
    indicator: IndicatorPoint,
    frictionEnabled: boolean
  ): void;
  getSnapshot(): BotSnapshot;
  reset(): void;
}
