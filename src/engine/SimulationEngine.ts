import { Balanced6040Bot } from '../bots/Balanced6040Bot';
import { BuyAndHoldBot } from '../bots/BuyAndHoldBot';
import { DCABot } from '../bots/DCABot';
import { TrendFollowingBot } from '../bots/TrendFollowingBot';
import type { TradingBot } from '../bots/types';
import type {
  BotId,
  BotSnapshot,
  Candle,
  OptionPosition,
  OptionType,
  Order,
  OrderSide,
  OrderType,
  PortfolioState,
  ScenarioData,
  TargetAllocation,
  TradeFill,
} from '../types/market';
import { CONTRACT_MULTIPLIER, priceOption } from './optionsMath';
import {
  applyFill,
  createInitialPortfolio,
  FRICTION_RATE,
  markToMarket,
  rebalancePortfolio,
  roundMoney,
  roundShares,
  STARTING_CASH,
} from './portfolioMath';

export interface PlaceOrderInput {
  side: OrderSide;
  type: OrderType;
  shares: number;
  triggerPrice?: number;
}

export interface PlaceOrderResult {
  ok: boolean;
  error?: string;
  fill?: TradeFill | null;
  order?: Order;
}

export class SimulationEngine {
  readonly scenario: ScenarioData;
  private currentDay = 0;
  private frictionEnabled: boolean;
  private player: PortfolioState;
  private bots: TradingBot[];
  private orderSeq = 0;

  constructor(scenario: ScenarioData, frictionEnabled = true) {
    this.scenario = scenario;
    this.frictionEnabled = frictionEnabled;
    this.player = createInitialPortfolio(STARTING_CASH);
    this.bots = [
      new BuyAndHoldBot(),
      new DCABot(),
      new TrendFollowingBot(),
      new Balanced6040Bot(),
    ];

    // Initialize Day 0 mark-to-market and Day 0 bot actions
    const day0 = this.scenario.candles[0];
    const ind0 = this.scenario.indicators[0];
    markToMarket(this.player, day0.close, true, 0, day0.bondClose);
    for (const bot of this.bots) {
      bot.onDay(day0, ind0, this.frictionEnabled);
    }
  }

  getCurrentDay(): number {
    return this.currentDay;
  }

  getCurrentCandle(): Candle {
    return this.scenario.candles[this.currentDay];
  }

  isComplete(): boolean {
    return this.currentDay >= this.scenario.candles.length - 1;
  }

  isFrictionEnabled(): boolean {
    return this.frictionEnabled;
  }

  setFrictionEnabled(enabled: boolean): void {
    this.frictionEnabled = enabled;
  }

  getPlayerPortfolio(): PortfolioState {
    return {
      ...this.player,
      equityCurve: [...this.player.equityCurve],
      trades: [...this.player.trades],
      pendingOrders: [...this.player.pendingOrders],
      options: [...this.player.options],
    };
  }

  getBots(): BotSnapshot[] {
    return this.bots.map((bot) => {
      const snap = bot.getSnapshot();
      return {
        ...snap,
        portfolio: {
          ...snap.portfolio,
          equityCurve: [...snap.portfolio.equityCurve],
          trades: [...snap.portfolio.trades],
          pendingOrders: [...snap.portfolio.pendingOrders],
        },
      };
    });
  }

  getBotMap(): Record<BotId, BotSnapshot> {
    const snaps = this.getBots();
    return {
      buy_and_hold: snaps.find((b) => b.id === 'buy_and_hold')!,
      dca: snaps.find((b) => b.id === 'dca')!,
      trend_follower: snaps.find((b) => b.id === 'trend_follower')!,
      balanced_60_40: snaps.find((b) => b.id === 'balanced_60_40')!,
    };
  }

  rebalanceAllocation(target: TargetAllocation): {
    ok: boolean;
    error?: string;
    fills: TradeFill[];
  } {
    const candle = this.getCurrentCandle();
    const res = rebalancePortfolio({
      portfolio: this.player,
      dayIndex: this.currentDay,
      equityPrice: candle.close,
      bondPrice: candle.bondClose,
      target,
      frictionEnabled: this.frictionEnabled,
      orderIdPrefix: `reb-${++this.orderSeq}`,
      rationale: `Rebalanced to ${target.equityPct}% Eq / ${target.bondPct}% 10Y Bond / ${target.cashPct}% Cash`,
    });

    if (!res.ok) return res;

    markToMarket(this.player, candle.close, false, this.currentDay, candle.bondClose);
    this.player.equityCurve[this.currentDay] = this.player.equity;
    return res;
  }

  /**
   * Computes max shares buyable with a given % of current cash, accounting for friction.
   */
  computeBuySharesForPct(pct: number): number {
    const price = this.getCurrentCandle().close;
    if (price <= 0 || pct <= 0) return 0;
    const feeRate = this.frictionEnabled ? FRICTION_RATE : 0;
    const budget = this.player.cash * Math.min(1, pct);
    return roundShares(budget / (price * (1 + feeRate)));
  }

  /**
   * Places a Market, Limit, or Stop-Loss order.
   * Market orders fill immediately at the current day's close.
   * Limit and Stop-Loss orders are queued and evaluated on future candles.
   */
  placeOrder(input: PlaceOrderInput): PlaceOrderResult {
    const { side, type, triggerPrice } = input;
    const shares = roundShares(input.shares);

    if (shares <= 0 || !Number.isFinite(shares)) {
      return { ok: false, error: 'Share quantity must be greater than zero.' };
    }

    if (type !== 'market' && (triggerPrice === undefined || triggerPrice <= 0 || !Number.isFinite(triggerPrice))) {
      return { ok: false, error: 'Trigger price must be greater than zero.' };
    }

    if (side === 'sell' && shares > this.player.shares + 0.0001) {
      return { ok: false, error: 'Insufficient shares held to place sell order.' };
    }

    const orderId = `ord-${++this.orderSeq}`;
    const order: Order = {
      id: orderId,
      side,
      type,
      shares,
      triggerPrice: type === 'market' ? undefined : Number(triggerPrice!.toFixed(2)),
      placedDay: this.currentDay,
      status: 'pending',
    };

    if (type === 'market') {
      const candle = this.getCurrentCandle();
      const fill = applyFill({
        portfolio: this.player,
        orderId,
        dayIndex: this.currentDay,
        side,
        type,
        requestedShares: shares,
        executionPrice: candle.close,
        frictionEnabled: this.frictionEnabled,
        gapFill: false,
      });

      if (!fill) {
        return {
          ok: false,
          error: side === 'buy' ? 'Insufficient buying power.' : 'Insufficient shares to sell.',
        };
      }

      order.status = 'filled';
      markToMarket(this.player, candle.close, false, this.currentDay, candle.bondClose);
      this.player.equityCurve[this.currentDay] = this.player.equity;
      return { ok: true, fill, order };
    }

    // Queue pending Limit or Stop-Loss order
    this.player.pendingOrders.push(order);
    return { ok: true, order };
  }

  cancelOrder(orderId: string): boolean {
    const idx = this.player.pendingOrders.findIndex((o) => o.id === orderId);
    if (idx === -1) return false;
    this.player.pendingOrders.splice(idx, 1);
    return true;
  }

  buyOption(input: {
    optionType: OptionType;
    strike: number;
    dte: number;
    contracts: number;
  }): { ok: boolean; error?: string; position?: OptionPosition } {
    const { optionType, strike, dte, contracts } = input;
    const count = Math.floor(contracts);
    if (count <= 0 || !Number.isFinite(count)) {
      return { ok: false, error: 'Contracts must be a positive whole number.' };
    }
    const candle = this.getCurrentCandle();
    const premium = priceOption(candle.close, strike, dte, optionType);
    const notional = premium * CONTRACT_MULTIPLIER * count;
    const fee = this.frictionEnabled ? roundMoney(notional * FRICTION_RATE) : 0;
    const totalCost = roundMoney(notional + fee);

    if (totalCost > this.player.cash) {
      return {
        ok: false,
        error: `Insufficient cash ($${totalCost.toFixed(2)} needed).`,
      };
    }

    this.player.cash = roundMoney(this.player.cash - totalCost);
    this.player.totalFeesPaid = roundMoney(this.player.totalFeesPaid + fee);

    const position: OptionPosition = {
      id: `opt-${++this.orderSeq}`,
      optionType,
      strike: Number(strike.toFixed(2)),
      expiryDay: Math.min(this.scenario.candles.length - 1, this.currentDay + dte),
      contracts: count,
      entryPrice: premium,
      openedDay: this.currentDay,
    };
    this.player.options.push(position);

    markToMarket(this.player, candle.close, false, this.currentDay, candle.bondClose);
    this.player.equityCurve[this.currentDay] = this.player.equity;
    return { ok: true, position };
  }

  sellOption(optionId: string): { ok: boolean; error?: string; proceeds?: number } {
    const idx = this.player.options.findIndex((o) => o.id === optionId);
    if (idx === -1) return { ok: false, error: 'Option position not found.' };

    const opt = this.player.options[idx];
    const candle = this.getCurrentCandle();
    const dte = Math.max(0, opt.expiryDay - this.currentDay);
    const currentPrice = priceOption(candle.close, opt.strike, dte, opt.optionType);
    const notional = currentPrice * CONTRACT_MULTIPLIER * opt.contracts;
    const fee = this.frictionEnabled ? roundMoney(notional * FRICTION_RATE) : 0;
    const netProceeds = roundMoney(notional - fee);
    const costBasis = opt.entryPrice * CONTRACT_MULTIPLIER * opt.contracts;

    this.player.cash = roundMoney(this.player.cash + netProceeds);
    this.player.totalFeesPaid = roundMoney(this.player.totalFeesPaid + fee);
    this.player.realizedPnL = roundMoney(this.player.realizedPnL + (netProceeds - costBasis));
    this.player.options.splice(idx, 1);

    markToMarket(this.player, candle.close, false, this.currentDay, candle.bondClose);
    this.player.equityCurve[this.currentDay] = this.player.equity;
    return { ok: true, proceeds: netProceeds };
  }

  /**
   * Advances simulation by 1 trading day, evaluating pending Limit/Stop-Loss orders
   * (including overnight gap fills) and stepping all 3 AI bots.
   */
  stepDay(): boolean {
    if (this.isComplete()) return false;

    this.currentDay += 1;
    const candle = this.scenario.candles[this.currentDay];
    const indicator = this.scenario.indicators[this.currentDay];

    // Evaluate pending orders in FIFO order
    const remainingOrders: Order[] = [];
    for (const order of this.player.pendingOrders) {
      const match = this.matchPendingOrder(order, candle);
      if (match.triggered) {
        const fill = applyFill({
          portfolio: this.player,
          orderId: order.id,
          dayIndex: this.currentDay,
          side: order.side,
          type: order.type,
          requestedShares: order.shares,
          executionPrice: match.execPrice,
          frictionEnabled: this.frictionEnabled,
          gapFill: match.gapFill,
        });
        if (fill) {
          order.status = 'filled';
        }
        // If unfillable (e.g., cash depleted by earlier order), drop from pending
      } else {
        remainingOrders.push(order);
      }
    }
    this.player.pendingOrders = remainingOrders;

    // Settle any expired option contracts at intrinsic value
    const activeOptions: OptionPosition[] = [];
    for (const opt of this.player.options) {
      if (this.currentDay >= opt.expiryDay) {
        const intrinsic = priceOption(candle.close, opt.strike, 0, opt.optionType);
        const proceeds = roundMoney(intrinsic * CONTRACT_MULTIPLIER * opt.contracts);
        const costBasis = opt.entryPrice * CONTRACT_MULTIPLIER * opt.contracts;
        this.player.cash = roundMoney(this.player.cash + proceeds);
        this.player.realizedPnL = roundMoney(this.player.realizedPnL + (proceeds - costBasis));
      } else {
        activeOptions.push(opt);
      }
    }
    this.player.options = activeOptions;

    markToMarket(this.player, candle.close, true, this.currentDay, candle.bondClose);

    for (const bot of this.bots) {
      bot.onDay(candle, indicator, this.frictionEnabled);
    }

    return true;
  }

  /**
   * Steps day-by-day until the next macro NewsEvent (or the final day),
   * ensuring all pending orders and bots execute identically to real-time playback.
   */
  jumpToNextNewsEvent(): number {
    if (this.isComplete()) return this.currentDay;

    const nextNews = this.scenario.newsEvents.find((n) => n.dayIndex > this.currentDay);
    const targetDay = nextNews ? nextNews.dayIndex : this.scenario.candles.length - 1;

    while (this.currentDay < targetDay) {
      if (!this.stepDay()) break;
    }
    return this.currentDay;
  }

  private matchPendingOrder(
    order: Order,
    candle: Candle
  ): { triggered: boolean; execPrice: number; gapFill: boolean } {
    const trigger = order.triggerPrice ?? 0;

    if (order.type === 'limit' && order.side === 'buy') {
      if (candle.open <= trigger) {
        return { triggered: true, execPrice: candle.open, gapFill: true };
      }
      if (candle.low <= trigger) {
        return { triggered: true, execPrice: trigger, gapFill: false };
      }
    } else if (order.type === 'limit' && order.side === 'sell') {
      if (candle.open >= trigger) {
        return { triggered: true, execPrice: candle.open, gapFill: true };
      }
      if (candle.high >= trigger) {
        return { triggered: true, execPrice: trigger, gapFill: false };
      }
    } else if (order.type === 'stop_loss' && order.side === 'sell') {
      if (candle.open <= trigger) {
        return { triggered: true, execPrice: candle.open, gapFill: true };
      }
      if (candle.low <= trigger) {
        return { triggered: true, execPrice: trigger, gapFill: false };
      }
    } else if (order.type === 'stop_loss' && order.side === 'buy') {
      if (candle.open >= trigger) {
        return { triggered: true, execPrice: candle.open, gapFill: true };
      }
      if (candle.high >= trigger) {
        return { triggered: true, execPrice: trigger, gapFill: false };
      }
    }

    return { triggered: false, execPrice: 0, gapFill: false };
  }
}
