import {Download, User} from 'lucide-react';
import {UserSession} from '../types/app';
import {AnchoragLogoIcon} from './CoinBadge';

interface HeaderBarProps {
  user: UserSession | null;
  onGoHome: () => void;
  onOpenInstall: () => void;
  onOpenAccount: () => void;
  isInstalled?: boolean;
}

export default function HeaderBar({
  user,
  onGoHome,
  onOpenInstall,
  onOpenAccount,
  isInstalled = false,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-4 py-3 bg-[#0B1220] border-b border-[#1E2E4A]">
      <button
        type="button"
        onClick={onGoHome}
        className="flex items-center gap-2.5 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg pr-1"
      >
        <AnchoragLogoIcon className="w-8 h-8 shrink-0 transition-transform duration-200 group-hover:scale-105" />
        <span className="text-[15px] font-bold tracking-wider text-[#E6EEF8] whitespace-nowrap">
          ANCHORAGCOIN
        </span>
      </button>

      <div className="flex items-center gap-2.5 shrink-0">
        {!isInstalled && (
          <button
            type="button"
            onClick={onOpenInstall}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Install</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenAccount}
          aria-label="Account Info & Settings"
          className={`w-9 h-9 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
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
