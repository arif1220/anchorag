import {ExternalLink, Headphones, MessageCircle} from 'lucide-react';
import {SupportConfig} from '../types/app';

interface CustomerSupportCardProps {
  supportConfig: SupportConfig;
  title: string;
  description: string;
  onOpenSupport?: () => void;
}

export default function CustomerSupportCard({
  supportConfig,
  title,
  description,
  onOpenSupport,
}: CustomerSupportCardProps) {
  const safeTelegramUrl = /^https:\/\/t\.me\//i.test(supportConfig.telegramUrl?.trim() ?? '')
    ? supportConfig.telegramUrl.trim()
    : supportConfig.telegramHandle?.trim()
      ? `https://t.me/${supportConfig.telegramHandle.trim().replace(/^@+/, '')}`
      : '';

  return (
    <div className="p-3.5 rounded-xl bg-[#0D1628] border border-[#22D3EE]/35 space-y-2.5">
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-[#22D3EE]/12 border border-[#22D3EE]/30 flex items-center justify-center text-[#22D3EE] shrink-0">
          <Headphones className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs font-bold text-[#E6EEF8]">{title}</div>
          <p className="text-[11px] text-[#9FB3D1] leading-relaxed">{description}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
        <div className="min-w-0 space-y-0.5">
          {supportConfig.telegramHandle && (
            <div className="font-mono font-bold text-[#22D3EE] truncate">
              Telegram: {supportConfig.telegramHandle}
            </div>
          )}
          {supportConfig.supportEmail && (
            <div className="text-[10px] text-[#7A90B0] truncate">{supportConfig.supportEmail}</div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {safeTelegramUrl ? (
            <a
              href={safeTelegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Contact Support</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          ) : onOpenSupport ? (
            <button
              type="button"
              onClick={onOpenSupport}
              className="px-3 py-1.5 rounded-lg bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Contact Support</span>
            </button>
          ) : null}
        </div>
      </div>

      {supportConfig.supportNote && (
        <div className="text-[10px] text-[#7A90B0] border-t border-[#182640] pt-1.5">
          {supportConfig.supportNote}
        </div>
      )}
    </div>
  );
}
