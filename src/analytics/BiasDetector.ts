import type {
  BiasFinding,
  BotId,
  DebriefReport,
  PerformanceMetrics,
  PortfolioState,
  ScenarioData,
} from '../types/market';
import { STARTING_CASH } from '../engine/portfolioMath';
import { computePerformanceMetrics } from './metrics';

export function analyzeBehaviorAndDebrief(
  scenario: ScenarioData,
  player: PortfolioState,
  botPortfolios: Record<BotId, PortfolioState>
): DebriefReport {
  const playerMetrics = computePerformanceMetrics(player);
  const botMetrics: Record<BotId, PerformanceMetrics> = {
    buy_and_hold: computePerformanceMetrics(botPortfolios.buy_and_hold),
    dca: computePerformanceMetrics(botPortfolios.dca),
    trend_follower: computePerformanceMetrics(botPortfolios.trend_follower),
    balanced_60_40: computePerformanceMetrics(botPortfolios.balanced_60_40),
  };

  const biases = detectBiases(scenario, player, playerMetrics, botMetrics.buy_and_hold);
  const coachingSummary = buildCoachingSummary(
    scenario,
    playerMetrics,
    botMetrics,
    biases
  );

  return {
    regime: scenario,
    playerMetrics,
    botMetrics,
    biases,
    coachingSummary,
  };
}

export function detectBiases(
  scenario: ScenarioData,
  player: PortfolioState,
  playerMetrics: PerformanceMetrics,
  buyHoldMetrics: PerformanceMetrics
): BiasFinding[] {
  const { candles, indicators } = scenario;

  // 1. FOMO Chasing: buying immediately after >5% multi-day surges
  const fomoDays: number[] = [];
  let fomoIntensity = 0;

  for (const trade of player.trades) {
    if (trade.side !== 'buy' || trade.asset === 'bond' || trade.isRebalance) continue;
    const d = trade.dayIndex;
    const lookbackIdx = Math.max(0, d - 5);
    const prevClose = candles[lookbackIdx]?.close ?? candles[d].close;
    const surgePct = prevClose > 0 ? ((candles[d].close - prevClose) / prevClose) * 100 : 0;
    const rsi = indicators[d]?.rsi14 ?? 50;

    if (surgePct > 5) {
      fomoDays.push(d);
      const rsiBonus = rsi > 65 ? 15 : 0;
      fomoIntensity += Math.min(45, surgePct * 3 + rsiBonus);
    }
  }

  const fomoScore = Math.min(100, Math.round(fomoIntensity));
  const fomoFinding: BiasFinding = {
    type: 'fomo_chasing',
    label: 'FOMO Chasing',
    severity: scoreToSeverity(fomoScore),
    score: fomoScore,
    flaggedDays: fomoDays,
    explanation:
      fomoDays.length > 0
        ? `Detected ${fomoDays.length} buy order${fomoDays.length > 1 ? 's' : ''} placed immediately after >5% 5-day surges (Day ${fomoDays.slice(0, 4).join(', ')}). Chasing vertical rallies often leaves you buying local tops.`
        : 'No FOMO chasing detected — you avoided buying into >5% multi-day parabolic spikes.',
  };

  // 2. Panic Capitulation: selling after >10% drawdown right before a 10-day rebound (>= +5%)
  const panicDays: number[] = [];
  let panicIntensity = 0;

  for (const trade of player.trades) {
    if (trade.side !== 'sell' || trade.asset === 'bond' || trade.isRebalance) continue;
    const d = trade.dayIndex;
    const dd = indicators[d]?.drawdownPct ?? 0;

    if (dd <= -10) {
      const endWindow = Math.min(candles.length - 1, d + 10);
      let maxFutureClose = candles[d].close;
      for (let k = d + 1; k <= endWindow; k++) {
        if (candles[k].close > maxFutureClose) maxFutureClose = candles[k].close;
      }
      const reboundPct = ((maxFutureClose - trade.executionPrice) / trade.executionPrice) * 100;
      if (reboundPct >= 5) {
        panicDays.push(d);
        panicIntensity += Math.min(50, Math.abs(dd) * 1.2 + reboundPct * 1.5);
      }
    }
  }

  const panicScore = Math.min(100, Math.round(panicIntensity));
  const panicFinding: BiasFinding = {
    type: 'panic_capitulation',
    label: 'Panic Capitulation',
    severity: scoreToSeverity(panicScore),
    score: panicScore,
    flaggedDays: panicDays,
    explanation:
      panicDays.length > 0
        ? `Flagged ${panicDays.length} sell${panicDays.length > 1 ? 's' : ''} during >10% drawdowns that rebounded ≥5% within 10 days (Day ${panicDays.slice(0, 4).join(', ')}). Selling into peak fear locks in losses.`
        : 'No panic capitulation detected — you avoided selling into deep drawdowns right before rebounds.',
  };

  // 3. Overtrading Drag: excessive discretionary turnover / trade count vs Buy & Hold
  // Exclude disciplined allocation rebalances (isRebalance === true)
  const discretionaryTrades = player.trades.filter((t) => !t.isRebalance);
  const discretionaryNotional = discretionaryTrades.reduce(
    (sum, t) => sum + t.shares * t.executionPrice,
    0
  );
  const discretionaryTurnover = discretionaryNotional / STARTING_CASH;
  const excessTrades = Math.max(
    0,
    discretionaryTrades.length - Math.max(4, buyHoldMetrics.tradeCount * 4)
  );
  const turnoverPenalty = Math.max(0, discretionaryTurnover - 2.0) * 14;
  const overtradingScore = Math.min(100, Math.round(excessTrades * 6 + turnoverPenalty));

  const overtradingFinding: BiasFinding = {
    type: 'overtrading_drag',
    label: 'Overtrading Drag',
    severity: scoreToSeverity(overtradingScore),
    score: overtradingScore,
    flaggedDays: [],
    explanation:
      overtradingScore >= 30
        ? `Executed ${discretionaryTrades.length} discretionary trades (${discretionaryTurnover.toFixed(1)}x capital turnover), paying $${playerMetrics.totalFeesPaid.toFixed(2)} in total friction vs. $${buyHoldMetrics.totalFeesPaid.toFixed(2)} for Buy & Hold.`
        : `Disciplined activity: ${discretionaryTrades.length} discretionary trades (${discretionaryTurnover.toFixed(1)}x turnover) kept friction drag low ($${playerMetrics.totalFeesPaid.toFixed(2)}).`,
  };

  return [fomoFinding, panicFinding, overtradingFinding];
}

function scoreToSeverity(score: number): 'low' | 'moderate' | 'high' {
  if (score >= 60) return 'high';
  if (score >= 25) return 'moderate';
  return 'low';
}

function buildCoachingSummary(
  scenario: ScenarioData,
  player: PerformanceMetrics,
  bots: Record<BotId, PerformanceMetrics>,
  biases: BiasFinding[]
): [string, string, string] {
  const bestBotEntry = (Object.entries(bots) as Array<[BotId, PerformanceMetrics]>).sort(
    (a, b) => b[1].totalReturnPct - a[1].totalReturnPct
  )[0];
  const botLabels: Record<BotId, string> = {
    buy_and_hold: 'Buy & Hold',
    dca: 'DCA Bot',
    trend_follower: 'Trend Bot',
    balanced_60_40: '60/40 Balanced',
  };

  const sharpeText = player.sharpeRatio !== null ? player.sharpeRatio.toFixed(2) : '—';
  const sortinoText = player.sortinoRatio !== null ? player.sortinoRatio.toFixed(2) : '—';
  const winRateText = player.winRatePct !== null ? `${player.winRatePct.toFixed(0)}%` : '—';

  const point1 =
    player.totalReturnPct >= bestBotEntry[1].totalReturnPct
      ? `Outperformed all 4 benchmark bots in ${scenario.realTitle} with a ${player.totalReturnPct >= 0 ? '+' : ''}${player.totalReturnPct.toFixed(2)}% return (CAGR ${player.cagrPct >= 0 ? '+' : ''}${player.cagrPct.toFixed(1)}%, Sortino ${sortinoText}) and ${player.maxDrawdownPct.toFixed(1)}% max drawdown.`
      : `Finished at ${player.totalReturnPct >= 0 ? '+' : ''}${player.totalReturnPct.toFixed(2)}% (CAGR ${player.cagrPct >= 0 ? '+' : ''}${player.cagrPct.toFixed(1)}%, Sharpe ${sharpeText}, Sortino ${sortinoText}), trailing ${botLabels[bestBotEntry[0]]} (${bestBotEntry[1].totalReturnPct >= 0 ? '+' : ''}${bestBotEntry[1].totalReturnPct.toFixed(2)}%) in ${scenario.realTitle}.`;

  const topBias = [...biases].sort((a, b) => b.score - a.score)[0];
  const point2 =
    topBias.score >= 25
      ? `Primary behavioral leak: ${topBias.label} (score ${topBias.score}/100). ${topBias.explanation}`
      : `Strong emotional discipline: all three behavioral bias scores stayed low, keeping annualized volatility at ${player.annualizedVolPct.toFixed(1)}% and max drawdown at ${player.maxDrawdownPct.toFixed(1)}%.`;

  const point3 =
    player.tradeCount === 0
      ? 'You stayed 100% in cash for the entire run. Next round, try setting an Equities / 10Y Bonds allocation or testing a 20/50 SMA trend plan with Stop-Loss protection.'
      : `Next step for ${scenario.mysteryCodename}: compare your ${sortinoText} Sortino and ${winRateText} win rate against the 60/40 Balanced bot (${bots.balanced_60_40.sortinoRatio !== null ? bots.balanced_60_40.sortinoRatio.toFixed(2) : '—'} Sortino) to evaluate risk-adjusted diversification.`;

  return [point1, point2, point3];
}
