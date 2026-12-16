import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { ConfirmationDialog } from '../ui/ConfirmationDialog';
import { useAuth } from '../../context/AuthContext';
import api from '../../lib/api';

function resolveRouteMeta(pathname: string): { title: string; breadcrumb: string[] } {
  if (pathname === '/dashboard') return { title: 'Seller Dashboard', breadcrumb: ['Dashboard'] };
  if (pathname === '/cars') return { title: 'My Cars', breadcrumb: ['My Cars'] };
  if (pathname === '/cars/new') return { title: 'Add New Car', breadcrumb: ['My Cars', 'Add New Car'] };
  if (pathname.includes('/edit')) return { title: 'Edit Listing', breadcrumb: ['My Cars', 'Edit Listing'] };
  if (pathname.startsWith('/cars/')) return { title: 'Listing Details', breadcrumb: ['My Cars', 'Details'] };
  if (pathname === '/payments') return { title: 'Payments & Balance', breadcrumb: ['Payments'] };
  if (pathname === '/transactions') return { title: 'Transaction History', breadcrumb: ['Transactions'] };
  if (pathname === '/verification') return { title: 'AI Verification Center', breadcrumb: ['AI Verification'] };
  if (pathname === '/notifications') return { title: 'Notifications', breadcrumb: ['Notifications'] };
  if (pathname === '/profile') return { title: 'My Profile', breadcrumb: ['My Profile'] };
  if (pathname === '/settings') return { title: 'Account Settings', breadcrumb: ['Settings'] };
  return { title: 'Seller Portal', breadcrumb: ['Overview'] };
}

export const SellerLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const navigate = useNavigate();

  const meta = useMemo(() => resolveRouteMeta(pathname), [pathname]);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await api.get<{ success: boolean; data: { unreadCount: number } }>(
        '/notifications?limit=1'
      );
      setUnreadCount(res.data.data?.unreadCount || 0);
    } catch {
      // Notifications endpoint may not be mounted during early phase tests
    }
  }, []);

  useEffect(() => {
    void fetchUnreadCount();
  }, [fetchUnreadCount, pathname]);

  const handleConfirmLogout = async () => {
    await logout();
    setLogoutConfirmOpen(false);
    toast.success('You have been logged out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        unreadCount={unreadCount}
        onLogoutClick={() => setLogoutConfirmOpen(true)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Navbar
          title={meta.title}
          breadcrumb={meta.breadcrumb}
          unreadCount={unreadCount}
          onMenuClick={() => setSidebarOpen(true)}
          onLogoutClick={() => setLogoutConfirmOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet context={{ refreshUnreadCount: fetchUnreadCount }} />
          </div>
        </main>
      </div>

      <ConfirmationDialog
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign out of Seller Portal"
        message="Are you sure you want to log out of your seller account? Any unsaved form changes will remain in your saved drafts if saved."
        confirmLabel="Logout"
        variant="danger"
      />
    </div>
  );
};
