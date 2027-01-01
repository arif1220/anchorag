import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Check,
  Coins,
  Copy,
  Cpu,
  Gift,
  Download,
  Eye,
  LayoutDashboard,
  Link2,
  ListChecks,
  Lock,
  MessageCircle,
  Network,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  Upload,
  Users,
  X,
  XCircle,
  Youtube,
  Award,
  CheckCircle2,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AdminOverviewData,
  KycStatus,
  SpotOrder,
  TradeOutcomeMode,
  UserSession,
  WalletTransaction,
} from '../types/app';
import {ApiError, apiFetch} from '../utils/apiClient';
import {buildPortalShareLinks, getPortalDisplayCode} from '../utils/portalRegion';
import {ALLOWED_PROFIT_TIERS, ReviewSiteConfig, TaskLevelRule} from '../utils/taskRules';
import AdminSettingsTabs, {SettingsSubTab} from './admin/AdminSettingsTabs';

interface AdminPanelViewProps {
  panel?: 'main' | 'egypt';
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onRefreshActiveUser: () => Promise<void>;
  onRefreshConfig: () => Promise<void>;
  onBack: () => void;
}

type AdminSection =
  | 'OVERVIEW'
  | 'USERS'
  | 'KYC'
  | 'DEPOSITS'
  | 'WITHDRAWALS'
  | 'TRADES'
  | 'PAID_TASKS'
  | 'YT_SALARY'
  | 'TASK_RULES'
  | 'SUPPORT'
  | 'NETWORKS'
  | 'COINS'
  | 'PLANS'
  | 'REFS'
  | 'ALERTS';

const LS_ADMIN_TAB = 'ac_admin_tab_v1';
const VALID_SECTIONS: AdminSection[] = [
  'OVERVIEW',
  'USERS',
  'KYC',
  'DEPOSITS',
  'WITHDRAWALS',
  'TRADES',
  'PAID_TASKS',
  'YT_SALARY',
  'TASK_RULES',
  'SUPPORT',
  'NETWORKS',
  'COINS',
  'PLANS',
  'REFS',
  'ALERTS',
];

const ALL_COINS = [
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
];

function tabStorageKey(panel: 'main' | 'egypt'): string {
  return panel === 'egypt' ? 'ac_admin_egypt_tab_v1' : LS_ADMIN_TAB;
}

function readSavedSection(panel: 'main' | 'egypt'): AdminSection {
  try {
    const saved = window.localStorage.getItem(tabStorageKey(panel)) as AdminSection | null;
    if (saved && VALID_SECTIONS.includes(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'OVERVIEW';
}

function saveSection(panel: 'main' | 'egypt', sec: AdminSection): void {
  try {
    window.localStorage.setItem(tabStorageKey(panel), sec);
  } catch {
    // ignore
  }
}

function formatMoney(v: number): string {
  return Number(v || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminPanelView({
  panel = 'main',
  adminToken,
  onSetAdminToken,
  onRefreshActiveUser,
  onRefreshConfig,
  onBack,
}: AdminPanelViewProps) {
  const isEgypt = panel === 'egypt';
  const shareRegion = isEgypt ? 'Egypt' : 'USA';
  const shareLinks = useMemo(
    () =>
      buildPortalShareLinks(
        typeof window !== 'undefined' ? window.location.origin : '',
        shareRegion,
      ),
    [shareRegion],
  );
  const defaultCode = getPortalDisplayCode(shareRegion);
  const [copiedKey, setCopiedKey] = useState<'user' | 'admin' | 'code' | null>(null);
  const handleCopyShare = async (key: 'user' | 'admin' | 'code', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be blocked in iframe
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [pinEnabled, setPinEnabled] = useState<boolean>(false);
  const [password, setPassword] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Security PIN & Frontend Portal Lock drafts
  const [newAdminPin, setNewAdminPin] = useState('');
  const [newPortalCode, setNewPortalCode] = useState('');
  const [securityBusy, setSecurityBusy] = useState(false);

  const [section, setSectionState] = useState<AdminSection>(() => {
    const saved = readSavedSection(panel);
    if (
      isEgypt &&
      (saved === 'PAID_TASKS' || saved === 'YT_SALARY' || saved === 'TASK_RULES')
    ) {
      return 'OVERVIEW';
    }
    return saved;
  });
  const setSection = useCallback(
    (next: AdminSection) => {
      setSectionState(next);
      saveSection(panel, next);
    },
    [panel],
  );

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Filters & search
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'ALL' | 'KYC_APPROVED' | 'KYC_PENDING' | 'FORCE_WIN' | 'FORCE_LOSS'>('ALL');
  const [txFilter, setTxFilter] = useState<'PENDING' | 'ALL' | 'COMPLETED' | 'REJECTED'>('PENDING');
  const [kycFilter, setKycFilter] = useState<'PENDING' | 'ALL' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [tradeFilter, setTradeFilter] = useState<'ALL' | 'PENDING' | 'WIN' | 'LOSS'>('ALL');

  // Support settings state (passed to AdminSettingsTabs)
  const [tgHandle, setTgHandle] = useState('');
  const [tgUrl, setTgUrl] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supNote, setSupNote] = useState('');

  // Backup/Restore
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  // Add User Form
  const [showAddUser, setShowAddUser] = useState(false);
  const [nuName, setNuName] = useState('');
  const [nuEmail, setNuEmail] = useState('');
  const [nuPhone, setNuPhone] = useState('');
  const [nuPass, setNuPass] = useState('');
  const [nuUsdt, setNuUsdt] = useState('0');
  const [nuSalary, setNuSalary] = useState('0');
  const [nuLevel, setNuLevel] = useState('0');
  const [nuKyc, setNuKyc] = useState<KycStatus>('NOT_SUBMITTED');

  // Tasks & YT Salary
  const [dailyLimitDraft, setDailyLimitDraft] = useState('25');
  const [levelRulesDraft, setLevelRulesDraft] = useState<TaskLevelRule[]>([]);
  const [sitesDraft, setSitesDraft] = useState<ReviewSiteConfig[]>([]);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');
  const [newSiteCat, setNewSiteCat] = useState('Web Review');
  const [newSitePrompt, setNewSitePrompt] = useState('');
  const [salaryDrafts, setSalaryDrafts] = useState<Record<string, string>>({});
  const [paidAmtDrafts, setPaidAmtDrafts] = useState<Record<string, string>>({});
  const [paidPctDrafts, setPaidPctDrafts] = useState<Record<string, string>>({});
  const [paidApprovePct, setPaidApprovePct] = useState<Record<string, number>>({});

  // Edit User Modal
  const [editUser, setEditUser] = useState<UserSession | null>(null);
  const [euName, setEuName] = useState('');
  const [euEmail, setEuEmail] = useState('');
  const [euPhone, setEuPhone] = useState('');
  const [euLevel, setEuLevel] = useState('0');
  const [euScore, setEuScore] = useState('80');
  const [euSalary, setEuSalary] = useState('0');
  const [euCustomPaidAmt, setEuCustomPaidAmt] = useState('');
  const [euCustomPaidPct, setEuCustomPaidPct] = useState('');
  const [euKyc, setEuKyc] = useState<KycStatus>('NOT_SUBMITTED');
  const [euMode, setEuMode] = useState<TradeOutcomeMode>('AUTO');
  const [euNewPass, setEuNewPass] = useState('');
  const [euBalances, setEuBalances] = useState<Record<string, string>>({});
  const [euResetTasks, setEuResetTasks] = useState(false);

  // Edit Order Modal
  const [editOrderCtx, setEditOrderCtx] = useState<{user: UserSession; order: SpotOrder} | null>(null);
  const [eoTotal, setEoTotal] = useState('');
  const [eoPct, setEoPct] = useState('');
  const [eoPnl, setEoPnl] = useState('');
  const [eoPayout, setEoPayout] = useState('');

  // Lazy-loaded Media Modals + in-memory cache so viewing again is instant
  const mediaCacheRef = useRef<Map<string, {frontImage: string; backImage: string; selfieImage: string} | string>>(new Map());
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [receiptModal, setReceiptModal] = useState<{
    user: UserSession;
    tx: WalletTransaction;
    image: string;
  } | null>(null);

  const [kycModal, setKycModal] = useState<{
    user: UserSession;
    images: {frontImage: string; backImage: string; selfieImage: string};
  } | null>(null);

  const [paidTaskModal, setPaidTaskModal] = useState<{
    user: UserSession;
    image: string;
  } | null>(null);

  const noticeTimerRef = useRef<number | null>(null);
  const showNotice = useCallback((msg: string | null) => {
    setActionNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    if (msg) {
      noticeTimerRef.current = window.setTimeout(() => setActionNotice(null), 4000);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const overviewInFlightRef = useRef(false);

  const loadOverview = useCallback(
    async (token: string, options?: {silent?: boolean}) => {
      const silent = Boolean(options?.silent);
      if (overviewInFlightRef.current && silent) return;
      overviewInFlightRef.current = true;
      if (!silent) setLoading(true);
      try {
        const data = await apiFetch<AdminOverviewData>('/api/admin/overview', {token});
        setOverview(data);
        if (!silent) {
          setTgHandle(data.supportConfig.telegramHandle);
          setTgUrl(data.supportConfig.telegramUrl);
          setSupEmail(data.supportConfig.supportEmail);
          setSupNote(data.supportConfig.supportNote);
          if (data.taskConfig) {
            setDailyLimitDraft(String(data.taskConfig.dailyTaskLimit));
            setLevelRulesDraft(data.taskConfig.levelRules.map((r) => ({...r})));
            setSitesDraft(data.taskConfig.reviewSites.map((s) => ({...s})));
          }
        }
        setAuthError(null);
      } catch (err) {
        // Only log out when server explicitly returns 401
        if (err instanceof ApiError && err.status === 401) {
          onSetAdminToken(null);
          setOverview(null);
          setAuthError('Session expired. Please sign in again.');
        } else if (!silent) {
          showNotice(err instanceof Error ? err.message : 'Unable to refresh admin data.');
        }
      } finally {
        overviewInFlightRef.current = false;
        if (!silent) setLoading(false);
      }
    },
    [onSetAdminToken, showNotice],
  );

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
      const timer = window.setInterval(() => {
        if (document.hidden) return;
        loadOverview(adminToken, {silent: true});
      }, 5000);
      const handleVisibility = () => {
        if (!document.hidden) loadOverview(adminToken, {silent: true});
      };
      window.addEventListener('focus', handleVisibility);
      document.addEventListener('visibilitychange', handleVisibility);
      return () => {
        window.clearInterval(timer);
        window.removeEventListener('focus', handleVisibility);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }
    apiFetch<{needsSetup: boolean; pinEnabled?: boolean}>(`/api/admin/status?panel=${panel}`)
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setPinEnabled(Boolean(res.pinEnabled));
      })
      .catch(() => {
        setNeedsSetup(false);
        setPinEnabled(false);
      });
  }, [adminToken, loadOverview, panel]);

  const syncAll = useCallback(
    async (notice?: string) => {
      if (!adminToken) return;
      // Parallel refresh so admin actions feel snappy
      await Promise.all([
        loadOverview(adminToken),
        onRefreshActiveUser().catch(() => {}),
        onRefreshConfig().catch(() => {}),
      ]);
      if (notice) showNotice(notice);
    },
    [adminToken, loadOverview, onRefreshActiveUser, onRefreshConfig, showNotice],
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const endpoint = needsSetup ? '/api/admin/claim' : '/api/admin/login';
      const bodyPayload: {password: string; panel: 'main' | 'egypt'; pin?: string} = {
        password,
        panel,
      };
      if (loginPin.trim()) bodyPayload.pin = loginPin.trim();
      const res = await apiFetch<{token: string; pinEnabled?: boolean}>(endpoint, {
        method: 'POST',
        body: bodyPayload,
      });
      if (res.pinEnabled !== undefined) setPinEnabled(Boolean(res.pinEnabled));
      onSetAdminToken(res.token);
      setPassword('');
      setLoginPin('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUpdateSecurity = async (patch: {adminPin?: string | null; portalCode?: string | null}, msg: string) => {
    if (!adminToken) return;
    setSecurityBusy(true);
    try {
      const res = await apiFetch<{security: {pinEnabled: boolean; portalLockEnabled: boolean}}>(
        '/api/admin/security',
        {method: 'PATCH', token: adminToken, body: patch},
      );
      setPinEnabled(res.security.pinEnabled);
      setOverview((prev) => (prev ? {...prev, security: res.security} : prev));
      if (patch.adminPin !== undefined) setNewAdminPin('');
      if (patch.portalCode !== undefined) setNewPortalCode('');
      await onRefreshConfig().catch(() => {});
      showNotice(msg);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update security settings.');
    } finally {
      setSecurityBusy(false);
    }
  };

  // Lazy media loaders
  const openReceiptModal = async (user: UserSession, tx: WalletTransaction) => {
    if (!adminToken) return;
    setMediaError(null);
    const cacheKey = `tx:${user.id}:${tx.id}`;
    const cached = mediaCacheRef.current.get(cacheKey);
    if (typeof cached === 'string') {
      setReceiptModal({user, tx, image: cached});
      return;
    }
    if (tx.receiptImage) {
      mediaCacheRef.current.set(cacheKey, tx.receiptImage);
      setReceiptModal({user, tx, image: tx.receiptImage});
      return;
    }
    setReceiptModal({user, tx, image: ''});
    setMediaLoading(true);
    try {
      const res = await apiFetch<{receiptImage: string}>(
        `/api/admin/users/${user.id}/transactions/${tx.id}/receipt`,
        {token: adminToken},
      );
      mediaCacheRef.current.set(cacheKey, res.receiptImage);
      setReceiptModal({user, tx, image: res.receiptImage});
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Failed to load receipt screenshot.');
    } finally {
      setMediaLoading(false);
    }
  };

  const openKycModal = async (user: UserSession) => {
    if (!adminToken || !user.kyc) return;
    setMediaError(null);
    const cacheKey = `kyc:${user.id}`;
    const cached = mediaCacheRef.current.get(cacheKey);
    if (cached && typeof cached === 'object') {
      setKycModal({user, images: cached});
      return;
    }
    if (user.kyc.frontImage || user.kyc.backImage || user.kyc.selfieImage) {
      const imgs = {
        frontImage: user.kyc.frontImage,
        backImage: user.kyc.backImage,
        selfieImage: user.kyc.selfieImage,
      };
      mediaCacheRef.current.set(cacheKey, imgs);
      setKycModal({user, images: imgs});
      return;
    }
    setKycModal({user, images: {frontImage: '', backImage: '', selfieImage: ''}});
    setMediaLoading(true);
    try {
      const res = await apiFetch<{frontImage: string; backImage: string; selfieImage: string}>(
        `/api/admin/users/${user.id}/kyc-images`,
        {token: adminToken},
      );
      mediaCacheRef.current.set(cacheKey, res);
      setKycModal({user, images: res});
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Failed to load KYC images.');
    } finally {
      setMediaLoading(false);
    }
  };

  const openPaidTaskModal = async (user: UserSession) => {
    if (!adminToken || !user.taskState?.pendingPaidTask) return;
    setMediaError(null);
    const pt = user.taskState.pendingPaidTask;
    const cacheKey = `task:${user.id}:${pt.id}`;
    const cached = mediaCacheRef.current.get(cacheKey);
    if (typeof cached === 'string') {
      setPaidTaskModal({user, image: cached});
      return;
    }
    if (pt.receiptImage) {
      mediaCacheRef.current.set(cacheKey, pt.receiptImage);
      setPaidTaskModal({user, image: pt.receiptImage});
      return;
    }
    setPaidTaskModal({user, image: ''});
    setMediaLoading(true);
    try {
      const res = await apiFetch<{receiptImage: string}>(`/api/admin/tasks/${user.id}/receipt`, {
        token: adminToken,
      });
      mediaCacheRef.current.set(cacheKey, res.receiptImage);
      setPaidTaskModal({user, image: res.receiptImage});
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Failed to load task proof.');
    } finally {
      setMediaLoading(false);
    }
  };

  // Actions
  const handleGlobalMode = async (mode: TradeOutcomeMode) => {
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        token: adminToken,
        body: {defaultTradeMode: mode},
      });
      await syncAll(`Global trade mode set to ${mode.replace('_', ' ')}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleExportBackup = async () => {
    if (!adminToken) return;
    setBackupBusy(true);
    try {
      const snapshot = await apiFetch<unknown>('/api/admin/backup', {token: adminToken});
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `anchoragcoin-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showNotice('Backup downloaded successfully.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Backup download failed.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !adminToken) return;
    setBackupBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const res = await apiFetch<{restoredUsers: number; totalUsers: number}>('/api/admin/restore', {
        method: 'POST',
        token: adminToken,
        body: parsed,
      });
      await syncAll(`Restored ${res.restoredUsers} users (Total: ${res.totalUsers}).`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Invalid backup JSON file.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        token: adminToken,
        body: {
          displayName: nuName.trim(),
          email: nuEmail.trim(),
          phone: nuPhone.trim(),
          password: nuPass,
          usdtBalance: Number(nuUsdt) || 0,
          youtubeSalaryUsdt: Number(nuSalary) || 0,
          level: Number(nuLevel) || 0,
          kycStatus: nuKyc,
        },
      });
      setNuName('');
      setNuEmail('');
      setNuPhone('');
      setNuPass('');
      setNuUsdt('0');
      setNuSalary('0');
      setShowAddUser(false);
      await syncAll(isEgypt ? 'New Egypt customer created.' : 'New user created.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Create user failed.');
    }
  };

  const handleQuickAdjust = async (userId: string, delta: number) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/users/${userId}/balance`, {
        method: 'POST',
        token: adminToken,
        body: {asset: 'USDT', deltaUsdt: delta, note: delta > 0 ? 'Admin Credit' : 'Admin Debit'},
      });
      await syncAll(`Balance adjusted ${delta > 0 ? '+' : ''}${delta} USDT.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Balance adjustment failed.');
    }
  };

  const handleQuickUserMode = async (userId: string, mode: TradeOutcomeMode) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        token: adminToken,
        body: {tradeMode: mode},
      });
      await syncAll(`User trade mode set to ${mode.replace('_', ' ')}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Mode update failed.');
    }
  };

  const handleDeleteUser = async (userId: string, name: string) => {
    if (!adminToken) return;
    if (!window.confirm(`Delete user "${name}" and all their records permanently?`)) return;
    try {
      await apiFetch(`/api/admin/users/${userId}`, {method: 'DELETE', token: adminToken});
      await syncAll('User deleted.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const openEditUserModal = (u: UserSession) => {
    setEditUser(u);
    setEuName(u.displayName);
    setEuEmail(u.email);
    setEuPhone(u.phone || '');
    setEuLevel(String(u.level ?? 0));
    setEuScore(String(u.creditScore ?? 80));
    setEuSalary(String(u.youtubeSalaryUsdt ?? 0));
    setEuCustomPaidAmt(u.customPaidAmountUsdt ? String(u.customPaidAmountUsdt) : '');
    setEuCustomPaidPct(u.customPaidProfitPct ? String(u.customPaidProfitPct) : '');
    setEuKyc(u.kycStatus);
    setEuMode(u.tradeMode ?? 'AUTO');
    setEuNewPass('');
    setEuResetTasks(false);
    const b: Record<string, string> = {};
    for (const c of ALL_COINS) b[c] = String(u.balances[c] ?? 0);
    setEuBalances(b);
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editUser) return;
    const balances: Record<string, number> = {};
    for (const c of ALL_COINS) {
      const n = Number(euBalances[c]);
      if (Number.isFinite(n) && n >= 0) balances[c] = n;
    }
    try {
      await apiFetch(`/api/admin/users/${editUser.id}`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          displayName: euName.trim(),
          email: euEmail.trim(),
          phone: euPhone.trim(),
          level: Number(euLevel) || 0,
          creditScore: Number(euScore) || 80,
          youtubeSalaryUsdt: Number(euSalary) || 0,
          customPaidAmountUsdt: euCustomPaidAmt.trim() ? Number(euCustomPaidAmt) : null,
          customPaidProfitPct: euCustomPaidPct.trim() ? Number(euCustomPaidPct) : null,
          resetDailyTasks: euResetTasks,
          region: 'USA',
          language: 'English',
          kycStatus: euKyc,
          tradeMode: euMode,
          balances,
          ...(euNewPass.length >= 6 ? {newPassword: euNewPass} : {}),
        },
      });
      setEditUser(null);
      await syncAll('User updated.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Save user failed.');
    }
  };

  const handleTxStatus = async (userId: string, txId: string, status: 'COMPLETED' | 'REJECTED') => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/transactions/${userId}/${txId}`, {
        method: 'PATCH',
        token: adminToken,
        body: {status},
      });
      setReceiptModal(null);
      await syncAll(`Transfer ${status === 'COMPLETED' ? 'approved' : 'rejected'}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Transfer update failed.');
    }
  };

  const handleDeleteTx = async (userId: string, txId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/transactions/${userId}/${txId}`, {method: 'DELETE', token: adminToken});
      await syncAll('Transaction deleted.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleKycDecision = async (userId: string, decision: KycStatus) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/kyc/${userId}`, {
        method: 'POST',
        token: adminToken,
        body: {decision},
      });
      setKycModal(null);
      await syncAll(`KYC marked ${decision}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'KYC update failed.');
    }
  };

  const handleDeleteKyc = async (userId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/kyc/${userId}`, {method: 'DELETE', token: adminToken});
      mediaCacheRef.current.delete(`kyc:${userId}`);
      setKycModal(null);
      await syncAll('KYC record deleted.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Delete KYC failed.');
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
        body: {decision, profitPct},
      });
      setPaidTaskModal(null);
      await syncAll(`Paid task ${decision === 'APPROVED' ? 'approved & credited' : 'rejected'}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Decision failed.');
    }
  };

  const handleSaveUserSalary = async (user: UserSession) => {
    if (!adminToken) return;
    const rawSal = salaryDrafts[user.id] ?? String(user.youtubeSalaryUsdt ?? 0);
    const rawAmt = paidAmtDrafts[user.id] ?? (user.customPaidAmountUsdt ? String(user.customPaidAmountUsdt) : '');
    const rawPct = paidPctDrafts[user.id] ?? (user.customPaidProfitPct ? String(user.customPaidProfitPct) : '');
    try {
      await Promise.all([
        apiFetch(`/api/admin/users/${user.id}/salary`, {
          method: 'POST',
          token: adminToken,
          body: {youtubeSalaryUsdt: Number(rawSal) || 0},
        }),
        apiFetch(`/api/admin/users/${user.id}`, {
          method: 'PATCH',
          token: adminToken,
          body: {
            customPaidAmountUsdt: rawAmt.trim() ? Number(rawAmt) : null,
            customPaidProfitPct: rawPct.trim() ? Number(rawPct) : null,
          },
        }),
      ]);
      await syncAll(`${user.displayName}'s YT Salary & task rules updated.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Salary update failed.');
    }
  };

  const handleSaveTaskConfig = async () => {
    if (!adminToken) return;
    try {
      await apiFetch('/api/admin/task-config', {
        method: 'PATCH',
        token: adminToken,
        body: {
          dailyTaskLimit: Number(dailyLimitDraft) || 25,
          levelRules: levelRulesDraft,
          reviewSites: sitesDraft,
        },
      });
      await syncAll('Task rules & review sites saved.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Task config save failed.');
    }
  };

  const handleAddSite = () => {
    if (!newSiteName.trim()) return;
    setSitesDraft((prev) => [
      ...prev,
      {
        id: `site_${Date.now()}`,
        name: newSiteName.trim(),
        url: newSiteUrl.trim() || 'https://anchoragcoin.io',
        category: newSiteCat.trim() || 'Web Review',
        prompt: newSitePrompt.trim() || 'Review website and submit rating.',
        active: true,
      },
    ]);
    setNewSiteName('');
    setNewSiteUrl('');
    setNewSitePrompt('');
  };

  const handleSettleTrade = async (userId: string, orderId: string, outcome: 'WIN' | 'LOSS') => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/orders/${userId}/${orderId}/settle`, {
        method: 'POST',
        token: adminToken,
        body: {outcome},
      });
      await syncAll(`Trade settled as ${outcome}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Settle failed.');
    }
  };

  const handleSaveEditOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editOrderCtx) return;
    try {
      await apiFetch(`/api/admin/orders/${editOrderCtx.user.id}/${editOrderCtx.order.id}`, {
        method: 'PATCH',
        token: adminToken,
        body: {
          totalUsdt: Number(eoTotal),
          profitPct: Number(eoPct),
          pnlUsdt: Number(eoPnl),
          payoutUsdt: Number(eoPayout),
        },
      });
      setEditOrderCtx(null);
      await syncAll('Trade order updated.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Order update failed.');
    }
  };

  const handleDeleteOrder = async (userId: string, orderId: string) => {
    if (!adminToken) return;
    try {
      await apiFetch(`/api/admin/orders/${userId}/${orderId}`, {method: 'DELETE', token: adminToken});
      await syncAll('Trade deleted.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Delete trade failed.');
    }
  };

  // Memoized derived lists (keeps scrolling & filtering buttery fast)
  const users = overview?.users ?? [];

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'KYC_APPROVED' && u.kycStatus !== 'APPROVED') return false;
      if (userFilter === 'KYC_PENDING' && u.kycStatus !== 'PENDING') return false;
      if (userFilter === 'FORCE_WIN' && u.tradeMode !== 'FORCE_WIN') return false;
      if (userFilter === 'FORCE_LOSS' && u.tradeMode !== 'FORCE_LOSS') return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  const allTransfers = useMemo(
    () =>
      users
        .flatMap((u) =>
          u.transactions
            .filter((t) => t.type === 'DEPOSIT' || t.type === 'WITHDRAW')
            .map((tx) => ({user: u, tx})),
        )
        .sort((a, b) => new Date(b.tx.createdAt).getTime() - new Date(a.tx.createdAt).getTime()),
    [users],
  );

  const pendingDeposits = useMemo(
    () => allTransfers.filter((i) => i.tx.type === 'DEPOSIT' && i.tx.status === 'PENDING'),
    [allTransfers],
  );

  const pendingWithdrawals = useMemo(
    () => allTransfers.filter((i) => i.tx.type === 'WITHDRAW' && i.tx.status === 'PENDING'),
    [allTransfers],
  );

  const visibleDeposits = useMemo(
    () =>
      allTransfers.filter(
        (i) => i.tx.type === 'DEPOSIT' && (txFilter === 'ALL' || i.tx.status === txFilter),
      ),
    [allTransfers, txFilter],
  );

  const visibleWithdrawals = useMemo(
    () =>
      allTransfers.filter(
        (i) => i.tx.type === 'WITHDRAW' && (txFilter === 'ALL' || i.tx.status === txFilter),
      ),
    [allTransfers, txFilter],
  );

  const pendingTransfers = useMemo(
    () => allTransfers.filter((i) => i.tx.status === 'PENDING'),
    [allTransfers],
  );

  const settingsSectionMap: Partial<Record<AdminSection, SettingsSubTab>> = {
    SUPPORT: 'SUPPORT',
    NETWORKS: 'NETWORKS',
    COINS: 'COINS',
    PLANS: 'PLANS',
    REFS: 'REFS',
    ALERTS: 'ALERTS',
  };
  const activeSettingsTab = settingsSectionMap[section];

  const kycUsers = useMemo(
    () =>
      users.filter((u) => {
        if (kycFilter === 'ALL') return u.kyc !== null || u.kycStatus !== 'NOT_SUBMITTED';
        return u.kycStatus === kycFilter;
      }),
    [users, kycFilter],
  );

  const pendingKycUsers = useMemo(() => users.filter((u) => u.kycStatus === 'PENDING'), [users]);

  const pendingPaidTasks = useMemo(
    () => users.filter((u) => u.taskState?.pendingPaidTask?.status === 'PENDING'),
    [users],
  );

  const allTrades = useMemo(
    () =>
      users
        .flatMap((u) => u.orders.map((order) => ({user: u, order})))
        .sort((a, b) => new Date(b.order.createdAt).getTime() - new Date(a.order.createdAt).getTime()),
    [users],
  );

  const visibleTrades = useMemo(
    () => (tradeFilter === 'ALL' ? allTrades : allTrades.filter((i) => i.order.outcome === tradeFilter)),
    [allTrades, tradeFilter],
  );

  // ---- Login / Claim Gate ----
  if (!adminToken) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8EA4C4] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to App</span>
          </button>

          <form onSubmit={handleAuthSubmit} className="ac-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#22D3EE]/12 border border-[#22D3EE]/35 flex items-center justify-center text-[#22D3EE]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[#E6EEF8]">
                  {isEgypt
                    ? needsSetup
                      ? 'Set Egypt Admin Password'
                      : 'Egypt Admin Control Center'
                    : needsSetup
                      ? 'Set Admin Password'
                      : 'Admin Control Center'}
                </h1>
                <p className="text-xs text-[#8EA4C4]">
                  {needsSetup
                    ? isEgypt
                      ? 'First-time setup — create password for Egypt country panel (6+ chars).'
                      : 'First-time setup — create your admin password (6+ chars).'
                    : isEgypt
                      ? 'Manage Egypt country users, KYC, trades & payouts separately.'
                      : 'Your session stays signed in even after refreshing.'}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="admin-login-pw" className="block text-xs text-[#9FB3D1] mb-1.5">
                {isEgypt ? 'Egypt Admin Password' : 'Admin Password'}
              </label>
              <input
                id="admin-login-pw"
                type="password"
                required
                minLength={6}
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm text-[#E6EEF8] outline-none focus:border-[#22D3EE]"
              />
            </div>

            {(needsSetup || pinEnabled) && (
              <div>
                <label htmlFor="admin-login-pin" className="block text-xs text-[#9FB3D1] mb-1.5">
                  {needsSetup
                    ? 'Security PIN (Optional · 4–8 digits)'
                    : 'Security PIN (Required)'}
                </label>
                <input
                  id="admin-login-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  required={Boolean(!needsSetup && pinEnabled)}
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder={needsSetup ? 'e.g. 1234 (optional)' : 'Enter 4–8 digit PIN'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm font-mono tracking-widest text-[#E6EEF8] placeholder:tracking-normal outline-none focus:border-[#22D3EE]"
                />
              </div>
            )}

            {authError && (
              <div className="rounded-xl px-3 py-2 bg-[#F43F5E]/10 border border-[#F43F5E]/30 text-xs text-[#FB7185]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] disabled:opacity-60 text-[#04101D] font-bold text-sm cursor-pointer"
            >
              {authBusy
                ? 'Verifying...'
                : needsSetup
                  ? isEgypt
                    ? 'Claim Egypt Admin Access'
                    : 'Claim Admin Access'
                  : isEgypt
                    ? 'Enter Egypt Admin Panel'
                    : 'Enter Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  type NavItem = {
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    urgent?: boolean;
  };

  const navGroups: Array<{heading: string; items: NavItem[]}> = [
    {
      heading: 'Main',
      items: [
        {id: 'OVERVIEW', label: 'Overview', icon: LayoutDashboard},
        {id: 'USERS', label: 'Users', icon: Users, badge: overview?.stats.totalUsers},
        {
          id: 'KYC',
          label: 'KYC Queue',
          icon: ShieldCheck,
          badge: overview?.stats.pendingKycCount || undefined,
          urgent: true,
        },
      ],
    },
    {
      heading: 'Money & Orders',
      items: [
        {
          id: 'DEPOSITS',
          label: 'Deposits',
          icon: ArrowDownLeft,
          badge: pendingDeposits.length || undefined,
          urgent: true,
        },
        {
          id: 'WITHDRAWALS',
          label: 'Withdrawals',
          icon: ArrowUpRight,
          badge: pendingWithdrawals.length || undefined,
          urgent: true,
        },
        {id: 'TRADES', label: 'Trades', icon: TrendingUp},
      ],
    },
    ...(!isEgypt
      ? [
          {
            heading: 'Tasks & Rewards',
            items: [
              {
                id: 'PAID_TASKS' as AdminSection,
                label: 'Paid Tasks',
                icon: Award,
                badge: overview?.stats.pendingPaidTasksCount || undefined,
                urgent: true,
              },
              {id: 'YT_SALARY' as AdminSection, label: 'YT Salary', icon: Youtube},
              {id: 'TASK_RULES' as AdminSection, label: 'Task Rules', icon: ListChecks},
            ],
          },
        ]
      : []),
    {
      heading: 'Platform Controls',
      items: [
        {id: 'SUPPORT', label: 'Telegram Support', icon: MessageCircle},
        {id: 'NETWORKS', label: 'Networks', icon: Network},
        {id: 'COINS', label: 'Coins', icon: Coins, badge: overview?.coinConfigs.length || undefined},
        {id: 'PLANS', label: 'Mining Plans', icon: Cpu, badge: overview?.miningPlans.length || undefined},
        {id: 'REFS', label: 'Referrals', icon: Gift, badge: overview?.referralCodes.length || undefined},
        {id: 'ALERTS', label: 'Alerts & Tickets', icon: Bell},
      ],
    },
  ];

  const navItems: NavItem[] = navGroups.flatMap((g) => g.items);

  const renderTransferCard = ({user, tx}: {user: UserSession; tx: WalletTransaction}) => {
    const isWithdraw = tx.type === 'WITHDRAW';
    const hasProof = Boolean(tx.hasReceiptImage || tx.receiptImage);
    const ytUsed = tx.fromSalaryUsdt ?? 0;
    const spotUsed = tx.fromSpotUsdt ?? tx.amountUsdt;
    return (
      <div
        key={`${user.id}-${tx.id}`}
        className="ac-card rounded-2xl p-4 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                  isWithdraw
                    ? 'bg-[#F59E0B]/15 text-[#FBBF24]'
                    : 'bg-[#10B981]/15 text-[#34D399]'
                }`}
              >
                {tx.type}
              </span>
              <span className="font-bold text-sm text-[#E6EEF8] font-mono tabular-nums">
                {tx.assetAmount} {tx.asset}
              </span>
              <span className="text-[#8EA4C4]">({tx.network})</span>
              <span
                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                  tx.status === 'PENDING'
                    ? 'bg-[#F59E0B]/15 text-[#FBBF24]'
                    : tx.status === 'COMPLETED'
                      ? 'bg-[#10B981]/15 text-[#34D399]'
                      : 'bg-[#F43F5E]/15 text-[#FB7185]'
                }`}
              >
                {tx.status}
              </span>
            </div>
            <div className="text-[11px] text-[#9FB3D1] mt-1">
              <strong className="text-[#E6EEF8]">{user.displayName}</strong> · UID {user.uid} · LVL {user.level} · {user.kycStatus}
            </div>
            <div className="text-[11px] text-[#7A90B0] truncate">
              {user.email} {user.phone ? `· ${user.phone}` : ''} · {formatShortDate(tx.createdAt)}
            </div>
          </div>

          <div className="text-right font-mono tabular-nums shrink-0">
            <div className="text-sm font-bold text-[#E6EEF8]">${formatMoney(tx.amountUsdt)}</div>
            <div className="text-[10px] text-[#7A90B0]">Fee: ${formatMoney(tx.feeUsdt)}</div>
          </div>
        </div>

        {isWithdraw && !isEgypt && (
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A] p-2.5 text-[11px]">
            <div>
              <div className="text-[#7A90B0]">From YT Salary</div>
              <div className="font-mono font-bold text-[#FBBF24]">${formatMoney(ytUsed)}</div>
            </div>
            <div>
              <div className="text-[#7A90B0]">Withdrawal Amt</div>
              <div className="font-mono font-bold text-[#22D3EE]">${formatMoney(spotUsed)}</div>
            </div>
            <div>
              <div className="text-[#7A90B0]">Total Withdrawal</div>
              <div className="font-mono font-bold text-[#34D399]">
                ${formatMoney(ytUsed + spotUsed)}
              </div>
            </div>
          </div>
        )}
        {isWithdraw && isEgypt && (
          <div className="flex items-center justify-between rounded-xl bg-[#0D1628] border border-[#1E2E4A] px-3 py-2 text-[11px]">
            <span className="text-[#7A90B0]">Total Withdrawal Amount</span>
            <span className="font-mono font-bold text-[#34D399]">
              ${formatMoney(tx.amountUsdt)}
            </span>
          </div>
        )}

        {tx.reference && (
          <div className="text-[11px] font-mono text-[#8EA4C4] break-all bg-[#0D1628] px-2.5 py-1.5 rounded-lg border border-[#182640]">
            {tx.reference}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {hasProof && (
            <button
              type="button"
              onClick={() => openReceiptModal(user, tx)}
              className="px-3 py-1.5 rounded-lg bg-[#22D3EE]/12 border border-[#22D3EE]/30 text-[#22D3EE] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View Screenshot</span>
            </button>
          )}
          {tx.status !== 'COMPLETED' && (
            <button
              type="button"
              onClick={() => handleTxStatus(user.id, tx.id, 'COMPLETED')}
              className="px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#04101D] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve</span>
            </button>
          )}
          {tx.status !== 'REJECTED' && (
            <button
              type="button"
              onClick={() => handleTxStatus(user.id, tx.id, 'REJECTED')}
              className="px-3 py-1.5 rounded-lg bg-[#F43F5E]/15 border border-[#F43F5E]/35 text-[#FB7185] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Reject</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleDeleteTx(user.id, tx.id)}
            className="px-2.5 py-1.5 rounded-lg bg-[#162238] border border-[#22324F] text-[#8EA4C4] hover:text-[#FB7185] font-semibold cursor-pointer ml-auto"
          >
            Delete
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#080E1A]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 border-r border-[#1E2E4A] bg-[#0B1220] p-4 gap-5">
        <div className="space-y-1 px-1">
          <div className="text-base font-extrabold tracking-tight text-[#E6EEF8]">
            {isEgypt ? (
              <>
                Egypt<span className="text-[#FCD34D]">Admin</span>
              </>
            ) : (
              <>
                Anchorag<span className="text-[#22D3EE]">Admin</span>
              </>
            )}
          </div>
          <div className="text-[11px] text-[#7A90B0]">
            {isEgypt ? 'Egypt Country Dashboard' : 'Main Dashboard (USA)'}
          </div>
        </div>

        <nav className="flex flex-col gap-4 flex-1 overflow-y-auto pr-0.5" aria-label="Admin sections">
          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#5A7194]">
                {group.heading}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#22D3EE]/15 text-[#22D3EE] border border-[#22D3EE]/35'
                        : 'text-[#8EA4C4] hover:bg-[#131F35] hover:text-[#E6EEF8] border border-transparent'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono tabular-nums shrink-0 ${
                          item.urgent
                            ? 'bg-[#F59E0B]/20 text-[#FBBF24]'
                            : 'bg-[#162238] text-[#9FB3D1]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="space-y-2 pt-3 border-t border-[#182640]">
          <button
            type="button"
            onClick={onBack}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A] text-xs font-semibold text-[#C6D5EA] hover:border-[#22D3EE]/40 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to App</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSetAdminToken(null);
              setOverview(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F43F5E]/10 border border-[#F43F5E]/25 text-xs font-semibold text-[#FB7185] cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock Admin</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 bg-[#0B1220]/95 backdrop-blur border-b border-[#1E2E4A] px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to app"
                className="lg:hidden p-2 rounded-lg bg-[#0D1628] border border-[#1E2E4A] text-[#C6D5EA] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base lg:text-lg font-bold text-[#E6EEF8] truncate">
                  {isEgypt ? 'Egypt · ' : ''}
                  {navItems.find((n) => n.id === section)?.label ?? 'Dashboard'}
                </h1>
                {overview && (
                  <div className="text-[11px] text-[#7A90B0] truncate">
                    {isEgypt ? 'Region: Egypt · ' : 'Region: USA · '}
                    Trade Mode:{' '}
                    <span className="font-bold text-[#22D3EE]">
                      {overview.defaultTradeMode.replace('_', ' ')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => syncAll('Synced latest data.')}
                disabled={loading}
                aria-label="Refresh admin data"
                className="px-3 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] hover:border-[#22D3EE]/50 text-xs font-semibold text-[#C6D5EA] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSetAdminToken(null);
                  setOverview(null);
                }}
                aria-label="Lock admin"
                className="lg:hidden p-2 rounded-lg bg-[#F43F5E]/10 border border-[#F43F5E]/30 text-[#FB7185] cursor-pointer"
              >
                <Lock className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Scrollable Tab Bar */}
          <div className="lg:hidden flex gap-1.5 overflow-x-auto pt-3 pb-0.5 no-scrollbar">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-[#22D3EE] text-[#04101D]'
                      : 'bg-[#0D1628] border border-[#1E2E4A] text-[#8EA4C4]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-1 rounded text-[10px] font-mono ${
                        active ? 'bg-[#04101D]/20 text-[#04101D]' : 'bg-[#F59E0B]/20 text-[#FBBF24]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Notice Toast */}
        {actionNotice && (
          <div className="mx-4 lg:mx-6 mt-3 rounded-xl px-4 py-2.5 bg-[#22D3EE]/12 border border-[#22D3EE]/35 text-xs font-semibold text-[#22D3EE] flex items-center justify-between gap-2">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              aria-label="Dismiss notice"
              className="text-[#22D3EE] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Section Body */}
        <div className="flex-1 p-4 lg:p-6 space-y-5">
          {!overview && loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-xs text-[#8EA4C4]">
              <RefreshCw className="w-6 h-6 animate-spin text-[#22D3EE]" />
              <span>Loading dashboard...</span>
            </div>
          ) : !overview ? null : (
            <>
              {/* 1. OVERVIEW */}
              {section === 'OVERVIEW' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="ac-card rounded-2xl p-4 space-y-1">
                      <div className="text-[11px] font-semibold text-[#8EA4C4]">Total Users</div>
                      <div className="text-2xl font-extrabold font-mono tabular-nums text-[#E6EEF8]">
                        {overview.stats.totalUsers}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('DEPOSITS')}
                      className="ac-card rounded-2xl p-4 space-y-1 text-left hover:border-[#F59E0B]/50 transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-semibold text-[#8EA4C4]">Pending Transfers</div>
                      <div className="text-2xl font-extrabold font-mono tabular-nums text-[#FBBF24]">
                        {overview.stats.pendingTransfersCount}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('KYC')}
                      className="ac-card rounded-2xl p-4 space-y-1 text-left hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-semibold text-[#8EA4C4]">Pending KYC</div>
                      <div className="text-2xl font-extrabold font-mono tabular-nums text-[#22D3EE]">
                        {overview.stats.pendingKycCount}
                      </div>
                    </button>
                    <div className="ac-card rounded-2xl p-4 space-y-1">
                      <div className="text-[11px] font-semibold text-[#8EA4C4]">
                        {isEgypt ? 'Total USDT Balance' : 'Total USDT + YT Salary'}
                      </div>
                      <div className="text-xl lg:text-2xl font-extrabold font-mono tabular-nums text-[#34D399] truncate">
                        ${formatMoney(overview.stats.totalUsdt)}
                      </div>
                    </div>
                  </div>

                  {/* Global Trade Outcome Control */}
                  <div className="ac-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#E6EEF8]">Global Trade Win / Loss Control</div>
                      <div className="text-xs text-[#7A90B0]">
                        Applies to all users unless overridden individually.
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {(['AUTO', 'FORCE_WIN', 'FORCE_LOSS'] as TradeOutcomeMode[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleGlobalMode(m)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            overview.defaultTradeMode === m
                              ? m === 'FORCE_WIN'
                                ? 'bg-[#10B981] text-[#04101D]'
                                : m === 'FORCE_LOSS'
                                  ? 'bg-[#F43F5E] text-white'
                                  : 'bg-[#22D3EE] text-[#04101D]'
                              : 'bg-[#0D1628] border border-[#22324F] text-[#8EA4C4] hover:text-white'
                          }`}
                        >
                          {m === 'AUTO' ? 'Auto' : m === 'FORCE_WIN' ? 'Force WIN' : 'Force LOSS'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Dedicated Region-Locked Share Links */}
                  <div
                    className={`ac-card rounded-2xl p-4 space-y-3 border ${
                      isEgypt ? 'border-[#F59E0B]/35' : 'border-[#22D3EE]/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link2
                          className={`w-4 h-4 ${isEgypt ? 'text-[#FCD34D]' : 'text-[#22D3EE]'}`}
                          aria-hidden="true"
                        />
                        <div>
                          <div className="text-sm font-bold text-[#E6EEF8]">
                            {isEgypt ? 'Egypt Portal Links & Code' : 'USA Portal Links & Code'}
                          </div>
                          <div className="text-[11px] text-[#7A90B0]">
                            Auto-uses your live domain on Hostinger — strictly locked to {isEgypt ? 'Egypt' : 'USA'} data.
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <div className="rounded-xl bg-[#0D1628] border border-[#1E2E4A] px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A90B0]">
                            User Link
                          </div>
                          <div className="text-xs font-mono text-[#E6EEF8] truncate" title={shareLinks.userUrl}>
                            {shareLinks.userUrl}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={shareLinks.userUrl}
                            className="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-[#162238] border border-[#22324F] text-[#E6EEF8] hover:border-[#22D3EE]/50"
                          >
                            Open
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyShare('user', shareLinks.userUrl)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                              isEgypt
                                ? 'bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/25'
                                : 'bg-[#22D3EE]/15 text-[#22D3EE] hover:bg-[#22D3EE]/25'
                            }`}
                          >
                            {copiedKey === 'user' ? (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{copiedKey === 'user' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#0D1628] border border-[#1E2E4A] px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A90B0]">
                            Admin Link
                          </div>
                          <div className="text-xs font-mono text-[#E6EEF8] truncate" title={shareLinks.adminUrl}>
                            {shareLinks.adminUrl}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={shareLinks.adminUrl}
                            className="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-[#162238] border border-[#22324F] text-[#E6EEF8] hover:border-[#22D3EE]/50"
                          >
                            Open
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyShare('admin', shareLinks.adminUrl)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                              isEgypt
                                ? 'bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/25'
                                : 'bg-[#22D3EE]/15 text-[#22D3EE] hover:bg-[#22D3EE]/25'
                            }`}
                          >
                            {copiedKey === 'admin' ? (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{copiedKey === 'admin' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#0D1628] border border-[#1E2E4A] px-3 py-2 flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A90B0]">
                            Default Invite Code
                          </div>
                          <div
                            className={`text-xs font-mono font-bold truncate ${
                              isEgypt ? 'text-[#FCD34D]' : 'text-[#22D3EE]'
                            }`}
                          >
                            {defaultCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyShare('code', defaultCode)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                            isEgypt
                              ? 'bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/25'
                              : 'bg-[#22D3EE]/15 text-[#22D3EE] hover:bg-[#22D3EE]/25'
                          }`}
                        >
                          {copiedKey === 'code' ? (
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{copiedKey === 'code' ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Security PIN & Portal Access Code Control */}
                  <div className="ac-card rounded-2xl p-4 space-y-3 border border-[#1E2E4A]">
                    <div className="flex items-center gap-2">
                      <Lock
                        className={`w-4 h-4 ${isEgypt ? 'text-[#FCD34D]' : 'text-[#22D3EE]'}`}
                        aria-hidden="true"
                      />
                      <div>
                        <div className="text-sm font-bold text-[#E6EEF8]">
                          {isEgypt ? 'Egypt Security PIN & Access Code' : 'USA Security PIN & Access Code'}
                        </div>
                        <div className="text-[11px] text-[#7A90B0]">
                          Protect this admin login with a PIN and optionally lock the {isEgypt ? '/egypt' : '/usa'} frontend with a code or PIN.
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-[#0D1628] border border-[#1E2E4A] p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#E6EEF8]">Admin Login Security PIN</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              overview.security?.pinEnabled
                                ? 'bg-[#10B981]/15 text-[#34D399]'
                                : 'bg-[#64748B]/20 text-[#94A3B8]'
                            }`}
                          >
                            {overview.security?.pinEnabled ? 'PIN ON' : 'OFF'}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={8}
                            value={newAdminPin}
                            onChange={(e) => setNewAdminPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                            placeholder="4–8 digit PIN"
                            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#080E1A] border border-[#22324F] font-mono text-[#E6EEF8] outline-none focus:border-[#22D3EE]"
                          />
                          <button
                            type="button"
                            disabled={securityBusy || !newAdminPin.trim()}
                            onClick={() =>
                              handleUpdateSecurity(
                                {adminPin: newAdminPin.trim()},
                                `${isEgypt ? 'Egypt' : 'USA'} Admin Security PIN updated.`,
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#22D3EE] text-[#04101D] font-bold cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            Save PIN
                          </button>
                          {overview.security?.pinEnabled && (
                            <button
                              type="button"
                              disabled={securityBusy}
                              onClick={() =>
                                handleUpdateSecurity(
                                  {adminPin: ''},
                                  `${isEgypt ? 'Egypt' : 'USA'} Admin Security PIN removed.`,
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer shrink-0"
                            >
                              Off
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#0D1628] border border-[#1E2E4A] p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#E6EEF8]">
                            Frontend Portal Lock ({isEgypt ? '/egypt' : '/usa'})
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              overview.security?.portalLockEnabled
                                ? 'bg-[#10B981]/15 text-[#34D399]'
                                : 'bg-[#64748B]/20 text-[#94A3B8]'
                            }`}
                          >
                            {overview.security?.portalLockEnabled ? 'LOCKED' : 'OPEN'}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="password"
                            maxLength={20}
                            value={newPortalCode}
                            onChange={(e) => setNewPortalCode(e.target.value)}
                            placeholder="Set code or PIN (4–20 chars)"
                            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#080E1A] border border-[#22324F] font-mono text-[#E6EEF8] outline-none focus:border-[#22D3EE]"
                          />
                          <button
                            type="button"
                            disabled={securityBusy || !newPortalCode.trim()}
                            onClick={() =>
                              handleUpdateSecurity(
                                {portalCode: newPortalCode.trim()},
                                `${isEgypt ? 'Egypt' : 'USA'} frontend security code/PIN enabled.`,
                              )
                            }
                            className={`px-3 py-1.5 rounded-lg text-[#04101D] font-bold cursor-pointer disabled:opacity-50 shrink-0 ${
                              isEgypt ? 'bg-[#F59E0B]' : 'bg-[#22D3EE]'
                            }`}
                          >
                            Save Code
                          </button>
                          {overview.security?.portalLockEnabled && (
                            <button
                              type="button"
                              disabled={securityBusy}
                              onClick={() =>
                                handleUpdateSecurity(
                                  {portalCode: ''},
                                  `${isEgypt ? 'Egypt' : 'USA'} frontend lock disabled.`,
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer shrink-0"
                            >
                              Off
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Pending Approvals Inbox */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-[#E6EEF8]">Pending Approvals Inbox</h2>
                      <span className="text-xs font-mono text-[#8EA4C4]">
                        {pendingTransfers.length +
                          pendingKycUsers.length +
                          (isEgypt ? 0 : pendingPaidTasks.length)}{' '}
                        waiting
                      </span>
                    </div>

                    {pendingTransfers.length === 0 &&
                    pendingKycUsers.length === 0 &&
                    (isEgypt || pendingPaidTasks.length === 0) ? (
                      <div className="ac-card rounded-2xl p-8 text-center text-xs text-[#7A90B0]">
                        {isEgypt
                          ? 'All clear — no pending deposits, withdrawals, or KYC right now.'
                          : 'All clear — no pending deposits, withdrawals, KYC, or paid tasks right now.'}
                      </div>
                    ) : (
                      <div className="grid xl:grid-cols-2 gap-3">
                        {pendingTransfers.slice(0, 6).map(renderTransferCard)}

                        {pendingKycUsers.map((u) => (
                          <div key={`kyc-${u.id}`} className="ac-card rounded-2xl p-4 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded bg-[#22D3EE]/15 text-[#22D3EE] font-bold text-[10px]">
                                KYC REVIEW
                              </span>
                              <span className="text-[#7A90B0]">{formatShortDate(u.kyc?.submittedAt)}</span>
                            </div>
                            <div className="font-bold text-sm text-[#E6EEF8]">
                              {u.displayName} · {u.kyc?.documentType}
                            </div>
                            <div className="text-[#8EA4C4]">
                              {u.email} · Doc #{u.kyc?.documentNumber}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {u.kyc && (
                                <button
                                  type="button"
                                  onClick={() => openKycModal(u)}
                                  className="px-3 py-1.5 rounded-lg bg-[#22D3EE]/12 border border-[#22D3EE]/30 text-[#22D3EE] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View Photos</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleKycDecision(u.id, 'APPROVED')}
                                className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#04101D] font-bold cursor-pointer"
                              >
                                Approve KYC
                              </button>
                              <button
                                type="button"
                                onClick={() => handleKycDecision(u.id, 'REJECTED')}
                                className="px-3 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}

                        {!isEgypt && pendingPaidTasks.map((u) => {
                          const pt = u.taskState.pendingPaidTask!;
                          return (
                            <div key={`pt-${u.id}`} className="ac-card rounded-2xl p-4 space-y-2.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="px-2 py-0.5 rounded bg-[#A855F7]/15 text-[#C084FC] font-bold text-[10px]">
                                  PAID TASK #{pt.taskNumber}
                                </span>
                                <span className="font-mono font-bold text-[#34D399]">
                                  ${formatMoney(pt.depositUsdt)} (+{pt.profitPct}%)
                                </span>
                              </div>
                              <div className="font-bold text-sm text-[#E6EEF8]">
                                {u.displayName} · {pt.network}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => openPaidTaskModal(u)}
                                  className="px-3 py-1.5 rounded-lg bg-[#22D3EE]/12 border border-[#22D3EE]/30 text-[#22D3EE] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View Proof</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePaidTaskDecision(u.id, 'APPROVED', pt.profitPct)}
                                  className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#04101D] font-bold cursor-pointer"
                                >
                                  Approve &amp; Credit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePaidTaskDecision(u.id, 'REJECTED')}
                                  className="px-3 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 2. USERS */}
              {section === 'USERS' && (
                <div className="space-y-4">
                  {/* Search + Filter + Actions */}
                  <div className="ac-card rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col md:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-[#7A90B0] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Search name, email, UID, or phone..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8] outline-none focus:border-[#22D3EE]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddUser((v) => !v)}
                          className="px-3.5 py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add User</span>
                        </button>
                        {!isEgypt && (
                          <>
                            <button
                              type="button"
                              disabled={backupBusy}
                              onClick={handleExportBackup}
                              className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-semibold text-[#C6D5EA] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Backup</span>
                            </button>
                            <button
                              type="button"
                              disabled={backupBusy}
                              onClick={() => restoreInputRef.current?.click()}
                              className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-semibold text-[#C6D5EA] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>Restore</span>
                            </button>
                            <input
                              ref={restoreInputRef}
                              type="file"
                              accept="application/json,.json"
                              className="hidden"
                              onChange={handleRestoreFile}
                            />
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['ALL', `All (${users.length})`],
                          ['KYC_APPROVED', 'KYC Approved'],
                          ['KYC_PENDING', 'KYC Pending'],
                          ['FORCE_WIN', 'Force WIN'],
                          ['FORCE_LOSS', 'Force LOSS'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setUserFilter(id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            userFilter === id
                              ? 'bg-[#22D3EE]/20 text-[#22D3EE] border border-[#22D3EE]/40'
                              : 'bg-[#0D1628] border border-[#1E2E4A] text-[#8EA4C4]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Add User Drawer */}
                  {showAddUser && (
                    <form onSubmit={handleCreateUser} className="ac-card rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#22D3EE]">
                          {isEgypt ? 'Create New Egypt Customer (Country: Egypt)' : 'Create New Customer'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShowAddUser(false)}
                          className="text-[#8EA4C4] hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                        <input required placeholder="Full Name" value={nuName} onChange={(e) => setNuName(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]" />
                        <input required type="email" placeholder="Email" value={nuEmail} onChange={(e) => setNuEmail(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]" />
                        <input placeholder="Phone" value={nuPhone} onChange={(e) => setNuPhone(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]" />
                        <input required minLength={6} type="password" placeholder="Password (6+ chars)" value={nuPass} onChange={(e) => setNuPass(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]" />
                        <input type="number" step="0.01" placeholder="USDT Balance" value={nuUsdt} onChange={(e) => setNuUsdt(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
                        {!isEgypt && (
                          <input type="number" step="0.01" placeholder="YT Salary" value={nuSalary} onChange={(e) => setNuSalary(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
                        )}
                        <input type="number" placeholder="Level" value={nuLevel} onChange={(e) => setNuLevel(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
                        <select value={nuKyc} onChange={(e) => setNuKyc(e.target.value as KycStatus)} className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]">
                          <option value="NOT_SUBMITTED">KYC: None</option>
                          <option value="PENDING">KYC: Pending</option>
                          <option value="APPROVED">KYC: Approved</option>
                          <option value="REJECTED">KYC: Rejected</option>
                        </select>
                      </div>
                      <button type="submit" className="px-5 py-2 rounded-xl bg-[#10B981] text-[#04101D] text-xs font-bold cursor-pointer">
                        Create Customer
                      </button>
                    </form>
                  )}

                  {/* User Cards Grid */}
                  {filteredUsers.length === 0 ? (
                    <div className="ac-card rounded-2xl p-10 text-center text-xs text-[#7A90B0]">
                      No matching users found.
                    </div>
                  ) : (
                    <div className="grid xl:grid-cols-2 gap-3">
                      {filteredUsers.map((u) => {
                        const spotUsdt = u.balances.USDT ?? 0;
                        const ytSal = u.youtubeSalaryUsdt ?? 0;
                        const totalWithdraw = spotUsdt + ytSal;
                        return (
                          <div key={u.id} className="ac-card rounded-2xl p-4 space-y-3 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-sm text-[#E6EEF8]">{u.displayName}</span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#162238] text-[#9FB3D1] font-mono text-[10px]">
                                    UID {u.uid}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#22D3EE]/12 text-[#22D3EE] font-mono text-[10px]">
                                    LVL {u.level}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                      u.kycStatus === 'APPROVED'
                                        ? 'bg-[#10B981]/15 text-[#34D399]'
                                        : u.kycStatus === 'PENDING'
                                          ? 'bg-[#F59E0B]/15 text-[#FBBF24]'
                                          : 'bg-[#64748B]/20 text-[#94A3B8]'
                                    }`}
                                  >
                                    {u.kycStatus}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#9FB3D1] mt-1 break-all">
                                  {u.email} {u.phone ? `· ${u.phone}` : ''}
                                </div>
                                <div className="text-[11px] text-[#7A90B0] mt-0.5">
                                  Score {u.creditScore} · Mode{' '}
                                  <span className="font-bold text-[#E6EEF8]">{u.tradeMode}</span> ·{' '}
                                  {u.region}/{u.language} · Invite {u.personalInviteCode}
                                </div>
                              </div>
                            </div>

                            {isEgypt ? (
                              <div className="flex items-center justify-between rounded-xl bg-[#0D1628] border border-[#1E2E4A] px-3 py-2 text-[11px]">
                                <span className="text-[#7A90B0]">Total Withdrawal Balance</span>
                                <span className="font-mono font-bold text-[#34D399]">
                                  ${formatMoney(spotUsdt)} USDT
                                </span>
                              </div>
                            ) : (
                              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A] p-2.5 text-[11px]">
                                <div>
                                  <div className="text-[#7A90B0]">YT Salary</div>
                                  <div className="font-mono font-bold text-[#FBBF24]">
                                    ${formatMoney(ytSal)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[#7A90B0]">Withdrawal Amt</div>
                                  <div className="font-mono font-bold text-[#22D3EE]">
                                    ${formatMoney(spotUsdt)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[#7A90B0]">Total Withdrawal</div>
                                  <div className="font-mono font-bold text-[#34D399]">
                                    ${formatMoney(totalWithdraw)}
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="text-[11px] text-[#7A90B0] flex flex-wrap gap-x-3 gap-y-0.5">
                              {!isEgypt && (
                                <span>Tasks today: {u.taskState?.completedCount ?? 0}/{overview.taskConfig.dailyTaskLimit}</span>
                              )}
                              <span>Trades: {u.orders.length}</span>
                              <span>Tx: {u.transactions.length}</span>
                              <span>Mining: {u.subscriptions.length}</span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQuickUserMode(u.id, 'FORCE_WIN')}
                                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                                  u.tradeMode === 'FORCE_WIN'
                                    ? 'bg-[#10B981] text-[#04101D]'
                                    : 'bg-[#10B981]/12 text-[#34D399]'
                                }`}
                              >
                                WIN
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickUserMode(u.id, 'FORCE_LOSS')}
                                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                                  u.tradeMode === 'FORCE_LOSS'
                                    ? 'bg-[#F43F5E] text-white'
                                    : 'bg-[#F43F5E]/12 text-[#FB7185]'
                                }`}
                              >
                                LOSS
                              </button>
                              {u.kycStatus !== 'APPROVED' && (
                                <button
                                  type="button"
                                  onClick={() => handleKycDecision(u.id, 'APPROVED')}
                                  className="px-2.5 py-1 rounded-lg bg-[#22D3EE]/12 text-[#22D3EE] font-bold text-[11px] cursor-pointer"
                                >
                                  Approve KYC
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleQuickAdjust(u.id, 100)}
                                className="px-2 py-1 rounded-lg bg-[#162238] border border-[#22324F] text-[#34D399] font-mono font-bold text-[11px] cursor-pointer"
                              >
                                +100
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickAdjust(u.id, -100)}
                                className="px-2 py-1 rounded-lg bg-[#162238] border border-[#22324F] text-[#FB7185] font-mono font-bold text-[11px] cursor-pointer"
                              >
                                -100
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditUserModal(u)}
                                className="px-2.5 py-1 rounded-lg bg-[#22D3EE] text-[#04101D] font-bold text-[11px] cursor-pointer ml-auto"
                              >
                                Edit All
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u.id, u.displayName)}
                                className="px-2 py-1 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] font-bold text-[11px] cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 3. DEPOSITS */}
              {section === 'DEPOSITS' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {(['PENDING', 'ALL', 'COMPLETED', 'REJECTED'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTxFilter(f)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          txFilter === f
                            ? 'bg-[#22D3EE] text-[#04101D]'
                            : 'bg-[#0D1628] border border-[#1E2E4A] text-[#8EA4C4]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  {visibleDeposits.length === 0 ? (
                    <div className="ac-card rounded-2xl p-10 text-center text-xs text-[#7A90B0]">
                      No deposits in this filter.
                    </div>
                  ) : (
                    <div className="grid xl:grid-cols-2 gap-3">
                      {visibleDeposits.map(renderTransferCard)}
                    </div>
                  )}
                </div>
              )}

              {/* 4. WITHDRAWALS */}
              {section === 'WITHDRAWALS' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {(['PENDING', 'ALL', 'COMPLETED', 'REJECTED'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTxFilter(f)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          txFilter === f
                            ? 'bg-[#22D3EE] text-[#04101D]'
                            : 'bg-[#0D1628] border border-[#1E2E4A] text-[#8EA4C4]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  {visibleWithdrawals.length === 0 ? (
                    <div className="ac-card rounded-2xl p-10 text-center text-xs text-[#7A90B0]">
                      No withdrawals in this filter.
                    </div>
                  ) : (
                    <div className="grid xl:grid-cols-2 gap-3">
                      {visibleWithdrawals.map(renderTransferCard)}
                    </div>
                  )}
                </div>
              )}

              {/* 4. KYC QUEUE */}
              {section === 'KYC' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {(['PENDING', 'ALL', 'APPROVED', 'REJECTED'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setKycFilter(f)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          kycFilter === f
                            ? 'bg-[#22D3EE] text-[#04101D]'
                            : 'bg-[#0D1628] border border-[#1E2E4A] text-[#8EA4C4]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  {kycUsers.length === 0 ? (
                    <div className="ac-card rounded-2xl p-10 text-center text-xs text-[#7A90B0]">
                      No KYC records in this filter.
                    </div>
                  ) : (
                    <div className="grid xl:grid-cols-2 gap-3">
                      {kycUsers.map((u) => {
                        const hasPhotos = Boolean(
                          u.kyc?.hasFrontImage ||
                            u.kyc?.hasBackImage ||
                            u.kyc?.hasSelfieImage ||
                            u.kyc?.frontImage ||
                            u.kyc?.backImage ||
                            u.kyc?.selfieImage,
                        );
                        return (
                          <div key={u.id} className="ac-card rounded-2xl p-4 space-y-2.5 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-bold text-sm text-[#E6EEF8]">{u.displayName}</div>
                                <div className="text-[11px] text-[#8EA4C4]">
                                  {u.email} · UID {u.uid}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  u.kycStatus === 'APPROVED'
                                    ? 'bg-[#10B981]/15 text-[#34D399]'
                                    : u.kycStatus === 'PENDING'
                                      ? 'bg-[#F59E0B]/15 text-[#FBBF24]'
                                      : 'bg-[#F43F5E]/15 text-[#FB7185]'
                                }`}
                              >
                                {u.kycStatus}
                              </span>
                            </div>
                            {u.kyc && (
                              <div className="rounded-xl bg-[#0D1628] border border-[#1E2E4A] p-2.5 space-y-1 text-[11px] text-[#C6D5EA]">
                                <div>Name: {u.kyc.fullName} · {u.kyc.country}</div>
                                <div>
                                  {u.kyc.documentType}: <span className="font-mono">{u.kyc.documentNumber}</span>
                                </div>
                                <div className="text-[#7A90B0]">Submitted {formatShortDate(u.kyc.submittedAt)}</div>
                              </div>
                            )}
                            <div className="flex flex-wrap gap-2">
                              {hasPhotos && (
                                <button
                                  type="button"
                                  onClick={() => openKycModal(u)}
                                  className="px-3 py-1.5 rounded-lg bg-[#22D3EE]/12 border border-[#22D3EE]/30 text-[#22D3EE] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View KYC Photos</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleKycDecision(u.id, 'APPROVED')}
                                className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#04101D] font-bold cursor-pointer"
                              >
                                Approve KYC
                              </button>
                              <button
                                type="button"
                                onClick={() => handleKycDecision(u.id, 'REJECTED')}
                                className="px-3 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteKyc(u.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#162238] border border-[#22324F] text-[#8EA4C4] font-semibold cursor-pointer ml-auto"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 5A. PAID TASKS */}
              {section === 'PAID_TASKS' && (
                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-[#E6EEF8]">
                    Pending Paid Deposit Tasks ({pendingPaidTasks.length})
                  </h2>
                  {pendingPaidTasks.length === 0 ? (
                    <div className="ac-card rounded-2xl p-10 text-center text-xs text-[#7A90B0]">
                      No pending paid tasks waiting for review.
                    </div>
                  ) : (
                    <div className="grid xl:grid-cols-2 gap-3">
                      {pendingPaidTasks.map((u) => {
                        const pt = u.taskState.pendingPaidTask!;
                        const selPct = paidApprovePct[u.id] ?? pt.profitPct;
                        return (
                          <div key={u.id} className="ac-card rounded-2xl p-4 space-y-3 text-xs">
                            <div className="flex justify-between gap-2">
                              <div>
                                <div className="font-bold text-sm text-[#E6EEF8]">
                                  {u.displayName} · Task #{pt.taskNumber}
                                </div>
                                <div className="text-[11px] text-[#8EA4C4]">
                                  {u.email} · {pt.network} · Deposit ${formatMoney(pt.depositUsdt)}
                                </div>
                              </div>
                              <select
                                value={selPct}
                                onChange={(e) =>
                                  setPaidApprovePct((p) => ({...p, [u.id]: Number(e.target.value)}))
                                }
                                className="px-2 py-1 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#22D3EE]"
                              >
                                {ALLOWED_PROFIT_TIERS.map((tier) => (
                                  <option key={tier} value={tier}>
                                    {tier}% profit
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => openPaidTaskModal(u)}
                                className="px-3 py-1.5 rounded-lg bg-[#22D3EE]/12 text-[#22D3EE] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View Proof</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePaidTaskDecision(u.id, 'APPROVED', selPct)}
                                className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#04101D] font-bold cursor-pointer"
                              >
                                Approve (+{selPct}%)
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePaidTaskDecision(u.id, 'REJECTED')}
                                className="px-3 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer"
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
              )}

              {/* 5B. YT SALARY */}
              {section === 'YT_SALARY' && (
                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-[#E6EEF8]">
                    Per-User YouTube Task Salary &amp; Paid Task Rules
                  </h2>
                  <div className="grid xl:grid-cols-2 gap-3">
                    {users.map((u) => {
                      const salDraft = salaryDrafts[u.id] ?? String(u.youtubeSalaryUsdt ?? 0);
                      const salNum = Number(salDraft) || 0;
                      const spotUsdt = u.balances.USDT ?? 0;
                      return (
                        <div key={`sal-${u.id}`} className="ac-card rounded-2xl p-4 space-y-2.5 text-xs">
                          <div className="flex justify-between gap-2">
                            <div>
                              <div className="font-bold text-[#E6EEF8]">
                                {u.displayName} (LVL {u.level})
                              </div>
                              <div className="text-[11px] text-[#7A90B0]">{u.email}</div>
                            </div>
                            <div className="text-right font-mono tabular-nums text-[11px]">
                              <span className="text-[#FBBF24]">${formatMoney(salNum)}</span> +{' '}
                              <span className="text-[#22D3EE]">${formatMoney(spotUsdt)}</span> ={' '}
                              <span className="text-[#34D399] font-bold">
                                ${formatMoney(salNum + spotUsdt)}
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <label className="space-y-1">
                              <span className="text-[10px] text-[#8EA4C4]">YT Salary ($)</span>
                              <input
                                type="number"
                                step="0.01"
                                value={salDraft}
                                onChange={(e) =>
                                  setSalaryDrafts((p) => ({...p, [u.id]: e.target.value}))
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[10px] text-[#8EA4C4]">Paid Amt (opt)</span>
                              <input
                                type="number"
                                step="0.01"
                                placeholder="By LVL"
                                value={paidAmtDrafts[u.id] ?? (u.customPaidAmountUsdt ? String(u.customPaidAmountUsdt) : '')}
                                onChange={(e) =>
                                  setPaidAmtDrafts((p) => ({...p, [u.id]: e.target.value}))
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[10px] text-[#8EA4C4]">Profit % (opt)</span>
                              <select
                                value={paidPctDrafts[u.id] ?? (u.customPaidProfitPct ? String(u.customPaidProfitPct) : '')}
                                onChange={(e) =>
                                  setPaidPctDrafts((p) => ({...p, [u.id]: e.target.value}))
                                }
                                className="w-full px-2 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                              >
                                <option value="">By LVL</option>
                                {ALLOWED_PROFIT_TIERS.map((tier) => (
                                  <option key={tier} value={String(tier)}>
                                    {tier}%
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSaveUserSalary(u)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#22D3EE] text-[#04101D] font-bold cursor-pointer"
                          >
                            Save Salary &amp; Task Rule
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 5C. TASK RULES & SITES */}
              {section === 'TASK_RULES' && (
                <div className="grid lg:grid-cols-2 gap-4 items-start">
                  <section className="ac-card rounded-2xl p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#E6EEF8]">Daily Limit &amp; Level Rules</h3>
                      <input
                        type="number"
                        min={4}
                        max={100}
                        value={dailyLimitDraft}
                        onChange={(e) => setDailyLimitDraft(e.target.value)}
                        className="w-20 px-2.5 py-1 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-right text-[#22D3EE]"
                      />
                    </div>
                    <div className="space-y-2">
                      {levelRulesDraft.map((rule, idx) => (
                        <div key={rule.level} className="grid grid-cols-4 gap-2 items-center">
                          <span className="font-mono font-bold text-[#C6D5EA]">LVL {rule.level}</span>
                          <input
                            type="number"
                            step="0.1"
                            value={rule.reviewRewardUsdt}
                            onChange={(e) =>
                              setLevelRulesDraft((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? {...r, reviewRewardUsdt: Number(e.target.value)} : r,
                                ),
                              )
                            }
                            aria-label={`Level ${rule.level} review reward`}
                            className="px-2 py-1 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                          />
                          <input
                            type="number"
                            step="1"
                            value={rule.paidDepositUsdt}
                            onChange={(e) =>
                              setLevelRulesDraft((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? {...r, paidDepositUsdt: Number(e.target.value)} : r,
                                ),
                              )
                            }
                            aria-label={`Level ${rule.level} paid deposit`}
                            className="px-2 py-1 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                          />
                          <select
                            value={rule.profitPct}
                            onChange={(e) =>
                              setLevelRulesDraft((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? {...r, profitPct: Number(e.target.value) as TaskLevelRule['profitPct']}
                                    : r,
                                ),
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#22D3EE]"
                          >
                            {ALLOWED_PROFIT_TIERS.map((tier) => (
                              <option key={tier} value={tier}>
                                {tier}%
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveTaskConfig}
                      className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] font-bold cursor-pointer"
                    >
                      Save All Task Rules &amp; Sites
                    </button>
                  </section>

                  <section className="ac-card rounded-2xl p-4 space-y-3 text-xs">
                    <h3 className="text-sm font-bold text-[#E6EEF8]">
                      Website Review Sites ({sitesDraft.length})
                    </h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {sitesDraft.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A]"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#E6EEF8] truncate">{s.name}</div>
                            <div className="text-[10px] text-[#7A90B0] truncate">{s.url}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSitesDraft((p) => p.filter((x) => x.id !== s.id))}
                            className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer shrink-0"
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        placeholder="Site Name"
                        value={newSiteName}
                        onChange={(e) => setNewSiteName(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                      />
                      <input
                        placeholder="Category"
                        value={newSiteCat}
                        onChange={(e) => setNewSiteCat(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                      />
                    </div>
                    <input
                      placeholder="https://..."
                      value={newSiteUrl}
                      onChange={(e) => setNewSiteUrl(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
                    />
                    <button
                      type="button"
                      onClick={handleAddSite}
                      className="w-full py-1.5 rounded-lg bg-[#162238] border border-[#22324F] text-[#22D3EE] font-bold cursor-pointer"
                    >
                      + Add Review Site (then Save)
                    </button>
                  </section>
                </div>
              )}

              {/* 6. TRADES */}
              {section === 'TRADES' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(['ALL', 'PENDING', 'WIN', 'LOSS'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setTradeFilter(f)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            tradeFilter === f
                              ? 'bg-[#22D3EE] text-[#04101D]'
                              : 'bg-[#0D1628] border border-[#1E2E4A] text-[#8EA4C4]'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>
                  {visibleTrades.length === 0 ? (
                    <div className="ac-card rounded-2xl p-10 text-center text-xs text-[#7A90B0]">
                      No trades in this filter.
                    </div>
                  ) : (
                    <div className="grid xl:grid-cols-2 gap-3">
                      {visibleTrades.map(({user, order}) => (
                        <div key={`${user.id}-${order.id}`} className="ac-card rounded-2xl p-4 space-y-2.5 text-xs">
                          <div className="flex justify-between gap-2">
                            <div>
                              <div className="font-bold text-sm text-[#E6EEF8]">
                                {order.symbol} · {order.side} · ${formatMoney(order.totalUsdt)}
                              </div>
                              <div className="text-[11px] text-[#8EA4C4]">
                                {user.displayName} ({user.email}) · {order.durationLabel}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded h-fit font-bold text-[10px] ${
                                order.outcome === 'WIN'
                                  ? 'bg-[#10B981]/15 text-[#34D399]'
                                  : order.outcome === 'LOSS'
                                    ? 'bg-[#F43F5E]/15 text-[#FB7185]'
                                    : 'bg-[#F59E0B]/15 text-[#FBBF24]'
                              }`}
                            >
                              {order.outcome}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[#C6D5EA]">
                            PnL: {order.pnlUsdt >= 0 ? '+' : ''}${formatMoney(order.pnlUsdt)} · Payout: $
                            {formatMoney(order.payoutUsdt)} · {order.profitPct}%
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSettleTrade(user.id, order.id, 'WIN')}
                              className="px-3 py-1 rounded-lg bg-[#10B981] text-[#04101D] font-bold cursor-pointer"
                            >
                              Set WIN
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSettleTrade(user.id, order.id, 'LOSS')}
                              className="px-3 py-1 rounded-lg bg-[#F43F5E] text-white font-bold cursor-pointer"
                            >
                              Set LOSS
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditOrderCtx({user, order});
                                setEoTotal(String(order.totalUsdt));
                                setEoPct(String(order.profitPct));
                                setEoPnl(String(order.pnlUsdt));
                                setEoPayout(String(order.payoutUsdt));
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#162238] border border-[#22324F] text-[#22D3EE] font-bold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOrder(user.id, order.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer ml-auto"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 7. PLATFORM CONTROLS (INDIVIDUAL SIDEBAR SECTIONS) */}
              {activeSettingsTab && (
                <AdminSettingsTabs
                  panel={panel}
                  adminToken={adminToken}
                  overview={overview}
                  syncAll={syncAll}
                  setActionNotice={showNotice}
                  tgHandle={tgHandle}
                  setTgHandle={setTgHandle}
                  tgUrl={tgUrl}
                  setTgUrl={setTgUrl}
                  supEmail={supEmail}
                  setSupEmail={setSupEmail}
                  supNote={supNote}
                  setSupNote={setSupNote}
                  activeSection={activeSettingsTab}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* ---- Edit User Modal ---- */}
      {editUser && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEditUser}
            className="ac-card rounded-2xl w-full max-w-2xl p-5 space-y-4 my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#E6EEF8]">
                Edit Customer · {editUser.displayName} (UID {editUser.uid})
              </h2>
              <button
                type="button"
                onClick={() => setEditUser(null)}
                aria-label="Close modal"
                className="text-[#8EA4C4] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Full Name</span>
                <input value={euName} onChange={(e) => setEuName(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Email</span>
                <input value={euEmail} onChange={(e) => setEuEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Phone</span>
                <input value={euPhone} onChange={(e) => setEuPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Reset Password (optional, 6+ chars)</span>
                <input type="text" placeholder="Leave blank to keep current" value={euNewPass} onChange={(e) => setEuNewPass(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Level</span>
                <input type="number" value={euLevel} onChange={(e) => setEuLevel(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Credit Score (0–100)</span>
                <input type="number" value={euScore} onChange={(e) => setEuScore(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">KYC Status</span>
                <select value={euKyc} onChange={(e) => setEuKyc(e.target.value as KycStatus)} className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]">
                  <option value="NOT_SUBMITTED">NOT_SUBMITTED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Trade Mode</span>
                <select value={euMode} onChange={(e) => setEuMode(e.target.value as TradeOutcomeMode)} className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]">
                  <option value="AUTO">AUTO</option>
                  <option value="FORCE_WIN">FORCE_WIN</option>
                  <option value="FORCE_LOSS">FORCE_LOSS</option>
                </select>
              </label>
            </div>

            {/* Balance & (USA only) YT Salary + Task Rules */}
            {isEgypt ? (
              <div className="rounded-xl bg-[#0D1628] border border-[#1E2E4A] p-3 text-xs">
                <label className="space-y-1 block">
                  <span className="text-[#22D3EE] font-semibold">USDT Balance (Total Withdrawal)</span>
                  <input type="number" step="0.01" value={euBalances.USDT ?? '0'} onChange={(e) => setEuBalances((p) => ({...p, USDT: e.target.value}))} className="w-full px-2.5 py-1.5 rounded-lg bg-[#080E1A] border border-[#22324F] font-mono text-[#E6EEF8]" />
                </label>
              </div>
            ) : (
              <div className="rounded-xl bg-[#0D1628] border border-[#1E2E4A] p-3 space-y-2 text-xs">
                <div className="grid sm:grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[#FBBF24] font-semibold">YT Task Salary ($)</span>
                    <input type="number" step="0.01" value={euSalary} onChange={(e) => setEuSalary(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-[#080E1A] border border-[#22324F] font-mono text-[#E6EEF8]" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#22D3EE] font-semibold">Withdrawal Amt (USDT)</span>
                    <input type="number" step="0.01" value={euBalances.USDT ?? '0'} onChange={(e) => setEuBalances((p) => ({...p, USDT: e.target.value}))} className="w-full px-2.5 py-1.5 rounded-lg bg-[#080E1A] border border-[#22324F] font-mono text-[#E6EEF8]" />
                  </label>
                  <div className="space-y-1">
                    <span className="text-[#34D399] font-semibold">Total Withdrawal</span>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 font-mono font-bold text-[#34D399]">
                      ${formatMoney((Number(euSalary) || 0) + (Number(euBalances.USDT) || 0))}
                    </div>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-2 pt-1">
                  <input placeholder="Custom Paid Task Amount (optional)" value={euCustomPaidAmt} onChange={(e) => setEuCustomPaidAmt(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-[#080E1A] border border-[#22324F] font-mono text-[#E6EEF8]" />
                  <select value={euCustomPaidPct} onChange={(e) => setEuCustomPaidPct(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-[#080E1A] border border-[#22324F] font-mono text-[#E6EEF8]">
                    <option value="">Custom Profit % (default by level)</option>
                    {ALLOWED_PROFIT_TIERS.map((tier) => (
                      <option key={tier} value={String(tier)}>{tier}%</option>
                    ))}
                  </select>
                </div>
                <label className="inline-flex items-center gap-2 text-[#C6D5EA] cursor-pointer pt-1">
                  <input type="checkbox" checked={euResetTasks} onChange={(e) => setEuResetTasks(e.target.checked)} />
                  <span>Reset today&apos;s daily task count to 0</span>
                </label>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#9FB3D1]">All Coin Balances</div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-[11px]">
                {ALL_COINS.filter((c) => c !== 'USDT').map((coin) => (
                  <label key={coin} className="space-y-0.5">
                    <span className="text-[#7A90B0]">{coin}</span>
                    <input
                      type="number"
                      step="any"
                      value={euBalances[coin] ?? '0'}
                      onChange={(e) => setEuBalances((p) => ({...p, [coin]: e.target.value}))}
                      className="w-full px-2 py-1 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditUser(null)} className="px-4 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-semibold text-[#C6D5EA] cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ---- Edit Order Modal ---- */}
      {editOrderCtx && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditOrder} className="ac-card rounded-2xl w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-[#E6EEF8]">Edit Trade · {editOrderCtx.order.symbol}</h2>
              <button type="button" onClick={() => setEditOrderCtx(null)} className="text-[#8EA4C4] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Amount ($)</span>
                <input type="number" step="0.01" value={eoTotal} onChange={(e) => setEoTotal(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Profit %</span>
                <input type="number" step="0.1" value={eoPct} onChange={(e) => setEoPct(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">PnL ($)</span>
                <input type="number" step="0.01" value={eoPnl} onChange={(e) => setEoPnl(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
              </label>
              <label className="space-y-1">
                <span className="text-[#9FB3D1]">Payout ($)</span>
                <input type="number" step="0.01" value={eoPayout} onChange={(e) => setEoPayout(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]" />
              </label>
            </div>
            <button type="submit" className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] font-bold cursor-pointer">
              Save Trade
            </button>
          </form>
        </div>
      )}

      {/* ---- Deposit Receipt Modal (Lazy) ---- */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="ac-card rounded-2xl w-full max-w-lg p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-[#E6EEF8]">
                Deposit Receipt · {receiptModal.user.displayName}
              </h2>
              <button type="button" onClick={() => setReceiptModal(null)} className="text-[#8EA4C4] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {mediaLoading ? (
              <div className="py-14 flex items-center justify-center gap-2 text-[#8EA4C4]">
                <RefreshCw className="w-5 h-5 animate-spin text-[#22D3EE]" />
                <span>Loading screenshot...</span>
              </div>
            ) : mediaError ? (
              <div className="py-6 text-center text-[#FB7185]">{mediaError}</div>
            ) : (
              receiptModal.image && (
                <img
                  src={receiptModal.image}
                  alt="Deposit screenshot"
                  className="w-full max-h-[60vh] object-contain rounded-xl bg-[#080E1A]"
                />
              )
            )}
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => handleTxStatus(receiptModal.user.id, receiptModal.tx.id, 'REJECTED')}
                className="px-4 py-2 rounded-xl bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => handleTxStatus(receiptModal.user.id, receiptModal.tx.id, 'COMPLETED')}
                className="px-4 py-2 rounded-xl bg-[#10B981] text-[#04101D] font-bold cursor-pointer"
              >
                Approve Deposit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---- KYC Photos Modal (Lazy) ---- */}
      {kycModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="ac-card rounded-2xl w-full max-w-3xl p-5 space-y-4 my-auto text-xs">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-[#E6EEF8]">
                KYC Documents · {kycModal.user.displayName}
              </h2>
              <button type="button" onClick={() => setKycModal(null)} className="text-[#8EA4C4] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {mediaLoading ? (
              <div className="py-14 flex items-center justify-center gap-2 text-[#8EA4C4]">
                <RefreshCw className="w-5 h-5 animate-spin text-[#22D3EE]" />
                <span>Loading KYC photos...</span>
              </div>
            ) : mediaError ? (
              <div className="py-6 text-center text-[#FB7185]">{mediaError}</div>
            ) : (
              <div className="grid md:grid-cols-3 gap-3">
                {[
                  ['Front ID', kycModal.images.frontImage],
                  ['Back ID', kycModal.images.backImage],
                  ['Selfie with ID', kycModal.images.selfieImage],
                ].map(([label, src]) => (
                  <div key={label} className="space-y-1">
                    <div className="text-[11px] font-bold text-[#9FB3D1]">{label}</div>
                    {src ? (
                      <img
                        src={src}
                        alt={label}
                        className="w-full h-48 object-contain rounded-xl bg-[#080E1A] border border-[#1E2E4A]"
                      />
                    ) : (
                      <div className="h-48 rounded-xl bg-[#080E1A] border border-[#1E2E4A] flex items-center justify-center text-[#687FA0]">
                        Not uploaded
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => handleKycDecision(kycModal.user.id, 'REJECTED')}
                className="px-4 py-2 rounded-xl bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer"
              >
                Reject KYC
              </button>
              <button
                type="button"
                onClick={() => handleKycDecision(kycModal.user.id, 'APPROVED')}
                className="px-4 py-2 rounded-xl bg-[#10B981] text-[#04101D] font-bold cursor-pointer"
              >
                Approve KYC
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---- Paid Task Proof Modal (Lazy) ---- */}
      {paidTaskModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="ac-card rounded-2xl w-full max-w-lg p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-[#E6EEF8]">
                Paid Task Proof · {paidTaskModal.user.displayName}
              </h2>
              <button type="button" onClick={() => setPaidTaskModal(null)} className="text-[#8EA4C4] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {mediaLoading ? (
              <div className="py-14 flex items-center justify-center gap-2 text-[#8EA4C4]">
                <RefreshCw className="w-5 h-5 animate-spin text-[#22D3EE]" />
                <span>Loading proof screenshot...</span>
              </div>
            ) : mediaError ? (
              <div className="py-6 text-center text-[#FB7185]">{mediaError}</div>
            ) : (
              paidTaskModal.image && (
                <img
                  src={paidTaskModal.image}
                  alt="Paid task deposit proof"
                  className="w-full max-h-[60vh] object-contain rounded-xl bg-[#080E1A]"
                />
              )
            )}
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => handlePaidTaskDecision(paidTaskModal.user.id, 'REJECTED')}
                className="px-4 py-2 rounded-xl bg-[#F43F5E]/15 text-[#FB7185] font-bold cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() =>
                  handlePaidTaskDecision(
                    paidTaskModal.user.id,
                    'APPROVED',
                    paidApprovePct[paidTaskModal.user.id] ??
                      paidTaskModal.user.taskState.pendingPaidTask?.profitPct,
                  )
                }
                className="px-4 py-2 rounded-xl bg-[#10B981] text-[#04101D] font-bold cursor-pointer"
              >
                Approve &amp; Credit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
