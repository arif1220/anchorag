import {BarChart2, Menu, Minus, Plus, X} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {MarketPair} from '../data/markets';
import {SpotOrder, UserSession, WalletBalances} from '../types/app';
import {
  calculateQuantityFromAmount,
  calculateTradeTotal,
  formatCryptoPrice,
  formatPercentChange,
  generateOrderBook,
  TradeSide,
  validateOrder,
} from '../utils/tradingMath';

interface TradeViewProps {
  markets: MarketPair[];
  selectedPair: MarketPair;
  onChangePair: (symbol: string) => void;
  onOpenChart: () => void;
  user: UserSession | null;
  balances: WalletBalances;
  orders: SpotOrder[];
  onPlaceOrder: (order: {
    symbol: string;
    base: string;
    side: TradeSide;
    price: number;
    quantity: number;
    totalUsdt: number;
    durationLabel: string;
  }) => Promise<void>;
  onSettleOrder: (orderId: string) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onNeedSignIn: () => void;
}

const DURATION_PRESETS = [
  {label: '1 min · 30%', pct: 0.3},
  {label: '2 min · 40%', pct: 0.4},
  {label: '3 min · 50%', pct: 0.5},
  {label: '3.5 min · 60%', pct: 0.6},
] as const;

export default function TradeView({
  markets,
  selectedPair,
  onChangePair,
  onOpenChart,
  user,
  balances,
  orders,
  onPlaceOrder,
  onSettleOrder,
  onCancelOrder,
  onNeedSignIn,
}: TradeViewProps) {
  const [side, setSide] = useState<TradeSide>('BUY');
  const [limitPrice, setLimitPrice] = useState<string>(String(selectedPair.lastPrice));
  const [quantity, setQuantity] = useState<string>('0');
  const [amountUsdt, setAmountUsdt] = useState<string>('');
  const [selectedPreset, setSelectedPreset] = useState<string>(DURATION_PRESETS[0].label);
  const [ordersTab, setOrdersTab] = useState<'OPEN' | 'HISTORY'>('OPEN');
  const [pairDrawerOpen, setPairDrawerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'error' | 'success'; text: string} | null>(null);

  useEffect(() => {
    setLimitPrice(String(selectedPair.lastPrice));
    setQuantity('0');
    setAmountUsdt('');
    setFeedback(null);
  }, [selectedPair.symbol]);

  const orderBook = useMemo(
    () => generateOrderBook(selectedPair.lastPrice, selectedPair.symbol),
    [selectedPair.lastPrice, selectedPair.symbol],
  );

  const availableUsdt = balances.USDT ?? 0;
  const availableBase = balances[selectedPair.base] ?? 0;

  const stepSize = selectedPair.lastPrice >= 1000 ? 5 : selectedPair.lastPrice >= 10 ? 0.1 : 0.001;

  const handlePriceStep = (delta: number) => {
    const next = Math.max(0.00001, (Number(limitPrice) || selectedPair.lastPrice) + delta);
    const fixed = Number(next.toPrecision(7));
    setLimitPrice(String(fixed));
    const q = Number(quantity) || 0;
    if (q > 0) {
      setAmountUsdt(String(calculateTradeTotal(fixed, q)));
    }
  };

  const handleQtyStep = (delta: number) => {
    const qStep = selectedPair.lastPrice >= 1000 ? 0.01 : 1;
    const next = Math.max(0, Number(((Number(quantity) || 0) + delta * qStep).toFixed(6)));
    setQuantity(String(next));
    const p = Number(limitPrice) || selectedPair.lastPrice;
    setAmountUsdt(next > 0 ? String(calculateTradeTotal(p, next)) : '');
  };

  const handleAmountChange = (val: string) => {
    setAmountUsdt(val);
    const numAmt = Number(val);
    const p = Number(limitPrice) || selectedPair.lastPrice;
    if (Number.isFinite(numAmt) && numAmt > 0 && p > 0) {
      setQuantity(String(calculateQuantityFromAmount(p, numAmt)));
    } else {
      setQuantity('0');
    }
  };

  const handleQuantityChange = (val: string) => {
    setQuantity(val);
    const numQty = Number(val);
    const p = Number(limitPrice) || selectedPair.lastPrice;
    if (Number.isFinite(numQty) && numQty > 0 && p > 0) {
      setAmountUsdt(String(calculateTradeTotal(p, numQty)));
    } else {
      setAmountUsdt('');
    }
  };

  const handlePresetClick = (preset: (typeof DURATION_PRESETS)[number]) => {
    setSelectedPreset(preset.label);
    const p = Number(limitPrice) || selectedPair.lastPrice;
    if (side === 'BUY' && availableUsdt > 0 && p > 0) {
      const alloc = Number((availableUsdt * preset.pct).toFixed(2));
      setAmountUsdt(String(alloc));
      setQuantity(String(calculateQuantityFromAmount(p, alloc)));
    } else if (side === 'SELL' && availableBase > 0 && p > 0) {
      const qty = Number((availableBase * preset.pct).toFixed(6));
      setQuantity(String(qty));
      setAmountUsdt(String(calculateTradeTotal(p, qty)));
    }
  };

  const handleSubmitOrder = async () => {
    setFeedback(null);
    if (!user) {
      onNeedSignIn();
      return;
    }

    const p = Number(limitPrice);
    const q = Number(quantity);
    const check = validateOrder({
      isSignedIn: Boolean(user),
      side,
      price: p,
      quantity: q,
      availableUsdt,
      availableBase,
      baseSymbol: selectedPair.base,
    });

    if (!check.valid) {
      setFeedback({type: 'error', text: check.error ?? 'Invalid order parameters.'});
      return;
    }

    setSubmitting(true);
    try {
      await onPlaceOrder({
        symbol: selectedPair.symbol,
        base: selectedPair.base,
        side,
        price: p,
        quantity: q,
        totalUsdt: check.totalUsdt,
        durationLabel: selectedPreset,
      });

      setQuantity('0');
      setAmountUsdt('');
      setFeedback({
        type: 'success',
        text: `${side} order for ${q} ${selectedPair.base} submitted.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Order failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openOrders = orders.filter((o) => o.status === 'OPEN');
  const historyOrders = orders.filter((o) => o.status !== 'OPEN');
  const displayedOrders = ordersTab === 'OPEN' ? openOrders : historyOrders;
  const isPositive = selectedPair.priceChangePercent >= 0;

  return (
    <div className="space-y-4 pb-6">
      {/* Top Spot Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setPairDrawerOpen(true)}
          className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-[#22D3EE] hover:text-cyan-300 cursor-pointer"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
          <span>SPOT</span>
        </button>

        <button
          type="button"
          onClick={() => setPairDrawerOpen(true)}
          className="flex items-center gap-2 text-sm font-bold text-[#E6EEF8] cursor-pointer"
        >
          <span>
            {selectedPair.base}/{selectedPair.quote}
          </span>
          <span
            className={`text-xs font-mono tabular-nums ${
              isPositive ? 'text-[#10B981]' : 'text-[#F43F5E]'
            }`}
          >
            {formatPercentChange(selectedPair.priceChangePercent)}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenChart}
          aria-label="Open candlestick chart"
          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#8EA4C4] hover:text-[#22D3EE] hover:bg-[#111B2E] cursor-pointer"
        >
          <BarChart2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Main 2-Column Trade Workspace */}
      <div className="grid grid-cols-[1.15fr_0.95fr] gap-3 items-start">
        {/* Left Order Ticket */}
        <div className="space-y-3">
          {/* BUY / SELL Segmented Control */}
          <div className="grid grid-cols-2 rounded-xl bg-[#111B2E] border border-[#22324F] p-0.5">
            <button
              type="button"
              onClick={() => {
                setSide('BUY');
                setFeedback(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                side === 'BUY'
                  ? 'bg-[#10B981] text-[#04101D]'
                  : 'text-[#8EA4C4] hover:text-[#E6EEF8]'
              }`}
            >
              BUY
            </button>
            <button
              type="button"
              onClick={() => {
                setSide('SELL');
                setFeedback(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                side === 'SELL'
                  ? 'bg-[#F43F5E] text-white'
                  : 'text-[#8EA4C4] hover:text-[#E6EEF8]'
              }`}
            >
              SELL
            </button>
          </div>

          {/* Limited Price */}
          <div className="space-y-1">
            <label htmlFor="limit-price-input" className="text-[10px] font-semibold tracking-wider text-[#7A90B0]">
              LIMITED PRICE
            </label>
            <div className="flex items-center rounded-xl bg-[#111B2E] border border-[#22324F]">
              <button
                type="button"
                aria-label="Decrease limit price"
                onClick={() => handlePriceStep(-stepSize)}
                className="px-2.5 py-2.5 text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <input
                id="limit-price-input"
                type="number"
                step="any"
                value={limitPrice}
                onChange={(e) => setLimitPrice(e.target.value)}
                className="w-full bg-transparent text-center text-xs font-mono tabular-nums font-semibold text-[#E6EEF8] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase limit price"
                onClick={() => handlePriceStep(stepSize)}
                className="px-2.5 py-2.5 text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Quantity */}
          <div className="space-y-1">
            <label htmlFor="qty-input" className="text-[10px] font-semibold tracking-wider text-[#7A90B0]">
              QUANTITY ({selectedPair.base})
            </label>
            <div className="flex items-center rounded-xl bg-[#111B2E] border border-[#22324F]">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => handleQtyStep(-1)}
                className="px-2.5 py-2.5 text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <input
                id="qty-input"
                type="number"
                step="any"
                value={quantity}
                onChange={(e) => handleQuantityChange(e.target.value)}
                className="w-full bg-transparent text-center text-xs font-mono tabular-nums font-semibold text-[#E6EEF8] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => handleQtyStep(1)}
                className="px-2.5 py-2.5 text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Editable Amount (USDT) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider">
              <label htmlFor="amount-usdt-input" className="text-[#7A90B0]">
                AMOUNT (USDT)
              </label>
              <span className="text-[#22D3EE]">EDITABLE</span>
            </div>
            <div className="flex items-center rounded-xl bg-[#111B2E] border border-[#22324F] px-3 py-2.5">
              <input
                id="amount-usdt-input"
                type="number"
                step="any"
                placeholder="Enter USDT amount"
                value={amountUsdt}
                onChange={(e) => handleAmountChange(e.target.value)}
                className="w-full bg-transparent text-xs font-mono tabular-nums text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none"
              />
              <span className="text-[11px] font-semibold text-[#7A90B0] ml-2">USDT</span>
            </div>
          </div>

          {/* 4 Quick Duration / Allocation Chips */}
          <div className="grid grid-cols-2 gap-1.5">
            {DURATION_PRESETS.map((preset) => {
              const active = selectedPreset === preset.label;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className={`py-2 px-1.5 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#22D3EE] text-[#04101D]'
                      : 'bg-[#111B2E] border border-[#22324F] text-[#9FB3D1] hover:border-[#22D3EE]/50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Available & Live Rate */}
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#8EA4C4]">
            <span>
              AVAIL{' '}
              {side === 'BUY'
                ? `${availableUsdt.toFixed(2)} USDT`
                : `${availableBase.toFixed(4)} ${selectedPair.base}`}
            </span>
            <span>LIVE {formatCryptoPrice(selectedPair.lastPrice)}</span>
          </div>

          {feedback && (
            <div
              role="status"
              className={`rounded-lg px-2.5 py-2 text-[11px] font-medium border ${
                feedback.type === 'error'
                  ? 'bg-[#F43F5E]/10 border-[#F43F5E]/40 text-[#FDA4AF]'
                  : 'bg-[#10B981]/10 border-[#10B981]/40 text-[#6EE7B7]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Primary Submit CTA */}
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmitOrder}
            className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
              side === 'BUY'
                ? 'bg-[#10B981] hover:bg-[#059669] text-[#04101D]'
                : 'bg-[#F43F5E] hover:bg-[#E11D48] text-white'
            }`}
          >
            {submitting ? 'Submitting...' : `${side} ${selectedPair.base}/${selectedPair.quote}`}
          </button>
        </div>

        {/* Right Live Order Book */}
        <div className="ac-card rounded-2xl p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#7A90B0] pb-1">
            <span>PRICE (USDT)</span>
            <span>AMOUNT</span>
          </div>

          {/* Asks */}
          <div className="space-y-0.5">
            {orderBook.asks.map((row, idx) => (
              <button
                key={`ask-${idx}`}
                type="button"
                onClick={() => setLimitPrice(String(row.price))}
                className="relative w-full flex items-center justify-between py-1 px-1 rounded text-[11px] font-mono tabular-nums hover:bg-[#162238] cursor-pointer overflow-hidden"
              >
                <span
                  aria-hidden="true"
                  className="absolute right-0 top-0 bottom-0 bg-[#F43F5E]/15"
                  style={{width: `${Math.round(row.depthRatio * 100)}%`}}
                />
                <span className="relative z-10 text-[#FB7185]">
                  {formatCryptoPrice(row.price)}
                </span>
                <span className="relative z-10 text-[#CFE0F5]">{row.amount.toFixed(3)}</span>
              </button>
            ))}
          </div>

          {/* Mid Spread Price */}
          <div className="py-1.5 text-center border-y border-[#1E2E4A]">
            <span
              className={`text-sm font-mono tabular-nums font-bold ${
                isPositive ? 'text-[#10B981]' : 'text-[#F43F5E]'
              }`}
            >
              {formatCryptoPrice(selectedPair.lastPrice)}
            </span>
          </div>

          {/* Bids */}
          <div className="space-y-0.5">
            {orderBook.bids.map((row, idx) => (
              <button
                key={`bid-${idx}`}
                type="button"
                onClick={() => setLimitPrice(String(row.price))}
                className="relative w-full flex items-center justify-between py-1 px-1 rounded text-[11px] font-mono tabular-nums hover:bg-[#162238] cursor-pointer overflow-hidden"
              >
                <span
                  aria-hidden="true"
                  className="absolute right-0 top-0 bottom-0 bg-[#10B981]/15"
                  style={{width: `${Math.round(row.depthRatio * 100)}%`}}
                />
                <span className="relative z-10 text-[#34D399]">
                  {formatCryptoPrice(row.price)}
                </span>
                <span className="relative z-10 text-[#CFE0F5]">{row.amount.toFixed(3)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Open Orders & History Card */}
      <section aria-label="Spot orders" className="ac-card rounded-2xl overflow-hidden">
        <div className="flex items-center gap-6 px-4 border-b border-[#1E2E4A]">
          <button
            type="button"
            onClick={() => setOrdersTab('OPEN')}
            className={`py-3 text-xs font-bold tracking-wider border-b-2 transition-colors cursor-pointer ${
              ordersTab === 'OPEN'
                ? 'border-[#22D3EE] text-[#22D3EE]'
                : 'border-transparent text-[#7A90B0] hover:text-[#CFE0F5]'
            }`}
          >
            OPEN ORDERS ({openOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setOrdersTab('HISTORY')}
            className={`py-3 text-xs font-bold tracking-wider border-b-2 transition-colors cursor-pointer ${
              ordersTab === 'HISTORY'
                ? 'border-[#22D3EE] text-[#22D3EE]'
                : 'border-transparent text-[#7A90B0] hover:text-[#CFE0F5]'
            }`}
          >
            HISTORY ({historyOrders.length})
          </button>
        </div>

        {displayedOrders.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#687FA0]">No orders yet</div>
        ) : (
          <div className="divide-y divide-[#182640]">
            {displayedOrders.map((order) => (
              <div key={order.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className={order.side === 'BUY' ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                      {order.side}
                    </span>
                    <span className="text-[#E6EEF8]">{order.symbol}</span>
                    <span className="text-[10px] text-[#7A90B0]">{order.durationLabel}</span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#8EA4C4]">
                    {order.quantity} {order.base} @ {formatCryptoPrice(order.price)} ·{' '}
                    {order.totalUsdt.toFixed(2)} USDT
                  </div>
                </div>

                {order.status === 'OPEN' ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSettleOrder(order.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#22D3EE]/15 text-[#22D3EE] hover:bg-[#22D3EE]/25 text-[11px] font-semibold cursor-pointer"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelOrder(order.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] hover:bg-[#F43F5E]/25 text-[11px] font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="text-right font-mono tabular-nums">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded inline-block ${
                        order.outcome === 'WIN'
                          ? 'bg-[#10B981]/15 text-[#34D399]'
                          : order.outcome === 'LOSS'
                            ? 'bg-[#F43F5E]/15 text-[#FB7185]'
                            : 'bg-[#64748B]/20 text-[#94A3B8]'
                      }`}
                    >
                      {order.outcome ?? order.status}
                    </span>
                    {order.status === 'FILLED' && (
                      <div
                        className={`text-[11px] font-bold mt-0.5 ${
                          (order.pnlUsdt ?? 0) >= 0 ? 'text-[#10B981]' : 'text-[#FB7185]'
                        }`}
                      >
                        {(order.pnlUsdt ?? 0) >= 0
                          ? `+$${(order.pnlUsdt ?? 0).toFixed(2)}`
                          : `-$${Math.abs(order.pnlUsdt ?? 0).toFixed(2)}`}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Pair Selector Drawer */}
      {pairDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label="Select trading pair"
        >
          <div className="w-full max-w-[400px] max-h-[75vh] flex flex-col rounded-2xl bg-[#0E1729] border border-[#22324F] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1E2E4A]">
              <h2 className="text-sm font-bold text-[#E6EEF8]">Select Spot Pair</h2>
              <button
                type="button"
                aria-label="Close pair selector"
                onClick={() => setPairDrawerOpen(false)}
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
                    setPairDrawerOpen(false);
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
