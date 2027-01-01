/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { HomeDashboard } from './components/HomeDashboard';
import { ActiveMinistryTimer } from './components/ActiveMinistryTimer';
import { MinistryDetails } from './components/MinistryDetails';
import { CalendarView } from './components/CalendarView';
import { BibleStudents } from './components/BibleStudents';
import { SettingsView } from './components/SettingsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SendReportModal } from './components/SendReportModal';
import { ActivityReminderBanner } from './components/ActivityReminderBanner';
import { NotificationPermissionModal } from './components/NotificationPermissionModal';

const AppRouter: React.FC = () => {
  const { view } = useApp();

  if (view === 'timer') {
    return (
      <>
        <ActiveMinistryTimer />
        <ActivityReminderBanner />
        <NotificationPermissionModal />
        <SendReportModal />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <Layout>
      {view === 'home' && <HomeDashboard />}
      {view === 'details' && <MinistryDetails />}
      {view === 'calendar' && <CalendarView />}
      {view === 'students' && <BibleStudents />}
      {view === 'settings' && <SettingsView />}
      <ActivityReminderBanner />
      <NotificationPermissionModal />
      <SendReportModal />
      <OfflineIndicator />
    </Layout>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
