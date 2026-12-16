import React, { useState } from 'react';
import { FileText, Upload, Trash2, RefreshCw, ShieldAlert, CheckCircle2, AlertCircle } from 'lucide-react';
import { CarDocument, DocumentCategory } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';
import { formatFileSize } from '../../lib/formatters';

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
  existingDocuments: CarDocument[];
  stagedDocuments: StagedDocument[];
  onStageDocument: (category: DocumentCategory, file: File) => void;
  onRemoveStaged: (localId: string) => void;
  onRemoveExisting?: (docId: string) => Promise<void>;
}

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const ALLOWED_DOC_MIME = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({
  existingDocuments,
  stagedDocuments,
  onStageDocument,
  onRemoveStaged,
  onRemoveExisting,
}) => {
  const [docError, setDocError] = useState<string | null>(null);

  const handleFileChange = (category: DocumentCategory, fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setDocError(null);

    if (!ALLOWED_DOC_MIME.includes(file.type)) {
      setDocError(`${category}: Only PDF, JPG, or PNG files are allowed.`);
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setDocError(`${category}: Document exceeds 10 MB limit (${formatFileSize(file.size)}).`);
      return;
    }

    onStageDocument(category, file);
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
                <div className="min-w-0">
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
                      <span className="font-medium text-slate-800 truncate max-w-xs">
                        {staged.file.name}
                      </span>
                      <span className="text-slate-400">({formatFileSize(staged.file.size)})</span>
                      <StatusBadge status="Uploaded" />
                    </div>
                  )}

                  {!staged && existing && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-slate-800 truncate max-w-xs">
                        {existing.originalName}
                      </span>
                      <span className="text-slate-400">({formatFileSize(existing.size)})</span>
                      <StatusBadge status={existing.uploadStatus} />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  id={inputId}
                  type="file"
                  accept=".pdf,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    handleFileChange(slot.category, e.target.files);
                    e.target.value = '';
                  }}
                />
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
    </div>
  );
};
