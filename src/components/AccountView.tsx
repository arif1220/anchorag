import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Headphones,
  History,
  Image as ImageIcon,
  KeyRound,
  ListChecks,
  LogOut,
  Plus,
  Send,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Wallet,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {MarketPair} from '../data/markets';
import {KycData, SupportConfig, UserSession} from '../types/app';
import {readAndOptimizeImageFile} from '../utils/imageUpload';
import {
  formatCryptoPrice,
  isValidReceiptImageDataUrl,
  validateKycSubmission,
  validateRegistration,
} from '../utils/tradingMath';

type AccountSubView =
  | 'menu'
  | 'kyc'
  | 'history'
  | 'language'
  | 'addresses'
  | 'password'
  | 'notifications'
  | 'support'
  | 'invitation'
  | 'about'
  | 'msb';

interface AccountViewProps {
  user: UserSession | null;
  portalRegion?: 'USA' | 'Egypt';
  showCountryPortals?: boolean;
  markets: MarketPair[];
  supportConfig: SupportConfig;
  onBackHome: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (params: {
    displayName: string;
    email: string;
    phone: string;
    password: string;
    referralCode: string;
    region: 'USA' | 'Egypt';
  }) => Promise<void>;
  onSubmitKyc: (kyc: {
    fullName: string;
    country: string;
    documentType: KycData['documentType'];
    documentNumber: string;
    frontImage: string;
    backImage: string;
    selfieImage: string;
  }) => Promise<void>;
  onUpdatePreferences: (region: string, language: string) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onAddAddress: (network: string, label: string, address: string) => Promise<void>;
  onDeleteAddress: (id: string) => Promise<void>;
  onMarkNotificationsRead: () => Promise<void>;
  onSubmitTicket: (subject: string, message: string) => Promise<void>;
  onSignOut: () => void;
  onOpenInstall: () => void;
  isInstalled?: boolean;
  onOpenAdmin: () => void;
  onOpenEgyptAdmin: () => void;
  onOpenTasks: () => void;
}

const SUBVIEW_TITLES: Record<AccountSubView, string> = {
  menu: 'ACCOUNT INFO',
  kyc: 'VERIFICATIONS (KYC)',
  history: 'TRADE HISTORY',
  language: 'LANGUAGE & REGION',
  addresses: 'WITHDRAWAL ADDRESS',
  password: 'PASSWORD',
  notifications: 'NOTIFICATIONS',
  support: 'CUSTOMER SUPPORT',
  invitation: 'MY INVITATION',
  about: 'ABOUT US (USA)',
  msb: 'USA MSB APPROVAL',
};

export default function AccountView({
  user,
  portalRegion = 'USA',
  showCountryPortals = false,
  markets,
  supportConfig,
  onBackHome,
  onLogin,
  onRegister,
  onSubmitKyc,
  onUpdatePreferences,
  onChangePassword,
  onAddAddress,
  onDeleteAddress,
  onMarkNotificationsRead,
  onSubmitTicket,
  onSignOut,
  onOpenInstall,
  isInstalled = false,
  onOpenAdmin,
  onOpenEgyptAdmin,
  onOpenTasks,
}: AccountViewProps) {
  const [subView, setSubView] = useState<AccountSubView>('menu');

  // Auth state
  const [authTab, setAuthTab] = useState<'SIGN_IN' | 'REGISTER'>('SIGN_IN');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Copy state
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedTg, setCopiedTg] = useState(false);

  const isEgyptPortal = portalRegion === 'Egypt';

  // KYC form state
  const [kycFullName, setKycFullName] = useState(user?.kyc?.fullName ?? '');
  const [kycCountry, setKycCountry] = useState(
    user?.kyc?.country ?? (isEgyptPortal ? 'Egypt' : ''),
  );
  const [kycDocType, setKycDocType] = useState<KycData['documentType']>(
    user?.kyc?.documentType ?? 'National ID',
  );
  const [kycDocNumber, setKycDocNumber] = useState(user?.kyc?.documentNumber ?? '');
  const [kycFrontImage, setKycFrontImage] = useState(user?.kyc?.frontImage ?? '');
  const [kycBackImage, setKycBackImage] = useState(user?.kyc?.backImage ?? '');
  const [kycSelfieImage, setKycSelfieImage] = useState(user?.kyc?.selfieImage ?? '');
  const [kycError, setKycError] = useState<string | null>(null);
  const [kycSuccess, setKycSuccess] = useState<string | null>(null);
  const [kycBusy, setKycBusy] = useState(false);

  // Preferences state
  const [prefRegion, setPrefRegion] = useState(isEgyptPortal ? 'Egypt' : 'USA');
  const [prefLang, setPrefLang] = useState('English');
  const [prefNotice, setPrefNotice] = useState<string | null>(null);

  // Password change state
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwNotice, setPwNotice] = useState<{type: 'error' | 'success'; text: string} | null>(null);

  // Withdrawal address state
  const [addrNet, setAddrNet] = useState('TRC20');
  const [addrLabel, setAddrLabel] = useState('');
  const [addrVal, setAddrVal] = useState('');
  const [addrNotice, setAddrNotice] = useState<string | null>(null);

  // Support state
  const [tktSub, setTktSub] = useState('');
  const [tktMsg, setTktMsg] = useState('');
  const [tktNotice, setTktNotice] = useState<string | null>(null);

  const btcPrice = markets.find((m) => m.symbol === 'BTCUSDT')?.lastPrice ?? 43000;
  const totalUsdValue = useMemo(() => {
    if (!user) return 0;
    const spotVal = Object.entries(user.balances).reduce((sum, [asset, qty]) => {
      if (!qty || qty <= 0) return sum;
      if (asset === 'USDT') return sum + qty;
      const p = markets.find((m) => m.base === asset)?.lastPrice ?? 0;
      return sum + qty * p;
    }, 0);
    return spotVal + (isEgyptPortal ? 0 : (user.youtubeSalaryUsdt ?? 0));
  }, [user, markets, isEgyptPortal]);

  const unreadCount = useMemo(
    () => (user?.notifications ?? []).filter((n) => !n.read).length,
    [user],
  );

  const handleOpenSubView = async (target: AccountSubView) => {
    setSubView(target);
    if (target === 'notifications' && unreadCount > 0) {
      try {
        await onMarkNotificationsRead();
      } catch {
        // Ignore silent read error
      }
    }
  };

  const handleCopyInvite = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard blocked in iframe
    }
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1600);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authTab === 'REGISTER') {
      const check = validateRegistration({
        displayName,
        email,
        phone,
        password,
        referralCode,
      });
      if (!check.valid) {
        setAuthError(check.error ?? 'Invalid registration details.');
        return;
      }
      setAuthBusy(true);
      try {
        await onRegister({
          displayName: displayName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          referralCode: referralCode.trim().toUpperCase(),
          region: portalRegion,
        });
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Registration failed.');
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setAuthError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    setAuthBusy(true);
    try {
      await onLogin(email.trim().toLowerCase(), password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleKycPhotoChange = async (
    slot: 'front' | 'back' | 'selfie',
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setKycError(null);
    try {
      const optimized = await readAndOptimizeImageFile(file);
      if (!isValidReceiptImageDataUrl(optimized)) {
        throw new Error('Selected file is not a valid image.');
      }
      if (slot === 'front') setKycFrontImage(optimized);
      if (slot === 'back') setKycBackImage(optimized);
      if (slot === 'selfie') setKycSelfieImage(optimized);
    } catch (err) {
      setKycError(err instanceof Error ? err.message : 'Failed to load photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleKycSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setKycError(null);
    setKycSuccess(null);

    const check = validateKycSubmission({
      fullName: kycFullName,
      country: kycCountry,
      documentType: kycDocType,
      documentNumber: kycDocNumber,
      frontImage: kycFrontImage,
      backImage: kycBackImage,
      selfieImage: kycSelfieImage,
    });
    if (!check.valid) {
      setKycError(check.error ?? 'Invalid KYC details.');
      return;
    }

    setKycBusy(true);
    try {
      await onSubmitKyc({
        fullName: kycFullName.trim(),
        country: kycCountry.trim(),
        documentType: kycDocType,
        documentNumber: kycDocNumber.trim(),
        frontImage: kycFrontImage,
        backImage: kycBackImage,
        selfieImage: kycSelfieImage,
      });
      setKycSuccess('KYC details and 3 document photos submitted for Admin approval.');
    } catch (err) {
      setKycError(err instanceof Error ? err.message : 'Failed to submit KYC.');
    } finally {
      setKycBusy(false);
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrefNotice(null);
    try {
      await onUpdatePreferences(prefRegion, prefLang);
      setPrefNotice('Language & Region preferences saved.');
    } catch (err) {
      setPrefNotice(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwNotice(null);
    if (newPw.length < 6) {
      setPwNotice({type: 'error', text: 'New password must be at least 6 characters.'});
      return;
    }
    if (newPw !== confirmPw) {
      setPwNotice({type: 'error', text: 'New passwords do not match.'});
      return;
    }
    try {
      await onChangePassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      setConfirmPw('');
      setPwNotice({type: 'success', text: 'Password updated successfully.'});
    } catch (err) {
      setPwNotice({type: 'error', text: err instanceof Error ? err.message : 'Update failed.'});
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrNotice(null);
    if (addrVal.trim().length < 10) {
      setAddrNotice('Enter a valid wallet address (min 10 chars).');
      return;
    }
    try {
      await onAddAddress(addrNet, addrLabel.trim() || `${addrNet} Wallet`, addrVal.trim());
      setAddrLabel('');
      setAddrVal('');
      setAddrNotice('Withdrawal address saved.');
    } catch (err) {
      setAddrNotice(err instanceof Error ? err.message : 'Could not save address.');
    }
  };

  const handleSaveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setTktNotice(null);
    if (tktSub.trim().length < 3 || tktMsg.trim().length < 6) {
      setTktNotice('Enter a subject and detailed message.');
      return;
    }
    try {
      await onSubmitTicket(tktSub.trim(), tktMsg.trim());
      setTktSub('');
      setTktMsg('');
      setTktNotice('Support ticket sent. Admin will reply here.');
    } catch (err) {
      setTktNotice(err instanceof Error ? err.message : 'Failed to send ticket.');
    }
  };

  if (!user) {
    return (
      <div className="space-y-4 pb-6">
        <section className="ac-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-sm font-bold tracking-wider text-[#E6EEF8]">
              {isEgyptPortal ? 'ANCHORAGCOIN EGYPT' : 'ANCHORAGCOIN ACCOUNT'}
            </h1>
            <span
              className={`text-[11px] font-semibold ${
                isEgyptPortal ? 'text-[#FCD34D]' : 'text-[#8EA4C4]'
              }`}
            >
              {isEgyptPortal ? 'EN · EGYPT' : 'EN · USA'}
            </span>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A] p-0.5">
            <button
              type="button"
              onClick={() => {
                setAuthTab('SIGN_IN');
                setAuthError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                authTab === 'SIGN_IN'
                  ? 'bg-[#22D3EE] text-[#04101D]'
                  : 'text-[#8EA4C4] hover:text-[#E6EEF8]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('REGISTER');
                setAuthError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                authTab === 'REGISTER'
                  ? 'bg-[#22D3EE] text-[#04101D]'
                  : 'text-[#8EA4C4] hover:text-[#E6EEF8]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authTab === 'REGISTER' && (
              <>
                <div className="space-y-1">
                  <label htmlFor="auth-name" className="text-[11px] font-semibold text-[#9FB3D1]">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none focus:border-[#22D3EE]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-phone" className="text-[11px] font-semibold text-[#9FB3D1]">
                    Phone Number
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={isEgyptPortal ? '+20 100 234 5678' : '+1 555 234 5678'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm font-mono text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none focus:border-[#22D3EE]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="auth-referral"
                    className={`text-[11px] font-semibold ${
                      isEgyptPortal ? 'text-[#FCD34D]' : 'text-[#22D3EE]'
                    }`}
                  >
                    {isEgyptPortal
                      ? 'Egypt Referral Code (Required)'
                      : 'USA Referral Code (Required)'}
                  </label>
                  <input
                    id="auth-referral"
                    type="text"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    placeholder={isEgyptPortal ? 'Enter Egypt code (e.g. EGYPT2026)' : 'Enter USA code (e.g. ANCHORAG2026)'}
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border text-sm font-mono uppercase text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none ${
                      isEgyptPortal
                        ? 'border-[#F59E0B]/40 focus:border-[#F59E0B]'
                        : 'border-[#22D3EE]/40 focus:border-[#22D3EE]'
                    }`}
                  />
                </div>
              </>
            )}

            <div className="space-y-1">
              <label htmlFor="auth-email" className="text-[11px] font-semibold text-[#9FB3D1]">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-password" className="text-[11px] font-semibold text-[#9FB3D1]">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-sm text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            {authError && (
              <p role="alert" className="text-xs text-[#FB7185] font-medium">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] disabled:opacity-60 text-[#04101D] text-xs font-bold transition-colors cursor-pointer"
            >
              {authBusy ? 'Please wait...' : authTab === 'SIGN_IN' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </section>

        {isEgyptPortal ? (
          <section className="ac-card rounded-2xl p-4 flex items-center justify-between gap-3 border border-[#F59E0B]/30">
            <div className="space-y-1">
              <div className="text-xs font-bold tracking-wider text-[#FCD34D]">
                EGYPT ADMIN PANEL
              </div>
              <p className="text-[11px] text-[#8EA4C4]">
                Dedicated panel for Egypt country users, KYC, trades, and payouts
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenEgyptAdmin}
              className="px-3.5 py-2 rounded-lg bg-[#162238] border border-[#F59E0B]/50 hover:bg-[#F59E0B]/15 text-[#FCD34D] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Egypt Admin</span>
            </button>
          </section>
        ) : (
          <div className="space-y-3">
            <section className="ac-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold tracking-wider text-[#E6EEF8]">ADMIN PANEL (USA)</div>
                <p className="text-[11px] text-[#8EA4C4]">
                  Manage USA users, win/loss trades, KYC, coins, and referrals
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-3.5 py-2 rounded-lg bg-[#162238] border border-[#22D3EE]/50 hover:bg-[#22D3EE]/15 text-[#22D3EE] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Admin</span>
              </button>
            </section>

            {showCountryPortals && (
              <section className="ac-card rounded-2xl p-4 flex items-center justify-between gap-3 border border-[#F59E0B]/35">
                <div className="space-y-1">
                  <div className="text-xs font-bold tracking-wider text-[#FCD34D]">
                    EGYPT PORTAL &amp; ADMIN
                  </div>
                  <p className="text-[11px] text-[#8EA4C4]">
                    Separate Egypt app (/egypt) &amp; Admin (/egypt/admin) — No Tasks / No YT Salary
                  </p>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <a
                    href="/egypt"
                    className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#04101D] text-[11px] font-bold text-center"
                  >
                    Open Egypt
                  </a>
                  <a
                    href="/egypt/admin"
                    className="px-3 py-1.5 rounded-lg bg-[#162238] border border-[#F59E0B]/50 hover:bg-[#F59E0B]/15 text-[#FCD34D] text-[11px] font-bold text-center"
                  >
                    Egypt Admin
                  </a>
                </div>
              </section>
            )}
          </div>
        )}

        {!isInstalled && (
          <section className="ac-card rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold tracking-wider text-[#E6EEF8]">
                INSTALL APP (MOBILE &amp; PC)
              </div>
              <p className="text-[11px] text-[#8EA4C4]">
                Add AnchoragCoin app to Home Screen or Desktop
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenInstall}
              className="px-3.5 py-2 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Install</span>
            </button>
          </section>
        )}
      </div>
    );
  }

  const kycBadgeText =
    user.kycStatus === 'NOT_SUBMITTED' ? 'NONE' : user.kycStatus;
  const kycTextColor =
    user.kycStatus === 'APPROVED'
      ? 'text-[#10B981]'
      : user.kycStatus === 'PENDING'
        ? 'text-[#38BDF8]'
        : user.kycStatus === 'REJECTED'
          ? 'text-[#F43F5E]'
          : 'text-[#8EA4C4]';

  const avatarInitial = (user.displayName || user.email || 'A').trim()[0].toUpperCase();
  const langShort = user.language.slice(0, 2).toUpperCase();

  return (
    <div className="space-y-3 pb-6">
      {/* Account Info Header Bar (Matching 2nd Screenshot Layout) */}
      <div className="flex items-center justify-between py-1">
        <button
          type="button"
          onClick={() => (subView === 'menu' ? onBackHome() : setSubView('menu'))}
          aria-label={subView === 'menu' ? 'Back to home' : 'Back to account info'}
          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#CFE0F5] hover:bg-[#111B2E] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <h1 className="text-xs font-bold tracking-wider text-[#E6EEF8]">
          {subView === 'about'
            ? isEgyptPortal
              ? 'ABOUT US (EGYPT)'
              : 'ABOUT US (USA)'
            : subView === 'msb'
              ? isEgyptPortal
                ? 'EGYPT COMPLIANCE'
                : 'USA MSB APPROVAL'
              : SUBVIEW_TITLES[subView]}
        </h1>
        <button
          type="button"
          onClick={() => handleOpenSubView('support')}
          aria-label="Customer support"
          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#CFE0F5] hover:text-[#22D3EE] hover:bg-[#111B2E] cursor-pointer"
        >
          <Headphones className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* MAIN ACCOUNT INFO MENU */}
      {subView === 'menu' && (
        <>
          {/* Profile Summary Card */}
          <section className="rounded-2xl p-4 bg-gradient-to-br from-[#13223D] via-[#0F1B30] to-[#0B1322] border border-[#22D3EE]/35 space-y-2.5">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-full bg-[#22D3EE]/15 border-2 border-[#22D3EE] flex items-center justify-center text-base font-bold text-[#22D3EE] shrink-0">
                {avatarInitial}
              </div>

              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#E6EEF8] truncate">{user.email}</span>
                  <span className="text-[10px] font-bold text-[#22D3EE] shrink-0">
                    {user.region} · {langShort}
                  </span>
                </div>

                <div className="text-[11px] font-mono tabular-nums text-[#8EA4C4]">
                  LEVEL: {user.level} · UID: {user.uid} · SCORE: {user.creditScore}
                  {user.phone ? ` · ${user.phone}` : ''}
                </div>

                <div className="text-[11px] font-mono tabular-nums text-[#38BDF8]">
                  {(user.balances.USDT ?? 0).toFixed(2)} USDT ·{' '}
                  {(user.balances.BTC ?? 0).toFixed(4)} BTC (≈ ${formatCryptoPrice(totalUsdValue)})
                </div>

                {!isEgyptPortal && (
                  <div className="text-[10px] font-mono tabular-nums text-[#10B981]">
                    YT SALARY: ${(user.youtubeSalaryUsdt ?? 0).toFixed(2)} · WITHDRAWAL AMT: $
                    {(user.balances.USDT ?? 0).toFixed(2)} · TOTAL WITHDRAWAL: $
                    {((user.balances.USDT ?? 0) + (user.youtubeSalaryUsdt ?? 0)).toFixed(2)} USDT
                  </div>
                )}

                <div className="flex items-center justify-between pt-0.5 text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => handleCopyInvite(user.personalInviteCode)}
                    className="inline-flex items-center gap-1.5 text-[#CFE0F5] hover:text-[#22D3EE] cursor-pointer"
                  >
                    <span>
                      INVITE: <strong className="text-[#E6EEF8]">{user.personalInviteCode}</strong>
                    </span>
                    {copiedInvite ? (
                      <Check className="w-3 h-3 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3 h-3 text-[#8EA4C4]" />
                    )}
                  </button>

                  <span className="text-[#8EA4C4]">
                    KYC: <strong className={kycTextColor}>{kycBadgeText}</strong>
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Install App Card */}
          {!isInstalled && (
            <section className="rounded-2xl p-3.5 bg-[#0F1B30] border border-[#22D3EE]/35 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#22D3EE]/15 border border-[#22D3EE]/40 flex items-center justify-center text-xs font-extrabold text-[#22D3EE] shrink-0">
                  A
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#E6EEF8] truncate">
                    INSTALL APP (MOBILE &amp; PC)
                  </div>
                  <p className="text-[10px] text-[#8EA4C4] truncate">
                    Add AnchoragCoin app to Home Screen or Desktop
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenInstall}
                className="px-3.5 py-1.5 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold shrink-0 cursor-pointer"
              >
                Install
              </button>
            </section>
          )}

          {/* Menu Group 1: Daily Tasks (USA only), Verifications & Trade History */}
          <div className="ac-card rounded-2xl divide-y divide-[#182640] overflow-hidden">
            {!isEgyptPortal && (
              <button
                type="button"
                onClick={onOpenTasks}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
              >
                <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                  <ListChecks className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
                  <span>DAILY TASKS &amp; YT SALARY</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono">
                  <span className="text-[#10B981]">
                    {user.taskState?.completedCount ?? 0}/25
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleOpenSubView('kyc')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <ShieldCheck className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
                <span>VERIFICATIONS (KYC)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono">
                <span className={kycTextColor}>{kycBadgeText}</span>
                <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenSubView('history')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <History className="w-4 h-4 text-[#8EA4C4]" aria-hidden="true" />
                <span>TRADE HISTORY</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8EA4C4]">
                <span>{user.orders.length}</span>
                <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Menu Group 2: Language, Withdrawal Address, Password */}
          <div className="ac-card rounded-2xl divide-y divide-[#182640] overflow-hidden">
            <button
              type="button"
              onClick={() => handleOpenSubView('language')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <Globe className="w-4 h-4 text-[#8EA4C4]" aria-hidden="true" />
                <span>LANGUAGE &amp; REGION</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8EA4C4]">
                <span>
                  {user.language} · {user.region}
                </span>
                <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenSubView('addresses')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <Wallet className="w-4 h-4 text-[#8EA4C4]" aria-hidden="true" />
                <span>WITHDRAWAL ADDRESS</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8EA4C4]">
                <span>{user.withdrawalAddresses.length}</span>
                <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenSubView('password')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <KeyRound className="w-4 h-4 text-[#8EA4C4]" aria-hidden="true" />
                <span>PASSWORD</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
            </button>
          </div>

          {/* Menu Group 3: Notifications, Support, Invitation, About Us, MSB Approval */}
          <div className="ac-card rounded-2xl divide-y divide-[#182640] overflow-hidden">
            <button
              type="button"
              onClick={() => handleOpenSubView('notifications')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <Bell className="w-4 h-4 text-[#8EA4C4]" aria-hidden="true" />
                <span>NOTIFICATIONS</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px]">
                {unreadCount > 0 && (
                  <span className="text-[#10B981] font-semibold">{unreadCount} new</span>
                )}
                <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenSubView('support')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <Headphones className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
                <span>CUSTOMER SUPPORT (TELEGRAM &amp; TICKET)</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleOpenSubView('invitation')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <UserPlus className="w-4 h-4 text-[#8EA4C4]" aria-hidden="true" />
                <span>MY INVITATION</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleOpenSubView('about')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <Building2 className="w-4 h-4 text-[#8EA4C4]" aria-hidden="true" />
                <span>{isEgyptPortal ? 'ABOUT US (EGYPT)' : 'ABOUT US (USA)'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleOpenSubView('msb')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#162238] cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-3 text-xs font-semibold text-[#E6EEF8]">
                <BadgeCheck className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
                <span>{isEgyptPortal ? 'EGYPT COMPLIANCE' : 'USA MSB APPROVAL'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#687FA0]" aria-hidden="true" />
            </button>
          </div>

          {/* Region-Locked Admin Panel Access */}
          {isEgyptPortal ? (
            <div className="ac-card rounded-2xl p-3.5 flex items-center justify-between gap-3 border border-[#F59E0B]/30">
              <div>
                <div className="text-xs font-bold text-[#FCD34D]">EGYPT ADMIN PANEL</div>
                <div className="text-[10px] text-[#8EA4C4]">
                  Egypt country users, KYC, trades &amp; payouts
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenEgyptAdmin}
                className="px-3.5 py-2 rounded-lg bg-[#162238] border border-[#F59E0B]/50 hover:bg-[#F59E0B]/15 text-[#FCD34D] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Egypt Admin</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="ac-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#E6EEF8]">ADMIN CONTROL PANEL (USA)</div>
                  <div className="text-[10px] text-[#8EA4C4]">
                    USA users, Win/Loss control, KYC approvals &amp; coin CRUD
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-3.5 py-2 rounded-lg bg-[#162238] border border-[#22D3EE]/50 hover:bg-[#22D3EE]/15 text-[#22D3EE] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open Admin</span>
                </button>
              </div>

              {showCountryPortals && (
                <div className="ac-card rounded-2xl p-3.5 flex items-center justify-between gap-3 border border-[#F59E0B]/35">
                  <div>
                    <div className="text-xs font-bold text-[#FCD34D]">EGYPT PORTAL &amp; ADMIN</div>
                    <div className="text-[10px] text-[#8EA4C4]">
                      Open /egypt or /egypt/admin — No Tasks / No YT Salary
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href="/egypt"
                      className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#04101D] text-[11px] font-bold"
                    >
                      Egypt
                    </a>
                    <a
                      href="/egypt/admin"
                      className="px-3 py-1.5 rounded-lg bg-[#162238] border border-[#F59E0B]/50 hover:bg-[#F59E0B]/15 text-[#FCD34D] text-[11px] font-bold"
                    >
                      Admin
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sign Out */}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-3 rounded-xl bg-[#0E1729] border border-[#22324F] hover:border-[#F43F5E]/60 text-[#FB7185] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </>
      )}

      {/* SUBVIEW 1: VERIFICATIONS (KYC WITH FRONT, BACK, SELFIE) */}
      {subView === 'kyc' && (
        <section className="ac-card rounded-2xl p-5 space-y-3">
          {user.kycStatus === 'APPROVED' && (
            <div className="p-4 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 space-y-2.5 text-xs text-[#6EE7B7]">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">KYC Approved</p>
                  <p className="text-[11px] text-[#A7F3D0]">
                    Verified for {user.kyc?.fullName} ({user.kyc?.documentType}: {user.kyc?.documentNumber}).
                    Withdrawals are enabled.
                  </p>
                </div>
              </div>
              {user.kyc && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {[
                    {label: 'Front', src: user.kyc.frontImage},
                    {label: 'Back', src: user.kyc.backImage},
                    {label: 'Selfie', src: user.kyc.selfieImage},
                  ].map(
                    (img) =>
                      img.src &&
                      isValidReceiptImageDataUrl(img.src) && (
                        <div key={img.label} className="rounded-lg overflow-hidden bg-[#060B14] border border-[#10B981]/30">
                          <img src={img.src} alt={`KYC ${img.label}`} className="w-full h-16 object-cover" />
                          <div className="text-[9px] text-center py-0.5 text-[#A7F3D0]">{img.label}</div>
                        </div>
                      ),
                  )}
                </div>
              )}
            </div>
          )}

          {user.kycStatus === 'PENDING' && (
            <div className="p-4 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 space-y-2.5 text-xs text-[#BAE6FD]">
              <div className="flex items-start gap-2.5">
                <Clock className="w-5 h-5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">KYC Pending Review</p>
                  <p className="text-[11px] text-[#7DD3FC]">
                    Submitted {user.kyc?.documentType} ({user.kyc?.documentNumber}). Withdrawals unlock
                    once Admin approves your verification.
                  </p>
                </div>
              </div>
              {user.kyc && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {[
                    {label: 'Front', src: user.kyc.frontImage},
                    {label: 'Back', src: user.kyc.backImage},
                    {label: 'Selfie', src: user.kyc.selfieImage},
                  ].map(
                    (img) =>
                      img.src &&
                      isValidReceiptImageDataUrl(img.src) && (
                        <div key={img.label} className="rounded-lg overflow-hidden bg-[#060B14] border border-[#38BDF8]/30">
                          <img src={img.src} alt={`KYC ${img.label}`} className="w-full h-16 object-cover" />
                          <div className="text-[9px] text-center py-0.5 text-[#BAE6FD]">{img.label}</div>
                        </div>
                      ),
                  )}
                </div>
              )}
            </div>
          )}

          {(user.kycStatus === 'NOT_SUBMITTED' || user.kycStatus === 'REJECTED') && (
            <form onSubmit={handleKycSubmit} className="space-y-3">
              {user.kycStatus === 'REJECTED' && (
                <p className="text-xs text-[#FB7185] bg-[#F43F5E]/10 border border-[#F43F5E]/30 rounded-lg p-2.5">
                  Previous KYC rejected{user.kyc?.note ? `: ${user.kyc.note}` : '.'} Please resubmit.
                </p>
              )}
              <p className="text-xs text-[#8EA4C4]">
                Complete identity verification with Front, Back, and Selfie holding your document to unlock withdrawals.
              </p>

              <div className="space-y-1">
                <label htmlFor="kyc-fullname" className="text-[11px] font-semibold text-[#9FB3D1]">
                  Full Legal Name
                </label>
                <input
                  id="kyc-fullname"
                  type="text"
                  value={kycFullName}
                  onChange={(e) => setKycFullName(e.target.value)}
                  placeholder="As shown on ID / Passport"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="kyc-country" className="text-[11px] font-semibold text-[#9FB3D1]">
                    Country
                  </label>
                  <input
                    id="kyc-country"
                    type="text"
                    value={kycCountry}
                    onChange={(e) => setKycCountry(e.target.value)}
                    placeholder="e.g. USA"
                    className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="kyc-doctype" className="text-[11px] font-semibold text-[#9FB3D1]">
                    Document Type
                  </label>
                  <select
                    id="kyc-doctype"
                    value={kycDocType}
                    onChange={(e) => setKycDocType(e.target.value as KycData['documentType'])}
                    className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
                  >
                    <option value="National ID">National ID</option>
                    <option value="Passport">Passport</option>
                    <option value="Driver License">Driver License</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="kyc-docnum" className="text-[11px] font-semibold text-[#9FB3D1]">
                  Document Number
                </label>
                <input
                  id="kyc-docnum"
                  type="text"
                  value={kycDocNumber}
                  onChange={(e) => setKycDocNumber(e.target.value)}
                  placeholder="Enter ID / Passport number"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
                />
              </div>

              {/* 3 KYC Document Photo Uploaders */}
              <div className="space-y-2.5 pt-1">
                <div className="text-[11px] font-bold text-[#22D3EE]">
                  Upload Document Photos (All 3 Required)
                </div>

                {(
                  [
                    {
                      id: 'kyc-front',
                      slot: 'front' as const,
                      label: 'Document Front Photo',
                      hint: 'Clear front side of ID / Passport',
                      value: kycFrontImage,
                      clear: () => setKycFrontImage(''),
                    },
                    {
                      id: 'kyc-back',
                      slot: 'back' as const,
                      label: 'Document Back Photo',
                      hint: 'Clear back side of ID / Passport',
                      value: kycBackImage,
                      clear: () => setKycBackImage(''),
                    },
                    {
                      id: 'kyc-selfie',
                      slot: 'selfie' as const,
                      label: 'Selfie With Document',
                      hint: 'Photo holding your document beside your face',
                      value: kycSelfieImage,
                      clear: () => setKycSelfieImage(''),
                    },
                  ]
                ).map((item) => (
                  <div key={item.id} className="space-y-1">
                    <label htmlFor={item.id} className="text-[11px] font-semibold text-[#9FB3D1] block">
                      {item.label}
                    </label>
                    <input
                      id={item.id}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => handleKycPhotoChange(item.slot, e)}
                      className="sr-only"
                    />
                    {!item.value ? (
                      <label
                        htmlFor={item.id}
                        className="w-full py-3.5 px-3 rounded-xl bg-[#0D1628] border border-dashed border-[#22D3EE]/45 hover:border-[#22D3EE] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2 text-left">
                          <Upload className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
                          <span>
                            <span className="block text-xs font-bold text-[#E6EEF8]">
                              Upload {item.label}
                            </span>
                            <span className="block text-[10px] text-[#7A90B0]">{item.hint}</span>
                          </span>
                        </span>
                        <span className="px-2 py-1 rounded bg-[#162238] text-[10px] font-bold text-[#22D3EE] shrink-0">
                          Choose
                        </span>
                      </label>
                    ) : (
                      <div className="p-2 rounded-xl bg-[#0D1628] border border-[#10B981]/45 flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={item.value}
                            alt={item.label}
                            className="w-12 h-12 rounded-lg object-cover border border-[#1E2E4A] shrink-0"
                          />
                          <span className="text-[11px] text-[#34D399] font-semibold inline-flex items-center gap-1 truncate">
                            <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.label} attached</span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={item.clear}
                          aria-label={`Remove ${item.label}`}
                          className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {kycError && <p className="text-xs text-[#FB7185]">{kycError}</p>}
              {kycSuccess && <p className="text-xs text-[#34D399]">{kycSuccess}</p>}

              <button
                type="submit"
                disabled={kycBusy}
                className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
              >
                {kycBusy ? 'Submitting...' : 'Submit KYC for Approval'}
              </button>
            </form>
          )}
        </section>
      )}

      {/* SUBVIEW 2: TRADE HISTORY */}
      {subView === 'history' && (
        <section className="ac-card rounded-2xl overflow-hidden">
          {user.orders.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#687FA0]">No trade history yet.</div>
          ) : (
            <div className="divide-y divide-[#182640]">
              {user.orders.map((ord) => (
                <div key={ord.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-bold text-[#E6EEF8]">
                      <span className={ord.side === 'BUY' ? 'text-[#10B981]' : 'text-[#F43F5E]'}>
                        {ord.side}
                      </span>{' '}
                      {ord.symbol} · {ord.durationLabel}
                    </div>
                    <div className="text-[11px] font-mono text-[#8EA4C4]">
                      Stake: ${ord.totalUsdt.toFixed(2)} · Qty: {ord.quantity} {ord.base}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div
                      className={`text-[11px] font-bold px-2 py-0.5 rounded inline-block ${
                        ord.outcome === 'WIN'
                          ? 'bg-[#10B981]/15 text-[#34D399]'
                          : ord.outcome === 'LOSS'
                            ? 'bg-[#F43F5E]/15 text-[#FB7185]'
                            : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                      }`}
                    >
                      {ord.outcome}
                    </div>
                    {ord.status === 'FILLED' && (
                      <div
                        className={`text-[11px] mt-0.5 font-bold ${
                          ord.pnlUsdt >= 0 ? 'text-[#10B981]' : 'text-[#FB7185]'
                        }`}
                      >
                        {ord.pnlUsdt >= 0 ? `+$${ord.pnlUsdt.toFixed(2)}` : `-$${Math.abs(ord.pnlUsdt).toFixed(2)}`}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SUBVIEW 3: LANGUAGE & REGION */}
      {subView === 'language' && (
        <form onSubmit={handleSavePrefs} className="ac-card rounded-2xl p-5 space-y-3">
          <div className="space-y-1">
            <label htmlFor="pref-lang" className="text-[11px] font-semibold text-[#9FB3D1]">
              Interface Language
            </label>
            <select
              id="pref-lang"
              value={prefLang}
              onChange={(e) => setPrefLang(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            >
              <option value="English">English</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="pref-region" className="text-[11px] font-semibold text-[#9FB3D1]">
              Trading Region
            </label>
            <select
              id="pref-region"
              value={prefRegion}
              onChange={(e) => setPrefRegion(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            >
              {isEgyptPortal ? (
                <option value="Egypt">Egypt</option>
              ) : (
                <option value="USA">USA</option>
              )}
            </select>
          </div>
          {prefNotice && <p className="text-xs text-[#34D399]">{prefNotice}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
          >
            Save Preferences
          </button>
        </form>
      )}

      {/* SUBVIEW 4: WITHDRAWAL ADDRESS */}
      {subView === 'addresses' && (
        <div className="space-y-3">
          <form onSubmit={handleSaveAddress} className="ac-card rounded-2xl p-4 space-y-3">
            <div className="text-xs font-bold text-[#E6EEF8]">Add Withdrawal Address</div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={addrNet}
                onChange={(e) => setAddrNet(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
              >
                <option value="TRC20">TRC20</option>
                <option value="ERC20">ERC20</option>
                <option value="BTC">BTC</option>
              </select>
              <input
                type="text"
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Wallet label"
                className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
              />
            </div>
            <input
              type="text"
              value={addrVal}
              onChange={(e) => setAddrVal(e.target.value)}
              placeholder="Paste destination wallet address"
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
            />
            {addrNotice && <p className="text-xs text-[#22D3EE]">{addrNotice}</p>}
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save Address</span>
            </button>
          </form>

          <section className="ac-card rounded-2xl divide-y divide-[#182640]">
            {user.withdrawalAddresses.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#687FA0]">
                No saved withdrawal addresses.
              </div>
            ) : (
              user.withdrawalAddresses.map((addr) => (
                <div key={addr.id} className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#E6EEF8]">
                      {addr.label} · <span className="text-[#22D3EE]">{addr.network}</span>
                    </div>
                    <div className="text-[11px] font-mono text-[#8EA4C4] truncate">
                      {addr.address}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete address ${addr.label}`}
                    onClick={() => onDeleteAddress(addr.id)}
                    className="p-2 rounded-lg text-[#FB7185] hover:bg-[#F43F5E]/15 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* SUBVIEW 5: PASSWORD */}
      {subView === 'password' && (
        <form onSubmit={handleSavePassword} className="ac-card rounded-2xl p-5 space-y-3">
          <div className="space-y-1">
            <label htmlFor="pw-cur" className="text-[11px] font-semibold text-[#9FB3D1]">
              Current Password
            </label>
            <input
              id="pw-cur"
              type="password"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="pw-new" className="text-[11px] font-semibold text-[#9FB3D1]">
              New Password
            </label>
            <input
              id="pw-new"
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="pw-confirm" className="text-[11px] font-semibold text-[#9FB3D1]">
              Confirm New Password
            </label>
            <input
              id="pw-confirm"
              type="password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            />
          </div>
          {pwNotice && (
            <p className={`text-xs ${pwNotice.type === 'error' ? 'text-[#FB7185]' : 'text-[#34D399]'}`}>
              {pwNotice.text}
            </p>
          )}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
          >
            Update Password
          </button>
        </form>
      )}

      {/* SUBVIEW 6: NOTIFICATIONS */}
      {subView === 'notifications' && (
        <section className="ac-card rounded-2xl divide-y divide-[#182640]">
          {user.notifications.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#687FA0]">No notifications.</div>
          ) : (
            user.notifications.map((n) => (
              <div key={n.id} className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#E6EEF8]">{n.title}</span>
                  <span className="text-[10px] font-mono text-[#7A90B0]">
                    {new Date(n.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-[#9FB3D1]">{n.message}</p>
              </div>
            ))
          )}
        </section>
      )}

      {/* SUBVIEW 7: CUSTOMER SUPPORT (ADMIN-MANAGED TELEGRAM & TICKET) */}
      {subView === 'support' && (
        <div className="space-y-3">
          <div className="ac-card rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#E6EEF8]">
                  Telegram Live Customer Support
                </div>
                <p className="text-[11px] text-[#8EA4C4]">{supportConfig.supportNote}</p>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#22D3EE]/15 text-[#22D3EE] text-[10px] font-bold shrink-0">
                TELEGRAM
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#0D1628] border border-[#1E2E4A] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-mono font-bold text-[#22D3EE] truncate">
                  {supportConfig.telegramHandle}
                </div>
                <div className="text-[10px] text-[#7A90B0] truncate">
                  Email: {supportConfig.supportEmail}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(supportConfig.telegramHandle);
                  } catch {
                    // Ignore
                  }
                  setCopiedTg(true);
                  setTimeout(() => setCopiedTg(false), 1600);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#162238] border border-[#22324F] text-[#22D3EE] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedTg ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedTg ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/^https?:\/\//i.test(supportConfig.telegramUrl) && (
              <a
                href={supportConfig.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Telegram Support ({supportConfig.telegramHandle})</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          <form onSubmit={handleSaveTicket} className="ac-card rounded-2xl p-4 space-y-3">
            <input
              type="text"
              value={tktSub}
              onChange={(e) => setTktSub(e.target.value)}
              placeholder="Ticket subject"
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            />
            <textarea
              rows={3}
              value={tktMsg}
              onChange={(e) => setTktMsg(e.target.value)}
              placeholder="Describe your issue..."
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            />
            {tktNotice && <p className="text-xs text-[#22D3EE]">{tktNotice}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
            >
              Submit Support Ticket
            </button>
          </form>

          {user.tickets.length > 0 && (
            <section className="ac-card rounded-2xl divide-y divide-[#182640]">
              {user.tickets.map((t) => (
                <div key={t.id} className="p-3.5 space-y-1 text-xs">
                  <div className="flex justify-between font-bold text-[#E6EEF8]">
                    <span>{t.subject}</span>
                    <span className="text-[#22D3EE] text-[10px]">{t.status}</span>
                  </div>
                  <p className="text-[#8EA4C4] text-[11px]">{t.message}</p>
                  {t.reply && (
                    <div className="mt-1 p-2 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-[11px] text-[#6EE7B7]">
                      Admin Reply: {t.reply}
                    </div>
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
      )}

      {/* SUBVIEW 8: MY INVITATION */}
      {subView === 'invitation' && (
        <section className="ac-card rounded-2xl p-5 space-y-4 text-center">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#8EA4C4]">YOUR INVITE CODE</div>
            <div className="text-2xl font-mono font-bold tracking-widest text-[#22D3EE]">
              {user.personalInviteCode}
            </div>
            <p className="text-[11px] text-[#7A90B0]">
              Share this invite code with new members so they can register on AnchoragCoin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopyInvite(user.personalInviteCode)}
            className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {copiedInvite ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedInvite ? 'Copied Invite Code' : 'Copy Invite Code'}</span>
          </button>
        </section>
      )}

      {/* SUBVIEW 9: ABOUT US */}
      {subView === 'about' && (
        <section className="ac-card rounded-2xl p-5 space-y-3 text-xs text-[#9FB3D1] leading-relaxed">
          <h2 className="text-sm font-bold text-[#E6EEF8]">
            {isEgyptPortal
              ? 'AnchoragCoin Digital Mining & Custody (Egypt)'
              : 'AnchoragCoin Digital Mining & Custody (USA)'}
          </h2>
          <p>
            {isEgyptPortal
              ? 'AnchoragCoin Egypt serves members across Egypt with cloud hashrate contracts, daily tasks, YouTube Task Salary payouts, and real-time multi-asset spot trading.'
              : 'AnchoragCoin operates hydro-cooled SHA-256 cloud mining clusters and multi-asset spot liquidity infrastructure across North America and Northern Europe.'}
          </p>
          <p>
            Client reserves are segregated in multi-signature cold storage with 24/7 institutional
            execution and real-time market settlement.
          </p>
        </section>
      )}

      {/* SUBVIEW 10: COMPLIANCE / MSB APPROVAL */}
      {subView === 'msb' && (
        <section className="ac-card rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-[#10B981] font-bold">
            <BadgeCheck className="w-5 h-5" />
            <span>
              {isEgyptPortal
                ? 'AnchoragCoin Egypt Verified Operations'
                : 'FinCEN MSB Registered Entity (USA)'}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A] space-y-1.5 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#7A90B0]">Entity Name</span>
              <span className="text-[#E6EEF8]">
                {isEgyptPortal ? 'AnchoragCoin Egypt Desk' : 'AnchoragCoin Holdings LLC'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7A90B0]">Jurisdiction</span>
              <span className="text-[#E6EEF8]">
                {isEgyptPortal ? 'Egypt (Regional Desk)' : 'United States (FinCEN)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7A90B0]">Status</span>
              <span className="text-[#10B981]">ACTIVE &amp; VERIFIED</span>
            </div>
          </div>
          <p className="text-[11px] text-[#8EA4C4]">
            Compliance policy requires approved KYC verification prior to external wallet withdrawals.
          </p>
        </section>
      )}
    </div>
  );
}
