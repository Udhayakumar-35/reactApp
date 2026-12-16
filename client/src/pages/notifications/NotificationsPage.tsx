import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Bell,
  CheckCheck,
  Check,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  CreditCard,
  FileWarning,
  Info,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { Notification, NotificationType } from '../../types';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/ui/ErrorState';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDateTime } from '../../lib/formatters';

interface LayoutContext {
  refreshUnreadCount?: () => Promise<void>;
}

function getNotifIcon(type: NotificationType) {
  switch (type) {
    case 'listing_approved':
    case 'vehicle_sold':
      return { Icon: CheckCircle2, style: 'bg-emerald-50 text-emerald-600' };
    case 'listing_rejected':
    case 'listing_expired':
    case 'payment_failed':
      return { Icon: XCircle, style: 'bg-red-50 text-red-600' };
    case 'document_correction':
      return { Icon: FileWarning, style: 'bg-amber-50 text-amber-600' };
    case 'low_balance':
      return { Icon: AlertTriangle, style: 'bg-amber-50 text-amber-600' };
    case 'payment_reminder':
      return { Icon: CreditCard, style: 'bg-blue-50 text-blue-600' };
    default:
      return { Icon: Info, style: 'bg-slate-100 text-slate-600' };
  }
}

export const NotificationsPage: React.FC = () => {
  const outletCtx = useOutletContext<LayoutContext | null>();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{
        success: boolean;
        data: { notifications: Notification[]; unreadCount: number };
      }>('/notifications');
      setNotifications(res.data.data.notifications);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      await outletCtx?.refreshUnreadCount?.();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not mark notification as read.'));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await outletCtx?.refreshUnreadCount?.();
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update notifications.'));
    }
  };

  const displayed = useMemo(() => {
    return filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;
  }, [notifications, filter]);

  const unreadTotal = notifications.filter((n) => !n.isRead).length;

  if (loading) return <LoadingSpinner label="Loading notifications..." />;
  if (error) return <ErrorState message={error} onRetry={loadNotifications} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Notifications</h2>
          <p className="text-sm text-slate-500">
            Stay updated on verification checks, document requests, payment reminders, and sales.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                filter === 'all' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                filter === 'unread' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              Unread ({unreadTotal})
            </button>
          </div>

          {unreadTotal > 0 && (
            <button type="button" onClick={handleMarkAllRead} className="btn-secondary text-xs py-2">
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {displayed.length === 0 ? (
        <EmptyState
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Important updates about your listings and payments will show up here."
          icon={Bell}
        />
      ) : (
        <div className="card divide-y divide-slate-100">
          {displayed.map((notif) => {
            const { Icon, style } = getNotifIcon(notif.type);
            return (
              <div
                key={notif._id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 transition-colors ${
                  notif.isRead ? 'bg-white' : 'bg-blue-50/35'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${style}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-slate-900">{notif.title}</h4>
                      {!notif.isRead && (
                        <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{notif.message}</p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {formatDateTime(notif.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {notif.carId && (
                    <Link
                      to={`/cars/${notif.carId}`}
                      className="btn-secondary py-1.5 px-3 text-xs"
                    >
                      View Listing
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(notif._id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
