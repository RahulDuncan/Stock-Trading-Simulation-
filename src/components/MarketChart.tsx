import React, { useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
} from 'lightweight-charts';
import { HelpCircle, Layers } from 'lucide-react';
import { TermInfo } from './TermInfo';
import type {
  Candle,
  CoachTopic,
  IndicatorPoint,
  NewsEvent,
  Order,
  TradeFill,
} from '../types/market';

interface MarketChartProps {
  candles: Candle[];
  indicators: IndicatorPoint[];
  newsEvents: NewsEvent[];
  currentDay: number;
  playerTrades: TradeFill[];
  botTrades: TradeFill[];
  pendingOrders: Order[];
  showBotMarkers: boolean;
  onOpenCoach: (topic: CoachTopic) => void;
  theme: 'dark' | 'light';
}

export const MarketChart: React.FC<MarketChartProps> = ({
  candles,
  indicators,
  newsEvents,
  currentDay,
  playerTrades,
  botTrades,
  pendingOrders,
  showBotMarkers,
  onOpenCoach,
  theme,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const sma20SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const sma50SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bondSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const rsiSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const timeToDayLabelRef = useRef<Map<string, string>>(new Map());

  const [showSma, setShowSma] = useState(true);
  const [showBonds, setShowBonds] = useState(true);

  const currentCandle = candles[currentDay];
  const prevCandle = candles[Math.max(0, currentDay - 1)];
  const currentInd = indicators[currentDay];
  const dayChangePct =
    prevCandle && prevCandle.close > 0
      ? ((currentCandle.close - prevCandle.close) / prevCandle.close) * 100
      : 0;

  // Initialize chart once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: '#0b101b' },
        textColor: '#94a3b8',
        fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
      },
      grid: {
        vertLines: { color: '#162032' },
        horzLines: { color: '#162032' },
      },
      crosshair: {
        vertLine: { color: '#475569', labelBackgroundColor: '#1e293b' },
        horzLine: { color: '#475569', labelBackgroundColor: '#1e293b' },
      },
      rightPriceScale: {
        borderColor: '#1e293b',
      },
      localization: {
        timeFormatter: (time: Time) => timeToDayLabelRef.current.get(String(time)) ?? String(time),
      },
      timeScale: {
        borderColor: '#1e293b',
        rightOffset: 6,
        barSpacing: 7,
        tickMarkFormatter: (time: Time) =>
          timeToDayLabelRef.current.get(String(time)) ?? '',
      },
      width: el.clientWidth,
      height: el.clientHeight || 480,
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#f43f5e',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#f43f5e',
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    });
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    const sma20Series = chart.addSeries(LineSeries, {
      color: '#38bdf8',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      title: 'SMA 20',
    });

    const sma50Series = chart.addSeries(LineSeries, {
      color: '#a78bfa',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      title: 'SMA 50',
    });

    const bondSeries = chart.addSeries(LineSeries, {
      color: '#14b8a6',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
      title: '10Y Bond',
    });

    // RSI(14) in pane 1
    const rsiSeries = chart.addSeries(
      LineSeries,
      {
        color: '#f59e0b',
        lineWidth: 2,
        priceLineVisible: false,
        title: 'RSI 14',
      },
      1
    );
    rsiSeries.createPriceLine({
      price: 70,
      color: 'rgba(244, 63, 94, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: 'OB 70',
    });
    rsiSeries.createPriceLine({
      price: 30,
      color: 'rgba(16, 185, 129, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: 'OS 30',
    });

    // Set relative pane heights (main pane ~75%, RSI pane ~25%)
    const panes = chart.panes();
    if (panes.length >= 2) {
      panes[0].setHeight(350);
      panes[1].setHeight(115);
    }

    const markersPlugin = createSeriesMarkers(candleSeries, []);

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    sma20SeriesRef.current = sma20Series;
    sma50SeriesRef.current = sma50Series;
    bondSeriesRef.current = bondSeries;
    rsiSeriesRef.current = rsiSeries;
    markersPluginRef.current = markersPlugin;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({ width, height });
        }
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  // Sync chart theme colors when light/dark mode toggles
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const isDark = theme === 'dark';
    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#0b101b' : '#ffffff' },
        textColor: isDark ? '#94a3b8' : '#475569',
      },
      grid: {
        vertLines: { color: isDark ? '#162032' : '#e2e8f0' },
        horzLines: { color: isDark ? '#162032' : '#e2e8f0' },
      },
      crosshair: {
        vertLine: {
          color: isDark ? '#475569' : '#94a3b8',
          labelBackgroundColor: isDark ? '#1e293b' : '#334155',
        },
        horzLine: {
          color: isDark ? '#475569' : '#94a3b8',
          labelBackgroundColor: isDark ? '#1e293b' : '#334155',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1e293b' : '#cbd5e1',
      },
      timeScale: {
        borderColor: isDark ? '#1e293b' : '#cbd5e1',
      },
    });
  }, [theme]);

  // Sync visible data up to currentDay
  useEffect(() => {
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    const sma20Series = sma20SeriesRef.current;
    const sma50Series = sma50SeriesRef.current;
    const bondSeries = bondSeriesRef.current;
    const rsiSeries = rsiSeriesRef.current;
    const markersPlugin = markersPluginRef.current;
    if (
      !candleSeries ||
      !volumeSeries ||
      !sma20Series ||
      !sma50Series ||
      !bondSeries ||
      !rsiSeries ||
      !markersPlugin
    ) {
      return;
    }

    const dayMap = new Map<string, string>();
    for (const c of candles) {
      dayMap.set(c.time, `Day ${c.dayIndex + 1}`);
    }
    timeToDayLabelRef.current = dayMap;

    const visibleCandles = candles.slice(0, currentDay + 1);
    const visibleIndicators = indicators.slice(0, currentDay + 1);

    candleSeries.setData(
      visibleCandles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    volumeSeries.setData(
      visibleCandles.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)',
      }))
    );

    if (showSma) {
      sma20Series.setData(
        visibleIndicators
          .filter((ind) => ind.sma20 !== null)
          .map((ind) => ({
            time: candles[ind.dayIndex].time as Time,
            value: ind.sma20!,
          }))
      );
      sma50Series.setData(
        visibleIndicators
          .filter((ind) => ind.sma50 !== null)
          .map((ind) => ({
            time: candles[ind.dayIndex].time as Time,
            value: ind.sma50!,
          }))
      );
    } else {
      sma20Series.setData([]);
      sma50Series.setData([]);
    }

    if (showBonds) {
      bondSeries.setData(
        visibleCandles.map((c) => ({
          time: c.time as Time,
          value: c.bondClose,
        }))
      );
    } else {
      bondSeries.setData([]);
    }

    rsiSeries.setData(
      visibleIndicators
        .filter((ind) => ind.rsi14 !== null)
        .map((ind) => ({
          time: candles[ind.dayIndex].time as Time,
          value: ind.rsi14!,
        }))
    );

    // Markers: News events, Player trades, and optional Trend Bot trades
    const markers: SeriesMarker<Time>[] = [];

    for (const n of newsEvents) {
      if (n.dayIndex <= currentDay) {
        markers.push({
          time: candles[n.dayIndex].time as Time,
          position: 'aboveBar',
          color: n.isShock
            ? n.sentiment === 'bullish'
              ? '#10b981'
              : '#f43f5e'
            : '#f59e0b',
          shape: n.isShock ? 'square' : 'circle',
          text: n.isShock ? '⚡' : 'N',
        });
      }
    }

    for (const t of playerTrades) {
      if (t.dayIndex <= currentDay && t.asset !== 'bond') {
        markers.push({
          time: candles[t.dayIndex].time as Time,
          position: t.side === 'buy' ? 'belowBar' : 'aboveBar',
          color: t.side === 'buy' ? '#10b981' : '#f43f5e',
          shape: t.side === 'buy' ? 'arrowUp' : 'arrowDown',
          text: t.isRebalance ? 'REB' : t.side === 'buy' ? 'YOU B' : 'YOU S',
        });
      }
    }

    if (showBotMarkers) {
      for (const bt of botTrades) {
        if (bt.dayIndex <= currentDay) {
          markers.push({
            time: candles[bt.dayIndex].time as Time,
            position: bt.side === 'buy' ? 'belowBar' : 'aboveBar',
            color: '#38bdf8',
            shape: bt.side === 'buy' ? 'arrowUp' : 'arrowDown',
            text: bt.side === 'buy' ? 'BOT B' : 'BOT S',
          });
        }
      }
    }

    markers.sort((a, b) => (String(a.time) < String(b.time) ? -1 : String(a.time) > String(b.time) ? 1 : 0));
    markersPlugin.setMarkers(markers);

    // Price lines for pending Limit & Stop-Loss orders
    for (const pl of priceLinesRef.current) {
      candleSeries.removePriceLine(pl);
    }
    priceLinesRef.current = [];

    for (const ord of pendingOrders) {
      if (ord.triggerPrice === undefined) continue;
      const isStop = ord.type === 'stop_loss';
      const pl = candleSeries.createPriceLine({
        price: ord.triggerPrice,
        color: isStop ? '#f59e0b' : '#38bdf8',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `${isStop ? 'STOP' : 'LIMIT'} ${ord.side.toUpperCase()}`,
      });
      priceLinesRef.current.push(pl);
    }
  }, [
    candles,
    indicators,
    newsEvents,
    currentDay,
    playerTrades,
    botTrades,
    pendingOrders,
    showBotMarkers,
    showSma,
    showBonds,
  ]);

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800/90 dark:bg-[#0b101b]">
      {/* Chart Header with Live OHLCV + Clickable Coach Mode Indicator Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-800/80 dark:bg-[#0d1320]">
        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <span className="font-semibold text-slate-900 dark:text-slate-200">Day {currentCandle.dayIndex + 1}</span>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            O <span className="text-slate-800 dark:text-slate-200">${currentCandle.open.toFixed(2)}</span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            H <span className="text-slate-800 dark:text-slate-200">${currentCandle.high.toFixed(2)}</span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            L <span className="text-slate-800 dark:text-slate-200">${currentCandle.low.toFixed(2)}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            C <span className="font-semibold text-slate-900 dark:text-slate-100">${currentCandle.close.toFixed(2)}</span>
            <TermInfo termKey="ohlcv" />
          </span>
          <span
            className={`font-semibold ${
              dayChangePct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {dayChangePct >= 0 ? '+' : ''}
            {dayChangePct.toFixed(2)}%
          </span>
        </div>

        {/* Clickable Indicator Pills -> Coach Mode */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setShowSma((v) => !v)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ring-1 transition ${
              showSma
                ? 'bg-sky-500/15 text-sky-700 ring-sky-500/30 dark:text-sky-300'
                : 'bg-white text-slate-500 ring-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700'
            }`}
          >
            <Layers className="h-3 w-3" />
            SMAs
          </button>

          <button
            onClick={() => setShowBonds((v) => !v)}
            title="Toggle 10-Year US Treasury Total Return Index (Day 1 = $100)"
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ring-1 transition ${
              showBonds
                ? 'bg-teal-500/15 text-teal-700 ring-teal-500/30 dark:text-teal-300'
                : 'bg-white text-slate-500 ring-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700'
            }`}
          >
            10Y Bond: ${currentCandle.bondClose.toFixed(1)} ({currentCandle.bondYieldPct.toFixed(2)}%)
            <TermInfo termKey="ten_year_bond" asSpan />
          </button>

          <button
            onClick={() => onOpenCoach('sma')}
            className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[11px] font-medium text-sky-700 ring-1 ring-slate-300 transition hover:bg-slate-100 tabular-nums dark:bg-slate-900 dark:text-sky-300 dark:ring-slate-700 dark:hover:bg-slate-800"
          >
            SMA20/50:{' '}
            {currentInd.sma20 !== null ? `$${currentInd.sma20.toFixed(1)}` : '—'} /{' '}
            {currentInd.sma50 !== null ? `$${currentInd.sma50.toFixed(1)}` : '—'}
            <HelpCircle className="h-3 w-3 text-slate-400" />
          </button>

          <button
            onClick={() => onOpenCoach('rsi')}
            className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[11px] font-medium text-amber-700 ring-1 ring-slate-300 transition hover:bg-slate-100 tabular-nums dark:bg-slate-900 dark:text-amber-300 dark:ring-slate-700 dark:hover:bg-slate-800"
          >
            RSI(14): {currentInd.rsi14 !== null ? currentInd.rsi14.toFixed(1) : '—'}
            <HelpCircle className="h-3 w-3 text-slate-400" />
          </button>

          <button
            onClick={() => onOpenCoach('drawdown')}
            className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[11px] font-medium text-rose-700 ring-1 ring-slate-300 transition hover:bg-slate-100 tabular-nums dark:bg-slate-900 dark:text-rose-300 dark:ring-slate-700 dark:hover:bg-slate-800"
          >
            Drawdown: {currentInd.drawdownPct.toFixed(1)}%
            <HelpCircle className="h-3 w-3 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Chart Canvas */}
      <div ref={containerRef} className="h-[480px] w-full" />
    </div>
  );
};
