import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link, useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CreditCard,
  Wallet,
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  Plus,
  ShieldCheck,
  AlertOctagon,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { startRazorpayTestPayment } from '../../lib/razorpay';
import { Car, Payment } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/ui/ErrorState';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, formatDate } from '../../lib/formatters';

interface PendingCheckout {
  type: 'advance' | 'monthly' | 'topup';
  amountInInr: number;
  description: string;
}

interface LayoutContext {
  refreshUnreadCount?: () => Promise<void>;
}

export const PaymentsPage: React.FC = () => {
  const outletCtx = useOutletContext<LayoutContext | null>();
  const { seller } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCarId = searchParams.get('carId');

  const [cars, setCars] = useState<Car[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paidMonthlyCarIds, setPaidMonthlyCarIds] = useState<string[]>([]);
  const [selectedCarId, setSelectedCarId] = useState<string>(queryCarId || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<string | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('5000');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{
        success: boolean;
        data: { cars: Car[]; payments: Payment[]; paidMonthlyCarIds?: string[] };
      }>('/payments');
      const fetchedCars = res.data.data.cars;
      setCars(fetchedCars);
      setPayments(res.data.data.payments);
      setPaidMonthlyCarIds(res.data.data.paidMonthlyCarIds || []);

      if (fetchedCars.length > 0) {
        setSelectedCarId((prev) => {
          if (queryCarId && fetchedCars.some((c) => c._id === queryCarId)) return queryCarId;
          if (prev && fetchedCars.some((c) => c._id === prev)) return prev;
          return fetchedCars[0]._id;
        });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load payment details.'));
    } finally {
      setLoading(false);
    }
  }, [queryCarId]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const selectedCar = cars.find((c) => c._id === selectedCarId) || null;
  const isMonthlyPaidThisMonth = selectedCar ? paidMonthlyCarIds.includes(selectedCar._id) : false;

  const handleSelectCar = (carId: string) => {
    setSelectedCarId(carId);
    setSearchParams({ carId }, { replace: true });
  };

  const finalizePayment = async (checkout: PendingCheckout, razorpayPaymentId: string) => {
    if (!selectedCar) return;
    if (checkout.type === 'advance') {
      await api.post('/payments/advance', {
        carId: selectedCar._id,
        razorpayPaymentId,
      });
      toast.success(`Advance payment confirmed (${razorpayPaymentId})`);
    } else if (checkout.type === 'monthly') {
      await api.post('/payments/monthly', {
        carId: selectedCar._id,
        razorpayPaymentId,
      });
      toast.success(`Monthly listing payment recorded (${razorpayPaymentId})`);
    } else {
      await api.post('/payments/topup', {
        carId: selectedCar._id,
        amount: checkout.amountInInr,
        razorpayPaymentId,
      });
      toast.success(`Advance balance topped up (${razorpayPaymentId})`);
      setTopUpOpen(false);
    }
    await loadPayments();
    await outletCtx?.refreshUnreadCount?.();
  };

  const recordFailedPayment = async (checkout: PendingCheckout, reason: string) => {
    if (!selectedCar) return;
    try {
      await api.post('/payments/fail', {
        carId: selectedCar._id,
        paymentType: checkout.type,
        amount: checkout.amountInInr,
        reason,
      });
      await loadPayments();
      await outletCtx?.refreshUnreadCount?.();
    } catch {
      // Ignore secondary logging error
    }
  };

  const executeRazorpayTestPayment = async (checkout: PendingCheckout) => {
    if (!selectedCar || processingAction) return;
    setProcessingAction(checkout.type);
    try {
      const paymentId = await startRazorpayTestPayment({
        amountInInr: checkout.amountInInr,
        description: checkout.description,
        sellerName: seller?.name,
        sellerEmail: seller?.email,
        sellerMobile: seller?.mobile,
      });
      await finalizePayment(checkout, paymentId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment failed.';
      if (msg.startsWith('CONFIG_ERROR:')) {
        toast.error(msg.replace('CONFIG_ERROR:', '').trim());
      } else {
        await recordFailedPayment(checkout, msg);
        setTopUpOpen(false);
      }
    } finally {
      setProcessingAction(null);
    }
  };

  const handlePayAdvance = () => {
    if (!selectedCar) return;
    void executeRazorpayTestPayment({
      type: 'advance',
      amountInInr: selectedCar.financials?.advanceRequiredAmount || 0,
      description: `Initial Advance for ${selectedCar.brand} ${selectedCar.model}`,
    });
  };

  const handlePayMonthly = () => {
    if (!selectedCar) return;
    void executeRazorpayTestPayment({
      type: 'monthly',
      amountInInr: selectedCar.financials?.monthlyChargeAmount || 0,
      description: `Monthly Listing Fee for ${selectedCar.brand} ${selectedCar.model}`,
    });
  };

  const handleTopUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCar || processingAction) return;
    const amt = Number(topUpAmount);
    if (!amt || amt < 500) {
      toast.error('Minimum top-up amount is INR 500.');
      return;
    }
    void executeRazorpayTestPayment({
      type: 'topup',
      amountInInr: amt,
      description: `Advance Top-Up for ${selectedCar.brand} ${selectedCar.model}`,
    });
  };

  const paymentColumns: Column<Payment>[] = [
    {
      key: 'ref',
      header: 'Razorpay Payment ID / Ref',
      render: (p) => <span className="font-mono text-xs font-semibold">{p.transactionReference}</span>,
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (p) => {
        const carObj = typeof p.carId === 'object' ? p.carId : null;
        return carObj ? (
          <span>
            {carObj.brand} {carObj.model}{' '}
            <span className="text-xs text-slate-400">({carObj.registrationNumber})</span>
          </span>
        ) : (
          <span>Listing</span>
        );
      },
    },
    {
      key: 'type',
      header: 'Payment Type',
      render: (p) => <span className="font-medium text-slate-800">{p.paymentType}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (p) => (
        <span className="font-semibold text-slate-900 tabular-nums">{formatCurrency(p.amount)}</span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (p) => <span>{formatDate(p.paymentDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <StatusBadge status={p.paymentStatus} />,
    },
  ];

  if (loading) return <LoadingSpinner label="Loading billing and payment status..." />;
  if (error) return <ErrorState message={error} onRetry={loadPayments} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Listing Payments &amp; Razorpay Test Mode
          </h2>
          <p className="text-sm text-slate-500">
            Manage initial 10–12% advances, monthly 1% listing charges, and balance top-ups via
            Razorpay Test Mode.
          </p>
        </div>
        <Link to="/transactions" className="btn-secondary">
          View Full Transaction Ledger
        </Link>
      </div>

      {cars.length === 0 ? (
        <EmptyState
          title="No submitted listings found"
          description="Submit a car listing first to view its advance payment requirement and monthly billing schedule."
          icon={CreditCard}
          action={
            <Link to="/cars/new" className="btn-primary">
              Add New Car
            </Link>
          }
        />
      ) : (
        <>
          {/* Vehicle Selector */}
          <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label htmlFor="payment-car-select" className="text-sm font-semibold text-slate-800">
              Select Vehicle Listing:
            </label>
            <select
              id="payment-car-select"
              value={selectedCarId}
              onChange={(e) => handleSelectCar(e.target.value)}
              className="w-full sm:w-96 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {cars.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.brand} {c.model} ({c.registrationNumber}) — {c.status}
                </option>
              ))}
            </select>
          </div>

          {selectedCar && (
            <>
              {selectedCar.status === 'Expired' && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3">
                  <AlertOctagon className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
                  <div className="text-xs text-red-900">
                    <p className="font-bold text-sm">Listing Deactivated — Advance Exhausted</p>
                    <p className="mt-1">
                      {selectedCar.expiryReason ||
                        'This listing was deactivated because the advance balance ran out. Top up your advance balance to restore eligibility.'}
                    </p>
                  </div>
                </div>
              )}

              {(selectedCar.financials?.lowBalanceWarning ||
                selectedCar.financials?.expiryWarning) &&
                selectedCar.status !== 'Expired' && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                    <div className="text-xs text-amber-900">
                      <p className="font-bold text-sm">
                        {selectedCar.financials.expiryWarning
                          ? 'Listing Approaching Expiry'
                          : 'Low Advance Balance Warning'}
                      </p>
                      <p className="mt-1">
                        Your remaining advance balance is low relative to the 1% monthly charge. Pay
                        the monthly fee directly or top up your advance balance to avoid deactivation.
                      </p>
                    </div>
                  </div>
                )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Advance Payment Card */}
                <div className="card p-6 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <CreditCard className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-slate-900">
                            Initial Listing Advance
                          </h3>
                          <p className="text-xs text-slate-500">
                            Business rule: 10–12% of quoted price
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        status={selectedCar.financials?.advanceStatus || 'Unpaid'}
                        size="md"
                      />
                    </div>

                    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 divide-y divide-slate-200/70 text-sm">
                      <div className="flex justify-between px-4 py-3">
                        <span className="text-slate-600">Quoted Car Price</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(selectedCar.expectedPrice)}
                        </span>
                      </div>
                      <div className="flex justify-between px-4 py-3">
                        <span className="text-slate-600">
                          Advance Amount ({selectedCar.financials?.advancePercentage || 10}%)
                        </span>
                        <span className="text-base font-bold text-blue-600 tabular-nums">
                          {formatCurrency(selectedCar.financials?.advanceRequiredAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between px-4 py-3">
                        <span className="text-slate-600">Payment Date</span>
                        <span className="font-medium text-slate-800">
                          {formatDate(selectedCar.financials?.advancePaidAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>
                        Launches Razorpay Test Mode Checkout directly from the frontend.
                      </span>
                    </div>

                    {selectedCar.financials?.advanceStatus === 'Unpaid' ? (
                      <button
                        type="button"
                        onClick={handlePayAdvance}
                        disabled={processingAction !== null}
                        className="btn-primary w-full"
                      >
                        <CreditCard className="h-4 w-4" />
                        {processingAction === 'advance'
                          ? 'Opening Razorpay Test Mode...'
                          : `Pay Advance via Razorpay (${formatCurrency(
                              selectedCar.financials?.advanceRequiredAmount
                            )})`}
                      </button>
                    ) : (
                      <div className="flex items-center justify-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 py-2.5 text-sm font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Advance {selectedCar.financials?.advanceStatus}
                      </div>
                    )}
                  </div>
                </div>

                {/* Monthly Charge & Balance Card */}
                <div className="card p-6 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                          <Wallet className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-slate-900">
                            Monthly Listing Charge &amp; Balance
                          </h3>
                          <p className="text-xs text-slate-500">
                            1% monthly fee &bull; Payable once per month
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        status={selectedCar.financials?.monthlyPaymentStatus || 'Not Applicable'}
                        size="md"
                      />
                    </div>

                    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 divide-y divide-slate-200/70 text-sm">
                      <div className="flex justify-between px-4 py-3">
                        <span className="text-slate-600">
                          Monthly Charge ({selectedCar.financials?.monthlyChargePercentage || 1}%)
                        </span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(selectedCar.financials?.monthlyChargeAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <CalendarClock className="h-4 w-4 text-slate-400" />
                          Next Due Date
                        </span>
                        <span className="font-medium text-slate-800">
                          {formatDate(selectedCar.financials?.nextPaymentDueDate)}
                        </span>
                      </div>
                      <div className="flex justify-between px-4 py-3">
                        <span className="text-slate-600">Advance Deductions to Date</span>
                        <span className="font-medium text-amber-700 tabular-nums">
                          {formatCurrency(selectedCar.financials?.totalDeductions)}
                        </span>
                      </div>
                      <div className="flex justify-between px-4 py-3">
                        <span className="font-semibold text-slate-800">Remaining Advance Balance</span>
                        <span className="text-base font-bold text-emerald-600 tabular-nums">
                          {formatCurrency(selectedCar.financials?.remainingAdvanceBalance)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {isMonthlyPaidThisMonth && (
                      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          Monthly listing fee for this month has already been paid. Next due{' '}
                          {formatDate(selectedCar.financials?.nextPaymentDueDate)}.
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handlePayMonthly}
                        disabled={
                          processingAction !== null ||
                          isMonthlyPaidThisMonth ||
                          selectedCar.financials?.advanceStatus !== 'Paid' ||
                          selectedCar.status === 'Sold'
                        }
                        className="btn-primary flex-1"
                      >
                        {isMonthlyPaidThisMonth
                          ? 'Paid for This Month'
                          : processingAction === 'monthly'
                          ? 'Opening Razorpay...'
                          : 'Pay Monthly Charge'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTopUpOpen(true)}
                        disabled={processingAction !== null || selectedCar.status === 'Sold'}
                        className="btn-secondary"
                      >
                        <Plus className="h-4 w-4" />
                        Top Up Advance
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Previous Payments</h3>
            {payments.length === 0 ? (
              <div className="card p-8 text-center text-sm text-slate-500">
                No payment records yet.
              </div>
            ) : (
              <DataTable data={payments} columns={paymentColumns} keyExtractor={(p) => p._id} />
            )}
          </div>
        </>
      )}

      {/* Top Up Modal */}
      <Modal
        isOpen={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        title="Top Up Advance Balance"
        subtitle={selectedCar ? `${selectedCar.brand} ${selectedCar.model}` : ''}
        size="sm"
      >
        <form onSubmit={handleTopUp} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">
              Top-Up Amount (INR)
            </label>
            <input
              type="number"
              min={500}
              step={500}
              value={topUpAmount}
              onChange={(e) => setTopUpAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <p className="text-xs text-slate-500">Minimum INR 500</p>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setTopUpOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={processingAction === 'topup'} className="btn-primary">
              {processingAction === 'topup' ? 'Opening Razorpay...' : 'Pay via Razorpay Test Mode'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
