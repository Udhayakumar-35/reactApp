import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Edit,
  CreditCard,
  Sparkles,
  CheckCircle2,
  AlertOctagon,
  AlertTriangle,
  FileText,
  Download,
  Lock,
  MapPin,
  Trash2,
  PlayCircle,
  Eye,
  ExternalLink,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { Car } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/ui/ErrorState';
import { ConfirmationDialog } from '../../components/ui/ConfirmationDialog';
import { Modal } from '../../components/ui/Modal';
import { MarkSoldModal } from '../../components/cars/MarkSoldModal';
import { formatCurrency, formatDate, formatFileSize, formatNumber } from '../../lib/formatters';

interface DocPreviewState {
  url: string;
  name: string;
  category: string;
  mimeType: string;
}

export const CarDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [car, setCar] = useState<Car | null>(null);
  const [activeImgUrl, setActiveImgUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [soldOpen, setSoldOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activating, setActivating] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocPreviewState | null>(null);
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

  const handleActivateListing = async () => {
    if (!car || activating) return;
    setActivating(true);
    try {
      const res = await api.post<{ success: boolean; data: { car: Car } }>(
        `/cars/${car._id}/activate`
      );
      setCar(res.data.data.car);
      toast.success('Listing is now Active! Mark as Sold is now available.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not activate listing.'));
    } finally {
      setActivating(false);
    }
  };

  const loadCar = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: { car: Car } }>(`/cars/${id}`);
      const loaded = res.data.data.car;
      setCar(loaded);
      setActiveImgUrl(
        loaded.primaryImage ||
          loaded.images?.find((i) => i.isPrimary)?.url ||
          loaded.images?.[0]?.url ||
          ''
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load vehicle details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadCar();
  }, [loadCar]);

  useEffect(() => {
    return () => {
      if (previewDoc?.url) {
        window.URL.revokeObjectURL(previewDoc.url);
      }
    };
  }, [previewDoc]);

  const closePreviewDoc = () => {
    setPreviewDoc((prev) => {
      if (prev?.url) window.URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const resolveDocMimeType = (rawType: string, name: string): string => {
    if (rawType && rawType !== 'application/octet-stream') return rawType;
    if (/\.pdf$/i.test(name)) return 'application/pdf';
    if (/\.(jpe?g)$/i.test(name)) return 'image/jpeg';
    if (/\.png$/i.test(name)) return 'image/png';
    if (/\.webp$/i.test(name)) return 'image/webp';
    return rawType || 'application/octet-stream';
  };

  const handlePreviewDocument = async (doc: { _id?: string; originalName: string; category: string; mimeType?: string }) => {
    if (!car || !doc._id) return;
    setLoadingDocId(doc._id);
    try {
      const res = await api.get<Blob>(`/cars/${car._id}/documents/${doc._id}/download`, {
        responseType: 'blob',
      });
      const mimeType = resolveDocMimeType(res.data.type || doc.mimeType || '', doc.originalName);
      const typedBlob = res.data.type === mimeType ? res.data : new Blob([res.data], { type: mimeType });
      const url = window.URL.createObjectURL(typedBlob);
      setPreviewDoc({ url, name: doc.originalName, category: doc.category, mimeType });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Document preview unavailable for this record.'));
    } finally {
      setLoadingDocId(null);
    }
  };

  const handleDownloadDocument = async (docId: string, originalName: string) => {
    if (!car) return;
    try {
      const res = await api.get<Blob>(`/cars/${car._id}/documents/${docId}/download`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', originalName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Document preview unavailable for demo record.'));
    }
  };

  const handleDeleteListing = async () => {
    if (!car || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/cars/${car._id}`);
      toast.success('Listing deleted.');
      navigate('/cars', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not delete listing.'));
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading vehicle details..." />;
  if (error || !car) return <ErrorState message={error || 'Listing not found.'} onRetry={loadCar} />;

  const canEdit = ['Draft', 'Pending Verification', 'Rejected'].includes(car.status);
  const canDelete = ['Draft', 'Rejected', 'Sold'].includes(car.status);
  const isAdvancePaid = car.financials?.advanceStatus === 'Paid';

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/cars"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">
                {car.brand} {car.model} {car.variant}
              </h2>
              <StatusBadge status={car.status} size="md" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Reg: {car.registrationNumber || 'Pending'} &bull; Submitted{' '}
              {formatDate(car.submittedAt || car.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canEdit && (
            <Link to={`/cars/${car._id}/edit`} className="btn-secondary">
              <Edit className="h-4 w-4" />
              {car.isDraft ? 'Resume Draft' : 'Edit Listing'}
            </Link>
          )}
          <Link to={`/verification?carId=${car._id}`} className="btn-secondary">
            <Sparkles className="h-4 w-4 text-blue-600" />
            AI Verification
          </Link>
          <Link to={`/payments?carId=${car._id}`} className="btn-primary">
            <CreditCard className="h-4 w-4" />
            Payments
          </Link>
          {car.status === 'Pending Verification' && (
            <button
              type="button"
              onClick={handleActivateListing}
              disabled={!isAdvancePaid || activating}
              title={
                !isAdvancePaid
                  ? 'Pay the listing advance first to enable activation'
                  : 'Proceed to Active Listing'
              }
              className="btn-primary bg-indigo-600 hover:bg-indigo-700"
            >
              <PlayCircle className="h-4 w-4" />
              {activating ? 'Activating...' : 'Proceed to Active Listing'}
            </button>
          )}
          {car.status === 'Active' && (
            <button
              type="button"
              onClick={() => setSoldOpen(true)}
              className="btn-primary bg-emerald-600 hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Mark as Sold
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="btn-danger"
              title={
                car.status === 'Sold'
                  ? 'Remove sold listing and delete all IndexedDB files'
                  : 'Delete listing'
              }
            >
              <Trash2 className="h-4 w-4" />
              {car.status === 'Sold' && <span>Remove Sold Listing</span>}
            </button>
          )}
        </div>
      </div>

      {/* Expiry / Deactivation Screen Banner */}
      {(car.status === 'Expired' || car.status === 'Suspended') && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertOctagon className="h-6 w-6 shrink-0 text-red-600 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-red-900">
                  Listing {car.status} — Not Visible to Buyers
                </h3>
                <p className="mt-1 text-sm text-red-800">
                  {car.expiryReason ||
                    'Your advance balance has been exhausted and monthly listing charges could no longer be deducted. Top up your advance balance to reactivate listing visibility.'}
                </p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs font-medium text-red-900">
                  <span>
                    Remaining Advance Balance:{' '}
                    <strong>{formatCurrency(car.financials?.remainingAdvanceBalance)}</strong>
                  </span>
                  <span>
                    Monthly Charge:{' '}
                    <strong>{formatCurrency(car.financials?.monthlyChargeAmount)}</strong>
                  </span>
                </div>
              </div>
            </div>
            <Link to={`/payments?carId=${car._id}`} className="btn-danger shrink-0">
              View Payment &amp; Reactivate Info
            </Link>
          </div>
        </div>
      )}

      {/* Rejection Notice */}
      {car.status === 'Rejected' && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-red-900">Listing Rejected</h3>
                <p className="mt-0.5 text-xs text-red-800">
                  {car.rejectionReason ||
                    'One or more vehicle details or documents require correction before approval.'}
                </p>
              </div>
            </div>
            <Link to={`/cars/${car._id}/edit`} className="btn-secondary text-xs shrink-0">
              Edit &amp; Resubmit
            </Link>
          </div>
        </div>
      )}

      {/* Sold Closure Summary Card */}
      {car.status === 'Sold' && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-indigo-950">Vehicle Sold &amp; Closed</h3>
              <p className="text-xs text-indigo-800 mt-0.5">
                Closed on {formatDate(car.financials?.soldAt)}. Refund and closing fee supplied by
                backend.
              </p>
            </div>
            <div className="flex flex-wrap gap-6 text-xs">
              <div>
                <span className="text-indigo-700 block">Original Advance</span>
                <strong className="text-sm text-indigo-950 tabular-nums">
                  {formatCurrency(car.financials?.advancePaidAmount)}
                </strong>
              </div>
              <div>
                <span className="text-indigo-700 block">
                  Closing Charge ({car.financials?.closingChargePercentage || 4}%)
                </span>
                <strong className="text-sm text-indigo-950 tabular-nums">
                  {formatCurrency(car.financials?.closingChargeAmount)}
                </strong>
              </div>
              <div>
                <span className="text-indigo-700 block">Estimated Refund</span>
                <strong className="text-sm text-emerald-700 tabular-nums">
                  {formatCurrency(car.financials?.estimatedRefundAmount)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 cols: Gallery + Specs + Condition */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card overflow-hidden">
            <div className="h-72 sm:h-96 w-full bg-slate-100">
              {activeImgUrl ? (
                <img
                  src={activeImgUrl}
                  alt={`${car.brand} ${car.model}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  No vehicle images uploaded
                </div>
              )}
            </div>
            {car.images.length > 0 && (
              <div className="flex gap-2.5 overflow-x-auto p-4 bg-slate-50 border-t border-slate-100">
                {car.images.map((img) => (
                  <button
                    key={img._id || img.url}
                    type="button"
                    onClick={() => setActiveImgUrl(img.url)}
                    className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                      activeImgUrl === img.url ? 'border-blue-600 ring-2 ring-blue-500/20' : 'border-slate-200'
                    }`}
                  >
                    <img src={img.url} alt={img.category} className="h-full w-full object-cover" />
                    <span className="absolute bottom-0 inset-x-0 bg-slate-900/70 px-1 py-0.5 text-[9px] text-white truncate">
                      {img.category}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card p-6 space-y-5">
            <h3 className="text-base font-semibold text-slate-900">Vehicle Specifications</h3>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Manufacturing Year</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{car.manufacturingYear || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Registration Year</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{car.registrationYear || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Fuel Type</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{car.fuelType || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Transmission</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{car.transmission || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Kilometres Driven</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {formatNumber(car.kilometersDriven)} km
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Previous Owners</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{car.previousOwners}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Colour</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{car.color || '—'}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Location</dt>
                <dd className="inline-flex items-center gap-1 font-semibold text-slate-900 mt-0.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {car.location || '—'}
                </dd>
              </div>
            </dl>

            <div className="border-t border-slate-100 pt-5">
              <h4 className="text-sm font-semibold text-slate-900 mb-3">Condition &amp; History</h4>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-slate-500">Engine / Exterior / Interior</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {car.condition?.engine} / {car.condition?.exterior} / {car.condition?.interior}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-slate-500">Accident History</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {car.condition?.accidentHistory}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-slate-500">Service History</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {car.condition?.serviceHistory}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-slate-500">Modifications</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {car.condition?.modifications}
                  </dd>
                </div>
              </dl>
              {car.description && (
                <p className="mt-4 text-sm text-slate-600 leading-relaxed">{car.description}</p>
              )}
            </div>
          </div>
        </div>

        {/* Right Col: Price, Financials, Private Documents */}
        <div className="space-y-6">
          <div className="card p-6 space-y-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Expected Selling Price
              </p>
              <p className="mt-1 text-3xl font-bold text-blue-600 tabular-nums">
                {formatCurrency(car.expectedPrice)}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Advance Status</span>
                <StatusBadge status={car.financials?.advanceStatus || 'Unpaid'} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">
                  Advance Required ({car.financials?.advancePercentage || 10}%)
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(car.financials?.advanceRequiredAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Remaining Balance</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(car.financials?.remainingAdvanceBalance)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Monthly Charge (1%)</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(car.financials?.monthlyChargeAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Next Due Date</span>
                <span className="font-medium text-slate-800">
                  {formatDate(car.financials?.nextPaymentDueDate)}
                </span>
              </div>
            </div>

            <Link to={`/payments?carId=${car._id}`} className="btn-primary w-full text-xs">
              <CreditCard className="h-4 w-4" />
              Open Payment Details
            </Link>
          </div>

          {/* Private Documents Vault */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900">Private Documents</h3>
              </div>
              <span className="text-[11px] font-medium text-slate-400">Seller Only</span>
            </div>

            {car.documents.length === 0 ? (
              <p className="text-xs text-slate-500">No documents uploaded for this listing.</p>
            ) : (
              <div className="space-y-2.5">
                {car.documents.map((doc) => (
                  <div
                    key={doc._id || doc.filename}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="text-xs font-semibold text-slate-800">{doc.category}</span>
                        <StatusBadge status={doc.uploadStatus} />
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-500">
                        {doc.originalName} &bull; {formatFileSize(doc.size)}
                      </p>
                    </div>
                    {doc._id && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePreviewDocument(doc)}
                          disabled={loadingDocId === doc._id}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                          title="Preview private document"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadDocument(doc._id!, doc.originalName)}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100"
                          title="Download private document"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={closePreviewDoc}
        title={previewDoc ? `${previewDoc.category} — ${previewDoc.name}` : 'Document Preview'}
        size="xl"
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span className="truncate font-medium text-slate-800">{previewDoc.name}</span>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open in Browser
                </a>
                <a
                  href={previewDoc.url}
                  download={previewDoc.name}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-2.5 py-1.5 font-medium text-white hover:bg-blue-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </div>
            </div>

            {previewDoc.mimeType.startsWith('image/') ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900/5">
                <img
                  src={previewDoc.url}
                  alt={previewDoc.name}
                  className="mx-auto max-h-[70vh] w-auto object-contain"
                />
              </div>
            ) : previewDoc.mimeType === 'application/pdf' ? (
              <div className="space-y-2">
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.name}
                  className="h-[65vh] w-full rounded-xl border border-slate-200 bg-white"
                />
                <p className="text-center text-xs text-slate-500">
                  On mobile browsers that do not render inline PDFs, tap <strong>Open in Browser</strong> or <strong>Download</strong> above.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                Inline preview is not supported for this file format. Use <strong>Open in Browser</strong> or <strong>Download</strong> above.
              </div>
            )}
          </div>
        )}
      </Modal>

      <MarkSoldModal
        car={car}
        isOpen={soldOpen}
        onClose={() => setSoldOpen(false)}
        onSuccess={(updated) => setCar(updated)}
      />

      <ConfirmationDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteListing}
        title={car.status === 'Sold' ? 'Warning: Permanently Remove Sold Car' : 'Delete Listing'}
        message={
          car.status === 'Sold'
            ? `Are you sure you want to remove "${car.brand} ${car.model} (${car.registrationNumber})" from your listings? This will permanently delete the listing, its verification report, notifications, and all uploaded photos and private documents stored in IndexedDB. This cannot be undone.`
            : 'Are you sure you want to permanently remove this listing and its uploaded IndexedDB files? This action cannot be undone.'
        }
        confirmLabel={car.status === 'Sold' ? 'Yes, Remove Permanently' : 'Delete Listing'}
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
};
