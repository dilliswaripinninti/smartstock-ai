import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { ToastContainer, ToastMessage } from './components/Toast';
import { GlobalSearchModal } from './components/GlobalSearchModal';

// Pages
import { DashboardPage } from './pages/DashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { InventoryPage } from './pages/InventoryPage';
import { AllocationPage } from './pages/AllocationPage';
import { PickingPage } from './pages/PickingPage';
import { PackingQCPage } from './pages/PackingQCPage';
import { DispatchPage } from './pages/DispatchPage';
import { ExceptionCenterPage } from './pages/ExceptionCenterPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CopilotPage } from './pages/CopilotPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { SettingsPage } from './pages/SettingsPage';

import { api } from './services/api';
import { DashboardMetrics, Notification } from './types';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [navParam, setNavParam] = useState<string | undefined>(undefined);
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);

  const [dashboardMetrics, setDashboardMetrics] = useState<DashboardMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState<boolean>(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((type: 'success' | 'error' | 'info', title: string, message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const fetchDashboardAndNotifs = async () => {
    try {
      const [m, n] = await Promise.all([
        api.getDashboardMetrics(),
        api.getNotifications()
      ]);
      setDashboardMetrics(m);
      setNotifications(n);
    } catch (err) {
      console.error('Failed to fetch dashboard metrics/notifications', err);
    } finally {
      setMetricsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardAndNotifs();
    const interval = setInterval(fetchDashboardAndNotifs, 10000); // 10s auto-refresh
    return () => clearInterval(interval);
  }, []);

  // Global Keyboard Shortcuts (Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleApplyDecision = async (decisionId: number) => {
    try {
      const res = await api.applyDecision(decisionId);
      showToast('success', 'AI Decision Applied', res.message);
      fetchDashboardAndNotifs();
    } catch (err: any) {
      showToast('error', 'Decision Error', err.message);
    }
  };

  const handlePlaceReorderPO = async (recId: number) => {
    try {
      const res = await api.placeReorderPO(recId);
      showToast('success', 'PO Dispatched', res.message);
      fetchDashboardAndNotifs();
    } catch (err: any) {
      showToast('error', 'PO Error', err.message);
    }
  };

  const handleMarkNotificationRead = async (id: number) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      showToast('info', 'Notifications', 'All notifications marked as read.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleNavigate = (tab: string, param?: string) => {
    setCurrentTab(tab);
    setNavParam(param);
  };

  const renderActivePage = () => {
    switch (currentTab) {
      case 'dashboard':
        return (
          <DashboardPage
            metrics={dashboardMetrics}
            loading={metricsLoading}
            onApplyDecision={handleApplyDecision}
            onNavigate={handleNavigate}
            onPlaceReorderPO={handlePlaceReorderPO}
          />
        );
      case 'orders':
        return (
          <OrdersPage
            initialSearch={navParam}
            onNavigateTab={handleNavigate}
            showToast={showToast}
          />
        );
      case 'inventory':
        return (
          <InventoryPage
            initialSku={navParam}
            showToast={showToast}
          />
        );
      case 'allocation':
        return (
          <AllocationPage
            initialOrderNumber={navParam}
            showToast={showToast}
            onNavigateTab={handleNavigate}
          />
        );
      case 'picking':
        return (
          <PickingPage
            showToast={showToast}
            onNavigateTab={handleNavigate}
          />
        );
      case 'packing-qc':
        return (
          <PackingQCPage
            showToast={showToast}
            onNavigateTab={handleNavigate}
          />
        );
      case 'dispatch':
        return (
          <DispatchPage
            showToast={showToast}
            onNavigateTab={handleNavigate}
          />
        );
      case 'exceptions':
        return (
          <ExceptionCenterPage
            initialCode={navParam}
            showToast={showToast}
            onNavigateTab={handleNavigate}
          />
        );
      case 'analytics':
        return <AnalyticsPage />;
      case 'copilot':
        return <CopilotPage onNavigateTab={handleNavigate} />;
      case 'simulator':
        return <SimulatorPage />;
      case 'settings':
        return <SettingsPage showToast={showToast} />;
      default:
        return (
          <DashboardPage
            metrics={dashboardMetrics}
            loading={metricsLoading}
            onApplyDecision={handleApplyDecision}
            onNavigate={handleNavigate}
            onPlaceReorderPO={handlePlaceReorderPO}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#070a12] text-slate-100 flex">
      {/* Responsive Sidebar */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={(tab) => {
          setNavParam(undefined);
          setCurrentTab(tab);
        }}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        openExceptionsCount={dashboardMetrics?.open_exceptions_count || 0}
      />

      {/* Main Content Layout */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${collapsed ? 'pl-20' : 'pl-64'}`}>
        {/* Top Navbar */}
        <Navbar
          collapsed={collapsed}
          onOpenSearch={() => setSearchOpen(true)}
          notifications={notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllRead}
          onOpenCopilot={() => setCurrentTab('copilot')}
          onNavigateTab={handleNavigate}
        />

        {/* Dynamic Page Content */}
        <main className="flex-1 mt-16 pb-12 overflow-x-hidden">
          {renderActivePage()}
        </main>
      </div>

      {/* Global Search Modal */}
      <GlobalSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleNavigate}
      />

      {/* Toast Notification Stream */}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
};
