import React from 'react';
import {
  BarChart3,
  CalendarDays,
  Home,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { AppView } from '../types';
import { useApp } from '../context/AppContext';

const NAV_ITEMS: { id: Exclude<AppView, 'timer'>; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'details', label: 'Details', icon: BarChart3 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { view, setView, toastMessage } = useApp();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-surface-container-lowest border-r border-outline-variant p-gutter-md justify-between">
        <div className="flex flex-col gap-gutter-lg">
          <button
            type="button"
            onClick={() => setView('home')}
            className="flex items-center gap-gutter-sm px-gutter-sm py-2 text-left rounded-md hover:bg-surface-container-low transition-colors"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-primary-container text-on-primary-container shrink-0">
              <Sun className="w-5 h-5 fill-current" />
            </span>
            <span className="font-title text-title-md text-on-surface whitespace-nowrap">
              Field Service
            </span>
          </button>

          <nav aria-label="Primary navigation">
            <ul className="flex flex-col gap-gutter-xs">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setView(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-md font-label text-label-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-primary-container text-on-primary-container'
                          : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="px-gutter-sm py-2 rounded-md bg-surface-container-low">
          <p className="font-label text-label-sm text-on-surface-variant">Joy in Sharing</p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        <main className="w-full max-w-3xl mx-auto px-page-margin pt-gutter-lg pb-24 lg:pb-gutter-xl flex flex-col gap-gutter-md">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-container-lowest border-t border-outline-variant px-gutter-sm py-1.5"
      >
        <ul className="grid grid-cols-5 items-center max-w-md mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex flex-col items-center justify-center min-h-[48px] gap-0.5 transition-colors ${
                    active
                      ? 'text-on-primary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span
                    className={`px-3 py-0.5 rounded-full transition-colors ${
                      active ? 'bg-primary-container' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="font-label text-label-sm whitespace-nowrap">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-md bg-on-surface text-surface font-label text-label-md shadow-md whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};
