import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';
import {
  ALL_WALLET_ASSETS,
  createEmptyBalances,
  createEmptyTaskState,
  DEFAULT_EGYPT_SUPPORT_CONFIG,
  DEFAULT_SUPPORT_CONFIG,
  exportStoreSnapshot,
  flushStoreSync,
  generateInviteCode,
  generateUid,
  hashPassword,
  importStoreBackup,
  loadStore,
  sanitizeUser,
  sanitizeUserLight,
  saveStore,
  signAuthToken,
  syncUserDailyTaskDate,
  verifyAuthToken,
  verifyConstantTimeSecret,
  verifyPassword,
} from './server/store.ts';
import type {
  CoinConfigRecord,
  DepositNetworkConfig,
  KycRecord,
  KycStatus,
  MiningPlanConfig,
  StoredUser,
  TradeOutcomeMode,
} from './server/store.ts';
import {
  calculateCombinedWithdrawalSplit,
  calculatePaidTaskPayout,
  DEFAULT_TASK_CONFIG,
  isPaidTaskNumber,
  normalizeProfitTier,
  resolveUserTaskRule,
  type ReviewSiteConfig,
  type TaskLevelRule,
} from './src/utils/taskRules.ts';
import {
  validateAdminPin,
  validatePortalAccessCode,
} from './src/utils/portalRegion.ts';
import {
  calculateTxBalanceDelta,
  extractProfitPctFromDuration,
  isValidReceiptImageDataUrl,
  normalizeTelegramConfig,
  resolveTradeOutcome,
  settleOrderOutcome,
} from './src/utils/tradingMath.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TRACKED_COINS = [
  {symbol: 'BTCUSDT', cgId: 'bitcoin'},
  {symbol: 'ETHUSDT', cgId: 'ethereum'},
  {symbol: 'BNBUSDT', cgId: 'binancecoin'},
  {symbol: 'SOLUSDT', cgId: 'solana'},
  {symbol: 'XRPUSDT', cgId: 'ripple'},
  {symbol: 'DOGEUSDT', cgId: 'dogecoin'},
  {symbol: 'TRXUSDT', cgId: 'tron'},
  {symbol: 'LTCUSDT', cgId: 'litecoin'},
  {symbol: 'BCHUSDT', cgId: 'bitcoin-cash'},
  {symbol: 'UNIUSDT', cgId: 'uniswap'},
  {symbol: 'LINKUSDT', cgId: 'chainlink'},
  {symbol: 'AVAXUSDT', cgId: 'avalanche-2'},
  {symbol: 'XLMUSDT', cgId: 'stellar'},
] as const;

interface TickerSnapshot {
  symbol: string;
  lastPrice: number;
  priceChangePercent: number;
  highPrice: number;
  lowPrice: number;
  quoteVolume: number;
}

const FALLBACK_BASE: Record<string, TickerSnapshot> = {
  BTCUSDT: {symbol: 'BTCUSDT', lastPrice: 42912.0, priceChangePercent: -1.85, highPrice: 44800.0, lowPrice: 41900.0, quoteVolume: 1420000000},
  ETHUSDT: {symbol: 'ETHUSDT', lastPrice: 2245.5, priceChangePercent: -1.42, highPrice: 2340.0, lowPrice: 2190.0, quoteVolume: 680000000},
  BNBUSDT: {symbol: 'BNBUSDT', lastPrice: 318.4, priceChangePercent: -0.95, highPrice: 326.0, lowPrice: 312.0, quoteVolume: 210000000},
  SOLUSDT: {symbol: 'SOLUSDT', lastPrice: 96.45, priceChangePercent: -2.15, highPrice: 101.2, lowPrice: 94.1, quoteVolume: 340000000},
  XRPUSDT: {symbol: 'XRPUSDT', lastPrice: 0.5421, priceChangePercent: -1.12, highPrice: 0.561, lowPrice: 0.532, quoteVolume: 195000000},
  DOGEUSDT: {symbol: 'DOGEUSDT', lastPrice: 0.08124, priceChangePercent: -0.84, highPrice: 0.084, lowPrice: 0.079, quoteVolume: 98000000},
  TRXUSDT: {symbol: 'TRXUSDT', lastPrice: 0.1245, priceChangePercent: 0.62, highPrice: 0.127, lowPrice: 0.122, quoteVolume: 84000000},
  LTCUSDT: {symbol: 'LTCUSDT', lastPrice: 68.92, priceChangePercent: -1.3, highPrice: 71.4, lowPrice: 67.8, quoteVolume: 65000000},
  BCHUSDT: {symbol: 'BCHUSDT', lastPrice: 248.6, priceChangePercent: -1.75, highPrice: 256.2, lowPrice: 244.0, quoteVolume: 53000000},
  UNIUSDT: {symbol: 'UNIUSDT', lastPrice: 6.48, priceChangePercent: -1.05, highPrice: 6.72, lowPrice: 6.35, quoteVolume: 46000000},
  LINKUSDT: {symbol: 'LINKUSDT', lastPrice: 15.84, priceChangePercent: -1.54, highPrice: 16.45, lowPrice: 15.5, quoteVolume: 74000000},
  AVAXUSDT: {symbol: 'AVAXUSDT', lastPrice: 34.25, priceChangePercent: -1.88, highPrice: 35.9, lowPrice: 33.6, quoteVolume: 58000000},
  XLMUSDT: {symbol: 'XLMUSDT', lastPrice: 0.1164, priceChangePercent: -0.92, highPrice: 0.12, lowPrice: 0.114, quoteVolume: 39000000},
};

let cachedTickers: TickerSnapshot[] | null = null;
let cacheTimestamp = 0;
let cachedSource: 'coingecko' | 'binance_us' | 'fallback' = 'fallback';
let inFlightTickerRefresh: Promise<void> | null = null;
const CACHE_TTL_MS = 25000;

async function fetchFromCoinGecko(): Promise<TickerSnapshot[]> {
  const ids = TRACKED_COINS.map((c) => c.cgId).join(',');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(ids)}&price_change_percentage=24h`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {Accept: 'application/json', 'User-Agent': 'AnchoragCoin/1.0'},
    });
    if (!res.ok) throw new Error(`CoinGecko status ${res.status}`);
    const data = (await res.json()) as Array<{
      id: string;
      current_price: number;
      price_change_percentage_24h: number;
      high_24h: number;
      low_24h: number;
      total_volume: number;
    }>;
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('CoinGecko empty payload');
    }
    const byId = new Map(data.map((d) => [d.id, d]));
    return TRACKED_COINS.map((coin) => {
      const hit = byId.get(coin.cgId);
      const fb = FALLBACK_BASE[coin.symbol];
      if (!hit || !Number.isFinite(hit.current_price)) return fb;
      return {
        symbol: coin.symbol,
        lastPrice: hit.current_price,
        priceChangePercent: Number((hit.price_change_percentage_24h ?? 0).toFixed(2)),
        highPrice: hit.high_24h || hit.current_price,
        lowPrice: hit.low_24h || hit.current_price,
        quoteVolume: hit.total_volume || fb.quoteVolume,
      };
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromBinanceUS(): Promise<TickerSnapshot[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch('https://api.binance.us/api/v3/ticker/24hr', {
      signal: controller.signal,
      headers: {Accept: 'application/json'},
    });
    if (!res.ok) throw new Error(`Binance.US status ${res.status}`);
    const raw = (await res.json()) as Array<{
      symbol: string;
      lastPrice: string;
      priceChangePercent: string;
      highPrice: string;
      lowPrice: string;
      quoteVolume: string;
    }>;
    if (!Array.isArray(raw) || raw.length === 0) throw new Error('Empty Binance.US payload');
    const bySym = new Map(raw.map((r) => [r.symbol, r]));
    return TRACKED_COINS.map((coin) => {
      const hit = bySym.get(coin.symbol);
      const fb = FALLBACK_BASE[coin.symbol];
      if (!hit) return fb;
      return {
        symbol: coin.symbol,
        lastPrice: Number(hit.lastPrice) || fb.lastPrice,
        priceChangePercent: Number(Number(hit.priceChangePercent).toFixed(2)) || fb.priceChangePercent,
        highPrice: Number(hit.highPrice) || fb.highPrice,
        lowPrice: Number(hit.lowPrice) || fb.lowPrice,
        quoteVolume: Number(hit.quoteVolume) || fb.quoteVolume,
      };
    });
  } finally {
    clearTimeout(timer);
  }
}

function triggerBackgroundTickerRefresh(): void {
  if (inFlightTickerRefresh) return;
  inFlightTickerRefresh = (async () => {
    try {
      const cg = await fetchFromCoinGecko();
      cachedTickers = cg;
      cachedSource = 'coingecko';
      cacheTimestamp = Date.now();
    } catch {
      try {
        const bus = await fetchFromBinanceUS();
        cachedTickers = bus;
        cachedSource = 'binance_us';
        cacheTimestamp = Date.now();
      } catch {
        if (!cachedTickers) {
          cachedTickers = TRACKED_COINS.map((c) => FALLBACK_BASE[c.symbol]);
          cachedSource = 'fallback';
        }
        cacheTimestamp = Date.now();
      }
    } finally {
      inFlightTickerRefresh = null;
    }
  })();
}

async function fetchLiveTickers(): Promise<{
  tickers: TickerSnapshot[];
  source: 'coingecko' | 'binance_us' | 'fallback';
}> {
  const now = Date.now();
  // Stale-while-revalidate: NEVER block user HTTP requests waiting on external crypto APIs
  if (!cachedTickers) {
    cachedTickers = TRACKED_COINS.map((c) => FALLBACK_BASE[c.symbol]);
    cachedSource = 'fallback';
    cacheTimestamp = 0;
    triggerBackgroundTickerRefresh();
  } else if (now - cacheTimestamp >= CACHE_TTL_MS) {
    triggerBackgroundTickerRefresh();
  }

  const baseTickers = cachedTickers;
  const source = cachedSource;

  // Apply Admin Coin Config overrides / custom coins
  const store = loadStore();
  const liveBySym = new Map(baseTickers.map((t) => [t.symbol, t]));
  const merged = store.coinConfigs
    .filter((cfg) => cfg.active)
    .map((cfg) => {
      const live = liveBySym.get(cfg.symbol);
      const override =
        typeof cfg.overridePrice === 'number' && cfg.overridePrice > 0 ? cfg.overridePrice : null;
      if (live) {
        return {
          ...live,
          lastPrice: override ?? live.lastPrice,
        };
      }
      const fb = FALLBACK_BASE[cfg.symbol];
      const price = override ?? fb?.lastPrice ?? 1;
      return {
        symbol: cfg.symbol,
        lastPrice: price,
        priceChangePercent: fb?.priceChangePercent ?? 0.5,
        highPrice: price * 1.03,
        lowPrice: price * 0.97,
        quoteVolume: fb?.quoteVolume ?? 25000000,
      };
    });

  return {tickers: merged, source};
}

async function getAssetPriceUsd(asset: string): Promise<number> {
  const upper = asset.toUpperCase();
  if (upper === 'USDT' || upper === 'USD') return 1;
  const {tickers} = await fetchLiveTickers();
  const match = tickers.find((t) => t.symbol === `${upper}USDT`);
  if (match && match.lastPrice > 0) return match.lastPrice;
  const fb = FALLBACK_BASE[`${upper}USDT`];
  return fb?.lastPrice ?? 1;
}

function extractBearer(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireUser(req: express.Request, res: express.Response): StoredUser | null {
  const token = extractBearer(req);
  const payload = token ? verifyAuthToken(token) : null;
  if (!payload || payload.role !== 'user') {
    res.status(401).json({error: 'Sign in required.'});
    return null;
  }
  const store = loadStore();
  const user = store.users.find((u) => u.id === payload.sub);
  if (!user) {
    res.status(401).json({error: 'Session expired. Please sign in again.'});
    return null;
  }
  return user;
}

type AdminScope = 'main' | 'egypt';

function normalizeAdminPanel(raw: unknown): AdminScope {
  return String(raw ?? '').trim().toLowerCase() === 'egypt' ? 'egypt' : 'main';
}

function isEgyptRegion(region?: string): boolean {
  return String(region ?? '').trim().toLowerCase() === 'egypt';
}

function userMatchesAdminScope(scope: AdminScope, user: StoredUser): boolean {
  return scope === 'egypt' ? isEgyptRegion(user.region) : !isEgyptRegion(user.region);
}

function referralMatchesScope(scope: AdminScope, ref: {region?: string}): boolean {
  return scope === 'egypt' ? isEgyptRegion(ref.region) : !isEgyptRegion(ref.region);
}

function getScopedTradeMode(
  store: ReturnType<typeof loadStore>,
  scope: AdminScope,
): TradeOutcomeMode {
  return scope === 'egypt'
    ? (store.egyptDefaultTradeMode ?? 'AUTO')
    : store.defaultTradeMode;
}

function getScopedSupportConfig(
  store: ReturnType<typeof loadStore>,
  scope: AdminScope,
) {
  return scope === 'egypt'
    ? (store.egyptSupportConfig ?? DEFAULT_EGYPT_SUPPORT_CONFIG)
    : (store.supportConfig ?? DEFAULT_SUPPORT_CONFIG);
}

function getScopedTaskConfig(
  store: ReturnType<typeof loadStore>,
  scope: AdminScope,
) {
  return scope === 'egypt'
    ? (store.egyptTaskConfig ?? store.taskConfig)
    : store.taskConfig;
}

function resolveRequestedPortalScope(req: express.Request): AdminScope | null {
  const raw =
    req.query?.region ??
    req.headers['x-portal-region'] ??
    (req.body && typeof req.body === 'object' ? (req.body as {region?: unknown}).region : undefined);
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const norm = String(raw).trim().toLowerCase();
  if (norm === 'egypt' || norm === 'eg') return 'egypt';
  if (norm === 'usa' || norm === 'us' || norm === 'main') return 'main';
  return null;
}

function requireAdminScope(req: express.Request, res: express.Response): AdminScope | null {
  const token = extractBearer(req);
  const payload = token ? verifyAuthToken(token) : null;
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({error: 'Admin authentication required.'});
    return null;
  }
  return payload.scope === 'egypt' ? 'egypt' : 'main';
}

function findScopedUser(
  store: ReturnType<typeof loadStore>,
  scope: AdminScope,
  userId: string,
): StoredUser | null {
  const target = store.users.find((u) => u.id === userId);
  if (!target) return null;
  return userMatchesAdminScope(scope, target) ? target : null;
}

function requireAdmin(req: express.Request, res: express.Response): boolean {
  return requireAdminScope(req, res) !== null;
}

async function startServer() {
  loadStore();
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const proto = req.get('x-forwarded-proto');
    const isHttps = req.secure || proto === 'https';
    const host = req.get('host') ?? '';
    const isLocalHost =
      host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]');
    if (process.env.FORCE_HTTPS === 'true' && !isHttps && !isLocalHost && host) {
      res.redirect(301, `https://${host}${req.originalUrl}`);
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (isHttps) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader('Content-Security-Policy', 'upgrade-insecure-requests;');
    }
    next();
  });

  // Zero-dependency gzip compression for JSON/JS/CSS/HTML payloads (5x–10x faster on Hostinger)
  app.use((req, res, next) => {
    const accept = req.headers['accept-encoding'];
    if (typeof accept !== 'string' || !accept.includes('gzip') || req.method === 'HEAD') {
      next();
      return;
    }
    const origJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.headersSent) return origJson(body);
      const raw = JSON.stringify(body);
      if (raw.length < 1024) {
        return origJson(body);
      }
      const buf = Buffer.from(raw, 'utf8');
      zlib.gzip(buf, (err, compressed) => {
        if (err || res.headersSent) {
          if (!res.headersSent) origJson(body);
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        res.end(compressed);
      });
      return res;
    };
    next();
  });

  app.use(express.json({limit: '12mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, service: 'anchoragcoin'});
  });

  app.get('/api/config', (req, res) => {
    const store = loadStore();
    const scope = resolveRequestedPortalScope(req) ?? 'main';
    const isEgypt = scope === 'egypt';
    const portalCodeHash = isEgypt ? store.egyptPortalCodeHash : store.usaPortalCodeHash;
    res.json({
      region: isEgypt ? 'Egypt' : 'USA',
      features: {
        tasksEnabled: !isEgypt,
        ytSalaryEnabled: !isEgypt,
      },
      portalLockEnabled: Boolean(portalCodeHash),
      miningPlans: store.miningPlans.filter((p) => p.active),
      depositNetworks: store.depositNetworks.filter((n) => n.active),
      coinConfigs: store.coinConfigs.filter((c) => c.active),
      supportConfig: getScopedSupportConfig(store, scope),
      taskConfig: getScopedTaskConfig(store, scope),
    });
  });

  app.get('/api/portal/status', (req, res) => {
    const store = loadStore();
    const scope = resolveRequestedPortalScope(req) ?? 'main';
    const isEgypt = scope === 'egypt';
    const portalCodeHash = isEgypt ? store.egyptPortalCodeHash : store.usaPortalCodeHash;
    const lockEnabled = Boolean(portalCodeHash);
    let unlocked = !lockEnabled;
    if (lockEnabled) {
      const headerToken = String(req.headers['x-portal-token'] ?? '').trim();
      const payload = headerToken ? verifyAuthToken(headerToken) : null;
      if (payload && payload.role === 'portal' && (payload.scope ?? 'main') === scope) {
        unlocked = true;
      }
    }
    res.json({
      region: isEgypt ? 'Egypt' : 'USA',
      lockEnabled,
      unlocked,
    });
  });

  app.post('/api/portal/unlock', (req, res) => {
    const body = req.body as {region?: string; code?: string};
    const scope = resolveRequestedPortalScope(req) ?? 'main';
    const isEgypt = scope === 'egypt';
    const store = loadStore();
    const portalCodeHash = isEgypt ? store.egyptPortalCodeHash : store.usaPortalCodeHash;
    if (!portalCodeHash) {
      const token = signAuthToken(isEgypt ? 'portal_egypt' : 'portal_usa', 'portal', scope);
      res.json({unlocked: true, token, region: isEgypt ? 'Egypt' : 'USA'});
      return;
    }
    const candidate = String(body.code ?? '').trim();
    if (!candidate || !verifyPassword(candidate, portalCodeHash)) {
      res.status(401).json({
        error: `Invalid ${isEgypt ? 'Egypt' : 'USA'} security code / PIN.`,
      });
      return;
    }
    const token = signAuthToken(isEgypt ? 'portal_egypt' : 'portal_usa', 'portal', scope);
    res.json({unlocked: true, token, region: isEgypt ? 'Egypt' : 'USA'});
  });

  app.get('/api/ticker', async (_req, res) => {
    const data = await fetchLiveTickers();
    res.json(data);
  });

  // ---- USER AUTH (REFERRAL CODE REQUIRED FOR REGISTRATION, ZERO SIGNUP BONUS) ----
  app.post('/api/auth/register', (req, res) => {
    const body = req.body as {
      displayName?: string;
      email?: string;
      phone?: string;
      password?: string;
      referralCode?: string;
      region?: string;
    };

    const displayName = String(body.displayName ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const phone = String(body.phone ?? '').trim();
    const password = String(body.password ?? '');
    const referralInput = String(body.referralCode ?? '').trim().toUpperCase();
    const requestedRegion: 'USA' | 'Egypt' = isEgyptRegion(body.region) ? 'Egypt' : 'USA';

    if (displayName.length < 2) {
      res.status(400).json({error: 'Full name must be at least 2 characters.'});
      return;
    }
    if (!email || !email.includes('@') || !email.includes('.')) {
      res.status(400).json({error: 'Enter a valid email address.'});
      return;
    }
    if (phone.replace(/[^0-9+]/g, '').length < 7) {
      res.status(400).json({error: 'Enter a valid phone number (min 7 digits).'});
      return;
    }
    if (password.length < 6) {
      res.status(400).json({error: 'Password must be at least 6 characters.'});
      return;
    }
    if (!referralInput) {
      res.status(400).json({
        error: `A valid ${requestedRegion} referral code is required to register.`,
      });
      return;
    }

    const store = loadStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({error: 'An account with this email already exists.'});
      return;
    }

    const refRecord = store.referralCodes.find(
      (r) => r.code.toUpperCase() === referralInput && r.active && r.usedCount < r.maxUses,
    );
    const inviterUser = !refRecord
      ? store.users.find((u) => u.personalInviteCode.toUpperCase() === referralInput)
      : null;

    if (!refRecord && !inviterUser) {
      res.status(400).json({error: 'Invalid or expired referral code.'});
      return;
    }

    const codeRegion: 'USA' | 'Egypt' = refRecord
      ? isEgyptRegion(refRecord.region)
        ? 'Egypt'
        : 'USA'
      : isEgyptRegion(inviterUser!.region)
        ? 'Egypt'
        : 'USA';

    if (codeRegion !== requestedRegion) {
      res.status(400).json({
        error: `This referral code is not valid for the ${requestedRegion} portal.`,
      });
      return;
    }

    if (refRecord) {
      refRecord.usedCount += 1;
    }

    const newUser: StoredUser = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      uid: generateUid(),
      email,
      phone,
      displayName,
      passwordHash: hashPassword(password),
      level: 0,
      creditScore: 80,
      youtubeSalaryUsdt: 0,
      customPaidAmountUsdt: null,
      customPaidProfitPct: null,
      region: requestedRegion,
      language: 'English',
      personalInviteCode: generateInviteCode(),
      referralCodeUsed: refRecord ? refRecord.code : inviterUser!.personalInviteCode,
      tradeMode: 'AUTO',
      kycStatus: 'NOT_SUBMITTED',
      kyc: null,
      balances: createEmptyBalances(),
      taskState: createEmptyTaskState(),
      orders: [],
      subscriptions: [],
      transactions: [],
      tickets: [],
      withdrawalAddresses: [],
      notifications: [
        {
          id: `ntf_${Date.now()}`,
          title: requestedRegion === 'Egypt' ? 'Welcome to AnchoragCoin Egypt' : 'Welcome to AnchoragCoin',
          message: 'Complete KYC verification in Account Info to unlock multi-network withdrawals.',
          read: false,
          createdAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };

    store.users.unshift(newUser);
    saveStore(store);

    const token = signAuthToken(newUser.id, 'user');
    res.status(201).json({token, user: sanitizeUser(newUser)});
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as {email?: string; password?: string; region?: string};
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const requestedScope = resolveRequestedPortalScope(req);

    if (!email || !password) {
      res.status(400).json({error: 'Email and password are required.'});
      return;
    }

    const store = loadStore();
    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({error: 'Invalid email or password.'});
      return;
    }

    if (requestedScope && !userMatchesAdminScope(requestedScope, user)) {
      const userPortalLabel = isEgyptRegion(user.region) ? 'Egypt' : 'USA';
      res.status(403).json({
        error: `This account is registered for the ${userPortalLabel} portal. Please use your ${userPortalLabel} link to sign in.`,
      });
      return;
    }

    if (syncUserDailyTaskDate(user)) {
      saveStore(store);
    }

    const token = signAuthToken(user.id, 'user');
    res.json({token, user: sanitizeUser(user)});
  });

  app.get('/api/auth/me', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const requestedScope = resolveRequestedPortalScope(req);
    if (requestedScope && !userMatchesAdminScope(requestedScope, user)) {
      res.status(401).json({error: 'Session does not match this regional portal.'});
      return;
    }
    if (syncUserDailyTaskDate(user)) {
      const store = loadStore();
      saveStore(store);
    }
    res.json({user: sanitizeUser(user)});
  });

  // ---- ACCOUNT SETTINGS & PROFILE ----
  app.patch('/api/account/preferences', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    if (!isEgyptRegion(target.region)) {
      target.region = 'USA';
    }
    target.language = 'English';
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.post('/api/account/password', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const body = req.body as {currentPassword?: string; newPassword?: string};
    const currentPassword = String(body.currentPassword ?? '');
    const newPassword = String(body.newPassword ?? '');

    if (!verifyPassword(currentPassword, user.passwordHash)) {
      res.status(400).json({error: 'Current password is incorrect.'});
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({error: 'New password must be at least 6 characters.'});
      return;
    }
    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    target.passwordHash = hashPassword(newPassword);
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.post('/api/account/addresses', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const body = req.body as {network?: string; label?: string; address?: string};
    const network = String(body.network ?? 'TRC20').trim().toUpperCase();
    const label = String(body.label ?? 'Primary Wallet').trim().slice(0, 40) || 'Primary Wallet';
    const address = String(body.address ?? '').trim();
    if (address.length < 10) {
      res.status(400).json({error: 'Enter a valid wallet address (min 10 characters).'});
      return;
    }
    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    target.withdrawalAddresses.unshift({
      id: `addr_${Date.now()}`,
      network,
      label,
      address,
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.status(201).json({user: sanitizeUser(target)});
  });

  app.delete('/api/account/addresses/:id', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    target.withdrawalAddresses = target.withdrawalAddresses.filter((a) => a.id !== req.params.id);
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.post('/api/account/notifications/read', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    target.notifications = target.notifications.map((n) => ({...n, read: true}));
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  // ---- KYC SUBMISSION (WITH FRONT, BACK, AND SELFIE DOCUMENT PHOTOS) ----
  app.post('/api/kyc/submit', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const body = req.body as {
      fullName?: string;
      country?: string;
      documentType?: string;
      documentNumber?: string;
      frontImage?: string;
      backImage?: string;
      selfieImage?: string;
    };

    const fullName = String(body.fullName ?? '').trim();
    const country = String(body.country ?? '').trim();
    const docType = String(body.documentType ?? '').trim();
    const documentNumber = String(body.documentNumber ?? '').trim();
    const frontImage = String(body.frontImage ?? '').trim();
    const backImage = String(body.backImage ?? '').trim();
    const selfieImage = String(body.selfieImage ?? '').trim();

    if (fullName.length < 3) {
      res.status(400).json({error: 'Enter your full legal name.'});
      return;
    }
    if (country.length < 2) {
      res.status(400).json({error: 'Enter your country of residence.'});
      return;
    }
    if (docType !== 'National ID' && docType !== 'Passport' && docType !== 'Driver License') {
      res.status(400).json({error: 'Select a valid document type.'});
      return;
    }
    if (documentNumber.length < 5) {
      res.status(400).json({error: 'Enter a valid document number (min 5 characters).'});
      return;
    }
    if (!isValidReceiptImageDataUrl(frontImage)) {
      res.status(400).json({error: 'Upload a valid Front document photo (PNG, JPG, WEBP, GIF).'});
      return;
    }
    if (!isValidReceiptImageDataUrl(backImage)) {
      res.status(400).json({error: 'Upload a valid Back document photo (PNG, JPG, WEBP, GIF).'});
      return;
    }
    if (!isValidReceiptImageDataUrl(selfieImage)) {
      res.status(400).json({error: 'Upload a valid Selfie holding your document (PNG, JPG, WEBP, GIF).'});
      return;
    }

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }

    const kycRecord: KycRecord = {
      fullName,
      country,
      documentType: docType,
      documentNumber,
      frontImage,
      backImage,
      selfieImage,
      submittedAt: new Date().toISOString(),
    };

    target.kycStatus = 'PENDING';
    target.kyc = kycRecord;
    saveStore(store);

    res.json({user: sanitizeUser(target)});
  });

  // ---- WALLET OPERATIONS (ADMIN-APPROVED DEPOSITS & WITHDRAWALS + KYC GATE) ----
  app.post('/api/wallet/deposit', async (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const body = req.body as {
      asset?: string;
      network?: string;
      amountUsdt?: number;
      amount?: number;
      receiptImage?: string;
      receiptName?: string;
      reference?: string;
    };
    const asset = String(body.asset ?? 'USDT').trim().toUpperCase();
    const network = String(body.network ?? 'TRC20').trim();
    const rawAmount = Number(body.amount ?? body.amountUsdt);
    const receiptImage = String(body.receiptImage ?? '').trim();
    const cleanName = String(body.receiptName ?? '')
      .replace(/[\r\n\t<>]/g, '')
      .trim()
      .slice(0, 60);
    const reference = cleanName
      ? `Screenshot: ${cleanName}`
      : String(body.reference ?? '').trim() || 'Payment Screenshot';

    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 10_000_000) {
      res.status(400).json({error: 'Enter a valid deposit amount greater than 0.'});
      return;
    }
    if (!isValidReceiptImageDataUrl(receiptImage)) {
      res.status(400).json({
        error: 'Please upload a valid deposit payment screenshot (PNG, JPG, WEBP, or GIF).',
      });
      return;
    }

    const priceUsd = await getAssetPriceUsd(asset);
    const usdEquivalent = Number((rawAmount * priceUsd).toFixed(2));
    const precision = asset === 'USDT' ? 2 : 6;
    const assetAmount = Number(rawAmount.toFixed(precision));

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    // Deposits enter PENDING status and are credited only after Admin approval
    target.transactions.unshift({
      id: `tx_${Date.now()}`,
      type: 'DEPOSIT',
      asset,
      network,
      amountUsdt: usdEquivalent,
      assetAmount,
      feeUsdt: 0,
      reference,
      receiptImage,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.post('/api/wallet/withdraw', async (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    if (user.kycStatus !== 'APPROVED') {
      res.status(403).json({
        error: 'KYC verification is required before withdrawing funds.',
      });
      return;
    }

    const body = req.body as {
      asset?: string;
      network?: string;
      amountUsdt?: number;
      amount?: number;
      feeUsdt?: number;
      address?: string;
      fromSpotUsdt?: number;
      fromSalaryUsdt?: number;
    };

    const asset = String(body.asset ?? 'USDT').trim().toUpperCase();
    const network = String(body.network ?? 'TRC20').trim();
    const rawAmount = Number(body.amount ?? body.amountUsdt);
    const fee = Math.max(0, Number(body.feeUsdt) || (asset === 'USDT' ? 1 : 0));
    const address = String(body.address ?? '').trim() || 'Via Customer Support';
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      res.status(400).json({error: 'Enter a valid withdrawal amount.'});
      return;
    }
    if (asset === 'USDT' && rawAmount < 20) {
      res.status(400).json({error: 'Minimum USDT withdrawal is 20.00 USDT.'});
      return;
    }

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    const spotAvail = target.balances[asset] ?? 0;

    if (asset === 'USDT' && rawAmount <= fee) {
      res.status(400).json({error: 'Withdrawal amount must exceed network fee.'});
      return;
    }

    let fromSpotUsdt: number | undefined;
    let fromSalaryUsdt: number | undefined;

    if (asset === 'USDT') {
      const isEgyptUser = isEgyptRegion(target.region);
      const salaryAvail = isEgyptUser
        ? 0
        : Number(Math.max(0, target.youtubeSalaryUsdt ?? 0).toFixed(2));
      const hasExplicitSplit =
        !isEgyptUser &&
        typeof body.fromSpotUsdt === 'number' &&
        typeof body.fromSalaryUsdt === 'number';
      if (hasExplicitSplit) {
        const reqSpot = Number(Math.max(0, body.fromSpotUsdt!).toFixed(2));
        const reqSalary = Number(Math.max(0, body.fromSalaryUsdt!).toFixed(2));
        if (reqSalary > salaryAvail + 0.001) {
          res.status(400).json({error: 'Requested YouTube Task Salary exceeds your YT Salary balance.'});
          return;
        }
        if (reqSpot > spotAvail + 0.001) {
          res.status(400).json({error: 'Requested Spot withdrawal amount exceeds your Spot balance.'});
          return;
        }
        if (Math.abs(reqSpot + reqSalary - rawAmount) > 0.02) {
          res.status(400).json({error: 'Total withdrawal amount must equal YT Salary + Withdrawal Amount.'});
          return;
        }
        fromSpotUsdt = reqSpot;
        fromSalaryUsdt = reqSalary;
      } else {
        const split = calculateCombinedWithdrawalSplit({
          amount: rawAmount,
          spotUsdt: spotAvail,
          youtubeSalaryUsdt: salaryAvail,
        });
        if (!split.valid) {
          res.status(400).json({error: split.error ?? 'Insufficient USDT balance.'});
          return;
        }
        fromSpotUsdt = split.fromSpotUsdt;
        fromSalaryUsdt = isEgyptUser ? 0 : split.fromSalaryUsdt;
      }
      target.balances.USDT = Number(Math.max(0, spotAvail - fromSpotUsdt).toFixed(2));
      if (!isEgyptUser) {
        target.youtubeSalaryUsdt = Number(Math.max(0, salaryAvail - fromSalaryUsdt).toFixed(2));
      }
    } else {
      if (rawAmount > spotAvail) {
        res.status(400).json({error: `Insufficient ${asset} balance.`});
        return;
      }
      target.balances[asset] = Number(Math.max(0, spotAvail - rawAmount).toFixed(6));
    }

    const priceUsd = await getAssetPriceUsd(asset);
    const usdEquivalent = Number((rawAmount * priceUsd).toFixed(2));
    const precision = asset === 'USDT' ? 2 : 6;

    // Reserve balance on submit and queue for Admin approval (refunded if Admin rejects)
    target.transactions.unshift({
      id: `tx_${Date.now()}`,
      type: 'WITHDRAW',
      asset,
      network,
      amountUsdt: usdEquivalent,
      assetAmount: Number(rawAmount.toFixed(precision)),
      feeUsdt: fee,
      ...(fromSpotUsdt !== undefined ? {fromSpotUsdt, fromSalaryUsdt} : {}),
      reference:
        fromSalaryUsdt && fromSalaryUsdt > 0
          ? `${address} (Incl. $${fromSalaryUsdt.toFixed(2)} YT Salary)`
          : address,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.post('/api/wallet/convert', async (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const body = req.body as {fromAsset?: string; toAsset?: string; fromAmount?: number};
    const fromAsset = String(body.fromAsset ?? 'USDT').trim().toUpperCase();
    const toAsset = String(body.toAsset ?? 'BTC').trim().toUpperCase();
    const fromAmount = Number(body.fromAmount);

    if (fromAsset === toAsset) {
      res.status(400).json({error: 'Select two different assets to convert.'});
      return;
    }
    if (!Number.isFinite(fromAmount) || fromAmount <= 0) {
      res.status(400).json({error: 'Enter a valid amount to convert.'});
      return;
    }

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    const avail = target.balances[fromAsset] ?? 0;
    if (fromAmount > avail) {
      res.status(400).json({error: `Insufficient ${fromAsset} balance.`});
      return;
    }

    const fromPrice = await getAssetPriceUsd(fromAsset);
    const toPrice = await getAssetPriceUsd(toAsset);
    const usdValue = Number((fromAmount * fromPrice).toFixed(2));
    if (usdValue < 1) {
      res.status(400).json({error: 'Minimum conversion value is $1.00 USD.'});
      return;
    }

    const toPrec = toAsset === 'USDT' ? 2 : 6;
    const fromPrec = fromAsset === 'USDT' ? 2 : 6;
    const received = Number((usdValue / toPrice).toFixed(toPrec));

    target.balances[fromAsset] = Number(Math.max(0, avail - fromAmount).toFixed(fromPrec));
    target.balances[toAsset] = Number(((target.balances[toAsset] ?? 0) + received).toFixed(toPrec));
    target.transactions.unshift({
      id: `tx_${Date.now()}`,
      type: 'CONVERT',
      asset: `${fromAsset}->${toAsset}`,
      network: 'SPOT_SWAP',
      amountUsdt: usdValue,
      assetAmount: received,
      feeUsdt: 0,
      reference: `${fromAmount} ${fromAsset} -> ${received} ${toAsset}`,
      status: 'COMPLETED',
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  // ---- SPOT & TIMED WIN/LOSS ORDERS ----
  app.post('/api/orders', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const body = req.body as {
      symbol?: string;
      base?: string;
      side?: 'BUY' | 'SELL';
      price?: number;
      quantity?: number;
      durationLabel?: string;
    };

    const symbol = String(body.symbol ?? '').trim().toUpperCase();
    const base = String(body.base ?? '').trim().toUpperCase();
    const side = body.side;
    const price = Number(body.price);
    const quantity = Number(body.quantity);
    const durationLabel = String(body.durationLabel ?? '1 min · 30%');
    const profitPct = extractProfitPctFromDuration(durationLabel);

    if ((side !== 'BUY' && side !== 'SELL') || !symbol || !base) {
      res.status(400).json({error: 'Invalid order specification.'});
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
      res.status(400).json({error: 'Enter valid price and quantity.'});
      return;
    }

    const totalUsdt = Number((price * quantity).toFixed(2));
    if (totalUsdt < 5) {
      res.status(400).json({error: 'Minimum order value is 5.00 USDT.'});
      return;
    }

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;

    if (side === 'BUY') {
      if (totalUsdt > (target.balances.USDT ?? 0)) {
        res.status(400).json({error: 'Insufficient USDT balance.'});
        return;
      }
      target.balances.USDT = Number(((target.balances.USDT ?? 0) - totalUsdt).toFixed(2));
    } else {
      const baseAvail = target.balances[base] ?? 0;
      if (quantity > baseAvail) {
        res.status(400).json({error: `Insufficient ${base} balance.`});
        return;
      }
      target.balances[base] = Number((baseAvail - quantity).toFixed(6));
    }

    target.orders.unshift({
      id: `ord_${Date.now()}`,
      symbol,
      base,
      side,
      price,
      quantity,
      totalUsdt,
      profitPct,
      durationLabel,
      status: 'OPEN',
      outcome: 'PENDING',
      pnlUsdt: 0,
      payoutUsdt: 0,
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.status(201).json({user: sanitizeUser(target)});
  });

  app.post('/api/orders/:orderId/fill', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    const order = target.orders.find((o) => o.id === req.params.orderId && o.status === 'OPEN');
    if (!order) {
      res.status(404).json({error: 'Open order not found.'});
      return;
    }

    const userScope: AdminScope = isEgyptRegion(target.region) ? 'egypt' : 'main';
    const outcome = resolveTradeOutcome(target.tradeMode, getScopedTradeMode(store, userScope));
    const settlement = settleOrderOutcome({
      totalUsdt: order.totalUsdt,
      profitPct: order.profitPct,
      outcome,
    });

    if (settlement.payoutUsdt > 0) {
      target.balances.USDT = Number(((target.balances.USDT ?? 0) + settlement.payoutUsdt).toFixed(2));
    }
    order.status = 'FILLED';
    order.outcome = outcome;
    order.payoutUsdt = settlement.payoutUsdt;
    order.pnlUsdt = settlement.pnlUsdt;
    order.settledAt = new Date().toISOString();

    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.post('/api/orders/:orderId/cancel', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    const order = target.orders.find((o) => o.id === req.params.orderId && o.status === 'OPEN');
    if (!order) {
      res.status(404).json({error: 'Open order not found.'});
      return;
    }

    if (order.side === 'BUY') {
      target.balances.USDT = Number(((target.balances.USDT ?? 0) + order.totalUsdt).toFixed(2));
    } else {
      target.balances[order.base] = Number(
        ((target.balances[order.base] ?? 0) + order.quantity).toFixed(6),
      );
    }
    order.status = 'CANCELLED';
    order.outcome = 'CANCELLED';
    order.settledAt = new Date().toISOString();
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  // ---- MINING SUBSCRIPTIONS ----
  app.post('/api/subscriptions', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const store = loadStore();
    const body = req.body as {planId?: string; amountUsdt?: number};
    const plan = store.miningPlans.find((p) => p.id === String(body.planId ?? '') && p.active);
    const amount = Number(body.amountUsdt);

    if (!plan) {
      res.status(400).json({error: 'Mining plan not found or inactive.'});
      return;
    }
    if (!Number.isFinite(amount) || amount < plan.minUsdt) {
      res.status(400).json({error: `Minimum allocation is $${plan.minUsdt} USDT.`});
      return;
    }

    const target = store.users.find((u) => u.id === user.id)!;
    if (amount > (target.balances.USDT ?? 0)) {
      res.status(400).json({error: 'Insufficient USDT balance.'});
      return;
    }

    const dailyProfit = Number(((amount * plan.dailyRatePct) / 100).toFixed(2));
    const projectedTotal = Number((amount + dailyProfit * plan.durationDays).toFixed(2));

    target.balances.USDT = Number(((target.balances.USDT ?? 0) - amount).toFixed(2));
    target.subscriptions.unshift({
      id: `sub_${Date.now()}`,
      planId: plan.id,
      title: plan.title,
      category: plan.category,
      principalUsdt: amount,
      dailyRatePct: plan.dailyRatePct,
      durationDays: plan.durationDays,
      hashrateLabel: plan.hashrateLabel,
      projectedTotalUsdt: projectedTotal,
      status: 'ACTIVE',
      startedAt: new Date().toISOString(),
    });
    saveStore(store);
    res.status(201).json({user: sanitizeUser(target)});
  });

  // ---- SUPPORT TICKETS ----
  app.post('/api/tickets', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const body = req.body as {subject?: string; message?: string};
    const subject = String(body.subject ?? '').trim();
    const message = String(body.message ?? '').trim();
    if (subject.length < 3 || message.length < 6) {
      res.status(400).json({error: 'Enter a subject and message.'});
      return;
    }

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    target.tickets.unshift({
      id: `tkt_${Date.now()}`,
      subject,
      message,
      createdAt: new Date().toISOString(),
      status: 'RECEIVED',
    });
    saveStore(store);
    res.status(201).json({user: sanitizeUser(target)});
  });

  // ---- DAILY 25-TASK SYSTEM (3 WEBSITE REVIEWS + 4TH PAID DEPOSIT TASK) ----
  app.post('/api/tasks/review', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    syncUserDailyTaskDate(target);

    const userScope: AdminScope = isEgyptRegion(target.region) ? 'egypt' : 'main';
    if (userScope === 'egypt') {
      res.status(403).json({error: 'Tasks are not available on the Egypt portal.'});
      return;
    }
    const activeTaskConfig = getScopedTaskConfig(store, userScope);

    if (target.taskState.completedCount >= activeTaskConfig.dailyTaskLimit) {
      res.status(400).json({
        error: `Daily limit of ${activeTaskConfig.dailyTaskLimit} tasks already completed today.`,
      });
      return;
    }

    const nextTaskNum = target.taskState.completedCount + 1;
    if (target.taskState.pendingPaidTask?.status === 'PENDING') {
      res.status(400).json({
        error: 'Your paid deposit task is awaiting Admin approval before continuing.',
      });
      return;
    }
    if (isPaidTaskNumber(nextTaskNum)) {
      res.status(400).json({
        error: `Task #${nextTaskNum} is a Paid Deposit Task. Please submit deposit proof to continue.`,
      });
      return;
    }

    const body = req.body as {siteId?: string; rating?: number; comment?: string};
    const rating = Math.round(Number(body.rating) || 0);
    const comment = String(body.comment ?? '').trim();

    if (rating < 1 || rating > 5) {
      res.status(400).json({error: 'Select a rating between 1 and 5 stars.'});
      return;
    }
    if (comment.length < 4) {
      res.status(400).json({error: 'Write a short website review comment (min 4 characters).'});
      return;
    }

    const activeSites = activeTaskConfig.reviewSites.filter((s) => s.active);
    const site =
      activeSites.find((s) => s.id === body.siteId) ??
      activeSites[(nextTaskNum - 1) % Math.max(1, activeSites.length)] ??
      DEFAULT_TASK_CONFIG.reviewSites[0];

    const rule = resolveUserTaskRule({
      config: activeTaskConfig,
      level: target.level,
      customPaidAmountUsdt: target.customPaidAmountUsdt,
      customPaidProfitPct: target.customPaidProfitPct,
    });

    target.balances.USDT = Number(
      ((target.balances.USDT ?? 0) + rule.reviewRewardUsdt).toFixed(2),
    );
    target.taskState.completedCount = nextTaskNum;
    target.taskState.history.unshift({
      id: `tsk_${Date.now()}`,
      taskNumber: nextTaskNum,
      type: 'WEBSITE_REVIEW',
      title: site.name,
      rating,
      comment: comment.slice(0, 240),
      rewardUsdt: rule.reviewRewardUsdt,
      status: 'COMPLETED',
      createdAt: new Date().toISOString(),
    });
    if (target.taskState.history.length > 100) {
      target.taskState.history = target.taskState.history.slice(0, 100);
    }

    saveStore(store);
    res.status(201).json({user: sanitizeUser(target), creditedUsdt: rule.reviewRewardUsdt});
  });

  app.post('/api/tasks/paid', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;

    const store = loadStore();
    const target = store.users.find((u) => u.id === user.id)!;
    syncUserDailyTaskDate(target);

    const userScope: AdminScope = isEgyptRegion(target.region) ? 'egypt' : 'main';
    if (userScope === 'egypt') {
      res.status(403).json({error: 'Tasks are not available on the Egypt portal.'});
      return;
    }
    const activeTaskConfig = getScopedTaskConfig(store, userScope);

    if (target.taskState.completedCount >= activeTaskConfig.dailyTaskLimit) {
      res.status(400).json({
        error: `Daily limit of ${activeTaskConfig.dailyTaskLimit} tasks already completed today.`,
      });
      return;
    }

    const nextTaskNum = target.taskState.completedCount + 1;
    if (!isPaidTaskNumber(nextTaskNum)) {
      res.status(400).json({
        error: `Task #${nextTaskNum} is a Website Review task, not a Paid Deposit task.`,
      });
      return;
    }
    if (target.taskState.pendingPaidTask?.status === 'PENDING') {
      res.status(400).json({error: 'Paid task deposit is already awaiting Admin approval.'});
      return;
    }

    const body = req.body as {
      network?: string;
      receiptImage?: string;
      receiptName?: string;
    };
    const network = String(body.network ?? 'TRC20').trim().toUpperCase();
    const receiptImage = String(body.receiptImage ?? '').trim();
    const receiptName = String(body.receiptName ?? 'paid-task-proof.jpg')
      .replace(/[\r\n\t<>]/g, '')
      .trim()
      .slice(0, 60);

    if (!isValidReceiptImageDataUrl(receiptImage)) {
      res.status(400).json({
        error: 'Upload a valid deposit payment screenshot (PNG, JPG, WEBP, GIF).',
      });
      return;
    }

    const rule = resolveUserTaskRule({
      config: activeTaskConfig,
      level: target.level,
      customPaidAmountUsdt: target.customPaidAmountUsdt,
      customPaidProfitPct: target.customPaidProfitPct,
    });
    const payout = calculatePaidTaskPayout(rule.paidDepositUsdt, rule.profitPct);

    target.taskState.pendingPaidTask = {
      id: `ptsk_${Date.now()}`,
      taskNumber: nextTaskNum,
      network,
      depositUsdt: payout.principalUsdt,
      profitPct: rule.profitPct,
      expectedProfitUsdt: payout.profitUsdt,
      totalReturnUsdt: payout.totalReturnUsdt,
      receiptImage,
      receiptName: receiptName || 'paid-task-proof.jpg',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    saveStore(store);
    res.status(201).json({user: sanitizeUser(target)});
  });

  // ---- ADMIN PANEL AUTH & FULL MANAGEMENT CRUD ----
  app.get('/api/admin/status', (req, res) => {
    const panel = normalizeAdminPanel(req.query.panel);
    const envPass =
      panel === 'egypt'
        ? process.env.EGYPT_ADMIN_PASSWORD?.trim()
        : process.env.ADMIN_PASSWORD?.trim();
    const store = loadStore();
    const storedHash =
      panel === 'egypt' ? store.egyptAdminPasswordHash : store.adminPasswordHash;
    const pinHash =
      panel === 'egypt' ? store.egyptAdminPinHash : store.adminPinHash;
    res.json({
      panel,
      envConfigured: Boolean(envPass),
      needsSetup: !envPass && !storedHash,
      pinEnabled: Boolean(pinHash),
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const body = req.body as {password?: string; pin?: string; panel?: string};
    const panel = normalizeAdminPanel(body.panel ?? req.query.panel);
    const envPass =
      panel === 'egypt'
        ? process.env.EGYPT_ADMIN_PASSWORD?.trim()
        : process.env.ADMIN_PASSWORD?.trim();
    const store = loadStore();
    const storedHash =
      panel === 'egypt' ? store.egyptAdminPasswordHash : store.adminPasswordHash;
    if (envPass || storedHash) {
      res.status(409).json({
        error:
          panel === 'egypt'
            ? 'Egypt admin password is already configured.'
            : 'Admin password is already configured.',
      });
      return;
    }

    const password = String(body.password ?? '');
    if (password.length < 6) {
      res.status(400).json({error: 'Admin password must be at least 6 characters.'});
      return;
    }

    const rawPin = String(body.pin ?? '').trim();
    if (rawPin) {
      const pinCheck = validateAdminPin(rawPin);
      if (!pinCheck.valid) {
        res.status(400).json({error: pinCheck.error ?? 'Invalid security PIN.'});
        return;
      }
    }

    if (panel === 'egypt') {
      store.egyptAdminPasswordHash = hashPassword(password);
      store.egyptAdminPinHash = rawPin ? hashPassword(rawPin) : null;
    } else {
      store.adminPasswordHash = hashPassword(password);
      store.adminPinHash = rawPin ? hashPassword(rawPin) : null;
    }
    saveStore(store);
    const token = signAuthToken(panel === 'egypt' ? 'admin_egypt' : 'admin_root', 'admin', panel);
    res.status(201).json({token, panel, pinEnabled: Boolean(rawPin)});
  });

  app.post('/api/admin/login', (req, res) => {
    const body = req.body as {password?: string; pin?: string; panel?: string};
    const panel = normalizeAdminPanel(body.panel ?? req.query.panel);
    const password = String(body.password ?? '');
    const pin = String(body.pin ?? '').trim();
    const envPass =
      panel === 'egypt'
        ? process.env.EGYPT_ADMIN_PASSWORD?.trim()
        : process.env.ADMIN_PASSWORD?.trim();
    const store = loadStore();
    const storedHash =
      panel === 'egypt' ? store.egyptAdminPasswordHash : store.adminPasswordHash;
    const pinHash =
      panel === 'egypt' ? store.egyptAdminPinHash : store.adminPinHash;

    let valid = false;
    if (envPass) {
      valid = verifyConstantTimeSecret(password, envPass);
    } else if (storedHash) {
      valid = verifyPassword(password, storedHash);
    } else {
      res.status(400).json({
        error: panel === 'egypt' ? 'Egypt admin setup required first.' : 'Admin setup required first.',
      });
      return;
    }

    if (!valid) {
      res.status(401).json({error: 'Invalid admin password.'});
      return;
    }

    if (pinHash && (!pin || !verifyPassword(pin, pinHash))) {
      res.status(401).json({error: 'Invalid security PIN.'});
      return;
    }

    const token = signAuthToken(panel === 'egypt' ? 'admin_egypt' : 'admin_root', 'admin', panel);
    res.json({token, panel});
  });

  app.patch('/api/admin/security', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {
      adminPin?: string | null;
      portalCode?: string | null;
    };
    const store = loadStore();
    const isEgypt = scope === 'egypt';

    if (body.adminPin !== undefined) {
      const rawPin = body.adminPin === null ? '' : String(body.adminPin).trim();
      if (!rawPin) {
        if (isEgypt) store.egyptAdminPinHash = null;
        else store.adminPinHash = null;
      } else {
        const check = validateAdminPin(rawPin);
        if (!check.valid) {
          res.status(400).json({error: check.error ?? 'Invalid security PIN.'});
          return;
        }
        const hashed = hashPassword(rawPin);
        if (isEgypt) store.egyptAdminPinHash = hashed;
        else store.adminPinHash = hashed;
      }
    }

    if (body.portalCode !== undefined) {
      const rawCode = body.portalCode === null ? '' : String(body.portalCode).trim();
      if (!rawCode) {
        if (isEgypt) store.egyptPortalCodeHash = null;
        else store.usaPortalCodeHash = null;
      } else {
        const check = validatePortalAccessCode(rawCode);
        if (!check.valid) {
          res.status(400).json({error: check.error ?? 'Invalid portal access code.'});
          return;
        }
        const hashed = hashPassword(rawCode);
        if (isEgypt) store.egyptPortalCodeHash = hashed;
        else store.usaPortalCodeHash = hashed;
      }
    }

    saveStore(store);
    res.json({
      security: {
        pinEnabled: Boolean(isEgypt ? store.egyptAdminPinHash : store.adminPinHash),
        portalLockEnabled: Boolean(isEgypt ? store.egyptPortalCodeHash : store.usaPortalCodeHash),
      },
    });
  });

  app.get('/api/admin/overview', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const isEgypt = scope === 'egypt';
    const store = loadStore();
    let dirty = false;
    const scopedUsers = store.users.filter((u) => userMatchesAdminScope(scope, u));
    for (const u of scopedUsers) {
      if (syncUserDailyTaskDate(u)) dirty = true;
    }
    if (dirty) saveStore(store);

    const users = scopedUsers.map(sanitizeUserLight);
    const pendingKycCount = users.filter((u) => u.kycStatus === 'PENDING').length;
    const pendingTransfersCount = users.reduce(
      (sum, u) =>
        sum +
        u.transactions.filter(
          (t) => (t.type === 'DEPOSIT' || t.type === 'WITHDRAW') && t.status === 'PENDING',
        ).length,
      0,
    );
    const pendingPaidTasksCount = isEgypt
      ? 0
      : users.filter((u) => u.taskState?.pendingPaidTask?.status === 'PENDING').length;
    const openOrdersCount = users.reduce(
      (sum, u) => sum + u.orders.filter((o) => o.status === 'OPEN').length,
      0,
    );
    const totalUsdt = Number(
      users
        .reduce(
          (sum, u) => sum + (u.balances.USDT ?? 0) + (isEgypt ? 0 : (u.youtubeSalaryUsdt ?? 0)),
          0,
        )
        .toFixed(2),
    );
    const scopedReferrals = store.referralCodes.filter((r) => referralMatchesScope(scope, r));
    const activeReferrals = scopedReferrals.filter((r) => r.active).length;

    res.json({
      stats: {
        totalUsers: users.length,
        pendingKycCount,
        pendingTransfersCount,
        pendingPaidTasksCount,
        openOrdersCount,
        activeReferrals,
        totalUsdt,
      },
      defaultTradeMode: getScopedTradeMode(store, scope),
      security: {
        pinEnabled: Boolean(isEgypt ? store.egyptAdminPinHash : store.adminPinHash),
        portalLockEnabled: Boolean(isEgypt ? store.egyptPortalCodeHash : store.usaPortalCodeHash),
      },
      features: {
        tasksEnabled: !isEgypt,
        ytSalaryEnabled: !isEgypt,
      },
      supportConfig: getScopedSupportConfig(store, scope),
      taskConfig: getScopedTaskConfig(store, scope),
      referralCodes: scopedReferrals,
      miningPlans: store.miningPlans,
      depositNetworks: store.depositNetworks,
      coinConfigs: store.coinConfigs,
      users,
    });
  });

  // On-demand media endpoints so Admin overview never transfers multi-MB base64 blobs
  app.get('/api/admin/users/:userId/kyc-images', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const user = findScopedUser(store, scope, req.params.userId);
    if (!user || !user.kyc) {
      res.status(404).json({error: 'KYC record not found.'});
      return;
    }
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.json({
      frontImage: user.kyc.frontImage ?? '',
      backImage: user.kyc.backImage ?? '',
      selfieImage: user.kyc.selfieImage ?? '',
    });
  });

  app.get('/api/admin/users/:userId/transactions/:txId/receipt', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const user = findScopedUser(store, scope, req.params.userId);
    const tx = user?.transactions.find((t) => t.id === req.params.txId);
    if (!tx || !tx.receiptImage) {
      res.status(404).json({error: 'Receipt image not found.'});
      return;
    }
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.json({receiptImage: tx.receiptImage});
  });

  app.get('/api/admin/tasks/:userId/receipt', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    if (scope === 'egypt') {
      res.status(403).json({error: 'Tasks are disabled for the Egypt panel.'});
      return;
    }
    const store = loadStore();
    const user = findScopedUser(store, scope, req.params.userId);
    const pt = user?.taskState?.pendingPaidTask;
    if (!pt || !pt.receiptImage) {
      res.status(404).json({error: 'Task receipt not found.'});
      return;
    }
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.json({receiptImage: pt.receiptImage});
  });

  app.patch('/api/admin/settings', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {defaultTradeMode?: TradeOutcomeMode};
    if (
      body.defaultTradeMode !== 'AUTO' &&
      body.defaultTradeMode !== 'FORCE_WIN' &&
      body.defaultTradeMode !== 'FORCE_LOSS'
    ) {
      res.status(400).json({error: 'Invalid trade outcome mode.'});
      return;
    }
    const store = loadStore();
    if (scope === 'egypt') {
      store.egyptDefaultTradeMode = body.defaultTradeMode;
    } else {
      store.defaultTradeMode = body.defaultTradeMode;
    }
    saveStore(store);
    res.json({defaultTradeMode: getScopedTradeMode(store, scope)});
  });

  app.patch('/api/admin/support', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {
      telegramHandle?: string;
      telegramUrl?: string;
      supportEmail?: string;
      supportNote?: string;
    };
    const store = loadStore();
    const currentSupport = getScopedSupportConfig(store, scope);
    const updatedSupport = normalizeTelegramConfig({
      telegramHandle: body.telegramHandle ?? currentSupport.telegramHandle,
      telegramUrl: body.telegramUrl ?? '',
      supportEmail: body.supportEmail ?? currentSupport.supportEmail,
      supportNote: body.supportNote ?? currentSupport.supportNote,
    });
    if (scope === 'egypt') {
      store.egyptSupportConfig = updatedSupport;
    } else {
      store.supportConfig = updatedSupport;
    }
    saveStore(store);
    res.json({supportConfig: updatedSupport});
  });

  // ---- ADMIN USERS CRUD ----
  app.post('/api/admin/users', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {
      displayName?: string;
      email?: string;
      phone?: string;
      password?: string;
      level?: number;
      creditScore?: number;
      youtubeSalaryUsdt?: number;
      kycStatus?: KycStatus;
      tradeMode?: TradeOutcomeMode;
      usdtBalance?: number;
    };
    const displayName = String(body.displayName ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const phone = String(body.phone ?? '').trim();
    const password = String(body.password ?? '');
    if (displayName.length < 2 || !email.includes('@') || password.length < 6) {
      res.status(400).json({error: 'Valid name, email, and min 6-char password required.'});
      return;
    }

    const store = loadStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({error: 'User email already exists.'});
      return;
    }

    const balances = createEmptyBalances();
    balances.USDT = Number(Math.max(0, Number(body.usdtBalance) || 0).toFixed(2));

    const user: StoredUser = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      uid: generateUid(),
      email,
      phone,
      displayName,
      passwordHash: hashPassword(password),
      level: Math.max(0, Number(body.level) || 0),
      creditScore: Math.max(0, Math.min(100, Number(body.creditScore) || 80)),
      youtubeSalaryUsdt:
        scope === 'egypt' ? 0 : Number(Math.max(0, Number(body.youtubeSalaryUsdt) || 0).toFixed(2)),
      customPaidAmountUsdt: null,
      customPaidProfitPct: null,
      region: scope === 'egypt' ? 'Egypt' : 'USA',
      language: 'English',
      personalInviteCode: generateInviteCode(),
      referralCodeUsed: 'ADMIN_CREATED',
      tradeMode: body.tradeMode ?? 'AUTO',
      kycStatus: body.kycStatus ?? 'NOT_SUBMITTED',
      kyc: null,
      balances,
      taskState: createEmptyTaskState(),
      orders: [],
      subscriptions: [],
      transactions: [],
      tickets: [],
      withdrawalAddresses: [],
      notifications: [],
      createdAt: new Date().toISOString(),
    };
    store.users.unshift(user);
    saveStore(store);
    res.status(201).json({user: sanitizeUser(user)});
  });

  app.patch('/api/admin/users/:userId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }

    const body = req.body as {
      displayName?: string;
      email?: string;
      phone?: string;
      level?: number;
      creditScore?: number;
      youtubeSalaryUsdt?: number;
      customPaidAmountUsdt?: number | null;
      customPaidProfitPct?: number | null;
      resetDailyTasks?: boolean;
      region?: string;
      language?: string;
      kycStatus?: KycStatus;
      tradeMode?: TradeOutcomeMode;
      balances?: Record<string, number>;
      newPassword?: string;
    };

    if (body.displayName && String(body.displayName).trim().length >= 2) {
      target.displayName = String(body.displayName).trim();
    }
    if (body.email && String(body.email).includes('@')) {
      target.email = String(body.email).trim().toLowerCase();
    }
    if (body.phone !== undefined) {
      target.phone = String(body.phone).trim();
    }
    if (typeof body.level === 'number' && Number.isFinite(body.level)) {
      target.level = Math.max(0, Math.round(body.level));
    }
    if (typeof body.creditScore === 'number' && Number.isFinite(body.creditScore)) {
      target.creditScore = Math.max(0, Math.min(100, Math.round(body.creditScore)));
    }
    if (
      scope !== 'egypt' &&
      typeof body.youtubeSalaryUsdt === 'number' &&
      Number.isFinite(body.youtubeSalaryUsdt)
    ) {
      target.youtubeSalaryUsdt = Number(Math.max(0, body.youtubeSalaryUsdt).toFixed(2));
    }
    if (body.customPaidAmountUsdt === null) {
      target.customPaidAmountUsdt = null;
    } else if (
      typeof body.customPaidAmountUsdt === 'number' &&
      Number.isFinite(body.customPaidAmountUsdt) &&
      body.customPaidAmountUsdt > 0
    ) {
      target.customPaidAmountUsdt = Number(body.customPaidAmountUsdt.toFixed(2));
    }
    if (body.customPaidProfitPct === null) {
      target.customPaidProfitPct = null;
    } else if (
      typeof body.customPaidProfitPct === 'number' &&
      Number.isFinite(body.customPaidProfitPct)
    ) {
      target.customPaidProfitPct = normalizeProfitTier(body.customPaidProfitPct);
    }
    if (body.resetDailyTasks) {
      syncUserDailyTaskDate(target);
      target.taskState.completedCount = 0;
      target.taskState.pendingPaidTask = null;
    }
    if (scope === 'egypt') {
      target.region = 'Egypt';
    } else if (body.region) {
      target.region = String(body.region).trim();
    }
    if (body.language) target.language = String(body.language).trim();
    if (
      body.kycStatus === 'NOT_SUBMITTED' ||
      body.kycStatus === 'PENDING' ||
      body.kycStatus === 'APPROVED' ||
      body.kycStatus === 'REJECTED'
    ) {
      target.kycStatus = body.kycStatus;
    }
    if (
      body.tradeMode === 'AUTO' ||
      body.tradeMode === 'FORCE_WIN' ||
      body.tradeMode === 'FORCE_LOSS'
    ) {
      target.tradeMode = body.tradeMode;
    }
    if (body.balances && typeof body.balances === 'object') {
      for (const asset of ALL_WALLET_ASSETS) {
        if (typeof body.balances[asset] === 'number' && Number.isFinite(body.balances[asset])) {
          const prec = asset === 'USDT' ? 2 : 6;
          target.balances[asset] = Number(Math.max(0, body.balances[asset]).toFixed(prec));
        }
      }
    }
    if (body.newPassword && String(body.newPassword).length >= 6) {
      target.passwordHash = hashPassword(String(body.newPassword));
    }

    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.post('/api/admin/users/:userId/salary', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    if (scope === 'egypt') {
      res.status(403).json({error: 'YouTube Task Salary is disabled for the Egypt panel.'});
      return;
    }
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }

    const body = req.body as {
      youtubeSalaryUsdt?: number;
      deltaUsdt?: number;
      note?: string;
    };

    let nextSalary = target.youtubeSalaryUsdt ?? 0;
    let deltaUsed = 0;

    if (typeof body.deltaUsdt === 'number' && Number.isFinite(body.deltaUsdt) && body.deltaUsdt !== 0) {
      deltaUsed = Number(body.deltaUsdt.toFixed(2));
      nextSalary = Number(Math.max(0, nextSalary + deltaUsed).toFixed(2));
    } else if (typeof body.youtubeSalaryUsdt === 'number' && Number.isFinite(body.youtubeSalaryUsdt)) {
      const targetVal = Number(Math.max(0, body.youtubeSalaryUsdt).toFixed(2));
      deltaUsed = Number((targetVal - nextSalary).toFixed(2));
      nextSalary = targetVal;
    } else {
      res.status(400).json({error: 'Enter a valid YouTube Task Salary amount.'});
      return;
    }

    target.youtubeSalaryUsdt = nextSalary;
    target.notifications.unshift({
      id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: 'YouTube Task Salary Updated',
      message: `Your YouTube Task Salary is now $${nextSalary.toFixed(2)} USDT (${deltaUsed >= 0 ? '+' : ''}$${deltaUsed.toFixed(2)}). It combines with your USDT balance for withdrawals.`,
      read: false,
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.patch('/api/admin/task-config', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    if (scope === 'egypt') {
      res.status(403).json({error: 'Tasks are disabled for the Egypt panel.'});
      return;
    }
    const store = loadStore();
    const targetConfig = store.taskConfig;
    const body = req.body as {
      dailyTaskLimit?: number;
      levelRules?: TaskLevelRule[];
      reviewSites?: ReviewSiteConfig[];
    };

    if (typeof body.dailyTaskLimit === 'number' && Number.isFinite(body.dailyTaskLimit)) {
      targetConfig.dailyTaskLimit = Math.max(4, Math.min(100, Math.round(body.dailyTaskLimit)));
    }
    if (Array.isArray(body.levelRules) && body.levelRules.length > 0) {
      targetConfig.levelRules = body.levelRules.map((r) => ({
        level: Math.max(0, Math.round(Number(r.level) || 0)),
        reviewRewardUsdt: Number(Math.max(0, Number(r.reviewRewardUsdt) || 0).toFixed(2)),
        paidDepositUsdt: Number(Math.max(1, Number(r.paidDepositUsdt) || 50).toFixed(2)),
        profitPct: normalizeProfitTier(Number(r.profitPct) || 30),
      }));
    }
    if (Array.isArray(body.reviewSites) && body.reviewSites.length > 0) {
      targetConfig.reviewSites = body.reviewSites
        .filter((s) => String(s.name ?? '').trim().length >= 2)
        .map((s) => ({
          id: String(s.id || `site_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`),
          name: String(s.name).trim(),
          url: String(s.url ?? 'https://anchoragcoin.io').trim(),
          category: String(s.category ?? 'Web Review').trim(),
          prompt: String(s.prompt ?? 'Inspect website metrics and submit review.').trim(),
          active: s.active !== false,
        }));
    }

    saveStore(store);
    res.json({taskConfig: targetConfig});
  });

  app.post('/api/admin/tasks/:userId/paid-decision', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    if (scope === 'egypt') {
      res.status(403).json({error: 'Tasks are disabled for the Egypt panel.'});
      return;
    }
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }
    syncUserDailyTaskDate(target);
    const pending = target.taskState.pendingPaidTask;
    if (!pending) {
      res.status(404).json({error: 'No pending paid deposit task for this user.'});
      return;
    }

    const body = req.body as {decision?: 'APPROVED' | 'REJECTED'; profitPct?: number};
    if (body.decision !== 'APPROVED' && body.decision !== 'REJECTED') {
      res.status(400).json({error: 'Decision must be APPROVED or REJECTED.'});
      return;
    }

    if (body.decision === 'APPROVED') {
      const finalPct =
        typeof body.profitPct === 'number' && Number.isFinite(body.profitPct)
          ? normalizeProfitTier(body.profitPct)
          : pending.profitPct;
      const payout = calculatePaidTaskPayout(pending.depositUsdt, finalPct);
      target.balances.USDT = Number(
        ((target.balances.USDT ?? 0) + payout.totalReturnUsdt).toFixed(2),
      );
      target.taskState.completedCount = Math.max(
        target.taskState.completedCount,
        pending.taskNumber,
      );
      target.taskState.history.unshift({
        id: `tsk_${Date.now()}`,
        taskNumber: pending.taskNumber,
        type: 'PAID_DEPOSIT',
        title: `Paid Task #${pending.taskNumber} (${pending.network})`,
        depositUsdt: payout.principalUsdt,
        profitPct: finalPct,
        rewardUsdt: payout.totalReturnUsdt,
        receiptImage: pending.receiptImage,
        status: 'COMPLETED',
        createdAt: new Date().toISOString(),
      });
      target.taskState.pendingPaidTask = null;
      target.notifications.unshift({
        id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: 'Paid Task Approved & Credited',
        message: `Task #${pending.taskNumber} ($${payout.principalUsdt.toFixed(2)} + ${finalPct}% profit) credited $${payout.totalReturnUsdt.toFixed(2)} USDT to your balance.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    } else {
      pending.status = 'REJECTED';
      target.notifications.unshift({
        id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: 'Paid Task Proof Rejected',
        message: `Your Paid Task #${pending.taskNumber} deposit screenshot was rejected. Please upload clear proof and resubmit.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.delete('/api/admin/users/:userId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }
    store.users = store.users.filter((u) => u.id !== target.id);
    saveStore(store);
    res.json({ok: true});
  });

  app.post('/api/admin/users/:userId/balance', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {asset?: string; deltaUsdt?: number; note?: string};
    const asset = String(body.asset ?? 'USDT').trim().toUpperCase();
    const delta = Number(body.deltaUsdt);
    if (!Number.isFinite(delta) || delta === 0) {
      res.status(400).json({error: 'Enter a non-zero balance adjustment.'});
      return;
    }

    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }

    const prec = asset === 'USDT' ? 2 : 6;
    const nextBalance = Number(Math.max(0, (target.balances[asset] ?? 0) + delta).toFixed(prec));
    target.balances[asset] = nextBalance;
    target.transactions.unshift({
      id: `tx_${Date.now()}`,
      type: 'ADMIN_ADJUST',
      asset,
      network: 'INTERNAL',
      amountUsdt: Math.abs(delta),
      assetAmount: Math.abs(delta),
      feeUsdt: 0,
      reference: String(body.note ?? (delta > 0 ? 'Admin Credit' : 'Admin Debit')).trim(),
      status: 'COMPLETED',
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.get('/api/admin/backup', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    if (scope !== 'main') {
      res.status(403).json({error: 'Full backup is available only in Main Admin Panel.'});
      return;
    }
    res.json(exportStoreSnapshot());
  });

  app.post('/api/admin/restore', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    if (scope !== 'main') {
      res.status(403).json({error: 'Full restore is available only in Main Admin Panel.'});
      return;
    }
    try {
      const result = importStoreBackup(req.body);
      res.json(result);
    } catch {
      res.status(400).json({error: 'Invalid backup JSON format.'});
    }
  });

  // ---- ADMIN TRADES WIN/LOSS & CRUD ----
  app.post('/api/admin/orders/:userId/:orderId/settle', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {outcome?: 'WIN' | 'LOSS'; profitPct?: number};
    if (body.outcome !== 'WIN' && body.outcome !== 'LOSS') {
      res.status(400).json({error: 'Outcome must be WIN or LOSS.'});
      return;
    }

    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    const order = target?.orders.find((o) => o.id === req.params.orderId);
    if (!target || !order) {
      res.status(404).json({error: 'Order not found.'});
      return;
    }

    const prevPayout = order.status === 'FILLED' ? order.payoutUsdt : 0;
    const pct =
      typeof body.profitPct === 'number' && body.profitPct > 0 ? body.profitPct : order.profitPct;
    const next = settleOrderOutcome({
      totalUsdt: order.totalUsdt,
      profitPct: pct,
      outcome: body.outcome,
    });

    const diff = Number((next.payoutUsdt - prevPayout).toFixed(2));
    target.balances.USDT = Number(Math.max(0, (target.balances.USDT ?? 0) + diff).toFixed(2));
    order.profitPct = pct;
    order.status = 'FILLED';
    order.outcome = body.outcome;
    order.payoutUsdt = next.payoutUsdt;
    order.pnlUsdt = next.pnlUsdt;
    order.settledAt = new Date().toISOString();

    saveStore(store);
    res.json({user: sanitizeUser(target), order});
  });

  app.patch('/api/admin/orders/:userId/:orderId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    const order = target?.orders.find((o) => o.id === req.params.orderId);
    if (!target || !order) {
      res.status(404).json({error: 'Order not found.'});
      return;
    }
    const body = req.body as {
      totalUsdt?: number;
      profitPct?: number;
      pnlUsdt?: number;
      payoutUsdt?: number;
    };
    if (typeof body.totalUsdt === 'number' && body.totalUsdt > 0) {
      order.totalUsdt = Number(body.totalUsdt.toFixed(2));
    }
    if (typeof body.profitPct === 'number' && body.profitPct > 0) {
      order.profitPct = body.profitPct;
    }
    if (typeof body.pnlUsdt === 'number') {
      order.pnlUsdt = Number(body.pnlUsdt.toFixed(2));
    }
    if (typeof body.payoutUsdt === 'number' && body.payoutUsdt >= 0) {
      order.payoutUsdt = Number(body.payoutUsdt.toFixed(2));
    }
    saveStore(store);
    res.json({user: sanitizeUser(target), order});
  });

  app.delete('/api/admin/orders/:userId/:orderId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }
    target.orders = target.orders.filter((o) => o.id !== req.params.orderId);
    saveStore(store);
    res.json({ok: true});
  });

  // ---- ADMIN TRANSACTIONS APPROVAL & CRUD ----
  app.patch('/api/admin/transactions/:userId/:txId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    const tx = target?.transactions.find((t) => t.id === req.params.txId);
    if (!target || !tx) {
      res.status(404).json({error: 'Transaction not found.'});
      return;
    }
    const body = req.body as {status?: 'COMPLETED' | 'PENDING' | 'REJECTED'; amountUsdt?: number};
    if (
      body.status === 'COMPLETED' ||
      body.status === 'PENDING' ||
      body.status === 'REJECTED'
    ) {
      const prevStatus = tx.status;
      const nextStatus = body.status;
      const asset = tx.asset || 'USDT';
      const prec = asset === 'USDT' ? 2 : 6;
      if (
        tx.type === 'WITHDRAW' &&
        asset === 'USDT' &&
        typeof tx.fromSpotUsdt === 'number' &&
        typeof tx.fromSalaryUsdt === 'number' &&
        prevStatus !== nextStatus
      ) {
        if (prevStatus !== 'REJECTED' && nextStatus === 'REJECTED') {
          target.balances.USDT = Number(
            ((target.balances.USDT ?? 0) + tx.fromSpotUsdt).toFixed(2),
          );
          target.youtubeSalaryUsdt = Number(
            ((target.youtubeSalaryUsdt ?? 0) + tx.fromSalaryUsdt).toFixed(2),
          );
        } else if (prevStatus === 'REJECTED' && nextStatus !== 'REJECTED') {
          target.balances.USDT = Number(
            Math.max(0, (target.balances.USDT ?? 0) - tx.fromSpotUsdt).toFixed(2),
          );
          target.youtubeSalaryUsdt = Number(
            Math.max(0, (target.youtubeSalaryUsdt ?? 0) - tx.fromSalaryUsdt).toFixed(2),
          );
        }
      } else {
        const delta = calculateTxBalanceDelta({
          type: tx.type,
          prevStatus,
          nextStatus,
          assetAmount: tx.assetAmount,
        });
        if (delta !== 0) {
          target.balances[asset] = Number(
            Math.max(0, (target.balances[asset] ?? 0) + delta).toFixed(prec),
          );
        }
      }
      if (prevStatus !== nextStatus && (tx.type === 'DEPOSIT' || tx.type === 'WITHDRAW')) {
        if (nextStatus === 'COMPLETED') {
          target.notifications.unshift({
            id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            title: tx.type === 'DEPOSIT' ? 'Deposit Approved' : 'Withdrawal Approved',
            message: `Your ${tx.type.toLowerCase()} of ${tx.assetAmount} ${asset} (${tx.network}) has been approved by Admin.`,
            read: false,
            createdAt: new Date().toISOString(),
          });
        } else if (nextStatus === 'REJECTED') {
          target.notifications.unshift({
            id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            title: tx.type === 'DEPOSIT' ? 'Deposit Rejected' : 'Withdrawal Rejected & Refunded',
            message:
              tx.type === 'WITHDRAW'
                ? `Your withdrawal of ${tx.assetAmount} ${asset} was rejected and refunded to your balance.`
                : `Your deposit request of ${tx.assetAmount} ${asset} was rejected.`,
            read: false,
            createdAt: new Date().toISOString(),
          });
        }
      }
      tx.status = nextStatus;
    }
    if (typeof body.amountUsdt === 'number' && body.amountUsdt > 0) {
      tx.amountUsdt = Number(body.amountUsdt.toFixed(2));
    }
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.delete('/api/admin/transactions/:userId/:txId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }
    target.transactions = target.transactions.filter((t) => t.id !== req.params.txId);
    saveStore(store);
    res.json({ok: true});
  });

  // ---- ADMIN KYC CRUD ----
  app.post('/api/admin/kyc/:userId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {decision?: KycStatus; note?: string};
    if (
      body.decision !== 'APPROVED' &&
      body.decision !== 'REJECTED' &&
      body.decision !== 'PENDING' &&
      body.decision !== 'NOT_SUBMITTED'
    ) {
      res.status(400).json({error: 'Invalid KYC decision.'});
      return;
    }

    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }

    target.kycStatus = body.decision;
    if (target.kyc) {
      target.kyc.reviewedAt = new Date().toISOString();
      target.kyc.note = body.note ? String(body.note).trim() : undefined;
    }
    saveStore(store);

    res.json({user: sanitizeUser(target)});
  });

  app.delete('/api/admin/kyc/:userId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }
    target.kycStatus = 'NOT_SUBMITTED';
    target.kyc = null;
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  // ---- ADMIN REFERRALS CRUD ----
  app.post('/api/admin/referrals', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {code?: string; label?: string; maxUses?: number};

    const rawCode = String(body.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const prefix = scope === 'egypt' ? 'EGY' : 'ANC';
    const code =
      rawCode ||
      `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    const defaultLabel = scope === 'egypt' ? 'Egypt Invite Code' : 'USA Invite Code';
    const label = String(body.label ?? defaultLabel).trim() || defaultLabel;
    const maxUses = Math.max(1, Math.min(100000, Number(body.maxUses) || 100));

    if (code.length < 4) {
      res.status(400).json({error: 'Referral code must be at least 4 characters.'});
      return;
    }

    const store = loadStore();
    if (store.referralCodes.some((r) => r.code.toUpperCase() === code)) {
      res.status(409).json({error: 'Referral code already exists.'});
      return;
    }

    const record = {
      id: `ref_${Date.now()}`,
      code,
      label,
      region: (scope === 'egypt' ? 'Egypt' : 'USA') as 'USA' | 'Egypt',
      maxUses,
      usedCount: 0,
      active: true,
      createdAt: new Date().toISOString(),
    };
    store.referralCodes.unshift(record);
    saveStore(store);
    res.status(201).json({referralCode: record});
  });

  app.patch('/api/admin/referrals/:id', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {active?: boolean; label?: string; maxUses?: number};
    const store = loadStore();
    const record = store.referralCodes.find(
      (r) => r.id === req.params.id && referralMatchesScope(scope, r),
    );
    if (!record) {
      res.status(404).json({error: 'Referral code not found.'});
      return;
    }
    if (typeof body.active === 'boolean') record.active = body.active;
    if (body.label) record.label = String(body.label).trim();
    if (typeof body.maxUses === 'number' && body.maxUses > 0) record.maxUses = Math.round(body.maxUses);
    saveStore(store);
    res.json({referralCode: record});
  });

  app.delete('/api/admin/referrals/:id', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const before = store.referralCodes.length;
    store.referralCodes = store.referralCodes.filter(
      (r) => !(r.id === req.params.id && referralMatchesScope(scope, r)),
    );
    if (store.referralCodes.length === before) {
      res.status(404).json({error: 'Referral code not found.'});
      return;
    }
    saveStore(store);
    res.json({ok: true});
  });

  // ---- ADMIN MINING PLANS CRUD ----
  app.post('/api/admin/plans', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const body = req.body as Partial<MiningPlanConfig>;
    const title = String(body.title ?? '').trim();
    if (title.length < 3) {
      res.status(400).json({error: 'Plan title is required.'});
      return;
    }
    const plan: MiningPlanConfig = {
      id: `plan_${Date.now()}`,
      category: body.category === 'mine' || body.category === 'staking' ? body.category : 'contract',
      title,
      durationDays: Math.max(1, Number(body.durationDays) || 7),
      hashrateLabel: String(body.hashrateLabel ?? '50 TH/s').trim() || '50 TH/s',
      dailyRatePct: Math.max(0.1, Number(body.dailyRatePct) || 1.5),
      minUsdt: Math.max(10, Number(body.minUsdt) || 100),
      hardwareNote: String(body.hardwareNote ?? 'Dedicated Pool').trim() || 'Dedicated Pool',
      active: body.active !== false,
    };
    const store = loadStore();
    store.miningPlans.unshift(plan);
    saveStore(store);
    res.status(201).json({plan});
  });

  app.patch('/api/admin/plans/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const store = loadStore();
    const plan = store.miningPlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({error: 'Plan not found.'});
      return;
    }
    const body = req.body as Partial<MiningPlanConfig>;
    if (body.title) plan.title = String(body.title).trim();
    if (body.category === 'contract' || body.category === 'mine' || body.category === 'staking') {
      plan.category = body.category;
    }
    if (typeof body.durationDays === 'number' && body.durationDays > 0) plan.durationDays = body.durationDays;
    if (body.hashrateLabel) plan.hashrateLabel = String(body.hashrateLabel).trim();
    if (typeof body.dailyRatePct === 'number' && body.dailyRatePct > 0) plan.dailyRatePct = body.dailyRatePct;
    if (typeof body.minUsdt === 'number' && body.minUsdt > 0) plan.minUsdt = body.minUsdt;
    if (typeof body.active === 'boolean') plan.active = body.active;
    saveStore(store);
    res.json({plan});
  });

  app.delete('/api/admin/plans/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const store = loadStore();
    store.miningPlans = store.miningPlans.filter((p) => p.id !== req.params.id);
    saveStore(store);
    res.json({ok: true});
  });

  // ---- ADMIN DEPOSIT NETWORKS CRUD ----
  app.post('/api/admin/networks', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const body = req.body as Partial<DepositNetworkConfig>;
    const id = String(body.id ?? '').trim().toUpperCase();
    const label = String(body.label ?? '').trim();
    const address = String(body.address ?? '').trim();
    if (!id || !label || address.length < 8) {
      res.status(400).json({error: 'Network ID, label, and address are required.'});
      return;
    }
    const store = loadStore();
    if (store.depositNetworks.some((n) => n.id === id)) {
      res.status(409).json({error: 'Network ID already exists.'});
      return;
    }
    const net: DepositNetworkConfig = {
      id,
      label,
      address,
      fee: Math.max(0, Number(body.fee) || 1),
      active: true,
    };
    store.depositNetworks.push(net);
    saveStore(store);
    res.status(201).json({network: net});
  });

  app.patch('/api/admin/networks/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const store = loadStore();
    const net = store.depositNetworks.find((n) => n.id === req.params.id);
    if (!net) {
      res.status(404).json({error: 'Network not found.'});
      return;
    }
    const body = req.body as Partial<DepositNetworkConfig>;
    if (body.label) net.label = String(body.label).trim();
    if (body.address) net.address = String(body.address).trim();
    if (typeof body.fee === 'number' && body.fee >= 0) net.fee = body.fee;
    if (typeof body.active === 'boolean') net.active = body.active;
    saveStore(store);
    res.json({network: net});
  });

  app.delete('/api/admin/networks/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const store = loadStore();
    store.depositNetworks = store.depositNetworks.filter((n) => n.id !== req.params.id);
    saveStore(store);
    res.json({ok: true});
  });

  // ---- ADMIN COINS CRUD ----
  app.post('/api/admin/coins', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const body = req.body as Partial<CoinConfigRecord>;
    const base = String(body.base ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const name = String(body.name ?? '').trim();
    if (!base || !name) {
      res.status(400).json({error: 'Coin symbol and name are required.'});
      return;
    }
    const symbol = `${base}USDT`;
    const store = loadStore();
    if (store.coinConfigs.some((c) => c.symbol === symbol)) {
      res.status(409).json({error: 'Coin already exists.'});
      return;
    }
    const coin: CoinConfigRecord = {
      symbol,
      base,
      quote: 'USDT',
      name,
      glyph: String(body.glyph ?? base[0]).slice(0, 2),
      badgeBg: String(body.badgeBg ?? '#06B6D4'),
      badgeText: String(body.badgeText ?? '#04101D'),
      active: true,
      overridePrice:
        typeof body.overridePrice === 'number' && body.overridePrice > 0 ? body.overridePrice : null,
    };
    store.coinConfigs.push(coin);
    saveStore(store);
    res.status(201).json({coin});
  });

  app.patch('/api/admin/coins/:symbol', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const store = loadStore();
    const coin = store.coinConfigs.find((c) => c.symbol === req.params.symbol.toUpperCase());
    if (!coin) {
      res.status(404).json({error: 'Coin not found.'});
      return;
    }
    const body = req.body as Partial<CoinConfigRecord>;
    if (body.name) coin.name = String(body.name).trim();
    if (typeof body.active === 'boolean') coin.active = body.active;
    if (body.overridePrice === null || body.overridePrice === 0) {
      coin.overridePrice = null;
    } else if (typeof body.overridePrice === 'number' && body.overridePrice > 0) {
      coin.overridePrice = body.overridePrice;
    }
    saveStore(store);
    res.json({coin});
  });

  app.delete('/api/admin/coins/:symbol', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const store = loadStore();
    store.coinConfigs = store.coinConfigs.filter(
      (c) => c.symbol !== req.params.symbol.toUpperCase(),
    );
    saveStore(store);
    res.json({ok: true});
  });

  // ---- ADMIN NOTIFICATIONS & TICKETS ----
  app.post('/api/admin/notifications', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const body = req.body as {userId?: string; title?: string; message?: string};
    const title = String(body.title ?? '').trim();
    const message = String(body.message ?? '').trim();
    if (!title || !message) {
      res.status(400).json({error: 'Title and message are required.'});
      return;
    }
    const store = loadStore();
    const scoped = store.users.filter((u) => userMatchesAdminScope(scope, u));
    const recipients =
      body.userId && body.userId !== 'ALL'
        ? scoped.filter((u) => u.id === body.userId)
        : scoped;
    for (const u of recipients) {
      u.notifications.unshift({
        id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title,
        message,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
    saveStore(store);
    res.status(201).json({sentCount: recipients.length});
  });

  app.patch('/api/admin/tickets/:userId/:ticketId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    const ticket = target?.tickets.find((t) => t.id === req.params.ticketId);
    if (!target || !ticket) {
      res.status(404).json({error: 'Ticket not found.'});
      return;
    }
    const body = req.body as {reply?: string; status?: 'RECEIVED' | 'REPLIED' | 'CLOSED'};
    if (body.reply !== undefined) {
      ticket.reply = String(body.reply).trim();
      ticket.status = body.status ?? 'REPLIED';
    } else if (body.status) {
      ticket.status = body.status;
    }
    saveStore(store);
    res.json({user: sanitizeUser(target)});
  });

  app.delete('/api/admin/tickets/:userId/:ticketId', (req, res) => {
    const scope = requireAdminScope(req, res);
    if (!scope) return;
    const store = loadStore();
    const target = findScopedUser(store, scope, req.params.userId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }
    target.tickets = target.tickets.filter((t) => t.id !== req.params.ticketId);
    saveStore(store);
    res.json({ok: true});
  });

  const isCompiledBundle = path.basename(__filename) === 'server.js';
  const isProd = process.env.NODE_ENV === 'production' || isCompiledBundle;

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const assetsDir = path.join(distDir, 'assets');
    // Aggressive immutable caching for hashed JS/CSS bundles (instant reload on Hostinger)
    app.use(
      '/assets',
      express.static(assetsDir, {
        maxAge: '365d',
        immutable: true,
        etag: true,
      }),
    );
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        etag: true,
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  const handleShutdown = () => {
    try {
      flushStoreSync();
    } catch {
      // Ignore shutdown flush error
    }
    process.exit(0);
  };
  process.on('SIGINT', handleShutdown);
  process.on('SIGTERM', handleShutdown);
  process.on('beforeExit', () => {
    try {
      flushStoreSync();
    } catch {
      // Ignore
    }
  });

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AnchoragCoin server listening on http://0.0.0.0:${port}`);
    // Pre-warm live crypto price cache in background immediately after boot
    triggerBackgroundTickerRefresh();
  });
}

startServer().catch((err) => {
  console.error('Failed to start AnchoragCoin server:', err);
  process.exit(1);
});
