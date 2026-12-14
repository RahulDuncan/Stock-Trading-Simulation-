import React from 'react';
import { BookOpen, X, Sparkles } from 'lucide-react';
import { getCoachGuide } from '../data/coachContent';
import type { Candle, CoachTopic, IndicatorPoint } from '../types/market';

interface CoachDrawerProps {
  isOpen: boolean;
  topic: CoachTopic;
  onSelectTopic: (topic: CoachTopic) => void;
  onClose: () => void;
  candle: Candle;
  indicator: IndicatorPoint;
}

const TOPICS: Array<{ id: CoachTopic; label: string }> = [
  { id: 'sma', label: '20/50 SMA' },
  { id: 'rsi', label: 'RSI (14)' },
  { id: 'drawdown', label: 'Drawdown' },
  { id: 'market', label: 'Market Order' },
  { id: 'limit', label: 'Limit Order' },
  { id: 'stop_loss', label: 'Stop-Loss' },
];

export const CoachDrawer: React.FC<CoachDrawerProps> = ({
  isOpen,
  topic,
  onSelectTopic,
  onClose,
  candle,
  indicator,
}) => {
  if (!isOpen) return null;

  const guide = getCoachGuide(topic, candle, indicator);

  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0d1320]">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Coach Mode</h2>
          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300">
            Live Chart Context
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close Coach Mode"
          className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Topic Selector */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        {TOPICS.map((t) => (
          <button
            key={t.id}
            onClick={() => onSelectTopic(t.id)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              topic === t.id
                ? 'bg-sky-500/15 text-sky-700 ring-1 ring-sky-500/40 dark:bg-sky-500/20 dark:text-sky-300'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Guide Body */}
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div>
          <span className="inline-block rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            {guide.badge}
          </span>
          <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100">{guide.title}</h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{guide.summary}</p>
        </div>

        <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-sky-500/30 dark:bg-slate-900/90">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <Sparkles className="h-3.5 w-3.5" />
            Right Now on Day {candle.dayIndex + 1}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-800 tabular-nums dark:text-slate-200">
            {guide.liveReading}
          </p>
        </div>

        <div className="rounded-lg bg-amber-500/10 p-3 ring-1 ring-amber-500/25">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Trader&rsquo;s Discipline Tip
          </div>
          <p className="mt-1 text-xs leading-relaxed text-amber-900/90 dark:text-amber-100/90">{guide.proTip}</p>
        </div>
      </div>
    </aside>
  );
};
