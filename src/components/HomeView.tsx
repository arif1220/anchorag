import {ArrowDown, ArrowRight, ArrowUp, Headphones, ListChecks, Sparkles} from 'lucide-react';
import {useState} from 'react';
import {MarketPair} from '../data/markets';
import {FeatureSection, UserSession} from '../types/app';
import {TaskSystemConfig} from '../utils/taskRules';
import {formatCryptoPrice, formatPercentChange} from '../utils/tradingMath';
import CoinBadge from './CoinBadge';
import MiningCore3D from './MiningCore3D';

interface HomeViewProps {
  markets: MarketPair[];
  user: UserSession | null;
  taskConfig: TaskSystemConfig;
  hideTasks?: boolean;
  showCountryPortals?: boolean;
  onSelectPair: (symbol: string) => void;
  onQuickWallet: (mode: 'deposit' | 'withdraw') => void;
  onQuickFeature: (section: FeatureSection) => void;
  onOpenTasks: () => void;
}

export default function HomeView({
  markets,
  user,
  taskConfig,
  hideTasks = false,
  showCountryPortals = false,
  onSelectPair,
  onQuickWallet,
  onQuickFeature,
  onOpenTasks,
}: HomeViewProps) {
  const [slideIndex, setSlideIndex] = useState<0 | 1>(0);
  const topThree = markets.slice(0, 3);
  const dailyLimit = taskConfig?.dailyTaskLimit ?? 25;
  const completedTasks = user?.taskState?.completedCount ?? 0;
  const ytSalary = user?.youtubeSalaryUsdt ?? 0;

  return (
    <div className="space-y-4 pb-6">
      {showCountryPortals && (
        <section
          aria-label="Country portals and admin panels"
          className="rounded-2xl border border-[#22324F] bg-[#0D1628] p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wider text-[#E6EEF8] uppercase">
              USA &amp; Egypt Portals
            </span>
            <span className="text-[10px] text-[#8EA4C4]">Separate locked links</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[#22D3EE]/35 bg-[#0B1220] p-2.5 space-y-2">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#22D3EE]">USA Portal</div>
                <div className="text-[10px] font-mono text-[#8EA4C4]">ANCHORAG2026</div>
                <div className="text-[10px] text-[#687FA0]">Tasks &amp; YT Salary ON</div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <a
                  href="/usa"
                  className="py-1.5 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-[10px] font-bold text-center transition-colors"
                >
                  Open
                </a>
                <a
                  href="/usa/admin"
                  className="py-1.5 rounded-lg bg-[#162238] border border-[#22D3EE]/45 hover:bg-[#22D3EE]/15 text-[#22D3EE] text-[10px] font-bold text-center transition-colors"
                >
                  Admin
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#0B1220] p-2.5 space-y-2">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#FCD34D]">Egypt Portal</div>
                <div className="text-[10px] font-mono text-[#8EA4C4]">EGYPT2026</div>
                <div className="text-[10px] text-[#687FA0]">No Tasks / No YT</div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <a
                  href="/egypt"
                  className="py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#04101D] text-[10px] font-bold text-center transition-colors"
                >
                  Open
                </a>
                <a
                  href="/egypt/admin"
                  className="py-1.5 rounded-lg bg-[#162238] border border-[#F59E0B]/45 hover:bg-[#F59E0B]/15 text-[#FCD34D] text-[10px] font-bold text-center transition-colors"
                >
                  Admin
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2-Slide Interactive 3D Hero Card */}
      <section
        aria-label="Featured AnchoragCoin overview"
        className="relative overflow-hidden rounded-2xl border border-[#22324F] bg-gradient-to-br from-[#0F1B33] via-[#0B1426] to-[#08101E] min-h-[196px] p-4 flex flex-col justify-between"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 w-52 h-52 rounded-full bg-cyan-500/10 blur-2xl"
        />

        <div className="relative z-10 grid grid-cols-[1fr_132px] items-center gap-2 min-h-[144px]">
          {slideIndex === 0 ? (
            <div className="space-y-2.5 pr-1">
              <div className="text-[11px] font-semibold tracking-wider text-[#22D3EE] uppercase">
                AnchoragCoin · SHA-256 Pool
              </div>
              <h1 className="text-lg sm:text-xl font-bold leading-snug text-[#E6EEF8]">
                Institutional Mining &amp; Spot Exchange
              </h1>
              <p className="text-xs text-[#8EA4C4] leading-relaxed">
                Dedicated cloud hashrate contracts and real-time multi-asset spot execution.
              </p>
              <button
                type="button"
                onClick={() => onQuickFeature('contract')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <span>Explore Hashrate Plans</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="space-y-2 pr-1">
              <div className="text-[11px] font-semibold tracking-wider text-[#38BDF8] uppercase">
                Interactive 3D SHA-256 Vault
              </div>
              <h2 className="text-lg font-bold leading-snug text-[#E6EEF8]">
                AnchoragCoin Quantum Core
              </h2>
              <p className="text-xs text-[#8EA4C4] leading-relaxed">
                Tap or hover the 3D mining core to boost orbital verification spin.
              </p>
            </div>
          )}

          <div className="w-[132px] h-[132px] shrink-0">
            <MiningCore3D interactive />
          </div>
        </div>

        {/* Carousel Slide Dots */}
        <div className="relative z-10 flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            aria-label="Banner slide 1"
            onClick={() => setSlideIndex(0)}
            className={`h-1.5 rounded-full transition-all cursor-pointer ${
              slideIndex === 0 ? 'w-6 bg-[#22D3EE]' : 'w-2 bg-[#33486B] hover:bg-[#4E6994]'
            }`}
          />
          <button
            type="button"
            aria-label="Banner slide 2"
            onClick={() => setSlideIndex(1)}
            className={`h-1.5 rounded-full transition-all cursor-pointer ${
              slideIndex === 1 ? 'w-6 bg-[#22D3EE]' : 'w-2 bg-[#33486B] hover:bg-[#4E6994]'
            }`}
          />
        </div>
      </section>

      {/* 4 Quick Action Buttons */}
      <section aria-label="Quick actions" className="grid grid-cols-4 gap-2 px-1">
        <button
          type="button"
          onClick={() => onQuickWallet('deposit')}
          className="flex flex-col items-center gap-2 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl py-1"
        >
          <span className="w-12 h-12 rounded-full flex items-center justify-center bg-[#111B2E] border border-[#22D3EE]/50 text-[#22D3EE] group-hover:bg-[#22D3EE]/15 transition-colors">
            <ArrowDown className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-semibold tracking-wider text-[#CFE0F5]">DEPOSIT</span>
        </button>

        <button
          type="button"
          onClick={() => onQuickWallet('withdraw')}
          className="flex flex-col items-center gap-2 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl py-1"
        >
          <span className="w-12 h-12 rounded-full flex items-center justify-center bg-[#111B2E] border border-[#22324F] text-[#CFE0F5] group-hover:border-[#22D3EE]/50 group-hover:text-[#22D3EE] transition-colors">
            <ArrowUp className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-semibold tracking-wider text-[#CFE0F5]">WITHDRAW</span>
        </button>

        <button
          type="button"
          onClick={() => onQuickFeature('staking')}
          className="flex flex-col items-center gap-2 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl py-1"
        >
          <span className="w-12 h-12 rounded-full flex items-center justify-center bg-[#111B2E] border border-[#22324F] text-[#CFE0F5] group-hover:border-[#22D3EE]/50 group-hover:text-[#22D3EE] transition-colors">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-semibold tracking-wider text-[#CFE0F5]">STAKING</span>
        </button>

        <button
          type="button"
          onClick={() => onQuickFeature('services')}
          className="flex flex-col items-center gap-2 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl py-1"
        >
          <span className="w-12 h-12 rounded-full flex items-center justify-center bg-[#111B2E] border border-[#22324F] text-[#CFE0F5] group-hover:border-[#22D3EE]/50 group-hover:text-[#22D3EE] transition-colors">
            <Headphones className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-semibold tracking-wider text-[#CFE0F5]">SERVICES</span>
        </button>
      </section>

      {/* Daily Tasks & YouTube Task Salary Card (USA only) */}
      {!hideTasks && (
        <button
          type="button"
          onClick={onOpenTasks}
          className="w-full ac-card rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-[#22D3EE]/60 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#22D3EE]/15 border border-[#22D3EE]/40 flex items-center justify-center text-[#22D3EE] shrink-0">
              <ListChecks className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#E6EEF8] truncate">
                Daily Tasks ({completedTasks}/{dailyLimit}) · Paid Every 4th Task
              </div>
              <div className="text-[11px] text-[#8EA4C4] truncate">
                YouTube Salary:{' '}
                <span className="font-mono text-[#10B981] font-semibold">
                  ${ytSalary.toFixed(2)} USDT
                </span>{' '}
                · 3 Reviews + 1 Paid Task
              </div>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-lg bg-[#22D3EE] text-[#04101D] text-[11px] font-bold shrink-0">
            Start
          </span>
        </button>
      )}

      {/* Top 3 Highlighted Ticker Strip */}
      <section
        aria-label="Top market tickers"
        className="ac-card rounded-2xl grid grid-cols-3 divide-x divide-[#1E2E4A] overflow-hidden"
      >
        {topThree.map((pair) => {
          const isPositive = pair.priceChangePercent >= 0;
          return (
            <button
              key={pair.symbol}
              type="button"
              onClick={() => onSelectPair(pair.symbol)}
              className="py-3.5 px-2.5 flex flex-col items-center justify-center gap-1 hover:bg-[#162238] transition-colors cursor-pointer text-center"
            >
              <span className="text-[11px] font-medium text-[#8EA4C4]">
                {pair.base}/{pair.quote}
              </span>
              <span className="text-sm sm:text-[15px] font-bold font-mono tabular-nums text-[#E6EEF8]">
                {formatCryptoPrice(pair.lastPrice)}
              </span>
              <span
                className={`text-xs font-mono tabular-nums font-semibold ${
                  isPositive ? 'text-[#10B981]' : 'text-[#F43F5E]'
                }`}
              >
                {formatPercentChange(pair.priceChangePercent)}
              </span>
            </button>
          );
        })}
      </section>

      {/* Market Pairs Table */}
      <section aria-label="Cryptocurrency market pairs" className="ac-card rounded-2xl overflow-hidden">
        <div className="grid grid-cols-[1.3fr_1fr_0.8fr] items-center px-4 py-3 border-b border-[#1E2E4A] text-[11px] font-semibold tracking-wider text-[#7A90B0]">
          <span>NAME</span>
          <span className="text-right">LAST PRICE</span>
          <span className="text-right">24H CHG%</span>
        </div>

        <div className="divide-y divide-[#182640]">
          {markets.map((pair) => {
            const isPositive = pair.priceChangePercent >= 0;
            return (
              <button
                key={pair.symbol}
                type="button"
                onClick={() => onSelectPair(pair.symbol)}
                className="w-full grid grid-cols-[1.3fr_1fr_0.8fr] items-center px-4 py-3 hover:bg-[#162238] transition-colors cursor-pointer text-left"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <CoinBadge
                    glyph={pair.glyph}
                    bg={pair.badgeBg}
                    text={pair.badgeText}
                    size="md"
                  />
                  <span className="text-sm font-semibold text-[#E6EEF8] truncate">
                    {pair.base}/{pair.quote}
                  </span>
                </span>

                <span className="text-right text-sm font-mono tabular-nums font-medium text-[#E6EEF8]">
                  {formatCryptoPrice(pair.lastPrice)}
                </span>

                <span className="flex justify-end">
                  <span
                    className={`min-w-[68px] text-center px-2 py-1 rounded-md text-xs font-mono tabular-nums font-semibold ${
                      isPositive
                        ? 'bg-[#10B981]/15 text-[#34D399]'
                        : 'bg-[#F43F5E]/15 text-[#FB7185]'
                    }`}
                  >
                    {formatPercentChange(pair.priceChangePercent)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
