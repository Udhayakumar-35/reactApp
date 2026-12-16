import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  Star,
  Trash2,
  RefreshCw,
  AlertCircle,
  Image as ImageIcon,
  ZoomIn,
} from 'lucide-react';
import { CarImage, ImageCategory } from '../../types';
import { formatFileSize } from '../../lib/formatters';
import { Modal } from '../ui/Modal';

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

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i;

function isValidImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return ALLOWED_IMAGE_EXT.test(file.name);
}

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
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ImageCategory>('Front');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<{ url: string; title: string } | null>(null);

  const validateAndStageFiles = (pickedFiles: File[]) => {
    if (pickedFiles.length === 0) return;
    setUploadError(null);

    const errors: string[] = [];
    const validStaged: StagedImage[] = [];
    const hasAnyPrimary =
      existingImages.some((i) => i.isPrimary) || stagedImages.some((i) => i.isPrimary);

    pickedFiles.forEach((file, idx) => {
      if (!isValidImageFile(file)) {
        errors.push(`${file.name}: Unsupported format. Use JPG, PNG, WebP, or mobile camera photos.`);
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        errors.push(`${file.name}: File exceeds 15 MB (${formatFileSize(file.size)}).`);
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

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
    validateAndStageFiles(files);
  };

  const handleReplaceTrigger = (localId: string) => {
    setReplacingId(localId);
    replaceInputRef.current?.click();
  };

  const handleReplaceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file && replacingId) {
      if (!isValidImageFile(file)) {
        setUploadError('Replacement file must be a valid image (JPG, PNG, WebP).');
      } else if (file.size > MAX_IMAGE_BYTES) {
        setUploadError('Replacement image must be under 15 MB.');
      } else {
        setUploadError(null);
        onReplaceStaged(replacingId, file);
      }
    }
    setReplacingId(null);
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
            Upload Front, Rear, Sides, Interior, Dashboard, Engine &amp; Tyre photos. Max 15 MB per
            image.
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

      {/* Native label dropzone for reliable mobile & desktop tapping */}
      <label
        htmlFor="car-image-upload-input"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`block cursor-pointer rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70'
            : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-slate-50'
        }`}
      >
        <input
          id="car-image-upload-input"
          type="file"
          multiple
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const files = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = '';
            validateAndStageFiles(files);
          }}
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-800">
          Tap to select vehicle photos, or drag and drop here
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Tagging as <span className="font-semibold">{selectedCategory}</span> &bull; Supports
          multiple selection &amp; camera photos
        </p>
      </label>

      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleReplaceFile}
      />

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
              <button
                type="button"
                onClick={() => setPreviewItem({ url: img.url, title: `${img.category} Photo` })}
                className="relative block h-40 w-full bg-slate-100 group text-left"
              >
                <img src={img.url} alt={img.category} className="h-full w-full object-cover" />
                <span className="absolute top-2 right-2 rounded-md bg-slate-900/70 p-1 text-white opacity-90 group-hover:opacity-100">
                  <ZoomIn className="h-3.5 w-3.5" />
                </span>
                {img.isPrimary && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <Star className="h-3 w-3 fill-current" /> Primary
                  </span>
                )}
                <span className="absolute bottom-2 left-2 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white">
                  {img.category}
                </span>
              </button>
              <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50/60">
                {onSetPrimaryExisting && !img.isPrimary && img._id ? (
                  <button
                    type="button"
                    onClick={() => onSetPrimaryExisting(img._id!)}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Set Primary
                  </button>
                ) : (
                  <span className="text-xs font-medium text-emerald-700">Saved</span>
                )}
                {onRemoveExisting && img._id && (
                  <button
                    type="button"
                    onClick={() => onRemoveExisting(img._id!)}
                    className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    title="Remove saved image"
                  >
                    <Trash2 className="h-4 w-4" />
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
              <button
                type="button"
                onClick={() =>
                  setPreviewItem({ url: img.previewUrl, title: `${img.category} Photo` })
                }
                className="relative block h-40 w-full bg-slate-100 group text-left"
              >
                <img src={img.previewUrl} alt={img.category} className="h-full w-full object-cover" />
                {img.isPrimary && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <Star className="h-3 w-3 fill-current" /> Primary
                  </span>
                )}
                <span className="absolute top-2 right-2 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-slate-950">
                  Queued
                </span>
              </button>
              <div className="p-2.5 space-y-2">
                <select
                  value={img.category}
                  onChange={(e) =>
                    onUpdateStagedCategory(img.localId, e.target.value as ImageCategory)
                  }
                  className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs text-slate-700"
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
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:text-slate-400"
                  >
                    {img.isPrimary ? 'Primary' : 'Set Primary'}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleReplaceTrigger(img.localId)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                      title="Replace image"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveStaged(img.localId)}
                      className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                      title="Remove image"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full Photo Preview Modal */}
      <Modal
        isOpen={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title || 'Vehicle Photo Preview'}
        size="lg"
      >
        {previewItem && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950/5">
              <img
                src={previewItem.url}
                alt={previewItem.title}
                className="mx-auto max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="btn-primary text-xs"
              >
                Close Preview
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
