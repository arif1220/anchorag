import {useCallback, useEffect, useState} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [installHint, setInstallHint] = useState<string | null>(null);

  useEffect(() => {
    const checkStandalone = () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone === true;

    setIsInstalled(checkStandalone());

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setInstallHint(null);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstallHint(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    // Direct native install prompt (Chrome / Edge / Android / Windows / macOS PC & Laptop)
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setIsInstalled(true);
          setDeferredPrompt(null);
          setInstallHint(null);
        }
        return true;
      } catch {
        setDeferredPrompt(null);
      }
    }

    // Apple iOS/iPadOS strictly requires user tapping Share -> Add to Home Screen
    if (isIOS) {
      setInstallHint('iPhone/iPad: Tap Share button in Safari → Add to Home Screen.');
      window.setTimeout(() => setInstallHint(null), 6500);
      return false;
    }

    // Fallback toast (no blocking modal box) when browser hasn't offered prompt yet
    setInstallHint('Open browser menu (⋮) or address bar install icon → Install AnchoragCoin.');
    window.setTimeout(() => setInstallHint(null), 6500);
    return false;
  }, [deferredPrompt, isIOS]);

  const dismissHint = useCallback(() => setInstallHint(null), []);

  return {
    canDirectInstall: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    installHint,
    triggerInstall,
    dismissHint,
  };
}
