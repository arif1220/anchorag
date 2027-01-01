import {X} from 'lucide-react';
import {lazy, Suspense, useCallback, useEffect, useMemo, useState} from 'react';
import BottomNav from './components/BottomNav';
import HeaderBar from './components/HeaderBar';
import HomeView from './components/HomeView';
import PortalLockGate from './components/PortalLockGate';
import {usePWAInstall} from './hooks/usePWAInstall';
import {
  DEPOSIT_NETWORKS,
  INITIAL_MARKETS,
  MarketPair,
  MINING_PLANS,
  MiningPlan,
} from './data/markets';
import {
  DepositNetworkConfig,
  FeatureSection,
  KycData,
  NavTab,
  PublicAppConfig,
  SupportConfig,
  UserSession,
  WalletBalances,
} from './types/app';
import {ApiError, apiFetch} from './utils/apiClient';
import {
  getPortalStorageKeys,
  resolvePortalFromLocation,
  type PortalRegion,
} from './utils/portalRegion';
import {DEFAULT_TASK_CONFIG, TaskSystemConfig} from './utils/taskRules';
import {TimeframeOption, TradeSide} from './utils/tradingMath';

// Lazy-load secondary views & 3D backdrop so initial paint is blazingly fast
const AccountView = lazy(() => import('./components/AccountView'));
const AdminPanelView = lazy(() => import('./components/AdminPanelView'));
const FeaturesView = lazy(() => import('./components/FeaturesView'));
const MarketView = lazy(() => import('./components/MarketView'));
const SpaceBackdrop3D = lazy(() => import('./components/SpaceBackdrop3D'));
const TasksView = lazy(() => import('./components/TasksView'));
const TradeView = lazy(() => import('./components/TradeView'));
const WalletsView = lazy(() => import('./components/WalletsView'));

const LEGACY_USA_USER_TOKEN = 'ac_user_token_v1';
const LEGACY_USA_USER_CACHE = 'ac_user_cache_v1';
const VALID_TABS: NavTab[] = ['home', 'market', 'trade', 'features', 'wallets', 'account', 'admin', 'admin_egypt', 'tasks'];

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

function readCachedUser(cacheKey: string, allowLegacyUsa: boolean): UserSession | null {
  try {
    const raw =
      readStorage(cacheKey) ?? (allowLegacyUsa ? readStorage(LEGACY_USA_USER_CACHE) : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserSession;
    return parsed && typeof parsed.id === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

function cacheUserSlim(cacheKey: string, u: UserSession | null, clearLegacyUsa: boolean): void {
  if (!u) {
    writeStorage(cacheKey, null);
    if (clearLegacyUsa) writeStorage(LEGACY_USA_USER_CACHE, null);
    return;
  }
  try {
    // Keep cached user tiny so localStorage never overflows with base64 images
    const slim: UserSession = {
      ...u,
      kyc: u.kyc
        ? {...u.kyc, frontImage: '', backImage: '', selfieImage: '', hasFrontImage: Boolean(u.kyc.frontImage), hasBackImage: Boolean(u.kyc.backImage), hasSelfieImage: Boolean(u.kyc.selfieImage)}
        : null,
      transactions: u.transactions.slice(0, 20).map((t) => ({...t, receiptImage: undefined, hasReceiptImage: Boolean(t.receiptImage)})),
    };
    writeStorage(cacheKey, JSON.stringify(slim));
  } catch {
    // Ignore quota errors
  }
}

function ViewFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <div className="w-6 h-6 rounded-full border-2 border-[#22D3EE]/30 border-t-[#22D3EE] animate-spin" aria-label="Loading view" />
    </div>
  );
}

const EMPTY_BALANCES: WalletBalances = {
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

export default function App() {
  const initialPortal = useMemo(() => {
    if (typeof window === 'undefined') {
      return {region: 'USA' as PortalRegion, openAdmin: false, isExplicitRegion: false};
    }
    return resolvePortalFromLocation(window.location.pathname, window.location.search);
  }, []);

  const portalRegion: PortalRegion = initialPortal.region;
  const isEgyptPortal = portalRegion === 'Egypt';
  const showCountryPortals = !initialPortal.isExplicitRegion;
  const regionQuery = isEgyptPortal ? 'egypt' : 'usa';
  const storageKeys = useMemo(() => getPortalStorageKeys(portalRegion), [portalRegion]);

  const readInitialUserToken = () =>
    readStorage(storageKeys.userToken) ??
    (!isEgyptPortal ? readStorage(LEGACY_USA_USER_TOKEN) : null);

  const [userToken, setUserTokenState] = useState<string | null>(readInitialUserToken);
  const [adminToken, setAdminTokenState] = useState<string | null>(() =>
    readStorage(storageKeys.adminToken),
  );
  const [user, setUserState] = useState<UserSession | null>(() => {
    const token = readInitialUserToken();
    if (!token) return null;
    const cached = readCachedUser(storageKeys.userCache, !isEgyptPortal);
    if (!cached) return null;
    const cachedIsEgypt = String(cached.region ?? '').toLowerCase() === 'egypt';
    return cachedIsEgypt === isEgyptPortal ? cached : null;
  });

  const setUserToken = useCallback(
    (token: string | null) => {
      setUserTokenState(token);
      writeStorage(storageKeys.userToken, token);
      if (token === null && !isEgyptPortal) {
        writeStorage(LEGACY_USA_USER_TOKEN, null);
      }
    },
    [storageKeys.userToken, isEgyptPortal],
  );

  const setAdminToken = useCallback(
    (token: string | null) => {
      setAdminTokenState(token);
      writeStorage(storageKeys.adminToken, token);
    },
    [storageKeys.adminToken],
  );

  const setUser = useCallback(
    (nextUser: UserSession | null) => {
      setUserState(nextUser);
      cacheUserSlim(storageKeys.userCache, nextUser, !isEgyptPortal);
    },
    [storageKeys.userCache, isEgyptPortal],
  );

  const [markets, setMarkets] = useState<MarketPair[]>(INITIAL_MARKETS);
  const [miningPlans, setMiningPlans] = useState<MiningPlan[]>(MINING_PLANS);
  const [depositNetworks, setDepositNetworks] = useState<DepositNetworkConfig[]>(
    DEPOSIT_NETWORKS.map((d) => ({...d, active: true})),
  );
  const [supportConfig, setSupportConfig] = useState<SupportConfig>(() =>
    isEgyptPortal
      ? {
          telegramHandle: '@AnchoragCoin_Egypt',
          telegramUrl: 'https://t.me/AnchoragCoin_Egypt',
          supportEmail: 'egypt@anchoragcoin.io',
          supportNote: '24/7 Egypt Desk · Deposit, Withdrawal & KYC Support',
        }
      : {
          telegramHandle: '@AnchoragCoin_Support',
          telegramUrl: 'https://t.me/AnchoragCoin_Support',
          supportEmail: 'support@anchoragcoin.io',
          supportNote: '24/7 Live Desk · Deposit, Withdrawal & KYC Support',
        },
  );
  const [taskConfig, setTaskConfig] = useState<TaskSystemConfig>(DEFAULT_TASK_CONFIG);

  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTCUSDT');
  const [timeframe, setTimeframe] = useState<TimeframeOption>('1D');

  const ownAdminTab: NavTab = isEgyptPortal ? 'admin_egypt' : 'admin';

  const [activeTab, setActiveTabState] = useState<NavTab>(() => {
    if (initialPortal.openAdmin) return ownAdminTab;
    const saved = readStorage(storageKeys.activeTab) as NavTab | null;
    if (saved && VALID_TABS.includes(saved)) {
      if (saved === 'admin' && (isEgyptPortal || !readStorage(storageKeys.adminToken))) {
        return 'account';
      }
      if (saved === 'admin_egypt' && (!isEgyptPortal || !readStorage(storageKeys.adminToken))) {
        return 'account';
      }
      return saved;
    }
    return 'home';
  });

  const setActiveTab = useCallback(
    (tab: NavTab) => {
      const safeTab: NavTab =
        tab === 'tasks' && isEgyptPortal
          ? 'home'
          : tab === 'admin' && isEgyptPortal
            ? 'admin_egypt'
            : tab === 'admin_egypt' && !isEgyptPortal
              ? 'admin'
              : tab;
      setActiveTabState(safeTab);
      writeStorage(storageKeys.activeTab, safeTab);
    },
    [storageKeys.activeTab, isEgyptPortal],
  );

  const [featureSection, setFeatureSection] = useState<FeatureSection>('miners');
  const [walletMode, setWalletMode] = useState<'overview' | 'deposit' | 'withdraw' | 'convert'>('overview');
  const {isInstalled, installHint, triggerInstall, dismissHint} = usePWAInstall();

  const [portalLockChecked, setPortalLockChecked] = useState<boolean>(initialPortal.openAdmin);
  const [portalLocked, setPortalLocked] = useState<boolean>(false);

  const checkPortalLock = useCallback(async () => {
    try {
      const token = readStorage(storageKeys.portalToken) ?? '';
      const res = await fetch(`/api/portal/status?region=${regionQuery}`, {
        headers: token ? {'X-Portal-Token': token} : {},
      });
      if (res.ok) {
        const data = (await res.json()) as {lockEnabled?: boolean; unlocked?: boolean};
        setPortalLocked(Boolean(data.lockEnabled && !data.unlocked));
      } else {
        setPortalLocked(false);
      }
    } catch {
      setPortalLocked(false);
    } finally {
      setPortalLockChecked(true);
    }
  }, [regionQuery, storageKeys.portalToken]);

  useEffect(() => {
    checkPortalLock();
  }, [checkPortalLock]);

  const handleUnlockPortal = async (code: string) => {
    const res = await apiFetch<{unlocked: boolean; token: string}>('/api/portal/unlock', {
      method: 'POST',
      body: {region: portalRegion, code},
    });
    if (res.token) {
      writeStorage(storageKeys.portalToken, res.token);
    }
    setPortalLocked(false);
  };

  const refreshActiveUser = useCallback(async () => {
    if (!userToken) return;
    try {
      const res = await apiFetch<{user: UserSession}>(`/api/auth/me?region=${regionQuery}`, {
        token: userToken,
      });
      setUser(res.user);
    } catch (err) {
      // Only log out when server explicitly rejects the token (401), never on network hiccups
      if (err instanceof ApiError && err.status === 401) {
        setUserToken(null);
        setUser(null);
      }
    }
  }, [userToken, regionQuery, setUser, setUserToken]);

  // Restore full live user profile immediately and keep it auto-refreshed silently
  useEffect(() => {
    if (!userToken) return;
    refreshActiveUser();

    const timer = window.setInterval(() => {
      if (document.hidden || activeTab === 'admin' || activeTab === 'admin_egypt') return;
      refreshActiveUser();
    }, 5000);

    const handleVisibility = () => {
      if (!document.hidden && activeTab !== 'admin' && activeTab !== 'admin_egypt') {
        refreshActiveUser();
      }
    };
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [userToken, refreshActiveUser, activeTab]);

  const refreshConfigAndTickers = useCallback(async () => {
    try {
      const [cfgRes, tickRes] = await Promise.all([
        fetch(`/api/config?region=${regionQuery}`),
        fetch('/api/ticker'),
      ]);

      let activeConfigs: PublicAppConfig['coinConfigs'] = [];
      if (cfgRes.ok) {
        const cfg = (await cfgRes.json()) as PublicAppConfig;
        if (Array.isArray(cfg.miningPlans) && cfg.miningPlans.length > 0) {
          setMiningPlans(cfg.miningPlans);
        }
        if (Array.isArray(cfg.depositNetworks) && cfg.depositNetworks.length > 0) {
          setDepositNetworks(cfg.depositNetworks);
        }
        if (Array.isArray(cfg.coinConfigs)) {
          activeConfigs = cfg.coinConfigs;
        }
        if (cfg.supportConfig) {
          setSupportConfig(cfg.supportConfig);
        }
        if (cfg.taskConfig) {
          setTaskConfig(cfg.taskConfig);
        }
      }

      if (tickRes.ok) {
        const data = (await tickRes.json()) as {
          tickers?: Array<{
            symbol: string;
            lastPrice: number;
            priceChangePercent: number;
            highPrice: number;
            lowPrice: number;
            quoteVolume: number;
          }>;
        };
        if (Array.isArray(data.tickers)) {
          const tickMap = new Map(data.tickers.map((t) => [t.symbol, t]));
          const baseBySym = new Map(INITIAL_MARKETS.map((m) => [m.symbol, m]));

          if (activeConfigs.length > 0) {
            const nextMarkets: MarketPair[] = activeConfigs.map((cfg) => {
              const live = tickMap.get(cfg.symbol);
              const baseM = baseBySym.get(cfg.symbol);
              return {
                symbol: cfg.symbol,
                base: cfg.base,
                quote: cfg.quote,
                name: cfg.name,
                glyph: cfg.glyph,
                badgeBg: cfg.badgeBg,
                badgeText: cfg.badgeText,
                lastPrice: live?.lastPrice ?? baseM?.lastPrice ?? 1,
                priceChangePercent: live?.priceChangePercent ?? baseM?.priceChangePercent ?? 0,
                highPrice: live?.highPrice ?? baseM?.highPrice ?? 1,
                lowPrice: live?.lowPrice ?? baseM?.lowPrice ?? 1,
                quoteVolume: live?.quoteVolume ?? baseM?.quoteVolume ?? 25000000,
              };
            });
            setMarkets(nextMarkets);
          } else {
            setMarkets((prev) =>
              prev.map((m) => {
                const live = tickMap.get(m.symbol);
                if (!live) return m;
                return {...m, ...live};
              }),
            );
          }
        }
      }
    } catch {
      // Keep current state silently if offline
    }
  }, [regionQuery]);

  useEffect(() => {
    refreshConfigAndTickers();
    const timer = window.setInterval(() => {
      if (document.hidden || activeTab === 'admin' || activeTab === 'admin_egypt') return;
      refreshConfigAndTickers();
    }, 8000);

    const handleVisibility = () => {
      if (!document.hidden && activeTab !== 'admin' && activeTab !== 'admin_egypt') {
        refreshConfigAndTickers();
      }
    };
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshConfigAndTickers, activeTab]);

  const selectedPair = useMemo(
    () => markets.find((m) => m.symbol === selectedSymbol) ?? markets[0],
    [markets, selectedSymbol],
  );

  const handleSelectPairToTrade = (symbol: string) => {
    setSelectedSymbol(symbol);
    setActiveTab('trade');
  };

  const handleLogin = async (email: string, password: string) => {
    const res = await apiFetch<{token: string; user: UserSession}>('/api/auth/login', {
      method: 'POST',
      body: {email, password, region: portalRegion},
    });
    setUserToken(res.token);
    setUser(res.user);
    setActiveTab('wallets');
  };

  const handleRegister = async (params: {
    displayName: string;
    email: string;
    phone: string;
    password: string;
    referralCode: string;
    region: 'USA' | 'Egypt';
  }) => {
    const res = await apiFetch<{token: string; user: UserSession}>('/api/auth/register', {
      method: 'POST',
      body: params,
    });
    setUserToken(res.token);
    setUser(res.user);
    setActiveTab('wallets');
  };

  const handleSubmitKyc = async (kyc: {
    fullName: string;
    country: string;
    documentType: KycData['documentType'];
    documentNumber: string;
    frontImage: string;
    backImage: string;
    selfieImage: string;
  }) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>('/api/kyc/submit', {
      method: 'POST',
      token: userToken,
      body: kyc,
    });
    setUser(res.user);
  };

  const handleUpdatePreferences = async (region: string, language: string) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>('/api/account/preferences', {
      method: 'PATCH',
      token: userToken,
      body: {region, language},
    });
    setUser(res.user);
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>('/api/account/password', {
      method: 'POST',
      token: userToken,
      body: {currentPassword, newPassword},
    });
    setUser(res.user);
  };

  const handleAddAddress = async (network: string, label: string, address: string) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>('/api/account/addresses', {
      method: 'POST',
      token: userToken,
      body: {network, label, address},
    });
    setUser(res.user);
  };

  const handleDeleteAddress = async (id: string) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>(`/api/account/addresses/${id}`, {
      method: 'DELETE',
      token: userToken,
    });
    setUser(res.user);
  };

  const handleMarkNotificationsRead = async () => {
    if (!userToken) return;
    const res = await apiFetch<{user: UserSession}>('/api/account/notifications/read', {
      method: 'POST',
      token: userToken,
    });
    setUser(res.user);
  };

  const handleSignOut = () => {
    setUserToken(null);
    setUser(null);
  };

  const handleDeposit = async (
    asset: string,
    network: string,
    amount: number,
    receiptImage: string,
    receiptName: string,
  ) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>('/api/wallet/deposit', {
      method: 'POST',
      token: userToken,
      body: {asset, network, amount, receiptImage, receiptName},
    });
    setUser(res.user);
  };

  const handleWithdraw = async (
    asset: string,
    network: string,
    amount: number,
    feeUsdt: number,
    address: string,
    split?: {fromSpotUsdt: number; fromSalaryUsdt: number},
  ) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>('/api/wallet/withdraw', {
      method: 'POST',
      token: userToken,
      body: {
        asset,
        network,
        amount,
        feeUsdt,
        address,
        ...(split
          ? {
              fromSpotUsdt: split.fromSpotUsdt,
              fromSalaryUsdt: split.fromSalaryUsdt,
            }
          : {}),
      },
    });
    setUser(res.user);
  };

  const handleConvert = async (fromAsset: string, toAsset: string, fromAmount: number) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>('/api/wallet/convert', {
      method: 'POST',
      token: userToken,
      body: {fromAsset, toAsset, fromAmount},
    });
    setUser(res.user);
  };

  const handlePlaceOrder = async (orderInput: {
    symbol: string;
    base: string;
    side: TradeSide;
    price: number;
    quantity: number;
    totalUsdt: number;
    durationLabel: string;
  }) => {
    if (!userToken) {
      setActiveTab('account');
      return;
    }
    const res = await apiFetch<{user: UserSession}>('/api/orders', {
      method: 'POST',
      token: userToken,
      body: orderInput,
    });
    setUser(res.user);
  };

  const handleSettleOrder = async (orderId: string) => {
    if (!userToken) return;
    const res = await apiFetch<{user: UserSession}>(`/api/orders/${orderId}/fill`, {
      method: 'POST',
      token: userToken,
    });
    setUser(res.user);
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!userToken) return;
    const res = await apiFetch<{user: UserSession}>(`/api/orders/${orderId}/cancel`, {
      method: 'POST',
      token: userToken,
    });
    setUser(res.user);
  };

  const handleSubscribePlan = async (plan: MiningPlan, amountUsdt: number) => {
    if (!userToken) {
      setActiveTab('account');
      return;
    }
    const res = await apiFetch<{user: UserSession}>('/api/subscriptions', {
      method: 'POST',
      token: userToken,
      body: {planId: plan.id, amountUsdt},
    });
    setUser(res.user);
  };

  const handleSubmitTicket = async (subject: string, message: string) => {
    if (!userToken) {
      setActiveTab('account');
      return;
    }
    const res = await apiFetch<{user: UserSession}>('/api/tickets', {
      method: 'POST',
      token: userToken,
      body: {subject, message},
    });
    setUser(res.user);
  };

  const handleCompleteReviewTask = async (params: {
    siteId: string;
    rating: number;
    comment: string;
  }) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession; creditedUsdt?: number}>('/api/tasks/review', {
      method: 'POST',
      token: userToken,
      body: params,
    });
    setUser(res.user);
    return {creditedUsdt: res.creditedUsdt};
  };

  const handleSubmitPaidTask = async (params: {
    network: string;
    receiptImage: string;
    receiptName: string;
  }) => {
    if (!userToken) throw new Error('Sign in required.');
    const res = await apiFetch<{user: UserSession}>('/api/tasks/paid', {
      method: 'POST',
      token: userToken,
      body: params,
    });
    setUser(res.user);
  };

  const balances = user?.balances ?? EMPTY_BALANCES;
  const orders = user?.orders ?? [];
  const subscriptions = user?.subscriptions ?? [];
  const transactions = user?.transactions ?? [];
  const tickets = user?.tickets ?? [];

  const isAdminScreen = activeTab === 'admin' || activeTab === 'admin_egypt';

  if (!isAdminScreen && portalLockChecked && portalLocked) {
    return <PortalLockGate region={portalRegion} onUnlock={handleUnlockPortal} />;
  }

  return (
    <div className="relative min-h-screen bg-[#060B14] text-[#E6EEF8]">
      {!isAdminScreen && (
        <Suspense fallback={null}>
          <SpaceBackdrop3D />
        </Suspense>
      )}

      <div
        className={`relative z-10 mx-auto w-full min-h-screen flex flex-col bg-[#0B1220]/94 border-x border-[#1E2E4A] transition-[max-width] duration-200 ${
          isAdminScreen
            ? 'max-w-[1240px] shadow-none'
            : 'max-w-[480px] shadow-[0_0_80px_rgba(6,182,212,0.12)]'
        }`}
      >
        {!isAdminScreen && (
          <HeaderBar
            user={user}
            portalRegion={portalRegion}
            showPortalLinks={showCountryPortals}
            onGoHome={() => setActiveTab('home')}
            onOpenInstall={triggerInstall}
            onOpenAccount={() => setActiveTab('account')}
            isInstalled={isInstalled}
          />
        )}

        <main className={isAdminScreen ? 'flex-1' : 'flex-1 px-4 pt-4 pb-20'}>
          <Suspense fallback={<ViewFallback />}>
          {activeTab === 'home' && (
            <HomeView
              markets={markets}
              user={user}
              taskConfig={taskConfig}
              hideTasks={isEgyptPortal}
              showCountryPortals={showCountryPortals}
              onSelectPair={handleSelectPairToTrade}
              onQuickWallet={(m) => {
                setWalletMode(m);
                setActiveTab('wallets');
              }}
              onQuickFeature={(sec) => {
                setFeatureSection(sec);
                setActiveTab('features');
              }}
              onOpenTasks={() => setActiveTab('tasks')}
            />
          )}

          {activeTab === 'market' && (
            <MarketView markets={markets} onSelectPair={handleSelectPairToTrade} />
          )}

          {activeTab === 'trade' && (
            <TradeView
              markets={markets}
              selectedPair={selectedPair}
              onChangePair={setSelectedSymbol}
              onOpenChart={() => setActiveTab('features')}
              user={user}
              balances={balances}
              orders={orders}
              onPlaceOrder={handlePlaceOrder}
              onSettleOrder={handleSettleOrder}
              onCancelOrder={handleCancelOrder}
              onNeedSignIn={() => setActiveTab('account')}
            />
          )}

          {activeTab === 'features' && (
            <FeaturesView
              markets={markets}
              selectedPair={selectedPair}
              onChangePair={setSelectedSymbol}
              timeframe={timeframe}
              onChangeTimeframe={setTimeframe}
              activeSection={featureSection}
              onChangeSection={setFeatureSection}
              onBackHome={() => setActiveTab('home')}
              onGoTrade={() => setActiveTab('trade')}
              user={user}
              usdtBalance={balances.USDT ?? 0}
              miningPlans={miningPlans}
              subscriptions={subscriptions}
              tickets={tickets}
              supportConfig={supportConfig}
              onSubscribePlan={handleSubscribePlan}
              onSubmitTicket={handleSubmitTicket}
              onNeedSignIn={() => setActiveTab('account')}
              onOpenTasks={() => setActiveTab('tasks')}
              hideTasks={isEgyptPortal}
            />
          )}

          {activeTab === 'tasks' && !isEgyptPortal && (
            <TasksView
              user={user}
              taskConfig={taskConfig}
              depositNetworks={depositNetworks}
              supportConfig={supportConfig}
              onOpenSupport={() => setActiveTab('account')}
              onBackHome={() => setActiveTab('home')}
              onGoWallets={() => {
                setWalletMode('overview');
                setActiveTab('wallets');
              }}
              onNeedSignIn={() => setActiveTab('account')}
              onCompleteReviewTask={handleCompleteReviewTask}
              onSubmitPaidTask={handleSubmitPaidTask}
            />
          )}

          {activeTab === 'wallets' && (
            <WalletsView
              key={walletMode}
              user={user}
              balances={balances}
              markets={markets}
              depositNetworks={depositNetworks}
              supportConfig={supportConfig}
              transactions={transactions}
              initialMode={walletMode}
              onDeposit={handleDeposit}
              onWithdraw={handleWithdraw}
              onConvert={handleConvert}
              onSelectPairToTrade={handleSelectPairToTrade}
              onNeedSignIn={() => setActiveTab('account')}
              onGoToKyc={() => setActiveTab('account')}
              onOpenSupport={() => setActiveTab('account')}
              hideYtSalary={isEgyptPortal}
            />
          )}

          {activeTab === 'account' && (
            <AccountView
              user={user}
              portalRegion={portalRegion}
              markets={markets}
              supportConfig={supportConfig}
              onBackHome={() => setActiveTab('home')}
              onLogin={handleLogin}
              onRegister={handleRegister}
              onSubmitKyc={handleSubmitKyc}
              onUpdatePreferences={handleUpdatePreferences}
              onChangePassword={handleChangePassword}
              onAddAddress={handleAddAddress}
              onDeleteAddress={handleDeleteAddress}
              onMarkNotificationsRead={handleMarkNotificationsRead}
              onSubmitTicket={handleSubmitTicket}
              onSignOut={handleSignOut}
              onOpenInstall={triggerInstall}
              isInstalled={isInstalled}
              onOpenTasks={() => setActiveTab('tasks')}
            />
          )}

          {activeTab === 'admin' && !isEgyptPortal && (
            <AdminPanelView
              key="main"
              panel="main"
              adminToken={adminToken}
              onSetAdminToken={setAdminToken}
              onRefreshActiveUser={refreshActiveUser}
              onRefreshConfig={refreshConfigAndTickers}
              onBack={() => setActiveTab('account')}
            />
          )}

          {activeTab === 'admin_egypt' && isEgyptPortal && (
            <AdminPanelView
              key="egypt"
              panel="egypt"
              adminToken={adminToken}
              onSetAdminToken={setAdminToken}
              onRefreshActiveUser={refreshActiveUser}
              onRefreshConfig={refreshConfigAndTickers}
              onBack={() => setActiveTab('account')}
            />
          )}
          </Suspense>
        </main>

        {!isAdminScreen && (
          <BottomNav
            activeTab={activeTab === 'tasks' ? 'features' : activeTab}
            onSelectTab={(tab) => {
              if (tab === 'wallets') setWalletMode('overview');
              setActiveTab(tab);
            }}
          />
        )}
      </div>

      {installHint && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] rounded-xl bg-[#0E1729] border border-[#22D3EE]/50 px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-2 text-xs text-[#E6EEF8]"
        >
          <span>{installHint}</span>
          <button
            type="button"
            onClick={dismissHint}
            aria-label="Dismiss install hint"
            className="text-[#8EA4C4] hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
