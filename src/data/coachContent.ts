import type { Candle, CoachTopic, IndicatorPoint } from '../types/market';

export interface CoachGuide {
  topic: CoachTopic;
  title: string;
  badge: string;
  summary: string;
  liveReading: string;
  proTip: string;
}

export function getCoachGuide(
  topic: CoachTopic,
  candle: Candle,
  indicator: IndicatorPoint
): CoachGuide {
  const price = `$${candle.close.toFixed(2)}`;

  switch (topic) {
    case 'sma': {
      const sma20 = indicator.sma20 !== null ? `$${indicator.sma20.toFixed(2)}` : 'Warming up (<20d)';
      const sma50 = indicator.sma50 !== null ? `$${indicator.sma50.toFixed(2)}` : 'Warming up (<50d)';
      let trendStatus = 'Waiting for 50 days of price history.';
      if (indicator.sma20 !== null && indicator.sma50 !== null) {
        trendStatus =
          indicator.sma20 > indicator.sma50
            ? `Bullish alignment: 20-SMA (${sma20}) is above 50-SMA (${sma50}).`
            : `Bearish alignment: 20-SMA (${sma20}) is below 50-SMA (${sma50}).`;
      }
      return {
        topic,
        title: '20 & 50-Day Simple Moving Averages',
        badge: 'Trend Indicator',
        summary:
          'SMAs smooth out daily noise by averaging recent closing prices. When the fast 20-day SMA crosses above the slower 50-day SMA, momentum is shifting upward; when it crosses below, the trend is weakening.',
        liveReading: `Current Close: ${price} | 20-SMA: ${sma20} | 50-SMA: ${sma50}. ${trendStatus}`,
        proTip:
          'Moving averages lag by design—they shine in sustained trends and whip-saw during sideways chop.',
      };
    }

    case 'rsi': {
      const rsiText = indicator.rsi14 !== null ? indicator.rsi14.toFixed(1) : 'Warming up (<14d)';
      let zone = 'Neutral momentum zone (30–70).';
      if (indicator.rsi14 !== null) {
        if (indicator.rsi14 >= 70) zone = 'Overbought (>70) — rally may be stretched.';
        else if (indicator.rsi14 <= 30) zone = 'Oversold (<30) — selling pressure may be exhausted.';
      }
      return {
        topic,
        title: 'Relative Strength Index (RSI 14)',
        badge: 'Momentum Oscillator',
        summary:
          'RSI measures the speed and size of recent price gains versus losses on a 0–100 scale. Readings above 70 suggest stretched buying (overbought), while readings below 30 suggest heavy selling (oversold).',
        liveReading: `Current RSI(14): ${rsiText}. ${zone}`,
        proTip:
          'In strong bubbles, RSI can stay above 70 for weeks—avoid shorting or selling solely because RSI is high without trend confirmation.',
      };
    }

    case 'drawdown': {
      const dd = `${indicator.drawdownPct.toFixed(2)}%`;
      return {
        topic,
        title: 'Peak-to-Trough Drawdown',
        badge: 'Risk Metric',
        summary:
          'Drawdown measures how far price has fallen from its highest closing peak so far. Recovering from a -50% drawdown requires a +100% gain, making loss control the cornerstone of compounding.',
        liveReading: `Current Drawdown from Peak: ${dd} (at ${price}).`,
        proTip:
          'Deep drawdowns (-10% to -40%) trigger panic capitulation. Plan your exit levels before a selloff begins.',
      };
    }

    case 'market':
      return {
        topic,
        title: 'Market Order',
        badge: 'Immediate Execution',
        summary:
          'A Market Order buys or sells immediately at the current market price. It guarantees execution right now, but gives you no control over price if volatility spikes.',
        liveReading: `Submitting a Market order now fills at today’s close of ${price}.`,
        proTip:
          'Frequent market orders rack up friction (0.05% per trade) and often reflect impulsive FOMO or panic.',
      };

    case 'limit':
      return {
        topic,
        title: 'Limit Order',
        badge: 'Price-Controlled Order',
        summary:
          'A Limit Order lets you set the exact maximum price you will pay (Limit Buy) or minimum price you will accept (Limit Sell). It only fills on future days if the market reaches your price or better.',
        liveReading: `Reference Close: ${price}. A Limit Buy below ${price} waits patiently for a dip.`,
        proTip:
          'Limit orders protect you from chasing green candles, though they may go unfilled if price runs away.',
      };

    case 'stop_loss':
      return {
        topic,
        title: 'Stop-Loss Order',
        badge: 'Downside Protection',
        summary:
          'A Stop-Loss sits below the current price and automatically triggers a sell if the stock drops to your stop level, capping your downside risk without needing to watch every tick.',
        liveReading: `Reference Close: ${price}. A Stop-Loss placed 8–10% below (${`$${(candle.close * 0.91).toFixed(2)}`}) limits catastrophic losses.`,
        proTip:
          'Gap Risk: If bad news hits overnight and the stock opens below your stop price, your Stop-Loss fills at the lower opening price.',
      };

    case 'allocation':
      return {
        topic,
        title: 'Asset Allocation & Rebalancing',
        badge: 'Portfolio Construction',
        summary:
          'Institutional portfolios split capital across Equities, 10-Year Treasuries, and Cash. In growth crashes (2000, 2008, 2020), falling yields lift bond prices and cushion equity losses; in inflation shocks (2022), rising rates can push both down simultaneously. Note: Equities track Price Return; 10Y Bonds track Total Return (coupon + duration/convexity), and Sharpe/Sortino use Rf = 0%.',
        liveReading: `Equities: ${price} | 10Y Bond Index: $${candle.bondClose.toFixed(2)} (Yield ${candle.bondYieldPct.toFixed(2)}%).`,
        proTip:
          'Periodic rebalancing systematically trims outperformers and adds to laggards, improving Sortino Ratio and capping max drawdown without triggering Overtrading Drag.',
      };
  }
}
