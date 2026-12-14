import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeBehaviorAndDebrief } from './analytics/BiasDetector';
import { BotLeaderboard } from './components/BotLeaderboard';
import { CoachDrawer } from './components/CoachDrawer';
import { DebriefModal } from './components/DebriefModal';
import { ForecastPanel } from './components/ForecastPanel';
import { MarketChart } from './components/MarketChart';
import { NewsFeed } from './components/NewsFeed';
import { OrderPanel } from './components/OrderPanel';
import { TitleScreen } from './components/TitleScreen';
import { TopBar, type PlaybackSpeed } from './components/TopBar';
import { generateScenario, getRegimeList } from './data/scenarioGenerator';
import { SimulationEngine } from './engine/SimulationEngine';
import type {
  CoachTopic,
  OrderSide,
  OrderType,
  RegimeId,
  TargetAllocation,
} from './types/market';

const SPEED_INTERVAL_MS: Record<PlaybackSpeed, number> = {
  1: 550,
  5: 110,
  20: 28,
};

export function App() {
  const regimes = useMemo(() => getRegimeList(), []);
  const [hasEntered, setHasEntered] = useState(false);
  const [selectedRegime, setSelectedRegime] = useState<RegimeId>('bubble_crash');
  const [frictionEnabled, setFrictionEnabled] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(5);
  const [showBotMarkers, setShowBotMarkers] = useState(true);

  const [coachOpen, setCoachOpen] = useState(false);
  const [coachTopic, setCoachTopic] = useState<CoachTopic>('sma');
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('mra-theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('mra-theme', theme);
    } catch {
      // ignore storage errors in restricted environments
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Version counter forces clean React re-renders on mutable engine steps
  const [, setTick] = useState(0);

  const scenario = useMemo(() => generateScenario(selectedRegime), [selectedRegime]);
  const engineRef = useRef<SimulationEngine>(new SimulationEngine(scenario, frictionEnabled));

  const resetEngine = useCallback(
    (nextRegime: RegimeId, nextFriction: boolean) => {
      const nextScenario = generateScenario(nextRegime);
      engineRef.current = new SimulationEngine(nextScenario, nextFriction);
      setIsPlaying(false);
      setDebriefOpen(false);
      setTick((t) => t + 1);
    },
    []
  );

  const handleSelectRegime = (id: RegimeId) => {
    setSelectedRegime(id);
    resetEngine(id, frictionEnabled);
  };

  const handleReset = () => {
    resetEngine(selectedRegime, frictionEnabled);
  };

  const handleToggleFriction = () => {
    const next = !frictionEnabled;
    setFrictionEnabled(next);
    engineRef.current.setFrictionEnabled(next);
    setTick((t) => t + 1);
  };

  const handleStepDay = useCallback(() => {
    const stepped = engineRef.current.stepDay();
    setTick((t) => t + 1);
    if (!stepped || engineRef.current.isComplete()) {
      setIsPlaying(false);
      if (engineRef.current.isComplete()) {
        setDebriefOpen(true);
      }
    }
  }, []);

  const handleJumpToNews = () => {
    setIsPlaying(false);
    engineRef.current.jumpToNextNewsEvent();
    setTick((t) => t + 1);
    if (engineRef.current.isComplete()) {
      setDebriefOpen(true);
    }
  };

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      handleStepDay();
    }, SPEED_INTERVAL_MS[speed]);
    return () => window.clearInterval(id);
  }, [isPlaying, speed, handleStepDay]);

  const engine = engineRef.current;
  const currentDay = engine.getCurrentDay();
  const currentCandle = engine.getCurrentCandle();
  const currentIndicator = engine.scenario.indicators[currentDay];
  const playerPortfolio = engine.getPlayerPortfolio();
  const bots = engine.getBots();
  const trendBot = bots.find((b) => b.id === 'trend_follower');
  const isComplete = engine.isComplete();

  const handlePlaceOrder = (input: {
    side: OrderSide;
    type: OrderType;
    shares: number;
    triggerPrice?: number;
  }) => {
    const res = engine.placeOrder(input);
    setTick((t) => t + 1);
    return res;
  };

  const handleCancelOrder = (orderId: string) => {
    engine.cancelOrder(orderId);
    setTick((t) => t + 1);
  };

  const handleOpenCoach = (topic: CoachTopic) => {
    setCoachTopic(topic);
    setCoachOpen(true);
  };

  const handleNextRegime = () => {
    const idx = regimes.findIndex((r) => r.id === selectedRegime);
    const next = regimes[(idx + 1) % regimes.length].id;
    handleSelectRegime(next);
  };

  const debriefReport = useMemo(() => {
    if (!debriefOpen) return null;
    const botMap = engine.getBotMap();
    return analyzeBehaviorAndDebrief(engine.scenario, playerPortfolio, {
      buy_and_hold: botMap.buy_and_hold.portfolio,
      dca: botMap.dca.portfolio,
      trend_follower: botMap.trend_follower.portfolio,
      balanced_60_40: botMap.balanced_60_40.portfolio,
    });
  }, [debriefOpen, engine, playerPortfolio]);

  if (!hasEntered) {
    return (
      <TitleScreen
        regimes={regimes}
        selectedRegime={selectedRegime}
        onSelectRegime={handleSelectRegime}
        onEnter={() => setHasEntered(true)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 transition-colors dark:bg-[#090d16] dark:text-slate-100">
      <TopBar
        regimes={regimes}
        selectedRegime={selectedRegime}
        onSelectRegime={handleSelectRegime}
        currentDay={currentDay}
        totalDays={engine.scenario.candles.length}
        isPlaying={isPlaying}
        speed={speed}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onStepDay={handleStepDay}
        onChangeSpeed={setSpeed}
        onJumpToNews={handleJumpToNews}
        frictionEnabled={frictionEnabled}
        onToggleFriction={handleToggleFriction}
        onReset={handleReset}
        onOpenDebrief={() => {
          setIsPlaying(false);
          setDebriefOpen(true);
        }}
        isComplete={isComplete}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-3.5 p-3.5 lg:grid-cols-12">
        {/* Left/Center: Chart & Macro News */}
        <div className="flex flex-col gap-3.5 lg:col-span-8">
          <MarketChart
            candles={engine.scenario.candles}
            indicators={engine.scenario.indicators}
            newsEvents={engine.scenario.newsEvents}
            currentDay={currentDay}
            playerTrades={playerPortfolio.trades}
            botTrades={trendBot ? trendBot.portfolio.trades : []}
            pendingOrders={playerPortfolio.pendingOrders}
            showBotMarkers={showBotMarkers}
            onOpenCoach={handleOpenCoach}
            theme={theme}
          />
          <NewsFeed newsEvents={engine.scenario.newsEvents} currentDay={currentDay} />
          <ForecastPanel
            forecasts={engine.scenario.halfYearForecasts}
            currentDay={currentDay}
            currentPrice={currentCandle.close}
          />
        </div>

        {/* Right: Order Ticket & AI Tutor Benchmarks */}
        <div className="flex flex-col gap-3.5 lg:col-span-4">
          <OrderPanel
            portfolio={playerPortfolio}
            currentPrice={currentCandle.close}
            bondPrice={currentCandle.bondClose}
            bondYieldPct={currentCandle.bondYieldPct}
            currentDay={currentDay}
            frictionEnabled={frictionEnabled}
            onPlaceOrder={handlePlaceOrder}
            onCancelOrder={handleCancelOrder}
            onRebalanceAllocation={(target: TargetAllocation) => {
              const res = engine.rebalanceAllocation(target);
              setTick((t) => t + 1);
              return res;
            }}
            onBuyOption={(input) => {
              const res = engine.buyOption(input);
              setTick((t) => t + 1);
              return res;
            }}
            onSellOption={(optionId) => {
              const res = engine.sellOption(optionId);
              setTick((t) => t + 1);
              return res;
            }}
            onComputeBuySharesForPct={(pct) => engine.computeBuySharesForPct(pct)}
            onOpenCoach={handleOpenCoach}
            isComplete={isComplete}
          />
          <BotLeaderboard
            player={playerPortfolio}
            bots={bots}
            showBotMarkers={showBotMarkers}
            onToggleBotMarkers={() => setShowBotMarkers((v) => !v)}
          />
        </div>
      </main>

      <CoachDrawer
        isOpen={coachOpen}
        topic={coachTopic}
        onSelectTopic={setCoachTopic}
        onClose={() => setCoachOpen(false)}
        candle={currentCandle}
        indicator={currentIndicator}
      />

      {debriefOpen && debriefReport && (
        <DebriefModal
          report={debriefReport}
          playerPortfolio={playerPortfolio}
          bots={bots}
          onClose={() => setDebriefOpen(false)}
          onReplay={handleReset}
          onNextRegime={handleNextRegime}
          theme={theme}
        />
      )}
    </div>
  );
}

export default App;
