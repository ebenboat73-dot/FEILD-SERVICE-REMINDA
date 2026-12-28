import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 z-40 flex items-center gap-2 rounded-md bg-tertiary-container text-on-tertiary-container border border-outline-variant px-3 py-2 font-label text-label-md shadow-sm"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Offline mode — local records active</span>
    </div>
  );
};
