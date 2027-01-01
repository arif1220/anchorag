import {KeyRound, Lock, ShieldCheck} from 'lucide-react';
import {useState} from 'react';
import {type PortalRegion} from '../utils/portalRegion';
import {AnchoragLogoIcon} from './CoinBadge';

interface PortalLockGateProps {
  region: PortalRegion;
  onUnlock: (code: string) => Promise<void>;
}

export default function PortalLockGate({region, onUnlock}: PortalLockGateProps) {
  const isEgypt = region === 'Egypt';
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!code.trim()) {
      setError('Enter your security code or PIN.');
      return;
    }
    setBusy(true);
    try {
      await onUnlock(code.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid security code / PIN.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B14] text-[#E6EEF8] flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] ac-card rounded-2xl p-6 space-y-5 border border-[#1E2E4A]">
        <div className="flex flex-col items-center text-center gap-2.5">
          <div className="flex items-center gap-2">
            <AnchoragLogoIcon className="w-8 h-8" />
            <span className="text-base font-bold tracking-wide text-[#E6EEF8]">
              ANCHORAG<span className={isEgypt ? 'text-[#FCD34D]' : 'text-[#22D3EE]'}>COIN</span>
            </span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-md border text-[10px] font-bold tracking-wider ${
              isEgypt
                ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FCD34D]'
                : 'bg-[#22D3EE]/10 border-[#22D3EE]/35 text-[#22D3EE]'
            }`}
          >
            {isEgypt ? 'EGYPT PORTAL · PROTECTED' : 'USA PORTAL · PROTECTED'}
          </span>
        </div>

        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0D1628] border border-[#22324F] mb-1">
            <Lock
              className={`w-5 h-5 ${isEgypt ? 'text-[#FCD34D]' : 'text-[#22D3EE]'}`}
              aria-hidden="true"
            />
          </div>
          <h1 className="text-base font-bold text-[#E6EEF8]">
            Enter Security Code / PIN
          </h1>
          <p className="text-xs text-[#8EA4C4]">
            This {isEgypt ? 'Egypt' : 'USA'} portal is protected. Enter your assigned access code or PIN to continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label htmlFor="portal-security-code" className="text-[11px] font-semibold text-[#9FB3D1] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEgypt ? 'Egypt Security Code / PIN' : 'USA Security Code / PIN'}</span>
            </label>
            <input
              id="portal-security-code"
              type="password"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter PIN or access code"
              className={`w-full px-3.5 py-2.5 rounded-xl bg-[#0D1628] border text-sm font-mono tracking-widest text-center text-[#E6EEF8] placeholder:text-[#687FA0] placeholder:tracking-normal focus:outline-none ${
                isEgypt
                  ? 'border-[#F59E0B]/40 focus:border-[#F59E0B]'
                  : 'border-[#22D3EE]/40 focus:border-[#22D3EE]'
              }`}
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#FB7185] font-medium text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`w-full py-2.5 rounded-xl text-xs font-bold text-[#04101D] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
              isEgypt
                ? 'bg-[#F59E0B] hover:bg-[#D97706]'
                : 'bg-[#22D3EE] hover:bg-[#06B6D4]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>{busy ? 'Verifying...' : 'Unlock Portal'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
