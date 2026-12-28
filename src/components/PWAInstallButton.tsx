import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './Modal';

interface PWAInstallButtonProps {
  variant?: 'row' | 'button' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'button' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const label = isInstallable ? 'Add to Home Screen' : isIOS ? 'Add to Home Screen' : 'Add to Home Screen';

  return (
    <>
      {variant === 'card' ? (
        <section aria-label="Install application">
          <button
            type="button"
            onClick={handleClick}
            className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
          >
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-secondary-container text-on-secondary-container shrink-0">
                {isIOS ? <Smartphone className="w-5 h-5" /> : <Download className="w-5 h-5" />}
              </span>
              <div className="min-w-0">
                <p className="font-title text-title-md text-on-surface">{label}</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Install this app on your device for quick offline access.
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-md bg-secondary text-on-secondary font-label text-label-md whitespace-nowrap shrink-0">
              {isInstallable ? 'Install' : 'Add'}
            </span>
          </button>
        </section>
      ) : variant === 'row' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
        >
          <div className="flex items-center gap-gutter-sm">
            {isIOS ? (
              <Smartphone className="w-5 h-5 text-secondary shrink-0" />
            ) : (
              <Download className="w-5 h-5 text-secondary shrink-0" />
            )}
            <div>
              <span className="font-body text-body-md text-on-surface block">{label}</span>
              <span className="font-label text-label-sm text-on-surface-variant block">
                Use offline from your home screen or desktop
              </span>
            </div>
          </div>
          <span className="font-label text-label-md text-secondary whitespace-nowrap shrink-0">
            {isInstallable ? 'Install' : 'How to'}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
        >
          {isIOS ? <Smartphone className="w-4 h-4" /> : <Download className="w-4 h-4" />}
          <span>{label}</span>
        </button>
      )}

      <Modal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title={isIOS ? 'Add to Home Screen (iPhone / iPad)' : 'Add App to Home Screen'}
        maxWidthClass="max-w-sm"
      >
        <div className="flex flex-col gap-gutter-md">
          {isIOS ? (
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              1. Tap the <strong className="text-on-surface font-semibold">Share</strong> button in Safari&apos;s toolbar.
              <br />
              2. Scroll down and tap{' '}
              <strong className="text-on-surface font-semibold">Add to Home Screen</strong>.
              <br />
              3. Tap <strong className="text-on-surface font-semibold">Add</strong> to launch in standalone mode.
            </p>
          ) : (
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              Open your browser menu and choose{' '}
              <strong className="text-on-surface font-semibold">Install app</strong> or{' '}
              <strong className="text-on-surface font-semibold">Add to Home Screen</strong> to keep
              Field Service Reminder available offline on this device.
            </p>
          )}
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg"
          >
            Got it
          </button>
        </div>
      </Modal>
    </>
  );
};
