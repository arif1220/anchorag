export interface MarketPair {
  symbol: string;
  base: string;
  quote: string;
  name: string;
  glyph: string;
  badgeBg: string;
  badgeText: string;
  lastPrice: number;
  priceChangePercent: number;
  highPrice: number;
  lowPrice: number;
  quoteVolume: number;
}

export const INITIAL_MARKETS: MarketPair[] = [
  {
    symbol: 'BTCUSDT',
    base: 'BTC',
    quote: 'USDT',
    name: 'Bitcoin',
    glyph: '₿',
    badgeBg: '#F7931A',
    badgeText: '#FFFFFF',
    lastPrice: 42912.0,
    priceChangePercent: -1.85,
    highPrice: 44800.0,
    lowPrice: 41900.0,
    quoteVolume: 1420000000,
  },
  {
    symbol: 'ETHUSDT',
    base: 'ETH',
    quote: 'USDT',
    name: 'Ethereum',
    glyph: 'Ξ',
    badgeBg: '#627EEA',
    badgeText: '#FFFFFF',
    lastPrice: 2245.5,
    priceChangePercent: -1.42,
    highPrice: 2340.0,
    lowPrice: 2190.0,
    quoteVolume: 680000000,
  },
  {
    symbol: 'BNBUSDT',
    base: 'BNB',
    quote: 'USDT',
    name: 'BNB',
    glyph: '◆',
    badgeBg: '#06B6D4',
    badgeText: '#04101D',
    lastPrice: 318.4,
    priceChangePercent: -0.95,
    highPrice: 326.0,
    lowPrice: 312.0,
    quoteVolume: 210000000,
  },
  {
    symbol: 'SOLUSDT',
    base: 'SOL',
    quote: 'USDT',
    name: 'Solana',
    glyph: 'S',
    badgeBg: '#10B981',
    badgeText: '#04101D',
    lastPrice: 96.45,
    priceChangePercent: -2.15,
    highPrice: 101.2,
    lowPrice: 94.1,
    quoteVolume: 340000000,
  },
  {
    symbol: 'XRPUSDT',
    base: 'XRP',
    quote: 'USDT',
    name: 'XRP',
    glyph: '✕',
    badgeBg: '#1E293B',
    badgeText: '#E2E8F0',
    lastPrice: 0.5421,
    priceChangePercent: -1.12,
    highPrice: 0.561,
    lowPrice: 0.532,
    quoteVolume: 195000000,
  },
  {
    symbol: 'DOGEUSDT',
    base: 'DOGE',
    quote: 'USDT',
    name: 'Dogecoin',
    glyph: 'Ð',
    badgeBg: '#0284C7',
    badgeText: '#FFFFFF',
    lastPrice: 0.08124,
    priceChangePercent: -0.84,
    highPrice: 0.084,
    lowPrice: 0.079,
    quoteVolume: 98000000,
  },
  {
    symbol: 'TRXUSDT',
    base: 'TRX',
    quote: 'USDT',
    name: 'TRON',
    glyph: '◈',
    badgeBg: '#E11D48',
    badgeText: '#FFFFFF',
    lastPrice: 0.1245,
    priceChangePercent: 0.62,
    highPrice: 0.127,
    lowPrice: 0.122,
    quoteVolume: 84000000,
  },
  {
    symbol: 'LTCUSDT',
    base: 'LTC',
    quote: 'USDT',
    name: 'Litecoin',
    glyph: 'Ł',
    badgeBg: '#345D9D',
    badgeText: '#FFFFFF',
    lastPrice: 68.92,
    priceChangePercent: -1.3,
    highPrice: 71.4,
    lowPrice: 67.8,
    quoteVolume: 65000000,
  },
  {
    symbol: 'BCHUSDT',
    base: 'BCH',
    quote: 'USDT',
    name: 'Bitcoin Cash',
    glyph: '₿',
    badgeBg: '#059669',
    badgeText: '#FFFFFF',
    lastPrice: 248.6,
    priceChangePercent: -1.75,
    highPrice: 256.2,
    lowPrice: 244.0,
    quoteVolume: 53000000,
  },
  {
    symbol: 'UNIUSDT',
    base: 'UNI',
    quote: 'USDT',
    name: 'Uniswap',
    glyph: 'U',
    badgeBg: '#EC4899',
    badgeText: '#FFFFFF',
    lastPrice: 6.48,
    priceChangePercent: -1.05,
    highPrice: 6.72,
    lowPrice: 6.35,
    quoteVolume: 46000000,
  },
  {
    symbol: 'LINKUSDT',
    base: 'LINK',
    quote: 'USDT',
    name: 'Chainlink',
    glyph: '⬡',
    badgeBg: '#2563EB',
    badgeText: '#FFFFFF',
    lastPrice: 15.84,
    priceChangePercent: -1.54,
    highPrice: 16.45,
    lowPrice: 15.5,
    quoteVolume: 74000000,
  },
  {
    symbol: 'AVAXUSDT',
    base: 'AVAX',
    quote: 'USDT',
    name: 'Avalanche',
    glyph: 'A',
    badgeBg: '#DC2626',
    badgeText: '#FFFFFF',
    lastPrice: 34.25,
    priceChangePercent: -1.88,
    highPrice: 35.9,
    lowPrice: 33.6,
    quoteVolume: 58000000,
  },
  {
    symbol: 'XLMUSDT',
    base: 'XLM',
    quote: 'USDT',
    name: 'Stellar',
    glyph: '*',
    badgeBg: '#0F172A',
    badgeText: '#38BDF8',
    lastPrice: 0.1164,
    priceChangePercent: -0.92,
    highPrice: 0.12,
    lowPrice: 0.114,
    quoteVolume: 39000000,
  },
];

export interface MiningPlan {
  id: string;
  category: 'contract' | 'mine' | 'staking';
  title: string;
  durationDays: number;
  hashrateLabel: string;
  dailyRatePct: number;
  minUsdt: number;
  hardwareNote: string;
}

export const MINING_PLANS: MiningPlan[] = [
  {
    id: 'starter-pool',
    category: 'contract',
    title: 'Starter Hashrate Pool',
    durationDays: 7,
    hashrateLabel: '25 TH/s',
    dailyRatePct: 1.2,
    minUsdt: 100,
    hardwareNote: 'Arctic Node Tier 1 · Hydro-Cooled',
  },
  {
    id: 'pro-s21-share',
    category: 'mine',
    title: 'Pro Antminer S21 Share',
    durationDays: 30,
    hashrateLabel: '200 TH/s',
    dailyRatePct: 1.85,
    minUsdt: 500,
    hardwareNote: 'Dedicated ASIC Blade · 17.5 J/TH',
  },
  {
    id: 'institutional-rack',
    category: 'staking',
    title: 'Institutional Rack Mining',
    durationDays: 90,
    hashrateLabel: '1,200 TH/s',
    dailyRatePct: 2.4,
    minUsdt: 5000,
    hardwareNote: 'Immersion Cluster · Direct Payout',
  },
];

export interface HardwareMiner {
  id: string;
  model: string;
  algorithm: string;
  hashrate: string;
  powerDraw: string;
  efficiency: string;
  dailyOutputUsdt: number;
  leaseMinUsdt: number;
}

export const HARDWARE_MINERS: HardwareMiner[] = [
  {
    id: 's21-hydro',
    model: 'Antminer S21 Hydro',
    algorithm: 'SHA-256',
    hashrate: '335 TH/s',
    powerDraw: '5,360 W',
    efficiency: '16.0 J/TH',
    dailyOutputUsdt: 24.8,
    leaseMinUsdt: 1200,
  },
  {
    id: 'm60s',
    model: 'WhatsMiner M60S',
    algorithm: 'SHA-256',
    hashrate: '186 TH/s',
    powerDraw: '3,441 W',
    efficiency: '18.5 J/TH',
    dailyOutputUsdt: 13.4,
    leaseMinUsdt: 650,
  },
  {
    id: 'avalon-a1466',
    model: 'Avalon Miner A1466I',
    algorithm: 'SHA-256',
    hashrate: '170 TH/s',
    powerDraw: '3,315 W',
    efficiency: '19.5 J/TH',
    dailyOutputUsdt: 11.9,
    leaseMinUsdt: 500,
  },
];

export const DEPOSIT_NETWORKS = [
  {id: 'TRC20', label: 'TRON (TRC20)', address: 'TN8k AnchoragCoin Vault9xPq4R2mLz7Vw', fee: 1},
  {id: 'ERC20', label: 'Ethereum (ERC20)', address: '0x71C9A84F20bE6c43D89F2b10Anchorag9E', fee: 4.5},
  {id: 'BTC', label: 'Bitcoin (SegWit)', address: 'bc1qanchoragpool8v4m2x7k9n3r6y2w0t', fee: 0.0002},
] as const;
