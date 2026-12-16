import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useSearchParams, useNavigate, useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PlusCircle, Search, LayoutGrid, List, Eye, Edit, CreditCard, CheckCircle2, PlayCircle, Trash2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { Car } from '../../types';
import { CarCard } from '../../components/cars/CarCard';
import { MarkSoldModal } from '../../components/cars/MarkSoldModal';
import { ConfirmationDialog } from '../../components/ui/ConfirmationDialog';
import { DataTable, Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/ui/ErrorState';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, formatDate, formatNumber } from '../../lib/formatters';

const STATUS_TABS = [
  { key: 'All', label: 'All' },
  { key: 'Active', label: 'Active' },
  { key: 'Pending Verification', label: 'Pending' },
  { key: 'Rejected', label: 'Rejected' },
  { key: 'Expired', label: 'Expired' },
  { key: 'Suspended', label: 'Suspended' },
  { key: 'Sold', label: 'Sold' },
  { key: 'Draft', label: 'Drafts' },
];

export const MyCarsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialStatus = searchParams.get('status') || 'All';
  const [selectedStatus, setSelectedStatus] = useState(initialStatus);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const outletCtx = useOutletContext<{ refreshUnreadCount?: () => Promise<void> } | null>();
  const [soldTargetCar, setSoldTargetCar] = useState<Car | null>(null);
  const [removeTargetCar, setRemoveTargetCar] = useState<Car | null>(null);
  const [removingCar, setRemovingCar] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  const handleRemoveSoldCar = async () => {
    if (!removeTargetCar || removingCar) return;
    setRemovingCar(true);
    try {
      await api.delete(`/cars/${removeTargetCar._id}`);
      setCars((prev) => prev.filter((c) => c._id !== removeTargetCar._id));
      await outletCtx?.refreshUnreadCount?.();
      toast.success('Sold vehicle listing and all its IndexedDB media removed.');
      setRemoveTargetCar(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not remove sold listing.'));
    } finally {
      setRemovingCar(false);
    }
  };

  const handleActivateCar = async (car: Car) => {
    if (activatingId) return;
    setActivatingId(car._id);
    try {
      const res = await api.post<{ success: boolean; data: { car: Car } }>(
        `/cars/${car._id}/activate`
      );
      setCars((prev) => prev.map((c) => (c._id === car._id ? res.data.data.car : c)));
      toast.success(`${car.brand} ${car.model} is now Active! You can now test Mark as Sold.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not activate listing.'));
    } finally {
      setActivatingId(null);
    }
  };

  const loadCars = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: { cars: Car[] } }>('/cars');
      setCars(res.data.data.cars);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to fetch your vehicle listings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCars();
  }, [loadCars]);

  const handleStatusTab = (statusKey: string) => {
    setSelectedStatus(statusKey);
    if (statusKey === 'All') {
      searchParams.delete('status');
    } else {
      searchParams.set('status', statusKey);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const filteredCars = useMemo(() => {
    return cars.filter((car) => {
      const matchesStatus =
        selectedStatus === 'All' ||
        car.status === selectedStatus ||
        (selectedStatus === 'Pending' && car.status === 'Pending Verification');

      if (!matchesStatus) return false;
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      return (
        car.brand.toLowerCase().includes(q) ||
        car.model.toLowerCase().includes(q) ||
        car.variant.toLowerCase().includes(q) ||
        car.registrationNumber.toLowerCase().includes(q) ||
        car.location.toLowerCase().includes(q)
      );
    });
  }, [cars, selectedStatus, searchQuery]);

  const countsByStatus = useMemo(() => {
    const map: Record<string, number> = { All: cars.length };
    for (const tab of STATUS_TABS) {
      if (tab.key !== 'All') {
        map[tab.key] = cars.filter((c) => c.status === tab.key).length;
      }
    }
    return map;
  }, [cars]);

  const columns: Column<Car>[] = [
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (car) => (
        <div className="flex items-center gap-3">
          <div className="h-11 w-16 shrink-0 rounded-lg bg-slate-100 overflow-hidden">
            {car.primaryImage || car.images?.[0]?.url ? (
              <img
                src={car.primaryImage || car.images[0].url}
                alt={car.model}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[10px] text-slate-400">
                No img
              </div>
            )}
          </div>
          <div>
            <p className="font-semibold text-slate-900">
              {car.brand || 'Untitled'} {car.model}
            </p>
            <p className="text-xs text-slate-500">
              {car.manufacturingYear || '—'} &bull; {car.registrationNumber || 'No Reg'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Quoted Price',
      render: (car) => (
        <span className="font-semibold text-slate-900 tabular-nums">
          {formatCurrency(car.expectedPrice)}
        </span>
      ),
    },
    {
      key: 'km',
      header: 'Mileage',
      render: (car) => <span>{formatNumber(car.kilometersDriven)} km</span>,
    },
    {
      key: 'submitted',
      header: 'Submitted',
      render: (car) => <span>{formatDate(car.submittedAt || car.createdAt)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (car) => <StatusBadge status={car.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (car) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/cars/${car._id}`}
            className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            title="View details"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>
          {['Draft', 'Pending Verification', 'Rejected'].includes(car.status) && (
            <Link
              to={`/cars/${car._id}/edit`}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              title="Edit listing"
            >
              <Edit className="h-3.5 w-3.5" />
            </Link>
          )}
          <Link
            to={`/payments?carId=${car._id}`}
            className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
            title="Payment details"
          >
            <CreditCard className="h-3.5 w-3.5" />
          </Link>
          {car.status === 'Pending Verification' && (
            <button
              type="button"
              onClick={() => handleActivateCar(car)}
              disabled={car.financials?.advanceStatus !== 'Paid' || activatingId === car._id}
              className="rounded-md bg-indigo-600 px-2 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
              title={
                car.financials?.advanceStatus !== 'Paid'
                  ? 'Pay advance first to proceed to Active'
                  : 'Proceed to Active Listing'
              }
            >
              <PlayCircle className="h-3.5 w-3.5" />
            </button>
          )}
          {car.status === 'Active' && (
            <button
              type="button"
              onClick={() => setSoldTargetCar(car)}
              className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
              title="Mark as sold"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
            </button>
          )}
          {car.status === 'Sold' && (
            <button
              type="button"
              onClick={() => setRemoveTargetCar(car)}
              className="rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
              title="Remove sold listing and delete IndexedDB data"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  if (loading) return <LoadingSpinner label="Loading your vehicles..." />;
  if (error) return <ErrorState message={error} onRetry={loadCars} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">My Vehicle Listings</h2>
          <p className="text-sm text-slate-500">
            Manage active listings, resume drafts, update documents, and close sales.
          </p>
        </div>
        <Link to="/cars/new" className="btn-primary">
          <PlusCircle className="h-4 w-4" />
          Add New Car
        </Link>
      </div>

      {/* Filters + Search + View Toggle */}
      <div className="card p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const active = selectedStatus === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleStatusTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {countsByStatus[tab.key] || 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by brand, model, reg number, or city..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'grid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>
        </div>
      </div>

      {/* Listings */}
      {filteredCars.length === 0 ? (
        <EmptyState
          title="No matching listings found"
          description={
            cars.length === 0
              ? 'You have not added any vehicles yet. Create your first listing to get started.'
              : 'Try changing the status filter or clearing your search query.'
          }
          action={
            cars.length === 0 ? (
              <Link to="/cars/new" className="btn-primary">
                <PlusCircle className="h-4 w-4" />
                Add New Car
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleStatusTab('All');
                  setSearchQuery('');
                }}
                className="btn-secondary"
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredCars.map((car) => (
            <CarCard
              key={car._id}
              car={car}
              onActivate={handleActivateCar}
              activatingId={activatingId}
              onMarkSold={(c) => setSoldTargetCar(c)}
              onRemoveSold={(c) => setRemoveTargetCar(c)}
            />
          ))}
        </div>
      ) : (
        <DataTable
          data={filteredCars}
          columns={columns}
          keyExtractor={(c) => c._id}
          onRowClick={(c) => navigate(`/cars/${c._id}`)}
        />
      )}

      <MarkSoldModal
        car={soldTargetCar}
        isOpen={Boolean(soldTargetCar)}
        onClose={() => setSoldTargetCar(null)}
        onSuccess={(updatedCar) => {
          setCars((prev) => prev.map((c) => (c._id === updatedCar._id ? updatedCar : c)));
        }}
      />

      <ConfirmationDialog
        isOpen={Boolean(removeTargetCar)}
        onClose={() => setRemoveTargetCar(null)}
        onConfirm={handleRemoveSoldCar}
        title="Warning: Permanently Remove Sold Car"
        message={
          removeTargetCar
            ? `Are you sure you want to remove "${removeTargetCar.brand} ${removeTargetCar.model} (${removeTargetCar.registrationNumber})" from your listings? This will permanently delete the listing, its verification report, notifications, and all uploaded photos and private documents stored in IndexedDB. This cannot be undone.`
            : ''
        }
        confirmLabel="Yes, Remove Permanently"
        variant="danger"
        isLoading={removingCar}
      />
    </div>
  );
};
