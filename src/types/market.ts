export type RegimeId = 'bubble_crash' | 'credit_crisis' | 'v_recovery' | 'inflation_chop';

export interface Candle {
  dayIndex: number; // 0..499
  time: string;     // Anonymized sequential YYYY-MM-DD (business days) for lightweight-charts
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  bondClose: number;    // 10Y Treasury Total Return Index (Day 0 = 100.00)
  bondYieldPct: number; // 10Y Treasury Yield % (e.g. 4.25)
}

export interface IndicatorPoint {
  dayIndex: number;
  sma20: number | null;
  sma50: number | null;
  rsi14: number | null;
  drawdownPct: number; // 0 to -100 relative to running peak close
}

export type NewsCategory = 'macro' | 'central_bank' | 'earnings' | 'credit' | 'sentiment';
export type NewsSentiment = 'bullish' | 'bearish' | 'neutral';

export interface NewsEvent {
  dayIndex: number;
  headline: string;
  category: NewsCategory;
  sentiment: NewsSentiment;
  impactSummary: string;
  isShock?: boolean;
  shockPct?: number;
}

export type ForecastRating = 'Strong Buy' | 'Outperform' | 'Hold' | 'Underperform' | 'Sell';

export interface CompanyHalfYearForecast {
  ticker: string;
  companyName: string;
  sector: string;
  revenueGrowthEst: string;
  epsEst: string;
  targetMovePct: string;
  rating: ForecastRating;
  note: string;
}

export interface MarketHalfYearEstimate {
  periodLabel: string;
  startDay: number;
  endDay: number;
  consensusTargetLow: number;
  consensusTargetHigh: number;
  impliedReturnPct: string;
  epsGrowthEst: string;
  volatilityOutlook: string;
  streetBias: 'Bullish' | 'Cautious' | 'Bearish' | 'Neutral' | 'Divided';
  macroPrediction: string;
  keyRisk: string;
  companyForecasts: CompanyHalfYearForecast[];
}

export interface ScenarioData {
  id: RegimeId;
  mysteryCodename: string;
  realTitle: string;
  historicalAnalog: string;
  actualTicker: string;
  actualDateRange: string;
  description: string;
  candles: Candle[];
  indicators: IndicatorPoint[];
  newsEvents: NewsEvent[];
  halfYearForecasts: MarketHalfYearEstimate[];
}

export type OrderType = 'market' | 'limit' | 'stop_loss';
export type OrderSide = 'buy' | 'sell';
export type OptionType = 'call' | 'put';

export interface OptionPosition {
  id: string;
  optionType: OptionType;
  strike: number;
  expiryDay: number;
  contracts: number; // Each contract = 100 shares
  entryPrice: number; // Premium per share
  openedDay: number;
}

export interface Order {
  id: string;
  side: OrderSide;
  type: OrderType;
  shares: number;
  triggerPrice?: number;
  placedDay: number;
  status: 'pending' | 'filled' | 'cancelled';
}

export interface TradeFill {
  id: string;
  orderId: string;
  dayIndex: number;
  side: OrderSide;
  type: OrderType;
  shares: number;
  executionPrice: number;
  fee: number;
  realizedPnL: number;
  gapFill: boolean;
  asset?: 'equity' | 'bond';
  isRebalance?: boolean;
  rationale?: string;
}

export interface TargetAllocation {
  equityPct: number;
  bondPct: number;
  cashPct: number;
}

export interface PortfolioState {
  cash: number;
  shares: number;
  avgCostBasis: number;
  bondShares: number;
  bondAvgCostBasis: number;
  targetAllocation?: TargetAllocation;
  equity: number;
  totalFeesPaid: number;
  realizedPnL: number;
  unrealizedPnL: number;
  equityCurve: number[];
  trades: TradeFill[];
  pendingOrders: Order[];
  options: OptionPosition[];
}

export type BotId = 'buy_and_hold' | 'dca' | 'trend_follower' | 'balanced_60_40';

export interface BotSnapshot {
  id: BotId;
  name: string;
  strategySummary: string;
  portfolio: PortfolioState;
  latestRationale: string;
}

export interface PerformanceMetrics {
  totalReturnPct: number;
  cagrPct: number;
  annualizedVolPct: number;
  maxDrawdownPct: number;
  winRatePct: number | null;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  tradeCount: number;
  totalFeesPaid: number;
  turnoverRatio: number;
}

export type BiasType = 'fomo_chasing' | 'panic_capitulation' | 'overtrading_drag';

export interface BiasFinding {
  type: BiasType;
  label: string;
  severity: 'low' | 'moderate' | 'high';
  score: number; // 0..100
  flaggedDays: number[];
  explanation: string;
}

export interface DebriefReport {
  regime: ScenarioData;
  playerMetrics: PerformanceMetrics;
  botMetrics: Record<BotId, PerformanceMetrics>;
  biases: BiasFinding[];
  coachingSummary: [string, string, string];
}

export type CoachTopic = 'sma' | 'rsi' | 'drawdown' | 'market' | 'limit' | 'stop_loss' | 'allocation';
