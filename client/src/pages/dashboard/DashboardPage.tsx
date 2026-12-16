import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Car as CarIcon,
  CheckCircle2,
  Clock,
  XCircle,
  AlertOctagon,
  BadgeDollarSign,
  PlusCircle,
  Wallet,
  CalendarClock,
  CreditCard,
  ArrowRight,
  Bell,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api, { getApiErrorMessage } from '../../lib/api';
import { Car, DashboardResponse } from '../../types';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { CarCard } from '../../components/cars/CarCard';
import { MarkSoldModal } from '../../components/cars/MarkSoldModal';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/ui/ErrorState';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, formatDate } from '../../lib/formatters';

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [soldTargetCar, setSoldTargetCar] = useState<Car | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  const handleActivateCar = async (car: Car) => {
    if (activatingId) return;
    setActivatingId(car._id);
    try {
      await api.post(`/cars/${car._id}/activate`);
      toast.success(`${car.brand} ${car.model} is now Active!`);
      await loadDashboard();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not activate listing.'));
    } finally {
      setActivatingId(null);
    }
  };

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: DashboardResponse }>('/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load seller dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingSpinner label="Loading your seller dashboard..." />;
  if (error || !data) {
    return <ErrorState message={error || 'Dashboard data unavailable.'} onRetry={loadDashboard} />;
  }

  const { stats, financialOverview, monthlyPaymentChart, statusDistributionChart } = data;

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Overview &amp; Activity</h2>
          <p className="text-sm text-slate-500">
            Monitor your vehicle listings, advance balance, and verification progress.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {stats.drafts > 0 && (
            <Link to="/cars?status=Draft" className="btn-secondary">
              Resume Drafts ({stats.drafts})
            </Link>
          )}
          <Link to="/cars/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            Add New Car
          </Link>
        </div>
      </div>

      {/* Low-balance Warning Banner */}
      {financialOverview.lowBalanceListingsCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">
                {financialOverview.lowBalanceListingsCount} listing(s) have low advance balance or
                approaching expiry
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Review your monthly listing charges and top up advance balance to keep listings
                visible.
              </p>
            </div>
          </div>
          <Link to="/payments" className="btn-secondary shrink-0 text-xs py-2">
            Review Payments
          </Link>
        </div>
      )}

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4">
        <StatCard
          title="Total Submitted"
          value={stats.totalSubmitted}
          subtitle={`${stats.drafts} saved draft(s)`}
          icon={CarIcon}
          tone="blue"
        />
        <StatCard
          title="Active Listings"
          value={stats.activeListings}
          subtitle="Live on marketplace"
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          title="Pending Verification"
          value={stats.pendingVerification}
          subtitle="Awaiting review"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Rejected Listings"
          value={stats.rejectedListings}
          subtitle="Needs corrections"
          icon={XCircle}
          tone="red"
        />
        <StatCard
          title="Expired / Deactivated"
          value={stats.expiredListings}
          subtitle="Advance exhausted"
          icon={AlertOctagon}
          tone="red"
        />
        <StatCard
          title="Sold Cars"
          value={stats.soldCars}
          subtitle="Closed sales"
          icon={BadgeDollarSign}
          tone="indigo"
        />
      </div>

      {/* Financial Overview Strip */}
      <div className="card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Financial Overview</h3>
            <p className="text-xs text-slate-500">
              Advance balance and monthly listing billing supplied by platform backend.
            </p>
          </div>
          <Link
            to="/payments"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            Manage Payments
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Wallet className="h-4 w-4 text-blue-600" />
              Available Advance Balance
            </div>
            <p className="mt-2 text-xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(financialOverview.availableAdvanceBalance)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <CreditCard className="h-4 w-4 text-indigo-600" />
              Monthly Listing Charge (1%)
            </div>
            <p className="mt-2 text-xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(financialOverview.monthlyListingCharge)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <CalendarClock className="h-4 w-4 text-amber-600" />
              Next Payment Due Date
            </div>
            {financialOverview.nextPaymentDueDate ? (
              <>
                <p className="mt-2 text-xl font-bold text-slate-900">
                  {formatDate(financialOverview.nextPaymentDueDate)}
                </p>
                {financialOverview.nextPaymentCarLabel && (
                  <p className="mt-1 text-xs text-slate-500 truncate">
                    {financialOverview.nextPaymentCarLabel}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-2 text-sm font-semibold text-slate-600">
                No active billing cycle yet
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Recent Payment Status
            </div>
            <div className="mt-2">
              <StatusBadge status={financialOverview.recentPaymentStatus} size="md" />
            </div>
          </div>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-6 lg:col-span-2">
          <h3 className="text-base font-semibold text-slate-900">Monthly Payments &amp; Deductions</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            6-month overview of direct payments versus advance deductions
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyPaymentChart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="paid" name="Payments Made" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="deducted"
                  name="Advance Deductions"
                  fill="#F59E0B"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-base font-semibold text-slate-900">Listing Status Distribution</h3>
          <p className="text-xs text-slate-500 mt-0.5">Breakdown across all submitted vehicles</p>
          <div className="mt-4 h-72 w-full">
            {statusDistributionChart.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No listings yet to visualize
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDistributionChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                  >
                    {statusDistributionChart.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Listings */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Recent Vehicle Listings</h3>
            <p className="text-xs text-slate-500">Your latest vehicle submissions and drafts</p>
          </div>
          <Link
            to="/cars"
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            View All Cars
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {data.recentListings.length === 0 ? (
          <EmptyState
            title="No car listings yet"
            description="Submit your first vehicle listing to start verification and reach marketplace buyers."
            icon={CarIcon}
            action={
              <Link to="/cars/new" className="btn-primary">
                <PlusCircle className="h-4 w-4" />
                Add Your First Car
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {data.recentListings.map((car) => (
              <CarCard
                key={car._id}
                car={car}
                onActivate={handleActivateCar}
                activatingId={activatingId}
                onMarkSold={(c) => setSoldTargetCar(c)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Bottom Split: Recent Transactions & Recent Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">Recent Transactions</h3>
            <Link
              to="/transactions"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View All
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No transactions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentTransactions.map((tx) => (
                <div key={tx._id} className="flex items-center justify-between py-3 gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {tx.transactionType}
                    </p>
                    <p className="text-xs text-slate-500">
                      {tx.referenceNumber} &bull; {formatDate(tx.date)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(tx.amount)}
                    </p>
                    <StatusBadge status={tx.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">Recent Notifications</h3>
            <Link
              to="/notifications"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Notification Center
            </Link>
          </div>
          {data.recentNotifications.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">You are all caught up.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentNotifications.map((notif) => (
                <div key={notif._id} className="flex items-start gap-3 py-3">
                  <div
                    className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      notif.isRead ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-blue-600'
                    }`}
                  >
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{notif.title}</p>
                      {!notif.isRead && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">{notif.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{formatDate(notif.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <MarkSoldModal
        car={soldTargetCar}
        isOpen={Boolean(soldTargetCar)}
        onClose={() => setSoldTargetCar(null)}
        onSuccess={() => {
          void loadDashboard();
        }}
      />
    </div>
  );
};
