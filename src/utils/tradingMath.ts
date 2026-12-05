export type TradeSide = 'BUY' | 'SELL';

export type TimeframeOption = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1D';

export interface CandlePoint {
  index: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface OrderBookLevel {
  price: number;
  amount: number;
  depthRatio: number;
}

export function formatCryptoPrice(price: number): string {
  if (!Number.isFinite(price)) return '0.00';
  if (price >= 1000) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (price >= 100) {
    return price.toFixed(3);
  }
  if (price >= 1) {
    return price.toFixed(3);
  }
  if (price >= 0.1) {
    return price.toFixed(5);
  }
  return price.toFixed(6);
}

export function formatPercentChange(pct: number): string {
  if (!Number.isFinite(pct)) return '0.00%';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}

export function formatVolumeCompact(volume: number): string {
  if (!Number.isFinite(volume) || volume <= 0) return '0.0M';
  if (volume >= 1_000_000_000) {
    return `${(volume / 1_000_000).toFixed(1)}M`;
  }
  if (volume >= 1_000_000) {
    return `${(volume / 1_000_000).toFixed(1)}M`;
  }
  return `${(volume / 1_000).toFixed(1)}K`;
}

export function calculateTradeTotal(price: number, quantity: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(quantity) || price <= 0 || quantity <= 0) {
    return 0;
  }
  return Number((price * quantity).toFixed(4));
}

export function calculateQuantityFromAmount(price: number, amountUsdt: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(amountUsdt) || price <= 0 || amountUsdt <= 0) {
    return 0;
  }
  return Number((amountUsdt / price).toFixed(6));
}

export function extractProfitPctFromDuration(durationLabel: string): number {
  const match = durationLabel.match(/(\d+(?:\.\d+)?)\s*%/);
  if (match) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val > 0 && val <= 500) return val;
  }
  return 30;
}

export function resolveTradeOutcome(
  userMode: 'AUTO' | 'FORCE_WIN' | 'FORCE_LOSS',
  globalMode: 'AUTO' | 'FORCE_WIN' | 'FORCE_LOSS',
): 'WIN' | 'LOSS' {
  if (userMode === 'FORCE_WIN') return 'WIN';
  if (userMode === 'FORCE_LOSS') return 'LOSS';
  if (globalMode === 'FORCE_WIN') return 'WIN';
  if (globalMode === 'FORCE_LOSS') return 'LOSS';
  return 'WIN';
}

export function settleOrderOutcome(params: {
  totalUsdt: number;
  profitPct: number;
  outcome: 'WIN' | 'LOSS';
}): {payoutUsdt: number; pnlUsdt: number} {
  const stake = Number(Math.max(0, params.totalUsdt).toFixed(2));
  const pct = Number.isFinite(params.profitPct) && params.profitPct > 0 ? params.profitPct : 30;
  if (params.outcome === 'WIN') {
    const profit = Number(((stake * pct) / 100).toFixed(2));
    return {
      payoutUsdt: Number((stake + profit).toFixed(2)),
      pnlUsdt: profit,
    };
  }
  return {
    payoutUsdt: 0,
    pnlUsdt: Number((-stake).toFixed(2)),
  };
}

export function calculateSpotAssetConvert(params: {
  fromAmount: number;
  fromPriceUsd: number;
  toPriceUsd: number;
}): number {
  if (
    !Number.isFinite(params.fromAmount) ||
    !Number.isFinite(params.fromPriceUsd) ||
    !Number.isFinite(params.toPriceUsd) ||
    params.fromAmount <= 0 ||
    params.fromPriceUsd <= 0 ||
    params.toPriceUsd <= 0
  ) {
    return 0;
  }
  const usdValue = params.fromAmount * params.fromPriceUsd;
  return Number((usdValue / params.toPriceUsd).toFixed(6));
}

export function validateOrder(params: {
  isSignedIn: boolean;
  side: TradeSide;
  price: number;
  quantity: number;
  availableUsdt: number;
  availableBase: number;
  baseSymbol: string;
}): {valid: boolean; error?: string; totalUsdt: number} {
  if (!params.isSignedIn) {
    return {valid: false, error: 'Please sign in to place orders.', totalUsdt: 0};
  }
  if (!Number.isFinite(params.price) || params.price <= 0) {
    return {valid: false, error: 'Enter a valid limit price.', totalUsdt: 0};
  }
  if (!Number.isFinite(params.quantity) || params.quantity <= 0) {
    return {valid: false, error: 'Enter a valid quantity greater than zero.', totalUsdt: 0};
  }

  const totalUsdt = calculateTradeTotal(params.price, params.quantity);
  if (totalUsdt < 5) {
    return {valid: false, error: 'Minimum order value is 5.00 USDT.', totalUsdt};
  }

  if (params.side === 'BUY' && totalUsdt > params.availableUsdt) {
    return {
      valid: false,
      error: `Insufficient USDT balance (${params.availableUsdt.toFixed(2)} available).`,
      totalUsdt,
    };
  }

  if (params.side === 'SELL' && params.quantity > params.availableBase) {
    return {
      valid: false,
      error: `Insufficient ${params.baseSymbol} balance (${params.availableBase.toFixed(6)} available).`,
      totalUsdt,
    };
  }

  return {valid: true, totalUsdt};
}

export function generateOrderBook(midPrice: number, symbol: string): {
  asks: OrderBookLevel[];
  bids: OrderBookLevel[];
} {
  const safeMid = midPrice > 0 ? midPrice : 100;
  const step = safeMid >= 1000 ? 0.45 : safeMid >= 10 ? 0.02 : 0.00015;
  let seed = 0;
  for (let i = 0; i < symbol.length; i++) {
    seed += symbol.charCodeAt(i) * (i + 1);
  }

  const asks: OrderBookLevel[] = [];
  const bids: OrderBookLevel[] = [];

  for (let i = 5; i >= 1; i--) {
    const price = Number((safeMid + step * i).toPrecision(7));
    const rawAmt = Math.abs(Math.sin(seed + i * 1.93)) * 1.4 + (i === 1 ? 6.2 : 0.05);
    const amount = Number((rawAmt * (safeMid >= 1000 ? 1 : 25)).toFixed(3));
    asks.push({
      price,
      amount,
      depthRatio: Math.min(1, Math.max(0.12, i === 1 ? 0.92 : 0.25 + (i % 3) * 0.22)),
    });
  }

  for (let i = 0; i < 5; i++) {
    const price = Number(Math.max(0.00001, safeMid - step * i).toPrecision(7));
    const rawAmt = Math.abs(Math.cos(seed + i * 2.17)) * 0.45 + (i === 0 ? 0.34 : 0.01);
    const amount = Number((rawAmt * (safeMid >= 1000 ? 1 : 25)).toFixed(3));
    bids.push({
      price,
      amount,
      depthRatio: Math.min(1, Math.max(0.1, 0.2 + ((4 - i) % 3) * 0.24)),
    });
  }

  return {asks, bids};
}

const TIMEFRAME_VOLATILITY: Record<TimeframeOption, number> = {
  '1m': 0.0018,
  '5m': 0.0032,
  '15m': 0.0055,
  '30m': 0.0075,
  '1h': 0.011,
  '4h': 0.018,
  '1D': 0.028,
};

export function generateCandles(
  basePrice: number,
  timeframe: TimeframeOption,
  count = 26,
): CandlePoint[] {
  const safeBase = basePrice > 0 ? basePrice : 100;
  const vol = TIMEFRAME_VOLATILITY[timeframe] ?? 0.01;
  const candles: CandlePoint[] = [];

  let cursor = safeBase * (1 + vol * 1.4);
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.65 + timeframe.length) * 0.55 - 0.12;
    const drift = i === count - 1 ? safeBase - cursor : cursor * vol * wave;
    const open = cursor;
    const close = Math.max(0.00001, open + drift);
    const wickUp = Math.abs(Math.cos(i * 1.4)) * safeBase * vol * 0.45;
    const wickDown = Math.abs(Math.sin(i * 1.9)) * safeBase * vol * 0.45;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.00001, Math.min(open, close) - wickDown);
    candles.push({index: i, open, high, low, close});
    cursor = close;
  }
  return candles;
}

export function calculateContractYield(
  dailyRatePct: number,
  durationDays: number,
  principalUsdt: number,
): {dailyProfit: number; totalProfit: number; totalPayout: number} {
  if (dailyRatePct <= 0 || durationDays <= 0 || principalUsdt <= 0) {
    return {dailyProfit: 0, totalProfit: 0, totalPayout: 0};
  }
  const dailyProfit = Number(((principalUsdt * dailyRatePct) / 100).toFixed(2));
  const totalProfit = Number((dailyProfit * durationDays).toFixed(2));
  const totalPayout = Number((principalUsdt + totalProfit).toFixed(2));
  return {dailyProfit, totalProfit, totalPayout};
}

const SAFE_RECEIPT_IMAGE_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function isValidReceiptImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 32 || trimmed.length > 4_500_000) return false;
  return SAFE_RECEIPT_IMAGE_RE.test(trimmed);
}

export function validateDeposit(
  amount: number,
  receiptImage: string,
): {valid: boolean; error?: string} {
  if (!Number.isFinite(amount) || amount <= 0) {
    return {valid: false, error: 'Enter a deposit amount greater than 0.'};
  }
  if (amount > 10_000_000) {
    return {valid: false, error: 'Single deposit limit is 10,000,000.'};
  }
  if (!isValidReceiptImageDataUrl(receiptImage)) {
    return {
      valid: false,
      error: 'Please upload a valid payment screenshot image (PNG, JPG, WEBP, or GIF).',
    };
  }
  return {valid: true};
}

export function validateWithdrawal(params: {
  amount: number;
  balance: number;
  fee: number;
  address: string;
}): {valid: boolean; error?: string; netReceived: number} {
  if (!params.address || params.address.trim().length < 10) {
    return {valid: false, error: 'Enter a valid destination wallet address.', netReceived: 0};
  }
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    return {valid: false, error: 'Enter a withdrawal amount greater than 0.', netReceived: 0};
  }
  if (params.amount > params.balance) {
    return {valid: false, error: 'Withdrawal exceeds available balance.', netReceived: 0};
  }
  const netReceived = Number(Math.max(0, params.amount - params.fee).toFixed(6));
  if (netReceived <= 0) {
    return {valid: false, error: 'Withdrawal must exceed network fee.', netReceived: 0};
  }
  return {valid: true, netReceived};
}

export function validateRegistration(params: {
  displayName: string;
  email: string;
  phone?: string;
  password: string;
  referralCode: string;
}): {valid: boolean; error?: string} {
  if (params.displayName.trim().length < 2) {
    return {valid: false, error: 'Full name must be at least 2 characters.'};
  }
  if (!params.email.trim() || !params.email.includes('@') || !params.email.includes('.')) {
    return {valid: false, error: 'Enter a valid email address.'};
  }
  if (params.phone !== undefined) {
    const digits = params.phone.replace(/[^0-9+]/g, '');
    if (digits.length < 7) {
      return {valid: false, error: 'Enter a valid phone number (min 7 digits).'};
    }
  }
  if (params.password.length < 6) {
    return {valid: false, error: 'Password must be at least 6 characters.'};
  }
  if (params.referralCode.trim().length < 4) {
    return {valid: false, error: 'A valid referral code is required to register.'};
  }
  return {valid: true};
}

export function calculateTxBalanceDelta(params: {
  type: 'DEPOSIT' | 'WITHDRAW' | 'ADMIN_ADJUST' | 'CONVERT';
  prevStatus: 'COMPLETED' | 'PENDING' | 'REJECTED';
  nextStatus: 'COMPLETED' | 'PENDING' | 'REJECTED';
  assetAmount: number;
}): number {
  const amt = Number.isFinite(params.assetAmount) && params.assetAmount > 0 ? params.assetAmount : 0;
  if (amt <= 0 || params.prevStatus === params.nextStatus) return 0;

  if (params.type === 'DEPOSIT') {
    if (params.prevStatus !== 'COMPLETED' && params.nextStatus === 'COMPLETED') {
      return amt;
    }
    if (params.prevStatus === 'COMPLETED' && params.nextStatus !== 'COMPLETED') {
      return -amt;
    }
    return 0;
  }

  if (params.type === 'WITHDRAW') {
    // Withdrawals hold/deduct balance upon submission (PENDING) and finalize on COMPLETED.
    if (params.prevStatus !== 'REJECTED' && params.nextStatus === 'REJECTED') {
      return amt;
    }
    if (params.prevStatus === 'REJECTED' && params.nextStatus !== 'REJECTED') {
      return -amt;
    }
    return 0;
  }

  return 0;
}

export function normalizeTelegramConfig(input: {
  telegramHandle?: string;
  telegramUrl?: string;
  supportEmail?: string;
  supportNote?: string;
}): {
  telegramHandle: string;
  telegramUrl: string;
  supportEmail: string;
  supportNote: string;
} {
  const rawHandle = String(input.telegramHandle ?? '').trim().replace(/^https?:\/\/(www\.)?t\.me\//i, '');
  const cleanUser = rawHandle.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '');
  const telegramHandle = cleanUser ? `@${cleanUser}` : '@AnchoragCoin_Support';

  let telegramUrl = String(input.telegramUrl ?? '').trim();
  if (telegramUrl) {
    try {
      const parsed = new URL(telegramUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        telegramUrl = '';
      } else {
        telegramUrl = parsed.toString();
      }
    } catch {
      telegramUrl = '';
    }
  }
  if (!telegramUrl) {
    telegramUrl = `https://t.me/${cleanUser || 'AnchoragCoin_Support'}`;
  }

  const supportEmail = String(input.supportEmail ?? '').trim() || 'support@anchoragcoin.io';
  const supportNote =
    String(input.supportNote ?? '').trim() || '24/7 Live Desk · Deposit, Withdrawal & KYC Support';

  return {telegramHandle, telegramUrl, supportEmail, supportNote};
}

export function validateKycSubmission(params: {
  fullName: string;
  country: string;
  documentType: string;
  documentNumber: string;
  frontImage: string;
  backImage: string;
  selfieImage: string;
}): {valid: boolean; error?: string} {
  if (params.fullName.trim().length < 3) {
    return {valid: false, error: 'Enter your full legal name.'};
  }
  if (params.country.trim().length < 2) {
    return {valid: false, error: 'Enter your country of residence.'};
  }
  if (
    params.documentType !== 'National ID' &&
    params.documentType !== 'Passport' &&
    params.documentType !== 'Driver License'
  ) {
    return {valid: false, error: 'Select a valid document type.'};
  }
  if (params.documentNumber.trim().length < 5) {
    return {valid: false, error: 'Enter a valid document number (min 5 characters).'};
  }
  if (!isValidReceiptImageDataUrl(params.frontImage)) {
    return {valid: false, error: 'Upload a valid Front document photo (PNG, JPG, WEBP).'};
  }
  if (!isValidReceiptImageDataUrl(params.backImage)) {
    return {valid: false, error: 'Upload a valid Back document photo (PNG, JPG, WEBP).'};
  }
  if (!isValidReceiptImageDataUrl(params.selfieImage)) {
    return {valid: false, error: 'Upload a valid Selfie holding your document (PNG, JPG, WEBP).'};
  }
  return {valid: true};
}

export function canWithdrawWithKyc(params: {
  kycStatus: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  amount: number;
  balance: number;
  fee: number;
  address: string;
}): {valid: boolean; error?: string; netReceived: number} {
  if (params.kycStatus !== 'APPROVED') {
    return {
      valid: false,
      error: 'KYC verification must be approved before withdrawing funds.',
      netReceived: 0,
    };
  }
  return validateWithdrawal(params);
}
