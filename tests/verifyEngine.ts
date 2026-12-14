import assert from 'node:assert/strict';
import { generateScenario, getRegimeList } from '../src/data/scenarioGenerator';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { computePerformanceMetrics } from '../src/analytics/metrics';
import { analyzeBehaviorAndDebrief, detectBiases } from '../src/analytics/BiasDetector';
import { createInitialPortfolio } from '../src/engine/portfolioMath';
import type { Candle, PortfolioState, RegimeId, ScenarioData } from '../src/types/market';

function runTests(): void {
  console.log('Running Market Replay Academy engine verification...\n');

  // 1. Determinism & Scenario Validation across all 4 regimes
  const regimes: RegimeId[] = ['bubble_crash', 'credit_crisis', 'v_recovery', 'inflation_chop'];
  assert.equal(getRegimeList().length, 4, 'Expected 4 regimes');

  for (const id of regimes) {
    const s1 = generateScenario(id);
    const s2 = generateScenario(id);

    assert.equal(s1.candles.length, 500, `${id}: expected 500 candles`);
    assert.equal(s1.indicators.length, 500, `${id}: expected 500 indicators`);
    assert.ok(
      s1.newsEvents.length >= 20 && s1.newsEvents.length <= 26,
      `${id}: expected 20-26 news events, got ${s1.newsEvents.length}`
    );
    const shockEvents = s1.newsEvents.filter((n) => n.isShock);
    assert.ok(
      shockEvents.length >= 6,
      `${id}: expected >= 6 shock events, got ${shockEvents.length}`
    );
    for (let i = 1; i < s1.newsEvents.length; i++) {
      assert.ok(
        s1.newsEvents[i].dayIndex > s1.newsEvents[i - 1].dayIndex,
        `${id}: newsEvents must be strictly sorted by dayIndex`
      );
    }
    assert.equal(s1.halfYearForecasts.length, 4, `${id}: expected 4 half-year forecasts`);
    for (const hf of s1.halfYearForecasts) {
      assert.equal(hf.companyForecasts.length, 4, `${id}: expected 4 company forecasts per half-year`);
    }
    assert.deepEqual(s1.candles, s2.candles, `${id}: generator must be deterministic`);

    // OHLC invariants + indicator warmups
    for (let i = 0; i < s1.candles.length; i++) {
      const c = s1.candles[i];
      const ind = s1.indicators[i];
      assert.ok(c.low <= Math.min(c.open, c.close) + 1e-6, `${id} day ${i}: low invariant`);
      assert.ok(c.high >= Math.max(c.open, c.close) - 1e-6, `${id} day ${i}: high invariant`);
      assert.ok(c.volume > 0, `${id} day ${i}: positive volume`);

      if (i < 19) assert.equal(ind.sma20, null);
      else assert.ok(ind.sma20 !== null && ind.sma20 > 0);

      if (i < 49) assert.equal(ind.sma50, null);
      else assert.ok(ind.sma50 !== null && ind.sma50 > 0);

      if (i < 14) assert.equal(ind.rsi14, null);
      else assert.ok(ind.rsi14 !== null && ind.rsi14 >= 0 && ind.rsi14 <= 100);
    }

    const closes = s1.candles.map((c) => c.close);
    const maxClose = Math.max(...closes);
    const minDrawdown = Math.min(...s1.indicators.map((ind) => ind.drawdownPct));
    assert.ok(s1.candles[0].close === 100, `${id}: Day 0 close must normalize to 100`);
    assert.ok(s1.candles[0].bondClose === 100, `${id}: Day 0 bondClose must normalize to 100`);
    assert.ok(s1.actualTicker.length > 0 && s1.actualDateRange.length > 0, `${id}: actual metadata required`);
    for (let i = 0; i < s1.candles.length; i++) {
      assert.ok(s1.candles[i].bondClose > 0 && Number.isFinite(s1.candles[i].bondClose));
      assert.ok(s1.candles[i].bondYieldPct >= 0 && Number.isFinite(s1.candles[i].bondYieldPct));
    }

    console.log(
      `  [Scenario] ${id} (${s1.actualDateRange}): Peak $${maxClose.toFixed(2)}, MaxDD ${minDrawdown.toFixed(1)}%, BondEnd $${s1.candles[499].bondClose.toFixed(2)}`
    );

    if (id === 'bubble_crash') {
      assert.ok(maxClose > 170, 'Bubble should rally past $170');
      assert.ok(minDrawdown < -65, 'Bubble crash should unwind >65%');
    } else if (id === 'credit_crisis') {
      assert.ok(minDrawdown < -50, 'Credit crisis should drop >50%');
    } else if (id === 'v_recovery') {
      assert.ok(minDrawdown < -30, 'V-recovery shock should drop >30%');
      assert.ok(s1.candles[499].close > 140, 'V-recovery should finish near new highs');
    } else if (id === 'inflation_chop') {
      assert.ok(minDrawdown < -20, 'Inflation chop should drop >20%');
      assert.ok(s1.candles[499].bondClose < 90, '2022 rate-hike era should push 10Y bond index down');
    }
  }

  // 2. Market Orders, 0.05% Friction, Limit Orders, & Stop-Loss Overnight Gap Fills
  const customCandles: Candle[] = [
    { dayIndex: 0, time: '2000-01-03', open: 100, high: 102, low: 99, close: 100, volume: 1_000_000, bondClose: 100, bondYieldPct: 4.5 },
    { dayIndex: 1, time: '2000-01-04', open: 101, high: 105, low: 98, close: 104, volume: 1_000_000, bondClose: 101, bondYieldPct: 4.4 },
    { dayIndex: 2, time: '2000-01-05', open: 88, high: 90, low: 85, close: 87, volume: 2_500_000, bondClose: 103, bondYieldPct: 4.1 }, // Gap down past $95 stop!
    { dayIndex: 3, time: '2000-01-06', open: 86, high: 92, low: 82, close: 91, volume: 1_500_000, bondClose: 102.5, bondYieldPct: 4.15 },
  ];
  const syntheticScenario: ScenarioData = {
    id: 'bubble_crash',
    mysteryCodename: 'Test Regime',
    realTitle: 'Test Regime',
    historicalAnalog: 'Test',
    actualTicker: 'TEST',
    actualDateRange: 'Test',
    description: 'Test',
    candles: customCandles,
    indicators: customCandles.map((c) => ({
      dayIndex: c.dayIndex,
      sma20: null,
      sma50: null,
      rsi14: 50,
      drawdownPct: 0,
    })),
    newsEvents: [
      {
        dayIndex: 2,
        headline: 'Overnight Gap Shock',
        category: 'credit',
        sentiment: 'bearish',
        impactSummary: 'Test gap',
        isShock: true,
        shockPct: -12,
      },
    ],
    halfYearForecasts: [],
  };

  const engine = new SimulationEngine(syntheticScenario, true);
  // Buy 100 shares @ $100 on Day 0 with 0.05% friction -> fee = $5.00
  const buyRes = engine.placeOrder({ side: 'buy', type: 'market', shares: 100 });
  assert.ok(buyRes.ok && buyRes.fill);
  assert.equal(buyRes.fill.executionPrice, 100);
  assert.equal(buyRes.fill.fee, 5);
  assert.equal(engine.getPlayerPortfolio().cash, 100_000 - 10_005);

  // Place Stop-Loss Sell for 100 shares @ $95
  const stopRes = engine.placeOrder({ side: 'sell', type: 'stop_loss', shares: 100, triggerPrice: 95 });
  assert.ok(stopRes.ok);

  // Step to Day 1 (low is 98 > 95, should NOT trigger)
  engine.stepDay();
  assert.equal(engine.getPlayerPortfolio().pendingOrders.length, 1);
  assert.equal(engine.getPlayerPortfolio().shares, 100);

  // Step to Day 2 (open is 88 <= 95 -> gapFill at $88!)
  engine.stepDay();
  const pAfterStop = engine.getPlayerPortfolio();
  assert.equal(pAfterStop.pendingOrders.length, 0);
  assert.equal(pAfterStop.shares, 0);
  const stopFill = pAfterStop.trades[1];
  assert.equal(stopFill.gapFill, true, 'Stop-loss must record overnight gapFill');
  assert.equal(stopFill.executionPrice, 88, 'Stop-loss must fill at open ($88), not trigger ($95)');

  // Place Limit Buy for 50 shares @ $84, step to Day 3 (low=82 <= 84, open=86 > 84 -> fills at $84)
  const limitRes = engine.placeOrder({ side: 'buy', type: 'limit', shares: 50, triggerPrice: 84 });
  assert.ok(limitRes.ok);
  engine.stepDay();
  const pAfterLimit = engine.getPlayerPortfolio();
  assert.equal(pAfterLimit.shares, 50);
  assert.equal(pAfterLimit.trades[2].executionPrice, 84);
  assert.equal(pAfterLimit.trades[2].gapFill, false);
  console.log('  [Engine] Market, 0.05% friction, Limit, and Stop-Loss gap-fill passed');

  // 3. Jump to Next News Event & Bot Execution Consistency
  const bubbleScenario = generateScenario('bubble_crash');
  const engStep = new SimulationEngine(bubbleScenario, true);
  const engJump = new SimulationEngine(bubbleScenario, true);

  while (!engStep.isComplete()) engStep.stepDay();
  while (!engJump.isComplete()) engJump.jumpToNextNewsEvent();

  assert.equal(engStep.getCurrentDay(), 499);
  assert.equal(engJump.getCurrentDay(), 499);

  const stepBots = engStep.getBotMap();
  const jumpBots = engJump.getBotMap();
  assert.equal(
    stepBots.trend_follower.portfolio.equity,
    jumpBots.trend_follower.portfolio.equity,
    'Jump to News must produce identical bot equity to day-by-day stepping'
  );
  assert.equal(
    stepBots.balanced_60_40.portfolio.equity,
    jumpBots.balanced_60_40.portfolio.equity,
    'Jump to News must produce identical 60/40 bot equity to day-by-day stepping'
  );
  assert.ok(stepBots.buy_and_hold.portfolio.trades.length === 1);
  assert.ok(stepBots.dca.portfolio.trades.length === 25, 'DCA should execute 25 tranches');
  assert.ok(stepBots.trend_follower.portfolio.trades.length >= 2, 'Trend Bot should trade bubble');
  assert.ok(stepBots.balanced_60_40.portfolio.trades.length >= 2, '60/40 Bot should allocate & rebalance');
  assert.ok(stepBots.balanced_60_40.portfolio.trades.every((t) => t.isRebalance === true));
  assert.ok(stepBots.trend_follower.latestRationale.length > 10);

  const debrief = analyzeBehaviorAndDebrief(bubbleScenario, engStep.getPlayerPortfolio(), {
    buy_and_hold: stepBots.buy_and_hold.portfolio,
    dca: stepBots.dca.portfolio,
    trend_follower: stepBots.trend_follower.portfolio,
    balanced_60_40: stepBots.balanced_60_40.portfolio,
  });
  assert.equal(debrief.coachingSummary.length, 3);
  assert.ok(debrief.botMetrics.trend_follower.sharpeRatio !== null);
  assert.equal(debrief.botMetrics.buy_and_hold.winRatePct, null, 'Buy & Hold has 0 closed sells -> null winRate');
  console.log(
    `  [Bots @ Bubble] B&H: ${debrief.botMetrics.buy_and_hold.totalReturnPct}%, DCA: ${debrief.botMetrics.dca.totalReturnPct}%, Trend: ${debrief.botMetrics.trend_follower.totalReturnPct}%, 60/40: ${debrief.botMetrics.balanced_60_40.totalReturnPct}%`
  );

  // 3b. Asset Allocation & Fee-Safe Rebalancing + Overtrading Exclusion
  const allocEngine = new SimulationEngine(bubbleScenario, true);
  const reb6040 = allocEngine.rebalanceAllocation({ equityPct: 60, bondPct: 40, cashPct: 0 });
  assert.ok(reb6040.ok && reb6040.fills.length === 2);
  assert.ok(reb6040.fills.every((f) => f.isRebalance === true));
  const allocP = allocEngine.getPlayerPortfolio();
  assert.ok(allocP.cash >= 0, 'Cash must never go negative when cashPct === 0 with friction');
  assert.ok(allocP.shares > 590 && allocP.bondShares > 390, '60/40 shares should match ~600 eq / ~400 bond');
  // Quarterly rebalances should NOT trigger Overtrading Drag
  for (let d = 1; d < 499; d++) {
    allocEngine.stepDay();
    if (d % 63 === 0) {
      const r = allocEngine.rebalanceAllocation({ equityPct: 60, bondPct: 40, cashPct: 0 });
      assert.ok(r.ok);
      assert.ok(allocEngine.getPlayerPortfolio().cash >= 0);
    }
  }
  const allocBiases = detectBiases(
    bubbleScenario,
    allocEngine.getPlayerPortfolio(),
    computePerformanceMetrics(allocEngine.getPlayerPortfolio()),
    debrief.botMetrics.buy_and_hold
  );
  assert.ok(
    allocBiases.every((b) => b.score === 0),
    'Disciplined quarterly rebalancing must not trigger FOMO, Panic, or Overtrading biases'
  );
  console.log('  [Allocation] 60/40 rebalance, 0% cash fee-scaling, and BiasDetector exclusion passed');

  // 3c. Risk Analytics Edge Cases (CAGR, Annualized Vol, Sharpe, Sortino)
  const flatPortfolio: PortfolioState = createInitialPortfolio(100_000);
  flatPortfolio.equityCurve = [100_000, 100_000, 100_000, 100_000];
  const flatMetrics = computePerformanceMetrics(flatPortfolio);
  assert.equal(flatMetrics.cagrPct, 0);
  assert.equal(flatMetrics.annualizedVolPct, 0);
  assert.equal(flatMetrics.sharpeRatio, null);
  assert.equal(flatMetrics.sortinoRatio, null);
  assert.equal(flatMetrics.winRatePct, null);

  const upOnlyPortfolio: PortfolioState = createInitialPortfolio(100_000);
  upOnlyPortfolio.equityCurve = [100_000, 101_000, 102_000, 103_000];
  const upOnlyMetrics = computePerformanceMetrics(upOnlyPortfolio);
  assert.ok(upOnlyMetrics.cagrPct > 0);
  assert.equal(upOnlyMetrics.sortinoRatio, null, 'Sortino must be null when < 2 negative return days');

  const mixedPortfolio: PortfolioState = createInitialPortfolio(100_000);
  mixedPortfolio.equityCurve = [100_000, 102_000, 101_000, 104_000, 103_000, 107_000];
  const mixedMetrics = computePerformanceMetrics(mixedPortfolio);
  assert.ok(mixedMetrics.cagrPct > 0);
  assert.ok(mixedMetrics.annualizedVolPct > 0);
  assert.ok(mixedMetrics.sharpeRatio !== null && mixedMetrics.sharpeRatio > 0);
  assert.ok(mixedMetrics.sortinoRatio !== null && mixedMetrics.sortinoRatio > mixedMetrics.sharpeRatio);
  console.log(
    `  [Metrics] Mixed curve CAGR=${mixedMetrics.cagrPct}%, Vol=${mixedMetrics.annualizedVolPct}%, Sharpe=${mixedMetrics.sharpeRatio}, Sortino=${mixedMetrics.sortinoRatio}`
  );

  // 4. Behavioral Bias Detector: FOMO + Panic + Overtrading vs Disciplined Buy & Hold
  const bhBias = detectBiases(
    bubbleScenario,
    stepBots.buy_and_hold.portfolio,
    debrief.botMetrics.buy_and_hold,
    debrief.botMetrics.buy_and_hold
  );
  assert.ok(
    bhBias.every((b) => b.score === 0),
    'Disciplined Buy & Hold should have zero bias scores'
  );

  // Synthetic FOMO + Panic + Overtrading player on credit_crisis
  const creditScenario = generateScenario('credit_crisis');
  const biasEngine = new SimulationEngine(creditScenario, true);
  // Find a day with >5% 5-day surge for FOMO buy, and a day with <= -10% drawdown followed by +5% rebound
  let fomoDay = -1;
  let panicDay = -1;
  for (let d = 10; d < 480; d++) {
    const surge =
      ((creditScenario.candles[d].close - creditScenario.candles[d - 5].close) /
        creditScenario.candles[d - 5].close) *
      100;
    if (fomoDay === -1 && surge > 5.5) fomoDay = d;

    const dd = creditScenario.indicators[d].drawdownPct;
    const futureMax = Math.max(
      ...creditScenario.candles.slice(d + 1, d + 11).map((c) => c.close)
    );
    const rebound = ((futureMax - creditScenario.candles[d].close) / creditScenario.candles[d].close) * 100;
    if (panicDay === -1 && fomoDay !== -1 && d > fomoDay && dd <= -10 && rebound >= 5) {
      panicDay = d;
    }
  }
  assert.ok(fomoDay > 0 && panicDay > fomoDay, 'Should locate FOMO and Panic test days');

  while (biasEngine.getCurrentDay() < fomoDay) biasEngine.stepDay();
  biasEngine.placeOrder({ side: 'buy', type: 'market', shares: 400 });
  while (biasEngine.getCurrentDay() < panicDay) biasEngine.stepDay();
  biasEngine.placeOrder({ side: 'sell', type: 'market', shares: 400 });
  // Add churn trades to trigger Overtrading Drag
  for (let k = 0; k < 10; k++) {
    biasEngine.stepDay();
    biasEngine.placeOrder({ side: 'buy', type: 'market', shares: 250 });
    biasEngine.stepDay();
    biasEngine.placeOrder({ side: 'sell', type: 'market', shares: 250 });
  }
  while (!biasEngine.isComplete()) biasEngine.stepDay();

  const pMetrics = computePerformanceMetrics(biasEngine.getPlayerPortfolio());
  const bhMetrics = computePerformanceMetrics(biasEngine.getBotMap().buy_and_hold.portfolio);
  const detected = detectBiases(creditScenario, biasEngine.getPlayerPortfolio(), pMetrics, bhMetrics);

  assert.ok(detected[0].score > 0 && detected[0].flaggedDays.includes(fomoDay), 'FOMO must be flagged');
  assert.ok(detected[1].score > 0 && detected[1].flaggedDays.includes(panicDay), 'Panic must be flagged');
  assert.ok(detected[2].score > 25, 'Overtrading drag must be flagged');
  console.log(
    `  [BiasDetector] FOMO=${detected[0].score}, Panic=${detected[1].score}, Overtrading=${detected[2].score}`
  );

  console.log('\nAll engine, bot, and bias tests PASSED.');
}

runTests();
