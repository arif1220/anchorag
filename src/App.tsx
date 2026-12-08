import {useCallback, useEffect, useMemo, useState} from 'react';
import AccountView from './components/AccountView';
import AdminPanelView from './components/AdminPanelView';
import BottomNav from './components/BottomNav';
import FeaturesView from './components/FeaturesView';
import HeaderBar from './components/HeaderBar';
import HomeView from './components/HomeView';
import InstallModal from './components/InstallModal';
import MarketView from './components/MarketView';
import SpaceBackdrop3D from './components/SpaceBackdrop3D';
import TasksView from './components/TasksView';
import TradeView from './components/TradeView';
import WalletsView from './components/WalletsView';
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
import {apiFetch} from './utils/apiClient';
import {DEFAULT_TASK_CONFIG, TaskSystemConfig} from './utils/taskRules';
import {TimeframeOption, TradeSide} from './utils/tradingMath';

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
  const [userToken, setUserToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);

  const [markets, setMarkets] = useState<MarketPair[]>(INITIAL_MARKETS);
  const [miningPlans, setMiningPlans] = useState<MiningPlan[]>(MINING_PLANS);
  const [depositNetworks, setDepositNetworks] = useState<DepositNetworkConfig[]>(
    DEPOSIT_NETWORKS.map((d) => ({...d, active: true})),
  );
  const [supportConfig, setSupportConfig] = useState<SupportConfig>({
    telegramHandle: '@AnchoragCoin_Support',
    telegramUrl: 'https://t.me/AnchoragCoin_Support',
    supportEmail: 'support@anchoragcoin.io',
    supportNote: '24/7 Live Desk · Deposit, Withdrawal & KYC Support',
  });
  const [taskConfig, setTaskConfig] = useState<TaskSystemConfig>(DEFAULT_TASK_CONFIG);

  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTCUSDT');
  const [timeframe, setTimeframe] = useState<TimeframeOption>('1D');

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [featureSection, setFeatureSection] = useState<FeatureSection>('miners');
  const [walletMode, setWalletMode] = useState<'overview' | 'deposit' | 'withdraw' | 'convert'>('overview');
  const [installOpen, setInstallOpen] = useState(false);

  const refreshActiveUser = useCallback(async () => {
    if (!userToken) return;
    try {
      const res = await apiFetch<{user: UserSession}>('/api/auth/me', {token: userToken});
      setUser(res.user);
    } catch {
      // Ignore transient refresh failure
    }
  }, [userToken]);

  const refreshConfigAndTickers = useCallback(async () => {
    try {
      const [cfgRes, tickRes] = await Promise.all([
        fetch('/api/config'),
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
  }, []);

  useEffect(() => {
    refreshConfigAndTickers();
    const timer = window.setInterval(refreshConfigAndTickers, 10000);
    return () => window.clearInterval(timer);
  }, [refreshConfigAndTickers]);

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
      body: {email, password},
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

  return (
    <div className="relative min-h-screen bg-[#060B14] text-[#E6EEF8]">
      <SpaceBackdrop3D />

      <div className="relative z-10 mx-auto w-full max-w-[480px] min-h-screen flex flex-col bg-[#0B1220]/92 border-x border-[#1E2E4A] shadow-[0_0_80px_rgba(6,182,212,0.12)]">
        <HeaderBar
          user={user}
          onGoHome={() => setActiveTab('home')}
          onOpenInstall={() => setInstallOpen(true)}
          onOpenAccount={() => setActiveTab('account')}
        />

        <main className="flex-1 px-4 pt-4 pb-20">
          {activeTab === 'home' && (
            <HomeView
              markets={markets}
              user={user}
              taskConfig={taskConfig}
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
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              user={user}
              taskConfig={taskConfig}
              depositNetworks={depositNetworks}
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
              transactions={transactions}
              initialMode={walletMode}
              onDeposit={handleDeposit}
              onWithdraw={handleWithdraw}
              onConvert={handleConvert}
              onSelectPairToTrade={handleSelectPairToTrade}
              onNeedSignIn={() => setActiveTab('account')}
              onGoToKyc={() => setActiveTab('account')}
            />
          )}

          {activeTab === 'account' && (
            <AccountView
              user={user}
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
              onOpenInstall={() => setInstallOpen(true)}
              onOpenAdmin={() => setActiveTab('admin')}
              onOpenTasks={() => setActiveTab('tasks')}
            />
          )}

          {activeTab === 'admin' && (
            <AdminPanelView
              adminToken={adminToken}
              onSetAdminToken={setAdminToken}
              onRefreshActiveUser={refreshActiveUser}
              onRefreshConfig={refreshConfigAndTickers}
              onBack={() => setActiveTab('account')}
            />
          )}
        </main>

        <BottomNav
          activeTab={
            activeTab === 'admin' ? 'account' : activeTab === 'tasks' ? 'features' : activeTab
          }
          onSelectTab={(tab) => {
            if (tab === 'wallets') setWalletMode('overview');
            setActiveTab(tab);
          }}
        />
      </div>

      <InstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  );
}
