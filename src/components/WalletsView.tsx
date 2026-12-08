import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Copy,
  Image as ImageIcon,
  Repeat,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {MarketPair} from '../data/markets';
import {
  DepositNetworkConfig,
  UserSession,
  WalletBalances,
  WalletTransaction,
} from '../types/app';
import {readAndOptimizeImageFile} from '../utils/imageUpload';
import {calculateExplicitWithdrawalBreakdown} from '../utils/taskRules';
import {
  calculateSpotAssetConvert,
  canWithdrawWithKyc,
  formatCryptoPrice,
  isValidReceiptImageDataUrl,
  validateDeposit,
} from '../utils/tradingMath';
import CoinBadge from './CoinBadge';

interface WalletsViewProps {
  user: UserSession | null;
  balances: WalletBalances;
  markets: MarketPair[];
  depositNetworks: DepositNetworkConfig[];
  transactions: WalletTransaction[];
  initialMode: 'overview' | 'deposit' | 'withdraw' | 'convert';
  onDeposit: (
    asset: string,
    network: string,
    amount: number,
    receiptImage: string,
    receiptName: string,
  ) => Promise<void>;
  onWithdraw: (
    asset: string,
    network: string,
    amount: number,
    feeUsdt: number,
    address: string,
    split?: {fromSpotUsdt: number; fromSalaryUsdt: number},
  ) => Promise<void>;
  onConvert: (fromAsset: string, toAsset: string, fromAmount: number) => Promise<void>;
  onSelectPairToTrade: (symbol: string) => void;
  onNeedSignIn: () => void;
  onGoToKyc: () => void;
}

export default function WalletsView({
  user,
  balances,
  markets,
  depositNetworks,
  transactions,
  initialMode,
  onDeposit,
  onWithdraw,
  onConvert,
  onSelectPairToTrade,
  onNeedSignIn,
  onGoToKyc,
}: WalletsViewProps) {
  const [mode, setMode] = useState<'overview' | 'deposit' | 'withdraw' | 'convert'>(initialMode);
  const [selectedAsset, setSelectedAsset] = useState<string>('USDT');
  const [networkId, setNetworkId] = useState<string>(depositNetworks[0]?.id ?? 'TRC20');
  const [depositAmt, setDepositAmt] = useState('500');
  const [receiptImage, setReceiptImage] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [previewReceipt, setPreviewReceipt] = useState<WalletTransaction | null>(null);
  const [withdrawAddr, setWithdrawAddr] = useState('');
  const [withdrawAmt, setWithdrawAmt] = useState('');
  const [includeYtSalary, setIncludeYtSalary] = useState(true);
  const [spotWithdrawInput, setSpotWithdrawInput] = useState('');
  const [convertFrom, setConvertFrom] = useState('USDT');
  const [convertTo, setConvertTo] = useState('BTC');
  const [convertAmt, setConvertAmt] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'error' | 'success'; text: string} | null>(null);

  const assetList = useMemo(() => {
    const usdtRow = {
      symbol: 'USDT',
      name: 'Tether USD',
      glyph: '$',
      badgeBg: '#10B981',
      badgeText: '#04101D',
      priceUsd: 1,
      amount: balances.USDT ?? 0,
      pairSymbol: 'BTCUSDT',
    };
    const marketRows = markets.map((m) => ({
      symbol: m.base,
      name: m.name,
      glyph: m.glyph,
      badgeBg: m.badgeBg,
      badgeText: m.badgeText,
      priceUsd: m.lastPrice,
      amount: balances[m.base] ?? 0,
      pairSymbol: m.symbol,
    }));
    return [usdtRow, ...marketRows];
  }, [markets, balances]);

  const btcPrice = markets.find((m) => m.symbol === 'BTCUSDT')?.lastPrice ?? 43000;
  const youtubeSalaryUsdt = user?.youtubeSalaryUsdt ?? 0;

  const totalUsdValue = useMemo(() => {
    const spotSum = assetList.reduce((sum, row) => sum + row.amount * row.priceUsd, 0);
    return spotSum + youtubeSalaryUsdt;
  }, [assetList, youtubeSalaryUsdt]);

  const activeNetwork =
    depositNetworks.find((n) => n.id === networkId) ?? depositNetworks[0];

  const getPrice = (sym: string) =>
    sym === 'USDT' ? 1 : markets.find((m) => m.base === sym)?.lastPrice ?? 1;

  const estimatedConvertOut = useMemo(() => {
    const amt = Number(convertAmt);
    if (!Number.isFinite(amt) || amt <= 0) return 0;
    return calculateSpotAssetConvert({
      fromAmount: amt,
      fromPriceUsd: getPrice(convertFrom),
      toPriceUsd: getPrice(convertTo),
    });
  }, [convertAmt, convertFrom, convertTo, markets]);

  if (!user) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center space-y-4 px-4">
        <p className="text-sm text-[#8EA4C4]">Please sign in to view your wallets.</p>
        <button
          type="button"
          onClick={onNeedSignIn}
          className="px-6 py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold transition-colors cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleCopyAddress = async () => {
    if (!activeNetwork) return;
    try {
      await navigator.clipboard.writeText(activeNetwork.address);
    } catch {
      // Ignore clipboard errors in iframe
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const optimized = await readAndOptimizeImageFile(file);
      if (!isValidReceiptImageDataUrl(optimized)) {
        throw new Error('Selected file is not a valid raster image.');
      }
      setReceiptImage(optimized);
      setReceiptName(file.name);
    } catch (err) {
      setReceiptImage('');
      setReceiptName('');
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not load screenshot.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amt = Number(depositAmt);
    const check = validateDeposit(amt, receiptImage);
    if (!check.valid) {
      setFeedback({type: 'error', text: check.error ?? 'Invalid deposit details.'});
      return;
    }
    setBusy(true);
    try {
      await onDeposit(
        selectedAsset,
        activeNetwork?.id ?? 'TRC20',
        amt,
        receiptImage,
        receiptName || 'payment-screenshot.jpg',
      );
      setReceiptImage('');
      setReceiptName('');
      setFeedback({
        type: 'success',
        text: `Deposit request for ${amt} ${selectedAsset} (${activeNetwork?.id ?? 'TRC20'}) submitted for Admin approval.`,
      });
      setMode('overview');
    } catch (err) {
      setFeedback({type: 'error', text: err instanceof Error ? err.message : 'Deposit failed.'});
    } finally {
      setBusy(false);
    }
  };

  const usdtSpotBalance = Number(Math.max(0, balances.USDT ?? 0).toFixed(2));
  const rawSpotWithdrawNum =
    spotWithdrawInput.trim() === '' ? 0 : Number(spotWithdrawInput);

  const usdtAutoBreakdown = useMemo(
    () =>
      calculateExplicitWithdrawalBreakdown({
        includeYoutubeSalary: includeYtSalary,
        youtubeSalaryUsdt,
        spotWithdrawalInput: rawSpotWithdrawNum,
        spotBalanceUsdt: usdtSpotBalance,
      }),
    [includeYtSalary, youtubeSalaryUsdt, rawSpotWithdrawNum, usdtSpotBalance],
  );

  const handleSubmitWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const fee = selectedAsset === 'USDT' ? activeNetwork?.fee ?? 1 : 0;

    if (selectedAsset === 'USDT') {
      if (!Number.isFinite(rawSpotWithdrawNum) || rawSpotWithdrawNum < 0) {
        setFeedback({type: 'error', text: 'Enter a valid Spot Withdrawal Amount.'});
        return;
      }
      if (!usdtAutoBreakdown.valid) {
        setFeedback({
          type: 'error',
          text: usdtAutoBreakdown.error ?? 'Invalid USDT withdrawal breakdown.',
        });
        return;
      }
      if (usdtAutoBreakdown.totalWithdrawalUsdt < 20) {
        setFeedback({type: 'error', text: 'Minimum USDT total withdrawal is 20.00 USDT.'});
        return;
      }
      const totalAvail = Number((usdtSpotBalance + youtubeSalaryUsdt).toFixed(2));
      const check = canWithdrawWithKyc({
        kycStatus: user.kycStatus,
        amount: usdtAutoBreakdown.totalWithdrawalUsdt,
        balance: totalAvail,
        fee,
        address: withdrawAddr,
      });
      if (!check.valid) {
        setFeedback({type: 'error', text: check.error ?? 'Invalid withdrawal details.'});
        return;
      }
      setBusy(true);
      try {
        await onWithdraw(
          'USDT',
          activeNetwork?.id ?? 'TRC20',
          usdtAutoBreakdown.totalWithdrawalUsdt,
          fee,
          withdrawAddr.trim(),
          {
            fromSpotUsdt: usdtAutoBreakdown.fromSpotUsdt,
            fromSalaryUsdt: usdtAutoBreakdown.fromSalaryUsdt,
          },
        );
        setSpotWithdrawInput('');
        setWithdrawAddr('');
        setFeedback({
          type: 'success',
          text: `Total withdrawal $${usdtAutoBreakdown.totalWithdrawalUsdt.toFixed(2)} USDT ($${usdtAutoBreakdown.fromSalaryUsdt.toFixed(2)} YT Salary + $${usdtAutoBreakdown.fromSpotUsdt.toFixed(2)} Withdrawal Amt) submitted for Admin approval.`,
        });
        setMode('overview');
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Withdrawal failed.',
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    const amt = Number(withdrawAmt);
    const avail = balances[selectedAsset] ?? 0;
    const check = canWithdrawWithKyc({
      kycStatus: user.kycStatus,
      amount: amt,
      balance: avail,
      fee,
      address: withdrawAddr,
    });
    if (!check.valid) {
      setFeedback({type: 'error', text: check.error ?? 'Invalid withdrawal details.'});
      return;
    }
    setBusy(true);
    try {
      await onWithdraw(
        selectedAsset,
        activeNetwork?.id ?? 'TRC20',
        amt,
        fee,
        withdrawAddr.trim(),
      );
      setWithdrawAmt('');
      setWithdrawAddr('');
      setFeedback({
        type: 'success',
        text: `Withdrawal request of ${amt} ${selectedAsset} submitted for Admin approval.`,
      });
      setMode('overview');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Withdrawal failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amt = Number(convertAmt);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({type: 'error', text: 'Enter a valid amount to convert.'});
      return;
    }
    setBusy(true);
    try {
      await onConvert(convertFrom, convertTo, amt);
      setConvertAmt('');
      setFeedback({
        type: 'success',
        text: `Converted ${amt} ${convertFrom} -> ${estimatedConvertOut} ${convertTo}.`,
      });
      setMode('overview');
    } catch (err) {
      setFeedback({type: 'error', text: err instanceof Error ? err.message : 'Conversion failed.'});
    } finally {
      setBusy(false);
    }
  };

  const kycApproved = user.kycStatus === 'APPROVED';

  return (
    <div className="space-y-4 pb-6">
      {/* Portfolio Equity Card */}
      <section className="ac-card rounded-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-[#8EA4C4]">Total Balance</span>
            <div className="text-[11px] font-mono text-[#7A90B0] mt-0.5">
              UID: {user.uid} · LVL {user.level} · KYC {user.kycStatus}
            </div>
          </div>
          <div className="text-right min-w-0">
            <div className="text-[11px] font-mono tabular-nums text-[#22D3EE] truncate">
              {user.displayName}
            </div>
            <div className="text-[10px] font-mono text-[#7A90B0] truncate">
              {user.email}
              {user.phone ? ` · ${user.phone}` : ''}
            </div>
          </div>
        </div>

        <div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#E6EEF8]">
            ${totalUsdValue.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
          </div>
          <div className="text-xs font-mono tabular-nums text-[#7A90B0]">
            ≈ {(totalUsdValue / btcPrice).toFixed(6)} BTC
          </div>
          <div className="mt-2.5 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center">
            <div className="p-2 rounded-xl bg-[#0D1628] border border-[#22D3EE]/30">
              <div className="text-[9px] text-[#22D3EE] uppercase leading-tight">
                YT Salary
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-[#22D3EE] mt-0.5">
                ${youtubeSalaryUsdt.toFixed(2)}
              </div>
            </div>
            <span className="text-xs font-bold text-[#8EA4C4]" aria-hidden="true">
              +
            </span>
            <div className="p-2 rounded-xl bg-[#0D1628] border border-[#1E2E4A]">
              <div className="text-[9px] text-[#8EA4C4] uppercase leading-tight">
                Withdrawal Amt
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-[#E6EEF8] mt-0.5">
                ${usdtSpotBalance.toFixed(2)}
              </div>
            </div>
            <span className="text-xs font-bold text-[#10B981]" aria-hidden="true">
              =
            </span>
            <div className="p-2 rounded-xl bg-[#0D1628] border border-[#10B981]/40">
              <div className="text-[9px] text-[#10B981] uppercase leading-tight">
                Total Withdrawal
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-[#34D399] mt-0.5">
                ${(usdtSpotBalance + youtubeSalaryUsdt).toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'deposit' ? 'overview' : 'deposit');
              setFeedback(null);
            }}
            className={`py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'deposit'
                ? 'bg-[#22D3EE] text-[#04101D]'
                : 'bg-[#162238] border border-[#22324F] text-[#E6EEF8] hover:border-[#22D3EE]/60'
            }`}
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Deposit</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'withdraw' ? 'overview' : 'withdraw');
              setFeedback(null);
            }}
            className={`py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'withdraw'
                ? 'bg-[#22D3EE] text-[#04101D]'
                : 'bg-[#162238] border border-[#22324F] text-[#E6EEF8] hover:border-[#22D3EE]/60'
            }`}
          >
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Withdraw</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'convert' ? 'overview' : 'convert');
              setFeedback(null);
            }}
            className={`py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'convert'
                ? 'bg-[#22D3EE] text-[#04101D]'
                : 'bg-[#162238] border border-[#22324F] text-[#E6EEF8] hover:border-[#22D3EE]/60'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Convert</span>
          </button>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
            feedback.type === 'error'
              ? 'bg-[#F43F5E]/10 border-[#F43F5E]/40 text-[#FDA4AF]'
              : 'bg-[#10B981]/10 border-[#10B981]/40 text-[#6EE7B7]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Deposit Form (Supports All Active Coins) */}
      {mode === 'deposit' && (
        <form onSubmit={handleSubmitDeposit} className="ac-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#E6EEF8]">Deposit {selectedAsset}</h2>
            <select
              aria-label="Deposit asset"
              value={selectedAsset}
              onChange={(e) => setSelectedAsset(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#0D1628] border border-[#22324F] text-xs font-bold text-[#22D3EE]"
            >
              {assetList.map((a) => (
                <option key={a.symbol} value={a.symbol}>
                  {a.symbol}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {depositNetworks.map((net) => (
              <button
                key={net.id}
                type="button"
                onClick={() => setNetworkId(net.id)}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  networkId === net.id
                    ? 'bg-[#22D3EE] text-[#04101D]'
                    : 'bg-[#0D1628] border border-[#22324F] text-[#8EA4C4]'
                }`}
              >
                {net.id}
              </button>
            ))}
          </div>

          {activeNetwork && (
            <div className="p-3 rounded-xl bg-[#0D1628] border border-[#1E2E4A] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] text-[#7A90B0] uppercase">{activeNetwork.label}</div>
                <div className="text-xs font-mono text-[#E6EEF8] truncate">
                  {activeNetwork.address}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyAddress}
                aria-label="Copy deposit address"
                className="px-2.5 py-1.5 rounded-lg bg-[#162238] text-[#22D3EE] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="deposit-amount" className="text-[11px] font-semibold text-[#9FB3D1]">
              Amount ({selectedAsset})
            </label>
            <input
              id="deposit-amount"
              type="number"
              step="any"
              value={depositAmt}
              onChange={(e) => setDepositAmt(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono tabular-nums text-[#E6EEF8]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="deposit-screenshot"
              className="text-[11px] font-semibold text-[#9FB3D1] block"
            >
              Upload Payment Screenshot (Required)
            </label>
            <input
              id="deposit-screenshot"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleReceiptFileChange}
              className="sr-only"
            />
            {!receiptImage ? (
              <label
                htmlFor="deposit-screenshot"
                className="w-full py-5 px-4 rounded-xl bg-[#0D1628] border border-dashed border-[#22D3EE]/50 hover:border-[#22D3EE] hover:bg-[#111E36] flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-colors"
              >
                <Upload className="w-5 h-5 text-[#22D3EE]" aria-hidden="true" />
                <span className="text-xs font-bold text-[#E6EEF8]">
                  Tap to Upload Deposit Screenshot
                </span>
                <span className="text-[10px] text-[#7A90B0]">
                  PNG, JPG, WEBP or GIF payment proof
                </span>
              </label>
            ) : (
              <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#22D3EE]/45 space-y-2">
                <div className="relative rounded-lg overflow-hidden bg-[#060B14] border border-[#1E2E4A]">
                  <img
                    src={receiptImage}
                    alt="Uploaded deposit payment screenshot"
                    className="w-full max-h-48 object-contain mx-auto"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[#34D399] font-semibold truncate">
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{receiptName || 'Screenshot ready'}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label
                      htmlFor="deposit-screenshot"
                      className="px-2 py-1 rounded bg-[#162238] border border-[#22324F] text-[#22D3EE] text-[10px] font-bold cursor-pointer"
                    >
                      Change
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptImage('');
                        setReceiptName('');
                      }}
                      aria-label="Remove uploaded screenshot"
                      className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <p className="text-[10px] text-[#8EA4C4]">
            Deposits are reviewed and credited after Admin approval.
          </p>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] disabled:opacity-60 text-[#04101D] text-xs font-bold cursor-pointer"
          >
            {busy ? 'Submitting...' : 'Submit Deposit for Approval'}
          </button>
        </form>
      )}

      {/* Withdraw Form (Strictly Gated Behind Approved KYC) */}
      {mode === 'withdraw' && (
        <section className="ac-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#E6EEF8]">Withdraw {selectedAsset}</h2>
            {kycApproved && (
              <select
                aria-label="Withdraw asset"
                value={selectedAsset}
                onChange={(e) => setSelectedAsset(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#0D1628] border border-[#22324F] text-xs font-bold text-[#22D3EE]"
              >
                {assetList.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!kycApproved ? (
            <div className="p-4 rounded-xl bg-[#F43F5E]/10 border border-[#F43F5E]/40 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-[#FB7185] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#FECDD3]">
                    KYC Verification Required for Withdrawal
                  </p>
                  <p className="text-[11px] text-[#FDA4AF] leading-relaxed">
                    {user.kycStatus === 'PENDING'
                      ? 'Your KYC documents are currently under Admin review. Withdrawals will unlock once approved.'
                      : user.kycStatus === 'REJECTED'
                        ? 'Your previous KYC submission was rejected. Please resubmit your verification documents.'
                        : 'Withdrawals are disabled until you complete identity verification (KYC) and receive Admin approval.'}
                  </p>
                </div>
              </div>

              {user.kycStatus !== 'PENDING' && (
                <button
                  type="button"
                  onClick={onGoToKyc}
                  className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
                >
                  Complete KYC Verification
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmitWithdraw} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {depositNetworks.map((net) => (
                  <button
                    key={net.id}
                    type="button"
                    onClick={() => setNetworkId(net.id)}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      networkId === net.id
                        ? 'bg-[#22D3EE] text-[#04101D]'
                        : 'bg-[#0D1628] border border-[#22324F] text-[#8EA4C4]'
                    }`}
                  >
                    {net.id}
                  </button>
                ))}
              </div>

              {user.withdrawalAddresses.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {user.withdrawalAddresses.map((saved) => (
                    <button
                      key={saved.id}
                      type="button"
                      onClick={() => {
                        setNetworkId(saved.network);
                        setWithdrawAddr(saved.address);
                      }}
                      className="px-2 py-1 rounded-md bg-[#162238] border border-[#22324F] hover:border-[#22D3EE]/50 text-[10px] text-[#22D3EE] cursor-pointer"
                    >
                      Use {saved.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="withdraw-addr" className="text-[11px] font-semibold text-[#9FB3D1]">
                  Destination Address
                </label>
                <input
                  id="withdraw-addr"
                  type="text"
                  placeholder="Enter destination wallet address"
                  value={withdrawAddr}
                  onChange={(e) => setWithdrawAddr(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8] placeholder:text-[#687FA0]"
                />
              </div>

              {selectedAsset === 'USDT' ? (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-[#0D1628] border border-[#1E2E4A] space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <label className="inline-flex items-center gap-2 font-semibold text-[#22D3EE] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeYtSalary}
                          onChange={(e) => setIncludeYtSalary(e.target.checked)}
                          className="accent-[#22D3EE]"
                        />
                        <span>Include YT Salary</span>
                      </label>
                      <span className="font-mono font-bold text-[#22D3EE]">
                        YT Salary: ${usdtAutoBreakdown.fromSalaryUsdt.toFixed(2)}
                      </span>
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1.2fr_auto_1fr] items-end gap-1.5 text-center">
                      <div className="p-2 rounded-lg bg-[#08101E] border border-[#22D3EE]/35">
                        <div className="text-[9px] text-[#22D3EE] uppercase">YT Salary</div>
                        <div
                          data-testid="withdraw-yt-salary"
                          className="text-xs font-bold font-mono tabular-nums text-[#22D3EE] mt-0.5"
                        >
                          ${usdtAutoBreakdown.fromSalaryUsdt.toFixed(2)}
                        </div>
                      </div>

                      <span className="pb-2 text-xs font-bold text-[#8EA4C4]" aria-hidden="true">
                        +
                      </span>

                      <div className="text-left space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <label
                            htmlFor="withdraw-spot-amt"
                            className="text-[9px] font-semibold text-[#9FB3D1] uppercase"
                          >
                            Withdrawal Amt
                          </label>
                          <button
                            type="button"
                            onClick={() => setSpotWithdrawInput(usdtSpotBalance.toFixed(2))}
                            className="text-[9px] font-bold text-[#22D3EE] hover:underline cursor-pointer"
                          >
                            Max ${usdtSpotBalance.toFixed(0)}
                          </button>
                        </div>
                        <input
                          id="withdraw-spot-amt"
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0.00"
                          value={spotWithdrawInput}
                          onChange={(e) => setSpotWithdrawInput(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-[#08101E] border border-[#22324F] text-xs font-mono tabular-nums text-[#E6EEF8] placeholder:text-[#687FA0]"
                        />
                      </div>

                      <span className="pb-2 text-xs font-bold text-[#10B981]" aria-hidden="true">
                        =
                      </span>

                      <div className="p-2 rounded-lg bg-[#08101E] border border-[#10B981]/50">
                        <div className="text-[9px] text-[#10B981] uppercase">Total Amount</div>
                        <div
                          data-testid="withdraw-total-amount"
                          className="text-xs font-bold font-mono tabular-nums text-[#34D399] mt-0.5"
                        >
                          ${usdtAutoBreakdown.totalWithdrawalUsdt.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="text-[10px] font-mono text-[#7A90B0] flex justify-between">
                      <span>Spot Avail: ${usdtSpotBalance.toFixed(2)}</span>
                      <span>
                        Total Auto-Sum: ${usdtAutoBreakdown.totalWithdrawalUsdt.toFixed(2)} USDT
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] disabled:opacity-60 text-[#04101D] text-xs font-bold cursor-pointer"
                  >
                    {busy
                      ? 'Submitting...'
                      : `Submit Total Withdrawal ($${usdtAutoBreakdown.totalWithdrawalUsdt.toFixed(2)} USDT)`}
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="withdraw-amt" className="font-semibold text-[#9FB3D1]">
                        Amount ({selectedAsset})
                      </label>
                      <span className="font-mono tabular-nums text-[#7A90B0]">
                        Avail: {(balances[selectedAsset] ?? 0).toFixed(6)} {selectedAsset}
                      </span>
                    </div>
                    <input
                      id="withdraw-amt"
                      type="number"
                      step="any"
                      placeholder={`Enter ${selectedAsset} amount`}
                      value={withdrawAmt}
                      onChange={(e) => setWithdrawAmt(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono tabular-nums text-[#E6EEF8] placeholder:text-[#687FA0]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] disabled:opacity-60 text-[#04101D] text-xs font-bold cursor-pointer"
                  >
                    {busy ? 'Submitting...' : 'Submit Withdrawal'}
                  </button>
                </>
              )}
            </form>
          )}
        </section>
      )}

      {/* Instant Spot Convert / Swap (All 14 Coins Active) */}
      {mode === 'convert' && (
        <form onSubmit={handleSubmitConvert} className="ac-card rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#E6EEF8]">Instant Coin Convert</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="conv-from" className="text-[11px] text-[#9FB3D1]">
                From
              </label>
              <select
                id="conv-from"
                value={convertFrom}
                onChange={(e) => setConvertFrom(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-bold text-[#E6EEF8]"
              >
                {assetList.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol} ({a.symbol === 'USDT' ? a.amount.toFixed(2) : a.amount.toFixed(4)})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="conv-to" className="text-[11px] text-[#9FB3D1]">
                To
              </label>
              <select
                id="conv-to"
                value={convertTo}
                onChange={(e) => setConvertTo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-bold text-[#22D3EE]"
              >
                {assetList.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="conv-amt" className="text-[11px] text-[#9FB3D1]">
              Amount ({convertFrom})
            </label>
            <input
              id="conv-amt"
              type="number"
              step="any"
              placeholder={`Avail: ${balances[convertFrom] ?? 0}`}
              value={convertAmt}
              onChange={(e) => setConvertAmt(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
            />
          </div>

          {estimatedConvertOut > 0 && (
            <div className="text-xs font-mono text-[#10B981]">
              Estimated Receive: {estimatedConvertOut} {convertTo}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
          >
            {busy ? 'Converting...' : `Convert ${convertFrom} to ${convertTo}`}
          </button>
        </form>
      )}

      {/* All 14 Spot Assets Active */}
      <section aria-label="Spot assets" className="ac-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1E2E4A] flex items-center justify-between">
          <span className="text-xs font-bold text-[#E6EEF8]">Spot Assets ({assetList.length})</span>
          <span className="text-[10px] text-[#7A90B0]">Tap coin to Deposit / Trade</span>
        </div>

        <div className="divide-y divide-[#182640]">
          {assetList.map((asset) => {
            const usdVal = asset.amount * asset.priceUsd;
            const isSelected = selectedAsset === asset.symbol;
            return (
              <div key={asset.symbol} className="px-4 py-3 space-y-2.5 hover:bg-[#141F36]/70">
                <button
                  type="button"
                  onClick={() => setSelectedAsset(isSelected ? '' : asset.symbol)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <CoinBadge
                      glyph={asset.glyph}
                      bg={asset.badgeBg}
                      text={asset.badgeText}
                      size="sm"
                    />
                    <div>
                      <div className="text-sm font-bold text-[#E6EEF8]">{asset.symbol}</div>
                      <div className="text-[11px] text-[#7A90B0]">
                        {asset.name}
                        {asset.symbol !== 'USDT' && (
                          <span className="ml-1.5 font-mono text-[#8EA4C4]">
                            ${formatCryptoPrice(asset.priceUsd)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-semibold text-[#E6EEF8]">
                      {asset.symbol === 'USDT' ? asset.amount.toFixed(2) : asset.amount.toFixed(6)}
                    </div>
                    <div className="text-[11px] text-[#7A90B0]">
                      ${usdVal.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 6})}
                    </div>
                    {asset.symbol === 'USDT' && (
                      <div className="text-[10px] text-[#22D3EE]">
                        YT Salary: ${youtubeSalaryUsdt.toFixed(2)} · Total Withdrawal: $
                        {((balances.USDT ?? 0) + youtubeSalaryUsdt).toFixed(2)}
                      </div>
                    )}
                  </div>
                </button>

                {isSelected && (
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAsset(asset.symbol);
                        setMode('deposit');
                      }}
                      className="py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] hover:border-[#22D3EE]/50 text-[10px] font-bold text-[#22D3EE] cursor-pointer"
                    >
                      Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAsset(asset.symbol);
                        setMode('withdraw');
                      }}
                      className="py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] hover:border-[#22D3EE]/50 text-[10px] font-bold text-[#E6EEF8] cursor-pointer"
                    >
                      Withdraw
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConvertFrom(asset.symbol === 'USDT' ? 'USDT' : asset.symbol);
                        setConvertTo(asset.symbol === 'USDT' ? 'BTC' : 'USDT');
                        setMode('convert');
                      }}
                      className="py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] hover:border-[#22D3EE]/50 text-[10px] font-bold text-[#10B981] cursor-pointer"
                    >
                      Convert
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectPairToTrade(asset.pairSymbol)}
                      className="py-1.5 rounded-lg bg-[#22D3EE]/15 border border-[#22D3EE]/40 text-[10px] font-bold text-[#22D3EE] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Repeat className="w-3 h-3" />
                      <span>Trade</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Ledger */}
      {transactions.length > 0 && (
        <section aria-label="Wallet transactions" className="ac-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E2E4A] text-xs font-bold text-[#E6EEF8]">
            Recent Transfers
          </div>
          <div className="divide-y divide-[#182640]">
            {transactions.slice(0, 10).map((tx) => {
              const hasSafeReceipt = Boolean(
                tx.receiptImage && isValidReceiptImageDataUrl(tx.receiptImage),
              );
              return (
                <div key={tx.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {hasSafeReceipt && (
                      <button
                        type="button"
                        onClick={() => setPreviewReceipt(tx)}
                        aria-label="View uploaded deposit screenshot"
                        className="w-10 h-10 rounded-lg overflow-hidden border border-[#22D3EE]/40 bg-[#0D1628] shrink-0 cursor-pointer"
                      >
                        <img
                          src={tx.receiptImage}
                          alt="Deposit receipt thumbnail"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-[#E6EEF8]">
                        {tx.type} · {tx.asset} ({tx.network})
                      </div>
                      <div className="text-[10px] font-mono text-[#7A90B0] truncate max-w-[190px]">
                        {tx.reference}
                      </div>
                      {tx.type === 'WITHDRAW' && tx.asset === 'USDT' && (
                        <div className="text-[10px] font-mono text-[#22D3EE]">
                          YT ${(tx.fromSalaryUsdt ?? 0).toFixed(2)} + Spot $
                          {(tx.fromSpotUsdt ?? 0).toFixed(2)} = ${tx.assetAmount.toFixed(2)}
                        </div>
                      )}
                      {hasSafeReceipt && (
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(tx)}
                          className="text-[10px] font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                        >
                          View Screenshot
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div
                      className={
                        tx.type === 'DEPOSIT' || tx.type === 'ADMIN_ADJUST'
                          ? 'text-[#10B981] font-bold'
                          : tx.type === 'CONVERT'
                            ? 'text-[#22D3EE] font-bold'
                            : 'text-[#FB7185] font-bold'
                      }
                    >
                      {tx.type === 'WITHDRAW' ? '-' : tx.type === 'CONVERT' ? '' : '+'}
                      {tx.assetAmount} {tx.type === 'CONVERT' ? '' : tx.asset}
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
                      {tx.status === 'PENDING'
                        ? 'PENDING ADMIN'
                        : tx.status === 'COMPLETED'
                          ? 'APPROVED'
                          : 'REJECTED'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* User Receipt Screenshot Lightbox */}
      {previewReceipt &&
        previewReceipt.receiptImage &&
        isValidReceiptImageDataUrl(previewReceipt.receiptImage) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85"
            role="dialog"
            aria-modal="true"
            aria-label="Deposit payment screenshot preview"
          >
            <div className="w-full max-w-[400px] rounded-2xl bg-[#0E1729] border border-[#22324F] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-[#E6EEF8]">
                  {previewReceipt.assetAmount} {previewReceipt.asset} ({previewReceipt.network})
                </div>
                <button
                  type="button"
                  aria-label="Close screenshot preview"
                  onClick={() => setPreviewReceipt(null)}
                  className="text-[#8EA4C4] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-xl overflow-hidden bg-[#060B14] border border-[#1E2E4A]">
                <img
                  src={previewReceipt.receiptImage}
                  alt="Deposit payment screenshot"
                  className="w-full max-h-[65vh] object-contain mx-auto"
                />
              </div>
              <button
                type="button"
                onClick={() => setPreviewReceipt(null)}
                className="w-full py-2 rounded-xl bg-[#162238] border border-[#22324F] text-xs font-bold text-[#E6EEF8] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
