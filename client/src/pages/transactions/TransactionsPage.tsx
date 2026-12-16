import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Receipt, Printer, Filter } from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { Transaction } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/ui/ErrorState';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, formatDateTime } from '../../lib/formatters';

const TX_TYPES = [
  'All',
  'Initial Advance',
  'Monthly Payment',
  'Advance Deduction',
  'Additional Payment',
  'Closing Charge',
  'Refund',
];

export const TransactionsPage: React.FC = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState('All');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: { transactions: Transaction[] } }>(
        '/transactions'
      );
      setTransactions(res.data.data.transactions);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load transaction history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const filtered = useMemo(() => {
    if (typeFilter === 'All') return transactions;
    return transactions.filter((tx) => tx.transactionType === typeFilter);
  }, [transactions, typeFilter]);

  const columns: Column<Transaction>[] = [
    {
      key: 'id',
      header: 'Reference No.',
      render: (tx) => (
        <span className="font-mono text-xs font-semibold text-slate-900">{tx.referenceNumber}</span>
      ),
    },
    {
      key: 'type',
      header: 'Transaction Type',
      render: (tx) => <span className="font-medium text-slate-800">{tx.transactionType}</span>,
    },
    {
      key: 'car',
      header: 'Vehicle',
      render: (tx) => {
        const carObj = typeof tx.carId === 'object' ? tx.carId : null;
        return carObj ? (
          <span>
            {carObj.brand} {carObj.model}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        );
      },
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (tx) => (
        <span
          className={`font-semibold tabular-nums ${
            tx.transactionType === 'Refund'
              ? 'text-emerald-600'
              : tx.transactionType === 'Advance Deduction' || tx.transactionType === 'Closing Charge'
              ? 'text-amber-700'
              : 'text-slate-900'
          }`}
        >
          {tx.transactionType === 'Refund' ? '+' : ''}
          {formatCurrency(tx.amount)}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (tx) => <span className="text-xs text-slate-600">{formatDateTime(tx.date)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (tx) => <StatusBadge status={tx.status} />,
    },
    {
      key: 'receipt',
      header: 'Receipt',
      render: (tx) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedTx(tx);
          }}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
        >
          <Receipt className="h-3.5 w-3.5" />
          Receipt
        </button>
      ),
    },
  ];

  if (loading) return <LoadingSpinner label="Loading transaction history..." />;
  if (error) return <ErrorState message={error} onRetry={loadTransactions} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Transaction History &amp; Receipts</h2>
          <p className="text-sm text-slate-500">
            Complete ledger of advance payments, monthly fees, deductions, closing charges, and
            refunds.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1">
          <Filter className="h-3.5 w-3.5" /> Filter:
        </span>
        {TX_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              typeFilter === t
                ? 'bg-navy-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="Transactions will appear here once you pay a listing advance or monthly charge."
          icon={Receipt}
        />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          keyExtractor={(tx) => tx._id}
          onRowClick={(tx) => setSelectedTx(tx)}
        />
      )}

      {/* Transaction Detail & Receipt Modal */}
      <Modal
        isOpen={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Transaction Receipt"
        subtitle={selectedTx ? `Reference: ${selectedTx.referenceNumber}` : ''}
        size="md"
      >
        {selectedTx && (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs text-slate-500">AutoVault Seller Portal</p>
                  <p className="font-bold text-slate-900">Official Seller Ledger Receipt</p>
                </div>
                <StatusBadge status={selectedTx.status} size="md" />
              </div>

              <div className="flex justify-between">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono text-xs text-slate-800">{selectedTx._id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reference Number</span>
                <span className="font-mono font-semibold text-slate-900">
                  {selectedTx.referenceNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction Type</span>
                <span className="font-semibold text-slate-900">{selectedTx.transactionType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date &amp; Time</span>
                <span className="text-slate-800">{formatDateTime(selectedTx.date)}</span>
              </div>
              {typeof selectedTx.carId === 'object' && selectedTx.carId && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Vehicle</span>
                  <span className="font-medium text-slate-900">
                    {selectedTx.carId.brand} {selectedTx.carId.model} (
                    {selectedTx.carId.registrationNumber})
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-3">
                <span className="font-semibold text-slate-900">Amount</span>
                <span className="text-xl font-bold text-blue-600 tabular-nums">
                  {formatCurrency(selectedTx.amount)}
                </span>
              </div>
              {selectedTx.description && (
                <p className="text-xs text-slate-500 pt-1">{selectedTx.description}</p>
              )}
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary"
              >
                <Printer className="h-4 w-4" />
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
