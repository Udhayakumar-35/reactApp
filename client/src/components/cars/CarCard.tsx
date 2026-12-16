import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Gauge, MapPin, Eye, Edit, CreditCard, CheckCircle2, AlertTriangle, PlayCircle, Trash2 } from 'lucide-react';
import { Car } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';
import { formatCurrency, formatDate, formatNumber } from '../../lib/formatters';

interface CarCardProps {
  car: Car;
  onMarkSold?: (car: Car) => void;
  onActivate?: (car: Car) => void;
  onRemoveSold?: (car: Car) => void;
  activatingId?: string | null;
}

export const CarCard: React.FC<CarCardProps> = ({
  car,
  onMarkSold,
  onActivate,
  onRemoveSold,
  activatingId,
}) => {
  const imageSrc =
    car.primaryImage ||
    car.images?.find((i) => i.isPrimary)?.url ||
    car.images?.[0]?.url ||
    '';

  const canEdit = ['Draft', 'Pending Verification', 'Rejected'].includes(car.status);
  const canPayAdvance =
    !car.isDraft &&
    car.financials?.advanceStatus === 'Unpaid' &&
    ['Pending Verification', 'Active'].includes(car.status);

  return (
    <div className="card overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md">
      <div>
        <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={`${car.brand} ${car.model}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-medium text-slate-400">
              No vehicle image uploaded
            </div>
          )}
          <div className="absolute top-3 left-3">
            <StatusBadge status={car.status} size="md" />
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold text-slate-900">
                {car.brand || 'Untitled'} {car.model} {car.variant}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {car.registrationNumber || 'Reg. pending'} &bull;{' '}
                {car.manufacturingYear || 'Year N/A'}
              </p>
            </div>
            <p className="shrink-0 text-base font-bold text-blue-600 tabular-nums">
              {formatCurrency(car.expectedPrice)}
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-y-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-slate-400" />
              {formatNumber(car.kilometersDriven)} km
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDate(car.submittedAt || car.createdAt)}
            </span>
            <span className="col-span-2 inline-flex items-center gap-1.5 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{car.location || 'Location not set'}</span>
            </span>
          </div>

          {(car.financials?.lowBalanceWarning || car.financials?.expiryWarning) &&
            car.status === 'Active' && (
              <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  {car.financials.expiryWarning
                    ? 'Approaching expiry: advance balance critically low'
                    : 'Low advance balance'}
                </span>
              </div>
            )}
        </div>
      </div>

      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 flex flex-wrap items-center gap-2">
        <Link
          to={`/cars/${car._id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Eye className="h-3.5 w-3.5" />
          Details
        </Link>

        {canEdit && (
          <Link
            to={`/cars/${car._id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Edit className="h-3.5 w-3.5" />
            {car.isDraft ? 'Resume Draft' : 'Edit'}
          </Link>
        )}

        {canPayAdvance && (
          <Link
            to={`/payments?carId=${car._id}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Pay Advance
          </Link>
        )}

        {car.status === 'Pending Verification' && onActivate && (
          <button
            type="button"
            onClick={() => onActivate(car)}
            disabled={car.financials?.advanceStatus !== 'Paid' || activatingId === car._id}
            title={
              car.financials?.advanceStatus !== 'Paid'
                ? 'Pay the listing advance first to enable activation'
                : 'Proceed to Active Listing'
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            {activatingId === car._id ? 'Activating...' : 'Proceed to Active'}
          </button>
        )}

        {car.status === 'Active' && onMarkSold && (
          <button
            type="button"
            onClick={() => onMarkSold(car)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Mark Sold
          </button>
        )}

        {car.status === 'Sold' && onRemoveSold && (
          <button
            type="button"
            onClick={() => onRemoveSold(car)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove Sold
          </button>
        )}
      </div>
    </div>
  );
};
