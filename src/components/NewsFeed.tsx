import React, { useState } from 'react';
import { Newspaper, TrendingUp, TrendingDown, Minus, Zap } from 'lucide-react';
import type { NewsEvent } from '../types/market';

interface NewsFeedProps {
  newsEvents: NewsEvent[];
  currentDay: number;
}

export const NewsFeed: React.FC<NewsFeedProps> = ({ newsEvents, currentDay }) => {
  const [filterMode, setFilterMode] = useState<'all' | 'shocks'>('all');

  // Strict anti-spoiler filter: only show news up to currentDay
  const unlocked = newsEvents
    .filter((n) => n.dayIndex <= currentDay)
    .sort((a, b) => b.dayIndex - a.dayIndex);

  const unlockedShocks = unlocked.filter((n) => n.isShock);
  const displayed = filterMode === 'shocks' ? unlockedShocks : unlocked;
  const breakingToday = unlocked.find((n) => n.dayIndex === currentDay);

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800/90 dark:bg-[#0d1320]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Newspaper className="h-4 w-4 text-amber-500 dark:text-amber-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Macro News &amp; Shock Wire
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md bg-slate-100 p-0.5 text-[10px] ring-1 ring-slate-200 dark:bg-slate-900/90 dark:ring-slate-800">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`rounded px-2 py-0.5 font-medium transition ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              All ({unlocked.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('shocks')}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition ${
                filterMode === 'shocks'
                  ? 'bg-rose-500/20 text-rose-700 dark:bg-rose-500/25 dark:text-rose-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Zap className="h-2.5 w-2.5" /> Shocks ({unlockedShocks.length})
            </button>
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            {unlocked.length} / {newsEvents.length} unlocked
          </span>
        </div>
      </div>

      {breakingToday && (
        <div
          className={`rounded-lg p-2.5 ring-1 ${
            breakingToday.isShock
              ? breakingToday.sentiment === 'bullish'
                ? 'bg-emerald-500/15 ring-emerald-500/45'
                : 'bg-rose-500/15 ring-rose-500/45'
              : 'bg-amber-500/15 ring-amber-500/40'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-1.5 text-[10px] font-bold uppercase tracking-wider ${
              breakingToday.isShock
                ? breakingToday.sentiment === 'bullish'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-300'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {breakingToday.isShock ? (
                <Zap className="h-3 w-3 animate-pulse" />
              ) : (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500 dark:bg-amber-400" />
              )}
              {breakingToday.isShock ? 'Shock Event Today' : 'Breaking Today'} — Day{' '}
              {breakingToday.dayIndex + 1}
            </span>
            {breakingToday.isShock && breakingToday.shockPct !== undefined && (
              <span className="rounded bg-white/80 px-1.5 py-0.5 tabular-nums dark:bg-slate-950/60">
                {breakingToday.shockPct > 0 ? '+' : ''}
                {breakingToday.shockPct.toFixed(1)}% Gap
              </span>
            )}
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
            {breakingToday.headline}
          </div>
          <div className="mt-1 text-[11px] text-slate-700 dark:text-slate-200/85">
            {breakingToday.impactSummary}
          </div>
        </div>
      )}

      <div className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-1">
        {displayed.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            {filterMode === 'shocks'
              ? 'No shock events unlocked yet.'
              : 'No macro headlines yet. Step forward or click “Jump to News”.'}
          </p>
        ) : (
          displayed.map((item) => (
            <div
              key={`${item.dayIndex}-${item.headline}`}
              className={`rounded-lg p-2.5 ring-1 ${
                item.isShock
                  ? 'bg-rose-50/60 ring-rose-500/35 dark:bg-slate-900/95'
                  : 'bg-slate-50 ring-slate-200 dark:bg-slate-900/75 dark:ring-slate-800'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] uppercase tracking-wider">
                <span className="flex items-center gap-1.5 font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                  Day {item.dayIndex + 1} · {item.category.replace('_', ' ')}
                  {item.isShock && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                        item.sentiment === 'bullish'
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      <Zap className="h-2.5 w-2.5" />
                      SHOCK
                      {item.shockPct !== undefined &&
                        ` ${item.shockPct > 0 ? '+' : ''}${item.shockPct.toFixed(1)}%`}
                    </span>
                  )}
                </span>
                <SentimentBadge sentiment={item.sentiment} />
              </div>
              <div className="mt-1 text-xs font-medium text-slate-900 dark:text-slate-200">{item.headline}</div>
              <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{item.impactSummary}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const SentimentBadge: React.FC<{ sentiment: NewsEvent['sentiment'] }> = ({ sentiment }) => {
  if (sentiment === 'bullish') {
    return (
      <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
        <TrendingUp className="h-3 w-3" /> Bullish
      </span>
    );
  }
  if (sentiment === 'bearish') {
    return (
      <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400">
        <TrendingDown className="h-3 w-3" /> Bearish
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400">
      <Minus className="h-3 w-3" /> Neutral
    </span>
  );
};
