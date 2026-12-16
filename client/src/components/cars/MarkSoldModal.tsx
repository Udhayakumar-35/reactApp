import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { Car } from '../../types';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';
import api, { getApiErrorMessage } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/formatters';

interface ClosureSummary {
  originalAdvance: number;
  applicableDeductions: number;
  closingChargePercentage: number;
  closingChargeAmount: number;
  estimatedRefundAmount: number;
  finalStatus: string;
  soldAt: string;
}

interface MarkSoldModalProps {
  car: Car | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedCar: Car) => void;
}

export const MarkSoldModal: React.FC<MarkSoldModalProps> = ({
  car,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [closure, setClosure] = useState<ClosureSummary | null>(null);

  const handleClose = () => {
    setClosure(null);
    onClose();
  };

  const handleConfirmSold = async () => {
    if (!car || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.post<{
        success: boolean;
        message: string;
        data: { car: Car; closureSummary: ClosureSummary };
      }>(`/cars/${car._id}/sold`);

      setClosure(res.data.data.closureSummary);
      onSuccess(res.data.data.car);
      toast.success('Vehicle marked as sold! Closure statement generated.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not mark vehicle as sold.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!car) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={closure ? 'Sale Closure Summary' : 'Confirm Vehicle Sale'}
      subtitle={`${car.brand} ${car.model} (${car.registrationNumber})`}
      size="md"
    >
      {!closure ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">Confirm Sale &amp; Listing Closure</p>
              <p className="mt-1 leading-relaxed text-amber-800">
                Marking this vehicle as sold will remove it from active marketplace visibility. A
                closing charge of 3–5% of the advance applies per platform policy, and the backend
                will compute your final eligible refund.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Quoted Price</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatCurrency(car.expectedPrice)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Original Advance Paid</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatCurrency(car.financials?.advancePaidAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Current Remaining Balance</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatCurrency(car.financials?.remainingAdvanceBalance)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={handleClose} disabled={submitting} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmSold}
              disabled={submitting}
              className="btn-primary bg-emerald-600 hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Closing Sale...' : 'Confirm Vehicle Sold'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold text-emerald-900">Sale Closed Successfully</p>
              <p className="text-xs text-emerald-800">
                Closed on {formatDate(closure.soldAt)} &bull; All values supplied by backend.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-600">Final Listing Status</span>
              <StatusBadge status={closure.finalStatus} size="md" />
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-600">Original Advance Paid</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatCurrency(closure.originalAdvance)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-600">Applicable Monthly Deductions</span>
              <span className="font-semibold text-amber-700 tabular-nums">
                - {formatCurrency(closure.applicableDeductions)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-600">
                Closing Charge ({closure.closingChargePercentage}%)
              </span>
              <span className="font-semibold text-red-600 tabular-nums">
                - {formatCurrency(closure.closingChargeAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between bg-slate-50 px-4 py-3.5">
              <span className="font-semibold text-slate-900">Estimated Eligible Refund</span>
              <span className="text-lg font-bold text-emerald-600 tabular-nums">
                {formatCurrency(closure.estimatedRefundAmount)}
              </span>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={handleClose} className="btn-primary">
              Done
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
