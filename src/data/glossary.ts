export type GlossaryCategory =
  | 'Risk & Return'
  | 'Orders & Execution'
  | 'Options & Derivatives'
  | 'Portfolio & Macro'
  | 'Technical Analysis'
  | 'Behavioral Finance';

export interface GlossaryEntry {
  term: string;
  category: GlossaryCategory;
  definition: string;
  whyItMatters: string;
}

export const FINANCIAL_GLOSSARY = {
  total_equity: {
    term: 'Total Equity (Net Asset Value)',
    category: 'Portfolio & Macro',
    definition:
      'The total market value of your account: available cash plus the current value of all stock shares, 10-year bonds, and open option contracts.',
    whyItMatters:
      'Banks and fund managers track Total Equity (NAV) daily to measure overall performance and calculate returns.',
  },
  cost_basis: {
    term: 'Average Cost Basis',
    category: 'Portfolio & Macro',
    definition:
      'The average price per share you paid across all your stock purchases in the current position.',
    whyItMatters:
      'Comparing the current market price to your cost basis tells you whether your position is sitting on an unrealized gain or loss.',
  },
  ten_year_bond: {
    term: '10-Year US Treasury Bond',
    category: 'Portfolio & Macro',
    definition:
      'A 10-year government debt security that pays regular interest (yield). Bond prices move inversely to interest rates: when yields fall, bond prices rise, and vice versa.',
    whyItMatters:
      'Treasuries are the cornerstone "safe-haven" asset in banking and portfolio management, often cushioning portfolios when stocks crash.',
  },
  asset_allocation: {
    term: 'Asset Allocation & Rebalancing',
    category: 'Portfolio & Macro',
    definition:
      'Dividing a portfolio across asset classes (such as Equities, Bonds, and Cash) and periodically resetting weights back to target percentages when market moves cause drift.',
    whyItMatters:
      'Institutional research shows asset allocation drives the majority of long-term portfolio risk and return—often more than individual stock picking.',
  },
  overtrading_drag: {
    term: 'Overtrading Drag',
    category: 'Behavioral Finance',
    definition:
      'The erosion of portfolio returns caused by trading too frequently, which racks up commissions, bid-ask spreads, and whipsaw losses.',
    whyItMatters:
      'Even a tiny 0.05% fee compounds into significant drag over hundreds of trades if turnover is high.',
  },
  market_order: {
    term: 'Market Order',
    category: 'Orders & Execution',
    definition:
      'An instruction to buy or sell an asset immediately at the best available current market price.',
    whyItMatters:
      'Guarantees immediate execution, which is useful when speed matters, though you accept whatever price the market is offering.',
  },
  limit_order: {
    term: 'Limit Order',
    category: 'Orders & Execution',
    definition:
      'An order to buy or sell only at a specific price or better—buying at or below your limit price, or selling at or above it.',
    whyItMatters:
      'Gives you strict price control and avoids overpaying, though the order may never fill if the market never reaches your target.',
  },
  stop_loss_order: {
    term: 'Stop-Loss Order',
    category: 'Orders & Execution',
    definition:
      'A protective order that automatically triggers a market sell if the asset drops to or below your chosen trigger price.',
    whyItMatters:
      'Institutional trading desks use stop-losses to cap downside risk and prevent small losses from turning into catastrophic drawdowns.',
  },
  notional_value: {
    term: 'Notional Value',
    category: 'Orders & Execution',
    definition:
      'The total dollar size of a trade or position (Share Price × Number of Shares, or Option Premium × 100 × Contracts).',
    whyItMatters:
      'Helps traders understand their true dollar exposure before committing capital.',
  },
  friction_slippage: {
    term: 'Trading Friction & Slippage (0.05%)',
    category: 'Orders & Execution',
    definition:
      'Real-world transaction costs including brokerage commissions, exchange fees, and the bid-ask spread incurred every time you trade.',
    whyItMatters:
      'Strategies that look profitable with zero fees can fail in real markets once execution friction is factored in.',
  },
  call_option: {
    term: 'Call Option',
    category: 'Options & Derivatives',
    definition:
      'A contract giving the buyer the right (but not the obligation) to buy 100 shares of the underlying asset at a fixed strike price before expiration.',
    whyItMatters:
      'Calls provide leveraged upside exposure when you expect prices to rise, with your maximum loss capped at the premium paid.',
  },
  put_option: {
    term: 'Put Option',
    category: 'Options & Derivatives',
    definition:
      'A contract giving the buyer the right (but not the obligation) to sell 100 shares at a fixed strike price before expiration. Gains value when prices fall.',
    whyItMatters:
      'Puts act like portfolio insurance—hedge funds and banks buy puts to protect stock portfolios against sudden market crashes.',
  },
  strike_price: {
    term: 'Strike Price & ATM (At-the-Money)',
    category: 'Options & Derivatives',
    definition:
      'The fixed price at which an option contract can be exercised. "ATM" (At-the-Money) means the strike is equal to the current stock price.',
    whyItMatters:
      'Choosing a strike closer to or further from the spot price balances the option’s cost (premium) against its probability of paying off.',
  },
  dte: {
    term: 'Expiration (DTE — Days to Expiration)',
    category: 'Options & Derivatives',
    definition:
      'The number of calendar/trading days remaining until an option contract expires. Options lose time value every day ("theta decay").',
    whyItMatters:
      'Shorter-dated options are cheaper but decay rapidly; longer-dated options cost more but give your thesis more time to play out.',
  },
  option_premium: {
    term: 'Option Premium (100-Share Multiplier)',
    category: 'Options & Derivatives',
    definition:
      'The price per share of an option contract. Because one standard US equity option contract covers 100 shares, total cost = Premium × 100 × Contracts.',
    whyItMatters:
      'Knowing the 100-share multiplier prevents accidentally sizing an options trade 100× larger than intended.',
  },
  cagr: {
    term: 'CAGR (Compound Annual Growth Rate)',
    category: 'Risk & Return',
    definition:
      'The smoothed annualized rate of return assuming gains compound steadily over time (normalized to 252 trading days per year).',
    whyItMatters:
      'Allows fair apples-to-apples performance comparison across strategies and timeframes of different lengths.',
  },
  annualized_vol: {
    term: 'Annualized Volatility (Ann. Vol)',
    category: 'Risk & Return',
    definition:
      'The annualized standard deviation of daily returns, measuring how wildly a portfolio’s value fluctuates.',
    whyItMatters:
      'Two portfolios can have the same return, but the one with lower volatility delivers a much smoother, less stressful ride.',
  },
  max_drawdown: {
    term: 'Maximum Drawdown (Max DD)',
    category: 'Risk & Return',
    definition:
      'The largest peak-to-trough percentage drop a portfolio suffers before recovering to a new high.',
    whyItMatters:
      'A -50% drawdown requires a +100% gain just to break even. Controlling drawdown is a primary focus of bank risk committees.',
  },
  sharpe_ratio: {
    term: 'Sharpe Ratio',
    category: 'Risk & Return',
    definition:
      'Annualized excess return divided by annualized total volatility. It measures how much return you earn per unit of total risk taken.',
    whyItMatters:
      'The gold-standard metric in asset management: above 1.0 is solid, above 2.0 is exceptional, and negative means you lost money or took uncompensated risk.',
  },
  sortino_ratio: {
    term: 'Sortino Ratio',
    category: 'Risk & Return',
    definition:
      'Similar to the Sharpe Ratio, but only penalizes harmful downside volatility rather than upside price swings.',
    whyItMatters:
      'Investors don’t mind upside volatility (big gains), so Sortino isolates how well a strategy avoids painful losses.',
  },
  win_rate: {
    term: 'Win Rate',
    category: 'Risk & Return',
    definition:
      'The percentage of closed trades that finished with a positive profit after fees.',
    whyItMatters:
      'Win rate alone doesn’t guarantee profit—many trend followers win only ~40% of trades but make far more on winners than they lose on losers.',
  },
  sma: {
    term: 'SMA 20 / 50 (Simple Moving Average)',
    category: 'Technical Analysis',
    definition:
      'The average closing price over the last 20 (short-term) or 50 (medium-term) trading days, plotted as a smooth trend line.',
    whyItMatters:
      'Traders watch crossovers (SMA 20 crossing above or below SMA 50) to spot shifts between bull and bear trends.',
  },
  rsi: {
    term: 'RSI (14) — Relative Strength Index',
    category: 'Technical Analysis',
    definition:
      'A momentum oscillator (0–100) measuring the speed and magnitude of recent price moves. Above 70 is considered "overbought"; below 30 is "oversold."',
    whyItMatters:
      'Helps traders avoid buying into exhausted rallies or panic-selling right at oversold bottoms.',
  },
  ohlcv: {
    term: 'OHLC (Open, High, Low, Close)',
    category: 'Technical Analysis',
    definition:
      'The four key prices for each trading day: where the market opened, the highest and lowest prices reached, and the final closing price.',
    whyItMatters:
      'Candlestick charts visualize OHLC data so traders can immediately read intraday volatility and buyer/seller control.',
  },
  buy_and_hold: {
    term: 'Buy & Hold Benchmark',
    category: 'Portfolio & Macro',
    definition:
      'A passive strategy that invests 100% of capital on Day 1 and holds through all booms and crashes without trading.',
    whyItMatters:
      'Active traders and fund managers are always judged against passive Buy & Hold—if you can’t beat it on risk-adjusted return, active trading isn’t adding value.',
  },
  dca: {
    term: 'DCA (Dollar-Cost Averaging)',
    category: 'Portfolio & Macro',
    definition:
      'Investing a fixed dollar amount at regular intervals regardless of price, buying more shares when prices are low and fewer when prices are high.',
    whyItMatters:
      'Reduces timing risk and removes emotion from investing, making it the backbone of retirement and wealth management plans.',
  },
  trend_following: {
    term: 'Trend Following (Momentum)',
    category: 'Technical Analysis',
    definition:
      'A systematic strategy that buys when prices show upward momentum (e.g., SMA 20 > SMA 50) and moves to cash when the trend breaks down.',
    whyItMatters:
      'Used by CTAs and macro hedge funds to capture sustained rallies while stepping aside during prolonged bear markets.',
  },
  balanced_60_40: {
    term: '60/40 Balanced Portfolio',
    category: 'Portfolio & Macro',
    definition:
      'A classic institutional portfolio split: 60% Equities for growth and 40% 10-Year Bonds for income and crash protection, rebalanced when weights drift.',
    whyItMatters:
      'The traditional benchmark for pension funds, endowments, and private banks balancing growth with stability.',
  },
  implied_move: {
    term: 'Implied Move',
    category: 'Options & Derivatives',
    definition:
      'The expected percentage price swing (up or down) over a given period as priced in by market expectations and options volatility.',
    whyItMatters:
      'Shows how much uncertainty the market is pricing in before macro events or earnings.',
  },
  eps_growth: {
    term: 'EPS Growth (Earnings Per Share)',
    category: 'Portfolio & Macro',
    definition:
      'Year-over-year percentage growth in a company’s net profit divided by its outstanding shares.',
    whyItMatters:
      'Earnings growth is the fundamental long-term driver of stock valuations in equity research and investment banking.',
  },
  volatility_outlook: {
    term: 'Volatility Regime / Outlook',
    category: 'Risk & Return',
    definition:
      'Whether the market expects calm, normal, or turbulent price swings ahead.',
    whyItMatters:
      'High-volatility regimes widen price gaps, raise option premiums, and demand smaller position sizes.',
  },
  street_bias: {
    term: 'Street Consensus / Bias',
    category: 'Portfolio & Macro',
    definition:
      'The aggregate bullish, neutral, or bearish outlook of Wall Street analysts and institutional strategists.',
    whyItMatters:
      'Knowing consensus helps you recognize when optimism or pessimism is already "priced in" to the market.',
  },
  fomo: {
    term: 'FOMO (Fear Of Missing Out)',
    category: 'Behavioral Finance',
    definition:
      'Chasing a rally by buying aggressively after prices have already surged, driven by anxiety over missing gains.',
    whyItMatters:
      'FOMO often leads traders to buy near short-term tops right before a pullback.',
  },
  panic_selling: {
    term: 'Panic Selling (Loss Aversion)',
    category: 'Behavioral Finance',
    definition:
      'Dumping positions at steep losses during a sharp sell-off to stop emotional pain, often locking in losses near the bottom.',
    whyItMatters:
      'Behavioral finance shows losses hurt roughly twice as much as equivalent gains feel good, causing investors to abandon plans at the worst time.',
  },
  overtrading: {
    term: 'Overtrading',
    category: 'Behavioral Finance',
    definition:
      'Making excessive, impulsive trades without a clear edge, racking up fees and reacting to short-term market noise.',
    whyItMatters:
      'Studies consistently show the most active retail traders underperform patient, disciplined investors.',
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof FINANCIAL_GLOSSARY;
