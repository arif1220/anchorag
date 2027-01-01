import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  DEFAULT_TASK_CONFIG,
  getTodayDateKey,
  type TaskSystemConfig,
} from '../src/utils/taskRules.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), '.data');
const LEGACY_PARENT_STORE_PATH = path.resolve(__dirname, '..', '.data', 'store.json');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

export type KycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type TradeOutcomeMode = 'AUTO' | 'FORCE_WIN' | 'FORCE_LOSS';
export type OrderOutcome = 'PENDING' | 'WIN' | 'LOSS' | 'CANCELLED';

export interface KycRecord {
  fullName: string;
  country: string;
  documentType: 'National ID' | 'Passport' | 'Driver License';
  documentNumber: string;
  frontImage: string;
  backImage: string;
  selfieImage: string;
  hasFrontImage?: boolean;
  hasBackImage?: boolean;
  hasSelfieImage?: boolean;
  submittedAt: string;
  reviewedAt?: string;
  note?: string;
}

export interface WalletBalances {
  USDT: number;
  BTC: number;
  ETH: number;
  BNB: number;
  SOL: number;
  XRP: number;
  DOGE: number;
  TRX: number;
  LTC: number;
  BCH: number;
  UNI: number;
  LINK: number;
  AVAX: number;
  XLM: number;
  [asset: string]: number;
}

export const ALL_WALLET_ASSETS = [
  'USDT',
  'BTC',
  'ETH',
  'BNB',
  'SOL',
  'XRP',
  'DOGE',
  'TRX',
  'LTC',
  'BCH',
  'UNI',
  'LINK',
  'AVAX',
  'XLM',
] as const;

export function createEmptyBalances(): WalletBalances {
  return {
    USDT: 0,
    BTC: 0,
    ETH: 0,
    BNB: 0,
    SOL: 0,
    XRP: 0,
    DOGE: 0,
    TRX: 0,
    LTC: 0,
    BCH: 0,
    UNI: 0,
    LINK: 0,
    AVAX: 0,
    XLM: 0,
  };
}

export interface SpotOrderRecord {
  id: string;
  symbol: string;
  base: string;
  side: 'BUY' | 'SELL';
  price: number;
  quantity: number;
  totalUsdt: number;
  profitPct: number;
  durationLabel: string;
  status: 'OPEN' | 'FILLED' | 'CANCELLED';
  outcome: OrderOutcome;
  pnlUsdt: number;
  payoutUsdt: number;
  createdAt: string;
  settledAt?: string;
}

export interface MiningSubscriptionRecord {
  id: string;
  planId: string;
  title: string;
  category: string;
  principalUsdt: number;
  dailyRatePct: number;
  durationDays: number;
  hashrateLabel: string;
  projectedTotalUsdt: number;
  status: 'ACTIVE' | 'COMPLETED';
  startedAt: string;
}

export interface WalletTransactionRecord {
  id: string;
  type: 'DEPOSIT' | 'WITHDRAW' | 'ADMIN_ADJUST' | 'CONVERT';
  asset: string;
  network: string;
  amountUsdt: number;
  assetAmount: number;
  feeUsdt: number;
  fromSpotUsdt?: number;
  fromSalaryUsdt?: number;
  reference: string;
  receiptImage?: string;
  status: 'COMPLETED' | 'PENDING' | 'REJECTED';
  createdAt: string;
}

export interface SupportTicketRecord {
  id: string;
  subject: string;
  message: string;
  reply?: string;
  createdAt: string;
  status: 'RECEIVED' | 'REPLIED' | 'CLOSED';
}

export interface WithdrawalAddressRecord {
  id: string;
  network: string;
  label: string;
  address: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface TaskCompletionRecord {
  id: string;
  taskNumber: number;
  type: 'WEBSITE_REVIEW' | 'PAID_DEPOSIT';
  title: string;
  rating?: number;
  comment?: string;
  depositUsdt?: number;
  profitPct?: number;
  rewardUsdt: number;
  receiptImage?: string;
  hasReceiptImage?: boolean;
  status: 'COMPLETED' | 'PENDING' | 'REJECTED';
  createdAt: string;
}

export interface PendingPaidTaskRecord {
  id: string;
  taskNumber: number;
  network: string;
  depositUsdt: number;
  profitPct: number;
  expectedProfitUsdt: number;
  totalReturnUsdt: number;
  receiptImage: string;
  hasReceiptImage?: boolean;
  receiptName: string;
  status: 'PENDING' | 'REJECTED';
  createdAt: string;
}

export interface UserTaskStateRecord {
  dateKey: string;
  completedCount: number;
  pendingPaidTask: PendingPaidTaskRecord | null;
  history: TaskCompletionRecord[];
}

export function createEmptyTaskState(): UserTaskStateRecord {
  return {
    dateKey: getTodayDateKey(),
    completedCount: 0,
    pendingPaidTask: null,
    history: [],
  };
}

export interface StoredUser {
  id: string;
  uid: string;
  email: string;
  phone: string;
  displayName: string;
  passwordHash: string;
  level: number;
  creditScore: number;
  youtubeSalaryUsdt: number;
  customPaidAmountUsdt?: number | null;
  customPaidProfitPct?: number | null;
  region: string;
  language: string;
  personalInviteCode: string;
  referralCodeUsed: string;
  tradeMode: TradeOutcomeMode;
  kycStatus: KycStatus;
  kyc: KycRecord | null;
  balances: WalletBalances;
  taskState: UserTaskStateRecord;
  orders: SpotOrderRecord[];
  subscriptions: MiningSubscriptionRecord[];
  transactions: WalletTransactionRecord[];
  tickets: SupportTicketRecord[];
  withdrawalAddresses: WithdrawalAddressRecord[];
  notifications: NotificationRecord[];
  createdAt: string;
}

export interface PublicUser {
  id: string;
  uid: string;
  email: string;
  phone: string;
  hasPassword: boolean;
  displayName: string;
  level: number;
  creditScore: number;
  youtubeSalaryUsdt: number;
  customPaidAmountUsdt?: number | null;
  customPaidProfitPct?: number | null;
  region: string;
  language: string;
  personalInviteCode: string;
  referralCodeUsed: string;
  tradeMode: TradeOutcomeMode;
  kycStatus: KycStatus;
  kyc: KycRecord | null;
  balances: WalletBalances;
  taskState: UserTaskStateRecord;
  orders: SpotOrderRecord[];
  subscriptions: MiningSubscriptionRecord[];
  transactions: WalletTransactionRecord[];
  tickets: SupportTicketRecord[];
  withdrawalAddresses: WithdrawalAddressRecord[];
  notifications: NotificationRecord[];
  createdAt: string;
}

export interface SupportConfig {
  telegramHandle: string;
  telegramUrl: string;
  supportEmail: string;
  supportNote: string;
}

export interface ReferralCodeRecord {
  id: string;
  code: string;
  label: string;
  region?: 'USA' | 'Egypt';
  maxUses: number;
  usedCount: number;
  active: boolean;
  createdAt: string;
}

export interface DepositNetworkConfig {
  id: string;
  label: string;
  address: string;
  fee: number;
  active: boolean;
}

export interface CoinConfigRecord {
  symbol: string;
  base: string;
  quote: string;
  name: string;
  glyph: string;
  badgeBg: string;
  badgeText: string;
  active: boolean;
  overridePrice?: number | null;
}

export interface MiningPlanConfig {
  id: string;
  category: 'contract' | 'mine' | 'staking';
  title: string;
  durationDays: number;
  hashrateLabel: string;
  dailyRatePct: number;
  minUsdt: number;
  hardwareNote: string;
  active: boolean;
}

export interface StoreSchema {
  adminPasswordHash: string | null;
  egyptAdminPasswordHash?: string | null;
  adminPinHash?: string | null;
  egyptAdminPinHash?: string | null;
  usaPortalCodeHash?: string | null;
  egyptPortalCodeHash?: string | null;
  sessionSecret?: string;
  defaultTradeMode: TradeOutcomeMode;
  egyptDefaultTradeMode?: TradeOutcomeMode;
  supportConfig: SupportConfig;
  egyptSupportConfig?: SupportConfig;
  taskConfig: TaskSystemConfig;
  egyptTaskConfig?: TaskSystemConfig;
  referralCodes: ReferralCodeRecord[];
  miningPlans: MiningPlanConfig[];
  depositNetworks: DepositNetworkConfig[];
  coinConfigs: CoinConfigRecord[];
  users: StoredUser[];
}

export const DEFAULT_SUPPORT_CONFIG: SupportConfig = {
  telegramHandle: '@AnchoragCoin_Support',
  telegramUrl: 'https://t.me/AnchoragCoin_Support',
  supportEmail: 'support@anchoragcoin.io',
  supportNote: '24/7 Live Desk · Deposit, Withdrawal & KYC Support',
};

export const DEFAULT_EGYPT_SUPPORT_CONFIG: SupportConfig = {
  telegramHandle: '@AnchoragCoin_Egypt',
  telegramUrl: 'https://t.me/AnchoragCoin_Egypt',
  supportEmail: 'egypt@anchoragcoin.io',
  supportNote: '24/7 Egypt Desk · Deposit, Withdrawal & KYC Support',
};

export const DEFAULT_MINING_PLANS: MiningPlanConfig[] = [
  {
    id: 'starter-pool',
    category: 'contract',
    title: 'Starter Hashrate Pool',
    durationDays: 7,
    hashrateLabel: '25 TH/s',
    dailyRatePct: 1.2,
    minUsdt: 100,
    hardwareNote: 'Arctic Node Tier 1 · Hydro-Cooled',
    active: true,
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
    active: true,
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
    active: true,
  },
];

export const DEFAULT_DEPOSIT_NETWORKS: DepositNetworkConfig[] = [
  {id: 'TRC20', label: 'TRON (TRC20)', address: 'TN8kAnchoragCoinVault9xPq4R2mLz7Vw', fee: 1, active: true},
  {id: 'ERC20', label: 'Ethereum (ERC20)', address: '0x71C9A84F20bE6c43D89F2b10Anchorag9E', fee: 4.5, active: true},
  {id: 'BTC', label: 'Bitcoin (SegWit)', address: 'bc1qanchoragpool8v4m2x7k9n3r6y2w0t', fee: 0.0002, active: true},
];

export const DEFAULT_COIN_CONFIGS: CoinConfigRecord[] = [
  {symbol: 'BTCUSDT', base: 'BTC', quote: 'USDT', name: 'Bitcoin', glyph: '₿', badgeBg: '#F7931A', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'ETHUSDT', base: 'ETH', quote: 'USDT', name: 'Ethereum', glyph: 'Ξ', badgeBg: '#627EEA', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'BNBUSDT', base: 'BNB', quote: 'USDT', name: 'BNB', glyph: '◆', badgeBg: '#06B6D4', badgeText: '#04101D', active: true, overridePrice: null},
  {symbol: 'SOLUSDT', base: 'SOL', quote: 'USDT', name: 'Solana', glyph: 'S', badgeBg: '#10B981', badgeText: '#04101D', active: true, overridePrice: null},
  {symbol: 'XRPUSDT', base: 'XRP', quote: 'USDT', name: 'XRP', glyph: '✕', badgeBg: '#1E293B', badgeText: '#E2E8F0', active: true, overridePrice: null},
  {symbol: 'DOGEUSDT', base: 'DOGE', quote: 'USDT', name: 'Dogecoin', glyph: 'Ð', badgeBg: '#0284C7', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'TRXUSDT', base: 'TRX', quote: 'USDT', name: 'TRON', glyph: '◈', badgeBg: '#E11D48', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'LTCUSDT', base: 'LTC', quote: 'USDT', name: 'Litecoin', glyph: 'Ł', badgeBg: '#345D9D', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'BCHUSDT', base: 'BCH', quote: 'USDT', name: 'Bitcoin Cash', glyph: '₿', badgeBg: '#059669', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'UNIUSDT', base: 'UNI', quote: 'USDT', name: 'Uniswap', glyph: 'U', badgeBg: '#EC4899', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'LINKUSDT', base: 'LINK', quote: 'USDT', name: 'Chainlink', glyph: '⬡', badgeBg: '#2563EB', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'AVAXUSDT', base: 'AVAX', quote: 'USDT', name: 'Avalanche', glyph: 'A', badgeBg: '#DC2626', badgeText: '#FFFFFF', active: true, overridePrice: null},
  {symbol: 'XLMUSDT', base: 'XLM', quote: 'USDT', name: 'Stellar', glyph: '*', badgeBg: '#0F172A', badgeText: '#38BDF8', active: true, overridePrice: null},
];

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  const store = loadStore();
  if (!store.sessionSecret || store.sessionSecret.length < 32) {
    store.sessionSecret = crypto.randomBytes(32).toString('hex');
    saveStore(store);
  }
  return store.sessionSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (candidate.length !== original.length) return false;
  return crypto.timingSafeEqual(candidate, original);
}

export function verifyConstantTimeSecret(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export interface TokenPayload {
  sub: string;
  role: 'user' | 'admin' | 'portal';
  scope?: 'main' | 'egypt';
  exp: number;
}

export function signAuthToken(
  sub: string,
  role: 'user' | 'admin' | 'portal',
  scope?: 'main' | 'egypt',
): string {
  // 30-day persistent sessions so neither Admin nor Users get logged out on refresh
  const ttlMs = 1000 * 60 * 60 * 24 * 30;
  const payload: TokenPayload = {
    sub,
    role,
    ...(role === 'admin' || role === 'portal' ? {scope: scope ?? 'main'} : {}),
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function generateUid(): string {
  return String(100000 + Math.floor(Math.random() * 899999));
}

export function generateInviteCode(): string {
  return `ANC${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function syncUserDailyTaskDate(user: StoredUser): boolean {
  const today = getTodayDateKey();
  if (!user.taskState) {
    user.taskState = createEmptyTaskState();
    return true;
  }
  if (user.taskState.dateKey !== today) {
    user.taskState.dateKey = today;
    user.taskState.completedCount = 0;
    if (user.taskState.pendingPaidTask?.status !== 'PENDING') {
      user.taskState.pendingPaidTask = null;
    }
    return true;
  }
  return false;
}

function normalizeUser(raw: Partial<StoredUser>): StoredUser {
  const emptyBal = createEmptyBalances();
  const mergedBal: WalletBalances = {...emptyBal, ...(raw.balances ?? {})};
  const rawTask = raw.taskState;
  const normalizedKyc = raw.kyc
    ? {
        ...raw.kyc,
        frontImage: raw.kyc.frontImage ?? '',
        backImage: raw.kyc.backImage ?? '',
        selfieImage: raw.kyc.selfieImage ?? '',
      }
    : null;
  const user: StoredUser = {
    id: raw.id ?? `usr_${Date.now()}`,
    uid: raw.uid ?? generateUid(),
    email: raw.email ?? '',
    phone: raw.phone ?? '',
    displayName: raw.displayName ?? 'Trader',
    passwordHash: raw.passwordHash ?? '',
    level: typeof raw.level === 'number' ? raw.level : 0,
    creditScore: typeof raw.creditScore === 'number' ? raw.creditScore : 80,
    youtubeSalaryUsdt: typeof raw.youtubeSalaryUsdt === 'number' ? raw.youtubeSalaryUsdt : 0,
    customPaidAmountUsdt:
      typeof raw.customPaidAmountUsdt === 'number' ? raw.customPaidAmountUsdt : null,
    customPaidProfitPct:
      typeof raw.customPaidProfitPct === 'number' ? raw.customPaidProfitPct : null,
    region: raw.region ?? 'USA',
    language: raw.language ?? 'English',
    personalInviteCode: raw.personalInviteCode ?? generateInviteCode(),
    referralCodeUsed: raw.referralCodeUsed ?? 'ANCHORAG2026',
    tradeMode: raw.tradeMode ?? 'AUTO',
    kycStatus: raw.kycStatus ?? 'NOT_SUBMITTED',
    kyc: normalizedKyc,
    balances: mergedBal,
    taskState: {
      dateKey: rawTask?.dateKey ?? getTodayDateKey(),
      completedCount: typeof rawTask?.completedCount === 'number' ? rawTask.completedCount : 0,
      pendingPaidTask: rawTask?.pendingPaidTask ?? null,
      history: Array.isArray(rawTask?.history) ? rawTask.history : [],
    },
    orders: Array.isArray(raw.orders)
      ? raw.orders.map((o) => ({
          ...o,
          profitPct: typeof o.profitPct === 'number' ? o.profitPct : 30,
          outcome: o.outcome ?? (o.status === 'FILLED' ? 'WIN' : o.status === 'CANCELLED' ? 'CANCELLED' : 'PENDING'),
          pnlUsdt: typeof o.pnlUsdt === 'number' ? o.pnlUsdt : 0,
          payoutUsdt: typeof o.payoutUsdt === 'number' ? o.payoutUsdt : 0,
        }))
      : [],
    subscriptions: Array.isArray(raw.subscriptions) ? raw.subscriptions : [],
    transactions: Array.isArray(raw.transactions)
      ? raw.transactions.map((t) => ({
          ...t,
          asset: t.asset ?? 'USDT',
          assetAmount: typeof t.assetAmount === 'number' ? t.assetAmount : t.amountUsdt,
        }))
      : [],
    tickets: Array.isArray(raw.tickets) ? raw.tickets : [],
    withdrawalAddresses: Array.isArray(raw.withdrawalAddresses) ? raw.withdrawalAddresses : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    createdAt: raw.createdAt ?? new Date().toISOString(),
  };
  syncUserDailyTaskDate(user);
  return user;
}

function defaultStore(): StoreSchema {
  return {
    adminPasswordHash: null,
    egyptAdminPasswordHash: null,
    adminPinHash: null,
    egyptAdminPinHash: null,
    usaPortalCodeHash: null,
    egyptPortalCodeHash: null,
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    defaultTradeMode: 'AUTO',
    egyptDefaultTradeMode: 'AUTO',
    supportConfig: {...DEFAULT_SUPPORT_CONFIG},
    egyptSupportConfig: {...DEFAULT_EGYPT_SUPPORT_CONFIG},
    taskConfig: structuredClone(DEFAULT_TASK_CONFIG),
    egyptTaskConfig: structuredClone(DEFAULT_TASK_CONFIG),
    referralCodes: [
      {
        id: 'ref_initial',
        code: 'ANCHORAG2026',
        label: 'USA Primary Invite Code',
        region: 'USA',
        maxUses: 1000,
        usedCount: 0,
        active: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'ref_egypt_initial',
        code: 'EGYPT2026',
        label: 'Egypt Primary Invite Code',
        region: 'Egypt',
        maxUses: 1000,
        usedCount: 0,
        active: true,
        createdAt: new Date().toISOString(),
      },
    ],
    miningPlans: DEFAULT_MINING_PLANS,
    depositNetworks: DEFAULT_DEPOSIT_NETWORKS,
    coinConfigs: DEFAULT_COIN_CONFIGS,
    users: [],
  };
}

let memoryStore: StoreSchema | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
}

function parseStorePayload(parsed: Partial<StoreSchema>, defaults: StoreSchema): StoreSchema {
  return {
    adminPasswordHash: parsed.adminPasswordHash ?? null,
    egyptAdminPasswordHash: parsed.egyptAdminPasswordHash ?? null,
    adminPinHash: parsed.adminPinHash ?? null,
    egyptAdminPinHash: parsed.egyptAdminPinHash ?? null,
    usaPortalCodeHash: parsed.usaPortalCodeHash ?? null,
    egyptPortalCodeHash: parsed.egyptPortalCodeHash ?? null,
    sessionSecret:
      typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32
        ? parsed.sessionSecret
        : defaults.sessionSecret,
    defaultTradeMode: parsed.defaultTradeMode ?? 'AUTO',
    egyptDefaultTradeMode: parsed.egyptDefaultTradeMode ?? 'AUTO',
    supportConfig: {
      ...DEFAULT_SUPPORT_CONFIG,
      ...(parsed.supportConfig ?? {}),
    },
    egyptSupportConfig: {
      ...DEFAULT_EGYPT_SUPPORT_CONFIG,
      ...(parsed.egyptSupportConfig ?? {}),
    },
    taskConfig: {
      dailyTaskLimit: parsed.taskConfig?.dailyTaskLimit ?? DEFAULT_TASK_CONFIG.dailyTaskLimit,
      levelRules:
        Array.isArray(parsed.taskConfig?.levelRules) && parsed.taskConfig.levelRules.length > 0
          ? parsed.taskConfig.levelRules
          : structuredClone(DEFAULT_TASK_CONFIG.levelRules),
      reviewSites:
        Array.isArray(parsed.taskConfig?.reviewSites) && parsed.taskConfig.reviewSites.length > 0
          ? parsed.taskConfig.reviewSites
          : structuredClone(DEFAULT_TASK_CONFIG.reviewSites),
    },
    egyptTaskConfig: {
      dailyTaskLimit: parsed.egyptTaskConfig?.dailyTaskLimit ?? DEFAULT_TASK_CONFIG.dailyTaskLimit,
      levelRules:
        Array.isArray(parsed.egyptTaskConfig?.levelRules) && parsed.egyptTaskConfig.levelRules.length > 0
          ? parsed.egyptTaskConfig.levelRules
          : structuredClone(DEFAULT_TASK_CONFIG.levelRules),
      reviewSites:
        Array.isArray(parsed.egyptTaskConfig?.reviewSites) && parsed.egyptTaskConfig.reviewSites.length > 0
          ? parsed.egyptTaskConfig.reviewSites
          : structuredClone(DEFAULT_TASK_CONFIG.reviewSites),
    },
    referralCodes: (() => {
      const list =
        Array.isArray(parsed.referralCodes) && parsed.referralCodes.length > 0
          ? parsed.referralCodes.map((r) => ({
              ...r,
              region: (String(r.region ?? '').toLowerCase() === 'egypt' ? 'Egypt' : 'USA') as
                | 'USA'
                | 'Egypt',
            }))
          : defaults.referralCodes;
      if (!list.some((r) => r.region === 'Egypt')) {
        list.push({
          id: 'ref_egypt_initial',
          code: 'EGYPT2026',
          label: 'Egypt Primary Invite Code',
          region: 'Egypt',
          maxUses: 1000,
          usedCount: 0,
          active: true,
          createdAt: new Date().toISOString(),
        });
      }
      return list;
    })(),
    miningPlans:
      Array.isArray(parsed.miningPlans) && parsed.miningPlans.length > 0
        ? parsed.miningPlans
        : defaults.miningPlans,
    depositNetworks:
      Array.isArray(parsed.depositNetworks) && parsed.depositNetworks.length > 0
        ? parsed.depositNetworks
        : defaults.depositNetworks,
    coinConfigs:
      Array.isArray(parsed.coinConfigs) && parsed.coinConfigs.length > 0
        ? parsed.coinConfigs
        : defaults.coinConfigs,
    users: Array.isArray(parsed.users) ? parsed.users.map(normalizeUser) : [],
  };
}

export function loadStore(): StoreSchema {
  if (memoryStore) return memoryStore;
  const defaults = defaultStore();
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreSchema>;
      const loaded = parseStorePayload(parsed, defaults);
      // Recover users from legacy parent .data/store.json if current store has 0 users
      if (
        !process.env.DATA_DIR &&
        loaded.users.length === 0 &&
        LEGACY_PARENT_STORE_PATH !== STORE_PATH &&
        fs.existsSync(LEGACY_PARENT_STORE_PATH)
      ) {
        try {
          const legacyRaw = fs.readFileSync(LEGACY_PARENT_STORE_PATH, 'utf8');
          const legacyParsed = JSON.parse(legacyRaw) as Partial<StoreSchema>;
          const legacyStore = parseStorePayload(legacyParsed, defaults);
          if (legacyStore.users.length > 0) {
            memoryStore = legacyStore;
            saveStore(memoryStore);
            return memoryStore;
          }
        } catch {
          // Ignore unreadable legacy file
        }
      }
      memoryStore = loaded;
      return memoryStore;
    }
    if (
      !process.env.DATA_DIR &&
      LEGACY_PARENT_STORE_PATH !== STORE_PATH &&
      fs.existsSync(LEGACY_PARENT_STORE_PATH)
    ) {
      const legacyRaw = fs.readFileSync(LEGACY_PARENT_STORE_PATH, 'utf8');
      const legacyParsed = JSON.parse(legacyRaw) as Partial<StoreSchema>;
      memoryStore = parseStorePayload(legacyParsed, defaults);
      saveStore(memoryStore);
      return memoryStore;
    }
  } catch {
    // Fallback cleanly to default store
  }
  memoryStore = defaults;
  saveStore(memoryStore);
  return memoryStore;
}

export function exportStoreSnapshot(): {
  exportedAt: string;
  version: number;
  store: StoreSchema;
} {
  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    store: structuredClone(loadStore()),
  };
}

export function importStoreBackup(payload: unknown): {restoredUsers: number; totalUsers: number} {
  const current = loadStore();
  const defaults = defaultStore();
  const obj = (payload && typeof payload === 'object' ? payload : {}) as {
    store?: Partial<StoreSchema>;
  } & Partial<StoreSchema>;
  const rawStore = obj.store && typeof obj.store === 'object' ? obj.store : obj;
  const incoming = parseStorePayload(rawStore, defaults);

  const byEmail = new Map(current.users.map((u) => [u.email.toLowerCase(), u]));
  let restoredUsers = 0;
  for (const u of incoming.users) {
    const key = u.email.trim().toLowerCase();
    if (!key) continue;
    if (!byEmail.has(key)) {
      byEmail.set(key, u);
      restoredUsers += 1;
    } else {
      const existing = byEmail.get(key)!;
      byEmail.set(key, {
        ...existing,
        ...u,
        passwordHash: u.passwordHash || existing.passwordHash,
      });
      restoredUsers += 1;
    }
  }
  current.users = Array.from(byEmail.values());

  const seenRefs = new Set(current.referralCodes.map((r) => r.code.toUpperCase()));
  for (const r of incoming.referralCodes) {
    if (!seenRefs.has(r.code.toUpperCase())) {
      current.referralCodes.push(r);
      seenRefs.add(r.code.toUpperCase());
    }
  }

  if (incoming.supportConfig) current.supportConfig = incoming.supportConfig;
  if (incoming.egyptSupportConfig) current.egyptSupportConfig = incoming.egyptSupportConfig;
  if (incoming.taskConfig) current.taskConfig = incoming.taskConfig;
  if (incoming.egyptTaskConfig) current.egyptTaskConfig = incoming.egyptTaskConfig;

  saveStore(current);
  return {restoredUsers, totalUsers: current.users.length};
}

let pendingWriteTimer: NodeJS.Timeout | null = null;
let writeInFlight: Promise<void> | null = null;
let needsFollowupWrite = false;
let dirtyStoreRef: StoreSchema | null = null;

async function performAsyncWrite(): Promise<void> {
  if (!dirtyStoreRef) return;
  const snapshot = JSON.stringify(dirtyStoreRef);
  dirtyStoreRef = null;
  ensureDataDir();
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
  await fs.promises.writeFile(tmpPath, snapshot, 'utf8');
  await fs.promises.rename(tmpPath, STORE_PATH);
}

function scheduleAsyncWrite(): void {
  if (pendingWriteTimer) return;
  pendingWriteTimer = setTimeout(() => {
    pendingWriteTimer = null;
    if (writeInFlight) {
      needsFollowupWrite = true;
      return;
    }
    writeInFlight = performAsyncWrite()
      .catch(() => {
        // Retry once on transient fs error
        if (dirtyStoreRef) scheduleAsyncWrite();
      })
      .finally(() => {
        writeInFlight = null;
        if (needsFollowupWrite || dirtyStoreRef) {
          needsFollowupWrite = false;
          scheduleAsyncWrite();
        }
      });
  }, 40);
  if (typeof pendingWriteTimer.unref === 'function') {
    pendingWriteTimer.unref();
  }
}

export function flushStoreSync(): void {
  if (pendingWriteTimer) {
    clearTimeout(pendingWriteTimer);
    pendingWriteTimer = null;
  }
  const target = dirtyStoreRef ?? memoryStore;
  if (!target) return;
  dirtyStoreRef = null;
  ensureDataDir();
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.sync.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(target), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function saveStore(store: StoreSchema): void {
  memoryStore = store;
  dirtyStoreRef = store;
  scheduleAsyncWrite();
}

export function sanitizeUser(user: StoredUser): PublicUser {
  const {passwordHash, ...rest} = user;
  return {
    ...rest,
    hasPassword: Boolean(passwordHash),
  };
}

/**
 * Strips heavy base64 image payloads so Admin overview & lists return in <10ms
 * with tiny JSON sizes instead of megabytes of inline screenshots/KYC photos.
 */
export function sanitizeUserLight(user: StoredUser): PublicUser {
  const {passwordHash, kyc, transactions, taskState, ...rest} = user;
  return {
    ...rest,
    hasPassword: Boolean(passwordHash),
    kyc: kyc
      ? {
          ...kyc,
          frontImage: '',
          backImage: '',
          selfieImage: '',
          hasFrontImage: Boolean(kyc.frontImage),
          hasBackImage: Boolean(kyc.backImage),
          hasSelfieImage: Boolean(kyc.selfieImage),
        }
      : null,
    transactions: transactions.map((tx) => ({
      ...tx,
      receiptImage: undefined,
      hasReceiptImage: Boolean(tx.receiptImage),
    })),
    taskState: {
      ...taskState,
      pendingPaidTask: taskState.pendingPaidTask
        ? {
            ...taskState.pendingPaidTask,
            receiptImage: '',
            hasReceiptImage: Boolean(taskState.pendingPaidTask.receiptImage),
          }
        : null,
      history: taskState.history.map((h) => ({
        ...h,
        receiptImage: undefined,
        hasReceiptImage: Boolean(h.receiptImage),
      })),
    },
  };
}
