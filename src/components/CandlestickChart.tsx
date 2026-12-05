import {useState} from 'react';
import {CandlePoint, formatCryptoPrice} from '../utils/tradingMath';

interface CandlestickChartProps {
  candles: CandlePoint[];
}

export default function CandlestickChart({candles}: CandlestickChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 400;
  const height = 165;
  const padX = 16;
  const padY = 16;

  let minLow = Infinity;
  let maxHigh = -Infinity;
  for (const c of candles) {
    if (c.low < minLow) minLow = c.low;
    if (c.high > maxHigh) maxHigh = c.high;
  }
  const range = Math.max(0.000001, maxHigh - minLow);

  const toY = (price: number) =>
    padY + ((maxHigh - price) / range) * (height - padY * 2);

  const slotW = (width - padX * 2) / Math.max(1, candles.length);
  const bodyW = Math.max(4, Math.min(9, slotW * 0.56));

  const hovered = hoveredIdx !== null ? candles[hoveredIdx] : null;

  return (
    <div className="relative rounded-2xl bg-[#111B2E] border border-[#22324F] p-3">
      {hovered && (
        <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-mono tabular-nums text-[#CFE0F5] bg-[#0B1220]/90 px-2.5 py-1 rounded-md border border-[#22324F] pointer-events-none">
          <span>O {formatCryptoPrice(hovered.open)}</span>
          <span>H {formatCryptoPrice(hovered.high)}</span>
          <span>L {formatCryptoPrice(hovered.low)}</span>
          <span>C {formatCryptoPrice(hovered.close)}</span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[156px] block"
        role="img"
        aria-label="OHLC Candlestick Chart"
      >
        {[0.25, 0.5, 0.75].map((pct) => {
          const y = padY + pct * (height - padY * 2);
          return (
            <line
              key={pct}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="#22324F"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}

        {candles.map((c, idx) => {
          const cx = padX + idx * slotW + slotW / 2;
          const isBull = c.close >= c.open;
          const fill = isBull ? '#10B981' : '#F43F5E';
          const topY = toY(Math.max(c.open, c.close));
          const botY = toY(Math.min(c.open, c.close));
          const bodyH = Math.max(2, botY - topY);

          return (
            <g
              key={c.index}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-crosshair"
            >
              <line
                x1={cx}
                x2={cx}
                y1={toY(c.high)}
                y2={toY(c.low)}
                stroke={fill}
                strokeWidth="1.5"
              />
              <rect
                x={cx - bodyW / 2}
                y={topY}
                width={bodyW}
                height={bodyH}
                rx="1"
                fill={fill}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
