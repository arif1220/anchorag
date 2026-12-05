import {Monitor, Smartphone, X} from 'lucide-react';

interface InstallModalProps {
  open: boolean;
  onClose: () => void;
}

export default function InstallModal({open, onClose}: InstallModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="w-full max-w-[420px] rounded-2xl bg-[#0E1729] border border-[#22324F] p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#1E2E4A]">
          <h2 id="install-modal-title" className="text-base font-bold text-[#E6EEF8]">
            Install AnchoragCoin App
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#8EA4C4] hover:text-white hover:bg-[#162238] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs text-[#9FB3D1] leading-relaxed">
          <div className="p-3.5 rounded-xl bg-[#111B2E] border border-[#22324F] flex items-start gap-3">
            <Smartphone className="w-5 h-5 text-[#22D3EE] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#E6EEF8] mb-1">Mobile (iOS & Android)</p>
              <p>
                Open your browser menu (Share on Safari or Menu on Chrome) and tap{' '}
                <span className="text-[#22D3EE] font-medium">Add to Home Screen</span> to launch
                AnchoragCoin as a full-screen app.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#111B2E] border border-[#22324F] flex items-start gap-3">
            <Monitor className="w-5 h-5 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#E6EEF8] mb-1">Desktop (Chrome / Edge)</p>
              <p>
                Click the install icon in the right side of your browser address bar to pin
                AnchoragCoin directly to your desktop or dock.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold transition-colors cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
