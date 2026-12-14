import React, { useState } from 'react';
import { HelpCircle, X, ArrowUpRight, ArrowDownRight, PieChart, RefreshCw } from 'lucide-react';
import { CONTRACT_MULTIPLIER, priceOption } from '../engine/optionsMath';
import { TermInfo } from './TermInfo';
import type {
  CoachTopic,
  OptionType,
  OrderSide,
  OrderType,
  PortfolioState,
  TargetAllocation,
} from '../types/market';

interface OrderPanelProps {
  portfolio: PortfolioState;
  currentPrice: number;
  bondPrice: number;
  bondYieldPct: number;
  currentDay: number;
  frictionEnabled: boolean;
  onPlaceOrder: (input: {
    side: OrderSide;
    type: OrderType;
    shares: number;
    triggerPrice?: number;
  }) => { ok: boolean; error?: string };
  onCancelOrder: (orderId: string) => void;
  onRebalanceAllocation: (target: TargetAllocation) => { ok: boolean; error?: string };
  onBuyOption: (input: {
    optionType: OptionType;
    strike: number;
    dte: number;
    contracts: number;
  }) => { ok: boolean; error?: string };
  onSellOption: (optionId: string) => { ok: boolean; error?: string; proceeds?: number };
  onComputeBuySharesForPct: (pct: number) => number;
  onOpenCoach: (topic: CoachTopic) => void;
  isComplete: boolean;
}

const ALLOCATION_PRESETS: Array<{ label: string; target: TargetAllocation }> = [
  { label: '60 / 40', target: { equityPct: 60, bondPct: 40, cashPct: 0 } },
  { label: '80 / 20', target: { equityPct: 80, bondPct: 20, cashPct: 0 } },
  { label: 'All-Weather', target: { equityPct: 40, bondPct: 45, cashPct: 15 } },
  { label: 'Defensive', target: { equityPct: 25, bondPct: 50, cashPct: 25 } },
  { label: '100% Cash', target: { equityPct: 0, bondPct: 0, cashPct: 100 } },
];

export const OrderPanel: React.FC<OrderPanelProps> = ({
  portfolio,
  currentPrice,
  bondPrice,
  bondYieldPct,
  currentDay,
  frictionEnabled,
  onPlaceOrder,
  onCancelOrder,
  onRebalanceAllocation,
  onBuyOption,
  onSellOption,
  onComputeBuySharesForPct,
  onOpenCoach,
  isComplete,
}) => {
  const [assetMode, setAssetMode] = useState<'stocks' | 'allocate' | 'options'>('stocks');

  // Stock order state
  const [side, setSide] = useState<OrderSide>('buy');
  const [orderType, setOrderType] = useState<OrderType>('market');
  const [sharesInput, setSharesInput] = useState<string>('100');
  const [triggerInput, setTriggerInput] = useState<string>('');

  // Asset allocation state
  const [targetEqPct, setTargetEqPct] = useState<number>(60);
  const [targetBondPct, setTargetBondPct] = useState<number>(40);
  const targetCashPct = Math.max(0, 100 - targetEqPct - targetBondPct);

  // Options order state
  const [optionType, setOptionType] = useState<OptionType>('call');
  const [strikeOffsetPct, setStrikeOffsetPct] = useState<number>(0);
  const [dte, setDte] = useState<number>(30);
  const [contractsInput, setContractsInput] = useState<string>('1');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const positionValue = portfolio.shares * currentPrice;
  const bondValue = portfolio.bondShares * bondPrice;
  const investableTotal = Math.max(1, portfolio.cash + positionValue + bondValue);
  const actualEqPct = (positionValue / investableTotal) * 100;
  const actualBondPct = (bondValue / investableTotal) * 100;
  const actualCashPct = (portfolio.cash / investableTotal) * 100;
  const totalReturnPct = ((portfolio.equity - 100_000) / 100_000) * 100;

  const driftPct = portfolio.targetAllocation
    ? Math.max(
        Math.abs(actualEqPct - portfolio.targetAllocation.equityPct),
        Math.abs(actualBondPct - portfolio.targetAllocation.bondPct),
        Math.abs(actualCashPct - portfolio.targetAllocation.cashPct)
      )
    : 0;
  const hasDrift = portfolio.targetAllocation !== undefined && driftPct >= 5;

  const strikePrice = Number((currentPrice * (1 + strikeOffsetPct)).toFixed(2));
  const optionPremium = priceOption(currentPrice, strikePrice, dte, optionType);
  const contractsCount = Math.max(0, Math.floor(parseFloat(contractsInput) || 0));
  const optionNotional = optionPremium * CONTRACT_MULTIPLIER * contractsCount;
  const optionFee = frictionEnabled ? optionNotional * 0.0005 : 0;

  const handleSelectOrderType = (nextType: OrderType) => {
    setOrderType(nextType);
    if (nextType === 'limit') {
      const suggested =
        side === 'buy' ? (currentPrice * 0.96).toFixed(2) : (currentPrice * 1.05).toFixed(2);
      setTriggerInput(suggested);
    } else if (nextType === 'stop_loss') {
      setSide('sell');
      setTriggerInput((currentPrice * 0.92).toFixed(2));
    }
  };

  const handleSelectPct = (pct: number) => {
    if (side === 'buy') {
      const shares = onComputeBuySharesForPct(pct);
      setSharesInput(shares > 0 ? shares.toFixed(2) : '0');
    } else {
      const shares = Math.floor(portfolio.shares * pct * 10000) / 10000;
      setSharesInput(shares > 0 ? shares.toFixed(2) : '0');
    }
  };

  const handleSubmitStock = (e: React.FormEvent) => {
    e.preventDefault();
    const shares = parseFloat(sharesInput);
    const triggerPrice = orderType === 'market' ? undefined : parseFloat(triggerInput);

    const res = onPlaceOrder({
      side,
      type: orderType,
      shares,
      triggerPrice,
    });

    if (res.ok) {
      setFeedback({
        type: 'ok',
        text:
          orderType === 'market'
            ? `${side.toUpperCase()} ${shares.toFixed(2)} sh filled @ $${currentPrice.toFixed(2)}`
            : `${orderType === 'limit' ? 'Limit' : 'Stop-Loss'} ${side.toUpperCase()} queued @ $${triggerPrice?.toFixed(2)}`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Order rejected.' });
    }
  };

  const handleSubmitOption = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onBuyOption({
      optionType,
      strike: strikePrice,
      dte,
      contracts: contractsCount,
    });
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Bought ${contractsCount}x ${optionType.toUpperCase()} $${strikePrice.toFixed(2)} (${dte}d) @ $${optionPremium.toFixed(2)}`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Option order rejected.' });
    }
  };

  const estimatedNotional =
    (parseFloat(sharesInput) || 0) *
    (orderType === 'market' ? currentPrice : parseFloat(triggerInput) || currentPrice);
  const estimatedFee = frictionEnabled ? estimatedNotional * 0.0005 : 0;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800/90 dark:bg-[#0d1320]">
      {/* Portfolio Summary KPIs */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800">
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Total Equity</span>
            <TermInfo termKey="total_equity" />
          </div>
          <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-base font-bold text-slate-900 dark:text-slate-100">
              ${portfolio.equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span
              className={`text-[11px] font-medium ${
                totalReturnPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {totalReturnPct >= 0 ? '+' : ''}
              {totalReturnPct.toFixed(2)}%
            </span>
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Cash Available</div>
          <div className="mt-0.5 text-base font-semibold text-slate-800 tabular-nums dark:text-slate-200">
            ${portfolio.cash.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-sky-500/30 dark:bg-slate-900/80 dark:ring-sky-500/25">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Equities ({actualEqPct.toFixed(0)}%)</div>
          <div className="mt-0.5 flex items-baseline justify-between tabular-nums">
            <span className="text-sm font-bold text-sky-700 dark:text-sky-300">
              {portfolio.shares.toFixed(1)} sh
            </span>
            <span className="text-[11px] text-slate-700 dark:text-slate-300">
              ${positionValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </span>
          </div>
          {portfolio.shares > 0 && (
            <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
              <span>Avg: ${portfolio.avgCostBasis.toFixed(2)}</span>
              <TermInfo termKey="cost_basis" iconClassName="h-2.5 w-2.5" />
            </div>
          )}
        </div>

        <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-teal-500/30 dark:bg-slate-900/80 dark:ring-teal-500/25">
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>10Y Bonds ({actualBondPct.toFixed(0)}%)</span>
            <TermInfo termKey="ten_year_bond" />
          </div>
          <div className="mt-0.5 flex items-baseline justify-between tabular-nums">
            <span className="text-sm font-bold text-teal-700 dark:text-teal-300">
              {portfolio.bondShares.toFixed(1)} u
            </span>
            <span className="text-[11px] text-slate-700 dark:text-slate-300">
              ${bondValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
            Yield {bondYieldPct.toFixed(2)}% · Fees ${portfolio.totalFeesPaid.toFixed(0)}
          </div>
        </div>
      </div>

      {/* Stacked Allocation Bar */}
      <div className="flex flex-col gap-1">
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="bg-sky-500 transition-all" style={{ width: `${actualEqPct}%` }} />
          <div className="bg-teal-500 transition-all" style={{ width: `${actualBondPct}%` }} />
          <div className="bg-slate-400 transition-all dark:bg-slate-600" style={{ width: `${actualCashPct}%` }} />
        </div>
        <div className="flex items-center justify-between text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
          <span>
            <span className="text-sky-500 dark:text-sky-400">●</span> Eq {actualEqPct.toFixed(0)}%
          </span>
          <span>
            <span className="text-teal-500 dark:text-teal-400">●</span> 10Y Bond {actualBondPct.toFixed(0)}%
          </span>
          <span>
            <span className="text-slate-400">●</span> Cash {actualCashPct.toFixed(0)}%
          </span>
        </div>
      </div>

      {/* Asset Mode Switcher: Stocks vs Allocate vs Options */}
      <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
        <div className="flex rounded-lg bg-slate-100 p-0.5 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <button
            type="button"
            onClick={() => {
              setAssetMode('stocks');
              setFeedback(null);
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              assetMode === 'stocks'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Stocks
          </button>
          <button
            type="button"
            onClick={() => {
              setAssetMode('allocate');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              assetMode === 'allocate'
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <PieChart className="h-3 w-3" />
            Allocate
          </button>
          <button
            type="button"
            onClick={() => {
              setAssetMode('options');
              setFeedback(null);
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              assetMode === 'options'
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Options
          </button>
        </div>
        <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
          Mark: <strong className="text-slate-900 dark:text-slate-100">${currentPrice.toFixed(2)}</strong>
        </span>
      </div>

      {assetMode === 'allocate' ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Institutional Allocation
              <TermInfo termKey="asset_allocation" />
            </span>
            <button
              type="button"
              onClick={() => onOpenCoach('allocation')}
              className="inline-flex items-center gap-1 text-[11px] text-teal-600 hover:text-teal-500 dark:text-teal-400 dark:hover:text-teal-300"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Why Diversify?
            </button>
          </div>

          {/* Institutional Presets */}
          <div className="flex flex-wrap gap-1">
            {ALLOCATION_PRESETS.map((p) => {
              const active =
                targetEqPct === p.target.equityPct &&
                targetBondPct === p.target.bondPct &&
                targetCashPct === p.target.cashPct;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTargetEqPct(p.target.equityPct);
                    setTargetBondPct(p.target.bondPct);
                  }}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-teal-500/20 text-teal-700 ring-1 ring-teal-500/40 dark:bg-teal-500/25 dark:text-teal-300'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Sliders */}
          <div className="flex flex-col gap-2 rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200 dark:bg-slate-900/70 dark:ring-slate-800">
            <div>
              <div className="flex justify-between text-[11px] tabular-nums">
                <span className="font-medium text-sky-700 dark:text-sky-300">Equities</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {targetEqPct}% (${((investableTotal * targetEqPct) / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })})
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={targetEqPct}
                onChange={(e) => {
                  const nextEq = Number(e.target.value);
                  setTargetEqPct(nextEq);
                  if (nextEq + targetBondPct > 100) {
                    setTargetBondPct(100 - nextEq);
                  }
                }}
                className="mt-1 w-full accent-sky-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] tabular-nums">
                <span className="font-medium text-teal-700 dark:text-teal-300">10Y Treasuries (${bondPrice.toFixed(2)})</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {targetBondPct}% (${((investableTotal * targetBondPct) / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })})
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={targetBondPct}
                onChange={(e) => {
                  const nextBond = Number(e.target.value);
                  setTargetBondPct(nextBond);
                  if (targetEqPct + nextBond > 100) {
                    setTargetEqPct(100 - nextBond);
                  }
                }}
                className="mt-1 w-full accent-teal-500"
              />
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-[11px] tabular-nums dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">Cash Reserve (auto)</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {targetCashPct}% (${((investableTotal * targetCashPct) / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })})
              </span>
            </div>
          </div>

          {hasDrift && portfolio.targetAllocation && (
            <button
              type="button"
              disabled={isComplete}
              onClick={() => {
                const t = portfolio.targetAllocation!;
                setTargetEqPct(t.equityPct);
                setTargetBondPct(t.bondPct);
                const res = onRebalanceAllocation(t);
                if (res.ok) {
                  setFeedback({
                    type: 'ok',
                    text: `Rebalanced back to ${t.equityPct}% Eq / ${t.bondPct}% Bond / ${t.cashPct}% Cash`,
                  });
                }
              }}
              className="flex items-center justify-center gap-1.5 rounded-md bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-500/35 hover:bg-amber-500/25 disabled:opacity-40 dark:text-amber-300"
            >
              <RefreshCw className="h-3 w-3" />
              Drift {driftPct.toFixed(1)}% — Rebalance to {portfolio.targetAllocation.equityPct}/{portfolio.targetAllocation.bondPct}/{portfolio.targetAllocation.cashPct}
            </button>
          )}

          <button
            type="button"
            disabled={isComplete}
            onClick={() => {
              const res = onRebalanceAllocation({
                equityPct: targetEqPct,
                bondPct: targetBondPct,
                cashPct: targetCashPct,
              });
              if (res.ok) {
                setFeedback({
                  type: 'ok',
                  text: `Allocated ${targetEqPct}% Equities / ${targetBondPct}% 10Y Bonds / ${targetCashPct}% Cash`,
                });
              } else {
                setFeedback({ type: 'err', text: res.error ?? 'Rebalance failed.' });
              }
            }}
            className="w-full rounded-md bg-teal-600 py-2 text-xs font-semibold text-white transition hover:bg-teal-500 disabled:opacity-40"
          >
            Apply Allocation ({targetEqPct}/{targetBondPct}/{targetCashPct})
          </button>

          <p className="flex flex-wrap items-center gap-1 text-[10px] text-slate-500">
            <span>
              Equities: Price Return · 10Y Bonds: Total Return (coupon + duration/convexity). Rebalances are excluded from Overtrading Drag
            </span>
            <TermInfo termKey="overtrading_drag" iconClassName="h-2.5 w-2.5" />
          </p>
        </div>
      ) : assetMode === 'stocks' ? (
        <form onSubmit={handleSubmitStock} className="flex flex-col gap-2.5">
          {/* Order Type Tabs with Coach "?" triggers */}
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            {(
              [
                { id: 'market', label: 'Market' },
                { id: 'limit', label: 'Limit' },
                { id: 'stop_loss', label: 'Stop-Loss' },
              ] as const
            ).map((tab) => {
              const active = orderType === tab.id;
              return (
                <div key={tab.id} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => handleSelectOrderType(tab.id)}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-800 dark:text-sky-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      title={`Explain ${tab.label} order`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCoach(tab.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.stopPropagation();
                          onOpenCoach(tab.id);
                        }
                      }}
                      className="text-slate-400 hover:text-sky-600 dark:text-slate-500 dark:hover:text-sky-400"
                    >
                      <HelpCircle className="h-3 w-3" />
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Buy / Sell Toggle */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={orderType === 'stop_loss'}
              onClick={() => setSide('buy')}
              className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition ${
                side === 'buy'
                  ? 'bg-emerald-600/20 text-emerald-700 ring-1 ring-emerald-500/50 dark:bg-emerald-600/25 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 disabled:opacity-35 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Buy
            </button>
            <button
              type="button"
              onClick={() => setSide('sell')}
              className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition ${
                side === 'sell'
                  ? 'bg-rose-600/20 text-rose-700 ring-1 ring-rose-500/50 dark:bg-rose-600/25 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <ArrowDownRight className="h-3.5 w-3.5" />
              Sell
            </button>
          </div>

          {/* Share Quantity & Quick % */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <label htmlFor="shares-input">Shares</label>
              <div className="flex gap-1">
                {[0.25, 0.5, 1].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleSelectPct(pct)}
                    className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    {pct * 100}%
                  </button>
                ))}
              </div>
            </div>
            <input
              id="shares-input"
              type="number"
              step="0.01"
              min="0"
              value={sharesInput}
              onChange={(e) => setSharesInput(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {/* Trigger Price for Limit / Stop-Loss */}
          {orderType !== 'market' && (
            <div className="flex flex-col gap-1">
              <label htmlFor="trigger-input" className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>{orderType === 'limit' ? 'Limit Price ($)' : 'Stop-Loss Trigger ($)'}</span>
                <TermInfo termKey={orderType === 'limit' ? 'limit_order' : 'stop_loss_order'} />
              </label>
              <input
                id="trigger-input"
                type="number"
                step="0.01"
                min="0.01"
                value={triggerInput}
                onChange={(e) => setTriggerInput(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              Est. Notional: ${estimatedNotional.toFixed(2)}
              <TermInfo termKey="notional_value" />
            </span>
            <span className="inline-flex items-center gap-1">
              Est. Fee: ${estimatedFee.toFixed(2)}
              <TermInfo termKey="friction_slippage" />
            </span>
          </div>

          <button
            type="submit"
            disabled={isComplete}
            className={`w-full rounded-md py-2 text-xs font-semibold text-white transition disabled:opacity-40 ${
              side === 'buy'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            {orderType === 'market'
              ? `Submit Market ${side === 'buy' ? 'Buy' : 'Sell'}`
              : `Place ${orderType === 'limit' ? 'Limit' : 'Stop-Loss'} ${side === 'buy' ? 'Buy' : 'Sell'}`}
          </button>
        </form>
      ) : (
        <form onSubmit={handleSubmitOption} className="flex flex-col gap-2.5">
          {/* Call / Put Selector */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setOptionType('call')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition ${
                optionType === 'call'
                  ? 'bg-emerald-600/20 text-emerald-700 ring-1 ring-emerald-500/50 dark:bg-emerald-600/25 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span>Call (Bullish)</span>
              <TermInfo termKey="call_option" asSpan />
            </button>
            <button
              type="button"
              onClick={() => setOptionType('put')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition ${
                optionType === 'put'
                  ? 'bg-rose-600/20 text-rose-700 ring-1 ring-rose-500/50 dark:bg-rose-600/25 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span>Put (Bearish / Hedge)</span>
              <TermInfo termKey="put_option" asSpan />
            </button>
          </div>

          {/* Strike Offset Selector */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                Strike Price
                <TermInfo termKey="strike_price" />
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">${strikePrice.toFixed(2)}</span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[-0.1, -0.05, 0, 0.05, 0.1].map((off) => (
                <button
                  key={off}
                  type="button"
                  onClick={() => setStrikeOffsetPct(off)}
                  className={`rounded py-1 text-[10px] font-medium transition ${
                    strikeOffsetPct === off
                      ? 'bg-violet-500/20 text-violet-700 ring-1 ring-violet-500/40 dark:bg-violet-500/25 dark:text-violet-300'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {off === 0 ? 'ATM' : `${off > 0 ? '+' : ''}${off * 100}%`}
                </button>
              ))}
            </div>
          </div>

          {/* Expiry & Contracts */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                Expiration
                <TermInfo termKey="dte" />
              </span>
              <div className="grid grid-cols-3 gap-1">
                {[15, 30, 60].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDte(days)}
                    className={`rounded py-1 text-[11px] font-medium transition ${
                      dte === days
                        ? 'bg-violet-500/20 text-violet-700 ring-1 ring-violet-500/40 dark:bg-violet-500/25 dark:text-violet-300'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="contracts-input" className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Contracts (100 sh)</span>
                <TermInfo termKey="option_premium" />
              </label>
              <input
                id="contracts-input"
                type="number"
                step="1"
                min="1"
                value={contractsInput}
                onChange={(e) => setContractsInput(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 tabular-nums focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              Premium: ${optionPremium.toFixed(2)} / sh
              <TermInfo termKey="option_premium" />
            </span>
            <span>
              Total: ${(optionNotional + optionFee).toFixed(2)}
            </span>
          </div>

          <button
            type="submit"
            disabled={isComplete}
            className="w-full rounded-md bg-violet-600 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-40"
          >
            Buy to Open {contractsCount}x {optionType.toUpperCase()} (${(optionNotional + optionFee).toFixed(2)})
          </button>
        </form>
      )}

      {feedback && (
        <div
          className={`rounded-md px-2.5 py-1.5 text-[11px] ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300'
              : 'bg-rose-500/10 text-rose-700 ring-1 ring-rose-500/25 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Open Option Positions */}
      {portfolio.options.length > 0 && (
        <div className="border-t border-slate-200 pt-2.5 dark:border-slate-800">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Open Options ({portfolio.options.length})
          </div>
          <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto">
            {portfolio.options.map((opt) => {
              const remDte = Math.max(0, opt.expiryDay - currentDay);
              const curOptPrice = priceOption(currentPrice, opt.strike, remDte, opt.optionType);
              const pnl =
                (curOptPrice - opt.entryPrice) * CONTRACT_MULTIPLIER * opt.contracts;
              return (
                <div
                  key={opt.id}
                  className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] ring-1 ring-slate-200 dark:bg-slate-900/90 dark:ring-slate-800"
                >
                  <div className="tabular-nums">
                    <span
                      className={`font-semibold ${
                        opt.optionType === 'call' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {opt.contracts}x {opt.optionType.toUpperCase()} ${opt.strike.toFixed(2)}
                    </span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">({remDte}d)</span>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Mark ${curOptPrice.toFixed(2)} ·{' '}
                      <span className={pnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        {pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const res = onSellOption(opt.id);
                      if (res.ok) {
                        setFeedback({
                          type: 'ok',
                          text: `Closed ${opt.contracts}x ${opt.optionType.toUpperCase()} for $${res.proceeds?.toFixed(2)}`,
                        });
                      }
                    }}
                    className="rounded bg-rose-600/15 px-2 py-1 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-500/40 hover:bg-rose-600/25 dark:bg-rose-600/20 dark:text-rose-300 dark:hover:bg-rose-600/35"
                  >
                    Sell to Close
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pending Stock Orders */}
      {portfolio.pendingOrders.length > 0 && (
        <div className="border-t border-slate-200 pt-2.5 dark:border-slate-800">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pending Orders ({portfolio.pendingOrders.length})
          </div>
          <div className="flex max-h-28 flex-col gap-1.5 overflow-y-auto">
            {portfolio.pendingOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] ring-1 ring-slate-200 dark:bg-slate-900/90 dark:ring-slate-800"
              >
                <div className="tabular-nums">
                  <span
                    className={`font-semibold ${
                      ord.side === 'buy' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {ord.type === 'stop_loss' ? 'STOP' : 'LIMIT'} {ord.side.toUpperCase()}
                  </span>{' '}
                  <span className="text-slate-700 dark:text-slate-300">
                    {ord.shares.toFixed(2)} @ ${ord.triggerPrice?.toFixed(2)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onCancelOrder(ord.id)}
                  title="Cancel pending order"
                  className="text-slate-400 hover:text-rose-500 dark:text-slate-500 dark:hover:text-rose-400"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
