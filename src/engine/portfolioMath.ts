import type {
  OrderSide,
  OrderType,
  PortfolioState,
  TargetAllocation,
  TradeFill,
} from '../types/market';
import { CONTRACT_MULTIPLIER, priceOption } from './optionsMath';

export const STARTING_CASH = 100_000;
export const FRICTION_RATE = 0.0005; // 0.05% per trade side

export function createInitialPortfolio(startingCash = STARTING_CASH): PortfolioState {
  return {
    cash: startingCash,
    shares: 0,
    avgCostBasis: 0,
    bondShares: 0,
    bondAvgCostBasis: 0,
    equity: startingCash,
    totalFeesPaid: 0,
    realizedPnL: 0,
    unrealizedPnL: 0,
    equityCurve: [],
    trades: [],
    pendingOrders: [],
    options: [],
  };
}

export function roundShares(shares: number): number {
  return Math.floor(shares * 10000) / 10000;
}

export function roundMoney(val: number): number {
  return Math.round(val * 100) / 100;
}

export interface FillParams {
  portfolio: PortfolioState;
  orderId: string;
  dayIndex: number;
  side: OrderSide;
  type: OrderType;
  requestedShares: number;
  executionPrice: number;
  frictionEnabled: boolean;
  gapFill: boolean;
  asset?: 'equity' | 'bond';
  isRebalance?: boolean;
  rationale?: string;
}

/**
 * Executes a buy or sell against a PortfolioState in place (for either equities or 10Y bonds),
 * returning the TradeFill or null if the order cannot be filled.
 */
export function applyFill(params: FillParams): TradeFill | null {
  const {
    portfolio,
    orderId,
    dayIndex,
    side,
    type,
    requestedShares,
    executionPrice,
    frictionEnabled,
    gapFill,
    asset = 'equity',
    isRebalance = false,
    rationale,
  } = params;

  if (executionPrice <= 0 || requestedShares <= 0) return null;

  const feeRate = frictionEnabled ? FRICTION_RATE : 0;
  const currentShares = asset === 'bond' ? portfolio.bondShares : portfolio.shares;
  const currentAvgCost = asset === 'bond' ? portfolio.bondAvgCostBasis : portfolio.avgCostBasis;

  if (side === 'buy') {
    const maxAffordableShares = roundShares(
      portfolio.cash / (executionPrice * (1 + feeRate))
    );
    const filledShares = roundShares(Math.min(requestedShares, maxAffordableShares));
    if (filledShares <= 0) return null;

    const notional = filledShares * executionPrice;
    const fee = roundMoney(notional * feeRate);
    const totalCost = notional + fee;

    const prevCostTotal = currentShares * currentAvgCost;
    const newShares = roundShares(currentShares + filledShares);
    // Include buy fee in cost basis for accurate net PnL tracking
    const newAvgCost = newShares > 0 ? (prevCostTotal + totalCost) / newShares : 0;

    if (asset === 'bond') {
      portfolio.bondShares = newShares;
      portfolio.bondAvgCostBasis = newAvgCost;
    } else {
      portfolio.shares = newShares;
      portfolio.avgCostBasis = newAvgCost;
    }

    portfolio.cash = Math.max(0, roundMoney(portfolio.cash - totalCost));
    portfolio.totalFeesPaid = roundMoney(portfolio.totalFeesPaid + fee);

    const fill: TradeFill = {
      id: `fill-${orderId}-${dayIndex}-${portfolio.trades.length + 1}`,
      orderId,
      dayIndex,
      side,
      type,
      shares: filledShares,
      executionPrice,
      fee,
      realizedPnL: 0,
      gapFill,
      asset,
      isRebalance,
      rationale,
    };
    portfolio.trades.push(fill);
    return fill;
  } else {
    const filledShares = roundShares(Math.min(requestedShares, currentShares));
    if (filledShares <= 0) return null;

    const notional = filledShares * executionPrice;
    const fee = roundMoney(notional * feeRate);
    const netProceeds = notional - fee;
    const costOfSold = filledShares * currentAvgCost;
    const realizedPnL = roundMoney(netProceeds - costOfSold);

    let nextShares = roundShares(currentShares - filledShares);
    let nextAvgCost = currentAvgCost;
    if (nextShares <= 0.0001) {
      nextShares = 0;
      nextAvgCost = 0;
    }

    if (asset === 'bond') {
      portfolio.bondShares = nextShares;
      portfolio.bondAvgCostBasis = nextAvgCost;
    } else {
      portfolio.shares = nextShares;
      portfolio.avgCostBasis = nextAvgCost;
    }

    portfolio.cash = roundMoney(portfolio.cash + netProceeds);
    portfolio.totalFeesPaid = roundMoney(portfolio.totalFeesPaid + fee);
    portfolio.realizedPnL = roundMoney(portfolio.realizedPnL + realizedPnL);

    const fill: TradeFill = {
      id: `fill-${orderId}-${dayIndex}-${portfolio.trades.length + 1}`,
      orderId,
      dayIndex,
      side,
      type,
      shares: filledShares,
      executionPrice,
      fee,
      realizedPnL,
      gapFill,
      asset,
      isRebalance,
      rationale,
    };
    portfolio.trades.push(fill);
    return fill;
  }
}

export interface RebalanceParams {
  portfolio: PortfolioState;
  dayIndex: number;
  equityPrice: number;
  bondPrice: number;
  target: TargetAllocation;
  frictionEnabled: boolean;
  orderIdPrefix: string;
  rationale?: string;
}

/**
 * Shared institutional rebalancer used by both SimulationEngine and Balanced6040Bot.
 * Executes sells first to free cash, then scales buys by 1 / (1 + feeRate) when needed
 * so total cash spent never exceeds available cash.
 */
export function rebalancePortfolio(params: RebalanceParams): {
  ok: boolean;
  error?: string;
  fills: TradeFill[];
} {
  const {
    portfolio,
    dayIndex,
    equityPrice,
    bondPrice,
    target,
    frictionEnabled,
    orderIdPrefix,
    rationale,
  } = params;

  const { equityPct, bondPct, cashPct } = target;
  if (
    equityPct < 0 ||
    bondPct < 0 ||
    cashPct < 0 ||
    Math.abs(equityPct + bondPct + cashPct - 100) > 0.05
  ) {
    return { ok: false, error: 'Target allocation must sum to 100%.', fills: [] };
  }
  if (equityPrice <= 0 || bondPrice <= 0) {
    return { ok: false, error: 'Invalid asset prices for rebalancing.', fills: [] };
  }

  const fills: TradeFill[] = [];
  const curEqVal = portfolio.shares * equityPrice;
  const curBondVal = portfolio.bondShares * bondPrice;
  const investable = portfolio.cash + curEqVal + curBondVal;
  if (investable <= 0) {
    return { ok: false, error: 'No investable capital to allocate.', fills: [] };
  }

  const targetEqVal = investable * (equityPct / 100);
  const targetBondVal = investable * (bondPct / 100);

  // 1. Sells first to free up cash
  if (curEqVal - targetEqVal > 1) {
    const sellEqShares = roundShares((curEqVal - targetEqVal) / equityPrice);
    if (sellEqShares > 0) {
      const f = applyFill({
        portfolio,
        orderId: `${orderIdPrefix}-eq-s`,
        dayIndex,
        side: 'sell',
        type: 'market',
        requestedShares: sellEqShares,
        executionPrice: equityPrice,
        frictionEnabled,
        gapFill: false,
        asset: 'equity',
        isRebalance: true,
        rationale,
      });
      if (f) fills.push(f);
    }
  }

  if (curBondVal - targetBondVal > 1) {
    const sellBondShares = roundShares((curBondVal - targetBondVal) / bondPrice);
    if (sellBondShares > 0) {
      const f = applyFill({
        portfolio,
        orderId: `${orderIdPrefix}-bd-s`,
        dayIndex,
        side: 'sell',
        type: 'market',
        requestedShares: sellBondShares,
        executionPrice: bondPrice,
        frictionEnabled,
        gapFill: false,
        asset: 'bond',
        isRebalance: true,
        rationale,
      });
      if (f) fills.push(f);
    }
  }

  // 2. Buys second with fee-safe scaling so cash never goes negative even when cashPct === 0
  const buyEqNeed = Math.max(0, targetEqVal - portfolio.shares * equityPrice);
  const buyBondNeed = Math.max(0, targetBondVal - portfolio.bondShares * bondPrice);
  const totalBuyNeed = buyEqNeed + buyBondNeed;
  const feeRate = frictionEnabled ? FRICTION_RATE : 0;

  if (totalBuyNeed > 1 && portfolio.cash > 1) {
    const maxAffordableNotional = portfolio.cash / (1 + feeRate);
    const scale = totalBuyNeed > maxAffordableNotional ? maxAffordableNotional / totalBuyNeed : 1;

    if (buyEqNeed > 1) {
      const buyEqShares = roundShares((buyEqNeed * scale) / equityPrice);
      if (buyEqShares > 0) {
        const f = applyFill({
          portfolio,
          orderId: `${orderIdPrefix}-eq-b`,
          dayIndex,
          side: 'buy',
          type: 'market',
          requestedShares: buyEqShares,
          executionPrice: equityPrice,
          frictionEnabled,
          gapFill: false,
          asset: 'equity',
          isRebalance: true,
          rationale,
        });
        if (f) fills.push(f);
      }
    }

    if (buyBondNeed > 1) {
      const buyBondShares = roundShares((buyBondNeed * scale) / bondPrice);
      if (buyBondShares > 0) {
        const f = applyFill({
          portfolio,
          orderId: `${orderIdPrefix}-bd-b`,
          dayIndex,
          side: 'buy',
          type: 'market',
          requestedShares: buyBondShares,
          executionPrice: bondPrice,
          frictionEnabled,
          gapFill: false,
          asset: 'bond',
          isRebalance: true,
          rationale,
        });
        if (f) fills.push(f);
      }
    }
  }

  portfolio.targetAllocation = { equityPct, bondPct, cashPct };
  return { ok: true, fills };
}

export function markToMarket(
  portfolio: PortfolioState,
  markPrice: number,
  recordCurve: boolean,
  currentDay = 0,
  bondPrice = 100
): void {
  const positionValue = portfolio.shares * markPrice;
  const bondValue = portfolio.bondShares * bondPrice;
  const optionsValue = portfolio.options.reduce((sum, opt) => {
    const dte = Math.max(0, opt.expiryDay - currentDay);
    const optPrice = priceOption(markPrice, opt.strike, dte, opt.optionType);
    return sum + opt.contracts * CONTRACT_MULTIPLIER * optPrice;
  }, 0);

  portfolio.equity = roundMoney(portfolio.cash + positionValue + bondValue + optionsValue);
  const equityUnrealized =
    portfolio.shares > 0 ? (markPrice - portfolio.avgCostBasis) * portfolio.shares : 0;
  const bondUnrealized =
    portfolio.bondShares > 0 ? (bondPrice - portfolio.bondAvgCostBasis) * portfolio.bondShares : 0;
  portfolio.unrealizedPnL = roundMoney(equityUnrealized + bondUnrealized);

  if (recordCurve) {
    portfolio.equityCurve.push(portfolio.equity);
  }
}
