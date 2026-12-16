import React, { useState } from 'react';
import {
  FileText,
  Upload,
  Trash2,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Eye,
  ExternalLink,
} from 'lucide-react';
import { CarDocument, DocumentCategory } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';
import { Modal } from '../ui/Modal';
import { formatFileSize } from '../../lib/formatters';
import api from '../../lib/api';

export interface StagedDocument {
  localId: string;
  category: DocumentCategory;
  file: File;
}

interface DocumentSlotMeta {
  category: DocumentCategory;
  label: string;
  description: string;
  required: boolean;
}

export const DOCUMENT_SLOTS: DocumentSlotMeta[] = [
  {
    category: 'RC',
    label: 'Registration Certificate (RC)',
    description: 'Clear scan/photo of front & back of the vehicle RC.',
    required: true,
  },
  {
    category: 'Insurance',
    label: 'Insurance Certificate',
    description: 'Active comprehensive or third-party motor insurance policy.',
    required: true,
  },
  {
    category: 'PUC',
    label: 'Pollution Under Control (PUC)',
    description: 'Valid emission compliance certificate.',
    required: true,
  },
  {
    category: 'Service Records',
    label: 'Service Records',
    description: 'Authorized service invoices or maintenance booklet (optional).',
    required: false,
  },
  {
    category: 'Other',
    label: 'Other Supporting Documents',
    description: 'NOC, loan closure letter, or warranty transfer docs (optional).',
    required: false,
  },
];

interface DocumentUploaderProps {
  existingCarId?: string;
  existingDocuments: CarDocument[];
  stagedDocuments: StagedDocument[];
  onStageDocument: (category: DocumentCategory, file: File) => void;
  onRemoveStaged: (localId: string) => void;
  onRemoveExisting?: (docId: string) => Promise<void>;
}

const MAX_DOC_BYTES = 15 * 1024 * 1024;
const ALLOWED_DOC_EXT = /\.(pdf|jpe?g|png|webp|heic|heif)$/i;

function isValidDocumentFile(file: File): boolean {
  if (file.type === 'application/pdf' || file.type === 'application/x-pdf') return true;
  if (file.type && file.type.startsWith('image/')) return true;
  return ALLOWED_DOC_EXT.test(file.name);
}

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({
  existingCarId,
  existingDocuments,
  stagedDocuments,
  onStageDocument,
  onRemoveStaged,
  onRemoveExisting,
}) => {
  const [docError, setDocError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    url: string;
    name: string;
    mimeType: string;
  } | null>(null);

  const handleFileChange = (category: DocumentCategory, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDocError(null);

    if (!isValidDocumentFile(file)) {
      setDocError(`${category}: Only PDF or image files (JPG, PNG, WebP) are allowed.`);
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setDocError(`${category}: Document exceeds 15 MB limit (${formatFileSize(file.size)}).`);
      return;
    }

    onStageDocument(category, file);
  };

  const closePreview = () => {
    if (previewDoc?.url) {
      URL.revokeObjectURL(previewDoc.url);
    }
    setPreviewDoc(null);
  };

  const handlePreviewStaged = (file: File) => {
    const url = URL.createObjectURL(file);
    const mime =
      file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    setPreviewDoc({ url, name: file.name, mimeType: mime });
  };

  const handlePreviewExisting = async (doc: CarDocument) => {
    if (!existingCarId || !doc._id) return;
    try {
      const res = await api.get<Blob>(`/cars/${existingCarId}/documents/${doc._id}/download`);
      const url = URL.createObjectURL(res.data);
      setPreviewDoc({
        url,
        name: doc.originalName,
        mimeType: doc.mimeType || res.data.type || 'application/octet-stream',
      });
    } catch {
      setDocError(`Could not load preview for ${doc.originalName}.`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
        <ShieldAlert className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
        <div>
          <p className="font-semibold">Private Document Vault</p>
          <p className="mt-0.5 text-blue-800">
            Uploaded RC, Insurance, PUC, and Service Records are kept strictly private for
            verification only and are never displayed publicly on the marketplace.
          </p>
        </div>
      </div>

      {docError && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{docError}</span>
        </div>
      )}

      <div className="space-y-3">
        {DOCUMENT_SLOTS.map((slot) => {
          const existing = existingDocuments.find((d) => d.category === slot.category);
          const staged = stagedDocuments.find((d) => d.category === slot.category);
          const inputId = `doc-upload-${slot.category.replace(/\s+/g, '-')}`;

          return (
            <div
              key={slot.category}
              className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    staged || existing
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {staged || existing ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <FileText className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-semibold text-slate-900">{slot.label}</h4>
                    {slot.required ? (
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                        Required
                      </span>
                    ) : (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        Optional
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{slot.description}</p>

                  {staged && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-slate-800 truncate max-w-[200px] sm:max-w-xs">
                        {staged.file.name}
                      </span>
                      <span className="text-slate-400">({formatFileSize(staged.file.size)})</span>
                      <StatusBadge status="Uploaded" />
                    </div>
                  )}

                  {!staged && existing && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-slate-800 truncate max-w-[200px] sm:max-w-xs">
                        {existing.originalName}
                      </span>
                      <span className="text-slate-400">({formatFileSize(existing.size)})</span>
                      <StatusBadge status={existing.uploadStatus} />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  id={inputId}
                  type="file"
                  accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png"
                  className="sr-only"
                  onChange={(e) => handleFileChange(slot.category, e)}
                />

                {staged && (
                  <button
                    type="button"
                    onClick={() => handlePreviewStaged(staged.file)}
                    className="btn-secondary py-2 px-3 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                )}

                {!staged && existing && existing._id && existingCarId && (
                  <button
                    type="button"
                    onClick={() => void handlePreviewExisting(existing)}
                    className="btn-secondary py-2 px-3 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                )}

                <label
                  htmlFor={inputId}
                  className="btn-secondary cursor-pointer py-2 px-3 text-xs"
                >
                  {staged || existing ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      Replace
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" />
                      Upload File
                    </>
                  )}
                </label>

                {staged && (
                  <button
                    type="button"
                    onClick={() => onRemoveStaged(staged.localId)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    title="Remove file"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}

                {!staged && existing && existing._id && onRemoveExisting && (
                  <button
                    type="button"
                    onClick={() => onRemoveExisting(existing._id!)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    title="Remove saved document"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Document Preview Modal */}
      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={closePreview}
        title="Private Document Preview"
        subtitle={previewDoc?.name}
        size="lg"
      >
        {previewDoc && (
          <div className="space-y-4">
            {previewDoc.mimeType.startsWith('image/') ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={previewDoc.url}
                  alt={previewDoc.name}
                  className="mx-auto max-h-[60vh] w-auto object-contain"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.name}
                  className="h-[55vh] w-full rounded-xl border border-slate-200 bg-slate-50"
                />
                <p className="text-xs text-slate-500">
                  On some mobile browsers, inline PDFs open best using the Open in Browser button
                  below.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <a
                href={previewDoc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in Browser
              </a>
              <a
                href={previewDoc.url}
                download={previewDoc.name}
                className="btn-primary text-xs"
              >
                Download
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
