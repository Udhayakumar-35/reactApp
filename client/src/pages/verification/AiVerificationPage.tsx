import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Sparkles,
  FileCheck2,
  AlertTriangle,
  ShieldAlert,
  Car as CarIcon,
  DollarSign,
  Edit3,
  Info,
  PlayCircle,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { Car, DocumentCategory, FieldComparison, VerificationResult } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/ui/ErrorState';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, formatDateTime } from '../../lib/formatters';

export const AiVerificationPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCarId = searchParams.get('carId');

  const [cars, setCars] = useState<Car[]>([]);
  const [selectedCarId, setSelectedCarId] = useState<string>(queryCarId || '');
  const [selectedCar, setSelectedCar] = useState<Car | null>(null);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingResult, setLoadingResult] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [correctionTarget, setCorrectionTarget] = useState<{
    category: DocumentCategory;
    comparison: FieldComparison;
  } | null>(null);
  const [correctionValue, setCorrectionValue] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [activating, setActivating] = useState(false);

  const handleActivateFromVerification = async () => {
    if (!selectedCar || activating) return;
    setActivating(true);
    try {
      const res = await api.post<{ success: boolean; data: { car: Car } }>(
        `/cars/${selectedCar._id}/activate`
      );
      const updated = res.data.data.car;
      setSelectedCar(updated);
      setCars((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
      toast.success('Listing is now Active! You can now mark it as sold.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not activate listing.'));
    } finally {
      setActivating(false);
    }
  };

  const loadCars = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: { cars: Car[] } }>('/cars');
      const submitted = res.data.data.cars.filter((c) => !c.isDraft);
      setCars(submitted);

      if (submitted.length > 0) {
        setSelectedCarId((prev) => {
          if (queryCarId && submitted.some((c) => c._id === queryCarId)) return queryCarId;
          if (prev && submitted.some((c) => c._id === prev)) return prev;
          return submitted[0]._id;
        });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load submitted vehicles.'));
    } finally {
      setLoadingList(false);
    }
  }, [queryCarId]);

  const loadVerification = useCallback(async (carId: string) => {
    if (!carId) return;
    setLoadingResult(true);
    try {
      const res = await api.get<{
        success: boolean;
        data: { car: Car; verificationResult: VerificationResult | null };
      }>(`/cars/${carId}/verification`);
      setSelectedCar(res.data.data.car);
      setVerification(res.data.data.verificationResult);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not fetch AI verification results.'));
    } finally {
      setLoadingResult(false);
    }
  }, []);

  useEffect(() => {
    void loadCars();
  }, [loadCars]);

  useEffect(() => {
    if (selectedCarId) {
      void loadVerification(selectedCarId);
    }
  }, [selectedCarId, loadVerification]);

  const handleSelectCar = (carId: string) => {
    setSelectedCarId(carId);
    setSearchParams({ carId }, { replace: true });
  };

  const handleApplyCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCar || !correctionTarget || !correctionTarget.comparison.fieldKey) return;
    setSavingCorrection(true);
    try {
      const res = await api.patch<{
        success: boolean;
        message: string;
        data: { car: Car; verificationResult: VerificationResult | null };
      }>(`/cars/${selectedCar._id}/verification/correct`, {
        documentCategory: correctionTarget.category,
        fieldKey: correctionTarget.comparison.fieldKey,
        newValue: correctionValue,
      });
      setSelectedCar(res.data.data.car);
      setVerification(res.data.data.verificationResult);
      setCorrectionTarget(null);
      toast.success('Field corrected and queued for re-verification.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to update field.'));
    } finally {
      setSavingCorrection(false);
    }
  };

  if (loadingList) return <LoadingSpinner label="Loading AI verification center..." />;
  if (error) return <ErrorState message={error} onRetry={loadCars} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">AI Verification &amp; Condition Insights</h2>
          <p className="text-sm text-slate-500">
            Review automated document checks, image damage findings, and suggested price ranges
            supplied by the backend.
          </p>
        </div>
        {selectedCar && (
          <Link to={`/cars/${selectedCar._id}`} className="btn-secondary">
            View Full Listing
          </Link>
        )}
      </div>

      {/* Explicit AI Disclaimer */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3.5 flex items-start gap-3 text-xs text-blue-900">
        <Info className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
        <div>
          <p className="font-semibold">AI-Generated Insights Disclaimer</p>
          <p className="mt-0.5 text-blue-800">
            Document extraction, visible damage detection, and suggested selling-price ranges below
            are AI-generated suggestions from backend verification services—not guaranteed facts or
            mandatory selling prices. You remain free to set your own selling price.
          </p>
        </div>
      </div>

      {cars.length === 0 ? (
        <EmptyState
          title="No submitted vehicles to inspect"
          description="Submit a vehicle listing with photos and documents to view its AI verification report."
          icon={Sparkles}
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
            <label htmlFor="ai-car-select" className="text-sm font-semibold text-slate-800">
              Inspect Vehicle Listing:
            </label>
            <select
              id="ai-car-select"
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

          {loadingResult ? (
            <LoadingSpinner label="Fetching AI verification report..." />
          ) : !verification ? (
            <EmptyState
              title="Verification report pending"
              description="The external AI verification service has not yet posted results for this vehicle."
              icon={Sparkles}
            />
          ) : (
            <div className="space-y-6">
              {/* Overall Summary Strip */}
              <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-base font-bold text-slate-900">
                        {selectedCar?.brand} {selectedCar?.model} ({selectedCar?.registrationNumber})
                      </h3>
                      <StatusBadge status={verification.overallStatus} size="md" />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Last analyzed: {formatDateTime(verification.analyzedAt)}
                    </p>
                  </div>
                </div>
                {selectedCar && (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      to={`/cars/${selectedCar._id}/edit`}
                      className="btn-secondary text-xs py-2"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Update Vehicle Info / Docs
                    </Link>
                    {selectedCar.status === 'Pending Verification' && (
                      <button
                        type="button"
                        onClick={handleActivateFromVerification}
                        disabled={
                          selectedCar.financials?.advanceStatus !== 'Paid' || activating
                        }
                        title={
                          selectedCar.financials?.advanceStatus !== 'Paid'
                            ? 'Pay the listing advance first to enable activation'
                            : 'Proceed to Active Listing'
                        }
                        className="btn-primary bg-indigo-600 hover:bg-indigo-700 text-xs py-2"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        {activating ? 'Activating...' : 'Proceed to Active Listing'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* AI Suggested Price vs Seller Price */}
              <div className="card p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-1 max-w-xl">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-5 w-5 text-blue-600" />
                      <h3 className="text-base font-semibold text-slate-900">
                        AI Suggested Selling-Price Range
                      </h3>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        AI Suggestion Only
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {verification.suggestedPriceRange.disclaimer}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                      <p className="text-[11px] text-slate-500">AI Min</p>
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(verification.suggestedPriceRange.minPrice)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5">
                      <p className="text-[11px] text-blue-700">AI Recommended</p>
                      <p className="text-sm font-bold text-blue-700 tabular-nums">
                        {formatCurrency(verification.suggestedPriceRange.recommendedPrice)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                      <p className="text-[11px] text-slate-500">AI Max</p>
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(verification.suggestedPriceRange.maxPrice)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                      <p className="text-[11px] text-emerald-700">Your Price (Active)</p>
                      <p className="text-sm font-bold text-emerald-700 tabular-nums">
                        {formatCurrency(selectedCar?.expectedPrice)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Document Verification Section */}
              <div className="card p-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <FileCheck2 className="h-5 w-5 text-blue-600" />
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Document Upload &amp; Verification Status
                    </h3>
                    <p className="text-xs text-slate-500">
                      Verifies whether each required document has been uploaded (document contents are not inspected).
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {verification.documentResults.map((docRes) => (
                    <div
                      key={docRes.documentCategory}
                      className="rounded-xl border border-slate-200 overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-3 border-b border-slate-200">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {docRes.documentCategory}
                            </span>
                            <StatusBadge status={docRes.overallStatus} />
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            AI Classification:{' '}
                            <span className="font-medium text-slate-700">
                              {docRes.classifiedAs}
                            </span>{' '}
                            ({docRes.isCorrectDocumentType ? 'Expected document type' : 'Type check flagged'})
                          </p>
                        </div>
                        {docRes.notes && (
                          <span className="text-xs text-slate-500 max-w-md">{docRes.notes}</span>
                        )}
                      </div>

                      {docRes.comparisons.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-slate-200 text-xs">
                            <thead className="bg-white">
                              <tr>
                                <th className="px-4 py-2.5 text-left font-semibold text-slate-500">
                                  Field
                                </th>
                                <th className="px-4 py-2.5 text-left font-semibold text-slate-500">
                                  Seller Entered
                                </th>
                                <th className="px-4 py-2.5 text-left font-semibold text-slate-500">
                                  Extracted From Document
                                </th>
                                <th className="px-4 py-2.5 text-left font-semibold text-slate-500">
                                  Result
                                </th>
                                <th className="px-4 py-2.5 text-right font-semibold text-slate-500">
                                  Action
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {docRes.comparisons.map((comp) => (
                                <tr key={`${docRes.documentCategory}-${comp.fieldName}`}>
                                  <td className="px-4 py-3 font-medium text-slate-900">
                                    {comp.fieldName}
                                  </td>
                                  <td className="px-4 py-3 text-slate-700">
                                    {comp.sellerValue || '—'}
                                  </td>
                                  <td className="px-4 py-3 text-slate-700">
                                    {comp.extractedValue || '—'}
                                  </td>
                                  <td className="px-4 py-3">
                                    <StatusBadge status={comp.status} />
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    {comp.correctionPermitted &&
                                      comp.fieldKey &&
                                      ['Mismatched', 'Missing', 'Manual Review'].includes(
                                        comp.status
                                      ) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setCorrectionTarget({
                                              category: docRes.documentCategory,
                                              comparison: comp,
                                            });
                                            setCorrectionValue(comp.extractedValue || comp.sellerValue);
                                          }}
                                          className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-100"
                                        >
                                          <Edit3 className="h-3 w-3" />
                                          Correct
                                        </button>
                                      )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Vehicle Damage & Condition Analysis */}
              <div className="card p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <CarIcon className="h-5 w-5 text-blue-600" />
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        Vehicle Image Damage &amp; Condition Analysis
                      </h3>
                      <p className="text-xs text-slate-500">
                        AI visual inspection results (non-binding assessment)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800">
                      Assessment: {verification.damageResults.conditionAssessment}
                    </span>
                    <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 tabular-nums">
                      Score: {verification.damageResults.conditionScore}/100
                    </span>
                  </div>
                </div>

                {verification.damageResults.summary && (
                  <p className="text-sm text-slate-600">{verification.damageResults.summary}</p>
                )}

                {verification.damageResults.detectedIssues.length === 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-medium text-emerald-800">
                    No significant visible exterior/interior damage flagged by the image analysis.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {verification.damageResults.detectedIssues.map((issue, idx) => (
                      <div
                        key={`${issue.area}-${idx}`}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {issue.severity === 'Severe' ? (
                              <ShieldAlert className="h-4 w-4 text-red-600" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-amber-600" />
                            )}
                            <span className="text-sm font-semibold text-slate-900">
                              {issue.issueType} — {issue.area}
                            </span>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              issue.severity === 'Severe'
                                ? 'bg-red-100 text-red-700'
                                : issue.severity === 'Moderate'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {issue.severity}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{issue.description}</p>
                        <p className="text-[11px] text-slate-400">
                          AI Confidence: {Math.round(issue.confidence * 100)}%
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Field Correction Modal */}
      <Modal
        isOpen={Boolean(correctionTarget)}
        onClose={() => setCorrectionTarget(null)}
        title="Correct Submitted Field"
        subtitle={
          correctionTarget
            ? `${correctionTarget.category} — ${correctionTarget.comparison.fieldName}`
            : ''
        }
        size="sm"
      >
        {correctionTarget && (
          <form onSubmit={handleApplyCorrection} className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1">
              <p className="text-slate-500">
                Current Seller Value:{' '}
                <strong className="text-slate-800">
                  {correctionTarget.comparison.sellerValue}
                </strong>
              </p>
              <p className="text-slate-500">
                Document Extracted Value:{' '}
                <strong className="text-blue-700">
                  {correctionTarget.comparison.extractedValue}
                </strong>
              </p>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">
                Corrected Value
              </label>
              <input
                type="text"
                required
                value={correctionValue}
                onChange={(e) => setCorrectionValue(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCorrectionTarget(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={savingCorrection} className="btn-primary">
                {savingCorrection ? 'Updating...' : 'Save Correction'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
