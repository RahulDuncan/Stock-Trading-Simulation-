import React, { useEffect, useState } from 'react';
import { BarChart3, Building2, Lock, Target, AlertTriangle } from 'lucide-react';
import { TermInfo } from './TermInfo';
import type { ForecastRating, MarketHalfYearEstimate } from '../types/market';

interface ForecastPanelProps {
  forecasts: MarketHalfYearEstimate[];
  currentDay: number;
  currentPrice: number;
}

export const ForecastPanel: React.FC<ForecastPanelProps> = ({
  forecasts,
  currentDay,
  currentPrice,
}) => {
  const unlockedCount = forecasts.filter((f) => f.startDay <= currentDay).length;
  const activeDefaultIdx = Math.max(0, unlockedCount - 1);
  const [selectedIdx, setSelectedIdx] = useState<number>(activeDefaultIdx);

  // Auto-advance to newly unlocked half-year when playback crosses a half-year boundary
  useEffect(() => {
    setSelectedIdx(activeDefaultIdx);
  }, [activeDefaultIdx]);

  if (forecasts.length === 0) return null;

  const safeIdx = Math.min(selectedIdx, Math.max(0, unlockedCount - 1));
  const selected = forecasts[safeIdx];

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800/90 dark:bg-[#0d1320]">
      {/* Header + Half-Year Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <BarChart3 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Half-Year Forecasts &amp; Market Estimates
          </h2>
        </div>
        <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
          {unlockedCount} / {forecasts.length} periods unlocked
        </span>
      </div>

      {/* Period Pills */}
      <div className="flex flex-wrap gap-1.5">
        {forecasts.map((f, idx) => {
          const isUnlocked = f.startDay <= currentDay;
          const isSelected = idx === safeIdx;
          const shortLabel = f.periodLabel.split(' (')[0];
          return (
            <button
              key={f.periodLabel}
              type="button"
              disabled={!isUnlocked}
              onClick={() => isUnlocked && setSelectedIdx(idx)}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                !isUnlocked
                  ? 'cursor-not-allowed bg-slate-100 text-slate-400 ring-1 ring-slate-200 dark:bg-slate-900/40 dark:text-slate-600 dark:ring-slate-800/60'
                  : isSelected
                    ? 'bg-sky-500/15 text-sky-700 ring-1 ring-sky-500/50 dark:bg-sky-500/20 dark:text-sky-300'
                    : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-900/80 dark:text-slate-400 dark:ring-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200'
              }`}
              title={
                isUnlocked
                  ? f.periodLabel
                  : `Unlocks on Day ${f.startDay + 1}`
              }
            >
              {!isUnlocked && <Lock className="h-2.5 w-2.5" />}
              {shortLabel}
              {!isUnlocked && (
                <span className="text-[10px] text-slate-400 tabular-nums dark:text-slate-600">
                  (D{f.startDay + 1})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selected && (
        <>
          {/* Market Estimates & Street Predictions */}
          <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Target className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                <span>Market Consensus — {selected.periodLabel}</span>
              </div>
              <div className="flex items-center gap-1">
                <StreetBiasBadge bias={selected.streetBias} />
                <TermInfo termKey="street_bias" />
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-md bg-white px-2.5 py-1.5 ring-1 ring-slate-200 dark:bg-slate-950/60 dark:ring-slate-800/70">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  Index Target
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  ${selected.consensusTargetLow} – ${selected.consensusTargetHigh}
                </div>
                <div className="text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                  Spot: ${currentPrice.toFixed(2)}
                </div>
              </div>

              <div className="rounded-md bg-white px-2.5 py-1.5 ring-1 ring-slate-200 dark:bg-slate-950/60 dark:ring-slate-800/70">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                  <span>Implied Move</span>
                  <TermInfo termKey="implied_move" iconClassName="h-2.5 w-2.5" />
                </div>
                <div className="mt-0.5 text-xs font-semibold text-sky-700 tabular-nums dark:text-sky-300">
                  {selected.impliedReturnPct}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Half-Year Est.</div>
              </div>

              <div className="rounded-md bg-white px-2.5 py-1.5 ring-1 ring-slate-200 dark:bg-slate-950/60 dark:ring-slate-800/70">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                  <span>EPS Growth</span>
                  <TermInfo termKey="eps_growth" iconClassName="h-2.5 w-2.5" />
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {selected.epsGrowthEst}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Consensus YoY</div>
              </div>

              <div className="rounded-md bg-white px-2.5 py-1.5 ring-1 ring-slate-200 dark:bg-slate-950/60 dark:ring-slate-800/70">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                  <span>Vol Outlook</span>
                  <TermInfo termKey="volatility_outlook" iconClassName="h-2.5 w-2.5" />
                </div>
                <div className="mt-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  {selected.volatilityOutlook}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Implied Regime</div>
              </div>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-200">Street Prediction: </span>
              {selected.macroPrediction}
            </p>
            <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300/90">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              <span>
                <span className="font-semibold">Key Risk: </span>
                {selected.keyRisk}
              </span>
            </div>
          </div>

          {/* Company Half-Year Forecasts */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              <span>Bellwether Company Forecasts</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {selected.companyForecasts.map((co) => (
                <div
                  key={co.ticker}
                  className="flex flex-col justify-between rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200 dark:bg-slate-900/70 dark:ring-slate-800"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:bg-slate-800 dark:text-sky-300">
                            {co.ticker}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {co.companyName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{co.sector}</div>
                      </div>
                      <RatingBadge rating={co.rating} />
                    </div>

                    <p className="mt-2 text-[11px] leading-snug text-slate-700 dark:text-slate-300">{co.note}</p>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-slate-200 pt-2 text-[10px] tabular-nums dark:border-slate-800/80">
                    <div>
                      <span className="text-slate-500">Rev Est</span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{co.revenueGrowthEst}</div>
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-0.5 text-slate-500">
                        EPS Est
                        <TermInfo termKey="eps_growth" iconClassName="h-2.5 w-2.5" />
                      </span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{co.epsEst}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">Target</span>
                      <div className="font-semibold text-sky-700 dark:text-sky-300">{co.targetMovePct}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const StreetBiasBadge: React.FC<{ bias: MarketHalfYearEstimate['streetBias'] }> = ({ bias }) => {
  const styles: Record<MarketHalfYearEstimate['streetBias'], string> = {
    Bullish: 'bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300',
    Bearish: 'bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300',
    Cautious: 'bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300',
    Divided: 'bg-violet-500/15 text-violet-700 ring-violet-500/30 dark:text-violet-300',
    Neutral: 'bg-slate-200 text-slate-700 ring-slate-300 dark:bg-slate-700/40 dark:text-slate-300 dark:ring-slate-600/40',
  };
  return (
    <span
      className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ring-1 ${styles[bias]}`}
    >
      Street Bias: {bias}
    </span>
  );
};

const RatingBadge: React.FC<{ rating: ForecastRating }> = ({ rating }) => {
  const styles: Record<ForecastRating, string> = {
    'Strong Buy': 'bg-emerald-500/20 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300',
    Outperform: 'bg-sky-500/20 text-sky-700 ring-sky-500/40 dark:text-sky-300',
    Hold: 'bg-slate-200 text-slate-700 ring-slate-300 dark:bg-slate-700/50 dark:text-slate-300 dark:ring-slate-600/50',
    Underperform: 'bg-amber-500/20 text-amber-700 ring-amber-500/40 dark:text-amber-300',
    Sell: 'bg-rose-500/20 text-rose-700 ring-rose-500/40 dark:text-rose-300',
  };
  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${styles[rating]}`}
    >
      {rating}
    </span>
  );
};
