import React from 'react';
import { Bot, Eye, EyeOff, BarChart3 } from 'lucide-react';
import { computePerformanceMetrics } from '../analytics/metrics';
import { TermInfo } from './TermInfo';
import type { GlossaryKey } from '../data/glossary';
import type { BotSnapshot, PortfolioState } from '../types/market';

interface BotLeaderboardProps {
  player: PortfolioState;
  bots: BotSnapshot[];
  showBotMarkers: boolean;
  onToggleBotMarkers: () => void;
}

const BOT_GLOSSARY_MAP: Record<string, GlossaryKey> = {
  buy_and_hold: 'buy_and_hold',
  dca: 'dca',
  trend_follower: 'trend_following',
  balanced_60_40: 'balanced_60_40',
};

export const BotLeaderboard: React.FC<BotLeaderboardProps> = ({
  player,
  bots,
  showBotMarkers,
  onToggleBotMarkers,
}) => {
  const rows = [
    {
      id: 'player',
      name: 'You (Student)',
      equity: player.equity,
      isPlayer: true,
      rationale: `${player.trades.length} trade${player.trades.length === 1 ? '' : 's'} executed`,
    },
    ...bots.map((b) => ({
      id: b.id,
      name: b.name,
      equity: b.portfolio.equity,
      isPlayer: false,
      rationale: b.latestRationale,
    })),
  ].sort((a, b) => b.equity - a.equity);

  const trendBot = bots.find((b) => b.id === 'trend_follower');
  const recentTrendTrades = trendBot ? [...trendBot.portfolio.trades].reverse().slice(0, 6) : [];
  const playerMetrics = computePerformanceMetrics(player);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800/90 dark:bg-[#0d1320]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Bot className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            AI Tutor Benchmarks
          </h2>
        </div>
        <button
          onClick={onToggleBotMarkers}
          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ring-1 transition ${
            showBotMarkers
              ? 'bg-sky-500/15 text-sky-700 ring-sky-500/30 dark:text-sky-300'
              : 'bg-slate-100 text-slate-500 ring-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700'
          }`}
        >
          {showBotMarkers ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          Trend Markers
        </button>
      </div>

      {/* Live Standings */}
      <div className="flex flex-col gap-1.5">
        {rows.map((r, idx) => {
          const retPct = ((r.equity - 100_000) / 100_000) * 100;
          const botTerm = BOT_GLOSSARY_MAP[r.id];
          return (
            <div
              key={r.id}
              className={`rounded-lg px-2.5 py-2 text-xs ring-1 ${
                r.isPlayer
                  ? 'bg-sky-500/10 ring-sky-500/35'
                  : 'bg-slate-50 ring-slate-200 dark:bg-slate-900/70 dark:ring-slate-800'
              }`}
            >
              <div className="flex items-center justify-between tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-slate-200">
                  #{idx + 1} {r.name}
                  {botTerm && <TermInfo termKey={botTerm} />}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-slate-700 dark:text-slate-300">
                    ${r.equity.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  </span>
                  <span
                    className={`font-semibold ${
                      retPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {retPct >= 0 ? '+' : ''}
                    {retPct.toFixed(2)}%
                  </span>
                </div>
              </div>
              <div className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400" title={r.rationale}>
                {r.rationale}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Risk Analytics Strip (Player) */}
      <div className="border-t border-slate-200 pt-2.5 dark:border-slate-800">
        <div className="mb-1.5 flex items-center justify-between">
          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <BarChart3 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Your Live Risk Analytics
          </div>
          <span className="text-[10px] text-slate-500">Rf = 0%</span>
        </div>
        <div className="grid grid-cols-5 gap-1 text-center tabular-nums">
          <div className="rounded bg-slate-50 px-1 py-1 ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800">
            <div className="inline-flex items-center justify-center gap-0.5 text-[9px] uppercase text-slate-500">
              <span>CAGR</span>
              <TermInfo termKey="cagr" iconClassName="h-2.5 w-2.5" />
            </div>
            <div
              className={`text-[11px] font-semibold ${
                playerMetrics.cagrPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {playerMetrics.cagrPct >= 0 ? '+' : ''}
              {playerMetrics.cagrPct.toFixed(1)}%
            </div>
          </div>
          <div className="rounded bg-slate-50 px-1 py-1 ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800">
            <div className="inline-flex items-center justify-center gap-0.5 text-[9px] uppercase text-slate-500">
              <span>Vol</span>
              <TermInfo termKey="annualized_vol" iconClassName="h-2.5 w-2.5" />
            </div>
            <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
              {playerMetrics.annualizedVolPct.toFixed(1)}%
            </div>
          </div>
          <div className="rounded bg-slate-50 px-1 py-1 ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800">
            <div className="inline-flex items-center justify-center gap-0.5 text-[9px] uppercase text-slate-500">
              <span>MaxDD</span>
              <TermInfo termKey="max_drawdown" iconClassName="h-2.5 w-2.5" />
            </div>
            <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {playerMetrics.maxDrawdownPct.toFixed(1)}%
            </div>
          </div>
          <div className="rounded bg-slate-50 px-1 py-1 ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800">
            <div className="inline-flex items-center justify-center gap-0.5 text-[9px] uppercase text-slate-500">
              <span>Sharpe</span>
              <TermInfo termKey="sharpe_ratio" iconClassName="h-2.5 w-2.5" />
            </div>
            <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
              {playerMetrics.sharpeRatio !== null ? playerMetrics.sharpeRatio.toFixed(2) : '—'}
            </div>
          </div>
          <div className="rounded bg-slate-50 px-1 py-1 ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800">
            <div className="inline-flex items-center justify-center gap-0.5 text-[9px] uppercase text-slate-500">
              <span>Sortino</span>
              <TermInfo termKey="sortino_ratio" iconClassName="h-2.5 w-2.5" />
            </div>
            <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
              {playerMetrics.sortinoRatio !== null ? playerMetrics.sortinoRatio.toFixed(2) : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Plain-English Trend Bot Trade Log */}
      <div className="border-t border-slate-200 pt-2.5 dark:border-slate-800">
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Trend Bot Plain-English Log
        </div>
        {recentTrendTrades.length === 0 ? (
          <p className="text-[11px] text-slate-500">
            No Trend Bot trades yet (waiting for 50-day SMA warm-up &amp; crossover).
          </p>
        ) : (
          <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto pr-1">
            {recentTrendTrades.map((t) => (
              <div
                key={t.id}
                className="rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-800"
              >
                <span className="font-semibold text-sky-600 dark:text-sky-400">Day {t.dayIndex + 1}:</span>{' '}
                <span className="text-slate-700 dark:text-slate-300">{t.rationale}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
