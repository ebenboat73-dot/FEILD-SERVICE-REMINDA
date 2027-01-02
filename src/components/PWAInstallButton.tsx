import React, { useState } from 'react';
import { Copy, Download, Smartphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './Modal';

interface PWAInstallButtonProps {
  variant?: 'row' | 'button' | 'card';
  compactLabel?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'button',
  compactLabel = false,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const { showToast } = useApp();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [directUnavailable, setDirectUnavailable] = useState(false);

  // Hide only when already running as an installed standalone app.
  if (isInstalled) {
    return null;
  }

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const isIOS =
    typeof navigator !== 'undefined' && /iphone|ipad|ipod/.test(navigator.userAgent.toLowerCase());

  const openPrompt = () => {
    setDirectUnavailable(false);
    setConfirmOpen(true);
  };

  const handleConfirmInstall = async () => {
    if (installing) return;

    const hasPrompt = isInstallable || Boolean(window.__deferredInstallPrompt);
    if (!hasPrompt) {
      setDirectUnavailable(true);
      return;
    }

    setInstalling(true);
    try {
      const accepted = await install();
      setConfirmOpen(false);
      if (accepted) {
        showToast('Installing Field Service Reminder to your home screen.');
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      showToast('App link copied.');
    } catch {
      showToast('Could not copy link.');
    }
  };

  const unavailableMessage = isInIframe
    ? 'This preview window cannot install apps directly. Copy the app link below and open it directly in Chrome or Edge on your phone to install.'
    : isIOS
      ? 'iPhone and iPad Safari do not allow websites to trigger direct app installation automatically.'
      : 'This browser did not make a direct install prompt available right now. Copy the app link below and open it in Chrome, Edge, or Samsung Internet on your phone.';

  const trigger =
    variant === 'card' ? (
      <section aria-label="Install application">
        <button
          type="button"
          onClick={openPrompt}
          className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-secondary-container text-on-secondary-container shrink-0">
              <Download className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="font-title text-title-md text-on-surface">Install App</p>
              <p className="font-body text-body-md text-on-surface-variant">
                Install and add to your home screen for offline access.
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-md bg-secondary text-on-secondary font-label text-label-md whitespace-nowrap shrink-0">
            Install
          </span>
        </button>
      </section>
    ) : variant === 'row' ? (
      <li>
        <button
          type="button"
          onClick={openPrompt}
          className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
        >
          <div className="flex items-center gap-gutter-sm">
            <Download className="w-5 h-5 text-secondary shrink-0" />
            <div>
              <span className="font-body text-body-md text-on-surface block">Install App</span>
              <span className="font-label text-label-sm text-on-surface-variant block">
                Install and add to your home screen for offline access
              </span>
            </div>
          </div>
          <span className="font-label text-label-md text-secondary whitespace-nowrap shrink-0">
            Install
          </span>
        </button>
      </li>
    ) : (
      <button
        type="button"
        onClick={openPrompt}
        aria-label="Install app"
        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" />
        {compactLabel ? (
          <>
            <span className="sm:hidden">Install</span>
            <span className="hidden sm:inline">Install App</span>
          </>
        ) : (
          <span>Install App</span>
        )}
      </button>
    );

  return (
    <>
      {trigger}
      <Modal
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setDirectUnavailable(false);
        }}
        title={directUnavailable ? 'Direct Install Unavailable' : 'Install Field Service Reminder?'}
        icon={
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-secondary-container text-on-secondary-container shrink-0">
            {directUnavailable ? (
              <Smartphone className="w-5 h-5" />
            ) : (
              <Download className="w-5 h-5" />
            )}
          </span>
        }
        maxWidthClass="max-w-sm"
      >
        {directUnavailable ? (
          <div className="flex flex-col gap-gutter-md">
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              {unavailableMessage}
            </p>
            <div className="flex flex-col gap-2">
              {!isIOS && (
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="w-full min-h-[46px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy App Link</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  setDirectUnavailable(false);
                }}
                className="w-full min-h-[42px] rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              Would you like to install this app and add it to your device&apos;s home screen for
              quick offline access?
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void handleConfirmInstall()}
                disabled={installing}
                className="w-full min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2 disabled:opacity-70"
              >
                <Download className="w-4 h-4" />
                <span>{installing ? 'Installing...' : 'Yes, Install'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="w-full min-h-[42px] rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
              >
                Not Now
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
