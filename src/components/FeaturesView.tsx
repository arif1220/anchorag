import {
  ArrowLeft,
  Cpu,
  FileText,
  Headphones,
  Layers,
  ListChecks,
  Menu,
  Pickaxe,
  Repeat,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {HARDWARE_MINERS, MarketPair, MINING_PLANS, MiningPlan} from '../data/markets';
import {
  FeatureSection,
  MiningSubscription,
  SupportConfig,
  SupportTicket,
  UserSession,
} from '../types/app';
import {
  calculateContractYield,
  formatCryptoPrice,
  formatPercentChange,
  formatVolumeCompact,
  generateCandles,
  TimeframeOption,
} from '../utils/tradingMath';
import CandlestickChart from './CandlestickChart';

interface FeaturesViewProps {
  markets: MarketPair[];
  selectedPair: MarketPair;
  onChangePair: (symbol: string) => void;
  timeframe: TimeframeOption;
  onChangeTimeframe: (tf: TimeframeOption) => void;
  activeSection: FeatureSection;
  onChangeSection: (sec: FeatureSection) => void;
  onBackHome: () => void;
  onGoTrade: () => void;
  user: UserSession | null;
  usdtBalance: number;
  miningPlans: MiningPlan[];
  subscriptions: MiningSubscription[];
  tickets: SupportTicket[];
  supportConfig: SupportConfig;
  onSubscribePlan: (plan: MiningPlan, amountUsdt: number) => Promise<void>;
  onSubmitTicket: (subject: string, message: string) => Promise<void>;
  onNeedSignIn: () => void;
  onOpenTasks: () => void;
  hideTasks?: boolean;
}

const TIMEFRAMES: TimeframeOption[] = ['1m', '5m', '15m', '30m', '1h', '4h', '1D'];

export default function FeaturesView({
  markets,
  selectedPair,
  onChangePair,
  timeframe,
  onChangeTimeframe,
  activeSection,
  onChangeSection,
  onBackHome,
  onGoTrade,
  user,
  usdtBalance,
  miningPlans,
  subscriptions,
  tickets,
  supportConfig,
  onSubscribePlan,
  onSubmitTicket,
  onNeedSignIn,
  onOpenTasks,
  hideTasks = false,
}: FeaturesViewProps) {
  const [ordersTab, setOrdersTab] = useState<'OPEN' | 'HISTORY'>('OPEN');
  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [subModalPlan, setSubModalPlan] = useState<MiningPlan | null>(null);
  const [subAmount, setSubAmount] = useState('');
  const [subError, setSubError] = useState<string | null>(null);
  const [subBusy, setSubBusy] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketNotice, setTicketNotice] = useState<string | null>(null);

  const candles = useMemo(
    () => generateCandles(selectedPair.lastPrice, timeframe, 26),
    [selectedPair.lastPrice, timeframe],
  );

  const isPositive = selectedPair.priceChangePercent >= 0;
  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const completedSubs = subscriptions.filter((s) => s.status !== 'ACTIVE');
  const shownSubs = ordersTab === 'OPEN' ? activeSubs : completedSubs;

  const openSubscribe = (plan: MiningPlan) => {
    if (!user) {
      onNeedSignIn();
      return;
    }
    setSubModalPlan(plan);
    setSubAmount(String(plan.minUsdt));
    setSubError(null);
  };

  const confirmSubscribe = async () => {
    if (!subModalPlan) return;
    const amt = Number(subAmount);
    if (!Number.isFinite(amt) || amt < subModalPlan.minUsdt) {
      setSubError(`Minimum commitment is $${subModalPlan.minUsdt} USDT.`);
      return;
    }
    if (amt > usdtBalance) {
      setSubError(`Insufficient USDT balance ($${usdtBalance.toFixed(2)} available).`);
      return;
    }
    setSubBusy(true);
    setSubError(null);
    try {
      await onSubscribePlan(subModalPlan, amt);
      setSubModalPlan(null);
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Subscription failed.');
    } finally {
      setSubBusy(false);
    }
  };

  const handleSendTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNeedSignIn();
      return;
    }
    if (ticketSubject.trim().length < 3 || ticketMessage.trim().length < 6) {
      setTicketNotice('Enter a subject and detailed message.');
      return;
    }
    try {
      await onSubmitTicket(ticketSubject.trim(), ticketMessage.trim());
      setTicketSubject('');
      setTicketMessage('');
      setTicketNotice('Support ticket logged. Our desk will respond shortly.');
    } catch (err) {
      setTicketNotice(err instanceof Error ? err.message : 'Could not submit ticket.');
    }
  };

  const featureButtons: Array<{
    id: FeatureSection | 'trade';
    label: string;
    Icon: typeof Cpu;
  }> = [
    {id: 'miners', label: 'Miners', Icon: Cpu},
    {id: 'contract', label: 'Contract', Icon: FileText},
    {id: 'mine', label: 'Mine', Icon: Pickaxe},
    {id: 'staking', label: 'Staking', Icon: Layers},
    {id: 'services', label: 'Services', Icon: Headphones},
    {id: 'trade', label: 'Trade', Icon: Repeat},
  ];

  return (
    <div className="space-y-4 pb-6">
      {/* Header Row */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Back to home"
          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#CFE0F5] hover:bg-[#111B2E] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <h1 className="text-sm font-bold tracking-wider text-[#E6EEF8]">FEATURES</h1>
        <span className="w-8" aria-hidden="true" />
      </div>

      {/* Pair Header + Live Price */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setPairModalOpen(true)}
          className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer"
        >
          <Menu className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
          <span className="text-[#E6EEF8]">
            {selectedPair.base}/{selectedPair.quote}
          </span>
          <span
            className={`font-mono tabular-nums ${
              isPositive ? 'text-[#10B981]' : 'text-[#F43F5E]'
            }`}
          >
            {formatPercentChange(selectedPair.priceChangePercent)}
          </span>
        </button>

        <div className="flex items-baseline gap-2.5">
          <span
            className={`text-2xl font-bold font-mono tabular-nums ${
              isPositive ? 'text-[#10B981]' : 'text-[#F43F5E]'
            }`}
          >
            {formatCryptoPrice(selectedPair.lastPrice)}
          </span>
          <span
            className={`text-xs font-mono tabular-nums font-semibold ${
              isPositive ? 'text-[#10B981]' : 'text-[#F43F5E]'
            }`}
          >
            {formatPercentChange(selectedPair.priceChangePercent)}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
          <div>
            <div className="text-[#7A90B0] font-medium">24H LOW</div>
            <div className="font-mono tabular-nums font-semibold text-[#E6EEF8]">
              {formatCryptoPrice(selectedPair.lowPrice)}
            </div>
          </div>
          <div>
            <div className="text-[#7A90B0] font-medium">24H HIGH</div>
            <div className="font-mono tabular-nums font-semibold text-[#E6EEF8]">
              {formatCryptoPrice(selectedPair.highPrice)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[#7A90B0] font-medium">24H VOLUME</div>
            <div className="font-mono tabular-nums font-semibold text-[#E6EEF8]">
              {formatVolumeCompact(selectedPair.quoteVolume)}
            </div>
          </div>
        </div>
      </div>

      {/* Timeframe Tabs */}
      <div className="flex items-center gap-1.5">
        {TIMEFRAMES.map((tf) => {
          const active = tf === timeframe;
          return (
            <button
              key={tf}
              type="button"
              onClick={() => onChangeTimeframe(tf)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#22D3EE] text-[#04101D]'
                  : 'text-[#8EA4C4] hover:text-[#E6EEF8] hover:bg-[#111B2E]'
              }`}
            >
              {tf}
            </button>
          );
        })}
      </div>

      {/* Candlestick Chart */}
      <CandlestickChart candles={candles} />

      {/* Daily Tasks & YouTube Task Salary Shortcut (USA only) */}
      {!hideTasks && (
        <button
          type="button"
          onClick={onOpenTasks}
          className="w-full ac-card rounded-xl p-3 flex items-center justify-between gap-2 border border-[#22D3EE]/35 hover:border-[#22D3EE] cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ListChecks className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#E6EEF8] truncate">
                Daily Tasks ({user?.taskState?.completedCount ?? 0}/25) · Website Reviews &amp; Paid Tasks
              </div>
              <div className="text-[10px] text-[#8EA4C4] truncate">
                YT Salary: ${(user?.youtubeSalaryUsdt ?? 0).toFixed(2)} USDT · Combined into Wallet Withdrawals
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#22D3EE] text-[#04101D] text-[10px] font-bold shrink-0">
            Open
          </span>
        </button>
      )}

      {/* 6 Feature Cards Grid */}
      <div className="grid grid-cols-3 gap-2.5">
        {featureButtons.map(({id, label, Icon}) => {
          const active = id !== 'trade' && activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (id === 'trade') {
                  onGoTrade();
                } else {
                  onChangeSection(id);
                }
              }}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-xl py-3.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#162642] border-[#22D3EE] text-[#E6EEF8]'
                  : 'bg-[#111B2E] border-[#22324F] text-[#E6EEF8] hover:border-[#22D3EE]/55'
              }`}
            >
              <Icon className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
              <span className="text-xs font-medium">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Open Contracts / History */}
      <section aria-label="Mining records" className="ac-card rounded-2xl overflow-hidden">
        <div className="flex items-center gap-6 px-4 border-b border-[#1E2E4A]">
          <button
            type="button"
            onClick={() => setOrdersTab('OPEN')}
            className={`py-3 text-xs font-bold tracking-wider border-b-2 transition-colors cursor-pointer ${
              ordersTab === 'OPEN'
                ? 'border-[#22D3EE] text-[#22D3EE]'
                : 'border-transparent text-[#7A90B0]'
            }`}
          >
            OPEN ORDERS ({activeSubs.length})
          </button>
          <button
            type="button"
            onClick={() => setOrdersTab('HISTORY')}
            className={`py-3 text-xs font-bold tracking-wider border-b-2 transition-colors cursor-pointer ${
              ordersTab === 'HISTORY'
                ? 'border-[#22D3EE] text-[#22D3EE]'
                : 'border-transparent text-[#7A90B0]'
            }`}
          >
            HISTORY ({completedSubs.length})
          </button>
        </div>

        {shownSubs.length === 0 ? (
          <div className="py-7 text-center text-xs text-[#687FA0]">No records</div>
        ) : (
          <div className="divide-y divide-[#182640]">
            {shownSubs.map((sub) => (
              <div key={sub.id} className="p-3.5 flex items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#E6EEF8]">{sub.title}</div>
                  <div className="text-[11px] font-mono tabular-nums text-[#8EA4C4]">
                    {sub.principalUsdt.toFixed(2)} USDT · {sub.hashrateLabel} · +{sub.dailyRatePct}%/d
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono tabular-nums font-bold text-[#10B981]">
                    +${(sub.projectedTotalUsdt - sub.principalUsdt).toFixed(2)}
                  </div>
                  <div className="text-[10px] text-[#7A90B0]">{sub.durationDays}d term</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Feature Sub-Panel */}
      <section className="ac-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold tracking-wider uppercase text-[#22D3EE]">
            {activeSection}
          </h2>
          <span className="text-[11px] font-mono tabular-nums text-[#8EA4C4]">
            Balance: ${usdtBalance.toFixed(2)} USDT
          </span>
        </div>

        {activeSection === 'miners' && (
          <div className="space-y-2.5">
            {HARDWARE_MINERS.map((miner) => (
              <div
                key={miner.id}
                className="p-3.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A] flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[#E6EEF8]">{miner.model}</div>
                  <div className="text-[11px] text-[#8EA4C4]">
                    {miner.algorithm} · {miner.hashrate} · {miner.powerDraw} · {miner.efficiency}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono tabular-nums font-bold text-[#10B981]">
                    ~${miner.dailyOutputUsdt.toFixed(2)}/d
                  </div>
                  <div className="text-[10px] text-[#7A90B0]">From ${miner.leaseMinUsdt}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {(activeSection === 'contract' ||
          activeSection === 'mine' ||
          activeSection === 'staking') && (
          <div className="space-y-2.5">
            {(miningPlans.length > 0 ? miningPlans : MINING_PLANS).map((plan) => (
              <div
                key={plan.id}
                className="p-3.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A] flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[#E6EEF8]">{plan.title}</div>
                  <div className="text-[11px] text-[#8EA4C4]">
                    {plan.durationDays} Days · {plan.hashrateLabel}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#22D3EE]">
                    +{plan.dailyRatePct}%/d · Min ${plan.minUsdt} USDT
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openSubscribe(plan)}
                  className="px-3.5 py-2 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold shrink-0 cursor-pointer"
                >
                  Subscribe
                </button>
              </div>
            ))}
          </div>
        )}

        {activeSection === 'services' && (
          <div className="space-y-3">
            <div className="text-xs text-[#9FB3D1] space-y-1">
              <p className="font-semibold text-[#E6EEF8]">24/7 Mining &amp; OTC Support Desk</p>
              <p>Email: {supportConfig.supportEmail}</p>
              <p>
                Telegram:{' '}
                {/^https?:\/\//i.test(supportConfig.telegramUrl) ? (
                  <a
                    href={supportConfig.telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#22D3EE] underline"
                  >
                    {supportConfig.telegramHandle}
                  </a>
                ) : (
                  <span className="text-[#22D3EE]">{supportConfig.telegramHandle}</span>
                )}
              </p>
            </div>

            <form onSubmit={handleSendTicket} className="space-y-2.5">
              <div>
                <label htmlFor="support-subject" className="sr-only">
                  Ticket Subject
                </label>
                <input
                  id="support-subject"
                  type="text"
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Subject (e.g. Hashrate allocation inquiry)"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none focus:border-[#22D3EE]"
                />
              </div>
              <div>
                <label htmlFor="support-msg" className="sr-only">
                  Message
                </label>
                <textarea
                  id="support-msg"
                  rows={2}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Describe your request..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none focus:border-[#22D3EE]"
                />
              </div>
              {ticketNotice && (
                <p className="text-[11px] text-[#22D3EE]">{ticketNotice}</p>
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
              >
                Submit Support Ticket
              </button>
            </form>

            {tickets.length > 0 && (
              <div className="pt-2 space-y-1.5 border-t border-[#1E2E4A]">
                <div className="text-[10px] font-semibold text-[#7A90B0] uppercase">
                  Recent Tickets ({tickets.length})
                </div>
                {tickets.slice(0, 3).map((t) => (
                  <div key={t.id} className="text-[11px] text-[#9FB3D1] flex justify-between">
                    <span className="truncate pr-2">{t.subject}</span>
                    <span className="text-[#10B981] font-semibold shrink-0">{t.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Subscribe Modal */}
      {subModalPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label={`Subscribe to ${subModalPlan.title}`}
        >
          <div className="w-full max-w-[390px] rounded-2xl bg-[#0E1729] border border-[#22324F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#E6EEF8]">{subModalPlan.title}</h3>
              <button
                type="button"
                aria-label="Close subscription dialog"
                onClick={() => setSubModalPlan(null)}
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-1 text-xs text-[#8EA4C4]">
              <p>
                Term: {subModalPlan.durationDays} Days · Hashrate: {subModalPlan.hashrateLabel}
              </p>
              <p className="text-[#22D3EE] font-mono tabular-nums">
                Daily Yield: +{subModalPlan.dailyRatePct}% · Min ${subModalPlan.minUsdt} USDT
              </p>
            </div>

            <div className="space-y-1">
              <label htmlFor="sub-amount-input" className="text-[11px] font-semibold text-[#9FB3D1]">
                Allocation Amount (USDT)
              </label>
              <input
                id="sub-amount-input"
                type="number"
                value={subAmount}
                onChange={(e) => setSubAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111B2E] border border-[#22324F] text-sm font-mono tabular-nums text-[#E6EEF8] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            {Number(subAmount) > 0 && (
              <div className="p-3 rounded-xl bg-[#111B2E] border border-[#22324F] text-xs space-y-1 font-mono tabular-nums">
                {(() => {
                  const y = calculateContractYield(
                    subModalPlan.dailyRatePct,
                    subModalPlan.durationDays,
                    Number(subAmount),
                  );
                  return (
                    <>
                      <div className="flex justify-between text-[#8EA4C4]">
                        <span>Daily Output</span>
                        <span className="text-[#10B981]">+${y.dailyProfit.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[#E6EEF8] font-bold">
                        <span>Projected Payout</span>
                        <span className="text-[#22D3EE]">${y.totalPayout.toFixed(2)}</span>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {subError && <p className="text-xs text-[#FB7185]">{subError}</p>}

            <button
              type="button"
              disabled={subBusy}
              onClick={confirmSubscribe}
              className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {subBusy ? 'Allocating...' : 'Confirm Allocation'}
            </button>
          </div>
        </div>
      )}

      {/* Pair Modal */}
      {pairModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label="Select chart pair"
        >
          <div className="w-full max-w-[400px] max-h-[75vh] flex flex-col rounded-2xl bg-[#0E1729] border border-[#22324F] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1E2E4A]">
              <h2 className="text-sm font-bold text-[#E6EEF8]">Select Pair</h2>
              <button
                type="button"
                aria-label="Close pair dialog"
                onClick={() => setPairModalOpen(false)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-[#182640]">
              {markets.map((m) => (
                <button
                  key={m.symbol}
                  type="button"
                  onClick={() => {
                    onChangePair(m.symbol);
                    setPairModalOpen(false);
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
                >
                  <span className="text-xs font-bold text-[#E6EEF8]">
                    {m.base}/{m.quote}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#8EA4C4]">
                    {formatCryptoPrice(m.lastPrice)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
