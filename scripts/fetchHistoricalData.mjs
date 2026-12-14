import fs from 'node:fs';
import path from 'node:path';

const ERAS = [
  {
    id: 'bubble_crash',
    symbol: '^IXIC',
    actualTicker: 'Nasdaq Composite (^IXIC)',
    startDate: '1999-10-01',
    endDate: '2001-11-15',
  },
  {
    id: 'credit_crisis',
    symbol: '^GSPC',
    actualTicker: 'S&P 500 (^GSPC)',
    startDate: '2007-10-01',
    endDate: '2009-11-15',
  },
  {
    id: 'v_recovery',
    symbol: '^GSPC',
    actualTicker: 'S&P 500 (^GSPC)',
    startDate: '2019-10-01',
    endDate: '2021-11-15',
  },
  {
    id: 'inflation_chop',
    symbol: '^GSPC',
    actualTicker: 'S&P 500 (^GSPC)',
    startDate: '2021-11-01',
    endDate: '2023-12-15',
  },
];

function toUnixSeconds(dateStr, offsetDays = 0) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return Math.floor(d.getTime() / 1000);
}

function formatDateUTC(unixSec) {
  const d = new Date(unixSec * 1000);
  return d.toISOString().slice(0, 10);
}

function formatMonthYear(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

async function fetchYahooChart(symbol, period1, period2) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?period1=${period1}&period2=${period2}&interval=1d&events=history`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    },
  });

  if (!res.ok) {
    throw new Error(`Yahoo Finance HTTP ${res.status} for ${symbol}`);
  }

  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result) {
    throw new Error(`No chart result returned for ${symbol}`);
  }

  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0];
  if (!quote || timestamps.length === 0) {
    throw new Error(`Empty quote series for ${symbol}`);
  }

  const rows = [];
  for (let i = 0; i < timestamps.length; i++) {
    const date = formatDateUTC(timestamps[i]);
    const open = quote.open?.[i];
    const high = quote.high?.[i];
    const low = quote.low?.[i];
    const close = quote.close?.[i];
    const volume = quote.volume?.[i];
    if (
      Number.isFinite(open) &&
      Number.isFinite(high) &&
      Number.isFinite(low) &&
      Number.isFinite(close) &&
      close > 0
    ) {
      rows.push({
        date,
        open,
        high,
        low,
        close,
        volume: Number.isFinite(volume) && volume > 0 ? volume : 0,
      });
    }
  }
  return rows;
}

function computeParBondDuration(yPrev) {
  if (yPrev <= 1e-8) return 10;
  const r = yPrev / 2;
  return (1 - Math.pow(1 + r, -20)) / yPrev;
}

function computeParBondConvexity(yPrev) {
  const r = Math.max(0, yPrev) / 2;
  let convSum = 0;
  for (let k = 1; k <= 20; k++) {
    const cf = k === 20 ? 1 + r : r;
    convSum += (k * (k + 1) * cf) / Math.pow(1 + r, k);
  }
  return convSum / (4 * Math.pow(1 + r, 2));
}

async function buildDatasets() {
  const datasets = {};

  for (const era of ERAS) {
    console.log(`Fetching ${era.id} (${era.symbol}) from ${era.startDate}...`);
    const p1Equity = toUnixSeconds(era.startDate, 0);
    const p1Tnx = toUnixSeconds(era.startDate, -14); // 14-day buffer for Day 0 back-fill
    const p2 = toUnixSeconds(era.endDate, 0);

    const [eqRaw, tnxRaw] = await Promise.all([
      fetchYahooChart(era.symbol, p1Equity, p2),
      fetchYahooChart('^TNX', p1Tnx, p2),
    ]);

    if (eqRaw.length < 500) {
      throw new Error(`${era.id}: expected >= 500 equity rows, got ${eqRaw.length}`);
    }

    const eqSlice = eqRaw.slice(0, 500);
    const tnxByDate = new Map();
    for (const row of tnxRaw) {
      if (Number.isFinite(row.close) && row.close >= 0) {
        tnxByDate.set(row.date, row.close);
      }
    }

    // Find initial yield on or before Day 0 (from 14-day buffer)
    const day0Date = eqSlice[0].date;
    let lastValidYieldPct = null;
    for (const row of tnxRaw) {
      if (row.date <= day0Date && Number.isFinite(row.close)) {
        lastValidYieldPct = row.close;
      }
    }
    if (lastValidYieldPct === null) {
      // Fallback: first available yield in tnxRaw
      const first = tnxRaw.find((r) => Number.isFinite(r.close));
      if (!first) throw new Error(`${era.id}: no valid ^TNX yields found`);
      lastValidYieldPct = first.close;
    }

    const scale = 100 / eqSlice[0].close;
    const packedRows = [];
    let bondIndex = 100;
    let prevYieldDec = lastValidYieldPct / 100;
    let prevVolume = 1_500_000;

    // Track stats & largest daily moves for news alignment
    let peak = -Infinity;
    let maxDD = 0;
    const moves = [];

    for (let i = 0; i < 500; i++) {
      const r = eqSlice[i];

      // Forward-fill ^TNX on bond-only market holidays (e.g., Columbus / Veterans Day)
      const rawTnx = tnxByDate.get(r.date);
      const yieldPct = Number.isFinite(rawTnx) ? rawTnx : lastValidYieldPct;
      lastValidYieldPct = yieldPct;
      const yieldDec = yieldPct / 100;

      if (i > 0) {
        const dy = yieldDec - prevYieldDec;
        const dMod = computeParBondDuration(prevYieldDec);
        const convexity = computeParBondConvexity(prevYieldDec);
        const rBond = prevYieldDec / 252 - dMod * dy + 0.5 * convexity * dy * dy;
        bondIndex = bondIndex * (1 + rBond);
      }
      prevYieldDec = yieldDec;

      let open = Number((r.open * scale).toFixed(2));
      let close = i === 0 ? 100.0 : Number((r.close * scale).toFixed(2));
      let high = Number((r.high * scale).toFixed(2));
      let low = Number((r.low * scale).toFixed(2));

      // Enforce OHLC invariants after 2-decimal rounding
      const bodyHigh = Math.max(open, close);
      const bodyLow = Math.min(open, close);
      if (high < bodyHigh) high = bodyHigh;
      if (low > bodyLow) low = bodyLow;

      const vol = r.volume > 0 ? r.volume : prevVolume;
      prevVolume = vol;

      const bondClose = i === 0 ? 100.0 : Number(bondIndex.toFixed(2));
      const yieldRounded = Number(yieldPct.toFixed(2));

      // Validate finite non-NaN invariants
      const vals = [open, high, low, close, vol, bondClose, yieldRounded];
      if (vals.some((v) => !Number.isFinite(v) || Number.isNaN(v))) {
        throw new Error(`${era.id} day ${i}: non-finite value detected`);
      }
      if (open <= 0 || high <= 0 || low <= 0 || close <= 0 || bondClose <= 0 || vol <= 0) {
        throw new Error(`${era.id} day ${i}: non-positive value detected`);
      }

      if (close > peak) peak = close;
      const dd = ((close - peak) / peak) * 100;
      if (dd < maxDD) maxDD = dd;

      if (i > 0) {
        const prevClose = packedRows[i - 1][3] / 100;
        const pctMove = ((close - prevClose) / prevClose) * 100;
        moves.push({ dayIndex: i, date: r.date, pctMove, close });
      }

      packedRows.push([
        Math.round(open * 100),
        Math.round(high * 100),
        Math.round(low * 100),
        Math.round(close * 100),
        Math.max(1, Math.round(vol / 1000)),
        Math.round(bondClose * 100),
        Math.round(yieldRounded * 100),
      ]);
    }

    if (packedRows.length !== 500) {
      throw new Error(`${era.id}: expected 500 rows, got ${packedRows.length}`);
    }

    const actualDateRange = `${formatMonthYear(eqSlice[0].date)} – ${formatMonthYear(eqSlice[499].date)}`;
    datasets[era.id] = {
      actualTicker: era.actualTicker,
      actualDateRange,
      rows: packedRows,
    };

    const endClose = packedRows[499][3] / 100;
    const endBond = packedRows[499][5] / 100;
    console.log(
      `  -> ${era.id} (${actualDateRange}): Peak $${peak.toFixed(2)}, End $${endClose.toFixed(
        2
      )}, MaxDD ${maxDD.toFixed(1)}%, 10Y Bond End $${endBond.toFixed(2)}`
    );
    const topShocks = [...moves]
      .sort((a, b) => Math.abs(b.pctMove) - Math.abs(a.pctMove))
      .slice(0, 8);
    console.log(
      `     Top shocks: ${topShocks
        .map((m) => `d${m.dayIndex}(${m.pctMove >= 0 ? '+' : ''}${m.pctMove.toFixed(1)}%)`)
        .join(', ')}`
    );
  }

  const outPath = path.join(process.cwd(), 'src', 'data', 'historicalDatasets.ts');
  const content = `// Auto-generated by scripts/fetchHistoricalData.mjs — DO NOT EDIT MANUALLY
import type { RegimeId } from '../types/market';

export interface CompressedHistoricalDataset {
  actualTicker: string;
  actualDateRange: string;
  /**
   * Compact 500-day tuples:
   * [openCents, highCents, lowCents, closeCents, volumeThousands, bondCloseCents, bondYieldBps]
   */
  rows: Array<[number, number, number, number, number, number, number]>;
}

export const HISTORICAL_DATASETS: Record<RegimeId, CompressedHistoricalDataset> = ${JSON.stringify(
    datasets
  )};
`;

  fs.writeFileSync(outPath, content, 'utf8');
  const sizeKb = (Buffer.byteLength(content, 'utf8') / 1024).toFixed(1);
  console.log(`\nWrote ${outPath} (${sizeKb} KB)`);
}

buildDatasets().catch((err) => {
  console.error(err);
  process.exit(1);
});
