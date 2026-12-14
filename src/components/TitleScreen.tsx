import React, { useEffect } from 'react';
import {
  Activity,
  ArrowRight,
  ShieldCheck,
  Bot,
  Brain,
  Newspaper,
  Sun,
  Moon,
  Compass,
  Lightbulb,
  Landmark,
} from 'lucide-react';
import { TermInfo } from './TermInfo';
import type { RegimeId } from '../types/market';

interface TitleScreenProps {
  regimes: Array<{
    id: RegimeId;
    mysteryCodename: string;
    realTitle: string;
    historicalAnalog: string;
  }>;
  selectedRegime: RegimeId;
  onSelectRegime: (id: RegimeId) => void;
  onEnter: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  regimes,
  selectedRegime,
  onSelectRegime,
  onEnter,
  theme,
  onToggleTheme,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        onEnter();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onEnter]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-8 text-slate-900 transition-colors dark:bg-[#090d16] dark:text-slate-100">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8 dark:border-slate-800 dark:bg-[#0d1320] dark:shadow-2xl">
        {/* Brand Header & Light/Dark Toggle */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 ring-1 ring-sky-500/30 dark:text-sky-400">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
                  Market Replay Academy
                </h1>
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                  Mystery Mode
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Interactive Historical Stock, Bond &amp; Options Simulator
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-sky-600" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>

        {/* Front Page Description: What You Can Do, Why It Matters, & Banking/Finance Link */}
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              <Compass className="h-4 w-4" />
              What You Can Do
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Replay 500-day anonymized historical market eras day-by-day. Execute{' '}
              <span className="font-medium text-slate-800 dark:text-slate-100">Market</span>,{' '}
              <span className="font-medium text-slate-800 dark:text-slate-100">Limit</span>, and{' '}
              <span className="font-medium text-slate-800 dark:text-slate-100">Stop-Loss</span>{' '}
              orders across stocks, rebalance into{' '}
              <span className="inline-flex items-center gap-0.5 font-medium text-slate-800 dark:text-slate-100">
                10Y Bonds
                <TermInfo termKey="ten_year_bond" />
              </span>
              , hedge with{' '}
              <span className="inline-flex items-center gap-0.5 font-medium text-slate-800 dark:text-slate-100">
                Calls &amp; Puts
                <TermInfo termKey="put_option" />
              </span>
              , and test your strategy against 4 algorithmic benchmark bots.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Lightbulb className="h-4 w-4" />
              Why It&rsquo;s Important
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Years of boom-and-bust cycles are compressed into minutes so you can practice risk
              management without risking real capital. Clicking the{' '}
              <span className="font-medium text-slate-800 dark:text-slate-100">info icons</span>{' '}
              explains institutional jargon in plain English while the debrief uncovers hidden
              biases like{' '}
              <span className="inline-flex items-center gap-0.5 font-medium text-slate-800 dark:text-slate-100">
                FOMO
                <TermInfo termKey="fomo" />
              </span>{' '}
              and{' '}
              <span className="inline-flex items-center gap-0.5 font-medium text-slate-800 dark:text-slate-100">
                Panic Selling
                <TermInfo termKey="panic_selling" />
              </span>
              .
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              <Landmark className="h-4 w-4" />
              Banking &amp; Finance Link
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Mirrors core desks in modern finance:{' '}
              <span className="font-medium text-slate-800 dark:text-slate-100">
                Asset Management
              </span>{' '}
              (60/40 allocation,{' '}
              <span className="inline-flex items-center gap-0.5 font-medium text-slate-800 dark:text-slate-100">
                Sharpe
                <TermInfo termKey="sharpe_ratio" />
              </span>
              , drawdown control),{' '}
              <span className="font-medium text-slate-800 dark:text-slate-100">
                Sales &amp; Trading
              </span>{' '}
              (order execution, technicals, options), and{' '}
              <span className="font-medium text-slate-800 dark:text-slate-100">
                Macro Research
              </span>{' '}
              (rate regimes,{' '}
              <span className="inline-flex items-center gap-0.5 font-medium text-slate-800 dark:text-slate-100">
                EPS
                <TermInfo termKey="eps_growth" />
              </span>{' '}
              estimates, and market shocks).
            </p>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 dark:bg-slate-900/70 dark:ring-slate-800">
            <Newspaper className="h-4 w-4 text-amber-500 dark:text-amber-400" />
            <div className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              Real Market History
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              500-day anonymized eras
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 dark:bg-slate-900/70 dark:ring-slate-800">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <div className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              Stocks, Bonds, Options
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Asset allocation</span>
              <TermInfo termKey="asset_allocation" />
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 dark:bg-slate-900/70 dark:ring-slate-800">
            <Bot className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <div className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              4 AI Tutor Bots
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>B&amp;H, DCA</span>
              <TermInfo termKey="dca" />
              <span>, Trend, 60/40</span>
              <TermInfo termKey="balanced_60_40" />
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 dark:bg-slate-900/70 dark:ring-slate-800">
            <Brain className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <div className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              Risk &amp; Bias Audit
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Sharpe</span>
              <TermInfo termKey="sharpe_ratio" />
              <span>, CAGR</span>
              <TermInfo termKey="cagr" />
              <span>&amp; Max DD</span>
              <TermInfo termKey="max_drawdown" />
            </div>
          </div>
        </div>

        {/* Scenario Selector */}
        <div className="mt-6">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Choose Your Mystery Scenario
            </h2>
            <span className="text-[11px] text-slate-500">
              Regime identity is hidden until Debrief
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {regimes.map((r, idx) => {
              const active = r.id === selectedRegime;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectRegime(r.id)}
                  className={`flex flex-col items-start rounded-xl p-4 text-left ring-1 transition ${
                    active
                      ? 'bg-sky-500/10 ring-sky-500/60 dark:bg-sky-500/15'
                      : 'bg-slate-50 ring-slate-200 hover:bg-slate-100 hover:ring-slate-300 dark:bg-slate-900/70 dark:ring-slate-800 dark:hover:bg-slate-900 dark:hover:ring-slate-700'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {r.mysteryCodename}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        active
                          ? 'bg-sky-500/20 text-sky-700 dark:bg-sky-500/25 dark:text-sky-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      Scenario {idx + 1}
                    </span>
                  </div>
                  <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    500 Trading Days · $100,000 Starting Cash
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Enter Button */}
        <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-5 dark:border-slate-800">
          <span className="text-xs text-slate-500">
            Tip: Press{' '}
            <kbd className="rounded bg-slate-200 px-1.5 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Enter
            </kbd>{' '}
            to start
          </span>
          <button
            type="button"
            onClick={onEnter}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-600/20 transition hover:bg-sky-500"
          >
            Enter Market Replay
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
