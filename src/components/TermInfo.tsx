import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import { FINANCIAL_GLOSSARY, type GlossaryCategory, type GlossaryKey } from '../data/glossary';

interface TermInfoProps {
  termKey: GlossaryKey;
  className?: string;
  iconClassName?: string;
  asSpan?: boolean;
}

const CATEGORY_BADGE_CLASSES: Record<GlossaryCategory, string> = {
  'Risk & Return':
    'bg-sky-500/15 text-sky-700 ring-sky-500/30 dark:text-sky-300',
  'Orders & Execution':
    'bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300',
  'Options & Derivatives':
    'bg-violet-500/15 text-violet-700 ring-violet-500/30 dark:text-violet-300',
  'Portfolio & Macro':
    'bg-teal-500/15 text-teal-700 ring-teal-500/30 dark:text-teal-300',
  'Technical Analysis':
    'bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300',
  'Behavioral Finance':
    'bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300',
};

export const TermInfo: React.FC<TermInfoProps> = ({
  termKey,
  className = '',
  iconClassName = 'h-3 w-3',
  asSpan = false,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    placement: 'bottom',
  });
  const triggerRef = useRef<HTMLElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const entry = FINANCIAL_GLOSSARY[termKey];

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 288; // w-72
    const estimatedHeight = 185;
    const margin = 8;

    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'top' | 'bottom' =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight ? 'top' : 'bottom';

    const rawLeft = rect.left + rect.width / 2 - popoverWidth / 2;
    const left = Math.max(margin, Math.min(rawLeft, window.innerWidth - popoverWidth - margin));
    const top = placement === 'bottom' ? rect.bottom + 6 : rect.top - 6;

    setCoords({ top, left, placement });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  const handleToggle = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen((prev) => !prev);
  };

  const triggerClasses = `inline-flex items-center justify-center rounded-full p-0.5 text-slate-400 transition hover:text-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/50 dark:text-slate-400 dark:hover:text-sky-400 ${className}`;

  const popover = open
    ? createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={entry.term}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
          }}
          className="z-[100] w-72 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-xl ring-1 ring-black/5 dark:border-slate-700 dark:bg-[#0f172a] dark:ring-white/10"
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ring-1 ${
                CATEGORY_BADGE_CLASSES[entry.category]
              }`}
            >
              {entry.category}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close term explanation"
              className="rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <h4 className="mt-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
            {entry.term}
          </h4>

          <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            {entry.definition}
          </p>

          <div className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] leading-relaxed text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-900/90 dark:text-slate-300 dark:ring-slate-800">
            <span className="font-semibold text-sky-600 dark:text-sky-400">Why it matters: </span>
            {entry.whyItMatters}
          </div>
        </div>,
        document.body
      )
    : null;

  if (asSpan) {
    return (
      <>
        <span
          ref={(node) => {
            triggerRef.current = node;
          }}
          role="button"
          tabIndex={0}
          aria-label={`Explain ${entry.term}`}
          aria-expanded={open}
          title={`What is ${entry.term}?`}
          onClick={handleToggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              handleToggle(e);
            }
          }}
          className={`cursor-pointer ${triggerClasses}`}
        >
          <Info className={iconClassName} />
        </span>
        {popover}
      </>
    );
  }

  return (
    <>
      <button
        ref={(node) => {
          triggerRef.current = node;
        }}
        type="button"
        aria-label={`Explain ${entry.term}`}
        aria-expanded={open}
        title={`What is ${entry.term}?`}
        onClick={handleToggle}
        className={triggerClasses}
      >
        <Info className={iconClassName} />
      </button>
      {popover}
    </>
  );
};
