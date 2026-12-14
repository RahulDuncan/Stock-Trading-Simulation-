import React from 'react';
import {
  Play,
  Pause,
  SkipForward,
  Newspaper,
  RotateCcw,
  Award,
  Activity,
  ShieldCheck,
  Sun,
  Moon,
} from 'lucide-react';
import { TermInfo } from './TermInfo';
import type { RegimeId } from '../types/market';

export type PlaybackSpeed = 1 | 5 | 20;

interface TopBarProps {
  regimes: Array<{ id: RegimeId; mysteryCodename: string }>;
  selectedRegime: RegimeId;
  onSelectRegime: (id: RegimeId) => void;
  currentDay: number;
  totalDays: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  onTogglePlay: () => void;
  onStepDay: () => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onJumpToNews: () => void;
  frictionEnabled: boolean;
  onToggleFriction: () => void;
  onReset: () => void;
  onOpenDebrief: () => void;
  isComplete: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  regimes,
  selectedRegime,
  onSelectRegime,
  currentDay,
  totalDays,
  isPlaying,
  speed,
  onTogglePlay,
  onStepDay,
  onChangeSpeed,
  onJumpToNews,
  frictionEnabled,
  onToggleFriction,
  onReset,
  onOpenDebrief,
  isComplete,
  theme,
  onToggleTheme,
}) => {
  const progressPct = Math.round(((currentDay + 1) / totalDays) * 100);

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 transition-colors dark:border-slate-800/90 dark:bg-[#0d1320]">
      {/* Left: Brand & Mystery Regime Selector */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 ring-1 ring-sky-500/30 dark:text-sky-400">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Market Replay Academy
              </h1>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                Mystery Mode
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Historical Price Action &amp; Behavioral Finance Lab
            </p>
          </div>
        </div>

        <div className="hidden h-6 w-px bg-slate-200 sm:block dark:bg-slate-800" />

        <div className="flex items-center gap-1.5">
          {regimes.map((r) => {
            const active = r.id === selectedRegime;
            return (
              <button
                key={r.id}
                onClick={() => onSelectRegime(r.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-sky-500/15 text-sky-700 ring-1 ring-sky-500/40 dark:bg-sky-500/20 dark:text-sky-300'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-900/70 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {r.mysteryCodename}
              </button>
            );
          })}
        </div>
      </div>

      {/* Center: Day Progress & Playback Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-2 flex min-w-[120px] flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            <span>Day {currentDay + 1} / {totalDays}</span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <button
          onClick={onTogglePlay}
          disabled={isComplete}
          className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {isPlaying ? 'Pause' : 'Play'}
        </button>

        <button
          onClick={onStepDay}
          disabled={isComplete || isPlaying}
          title="Step 1 Trading Day"
          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-700"
        >
          <SkipForward className="h-3.5 w-3.5" />
          Step +1d
        </button>

        <div className="flex items-center rounded-md bg-slate-100 p-0.5 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          {([1, 5, 20] as PlaybackSpeed[]).map((s) => (
            <button
              key={s}
              onClick={() => onChangeSpeed(s)}
              className={`rounded px-2 py-1 text-[11px] font-medium tabular-nums transition ${
                speed === s
                  ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-700 dark:text-sky-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>

        <button
          onClick={onJumpToNews}
          disabled={isComplete}
          className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-700 ring-1 ring-amber-500/30 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40 dark:text-amber-300"
        >
          <Newspaper className="h-3.5 w-3.5" />
          Jump to News
        </button>
      </div>

      {/* Right: Theme Toggle, Friction Toggle, Reset, & Finish/Debrief */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex items-center justify-center rounded-md bg-slate-100 p-1.5 text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-700"
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-sky-600" />
          )}
        </button>

        <button
          onClick={onToggleFriction}
          title="Toggle 0.05% commission/slippage per trade"
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ring-1 transition ${
            frictionEnabled
              ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300'
              : 'bg-slate-100 text-slate-600 ring-slate-300 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Friction 0.05%: {frictionEnabled ? 'ON' : 'OFF'}</span>
          <TermInfo termKey="friction_slippage" asSpan />
        </button>

        <button
          onClick={onReset}
          title="Reset current regime"
          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>

        <button
          onClick={onOpenDebrief}
          className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
        >
          <Award className="h-3.5 w-3.5" />
          Finish &amp; Debrief
        </button>
      </div>
    </header>
  );
};
