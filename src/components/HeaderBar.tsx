import {Download, User} from 'lucide-react';
import {UserSession} from '../types/app';
import {AnchoragLogoIcon} from './CoinBadge';

interface HeaderBarProps {
  user: UserSession | null;
  portalRegion?: 'USA' | 'Egypt';
  showPortalLinks?: boolean;
  onGoHome: () => void;
  onOpenInstall: () => void;
  onOpenAccount: () => void;
  isInstalled?: boolean;
}

export default function HeaderBar({
  user,
  portalRegion = 'USA',
  showPortalLinks = false,
  onGoHome,
  onOpenInstall,
  onOpenAccount,
  isInstalled = false,
}: HeaderBarProps) {
  const isEgypt = portalRegion === 'Egypt';
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3.5 py-3 bg-[#0B1220] border-b border-[#1E2E4A]">
      <button
        type="button"
        onClick={onGoHome}
        className="flex items-center gap-2 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg pr-0.5 min-w-0"
      >
        <AnchoragLogoIcon className="w-7 h-7 shrink-0 transition-transform duration-200 group-hover:scale-105" />
        <span className="text-[14px] font-bold tracking-wide text-[#E6EEF8] whitespace-nowrap truncate">
          ANCHORAG<span className={isEgypt ? 'text-[#FCD34D]' : 'text-[#E6EEF8]'}>COIN</span>
        </span>
      </button>

      <div className="flex items-center gap-1.5 shrink-0">
        {showPortalLinks ? (
          <nav
            aria-label="Country portals"
            className="inline-flex items-center rounded-md border border-[#22324F] bg-[#0D1628] p-0.5 text-[10px] font-bold tracking-wide"
          >
            <a
              href="/usa"
              className={`px-1.5 py-0.5 rounded transition-colors ${
                !isEgypt
                  ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                  : 'text-[#8EA4C4] hover:text-[#E6EEF8]'
              }`}
            >
              USA
            </a>
            <a
              href="/egypt"
              className={`px-1.5 py-0.5 rounded transition-colors ${
                isEgypt
                  ? 'bg-[#F59E0B]/20 text-[#FCD34D]'
                  : 'text-[#8EA4C4] hover:text-[#FCD34D]'
              }`}
            >
              EGY
            </a>
          </nav>
        ) : (
          <span
            aria-label={isEgypt ? 'Egypt portal' : 'USA portal'}
            className={`px-2 py-1 rounded-md border text-[10px] font-bold tracking-wide select-none ${
              isEgypt
                ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FCD34D]'
                : 'bg-[#22D3EE]/10 border-[#22D3EE]/35 text-[#22D3EE]'
            }`}
          >
            {isEgypt ? 'EGYPT' : 'USA'}
          </span>
        )}

        {!isInstalled && (
          <button
            type="button"
            onClick={onOpenInstall}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Install</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenAccount}
          aria-label="Account Info & Settings"
          className={`w-8 h-8 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            user
              ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-300'
              : 'bg-[#111B2E] border-[#22324F] text-[#9FB3D1] hover:text-white hover:border-cyan-400/50'
          }`}
        >
          <User className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
