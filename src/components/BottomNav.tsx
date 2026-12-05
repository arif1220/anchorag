import {Compass, Home, TrendingUp, Wallet, Zap} from 'lucide-react';
import {NavTab} from '../types/app';

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const NAV_ITEMS: Array<{id: NavTab; label: string; Icon: typeof Home}> = [
  {id: 'home', label: 'HOME', Icon: Home},
  {id: 'market', label: 'MARKET', Icon: TrendingUp},
  {id: 'trade', label: 'TRADE', Icon: Compass},
  {id: 'features', label: 'FEATURES', Icon: Zap},
  {id: 'wallets', label: 'WALLETS', Icon: Wallet},
];

export default function BottomNav({activeTab, onSelectTab}: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 bg-[#0B1220] border-t border-[#1E2E4A]"
    >
      <div className="grid grid-cols-5 items-stretch h-16">
        {NAV_ITEMS.map(({id, label, Icon}) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400 ${
                isActive ? 'text-[#22D3EE]' : 'text-[#7A90B0] hover:text-[#CFE0F5]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[3px] rounded-b bg-[#22D3EE]"
                />
              )}
              <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="text-[10px] font-semibold tracking-wider whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
