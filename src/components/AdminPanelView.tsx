import {
  ArrowLeft,
  Bell,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  KeyRound,
  ListChecks,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  UserPlus,
  X,
  XCircle,
  Youtube,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  AdminOverviewData,
  KycStatus,
  MiningPlanConfig,
  PendingPaidTask,
  SpotOrder,
  TradeOutcomeMode,
  UserSession,
  WalletTransaction,
} from '../types/app';
import {apiFetch} from '../utils/apiClient';
import {
  ALLOWED_PROFIT_TIERS,
  calculatePaidTaskPayout,
  DEFAULT_TASK_CONFIG,
  ReviewSiteConfig,
  TaskLevelRule,
} from '../utils/taskRules';
import {isValidReceiptImageDataUrl} from '../utils/tradingMath';

interface AdminPanelViewProps {
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onRefreshActiveUser: () => Promise<void>;
  onRefreshConfig: () => Promise<void>;
  onBack: () => void;
}

type AdminTab = 'TRADES' | 'TASKS' | 'USERS' | 'KYC_WALLET' | 'PLANS_COINS' | 'REFS_SUPPORT';

const ASSET_KEYS = [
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

export default function AdminPanelView({
  adminToken,
  onSetAdminToken,
  onRefreshActiveUser,
  onRefreshConfig,
  onBack,
}: AdminPanelViewProps) {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('TRADES');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Create User state
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserUsdt, setNewUserUsdt] = useState('0');
  const [newUserYtSalary, setNewUserYtSalary] = useState('0');
  const [newUserTradeMode, setNewUserTradeMode] = useState<TradeOutcomeMode>('AUTO');

  // Edit User modal state
  const [editingUser, setEditingUser] = useState<UserSession | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRegion, setEditRegion] = useState('USA');
  const [editLang, setEditLang] = useState('English');
  const [editLevel, setEditLevel] = useState('0');
  const [editScore, setEditScore] = useState('80');
  const [editYtSalary, setEditYtSalary] = useState('0');
  const [editCustomPaidAmt, setEditCustomPaidAmt] = useState('');
  const [editCustomPaidPct, setEditCustomPaidPct] = useState('');
  const [editResetTasks, setEditResetTasks] = useState(false);
  const [editKyc, setEditKyc] = useState<KycStatus>('NOT_SUBMITTED');
  const [editTradeMode, setEditTradeMode] = useState<TradeOutcomeMode>('AUTO');
  const [editBalances, setEditBalances] = useState<Record<string, string>>({});
  const [editNewPw, setEditNewPw] = useState('');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Edit Order modal state
  const [editingOrder, setEditingOrder] = useState<{userId: string; order: SpotOrder} | null>(null);
  const [editOrdStake, setEditOrdStake] = useState('');
  const [editOrdPct, setEditOrdPct] = useState('');
  const [editOrdPnl, setEditOrdPnl] = useState('');

  // Receipt & KYC & Paid Task preview modals
  const [previewTx, setPreviewTx] = useState<{
    userId: string;
    userName: string;
    userEmail: string;
    tx: WalletTransaction;
  } | null>(null);
  const [previewKycUser, setPreviewKycUser] = useState<UserSession | null>(null);
  const [previewPaidTask, setPreviewPaidTask] = useState<{
    user: UserSession;
    task: PendingPaidTask;
  } | null>(null);

  // Task System Admin state
  const [taskDailyLimit, setTaskDailyLimit] = useState('25');
  const [taskLevelRules, setTaskLevelRules] = useState<TaskLevelRule[]>(DEFAULT_TASK_CONFIG.levelRules);
  const [reviewSites, setReviewSites] = useState<ReviewSiteConfig[]>(DEFAULT_TASK_CONFIG.reviewSites);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');
  const [newSiteCat, setNewSiteCat] = useState('');
  const [newSitePrompt, setNewSitePrompt] = useState('');
  const [paidProfitPick, setPaidProfitPick] = useState<Record<string, number>>({});
  const [salaryInputs, setSalaryInputs] = useState<Record<string, string>>({});
  const [customPaidAmtInputs, setCustomPaidAmtInputs] = useState<Record<string, string>>({});
  const [customPaidPctInputs, setCustomPaidPctInputs] = useState<Record<string, string>>({});

  // Customer Support Telegram state
  const [tgHandle, setTgHandle] = useState('@AnchoragCoin_Support');
  const [tgUrl, setTgUrl] = useState('https://t.me/AnchoragCoin_Support');
  const [supEmail, setSupEmail] = useState('support@anchoragcoin.io');
  const [supNote, setSupNote] = useState('');

  // Referrals state
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newMaxUses, setNewMaxUses] = useState('100');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Plans state
  const [planTitle, setPlanTitle] = useState('');
  const [planCategory, setPlanCategory] = useState<MiningPlanConfig['category']>('contract');
  const [planDays, setPlanDays] = useState('15');
  const [planRate, setPlanRate] = useState('1.8');
  const [planMin, setPlanMin] = useState('250');
  const [planHash, setPlanHash] = useState('100 TH/s');
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  // Networks state
  const [netId, setNetId] = useState('');
  const [netLabel, setNetLabel] = useState('');
  const [netAddr, setNetAddr] = useState('');
  const [netFee, setNetFee] = useState('1');

  // Coins state
  const [coinBase, setCoinBase] = useState('');
  const [coinName, setCoinName] = useState('');
  const [coinPriceInput, setCoinPriceInput] = useState<Record<string, string>>({});

  // Notifications & Ticket replies
  const [notifTarget, setNotifTarget] = useState('ALL');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  useEffect(() => {
    apiFetch<{needsSetup: boolean}>('/api/admin/status')
      .then((res) => setNeedsSetup(res.needsSetup))
      .catch(() => setNeedsSetup(false));
  }, []);

  const loadOverview = async (token: string) => {
    setLoadingData(true);
    try {
      const data = await apiFetch<AdminOverviewData>('/api/admin/overview', {token});
      setOverview(data);
      if (data.supportConfig) {
        setTgHandle(data.supportConfig.telegramHandle);
        setTgUrl(data.supportConfig.telegramUrl);
        setSupEmail(data.supportConfig.supportEmail);
        setSupNote(data.supportConfig.supportNote);
      }
      if (data.taskConfig) {
        setTaskDailyLimit(String(data.taskConfig.dailyTaskLimit));
        setTaskLevelRules(data.taskConfig.levelRules);
        setReviewSites(data.taskConfig.reviewSites);
      }
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to load admin overview.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
  }, [adminToken]);

  const syncAll = async (notice?: string) => {
    if (!adminToken) return;
    await loadOverview(adminToken);
    await onRefreshActiveUser();
    await onRefreshConfig();
    if (notice) setActionNotice(notice);
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password.length < 6) {
      setAuthError('Admin password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await apiFetch<{token: string}>('/api/admin/claim', {
        method: 'POST',
        body: {password},
      });
      setNeedsSetup(false);
      setPassword('');
      setConfirmPassword('');
      onSetAdminToken(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLoginAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!password) {
      setAuthError('Enter the admin password.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await apiFetch<{token: string}>('/api/admin/login', {
        method: 'POST',
        body: {password},
      });
      setPassword('');
      onSetAdminToken(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid password.');
    } finally {
      setAuthBusy(false);
    }
  };

  // ---- GLOBAL TRADE MODE ----
  const handleGlobalTradeMode = async (mode: TradeOutcomeMode) => {
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        token: adminToken,
        body: {defaultTradeMode: mode},
      });
      await syncAll(`Global trade mode set to ${mode}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to update mode.');
    }
  };

  // ---- ORDER WIN / LOSS / EDIT / DELETE ----
  const handleSettleOrderOutcome = async (
    userId: string,
    orderId: string,
    outcome: 'WIN' | 'LOSS',
  ) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/orders/${userId}/${orderId}/settle`, {
        method: 'POST',
        token: adminToken,
        body: {outcome},
      });
      await syncAll(`Trade marked as ${outcome}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Settlement failed.');
    }
  };

  const openEditOrderModal = (userId: string, order: SpotOrder) => {
    setEditingOrder({userId, order});
    setEditOrdStake(String(order.totalUsdt));
    setEditOrdPct(String(order.profitPct));
    setEditOrdPnl(String(order.pnlUsdt));
  };

  const handleSaveOrderEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingOrder) return;
    try {
      await apiFetch(`/api/admin/orders/${editingOrder.userId}/${editingOrder.order.id}`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          totalUsdt: Number(editOrdStake),
          profitPct: Number(editOrdPct),
          pnlUsdt: Number(editOrdPnl),
        },
      });
      setEditingOrder(null);
      await syncAll('Trade updated.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to update trade.');
    }
  };

  const handleDeleteOrder = async (userId: string, orderId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/orders/${userId}/${orderId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      await syncAll('Trade deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // ---- USERS CRUD ----
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        token: adminToken,
        body: {
          displayName: newUserName,
          email: newUserEmail,
          phone: newUserPhone,
          password: newUserPass,
          usdtBalance: Number(newUserUsdt) || 0,
          youtubeSalaryUsdt: Number(newUserYtSalary) || 0,
          tradeMode: newUserTradeMode,
        },
      });
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPhone('');
      setNewUserPass('');
      setNewUserUsdt('0');
      setNewUserYtSalary('0');
      setShowAddUser(false);
      await syncAll('User account created.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to create user.');
    }
  };

  const openEditUserModal = (u: UserSession) => {
    setEditingUser(u);
    setEditName(u.displayName);
    setEditEmail(u.email);
    setEditPhone(u.phone ?? '');
    setEditRegion('USA');
    setEditLang('English');
    setEditLevel(String(u.level));
    setEditScore(String(u.creditScore));
    setEditYtSalary(String(u.youtubeSalaryUsdt ?? 0));
    setEditCustomPaidAmt(
      typeof u.customPaidAmountUsdt === 'number' ? String(u.customPaidAmountUsdt) : '',
    );
    setEditCustomPaidPct(
      typeof u.customPaidProfitPct === 'number' ? String(u.customPaidProfitPct) : '',
    );
    setEditResetTasks(false);
    setEditKyc(u.kycStatus);
    setEditTradeMode(u.tradeMode);
    setEditNewPw('');
    const balMap: Record<string, string> = {};
    for (const k of ASSET_KEYS) {
      balMap[k] = String(u.balances[k] ?? 0);
    }
    setEditBalances(balMap);
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingUser) return;
    const numericBalances: Record<string, number> = {};
    for (const k of ASSET_KEYS) {
      numericBalances[k] = Number(editBalances[k]) || 0;
    }
    const parsedCustomAmt = editCustomPaidAmt.trim() ? Number(editCustomPaidAmt) : null;
    const parsedCustomPct = editCustomPaidPct.trim() ? Number(editCustomPaidPct) : null;
    try {
      await apiFetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          displayName: editName.trim(),
          email: editEmail.trim().toLowerCase(),
          phone: editPhone.trim(),
          region: editRegion.trim() || 'USA',
          language: editLang.trim() || 'English',
          level: Number(editLevel) || 0,
          creditScore: Number(editScore) || 80,
          youtubeSalaryUsdt: Math.max(0, Number(editYtSalary) || 0),
          customPaidAmountUsdt: parsedCustomAmt && parsedCustomAmt > 0 ? parsedCustomAmt : null,
          customPaidProfitPct: parsedCustomPct ? parsedCustomPct : null,
          resetDailyTasks: editResetTasks,
          kycStatus: editKyc,
          tradeMode: editTradeMode,
          balances: numericBalances,
          ...(editNewPw.trim().length >= 6 ? {newPassword: editNewPw.trim()} : {}),
        },
      });
      setEditingUser(null);
      await syncAll('User profile, KYC, salary, level, and balances updated.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleSetUserTradeMode = async (userId: string, tradeMode: TradeOutcomeMode) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        token: adminToken,
        body: {tradeMode},
      });
      await syncAll(`User trade mode set to ${tradeMode}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed.');
    }
  };

  const handleAdjustBalance = async (userId: string, deltaUsdt: number) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/users/${userId}/balance`, {
        method: 'POST',
        token: adminToken,
        body: {asset: 'USDT', deltaUsdt},
      });
      await syncAll(`Adjusted USDT by ${deltaUsdt > 0 ? '+' : ''}${deltaUsdt}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Adjustment failed.');
    }
  };

  // ---- YOUTUBE SALARY & DAILY TASKS ADMIN CONTROLS ----
  const handleSetUserSalary = async (userId: string, amountUsdt: number) => {
    if (!adminToken || !Number.isFinite(amountUsdt) || amountUsdt < 0) return;
    try {
      await apiFetch(`/api/admin/users/${userId}/salary`, {
        method: 'POST',
        token: adminToken,
        body: {youtubeSalaryUsdt: amountUsdt},
      });
      await syncAll(`YouTube Task Salary set to $${amountUsdt.toFixed(2)} USDT.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Salary update failed.');
    }
  };

  const handleExportBackup = async () => {
    if (!adminToken) return;
    try {
      const snapshot = await apiFetch<Record<string, unknown>>('/api/admin/backup', {
        token: adminToken,
      });
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `anchoragcoin-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setActionNotice('Users & settings backup JSON exported.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Backup export failed.');
    }
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !adminToken) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const res = await apiFetch<{restoredUsers: number; totalUsers: number}>(
        '/api/admin/restore',
        {
          method: 'POST',
          token: adminToken,
          body: parsed,
        },
      );
      await syncAll(
        `Restored ${res.restoredUsers} user(s) from backup (${res.totalUsers} total users saved).`,
      );
    } catch (err) {
      setActionNotice(
        err instanceof Error ? err.message : 'Could not restore backup JSON file.',
      );
    }
  };

  const handlePaidTaskDecision = async (
    userId: string,
    decision: 'APPROVED' | 'REJECTED',
    profitPct?: number,
  ) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/tasks/${userId}/paid-decision`, {
        method: 'POST',
        token: adminToken,
        body: {decision, ...(profitPct ? {profitPct} : {})},
      });
      await syncAll(
        decision === 'APPROVED'
          ? `Paid task approved${profitPct ? ` (+${profitPct}% profit)` : ''} and credited.`
          : 'Paid task deposit rejected.',
      );
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Paid task decision failed.');
    }
  };

  const handleSaveTaskRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/task-config', {
        method: 'PATCH',
        token: adminToken,
        body: {
          dailyTaskLimit: Number(taskDailyLimit) || 25,
          levelRules: taskLevelRules,
        },
      });
      await syncAll('Daily task limit and level profit rules updated.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to save task rules.');
    }
  };

  const handleSaveUserTaskOverride = async (userId: string) => {
    if (!adminToken) return;
    const rawAmt = customPaidAmtInputs[userId]?.trim() ?? '';
    const rawPct = customPaidPctInputs[userId]?.trim() ?? '';
    try {
      await apiFetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          customPaidAmountUsdt: rawAmt ? Number(rawAmt) : null,
          customPaidProfitPct: rawPct ? Number(rawPct) : null,
        },
      });
      await syncAll('User paid task settings updated.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to update user task settings.');
    }
  };

  const handleResetUserTasks = async (userId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        token: adminToken,
        body: {resetDailyTasks: true},
      });
      await syncAll('User daily tasks reset to 0.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Reset failed.');
    }
  };

  const handleAddReviewSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || newSiteName.trim().length < 2) return;
    const nextSites: ReviewSiteConfig[] = [
      ...reviewSites,
      {
        id: `site_${Date.now()}`,
        name: newSiteName.trim(),
        url: newSiteUrl.trim() || 'https://anchoragcoin.io',
        category: newSiteCat.trim() || 'Web Review',
        prompt: newSitePrompt.trim() || 'Inspect website and submit review rating.',
        active: true,
      },
    ];
    try {
      await apiFetch('/api/admin/task-config', {
        method: 'PATCH',
        token: adminToken,
        body: {reviewSites: nextSites},
      });
      setNewSiteName('');
      setNewSiteUrl('');
      setNewSiteCat('');
      setNewSitePrompt('');
      await syncAll('Review website added.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Add review site failed.');
    }
  };

  const handleDeleteReviewSite = async (siteId: string) => {
    if (!adminToken) return;
    const nextSites = reviewSites.filter((s) => s.id !== siteId);
    if (nextSites.length === 0) {
      setActionNotice('At least 1 website review site must remain active.');
      return;
    }
    try {
      await apiFetch('/api/admin/task-config', {
        method: 'PATCH',
        token: adminToken,
        body: {reviewSites: nextSites},
      });
      await syncAll('Review site deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      setConfirmDeleteUserId(null);
      await syncAll('User deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // ---- KYC & WALLET TX ----
  const handleKycDecision = async (userId: string, decision: KycStatus) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/kyc/${userId}`, {
        method: 'POST',
        token: adminToken,
        body: {decision},
      });
      await syncAll(`KYC updated to ${decision}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'KYC update failed.');
    }
  };

  const handleDeleteKyc = async (userId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/kyc/${userId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      await syncAll('KYC record deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleTxStatus = async (
    userId: string,
    txId: string,
    status: 'COMPLETED' | 'PENDING' | 'REJECTED',
  ) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/transactions/${userId}/${txId}`, {
        method: 'PATCH',
        token: adminToken,
        body: {status},
      });
      await syncAll(`Transaction set to ${status}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDeleteTx = async (userId: string, txId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/transactions/${userId}/${txId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      await syncAll('Transaction deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // ---- PLANS, NETWORKS, COINS ----
  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      if (editingPlanId) {
        await apiFetch(`/api/admin/plans/${editingPlanId}`, {
          method: 'PATCH',
          token: adminToken,
          body: {
            title: planTitle,
            category: planCategory,
            durationDays: Number(planDays),
            dailyRatePct: Number(planRate),
            minUsdt: Number(planMin),
            hashrateLabel: planHash,
          },
        });
        setEditingPlanId(null);
      } else {
        await apiFetch('/api/admin/plans', {
          method: 'POST',
          token: adminToken,
          body: {
            title: planTitle,
            category: planCategory,
            durationDays: Number(planDays),
            dailyRatePct: Number(planRate),
            minUsdt: Number(planMin),
            hashrateLabel: planHash,
          },
        });
      }
      setPlanTitle('');
      await syncAll('Mining plan saved.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Plan save failed.');
    }
  };

  const handleDeletePlan = async (planId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/plans/${planId}`, {method: 'DELETE', token: adminToken});
      await syncAll('Mining plan deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleCreateNetwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/networks', {
        method: 'POST',
        token: adminToken,
        body: {id: netId, label: netLabel, address: netAddr, fee: Number(netFee) || 1},
      });
      setNetId('');
      setNetLabel('');
      setNetAddr('');
      await syncAll('Deposit network added.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Network add failed.');
    }
  };

  const handleDeleteNetwork = async (id: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/networks/${id}`, {method: 'DELETE', token: adminToken});
      await syncAll('Deposit network deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleAddCoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/coins', {
        method: 'POST',
        token: adminToken,
        body: {base: coinBase, name: coinName},
      });
      setCoinBase('');
      setCoinName('');
      await syncAll('Coin added.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Add coin failed.');
    }
  };

  const handleToggleCoin = async (symbol: string, active: boolean) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/coins/${symbol}`, {
        method: 'PATCH',
        token: adminToken,
        body: {active},
      });
      await syncAll(`${symbol} ${active ? 'activated' : 'disabled'}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Toggle failed.');
    }
  };

  const handleSetCoinPriceOverride = async (symbol: string) => {
    if (!adminToken) return;
    const raw = coinPriceInput[symbol]?.trim();
    const overridePrice = raw ? Number(raw) : null;
    try {
      await apiFetch(`/api/admin/coins/${symbol}`, {
        method: 'PATCH',
        token: adminToken,
        body: {overridePrice},
      });
      await syncAll(
        overridePrice ? `${symbol} price set to $${overridePrice}.` : `${symbol} reset to live market price.`,
      );
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Price update failed.');
    }
  };

  const handleDeleteCoin = async (symbol: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/coins/${symbol}`, {method: 'DELETE', token: adminToken});
      await syncAll(`${symbol} deleted.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // ---- REFERRALS, NOTIFICATIONS, TICKETS ----
  const handleCreateReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      const res = await apiFetch<{referralCode: {code: string}}>('/api/admin/referrals', {
        method: 'POST',
        token: adminToken,
        body: {
          code: newCode.trim().toUpperCase(),
          label: newLabel.trim() || 'Admin Invite',
          maxUses: Number(newMaxUses) || 100,
        },
      });
      setNewCode('');
      setNewLabel('');
      await syncAll(`Created referral code ${res.referralCode.code}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to create code.');
    }
  };

  const handleToggleReferral = async (id: string, active: boolean) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/referrals/${id}`, {
        method: 'PATCH',
        token: adminToken,
        body: {active},
      });
      await syncAll('Referral updated.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDeleteReferral = async (id: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/referrals/${id}`, {method: 'DELETE', token: adminToken});
      await syncAll('Referral code deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/notifications', {
        method: 'POST',
        token: adminToken,
        body: {userId: notifTarget, title: notifTitle, message: notifMsg},
      });
      setNotifTitle('');
      setNotifMsg('');
      await syncAll('Notification sent.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Send failed.');
    }
  };

  const handleReplyTicket = async (userId: string, ticketId: string) => {
    if (!adminToken) return;
    const reply = ticketReplies[ticketId]?.trim();
    if (!reply) return;
    try {
      await apiFetch(`/api/admin/tickets/${userId}/${ticketId}`, {
        method: 'PATCH',
        token: adminToken,
        body: {reply, status: 'REPLIED'},
      });
      await syncAll('Ticket reply sent.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Reply failed.');
    }
  };

  const handleDeleteTicket = async (userId: string, ticketId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/tickets/${userId}/${ticketId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      await syncAll('Ticket deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleSaveSupportConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/support', {
        method: 'PATCH',
        token: adminToken,
        body: {
          telegramHandle: tgHandle,
          telegramUrl: tgUrl,
          supportEmail: supEmail,
          supportNote: supNote,
        },
      });
      await syncAll('Customer Support Telegram details updated.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Support update failed.');
    }
  };

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Ignore
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const allOrders =
    overview?.users.flatMap((u) => u.orders.map((o) => ({user: u, order: o}))) ?? [];
  const pendingPaidUsers =
    overview?.users.filter((u) => u.taskState?.pendingPaidTask?.status === 'PENDING') ?? [];
  const allTransactions = (
    overview?.users.flatMap((u) => u.transactions.map((t) => ({user: u, tx: t}))) ?? []
  ).sort((a, b) => {
    if (a.tx.status === 'PENDING' && b.tx.status !== 'PENDING') return -1;
    if (a.tx.status !== 'PENDING' && b.tx.status === 'PENDING') return 1;
    return b.tx.createdAt.localeCompare(a.tx.createdAt);
  });
  const allTickets =
    overview?.users.flatMap((u) => u.tickets.map((t) => ({user: u, ticket: t}))) ?? [];

  return (
    <div className="space-y-4 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8EA4C4] hover:text-[#E6EEF8] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Account</span>
        </button>
        <h1 className="text-sm font-bold tracking-wider text-[#E6EEF8]">ADMIN CONTROL PANEL</h1>
        {adminToken ? (
          <button
            type="button"
            onClick={() => loadOverview(adminToken)}
            aria-label="Refresh admin data"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#22D3EE] hover:bg-[#111B2E] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
          </button>
        ) : (
          <span className="w-8" />
        )}
      </div>

      {!adminToken ? (
        <section className="ac-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5 text-[#22D3EE]">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#E6EEF8]">
              {needsSetup ? 'Initial Admin Setup' : 'Admin Authentication'}
            </h2>
          </div>

          {needsSetup ? (
            <form onSubmit={handleClaimAdmin} className="space-y-3">
              <p className="text-xs text-[#8EA4C4] leading-relaxed">
                Set your AnchoragCoin Admin password once to unlock Win/Loss trade control, KYC
                review, user/coin/plan editing, and referral code management.
              </p>
              <div className="space-y-1">
                <label htmlFor="admin-claim-pw" className="text-[11px] font-semibold text-[#9FB3D1]">
                  Create Admin Password
                </label>
                <input
                  id="admin-claim-pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm text-[#E6EEF8]"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="admin-claim-confirm"
                  className="text-[11px] font-semibold text-[#9FB3D1]"
                >
                  Confirm Admin Password
                </label>
                <input
                  id="admin-claim-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm text-[#E6EEF8]"
                />
              </div>
              {authError && <p className="text-xs text-[#FB7185]">{authError}</p>}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
              >
                {authBusy ? 'Saving...' : 'Claim Admin Access'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginAdmin} className="space-y-3">
              <p className="text-xs text-[#8EA4C4]">
                Enter your Admin password to manage trades, users, KYC, and coins.
              </p>
              <div className="space-y-1">
                <label htmlFor="admin-login-pw" className="text-[11px] font-semibold text-[#9FB3D1]">
                  Admin Password
                </label>
                <input
                  id="admin-login-pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm text-[#E6EEF8]"
                />
              </div>
              {authError && <p className="text-xs text-[#FB7185]">{authError}</p>}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
              >
                {authBusy ? 'Signing In...' : 'Enter Admin Panel'}
              </button>
            </form>
          )}
        </section>
      ) : (
        <>
          {/* KPI Strip */}
          {overview && (
            <div className="grid grid-cols-4 gap-2">
              <div className="ac-card rounded-xl p-2.5 text-center">
                <div className="text-[10px] text-[#7A90B0]">USERS</div>
                <div className="text-base font-bold font-mono tabular-nums text-[#E6EEF8]">
                  {overview.stats.totalUsers}
                </div>
              </div>
              <div className="ac-card rounded-xl p-2.5 text-center">
                <div className="text-[10px] text-[#7A90B0]">PENDING TX</div>
                <div className="text-base font-bold font-mono tabular-nums text-[#F59E0B]">
                  {overview.stats.pendingTransfersCount}
                </div>
              </div>
              <div className="ac-card rounded-xl p-2.5 text-center">
                <div className="text-[10px] text-[#7A90B0]">KYC PEND</div>
                <div className="text-base font-bold font-mono tabular-nums text-[#38BDF8]">
                  {overview.stats.pendingKycCount}
                </div>
              </div>
              <div className="ac-card rounded-xl p-2.5 text-center">
                <div className="text-[10px] text-[#7A90B0]">TOTAL USDT</div>
                <div className="text-sm font-bold font-mono tabular-nums text-[#10B981]">
                  ${overview.stats.totalUsdt.toFixed(0)}
                </div>
              </div>
            </div>
          )}

          {actionNotice && (
            <div className="rounded-xl px-3.5 py-2 text-xs bg-[#22D3EE]/10 border border-[#22D3EE]/30 text-[#7DD3FC] flex justify-between items-center">
              <span>{actionNotice}</span>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={() => setActionNotice(null)}
                className="text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 6 Admin Tabs Grid */}
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                {id: 'TRADES', label: 'Win / Loss'},
                {
                  id: 'TASKS',
                  label:
                    overview && overview.stats.pendingPaidTasksCount > 0
                      ? `Tasks (${overview.stats.pendingPaidTasksCount})`
                      : 'Tasks',
                },
                {id: 'USERS', label: 'Users'},
                {
                  id: 'KYC_WALLET',
                  label:
                    overview &&
                    overview.stats.pendingTransfersCount + overview.stats.pendingKycCount > 0
                      ? `KYC & Tx (${overview.stats.pendingTransfersCount + overview.stats.pendingKycCount})`
                      : 'KYC & Tx',
                },
                {id: 'PLANS_COINS', label: 'Plans & Coins'},
                {id: 'REFS_SUPPORT', label: 'Refs & Support'},
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-2 py-2 rounded-xl text-[11px] font-bold text-center truncate cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#22D3EE] text-[#04101D]'
                    : 'bg-[#111B2E] border border-[#22324F] text-[#8EA4C4]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB 1: TRADES WIN / LOSS CONTROL */}
          {tab === 'TRADES' && overview && (
            <div className="space-y-3">
              {/* Global Trade Outcome Setting */}
              <section className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#E6EEF8]">
                    Global Trade Outcome Rule
                  </span>
                  <span className="text-[10px] font-mono text-[#22D3EE]">
                    CURRENT: {overview.defaultTradeMode}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {id: 'AUTO', label: 'Auto'},
                      {id: 'FORCE_WIN', label: 'Force WIN'},
                      {id: 'FORCE_LOSS', label: 'Force LOSS'},
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleGlobalTradeMode(m.id)}
                      className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        overview.defaultTradeMode === m.id
                          ? m.id === 'FORCE_LOSS'
                            ? 'bg-[#F43F5E] text-white'
                            : m.id === 'FORCE_WIN'
                              ? 'bg-[#10B981] text-[#04101D]'
                              : 'bg-[#22D3EE] text-[#04101D]'
                          : 'bg-[#0D1628] border border-[#22324F] text-[#8EA4C4]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* All Trades List */}
              <section className="ac-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#1E2E4A] text-xs font-bold text-[#E6EEF8]">
                  All User Trades ({allOrders.length})
                </div>

                {allOrders.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#687FA0]">No trades yet.</div>
                ) : (
                  <div className="divide-y divide-[#182640]">
                    {allOrders.map(({user, order}) => (
                      <div key={order.id} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <div>
                            <div className="font-bold text-[#E6EEF8]">
                              {user.displayName} ·{' '}
                              <span
                                className={
                                  order.side === 'BUY' ? 'text-[#10B981]' : 'text-[#F43F5E]'
                                }
                              >
                                {order.side}
                              </span>{' '}
                              {order.symbol}
                            </div>
                            <div className="text-[11px] font-mono text-[#8EA4C4]">
                              Stake: ${order.totalUsdt.toFixed(2)} · +{order.profitPct}% ·{' '}
                              {order.durationLabel}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              order.outcome === 'WIN'
                                ? 'bg-[#10B981]/15 text-[#34D399]'
                                : order.outcome === 'LOSS'
                                  ? 'bg-[#F43F5E]/15 text-[#FB7185]'
                                  : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                            }`}
                          >
                            {order.outcome}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSettleOrderOutcome(user.id, order.id, 'WIN')}
                            className="px-2.5 py-1 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#04101D] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <TrendingUp className="w-3 h-3" />
                            <span>Set WIN</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSettleOrderOutcome(user.id, order.id, 'LOSS')}
                            className="px-2.5 py-1 rounded-lg bg-[#F43F5E] hover:bg-[#E11D48] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <TrendingDown className="w-3 h-3" />
                            <span>Set LOSS</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditOrderModal(user.id, order)}
                            className="px-2.5 py-1 rounded-lg bg-[#162238] border border-[#22324F] text-[#22D3EE] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(user.id, order.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB: TASKS, YOUTUBE SALARY & LEVEL RULES */}
          {tab === 'TASKS' && overview && (
            <div className="space-y-4">
              {/* Pending Paid Tasks Queue */}
              <section className="ac-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#1E2E4A] flex items-center justify-between text-xs font-bold text-[#E6EEF8]">
                  <span className="inline-flex items-center gap-1.5">
                    <ListChecks className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
                    <span>Pending Paid Task Deposits ({pendingPaidUsers.length})</span>
                  </span>
                </div>
                {pendingPaidUsers.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#687FA0]">
                    No pending paid task proofs.
                  </div>
                ) : (
                  <div className="divide-y divide-[#182640]">
                    {pendingPaidUsers.map((u) => {
                      const pt = u.taskState.pendingPaidTask!;
                      const selectedPct = paidProfitPick[u.id] ?? pt.profitPct;
                      const calc = calculatePaidTaskPayout(pt.depositUsdt, selectedPct);
                      return (
                        <div key={pt.id} className="p-3.5 space-y-2.5 text-xs">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <div className="font-bold text-[#E6EEF8]">
                                {u.displayName} (LVL {u.level}) · Paid Task #{pt.taskNumber}
                              </div>
                              <div className="text-[11px] text-[#8EA4C4] font-mono">
                                Deposit: ${pt.depositUsdt.toFixed(2)} USDT ({pt.network})
                              </div>
                            </div>
                            <span className="text-[10px] font-mono font-bold text-[#F59E0B]">
                              Return: ${calc.totalReturnUsdt.toFixed(2)}
                            </span>
                          </div>

                          {isValidReceiptImageDataUrl(pt.receiptImage) && (
                            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A]">
                              <button
                                type="button"
                                onClick={() => setPreviewPaidTask({user: u, task: pt})}
                                aria-label={`Inspect paid task screenshot from ${u.displayName}`}
                                className="w-12 h-12 rounded-lg overflow-hidden border border-[#22D3EE]/40 shrink-0 cursor-pointer"
                              >
                                <img
                                  src={pt.receiptImage}
                                  alt="Paid task deposit receipt"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewPaidTask({user: u, task: pt})}
                                className="px-2.5 py-1 rounded bg-[#162238] border border-[#22D3EE]/40 text-[#22D3EE] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" aria-hidden="true" />
                                <span>View Proof</span>
                              </button>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <label className="text-[10px] text-[#9FB3D1]">
                              Profit %:
                              <select
                                aria-label={`Paid task profit % for ${u.displayName}`}
                                value={selectedPct}
                                onChange={(e) =>
                                  setPaidProfitPick((prev) => ({
                                    ...prev,
                                    [u.id]: Number(e.target.value),
                                  }))
                                }
                                className="ml-1.5 px-2 py-1 rounded bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#22D3EE]"
                              >
                                {ALLOWED_PROFIT_TIERS.map((pct) => (
                                  <option key={pct} value={pct}>
                                    {pct}%
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button
                              type="button"
                              onClick={() => handlePaidTaskDecision(u.id, 'APPROVED', selectedPct)}
                              className="px-2.5 py-1 rounded-lg bg-[#10B981] text-[#04101D] text-[11px] font-bold cursor-pointer"
                            >
                              Approve &amp; Credit ${calc.totalReturnUsdt.toFixed(2)}
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePaidTaskDecision(u.id, 'REJECTED')}
                              className="px-2.5 py-1 rounded-lg bg-[#F43F5E]/20 text-[#FB7185] text-[11px] font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Level Rules & Daily Quota */}
              <form onSubmit={handleSaveTaskRules} className="ac-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#E6EEF8]">
                    Daily Limit &amp; Level Paid Task Rules
                  </span>
                  <label className="text-[10px] text-[#9FB3D1] flex items-center gap-1.5">
                    <span>Daily Tasks:</span>
                    <input
                      type="number"
                      min={4}
                      max={100}
                      value={taskDailyLimit}
                      onChange={(e) => setTaskDailyLimit(e.target.value)}
                      className="w-16 px-2 py-1 rounded bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#22D3EE]"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  {taskLevelRules.map((rule, idx) => (
                    <div
                      key={rule.level}
                      className="p-2.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A] grid grid-cols-4 gap-2 items-center text-[11px]"
                    >
                      <span className="font-bold text-[#22D3EE]">LVL {rule.level}</span>
                      <label className="space-y-0.5">
                        <span className="block text-[9px] text-[#7A90B0]">Review $</span>
                        <input
                          type="number"
                          step="any"
                          value={rule.reviewRewardUsdt}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setTaskLevelRules((prev) =>
                              prev.map((r, i) => (i === idx ? {...r, reviewRewardUsdt: val} : r)),
                            );
                          }}
                          className="w-full px-2 py-1 rounded bg-[#08101E] border border-[#22324F] font-mono text-[#E6EEF8]"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="block text-[9px] text-[#7A90B0]">Paid Dep $</span>
                        <input
                          type="number"
                          step="any"
                          value={rule.paidDepositUsdt}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setTaskLevelRules((prev) =>
                              prev.map((r, i) => (i === idx ? {...r, paidDepositUsdt: val} : r)),
                            );
                          }}
                          className="w-full px-2 py-1 rounded bg-[#08101E] border border-[#22324F] font-mono text-[#E6EEF8]"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="block text-[9px] text-[#7A90B0]">Profit %</span>
                        <select
                          value={rule.profitPct}
                          onChange={(e) => {
                            const val = Number(e.target.value) as TaskLevelRule['profitPct'];
                            setTaskLevelRules((prev) =>
                              prev.map((r, i) => (i === idx ? {...r, profitPct: val} : r)),
                            );
                          }}
                          className="w-full px-1.5 py-1 rounded bg-[#08101E] border border-[#22324F] font-mono text-[#10B981]"
                        >
                          {ALLOWED_PROFIT_TIERS.map((pct) => (
                            <option key={pct} value={pct}>
                              {pct}%
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
                >
                  Save Level &amp; Daily Task Rules
                </button>
              </form>

              {/* Per-User YouTube Task Salary & Task Controls */}
              <section className="ac-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#1E2E4A] text-xs font-bold text-[#E6EEF8] inline-flex items-center gap-1.5">
                  <Youtube className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
                  <span>Per-User YouTube Salary &amp; Task Controls</span>
                </div>
                {overview.users.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#687FA0]">No users yet.</div>
                ) : (
                  <div className="divide-y divide-[#182640]">
                    {overview.users.map((u) => {
                      const salVal = salaryInputs[u.id] ?? String(u.youtubeSalaryUsdt ?? 0);
                      const amtVal =
                        customPaidAmtInputs[u.id] ??
                        (typeof u.customPaidAmountUsdt === 'number'
                          ? String(u.customPaidAmountUsdt)
                          : '');
                      const pctVal =
                        customPaidPctInputs[u.id] ??
                        (typeof u.customPaidProfitPct === 'number'
                          ? String(u.customPaidProfitPct)
                          : '');
                      return (
                        <div key={u.id} className="p-3.5 space-y-2 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-[#E6EEF8]">
                              {u.displayName} (LVL {u.level}) · Tasks {u.taskState?.completedCount ?? 0}/
                              {overview.taskConfig.dailyTaskLimit}
                            </span>
                          </div>

                          <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 p-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A] text-center font-mono">
                            <div>
                              <div className="text-[9px] text-[#22D3EE]">YT Salary</div>
                              <div className="font-bold text-[#22D3EE]">
                                ${(u.youtubeSalaryUsdt ?? 0).toFixed(2)}
                              </div>
                            </div>
                            <span className="text-xs font-bold text-[#8EA4C4]" aria-hidden="true">
                              +
                            </span>
                            <div>
                              <div className="text-[9px] text-[#7A90B0]">Withdrawal Amt</div>
                              <div className="font-bold text-[#E6EEF8]">
                                ${(u.balances.USDT ?? 0).toFixed(2)}
                              </div>
                            </div>
                            <span className="text-xs font-bold text-[#10B981]" aria-hidden="true">
                              =
                            </span>
                            <div>
                              <div className="text-[9px] text-[#10B981]">Total Withdrawal</div>
                              <div className="font-bold text-[#34D399]">
                                ${((u.balances.USDT ?? 0) + (u.youtubeSalaryUsdt ?? 0)).toFixed(2)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="any"
                              aria-label={`YouTube Task Salary for ${u.displayName}`}
                              value={salVal}
                              onChange={(e) =>
                                setSalaryInputs((prev) => ({...prev, [u.id]: e.target.value}))
                              }
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                              placeholder="YT Salary USDT"
                            />
                            <button
                              type="button"
                              onClick={() => handleSetUserSalary(u.id, Number(salVal) || 0)}
                              className="px-3 py-1.5 rounded-lg bg-[#22D3EE] text-[#04101D] text-[11px] font-bold cursor-pointer shrink-0"
                            >
                              Set YT Salary
                            </button>
                          </div>

                          <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-1.5 items-center">
                            <input
                              type="number"
                              step="any"
                              placeholder="Custom Paid $"
                              aria-label={`Custom Paid Amount for ${u.displayName}`}
                              value={amtVal}
                              onChange={(e) =>
                                setCustomPaidAmtInputs((prev) => ({...prev, [u.id]: e.target.value}))
                              }
                              className="px-2 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[11px] text-[#E6EEF8]"
                            />
                            <select
                              aria-label={`Custom Profit % for ${u.displayName}`}
                              value={pctVal}
                              onChange={(e) =>
                                setCustomPaidPctInputs((prev) => ({...prev, [u.id]: e.target.value}))
                              }
                              className="px-2 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[11px] text-[#E6EEF8]"
                            >
                              <option value="">Level %</option>
                              {ALLOWED_PROFIT_TIERS.map((pct) => (
                                <option key={pct} value={String(pct)}>
                                  {pct}%
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleSaveUserTaskOverride(u.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#162238] border border-[#22D3EE]/40 text-[#22D3EE] text-[10px] font-bold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResetUserTasks(u.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Website Review Sites CRUD */}
              <form onSubmit={handleAddReviewSite} className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#E6EEF8]">Website Review Task Sites</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Website Name"
                    value={newSiteName}
                    onChange={(e) => setNewSiteName(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  />
                  <input
                    type="text"
                    placeholder="Category"
                    value={newSiteCat}
                    onChange={(e) => setNewSiteCat(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  />
                </div>
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={newSiteUrl}
                  onChange={(e) => setNewSiteUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                />
                <input
                  type="text"
                  placeholder="Review instruction prompt"
                  value={newSitePrompt}
                  onChange={(e) => setNewSitePrompt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
                >
                  Add Review Website
                </button>
              </form>

              <section className="ac-card rounded-2xl divide-y divide-[#182640]">
                {reviewSites.map((s) => (
                  <div key={s.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[#E6EEF8] truncate">{s.name}</div>
                      <div className="text-[10px] text-[#7A90B0] truncate">
                        {s.category} · {s.url}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteReviewSite(s.id)}
                      className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </section>
            </div>
          )}

          {/* TAB 2: USERS FULL PROFILE DATA & CRUD */}
          {tab === 'USERS' && overview && (
            <div className="space-y-3">
              {/* Persistent Storage Backup & Restore Users JSON */}
              <div className="ac-card rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#E6EEF8]">
                    Customer Data Backup &amp; Restore
                  </div>
                  <span className="text-[10px] font-mono text-[#22D3EE]">
                    {overview.users.length} Users Stored
                  </span>
                </div>
                <p className="text-[10px] text-[#8EA4C4] leading-relaxed">
                  Download a JSON backup before Hostinger redeploys, or upload a previous backup to
                  restore accounts immediately. Setting <code className="text-[#22D3EE]">DATA_DIR</code>{' '}
                  on Hostinger also keeps user files outside build folders.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="py-2 px-3 rounded-xl bg-[#0D1628] border border-[#22D3EE]/45 hover:border-[#22D3EE] text-[#22D3EE] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export Backup (.json)</span>
                  </button>
                  <label className="py-2 px-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/45 hover:bg-[#10B981]/25 text-[#34D399] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Restore Users (.json)</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={handleRestoreBackupFile}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddUser(!showAddUser)}
                className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{showAddUser ? 'Close Add User Form' : 'Add New User'}</span>
              </button>

              {showAddUser && (
                <form onSubmit={handleCreateUser} className="ac-card rounded-2xl p-4 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Full name"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                    />
                    <input
                      type="tel"
                      placeholder="Phone number"
                      value={newUserPhone}
                      onChange={(e) => setNewUserPhone(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="email"
                      placeholder="Email"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                    />
                    <input
                      type="password"
                      placeholder="Password"
                      value={newUserPass}
                      onChange={(e) => setNewUserPass(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      placeholder="Spot USDT"
                      value={newUserUsdt}
                      onChange={(e) => setNewUserUsdt(e.target.value)}
                      className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                    />
                    <input
                      type="number"
                      placeholder="YT Salary $"
                      value={newUserYtSalary}
                      onChange={(e) => setNewUserYtSalary(e.target.value)}
                      className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                    />
                    <select
                      value={newUserTradeMode}
                      onChange={(e) => setNewUserTradeMode(e.target.value as TradeOutcomeMode)}
                      className="px-2 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                    >
                      <option value="AUTO">AUTO</option>
                      <option value="FORCE_WIN">FORCE_WIN</option>
                      <option value="FORCE_LOSS">FORCE_LOSS</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-[#10B981] text-[#04101D] text-xs font-bold cursor-pointer"
                  >
                    Create User
                  </button>
                </form>
              )}

              <section className="ac-card rounded-2xl divide-y divide-[#182640]">
                {overview.users.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#687FA0]">No users yet.</div>
                ) : (
                  overview.users.map((u) => {
                    const nonZeroCoins = ASSET_KEYS.filter(
                      (k) => k !== 'USDT' && (u.balances[k] ?? 0) > 0,
                    );
                    return (
                      <div key={u.id} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#E6EEF8] truncate">
                              {u.displayName} (UID: {u.uid})
                            </div>
                            <div className="text-[11px] font-mono text-[#7A90B0]">
                              LVL {u.level} · SCORE {u.creditScore} · KYC{' '}
                              <strong
                                className={
                                  u.kycStatus === 'APPROVED'
                                    ? 'text-[#10B981]'
                                    : u.kycStatus === 'PENDING'
                                      ? 'text-[#F59E0B]'
                                      : 'text-[#9FB3D1]'
                                }
                              >
                                {u.kycStatus}
                              </strong>{' '}
                              · MODE <strong className="text-[#22D3EE]">{u.tradeMode}</strong>
                            </div>
                          </div>
                          <div className="text-right font-mono shrink-0">
                            <div className="text-xs font-bold text-[#10B981]">
                              ${((u.balances.USDT ?? 0) + (u.youtubeSalaryUsdt ?? 0)).toFixed(2)}
                            </div>
                            <div className="text-[9px] text-[#7A90B0]">TOTAL WITHDRAWAL</div>
                          </div>
                        </div>

                        {/* Complete Customer Profile Details Box */}
                        <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A] space-y-1 text-[11px] font-mono">
                          <div className="flex justify-between gap-2">
                            <span className="text-[#7A90B0]">Email:</span>
                            <span className="text-[#E6EEF8] truncate">{u.email}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#7A90B0]">Number:</span>
                            <span className="text-[#22D3EE]">{u.phone || 'Not provided'}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#7A90B0]">Password:</span>
                            <span className="text-[#9FB3D1]">
                              {u.hasPassword !== false ? 'Protected (Edit/Reset in Edit All)' : 'Unset'}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#7A90B0]">Invite / Ref:</span>
                            <span className="text-[#8EA4C4]">
                              {u.personalInviteCode} (Used: {u.referralCodeUsed})
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#7A90B0]">Region / Lang:</span>
                            <span className="text-[#8EA4C4]">
                              {u.region} · {u.language}
                            </span>
                          </div>
                          <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 p-2 rounded-lg bg-[#08101E] border border-[#1E2E4A] text-center my-1">
                            <div>
                              <div className="text-[9px] text-[#22D3EE]">YT Salary</div>
                              <div className="font-bold text-[#22D3EE]">
                                ${(u.youtubeSalaryUsdt ?? 0).toFixed(2)}
                              </div>
                            </div>
                            <span className="text-xs font-bold text-[#8EA4C4]" aria-hidden="true">
                              +
                            </span>
                            <div>
                              <div className="text-[9px] text-[#8EA4C4]">Withdrawal Amt</div>
                              <div className="font-bold text-[#E6EEF8]">
                                ${(u.balances.USDT ?? 0).toFixed(2)}
                              </div>
                            </div>
                            <span className="text-xs font-bold text-[#10B981]" aria-hidden="true">
                              =
                            </span>
                            <div>
                              <div className="text-[9px] text-[#10B981]">Total Withdrawal</div>
                              <div className="font-bold text-[#34D399]">
                                ${((u.balances.USDT ?? 0) + (u.youtubeSalaryUsdt ?? 0)).toFixed(2)}
                              </div>
                            </div>
                          </div>
                          <div className="flex justify-between gap-2 text-[#22D3EE]">
                            <span>Daily Tasks:</span>
                            <span>
                              {u.taskState?.completedCount ?? 0}/{overview.taskConfig.dailyTaskLimit}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2 text-[#9FB3D1]">
                            <span>Activity:</span>
                            <span>
                              {u.orders.length} Trades · {u.transactions.length} Transfers ·{' '}
                              {u.subscriptions.length} Mining
                            </span>
                          </div>
                          {u.kyc && (
                            <div className="flex justify-between gap-2 text-[#7DD3FC]">
                              <span>KYC Doc:</span>
                              <span className="truncate">
                                {u.kyc.country} · {u.kyc.documentType} ({u.kyc.documentNumber})
                              </span>
                            </div>
                          )}
                          {u.kyc &&
                            (isValidReceiptImageDataUrl(u.kyc.frontImage) ||
                              isValidReceiptImageDataUrl(u.kyc.backImage) ||
                              isValidReceiptImageDataUrl(u.kyc.selfieImage)) && (
                              <div className="pt-1 flex items-center justify-between gap-2">
                                <div className="flex gap-1.5">
                                  {[u.kyc.frontImage, u.kyc.backImage, u.kyc.selfieImage].map(
                                    (src, i) =>
                                      isValidReceiptImageDataUrl(src) && (
                                        <img
                                          key={i}
                                          src={src}
                                          alt={`KYC photo ${i + 1}`}
                                          className="w-8 h-8 rounded object-cover border border-[#22D3EE]/40"
                                        />
                                      ),
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setPreviewKycUser(u)}
                                  className="px-2 py-1 rounded bg-[#162238] border border-[#22D3EE]/40 text-[#22D3EE] text-[10px] font-bold cursor-pointer"
                                >
                                  View KYC Photos
                                </button>
                              </div>
                            )}
                          {nonZeroCoins.length > 0 && (
                            <div className="pt-1 border-t border-[#182640] text-[10px] text-[#10B981]">
                              Coins:{' '}
                              {nonZeroCoins
                                .map((k) => `${(u.balances[k] ?? 0).toFixed(4)} ${k}`)
                                .join(' · ')}
                            </div>
                          )}
                        </div>

                        {/* Quick Win/Loss TradeMode + KYC + Balance + Edit/Delete */}
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSetUserTradeMode(u.id, 'FORCE_WIN')}
                            className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                              u.tradeMode === 'FORCE_WIN'
                                ? 'bg-[#10B981] text-[#04101D]'
                                : 'bg-[#0D1628] border border-[#22324F] text-[#34D399]'
                            }`}
                          >
                            WIN Mode
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetUserTradeMode(u.id, 'FORCE_LOSS')}
                            className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                              u.tradeMode === 'FORCE_LOSS'
                                ? 'bg-[#F43F5E] text-white'
                                : 'bg-[#0D1628] border border-[#22324F] text-[#FB7185]'
                            }`}
                          >
                            LOSS Mode
                          </button>
                          <button
                            type="button"
                            onClick={() => handleKycDecision(u.id, 'APPROVED')}
                            className="px-2 py-1 rounded bg-[#10B981]/15 text-[#34D399] text-[10px] font-bold cursor-pointer"
                          >
                            Approve KYC
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustBalance(u.id, 100)}
                            className="px-2 py-1 rounded bg-[#10B981]/15 text-[#34D399] text-[10px] font-bold cursor-pointer"
                          >
                            +100
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustBalance(u.id, -100)}
                            className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                          >
                            -100
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditUserModal(u)}
                            className="px-2 py-1 rounded bg-[#22D3EE]/15 text-[#22D3EE] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit All</span>
                          </button>
                          {confirmDeleteUserId === u.id ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u.id)}
                              className="px-2 py-1 rounded bg-[#F43F5E] text-white text-[10px] font-bold cursor-pointer"
                            >
                              Confirm Delete?
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(u.id)}
                              className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </section>
            </div>
          )}

          {/* TAB 3: KYC QUEUE & WALLET TRANSACTIONS */}
          {tab === 'KYC_WALLET' && overview && (
            <div className="space-y-3">
              <section className="ac-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#1E2E4A] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#E6EEF8] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#22D3EE]" />
                    <span>KYC Verification Queue</span>
                  </span>
                </div>
                {overview.users.filter((u) => u.kyc !== null).length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#687FA0]">No KYC submissions.</div>
                ) : (
                  <div className="divide-y divide-[#182640]">
                    {overview.users
                      .filter((u) => u.kyc !== null)
                      .map((u) => (
                        <div key={u.id} className="p-3.5 space-y-2">
                          <div className="flex justify-between items-start text-xs">
                            <div>
                              <div className="font-bold text-[#E6EEF8]">{u.kyc?.fullName}</div>
                              <div className="text-[11px] text-[#8EA4C4]">{u.email}</div>
                              <div className="text-[11px] font-mono text-[#7A90B0]">
                                {u.kyc?.country} · {u.kyc?.documentType}: {u.kyc?.documentNumber}
                              </div>
                            </div>
                            <span className="text-[10px] font-bold text-[#22D3EE]">
                              {u.kycStatus}
                            </span>
                          </div>
                          {u.kyc &&
                            (isValidReceiptImageDataUrl(u.kyc.frontImage) ||
                              isValidReceiptImageDataUrl(u.kyc.backImage) ||
                              isValidReceiptImageDataUrl(u.kyc.selfieImage)) && (
                              <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A]">
                                <div className="flex gap-1.5">
                                  {[
                                    {label: 'Front', src: u.kyc.frontImage},
                                    {label: 'Back', src: u.kyc.backImage},
                                    {label: 'Selfie', src: u.kyc.selfieImage},
                                  ].map(
                                    (p) =>
                                      isValidReceiptImageDataUrl(p.src) && (
                                        <button
                                          key={p.label}
                                          type="button"
                                          onClick={() => setPreviewKycUser(u)}
                                          className="w-11 h-11 rounded-lg overflow-hidden border border-[#22D3EE]/40 cursor-pointer"
                                        >
                                          <img
                                            src={p.src}
                                            alt={`${u.displayName} ${p.label}`}
                                            className="w-full h-full object-cover"
                                          />
                                        </button>
                                      ),
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setPreviewKycUser(u)}
                                  className="px-2.5 py-1 rounded bg-[#162238] border border-[#22D3EE]/40 text-[#22D3EE] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" aria-hidden="true" />
                                  <span>View KYC Photos</span>
                                </button>
                              </div>
                            )}
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleKycDecision(u.id, 'APPROVED')}
                              className="px-2.5 py-1 rounded-lg bg-[#10B981] text-[#04101D] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>Approve KYC</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleKycDecision(u.id, 'REJECTED')}
                              className="px-2.5 py-1 rounded-lg bg-[#F43F5E]/20 text-[#FDA4AF] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteKyc(u.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#162238] text-[#8EA4C4] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </section>

              <section className="ac-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#1E2E4A] flex items-center justify-between text-xs font-bold text-[#E6EEF8]">
                  <span>Deposits &amp; Withdrawals ({allTransactions.length})</span>
                  {overview.stats.pendingTransfersCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#F59E0B] text-[10px]">
                      {overview.stats.pendingTransfersCount} Pending Approval
                    </span>
                  )}
                </div>
                {allTransactions.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#687FA0]">No wallet transfers.</div>
                ) : (
                  <div className="divide-y divide-[#182640]">
                    {allTransactions.slice(0, 30).map(({user, tx}) => (
                      <div key={tx.id} className="p-3.5 space-y-2 text-xs">
                        <div className="flex justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-[#E6EEF8] truncate">
                              {user.displayName} · {tx.type} {tx.asset}
                            </div>
                            <div className="text-[10px] font-mono text-[#8EA4C4] truncate">
                              UID: {user.uid} · LVL {user.level} · KYC {user.kycStatus} · {user.email}
                              {user.phone ? ` · ${user.phone}` : ''}
                            </div>
                          </div>
                          <div className="text-right font-mono shrink-0">
                            <div className="text-xs font-bold text-[#22D3EE]">
                              {tx.assetAmount} {tx.asset}
                            </div>
                            <div
                              className={`text-[10px] font-bold ${
                                tx.status === 'PENDING'
                                  ? 'text-[#F59E0B]'
                                  : tx.status === 'COMPLETED'
                                    ? 'text-[#10B981]'
                                    : 'text-[#FB7185]'
                              }`}
                            >
                              {tx.status === 'COMPLETED' ? 'APPROVED' : tx.status}
                            </div>
                          </div>
                        </div>
                        <div className="text-[10px] font-mono text-[#7A90B0] truncate">
                          {tx.network} · {tx.reference}
                        </div>
                        {tx.type === 'WITHDRAW' && (
                          <div className="p-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A] space-y-1 text-[10px] font-mono">
                            <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center">
                              <div>
                                <div className="text-[#7A90B0]">From YT Salary</div>
                                <div className="font-bold text-[#22D3EE]">
                                  ${(tx.fromSalaryUsdt ?? 0).toFixed(2)}
                                </div>
                              </div>
                              <span className="text-xs font-bold text-[#8EA4C4]" aria-hidden="true">
                                +
                              </span>
                              <div>
                                <div className="text-[#7A90B0]">Withdrawal Amt</div>
                                <div className="font-bold text-[#E6EEF8]">
                                  ${(tx.fromSpotUsdt ?? 0).toFixed(2)}
                                </div>
                              </div>
                              <span className="text-xs font-bold text-[#10B981]" aria-hidden="true">
                                =
                              </span>
                              <div>
                                <div className="text-[#10B981]">Total Withdrawal</div>
                                <div className="font-bold text-[#34D399]">
                                  ${tx.assetAmount.toFixed(2)} {tx.asset}
                                </div>
                              </div>
                            </div>
                            <div className="pt-1 border-t border-[#182640] text-[#8EA4C4] text-center">
                              Balance: YT Salary ${(user.youtubeSalaryUsdt ?? 0).toFixed(2)} + Spot $
                              {(user.balances.USDT ?? 0).toFixed(2)} = Total $
                              {((user.balances.USDT ?? 0) + (user.youtubeSalaryUsdt ?? 0)).toFixed(2)} USDT
                            </div>
                          </div>
                        )}
                        {tx.receiptImage && isValidReceiptImageDataUrl(tx.receiptImage) && (
                          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A]">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewTx({
                                  userId: user.id,
                                  userName: user.displayName,
                                  userEmail: user.email,
                                  tx,
                                })
                              }
                              aria-label={`Inspect deposit screenshot from ${user.displayName}`}
                              className="w-14 h-14 rounded-lg overflow-hidden border border-[#22D3EE]/40 bg-[#060B14] shrink-0 cursor-pointer"
                            >
                              <img
                                src={tx.receiptImage}
                                alt={`Deposit receipt from ${user.displayName}`}
                                className="w-full h-full object-cover"
                              />
                            </button>
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="text-[11px] font-semibold text-[#E6EEF8]">
                                Payment Screenshot Attached
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewTx({
                                    userId: user.id,
                                    userName: user.displayName,
                                    userEmail: user.email,
                                    tx,
                                  })
                                }
                                className="px-2.5 py-1 rounded bg-[#162238] border border-[#22D3EE]/40 text-[#22D3EE] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" aria-hidden="true" />
                                <span>View Screenshot</span>
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {tx.status !== 'COMPLETED' && (
                            <button
                              type="button"
                              onClick={() => handleTxStatus(user.id, tx.id, 'COMPLETED')}
                              className="px-2.5 py-1 rounded bg-[#10B981] text-[#04101D] text-[10px] font-bold cursor-pointer"
                            >
                              Approve {tx.type === 'DEPOSIT' ? 'Deposit' : 'Withdraw'}
                            </button>
                          )}
                          {tx.status !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => handleTxStatus(user.id, tx.id, 'REJECTED')}
                              className="px-2.5 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteTx(user.id, tx.id)}
                            className="px-2.5 py-1 rounded bg-[#162238] text-[#8EA4C4] text-[10px] font-bold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 4: MINING PLANS, DEPOSIT NETWORKS, COINS CRUD */}
          {tab === 'PLANS_COINS' && overview && (
            <div className="space-y-4">
              {/* Mining Plans CRUD */}
              <form onSubmit={handleSavePlan} className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#E6EEF8]">
                  {editingPlanId ? 'Edit Mining Plan' : 'Add Mining Plan'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Plan title"
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  />
                  <select
                    value={planCategory}
                    onChange={(e) => setPlanCategory(e.target.value as MiningPlanConfig['category'])}
                    className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  >
                    <option value="contract">Contract</option>
                    <option value="mine">Mine</option>
                    <option value="staking">Staking</option>
                  </select>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    type="number"
                    placeholder="Days"
                    value={planDays}
                    onChange={(e) => setPlanDays(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Daily %"
                    value={planRate}
                    onChange={(e) => setPlanRate(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                  <input
                    type="number"
                    placeholder="Min $"
                    value={planMin}
                    onChange={(e) => setPlanMin(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                  <input
                    type="text"
                    placeholder="Hash"
                    value={planHash}
                    onChange={(e) => setPlanHash(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
                >
                  {editingPlanId ? 'Update Plan' : 'Add Mining Plan'}
                </button>
              </form>

              <section className="ac-card rounded-2xl divide-y divide-[#182640]">
                {overview.miningPlans.map((p) => (
                  <div key={p.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-[#E6EEF8]">{p.title}</div>
                      <div className="text-[11px] font-mono text-[#8EA4C4]">
                        +{p.dailyRatePct}%/d · {p.durationDays}d · Min ${p.minUsdt}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPlanId(p.id);
                          setPlanTitle(p.title);
                          setPlanCategory(p.category);
                          setPlanDays(String(p.durationDays));
                          setPlanRate(String(p.dailyRatePct));
                          setPlanMin(String(p.minUsdt));
                          setPlanHash(p.hashrateLabel);
                        }}
                        className="px-2 py-1 rounded bg-[#22D3EE]/15 text-[#22D3EE] text-[10px] font-bold cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(p.id)}
                        className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </section>

              {/* Deposit Networks CRUD */}
              <form onSubmit={handleCreateNetwork} className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#E6EEF8]">Deposit Wallet Addresses</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="ID (e.g. BEP20)"
                    value={netId}
                    onChange={(e) => setNetId(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                  <input
                    type="text"
                    placeholder="Label"
                    value={netLabel}
                    onChange={(e) => setNetLabel(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Fee"
                    value={netFee}
                    onChange={(e) => setNetFee(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Deposit wallet address"
                  value={netAddr}
                  onChange={(e) => setNetAddr(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
                >
                  Add Network Address
                </button>
              </form>

              <section className="ac-card rounded-2xl divide-y divide-[#182640]">
                {overview.depositNetworks.map((n) => (
                  <div key={n.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[#E6EEF8]">
                        {n.id} ({n.label}) · Fee {n.fee}
                      </div>
                      <div className="text-[10px] font-mono text-[#7A90B0] truncate">
                        {n.address}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteNetwork(n.id)}
                      className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </section>

              {/* Coins CRUD */}
              <form onSubmit={handleAddCoin} className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#E6EEF8]">Coins &amp; Price Controls</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Symbol (e.g. TON)"
                    value={coinBase}
                    onChange={(e) => setCoinBase(e.target.value.toUpperCase())}
                    className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                  <input
                    type="text"
                    placeholder="Coin Name"
                    value={coinName}
                    onChange={(e) => setCoinName(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
                >
                  Add Coin
                </button>
              </form>

              <section className="ac-card rounded-2xl divide-y divide-[#182640]">
                {overview.coinConfigs.map((c) => (
                  <div key={c.symbol} className="p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#E6EEF8]">
                        {c.base}/USDT ({c.name})
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleCoin(c.symbol, !c.active)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                            c.active ? 'bg-[#10B981]/15 text-[#34D399]' : 'bg-[#64748B]/20 text-[#94A3B8]'
                          }`}
                        >
                          {c.active ? 'Active' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCoin(c.symbol)}
                          className="px-2 py-0.5 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="any"
                        placeholder={
                          c.overridePrice
                            ? `Override: $${c.overridePrice}`
                            : 'Live price (enter to override)'
                        }
                        value={coinPriceInput[c.symbol] ?? ''}
                        onChange={(e) =>
                          setCoinPriceInput((prev) => ({...prev, [c.symbol]: e.target.value}))
                        }
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] text-[11px] font-mono text-[#E6EEF8]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSetCoinPriceOverride(c.symbol)}
                        className="px-3 py-1.5 rounded-lg bg-[#162238] border border-[#22324F] text-[#22D3EE] text-[11px] font-bold cursor-pointer"
                      >
                        Set Price
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            </div>
          )}

          {/* TAB 5: CUSTOMER SUPPORT TELEGRAM, REFERRALS, NOTIFICATIONS, TICKETS */}
          {tab === 'REFS_SUPPORT' && overview && (
            <div className="space-y-4">
              {/* Customer Support Telegram Settings */}
              <form onSubmit={handleSaveSupportConfig} className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#22D3EE]">
                  Customer Support Telegram &amp; Contact
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#9FB3D1]">Telegram Handle</label>
                    <input
                      type="text"
                      value={tgHandle}
                      onChange={(e) => setTgHandle(e.target.value)}
                      placeholder="@YourSupportHandle"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#9FB3D1]">Support Email</label>
                    <input
                      type="email"
                      value={supEmail}
                      onChange={(e) => setSupEmail(e.target.value)}
                      placeholder="support@anchoragcoin.io"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-[#9FB3D1]">
                    Telegram Link URL (leave blank to auto-build from handle)
                  </label>
                  <input
                    type="url"
                    value={tgUrl}
                    onChange={(e) => setTgUrl(e.target.value)}
                    placeholder="https://t.me/AnchoragCoin_Support"
                    className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-[#9FB3D1]">Support Desk Note</label>
                  <input
                    type="text"
                    value={supNote}
                    onChange={(e) => setSupNote(e.target.value)}
                    placeholder="24/7 Live Desk · Deposit, Withdrawal & KYC Support"
                    className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
                >
                  Save Telegram Support
                </button>
              </form>

              {/* Referrals CRUD */}
              <form onSubmit={handleCreateReferral} className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#E6EEF8]">Create Referral Code</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    placeholder="Code (leave blank = auto)"
                    className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono uppercase text-[#E6EEF8]"
                  />
                  <input
                    type="number"
                    value={newMaxUses}
                    onChange={(e) => setNewMaxUses(e.target.value)}
                    placeholder="Max uses"
                    className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                  />
                </div>
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Label (e.g. VIP Partner Batch)"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Generate Code</span>
                </button>
              </form>

              <section className="ac-card rounded-2xl divide-y divide-[#182640]">
                {overview.referralCodes.map((ref) => (
                  <div key={ref.id} className="p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-[#22D3EE]">
                          {ref.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(ref.id, ref.code)}
                          aria-label={`Copy code ${ref.code}`}
                          className="text-[#8EA4C4] hover:text-white cursor-pointer"
                        >
                          {copiedId === ref.id ? (
                            <Check className="w-3.5 h-3.5 text-[#10B981]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="text-[11px] text-[#7A90B0]">
                        {ref.label} · Used {ref.usedCount}/{ref.maxUses}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleReferral(ref.id, !ref.active)}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                          ref.active ? 'bg-[#10B981]/15 text-[#34D399]' : 'bg-[#64748B]/20 text-[#94A3B8]'
                        }`}
                      >
                        {ref.active ? 'Active' : 'Disabled'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReferral(ref.id)}
                        className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </section>

              {/* Broadcast / Direct Notification */}
              <form onSubmit={handleSendNotification} className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#E6EEF8] inline-flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#22D3EE]" />
                  <span>Send User Notification</span>
                </div>
                <select
                  value={notifTarget}
                  onChange={(e) => setNotifTarget(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                >
                  <option value="ALL">All Users</option>
                  {overview.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Notification title"
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                />
                <input
                  type="text"
                  placeholder="Message body"
                  value={notifMsg}
                  onChange={(e) => setNotifMsg(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
                >
                  Send Notification
                </button>
              </form>

              {/* Support Tickets */}
              {allTickets.length > 0 && (
                <section className="ac-card rounded-2xl divide-y divide-[#182640]">
                  <div className="px-4 py-3 text-xs font-bold text-[#E6EEF8]">
                    Support Tickets ({allTickets.length})
                  </div>
                  {allTickets.map(({user, ticket}) => (
                    <div key={ticket.id} className="p-3.5 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="font-bold text-[#E6EEF8]">
                          {user.displayName}: {ticket.subject}
                        </span>
                        <span className="text-[10px] text-[#22D3EE]">{ticket.status}</span>
                      </div>
                      <p className="text-[11px] text-[#8EA4C4]">{ticket.message}</p>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="Write admin reply..."
                          value={ticketReplies[ticket.id] ?? ticket.reply ?? ''}
                          onChange={(e) =>
                            setTicketReplies((prev) => ({...prev, [ticket.id]: e.target.value}))
                          }
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] text-[11px] text-[#E6EEF8]"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplyTicket(user.id, ticket.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#22D3EE] text-[#04101D] text-[11px] font-bold cursor-pointer"
                        >
                          Reply
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTicket(user.id, ticket.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] text-[11px] font-bold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => onSetAdminToken(null)}
            className="w-full py-2 rounded-xl bg-[#162238] border border-[#22324F] text-xs font-semibold text-[#8EA4C4] hover:text-white cursor-pointer"
          >
            Lock Admin Panel
          </button>
        </>
      )}

      {/* EDIT USER MODAL (Edit Name, Email, Phone, Region, Level, Score, KYC, Win/Loss Mode, ALL 14 Coin Balances, Password) */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-label="Edit user"
        >
          <form
            onSubmit={handleSaveUserEdit}
            className="w-full max-w-[440px] max-h-[85vh] overflow-y-auto rounded-2xl bg-[#0E1729] border border-[#22324F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#E6EEF8]">
                Edit {editingUser.displayName} (UID: {editingUser.uid})
              </h3>
              <button
                type="button"
                aria-label="Close edit user modal"
                onClick={() => setEditingUser(null)}
                className="text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Full Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Phone Number</label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+1 555..."
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                />
              </div>
              <div className="col-span-2">
                <label className="text-[10px] text-[#9FB3D1]">Email</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Region</label>
                <select
                  value={editRegion}
                  onChange={(e) => setEditRegion(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                >
                  <option value="USA">USA</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Language</label>
                <select
                  value={editLang}
                  onChange={(e) => setEditLang(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                >
                  <option value="English">English</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Level</label>
                <input
                  type="number"
                  value={editLevel}
                  onChange={(e) => setEditLevel(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Score (0-100)</label>
                <input
                  type="number"
                  value={editScore}
                  onChange={(e) => setEditScore(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">KYC Status</label>
                <select
                  value={editKyc}
                  onChange={(e) => setEditKyc(e.target.value as KycStatus)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                >
                  <option value="NOT_SUBMITTED">NOT_SUBMITTED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Trade Mode (Win/Loss)</label>
                <select
                  value={editTradeMode}
                  onChange={(e) => setEditTradeMode(e.target.value as TradeOutcomeMode)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                >
                  <option value="AUTO">AUTO</option>
                  <option value="FORCE_WIN">FORCE_WIN</option>
                  <option value="FORCE_LOSS">FORCE_LOSS</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#10B981]">YouTube Task Salary (USDT)</label>
                <input
                  type="number"
                  step="any"
                  value={editYtSalary}
                  onChange={(e) => setEditYtSalary(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#10B981]/40 font-mono text-[#E6EEF8]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Custom Paid Task Deposit $</label>
                <input
                  type="number"
                  step="any"
                  placeholder="Default by level"
                  value={editCustomPaidAmt}
                  onChange={(e) => setEditCustomPaidAmt(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Custom Paid Profit %</label>
                <select
                  value={editCustomPaidPct}
                  onChange={(e) => setEditCustomPaidPct(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                >
                  <option value="">Default by level</option>
                  {ALLOWED_PROFIT_TIERS.map((pct) => (
                    <option key={pct} value={String(pct)}>
                      {pct}%
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 p-2.5 rounded-xl bg-[#0D1628] border border-[#10B981]/35 text-center text-[10px] font-mono">
              <div>
                <div className="text-[#22D3EE]">YT Salary</div>
                <div className="font-bold text-[#22D3EE]">
                  ${(Number(editYtSalary) || 0).toFixed(2)}
                </div>
              </div>
              <span className="text-xs font-bold text-[#8EA4C4]" aria-hidden="true">
                +
              </span>
              <div>
                <div className="text-[#7A90B0]">Withdrawal Amt</div>
                <div className="font-bold text-[#E6EEF8]">
                  ${(Number(editBalances.USDT) || 0).toFixed(2)}
                </div>
              </div>
              <span className="text-xs font-bold text-[#10B981]" aria-hidden="true">
                =
              </span>
              <div>
                <div className="text-[#10B981]">Total Withdrawal</div>
                <div className="font-bold text-[#34D399]">
                  ${((Number(editYtSalary) || 0) + (Number(editBalances.USDT) || 0)).toFixed(2)}
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#FDA4AF] cursor-pointer">
              <input
                type="checkbox"
                checked={editResetTasks}
                onChange={(e) => setEditResetTasks(e.target.checked)}
              />
              <span>Reset today&apos;s task counter to 0/25</span>
            </label>

            <div>
              <div className="text-[10px] font-bold text-[#22D3EE] uppercase mb-1.5">
                Coin Balances
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ASSET_KEYS.map((k) => (
                  <div key={k} className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-[#8EA4C4] w-11">{k}</span>
                    <input
                      type="number"
                      step="any"
                      value={editBalances[k] ?? '0'}
                      onChange={(e) =>
                        setEditBalances((prev) => ({...prev, [k]: e.target.value}))
                      }
                      className="w-full px-2 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] text-[#9FB3D1]">Set / Reset Password (optional)</label>
              <input
                type="password"
                placeholder="Enter new password (min 6 chars) or leave blank"
                value={editNewPw}
                onChange={(e) => setEditNewPw(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
            >
              Save All User Changes
            </button>
          </form>
        </div>
      )}

      {/* EDIT ORDER MODAL */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          role="dialog"
          aria-modal="true"
          aria-label="Edit trade"
        >
          <form
            onSubmit={handleSaveOrderEdit}
            className="w-full max-w-[380px] rounded-2xl bg-[#0E1729] border border-[#22324F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#E6EEF8]">
                Edit Trade {editingOrder.order.symbol}
              </h3>
              <button
                type="button"
                aria-label="Close edit trade modal"
                onClick={() => setEditingOrder(null)}
                className="text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Stake (USDT)</label>
                <input
                  type="number"
                  step="any"
                  value={editOrdStake}
                  onChange={(e) => setEditOrdStake(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">Profit %</label>
                <input
                  type="number"
                  step="any"
                  value={editOrdPct}
                  onChange={(e) => setEditOrdPct(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#9FB3D1]">PnL (USDT)</label>
                <input
                  type="number"
                  step="any"
                  value={editOrdPnl}
                  onChange={(e) => setEditOrdPnl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer"
            >
              Save Trade
            </button>
          </form>
        </div>
      )}

      {/* ADMIN RECEIPT SCREENSHOT REVIEW MODAL */}
      {previewTx &&
        previewTx.tx.receiptImage &&
        isValidReceiptImageDataUrl(previewTx.tx.receiptImage) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85"
            role="dialog"
            aria-modal="true"
            aria-label="Deposit payment screenshot review"
          >
            <div className="w-full max-w-[420px] rounded-2xl bg-[#0E1729] border border-[#22324F] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#E6EEF8]">
                    {previewTx.userName} · {previewTx.tx.assetAmount} {previewTx.tx.asset}
                  </h3>
                  <p className="text-[11px] font-mono text-[#8EA4C4]">
                    {previewTx.userEmail} · {previewTx.tx.network}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close receipt review modal"
                  onClick={() => setPreviewTx(null)}
                  className="text-[#8EA4C4] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-xl overflow-hidden bg-[#060B14] border border-[#1E2E4A]">
                <img
                  src={previewTx.tx.receiptImage}
                  alt="Deposit payment screenshot"
                  className="w-full max-h-[60vh] object-contain mx-auto"
                />
              </div>

              <div className="flex gap-2">
                {previewTx.tx.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleTxStatus(previewTx.userId, previewTx.tx.id, 'COMPLETED');
                      setPreviewTx(null);
                    }}
                    className="flex-1 py-2 rounded-xl bg-[#10B981] text-[#04101D] text-xs font-bold cursor-pointer"
                  >
                    Approve Deposit
                  </button>
                )}
                {previewTx.tx.status !== 'REJECTED' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleTxStatus(previewTx.userId, previewTx.tx.id, 'REJECTED');
                      setPreviewTx(null);
                    }}
                    className="flex-1 py-2 rounded-xl bg-[#F43F5E]/20 text-[#FB7185] text-xs font-bold cursor-pointer"
                  >
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewTx(null)}
                  className="px-4 py-2 rounded-xl bg-[#162238] border border-[#22324F] text-[#E6EEF8] text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

      {/* ADMIN KYC PHOTOS MODAL (FRONT, BACK, SELFIE) */}
      {previewKycUser && previewKycUser.kyc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85"
          role="dialog"
          aria-modal="true"
          aria-label="KYC document photos"
        >
          <div className="w-full max-w-[440px] max-h-[85vh] overflow-y-auto rounded-2xl bg-[#0E1729] border border-[#22324F] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#E6EEF8]">
                  {previewKycUser.kyc.fullName} · {previewKycUser.kyc.documentType}
                </h3>
                <p className="text-[11px] font-mono text-[#8EA4C4]">
                  {previewKycUser.email} · #{previewKycUser.kyc.documentNumber} ({previewKycUser.kyc.country})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close KYC photos modal"
                onClick={() => setPreviewKycUser(null)}
                className="text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {[
                {title: '1. Document Front Photo', src: previewKycUser.kyc.frontImage},
                {title: '2. Document Back Photo', src: previewKycUser.kyc.backImage},
                {title: '3. Selfie With Document', src: previewKycUser.kyc.selfieImage},
              ].map((item) => (
                <div key={item.title} className="space-y-1">
                  <div className="text-[11px] font-bold text-[#22D3EE]">{item.title}</div>
                  {isValidReceiptImageDataUrl(item.src) ? (
                    <div className="rounded-xl overflow-hidden bg-[#060B14] border border-[#1E2E4A]">
                      <img
                        src={item.src}
                        alt={item.title}
                        className="w-full max-h-52 object-contain mx-auto"
                      />
                    </div>
                  ) : (
                    <div className="p-4 text-center text-xs text-[#687FA0] bg-[#0D1628] rounded-xl">
                      No image uploaded
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await handleKycDecision(previewKycUser.id, 'APPROVED');
                  setPreviewKycUser(null);
                }}
                className="flex-1 py-2 rounded-xl bg-[#10B981] text-[#04101D] text-xs font-bold cursor-pointer"
              >
                Approve KYC
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handleKycDecision(previewKycUser.id, 'REJECTED');
                  setPreviewKycUser(null);
                }}
                className="flex-1 py-2 rounded-xl bg-[#F43F5E]/20 text-[#FB7185] text-xs font-bold cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => setPreviewKycUser(null)}
                className="px-4 py-2 rounded-xl bg-[#162238] border border-[#22324F] text-[#E6EEF8] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN PAID TASK DEPOSIT SCREENSHOT REVIEW MODAL */}
      {previewPaidTask && isValidReceiptImageDataUrl(previewPaidTask.task.receiptImage) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85"
          role="dialog"
          aria-modal="true"
          aria-label="Paid task deposit screenshot review"
        >
          <div className="w-full max-w-[420px] rounded-2xl bg-[#0E1729] border border-[#22324F] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#E6EEF8]">
                  {previewPaidTask.user.displayName} · Paid Task #{previewPaidTask.task.taskNumber}
                </h3>
                <p className="text-[11px] font-mono text-[#8EA4C4]">
                  ${previewPaidTask.task.depositUsdt.toFixed(2)} USDT ({previewPaidTask.task.network}) · +
                  {paidProfitPick[previewPaidTask.user.id] ?? previewPaidTask.task.profitPct}%
                </p>
              </div>
              <button
                type="button"
                aria-label="Close paid task screenshot modal"
                onClick={() => setPreviewPaidTask(null)}
                className="text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden bg-[#060B14] border border-[#1E2E4A]">
              <img
                src={previewPaidTask.task.receiptImage}
                alt="Paid task deposit proof"
                className="w-full max-h-[60vh] object-contain mx-auto"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  const pct =
                    paidProfitPick[previewPaidTask.user.id] ?? previewPaidTask.task.profitPct;
                  await handlePaidTaskDecision(previewPaidTask.user.id, 'APPROVED', pct);
                  setPreviewPaidTask(null);
                }}
                className="flex-1 py-2 rounded-xl bg-[#10B981] text-[#04101D] text-xs font-bold cursor-pointer"
              >
                Approve &amp; Credit
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handlePaidTaskDecision(previewPaidTask.user.id, 'REJECTED');
                  setPreviewPaidTask(null);
                }}
                className="flex-1 py-2 rounded-xl bg-[#F43F5E]/20 text-[#FB7185] text-xs font-bold cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => setPreviewPaidTask(null)}
                className="px-4 py-2 rounded-xl bg-[#162238] border border-[#22324F] text-[#E6EEF8] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
