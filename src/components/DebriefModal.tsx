import React, { useEffect, useRef } from 'react';
import { ColorType, createChart, LineSeries, type Time } from 'lightweight-charts';
import { Award, Brain, CheckCircle2, AlertTriangle, X, RotateCcw, ArrowRight } from 'lucide-react';
import { TermInfo } from './TermInfo';
import type { GlossaryKey } from '../data/glossary';
import type { BotSnapshot, DebriefReport, PortfolioState } from '../types/market';

interface DebriefModalProps {
  report: DebriefReport;
  playerPortfolio: PortfolioState;
  bots: BotSnapshot[];
  onClose: () => void;
  onReplay: () => void;
  onNextRegime: () => void;
  theme: 'dark' | 'light';
}

const BIAS_GLOSSARY_MAP: Record<DebriefReport['biases'][number]['type'], GlossaryKey> = {
  fomo_chasing: 'fomo',
  panic_capitulation: 'panic_selling',
  overtrading_drag: 'overtrading_drag',
};

export const DebriefModal: React.FC<DebriefModalProps> = ({
  report,
  playerPortfolio,
  bots,
  onClose,
  onReplay,
  onNextRegime,
  theme,
}) => {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);

  // Render 4-way equity curve comparison
  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;

    const isDark = theme === 'dark';

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#0b101b' : '#ffffff' },
        textColor: isDark ? '#94a3b8' : '#475569',
      },
      grid: {
        vertLines: { color: isDark ? '#162032' : '#e2e8f0' },
        horzLines: { color: isDark ? '#162032' : '#e2e8f0' },
      },
      rightPriceScale: { borderColor: isDark ? '#1e293b' : '#cbd5e1' },
      timeScale: { borderColor: isDark ? '#1e293b' : '#cbd5e1' },
      width: el.clientWidth,
      height: 220,
    });

    const candles = report.regime.candles;
    const toSeriesData = (curve: number[]) =>
      curve.map((val, idx) => ({
        time: (candles[idx]?.time ?? `2020-01-02`) as Time,
        value: val,
      }));

    const playerLine = chart.addSeries(LineSeries, {
      color: '#38bdf8',
      lineWidth: 3,
      title: 'You',
    });
    playerLine.setData(toSeriesData(playerPortfolio.equityCurve));

    const botColors: Record<string, string> = {
      buy_and_hold: '#10b981',
      dca: '#a78bfa',
      trend_follower: '#f59e0b',
      balanced_60_40: '#14b8a6',
    };

    for (const bot of bots) {
      const line = chart.addSeries(LineSeries, {
        color: botColors[bot.id] ?? '#94a3b8',
        lineWidth: 2,
        title: bot.name,
      });
      line.setData(toSeriesData(bot.portfolio.equityCurve));
    }

    chart.timeScale().fitContent();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: entry.contentRect.width });
        }
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [report, playerPortfolio, bots, theme]);

  const rows = [
    { label: 'You (Student)', metrics: report.playerMetrics, highlight: true },
    { label: 'Buy & Hold', metrics: report.botMetrics.buy_and_hold, highlight: false },
    { label: 'DCA Bot', metrics: report.botMetrics.dca, highlight: false },
    { label: 'Trend Bot', metrics: report.botMetrics.trend_follower, highlight: false },
    { label: '60/40 Balanced', metrics: report.botMetrics.balanced_60_40, highlight: false },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm dark:bg-black/75">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-[#0d1320]">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Award className="h-5 w-5 text-amber-500 dark:text-amber-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Mystery Regime Revealed · {report.regime.mysteryCodename}
              </span>
              <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-500/30 dark:text-sky-300">
                {report.regime.actualTicker} · {report.regime.actualDateRange}
              </span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              {report.regime.realTitle}
            </h2>
            <p className="mt-0.5 text-xs text-sky-700 dark:text-sky-300">{report.regime.historicalAnalog}</p>
            <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {report.regime.description}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Debrief"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-5 overflow-y-auto p-6">
          {/* Equity Curve Chart */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#0b101b]">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Equity Curve Comparison ($100,000 Start)
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className="text-sky-600 dark:text-sky-400">● You</span>
                <span className="text-emerald-600 dark:text-emerald-400">● Buy &amp; Hold</span>
                <span className="text-violet-600 dark:text-violet-400">● DCA Bot</span>
                <span className="text-amber-600 dark:text-amber-400">● Trend Bot</span>
                <span className="text-teal-600 dark:text-teal-400">● 60/40 Balanced</span>
              </div>
            </div>
            <div ref={chartContainerRef} className="h-[220px] w-full" />
          </div>

          {/* 5-Way Performance & Risk Analytics Table */}
          <div className="flex flex-col gap-1.5">
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-slate-100 text-[11px] uppercase tracking-wider text-slate-600 dark:bg-slate-900/90 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">Participant</th>
                    <th className="px-3 py-2.5">Return</th>
                    <th className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1">
                        CAGR
                        <TermInfo termKey="cagr" />
                      </span>
                    </th>
                    <th className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1">
                        Ann. Vol
                        <TermInfo termKey="annualized_vol" />
                      </span>
                    </th>
                    <th className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1">
                        Max DD
                        <TermInfo termKey="max_drawdown" />
                      </span>
                    </th>
                    <th className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1">
                        Sharpe
                        <TermInfo termKey="sharpe_ratio" />
                      </span>
                    </th>
                    <th className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1">
                        Sortino
                        <TermInfo termKey="sortino_ratio" />
                      </span>
                    </th>
                    <th className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1">
                        Win Rate
                        <TermInfo termKey="win_rate" />
                      </span>
                    </th>
                    <th className="px-3 py-2.5">Trades</th>
                    <th className="px-3 py-2.5">Fees</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                  {rows.map((r) => (
                    <tr
                      key={r.label}
                      className={r.highlight ? 'bg-sky-500/10 font-semibold' : 'bg-white dark:bg-[#0b101b]'}
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-900 dark:text-slate-100">{r.label}</td>
                      <td
                        className={`px-3 py-2.5 ${
                          r.metrics.totalReturnPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {r.metrics.totalReturnPct >= 0 ? '+' : ''}
                        {r.metrics.totalReturnPct.toFixed(2)}%
                      </td>
                      <td
                        className={`px-3 py-2.5 ${
                          r.metrics.cagrPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {r.metrics.cagrPct >= 0 ? '+' : ''}
                        {r.metrics.cagrPct.toFixed(2)}%
                      </td>
                      <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200">
                        {r.metrics.annualizedVolPct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 text-rose-600 dark:text-rose-400">
                        {r.metrics.maxDrawdownPct.toFixed(2)}%
                      </td>
                      <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200">
                        {r.metrics.sharpeRatio !== null ? r.metrics.sharpeRatio.toFixed(2) : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200">
                        {r.metrics.sortinoRatio !== null ? r.metrics.sortinoRatio.toFixed(2) : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200">
                        {r.metrics.winRatePct !== null ? `${r.metrics.winRatePct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">{r.metrics.tradeCount}</td>
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                        ${r.metrics.totalFeesPaid.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">
              Methodology: Risk-free rate (Rf) = 0% for Sharpe &amp; Sortino · Equities: Price Return (ex-dividends) · 10Y Bonds: Total Return (coupon + duration/convexity).
            </p>
          </div>

          {/* Behavioral Bias Analysis */}
          <div>
            <div className="mb-2.5 flex items-center gap-2">
              <Brain className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Behavioral Bias Audit
              </h3>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {report.biases.map((b) => {
                const badgeColor =
                  b.severity === 'high'
                    ? 'bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300'
                    : b.severity === 'moderate'
                      ? 'bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300'
                      : 'bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300';

                return (
                  <div
                    key={b.type}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {b.label}
                        <TermInfo termKey={BIAS_GLOSSARY_MAP[b.type]} />
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ring-1 ${badgeColor}`}
                      >
                        {b.severity} ({b.score}/100)
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {b.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3-Point Personalized Coaching Summary */}
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              Personalized 3-Point Coaching Summary
            </h3>
            <ul className="mt-2.5 flex flex-col gap-2">
              {report.coachingSummary.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-slate-800 dark:text-slate-200">
                  {idx === 1 && report.biases.some((b) => b.score >= 25) ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span className="leading-relaxed">{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-3.5 dark:border-slate-800">
          <button
            onClick={onReplay}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay Regime
          </button>
          <button
            onClick={onNextRegime}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
          >
            Next Mystery Regime
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
