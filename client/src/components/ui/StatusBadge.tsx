import React from 'react';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const STATUS_STYLES: Record<string, string> = {
  // Green - Active / Approved / Verified / Completed / Matched
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Processed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Matched: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Up to Date': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Uploaded: 'bg-blue-50 text-blue-700 border-blue-200',

  // Yellow / Orange - Pending / Warning / Manual Review
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'Pending Verification': 'bg-amber-50 text-amber-700 border-amber-200',
  'Due Soon': 'bg-amber-50 text-amber-700 border-amber-200',
  'Partially Paid': 'bg-amber-50 text-amber-700 border-amber-200',
  'Manual Review': 'bg-amber-50 text-amber-700 border-amber-200',
  'Needs Correction': 'bg-amber-50 text-amber-700 border-amber-200',
  'Deducted from Advance': 'bg-orange-50 text-orange-700 border-orange-200',
  Deducted: 'bg-orange-50 text-orange-700 border-orange-200',
  'Unable to Verify': 'bg-amber-50 text-amber-700 border-amber-200',

  // Red - Rejected / Expired / Failed / Mismatched
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Expired: 'bg-red-50 text-red-700 border-red-200',
  Suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  Unpaid: 'bg-red-50 text-red-700 border-red-200',
  Failed: 'bg-red-50 text-red-700 border-red-200',
  Overdue: 'bg-red-50 text-red-700 border-red-200',
  Mismatched: 'bg-red-50 text-red-700 border-red-200',
  Missing: 'bg-red-50 text-red-700 border-red-200',

  // Blue / Indigo / Neutral - Sold / Draft / Refunded
  Sold: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Refunded: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  'Not Applicable': 'bg-slate-100 text-slate-600 border-slate-200',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'sm' }) => {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const sizeClass = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${sizeClass} ${style}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {status}
    </span>
  );
};
