import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __deferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

interface PWAInstallSnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
}

type Listener = () => void;

let listenerAttached = false;
const subscribers = new Set<Listener>();

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

let snapshot: PWAInstallSnapshot = {
  deferredPrompt: null,
  isInstalled: false,
};

function notify() {
  for (const fn of subscribers) {
    fn();
  }
}

export function initPWAInstallListener() {
  if (typeof window === 'undefined' || listenerAttached) return;
  listenerAttached = true;

  snapshot = {
    deferredPrompt: window.__deferredInstallPrompt ?? null,
    isInstalled: detectStandalone(),
  };

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    const promptEvent = e as BeforeInstallPromptEvent;
    window.__deferredInstallPrompt = promptEvent;
    snapshot = {
      ...snapshot,
      deferredPrompt: promptEvent,
    };
    notify();
  });

  window.addEventListener('appinstalled', () => {
    window.__deferredInstallPrompt = null;
    snapshot = {
      deferredPrompt: null,
      isInstalled: true,
    };
    notify();
  });

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  const onDisplayChange = (e: MediaQueryListEvent) => {
    if (e.matches) {
      snapshot = {
        deferredPrompt: null,
        isInstalled: true,
      };
      notify();
    }
  };
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', onDisplayChange);
  }
}

export function usePWAInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initPWAInstallListener();
    const handleChange = () => setTick((n) => n + 1);
    subscribers.add(handleChange);
    // Sync immediately in case beforeinstallprompt fired between render and effect
    if (
      window.__deferredInstallPrompt &&
      snapshot.deferredPrompt !== window.__deferredInstallPrompt
    ) {
      snapshot = { ...snapshot, deferredPrompt: window.__deferredInstallPrompt };
      handleChange();
    }
    return () => {
      subscribers.delete(handleChange);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = snapshot.deferredPrompt ?? window.__deferredInstallPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      window.__deferredInstallPrompt = null;
      if (outcome === 'accepted') {
        snapshot = { deferredPrompt: null, isInstalled: true };
        notify();
        return true;
      }
      snapshot = { ...snapshot, deferredPrompt: null };
      notify();
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: Boolean(snapshot.deferredPrompt) && !snapshot.isInstalled,
    isInstalled: snapshot.isInstalled,
    install,
  };
}
