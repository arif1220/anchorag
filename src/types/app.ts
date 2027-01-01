import {TaskSystemConfig} from '../utils/taskRules';
import {TradeSide} from '../utils/tradingMath';

export type NavTab = 'home' | 'market' | 'trade' | 'features' | 'wallets' | 'account' | 'admin' | 'admin_egypt' | 'tasks';

export type FeatureSection = 'miners' | 'contract' | 'mine' | 'staking' | 'services';

export type KycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';

export type TradeOutcomeMode = 'AUTO' | 'FORCE_WIN' | 'FORCE_LOSS';

export type OrderOutcome = 'PENDING' | 'WIN' | 'LOSS' | 'CANCELLED';

export interface KycData {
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

export interface SpotOrder {
  id: string;
  symbol: string;
  base: string;
  side: TradeSide;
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

export interface MiningSubscription {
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

export interface WalletTransaction {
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
  hasReceiptImage?: boolean;
  status: 'COMPLETED' | 'PENDING' | 'REJECTED';
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  reply?: string;
  createdAt: string;
  status: 'RECEIVED' | 'REPLIED' | 'CLOSED';
}

export interface WithdrawalAddress {
  id: string;
  network: string;
  label: string;
  address: string;
  createdAt: string;
}

export interface AppNotification {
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

export interface PendingPaidTask {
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

export interface UserTaskState {
  dateKey: string;
  completedCount: number;
  pendingPaidTask: PendingPaidTask | null;
  history: TaskCompletionRecord[];
}

export interface UserSession {
  id: string;
  uid: string;
  email: string;
  phone: string;
  hasPassword?: boolean;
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
  kyc: KycData | null;
  balances: WalletBalances;
  taskState: UserTaskState;
  orders: SpotOrder[];
  subscriptions: MiningSubscription[];
  transactions: WalletTransaction[];
  tickets: SupportTicket[];
  withdrawalAddresses: WithdrawalAddress[];
  notifications: AppNotification[];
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

export interface PublicAppConfig {
  region?: 'USA' | 'Egypt';
  features?: {
    tasksEnabled: boolean;
    ytSalaryEnabled: boolean;
  };
  portalLockEnabled?: boolean;
  miningPlans: MiningPlanConfig[];
  depositNetworks: DepositNetworkConfig[];
  coinConfigs: CoinConfigRecord[];
  supportConfig: SupportConfig;
  taskConfig: TaskSystemConfig;
}

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    pendingKycCount: number;
    pendingTransfersCount: number;
    pendingPaidTasksCount: number;
    openOrdersCount: number;
    activeReferrals: number;
    totalUsdt: number;
  };
  defaultTradeMode: TradeOutcomeMode;
  security?: {
    pinEnabled: boolean;
    portalLockEnabled: boolean;
  };
  features?: {
    tasksEnabled: boolean;
    ytSalaryEnabled: boolean;
  };
  supportConfig: SupportConfig;
  taskConfig: TaskSystemConfig;
  referralCodes: ReferralCodeRecord[];
  miningPlans: MiningPlanConfig[];
  depositNetworks: DepositNetworkConfig[];
  coinConfigs: CoinConfigRecord[];
  users: UserSession[];
}
