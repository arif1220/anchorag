import {Search} from 'lucide-react';
import {useMemo, useState} from 'react';
import {MarketPair} from '../data/markets';
import {formatCryptoPrice, formatPercentChange} from '../utils/tradingMath';
import CoinBadge from './CoinBadge';

interface MarketViewProps {
  markets: MarketPair[];
  onSelectPair: (symbol: string) => void;
}

export default function MarketView({markets, onSelectPair}: MarketViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return markets;
    return markets.filter(
      (m) =>
        m.base.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.symbol.toLowerCase().includes(q),
    );
  }, [markets, query]);

  return (
    <div className="space-y-4 pb-6">
      <div className="space-y-1">
        <div className="text-xs font-medium text-[#8EA4C4]">Market</div>
        <div className="text-[11px] font-semibold tracking-wider text-[#22D3EE] uppercase">
          AnchoragCoin Spot Feed · Institutional
        </div>
        <h1 className="text-2xl font-bold text-[#E6EEF8] pt-0.5">Markets</h1>
        <p className="text-xs text-[#8EA4C4]">
          Live cryptocurrency prices · real-time institutional feed
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-[#7A90B0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <label htmlFor="market-search" className="sr-only">
          Search Currency
        </label>
        <input
          id="market-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Currency"
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#111B2E] border border-[#22324F] text-sm text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none focus:border-[#22D3EE]"
        />
      </div>

      {/* Market List Table */}
      <section aria-label="Filtered market pairs" className="ac-card rounded-2xl overflow-hidden">
        <div className="grid grid-cols-[1.35fr_1fr_0.8fr] items-center px-4 py-3 border-b border-[#1E2E4A] text-[11px] font-semibold tracking-wider text-[#7A90B0]">
          <span>NAME</span>
          <span className="text-right">LAST PRICE</span>
          <span className="text-right">24H CHG%</span>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <p className="text-sm text-[#8EA4C4]">No pairs matched &ldquo;{query}&rdquo;.</p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-semibold text-[#22D3EE] hover:underline cursor-pointer"
            >
              Reset search
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#182640]">
            {filtered.map((pair) => {
              const isPositive = pair.priceChangePercent >= 0;
              const barWidth = Math.min(100, Math.max(20, Math.abs(pair.priceChangePercent) * 18));
              return (
                <button
                  key={pair.symbol}
                  type="button"
                  onClick={() => onSelectPair(pair.symbol)}
                  className="w-full grid grid-cols-[1.35fr_1fr_0.8fr] items-center px-4 py-3.5 hover:bg-[#162238] transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CoinBadge
                      glyph={pair.glyph}
                      bg={pair.badgeBg}
                      text={pair.badgeText}
                      size="md"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-semibold text-[#E6EEF8] truncate">
                        {pair.base}/{pair.quote}
                      </div>
                      <div className="w-12 h-0.5 bg-[#1E2E4A] rounded-full overflow-hidden">
                        <div
                          className={isPositive ? 'h-full bg-[#10B981]' : 'h-full bg-[#F43F5E]'}
                          style={{width: `${barWidth}%`}}
                        />
                      </div>
                    </div>
                  </div>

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
        )}
      </section>
    </div>
  );
}
