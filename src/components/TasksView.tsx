import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  ListChecks,
  Star,
  Trash2,
  Upload,
  Wallet,
  Youtube,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {DepositNetworkConfig, UserSession} from '../types/app';
import {readAndOptimizeImageFile} from '../utils/imageUpload';
import {
  calculatePaidTaskPayout,
  DEFAULT_TASK_CONFIG,
  isPaidTaskNumber,
  resolveUserTaskRule,
  TaskSystemConfig,
} from '../utils/taskRules';
import {isValidReceiptImageDataUrl} from '../utils/tradingMath';

interface TasksViewProps {
  user: UserSession | null;
  taskConfig: TaskSystemConfig;
  depositNetworks: DepositNetworkConfig[];
  onBackHome: () => void;
  onGoWallets: () => void;
  onNeedSignIn: () => void;
  onCompleteReviewTask: (params: {
    siteId: string;
    rating: number;
    comment: string;
  }) => Promise<{creditedUsdt?: number}>;
  onSubmitPaidTask: (params: {
    network: string;
    receiptImage: string;
    receiptName: string;
  }) => Promise<void>;
}

export default function TasksView({
  user,
  taskConfig,
  depositNetworks,
  onBackHome,
  onGoWallets,
  onNeedSignIn,
  onCompleteReviewTask,
  onSubmitPaidTask,
}: TasksViewProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [networkId, setNetworkId] = useState(depositNetworks[0]?.id ?? 'TRC20');
  const [receiptImage, setReceiptImage] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'error' | 'success'; text: string} | null>(null);

  const dailyLimit = Math.max(4, taskConfig.dailyTaskLimit || 25);
  const completedCount = user?.taskState?.completedCount ?? 0;
  const nextTaskNum = completedCount + 1;
  const pendingPaid = user?.taskState?.pendingPaidTask ?? null;
  const isPaidTurn = completedCount < dailyLimit && isPaidTaskNumber(nextTaskNum);

  const activeSites = useMemo(() => {
    const filtered = taskConfig.reviewSites.filter((s) => s.active);
    return filtered.length > 0 ? filtered : DEFAULT_TASK_CONFIG.reviewSites;
  }, [taskConfig.reviewSites]);

  const currentSite = activeSites[(Math.max(1, nextTaskNum) - 1) % activeSites.length];

  const userRule = useMemo(() => {
    return resolveUserTaskRule({
      config: taskConfig,
      level: user?.level ?? 0,
      customPaidAmountUsdt: user?.customPaidAmountUsdt,
      customPaidProfitPct: user?.customPaidProfitPct,
    });
  }, [taskConfig, user?.level, user?.customPaidAmountUsdt, user?.customPaidProfitPct]);

  const paidPayout = useMemo(
    () => calculatePaidTaskPayout(userRule.paidDepositUsdt, userRule.profitPct),
    [userRule.paidDepositUsdt, userRule.profitPct],
  );

  const activeNetwork =
    depositNetworks.find((n) => n.id === networkId) ?? depositNetworks[0];

  if (!user) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center space-y-4 px-4">
        <ListChecks className="w-10 h-10 text-[#22D3EE]" aria-hidden="true" />
        <div className="space-y-1">
          <h1 className="text-sm font-bold text-[#E6EEF8]">Daily Tasks &amp; YouTube Salary</h1>
          <p className="text-xs text-[#8EA4C4]">
            Sign in to complete up to 25 daily website reviews and paid level tasks.
          </p>
        </div>
        <button
          type="button"
          onClick={onNeedSignIn}
          className="px-6 py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const spotUsdt = user.balances.USDT ?? 0;
  const ytSalary = user.youtubeSalaryUsdt ?? 0;
  const combinedUsdt = Number((spotUsdt + ytSalary).toFixed(2));
  const progressPct = Math.min(100, Math.round((completedCount / dailyLimit) * 100));

  const handleCopyAddress = async () => {
    if (!activeNetwork) return;
    try {
      await navigator.clipboard.writeText(activeNetwork.address);
    } catch {
      // Ignore clipboard error
    }
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1600);
  };

  const handlePaidFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const optimized = await readAndOptimizeImageFile(file);
      if (!isValidReceiptImageDataUrl(optimized)) {
        throw new Error('Selected file is not a valid image.');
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

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (comment.trim().length < 4) {
      setFeedback({type: 'error', text: 'Write a short review comment (min 4 characters).'});
      return;
    }
    setBusy(true);
    try {
      const res = await onCompleteReviewTask({
        siteId: currentSite.id,
        rating,
        comment: comment.trim(),
      });
      setComment('');
      setRating(5);
      const earned = res?.creditedUsdt ?? userRule.reviewRewardUsdt;
      setFeedback({
        type: 'success',
        text: `Task #${nextTaskNum} completed! +$${earned.toFixed(2)} USDT added to your account.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not complete task.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!isValidReceiptImageDataUrl(receiptImage)) {
      setFeedback({
        type: 'error',
        text: 'Please upload your paid task deposit screenshot (PNG, JPG, WEBP, GIF).',
      });
      return;
    }
    setBusy(true);
    try {
      await onSubmitPaidTask({
        network: activeNetwork?.id ?? 'TRC20',
        receiptImage,
        receiptName: receiptName || 'paid-task-proof.jpg',
      });
      setReceiptImage('');
      setReceiptName('');
      setFeedback({
        type: 'success',
        text: `Paid Task #${nextTaskNum} deposit proof submitted for Admin approval.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to submit paid task.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Back to home"
          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#CFE0F5] hover:bg-[#111B2E] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <h1 className="text-sm font-bold tracking-wider text-[#E6EEF8]">DAILY TASKS</h1>
        <span className="text-xs font-mono font-bold text-[#22D3EE]">
          {completedCount}/{dailyLimit}
        </span>
      </div>

      {/* Balance + YouTube Task Salary + Daily Quota Card */}
      <section className="ac-card rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#22D3EE]/35">
            <div className="text-[9px] text-[#22D3EE] inline-flex items-center justify-center gap-1 leading-tight">
              <Youtube className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>YT TASK SALARY</span>
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#22D3EE] mt-0.5">
              ${ytSalary.toFixed(2)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A]">
            <div className="text-[9px] text-[#8EA4C4] leading-tight">WITHDRAWAL AMT</div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#E6EEF8] mt-0.5">
              ${spotUsdt.toFixed(2)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#10B981]/35">
            <div className="text-[9px] text-[#10B981] leading-tight">TOTAL WITHDRAWAL</div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#34D399] mt-0.5">
              ${combinedUsdt.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#9FB3D1] font-semibold">
              Daily Quota Progress ({completedCount} / {dailyLimit} Tasks)
            </span>
            <span className="font-mono text-[#22D3EE] font-bold">
              Level {user.level} · Paid +{userRule.profitPct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#0D1628] overflow-hidden border border-[#1E2E4A]">
            <div
              className="h-full bg-gradient-to-r from-[#22D3EE] to-[#10B981] transition-all"
              style={{width: `${progressPct}%`}}
            />
          </div>
          <p className="text-[10px] text-[#7A90B0]">
            Every 3 website reviews unlock 1 paid deposit task (Tasks #4, #8, #12, #16, #20, #24).
          </p>
        </div>

        {/* Visual 25-Task Slot Grid */}
        <div
          aria-label="Daily task slots"
          className="grid grid-cols-5 sm:grid-cols-7 gap-1.5 pt-1"
        >
          {Array.from({length: dailyLimit}, (_, idx) => {
            const num = idx + 1;
            const isPaid = isPaidTaskNumber(num);
            const done = num <= completedCount;
            const active = num === nextTaskNum && completedCount < dailyLimit;
            return (
              <div
                key={num}
                className={`py-1 px-1 rounded-lg text-center text-[10px] font-mono border ${
                  done
                    ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399] font-bold'
                    : active
                      ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-[#E6EEF8] font-bold'
                      : isPaid
                        ? 'bg-[#1B1730] border-[#F59E0B]/40 text-[#FBBF24]'
                        : 'bg-[#0D1628] border-[#1E2E4A] text-[#687FA0]'
                }`}
              >
                #{num} {isPaid ? '★' : ''}
              </div>
            );
          })}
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

      {/* Active Task Panel */}
      {pendingPaid && pendingPaid.status === 'PENDING' ? (
        <section className="ac-card rounded-2xl p-4 space-y-3 border border-[#F59E0B]/40">
          <div className="flex items-start gap-2.5">
            <Clock className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-xs font-bold text-[#FDE68A]">
                Paid Task #{pendingPaid.taskNumber} Pending Admin Approval
              </h2>
              <p className="text-[11px] text-[#9FB3D1] leading-relaxed">
                Deposit: <strong className="text-[#E6EEF8]">${pendingPaid.depositUsdt.toFixed(2)} USDT</strong>{' '}
                ({pendingPaid.network}) · Profit Tier:{' '}
                <strong className="text-[#10B981]">+{pendingPaid.profitPct}%</strong> · Total Return:{' '}
                <strong className="text-[#22D3EE]">${pendingPaid.totalReturnUsdt.toFixed(2)} USDT</strong>
              </p>
            </div>
          </div>
          {isValidReceiptImageDataUrl(pendingPaid.receiptImage) && (
            <div className="rounded-xl overflow-hidden bg-[#060B14] border border-[#1E2E4A]">
              <img
                src={pendingPaid.receiptImage}
                alt="Submitted paid task deposit proof"
                className="w-full max-h-48 object-contain mx-auto"
              />
            </div>
          )}
          <p className="text-[10px] text-[#7A90B0]">
            Once Admin approves, ${pendingPaid.totalReturnUsdt.toFixed(2)} USDT will be credited and
            Task #{pendingPaid.taskNumber + 1} will unlock automatically.
          </p>
        </section>
      ) : completedCount >= dailyLimit ? (
        <section className="ac-card rounded-2xl p-5 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-[#10B981] mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#E6EEF8]">
              All {dailyLimit} Daily Tasks Completed!
            </h2>
            <p className="text-xs text-[#8EA4C4]">
              Your Spot USDT and YouTube Task Salary total ${combinedUsdt.toFixed(2)} USDT.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoWallets}
            className="px-5 py-2.5 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Wallet className="w-4 h-4" aria-hidden="true" />
            <span>Open Wallet &amp; Withdraw</span>
          </button>
        </section>
      ) : isPaidTurn ? (
        /* PAID DEPOSIT TASK (EVERY 4TH TASK) */
        <form onSubmit={handleSubmitPaid} className="ac-card rounded-2xl p-4 space-y-3 border border-[#F59E0B]/45">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold tracking-wider text-[#FBBF24] uppercase">
                Paid Deposit Task · Level {user.level}
              </div>
              <h2 className="text-sm font-bold text-[#E6EEF8]">
                Task #{nextTaskNum} of {dailyLimit}
              </h2>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#34D399] text-xs font-mono font-bold">
              +{userRule.profitPct}% Profit
            </span>
          </div>

          {pendingPaid?.status === 'REJECTED' && (
            <div className="p-2.5 rounded-xl bg-[#F43F5E]/15 border border-[#F43F5E]/40 text-xs text-[#FDA4AF]">
              Previous screenshot was rejected by Admin. Please upload clear deposit proof to retry.
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
            <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A]">
              <div className="text-[10px] text-[#7A90B0]">REQUIRED DEPOSIT</div>
              <div className="font-bold text-[#E6EEF8]">${paidPayout.principalUsdt.toFixed(2)}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#1E2E4A]">
              <div className="text-[10px] text-[#7A90B0]">PROFIT (+{userRule.profitPct}%)</div>
              <div className="font-bold text-[#10B981]">+${paidPayout.profitUsdt.toFixed(2)}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#22D3EE]/35">
              <div className="text-[10px] text-[#22D3EE]">TOTAL RETURN</div>
              <div className="font-bold text-[#22D3EE]">${paidPayout.totalReturnUsdt.toFixed(2)}</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {depositNetworks.map((net) => (
              <button
                key={net.id}
                type="button"
                onClick={() => setNetworkId(net.id)}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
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
                <div className="text-[10px] text-[#7A90B0]">
                  Send ${paidPayout.principalUsdt.toFixed(2)} USDT ({activeNetwork.label})
                </div>
                <div className="text-xs font-mono text-[#E6EEF8] truncate">
                  {activeNetwork.address}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyAddress}
                aria-label="Copy task deposit address"
                className="px-2.5 py-1.5 rounded-lg bg-[#162238] text-[#22D3EE] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedAddr ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAddr ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="paid-task-screenshot"
              className="text-[11px] font-semibold text-[#9FB3D1] block"
            >
              Upload Paid Task Deposit Screenshot (Required)
            </label>
            <input
              id="paid-task-screenshot"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handlePaidFileChange}
              className="sr-only"
            />
            {!receiptImage ? (
              <label
                htmlFor="paid-task-screenshot"
                className="w-full py-5 px-4 rounded-xl bg-[#0D1628] border border-dashed border-[#22D3EE]/50 hover:border-[#22D3EE] flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
              >
                <Upload className="w-5 h-5 text-[#22D3EE]" aria-hidden="true" />
                <span className="text-xs font-bold text-[#E6EEF8]">
                  Tap to Upload Paid Task Screenshot
                </span>
                <span className="text-[10px] text-[#7A90B0]">
                  Deposit ${paidPayout.principalUsdt.toFixed(2)} USDT and upload proof
                </span>
              </label>
            ) : (
              <div className="p-2.5 rounded-xl bg-[#0D1628] border border-[#22D3EE]/45 space-y-2">
                <div className="rounded-lg overflow-hidden bg-[#060B14] border border-[#1E2E4A]">
                  <img
                    src={receiptImage}
                    alt="Uploaded paid task deposit proof"
                    className="w-full max-h-44 object-contain mx-auto"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[#34D399] font-semibold truncate">
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{receiptName || 'Proof ready'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptImage('');
                      setReceiptName('');
                    }}
                    className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] disabled:opacity-60 text-[#04101D] text-xs font-bold cursor-pointer"
          >
            {busy
              ? 'Submitting Proof...'
              : `Submit Paid Task #${nextTaskNum} ($${paidPayout.principalUsdt.toFixed(2)} USDT)`}
          </button>
        </form>
      ) : (
        /* WEBSITE REVIEW TASK (TASKS 1-3, 5-7, 9-11, etc.) */
        <form onSubmit={handleSubmitReview} className="ac-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold tracking-wider text-[#22D3EE] uppercase">
                Website Review Task · {currentSite.category}
              </div>
              <h2 className="text-sm font-bold text-[#E6EEF8]">
                Task #{nextTaskNum} of {dailyLimit}
              </h2>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#34D399] text-xs font-mono font-bold">
              +${userRule.reviewRewardUsdt.toFixed(2)} USDT
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#0D1628] border border-[#1E2E4A] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#E6EEF8]">{currentSite.name}</span>
              {/^https?:\/\//i.test(currentSite.url) && (
                <a
                  href={currentSite.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-[#22D3EE] inline-flex items-center gap-1 hover:underline shrink-0"
                >
                  <span>Open Site</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>
            <p className="text-[11px] text-[#8EA4C4]">{currentSite.prompt}</p>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-[#9FB3D1] block">
              Website Rating
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  key={starVal}
                  type="button"
                  aria-label={`Rate ${starVal} star${starVal > 1 ? 's' : ''}`}
                  onClick={() => setRating(starVal)}
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    starVal <= rating
                      ? 'bg-[#F59E0B]/15 border-[#F59E0B]/50 text-[#FBBF24]'
                      : 'bg-[#0D1628] border-[#22324F] text-[#687FA0]'
                  }`}
                >
                  <Star
                    className="w-4 h-4"
                    fill={starVal <= rating ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="review-task-comment" className="text-[11px] font-semibold text-[#9FB3D1]">
              Review Feedback
            </label>
            <textarea
              id="review-task-comment"
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write your website review (e.g. Fast load speed and accurate data)..."
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8] placeholder:text-[#687FA0] focus:outline-none focus:border-[#22D3EE]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] disabled:opacity-60 text-[#04101D] text-xs font-bold cursor-pointer"
          >
            {busy
              ? 'Crediting Reward...'
              : `Complete Task #${nextTaskNum} (+$${userRule.reviewRewardUsdt.toFixed(2)} USDT)`}
          </button>
        </form>
      )}

      {/* Task History */}
      {user.taskState?.history && user.taskState.history.length > 0 && (
        <section aria-label="Completed task history" className="ac-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E2E4A] text-xs font-bold text-[#E6EEF8]">
            Task History ({user.taskState.history.length})
          </div>
          <div className="divide-y divide-[#182640]">
            {user.taskState.history.slice(0, 25).map((item) => (
              <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-[#E6EEF8] truncate">
                    #{item.taskNumber} · {item.title}
                  </div>
                  <div className="text-[10px] font-mono text-[#7A90B0] truncate">
                    {item.type === 'PAID_DEPOSIT'
                      ? `Paid Deposit $${item.depositUsdt?.toFixed(2)} · +${item.profitPct}%`
                      : `Website Review · ${item.rating ?? 5}★`}
                  </div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div className="font-bold text-[#10B981]">+${item.rewardUsdt.toFixed(2)}</div>
                  <div className="text-[10px] text-[#34D399]">{item.status}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
