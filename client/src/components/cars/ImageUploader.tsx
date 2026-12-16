import React, { useRef, useState } from 'react';
import { UploadCloud, Star, Trash2, RefreshCw, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { CarImage, ImageCategory } from '../../types';
import { formatFileSize } from '../../lib/formatters';

export const IMAGE_CATEGORIES: ImageCategory[] = [
  'Front',
  'Rear',
  'Left Side',
  'Right Side',
  'Interior',
  'Dashboard',
  'Engine',
  'Tyres',
  'Other',
];

export interface StagedImage {
  localId: string;
  file: File;
  previewUrl: string;
  category: ImageCategory;
  isPrimary: boolean;
}

interface ImageUploaderProps {
  existingImages: CarImage[];
  stagedImages: StagedImage[];
  onAddFiles: (files: StagedImage[]) => void;
  onRemoveStaged: (localId: string) => void;
  onUpdateStagedCategory: (localId: string, category: ImageCategory) => void;
  onSetPrimaryStaged: (localId: string) => void;
  onReplaceStaged: (localId: string, file: File) => void;
  onRemoveExisting?: (imageId: string) => Promise<void>;
  onSetPrimaryExisting?: (imageId: string) => Promise<void>;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  existingImages,
  stagedImages,
  onAddFiles,
  onRemoveStaged,
  onUpdateStagedCategory,
  onSetPrimaryStaged,
  onReplaceStaged,
  onRemoveExisting,
  onSetPrimaryExisting,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ImageCategory>('Front');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const validateAndStageFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    const errors: string[] = [];
    const validStaged: StagedImage[] = [];
    const hasAnyPrimary =
      existingImages.some((i) => i.isPrimary) || stagedImages.some((i) => i.isPrimary);

    Array.from(fileList).forEach((file, idx) => {
      if (!ALLOWED_MIME.includes(file.type)) {
        errors.push(`${file.name}: Unsupported format. Use JPG, PNG, or WebP.`);
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        errors.push(`${file.name}: File exceeds 5 MB (${formatFileSize(file.size)}).`);
        return;
      }

      validStaged.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        category: selectedCategory,
        isPrimary: !hasAnyPrimary && idx === 0,
      });
    });

    if (errors.length > 0) {
      setUploadError(errors.join(' '));
    }

    if (validStaged.length > 0) {
      onAddFiles(validStaged);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    validateAndStageFiles(e.dataTransfer.files);
  };

  const handleReplaceTrigger = (localId: string) => {
    setReplacingId(localId);
    replaceInputRef.current?.click();
  };

  const handleReplaceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && replacingId) {
      if (!ALLOWED_MIME.includes(file.type)) {
        setUploadError('Replacement file must be JPG, PNG, or WebP.');
      } else if (file.size > MAX_IMAGE_BYTES) {
        setUploadError('Replacement image must be under 5 MB.');
      } else {
        setUploadError(null);
        onReplaceStaged(replacingId, file);
      }
    }
    setReplacingId(null);
    e.target.value = '';
  };

  const totalCount = existingImages.length + stagedImages.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">
            Vehicle Photographs ({totalCount} uploaded)
          </h4>
          <p className="text-xs text-slate-500">
            Upload Front, Rear, Sides, Interior, Dashboard, Engine &amp; Tyre photos. Max 5 MB per
            image (JPG, PNG, WebP).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600">Tag next upload as:</label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as ImageCategory)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {IMAGE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category coverage pills */}
      <div className="flex flex-wrap gap-1.5">
        {IMAGE_CATEGORIES.map((cat) => {
          const covered =
            existingImages.some((i) => i.category === cat) ||
            stagedImages.some((i) => i.category === cat);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                covered
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : selectedCategory === cat
                  ? 'bg-blue-50 text-blue-700 border-blue-300'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {covered ? '✓ ' : ''}
              {cat}
            </button>
          );
        })}
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70'
            : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-slate-50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            validateAndStageFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleReplaceFile}
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-800">
          Drag and drop vehicle images here, or click to browse
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Currently tagging uploads as <span className="font-semibold">{selectedCategory}</span>{' '}
          &bull; Supports multiple selection
        </p>
      </div>

      {uploadError && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Previews */}
      {totalCount === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
          <ImageIcon className="mx-auto h-8 w-8 text-slate-300 mb-2" />
          No vehicle photos added yet. Add at least 1 photo (3+ recommended) before submitting.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {existingImages.map((img) => (
            <div
              key={img._id || img.url}
              className={`rounded-xl border overflow-hidden bg-white ${
                img.isPrimary ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'
              }`}
            >
              <div className="relative h-36 bg-slate-100">
                <img src={img.url} alt={img.category} className="h-full w-full object-cover" />
                {img.isPrimary && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <Star className="h-3 w-3 fill-current" /> Primary
                  </span>
                )}
                <span className="absolute bottom-2 left-2 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white">
                  {img.category}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50/60">
                {onSetPrimaryExisting && !img.isPrimary && img._id ? (
                  <button
                    type="button"
                    onClick={() => onSetPrimaryExisting(img._id!)}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Set Primary
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-emerald-700">Saved</span>
                )}
                {onRemoveExisting && img._id && (
                  <button
                    type="button"
                    onClick={() => onRemoveExisting(img._id!)}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Remove saved image"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {stagedImages.map((img) => (
            <div
              key={img.localId}
              className={`rounded-xl border overflow-hidden bg-white ${
                img.isPrimary ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'
              }`}
            >
              <div className="relative h-36 bg-slate-100">
                <img src={img.previewUrl} alt={img.category} className="h-full w-full object-cover" />
                {img.isPrimary && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <Star className="h-3 w-3 fill-current" /> Primary
                  </span>
                )}
                <span className="absolute top-2 right-2 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-slate-950">
                  Queued
                </span>
              </div>
              <div className="p-2.5 space-y-2">
                <select
                  value={img.category}
                  onChange={(e) =>
                    onUpdateStagedCategory(img.localId, e.target.value as ImageCategory)
                  }
                  className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-700"
                >
                  {IMAGE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-between gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onSetPrimaryStaged(img.localId)}
                    disabled={img.isPrimary}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 disabled:text-slate-400"
                  >
                    {img.isPrimary ? 'Primary' : 'Set Primary'}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleReplaceTrigger(img.localId)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Replace image"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveStaged(img.localId)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Remove image"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
