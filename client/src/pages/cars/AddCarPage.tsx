import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import {
  ChevronLeft,
  ChevronRight,
  Save,
  Send,
  CheckCircle2,
  Edit3,
  Star,
  FileText,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { Car, DocumentCategory, ImageCategory } from '../../types';
import { FormInput } from '../../components/ui/FormInput';
import { FormSelect } from '../../components/ui/FormSelect';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ImageUploader, StagedImage } from '../../components/cars/ImageUploader';
import { DocumentUploader, StagedDocument } from '../../components/cars/DocumentUploader';
import { formatCurrency, formatNumber } from '../../lib/formatters';

const currentYear = new Date().getFullYear();

const carFormSchema = z.object({
  brand: z.string().trim().min(2, 'Brand is required'),
  model: z.string().trim().min(1, 'Model is required'),
  variant: z.string().trim().min(1, 'Variant is required'),
  manufacturingYear: z.coerce
    .number({ invalid_type_error: 'Enter a valid year' })
    .min(1990, 'Year must be 1990 or newer')
    .max(currentYear, `Cannot exceed ${currentYear}`),
  registrationYear: z.coerce
    .number({ invalid_type_error: 'Enter a valid year' })
    .min(1990, 'Year must be 1990 or newer')
    .max(currentYear, `Cannot exceed ${currentYear}`),
  fuelType: z.string().min(1, 'Fuel type is required'),
  transmission: z.string().min(1, 'Transmission is required'),
  kilometersDriven: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
    z
      .number({
        required_error: 'Kilometres driven is required',
        invalid_type_error: 'Enter kilometres driven',
      })
      .min(0, 'Cannot be negative')
  ),
  previousOwners: z.coerce
    .number({ invalid_type_error: 'Enter number of previous owners' })
    .min(1, 'Must be at least 1')
    .max(10, 'Maximum 10'),
  color: z.string().trim().min(2, 'Colour is required'),
  registrationNumber: z
    .string()
    .trim()
    .min(4, 'Registration number is required')
    .max(20, 'Registration number too long'),
  engineCondition: z.string().min(1, 'Engine condition is required'),
  exteriorCondition: z.string().min(1, 'Exterior condition is required'),
  interiorCondition: z.string().min(1, 'Interior condition is required'),
  accidentHistory: z.string().min(1, 'Accident history is required'),
  serviceHistory: z.string().min(1, 'Service history is required'),
  modifications: z.string().trim().min(1, 'Specify modifications or "None"'),
  description: z.string().trim().min(15, 'Provide at least 15 characters describing the vehicle'),
  expectedPrice: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
    z
      .number({
        required_error: 'Expected selling price is required',
        invalid_type_error: 'Enter selling price',
      })
      .min(25000, 'Expected selling price must be at least INR 25,000')
  ),
  location: z.string().trim().min(3, 'Vehicle location is required'),
});

type CarFormValues = z.infer<typeof carFormSchema>;

const STEPS = [
  { id: 1, title: 'Basic Details', fields: ['brand', 'model', 'variant', 'manufacturingYear', 'registrationYear'] },
  {
    id: 2,
    title: 'Specifications',
    fields: ['fuelType', 'transmission', 'kilometersDriven', 'previousOwners', 'color', 'registrationNumber'],
  },
  {
    id: 3,
    title: 'Condition',
    fields: [
      'engineCondition',
      'exteriorCondition',
      'interiorCondition',
      'accidentHistory',
      'serviceHistory',
      'modifications',
      'description',
    ],
  },
  { id: 4, title: 'Price & Location', fields: ['expectedPrice', 'location'] },
  { id: 5, title: 'Vehicle Photos', fields: [] },
  { id: 6, title: 'Documents', fields: [] },
  { id: 7, title: 'Preview & Submit', fields: [] },
] as const;

export const AddCarPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const [loadingCar, setLoadingCar] = useState(isEditMode);
  const [existingCar, setExistingCar] = useState<Car | null>(null);
  const [stagedImages, setStagedImages] = useState<StagedImage[]>([]);
  const [stagedDocs, setStagedDocs] = useState<StagedDocument[]>([]);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmittingListing, setIsSubmittingListing] = useState(false);
  const [submittedCar, setSubmittedCar] = useState<Car | null>(null);
  const [activatingSubmitted, setActivatingSubmitted] = useState(false);

  const handleActivateSubmitted = async () => {
    if (!submittedCar || activatingSubmitted) return;
    setActivatingSubmitted(true);
    try {
      const res = await api.post<{ success: boolean; data: { car: Car } }>(
        `/cars/${submittedCar._id}/activate`
      );
      setSubmittedCar(res.data.data.car);
      toast.success('Listing is now Active! You can test Mark as Sold from details or My Cars.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not activate listing.'));
    } finally {
      setActivatingSubmitted(false);
    }
  };

  const {
    register,
    getValues,
    trigger,
    reset,
    watch,
    formState: { errors },
  } = useForm<CarFormValues>({
    resolver: zodResolver(carFormSchema),
    defaultValues: {
      brand: '',
      model: '',
      variant: '',
      manufacturingYear: currentYear - 3,
      registrationYear: currentYear - 3,
      fuelType: '',
      transmission: '',
      kilometersDriven: undefined,
      previousOwners: 1,
      color: '',
      registrationNumber: '',
      engineCondition: 'Good',
      exteriorCondition: 'Good',
      interiorCondition: 'Good',
      accidentHistory: 'No Accidents',
      serviceHistory: 'Complete Authorized Service History',
      modifications: 'None',
      description: '',
      expectedPrice: undefined,
      location: '',
    },
  });

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      try {
        const res = await api.get<{ success: boolean; data: { car: Car } }>(`/cars/${id}`);
        if (!active) return;
        const c = res.data.data.car;
        setExistingCar(c);
        reset({
          brand: c.brand || '',
          model: c.model || '',
          variant: c.variant || '',
          manufacturingYear: c.manufacturingYear || currentYear - 3,
          registrationYear: c.registrationYear || currentYear - 3,
          fuelType: c.fuelType || '',
          transmission: c.transmission || '',
          kilometersDriven: c.kilometersDriven > 0 ? c.kilometersDriven : undefined,
          previousOwners: c.previousOwners || 1,
          color: c.color || '',
          registrationNumber: c.registrationNumber || '',
          engineCondition: c.condition?.engine || 'Good',
          exteriorCondition: c.condition?.exterior || 'Good',
          interiorCondition: c.condition?.interior || 'Good',
          accidentHistory: c.condition?.accidentHistory || 'No Accidents',
          serviceHistory: c.condition?.serviceHistory || 'Complete Authorized Service History',
          modifications: c.condition?.modifications || 'None',
          description: c.description || '',
          expectedPrice: c.expectedPrice > 0 ? c.expectedPrice : undefined,
          location: c.location || '',
        });
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Could not load listing for editing.'));
        navigate('/cars');
      } finally {
        if (active) setLoadingCar(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, navigate, reset]);

  const formSnapshot = watch();

  const buildCarPayload = (values: CarFormValues, asDraft: boolean) => ({
    brand: values.brand,
    model: values.model,
    variant: values.variant,
    manufacturingYear: Number(values.manufacturingYear) || undefined,
    registrationYear: Number(values.registrationYear) || undefined,
    fuelType: values.fuelType,
    transmission: values.transmission,
    kilometersDriven: Number(values.kilometersDriven) || 0,
    previousOwners: Number(values.previousOwners) || 1,
    color: values.color,
    registrationNumber: values.registrationNumber,
    expectedPrice: Number(values.expectedPrice) || 0,
    location: values.location,
    condition: {
      engine: values.engineCondition,
      exterior: values.exteriorCondition,
      interior: values.interiorCondition,
      accidentHistory: values.accidentHistory,
      serviceHistory: values.serviceHistory,
      modifications: values.modifications,
    },
    description: values.description,
    isDraft: asDraft,
  });

  const uploadStagedMedia = async (carId: string) => {
    let latestCar: Car | null = null;

    if (stagedImages.length > 0) {
      const formData = new FormData();
      const categories: ImageCategory[] = [];
      let primaryIdx = -1;
      stagedImages.forEach((img, idx) => {
        formData.append('images', img.file);
        categories.push(img.category);
        if (img.isPrimary) primaryIdx = idx;
      });
      formData.append('categories', JSON.stringify(categories));
      if (primaryIdx >= 0) {
        formData.append('primaryIndex', String(primaryIdx));
      }
      const imgRes = await api.post<{ success: boolean; data: { car: Car } }>(
        `/cars/${carId}/images`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      latestCar = imgRes.data.data.car;
      setStagedImages([]);
    }

    if (stagedDocs.length > 0) {
      const docForm = new FormData();
      const categories: DocumentCategory[] = [];
      stagedDocs.forEach((doc) => {
        docForm.append('documents', doc.file);
        categories.push(doc.category);
      });
      docForm.append('categories', JSON.stringify(categories));
      const docRes = await api.post<{ success: boolean; data: { car: Car } }>(
        `/cars/${carId}/documents`,
        docForm,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      latestCar = docRes.data.data.car;
      setStagedDocs([]);
    }

    if (latestCar) {
      setExistingCar(latestCar);
    }
    return latestCar;
  };

  const handleSaveDraft = async () => {
    if (isSavingDraft || isSubmittingListing) return;
    setIsSavingDraft(true);
    try {
      const values = getValues();
      const payload = buildCarPayload(values, true);

      let savedCar: Car;
      if (existingCar?._id) {
        const res = await api.put<{ success: boolean; data: { car: Car } }>(
          `/cars/${existingCar._id}`,
          payload
        );
        savedCar = res.data.data.car;
      } else {
        const res = await api.post<{ success: boolean; data: { car: Car } }>('/cars', payload);
        savedCar = res.data.data.car;
      }

      setExistingCar(savedCar);
      const updatedAfterMedia = await uploadStagedMedia(savedCar._id);
      setExistingCar(updatedAfterMedia || savedCar);
      toast.success('Draft saved! You can continue editing anytime from My Cars.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save draft.'));
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleNext = async () => {
    const stepConfig = STEPS[currentStep - 1];
    if (stepConfig.fields.length > 0) {
      const valid = await trigger(stepConfig.fields as unknown as (keyof CarFormValues)[]);
      if (!valid) return;
    }

    if (currentStep === 5) {
      const totalImgs = (existingCar?.images?.length || 0) + stagedImages.length;
      if (totalImgs === 0) {
        toast.error('Please upload at least 1 vehicle photograph before continuing.');
        return;
      }
    }

    if (currentStep === 6) {
      const allDocCats = new Set([
        ...(existingCar?.documents || []).map((d) => d.category),
        ...stagedDocs.map((d) => d.category),
      ]);
      const missingReq = (['RC', 'Insurance', 'PUC'] as DocumentCategory[]).filter(
        (cat) => !allDocCats.has(cat)
      );
      if (missingReq.length > 0) {
        toast.error(`Please upload required document(s): ${missingReq.join(', ')}`);
        return;
      }
    }

    setCurrentStep((prev) => Math.min(STEPS.length, prev + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinalSubmit = async () => {
    if (isSubmittingListing || isSavingDraft) return;
    const isValid = await trigger();
    if (!isValid) {
      toast.error('Please complete all required vehicle details before submitting.');
      return;
    }

    const totalImgs = (existingCar?.images?.length || 0) + stagedImages.length;
    if (totalImgs === 0) {
      toast.error('Please upload at least one vehicle photo.');
      setCurrentStep(5);
      return;
    }

    setIsSubmittingListing(true);
    try {
      const values = getValues();
      const payload = buildCarPayload(values, false);

      let carRecord: Car;
      if (existingCar?._id) {
        const res = await api.put<{ success: boolean; data: { car: Car } }>(
          `/cars/${existingCar._id}`,
          { ...payload, resubmit: existingCar.status === 'Rejected' }
        );
        carRecord = res.data.data.car;
      } else {
        const res = await api.post<{ success: boolean; data: { car: Car } }>('/cars', payload);
        carRecord = res.data.data.car;
      }

      const afterMedia = await uploadStagedMedia(carRecord._id);
      const finalRecord = afterMedia || carRecord;
      setSubmittedCar(finalRecord);
      toast.success('Vehicle listing submitted successfully!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to submit vehicle listing.'));
    } finally {
      setIsSubmittingListing(false);
    }
  };

  if (loadingCar) return <LoadingSpinner label="Loading listing editor..." />;

  if (submittedCar) {
    return (
      <div className="card mx-auto max-w-2xl p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-2xl font-bold text-slate-900">Listing Submitted Successfully</h2>
        <p className="mt-2 text-sm text-slate-600">
          Your <span className="font-semibold">{submittedCar.brand} {submittedCar.model}</span>{' '}
          ({submittedCar.registrationNumber}) has been submitted for verification.
        </p>

        <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm">
          <span className="text-slate-500">Current Listing Status:</span>
          <StatusBadge status={submittedCar.status} size="md" />
        </div>

        <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-left text-xs text-blue-900">
          <p className="font-semibold">Next Step: Listing Advance &amp; Verification</p>
          <p className="mt-1 text-blue-800">
            Backend-calculated advance required:{' '}
            <span className="font-bold">
              {formatCurrency(submittedCar.financials?.advanceRequiredAmount)}
            </span>{' '}
            ({submittedCar.financials?.advancePercentage || 10}% of quoted price). You can pay the
            listing advance or track AI document verification from your listing page.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {submittedCar.status === 'Pending Verification' && (
            <button
              type="button"
              onClick={handleActivateSubmitted}
              disabled={submittedCar.financials?.advanceStatus !== 'Paid' || activatingSubmitted}
              title={
                submittedCar.financials?.advanceStatus !== 'Paid'
                  ? 'Pay the listing advance first to enable activation'
                  : 'Proceed to Active Listing'
              }
              className="btn-primary bg-indigo-600 hover:bg-indigo-700"
            >
              {activatingSubmitted ? 'Activating...' : 'Proceed to Active Listing'}
            </button>
          )}
          <Link to={`/payments?carId=${submittedCar._id}`} className="btn-primary">
            Proceed to Advance Payment
          </Link>
          <Link to={`/cars/${submittedCar._id}`} className="btn-secondary">
            View Listing Details
          </Link>
          <Link to="/cars" className="btn-secondary">
            Go to My Cars
          </Link>
        </div>
        {submittedCar.status === 'Pending Verification' &&
          submittedCar.financials?.advanceStatus !== 'Paid' && (
            <p className="mt-3 text-xs text-slate-500">
              Note: <strong>Proceed to Active Listing</strong> will be enabled once the initial
              listing advance is paid.
            </p>
          )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {isEditMode ? 'Edit Vehicle Listing' : 'Add New Car for Sale'}
          </h2>
          <p className="text-sm text-slate-500">
            Step {currentStep} of {STEPS.length}: {STEPS[currentStep - 1].title}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveDraft}
          disabled={isSavingDraft || isSubmittingListing}
          className="btn-secondary"
        >
          <Save className="h-4 w-4" />
          {isSavingDraft ? 'Saving Draft...' : 'Save as Draft'}
        </button>
      </div>

      {/* Progress Stepper */}
      <div className="card p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[640px] gap-2">
          {STEPS.map((step, idx) => {
            const isCompleted = currentStep > step.id;
            const isActive = currentStep === step.id;
            return (
              <React.Fragment key={step.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (step.id < currentStep) setCurrentStep(step.id);
                  }}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : isCompleted
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'text-slate-400 cursor-default'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isCompleted ? '✓' : step.id}
                  </span>
                  <span className="whitespace-nowrap">{step.title}</span>
                </button>
                {idx < STEPS.length - 1 && <div className="h-px flex-1 bg-slate-200" />}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div className="card p-6 sm:p-8">
        {currentStep === 1 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Basic Vehicle Details</h3>
              <p className="text-xs text-slate-500">Enter make, model, variant, and year details.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormInput
                label="Brand / Make"
                placeholder="e.g. Hyundai, Honda, Maruti Suzuki"
                required
                error={errors.brand?.message}
                {...register('brand')}
              />
              <FormInput
                label="Model"
                placeholder="e.g. Creta, City, Swift"
                required
                error={errors.model?.message}
                {...register('model')}
              />
              <FormInput
                label="Variant"
                placeholder="e.g. SX (O) Turbo, VX CVT"
                required
                error={errors.variant?.message}
                {...register('variant')}
              />
              <FormInput
                label="Manufacturing Year"
                type="number"
                required
                error={errors.manufacturingYear?.message}
                {...register('manufacturingYear')}
              />
              <FormInput
                label="Registration Year"
                type="number"
                required
                error={errors.registrationYear?.message}
                {...register('registrationYear')}
              />
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Vehicle Specifications</h3>
              <p className="text-xs text-slate-500">Mechanical, mileage, and registration details.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormSelect
                label="Fuel Type"
                required
                error={errors.fuelType?.message}
                options={[
                  { label: 'Petrol', value: 'Petrol' },
                  { label: 'Diesel', value: 'Diesel' },
                  { label: 'Electric', value: 'Electric' },
                  { label: 'Hybrid', value: 'Hybrid' },
                  { label: 'CNG', value: 'CNG' },
                ]}
                {...register('fuelType')}
              />
              <FormSelect
                label="Transmission"
                required
                error={errors.transmission?.message}
                options={[
                  { label: 'Manual', value: 'Manual' },
                  { label: 'Automatic', value: 'Automatic' },
                  { label: 'AMT', value: 'AMT' },
                  { label: 'CVT', value: 'CVT' },
                  { label: 'DCT', value: 'DCT' },
                ]}
                {...register('transmission')}
              />
              <FormInput
                label="Kilometres Driven"
                type="number"
                min={0}
                placeholder="e.g. 25000"
                required
                error={errors.kilometersDriven?.message}
                {...register('kilometersDriven')}
              />
              <FormInput
                label="Previous Owners"
                type="number"
                min={1}
                max={10}
                required
                error={errors.previousOwners?.message}
                {...register('previousOwners')}
              />
              <FormInput
                label="Colour"
                placeholder="e.g. Polar White, Metallic Grey"
                required
                error={errors.color?.message}
                {...register('color')}
              />
              <FormInput
                label="Registration Number"
                placeholder="e.g. MH12AB4567"
                required
                className="uppercase font-mono"
                error={errors.registrationNumber?.message}
                {...register('registrationNumber')}
              />
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Vehicle Condition &amp; History</h3>
              <p className="text-xs text-slate-500">Accurate condition reporting speeds up verification.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormSelect
                label="Engine Condition"
                required
                error={errors.engineCondition?.message}
                options={[
                  { label: 'Excellent', value: 'Excellent' },
                  { label: 'Good', value: 'Good' },
                  { label: 'Fair', value: 'Fair' },
                  { label: 'Needs Attention', value: 'Needs Attention' },
                ]}
                {...register('engineCondition')}
              />
              <FormSelect
                label="Exterior Condition"
                required
                error={errors.exteriorCondition?.message}
                options={[
                  { label: 'Excellent', value: 'Excellent' },
                  { label: 'Good', value: 'Good' },
                  { label: 'Minor Scratches/Dents', value: 'Minor Scratches/Dents' },
                  { label: 'Needs Bodywork', value: 'Needs Bodywork' },
                ]}
                {...register('exteriorCondition')}
              />
              <FormSelect
                label="Interior Condition"
                required
                error={errors.interiorCondition?.message}
                options={[
                  { label: 'Excellent', value: 'Excellent' },
                  { label: 'Good', value: 'Good' },
                  { label: 'Fair', value: 'Fair' },
                  { label: 'Worn', value: 'Worn' },
                ]}
                {...register('interiorCondition')}
              />
              <FormSelect
                label="Accident History"
                required
                error={errors.accidentHistory?.message}
                options={[
                  { label: 'No Accidents', value: 'No Accidents' },
                  { label: 'Minor Fender Bender Repaired', value: 'Minor Repaired' },
                  { label: 'Major Accident Repaired', value: 'Major Repaired' },
                ]}
                {...register('accidentHistory')}
              />
              <FormSelect
                label="Service History"
                required
                error={errors.serviceHistory?.message}
                options={[
                  { label: 'Complete Authorized Service History', value: 'Complete Authorized Service History' },
                  { label: 'Partial Service Records', value: 'Partial Service Records' },
                  { label: 'Independent Workshop Serviced', value: 'Independent Workshop Serviced' },
                  { label: 'Not Available', value: 'Not Available' },
                ]}
                {...register('serviceHistory')}
              />
              <FormInput
                label="Modifications"
                placeholder="e.g. None, Alloy Wheels, Dashcam"
                required
                error={errors.modifications?.message}
                {...register('modifications')}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">
                Additional Description <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={4}
                placeholder="Describe tyre condition, battery warranty, recent servicing, spare key availability..."
                className={`block w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.description
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20'
                }`}
                {...register('description')}
              />
              {errors.description && (
                <p className="text-xs font-medium text-red-600">{errors.description.message}</p>
              )}
            </div>
          </div>
        )}

        {currentStep === 4 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Selling Price &amp; Location</h3>
              <p className="text-xs text-slate-500">
                Set your expected selling price. Advance and monthly charges will be calculated by
                the backend upon submission.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <FormInput
                label="Expected Selling Price (INR)"
                type="number"
                min={25000}
                placeholder="e.g. 950000"
                required
                helperText="You stay in full control of your selling price."
                error={errors.expectedPrice?.message}
                {...register('expectedPrice')}
              />
              <FormInput
                label="Vehicle Location (City / Locality)"
                placeholder="e.g. Koregaon Park, Pune"
                required
                error={errors.location?.message}
                {...register('location')}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 max-w-2xl">
              <p className="font-semibold text-slate-800">Platform Listing Terms Reference</p>
              <ul className="mt-1.5 list-disc pl-4 space-y-1">
                <li>Initial advance requirement: 10–12% of quoted price (computed by backend).</li>
                <li>Monthly listing charge: 1% (billed monthly or deducted from advance balance).</li>
                <li>Sale closure fee on sold vehicles: 3–5% from advance with remaining balance refunded.</li>
              </ul>
            </div>
          </div>
        )}

        {currentStep === 5 && (
          <ImageUploader
            existingImages={existingCar?.images || []}
            stagedImages={stagedImages}
            onAddFiles={(files) => setStagedImages((prev) => [...prev, ...files])}
            onRemoveStaged={(localId) =>
              setStagedImages((prev) => prev.filter((item) => item.localId !== localId))
            }
            onUpdateStagedCategory={(localId, category) =>
              setStagedImages((prev) =>
                prev.map((item) => (item.localId === localId ? { ...item, category } : item))
              )
            }
            onSetPrimaryStaged={(localId) =>
              setStagedImages((prev) =>
                prev.map((item) => ({ ...item, isPrimary: item.localId === localId }))
              )
            }
            onReplaceStaged={(localId, file) =>
              setStagedImages((prev) =>
                prev.map((item) =>
                  item.localId === localId
                    ? { ...item, file, previewUrl: URL.createObjectURL(file) }
                    : item
                )
              )
            }
            onRemoveExisting={
              existingCar?._id
                ? async (imageId) => {
                    const res = await api.delete<{ success: boolean; data: { car: Car } }>(
                      `/cars/${existingCar._id}/images/${imageId}`
                    );
                    setExistingCar(res.data.data.car);
                    toast.success('Image removed.');
                  }
                : undefined
            }
            onSetPrimaryExisting={
              existingCar?._id
                ? async (imageId) => {
                    const res = await api.patch<{ success: boolean; data: { car: Car } }>(
                      `/cars/${existingCar._id}/images/${imageId}/primary`
                    );
                    setExistingCar(res.data.data.car);
                    setStagedImages((prev) => prev.map((s) => ({ ...s, isPrimary: false })));
                    toast.success('Primary image updated.');
                  }
                : undefined
            }
          />
        )}

        {currentStep === 6 && (
          <DocumentUploader
            existingCarId={existingCar?._id}
            existingDocuments={existingCar?.documents || []}
            stagedDocuments={stagedDocs}
            onStageDocument={(category, file) =>
              setStagedDocs((prev) => [
                ...prev.filter((d) => d.category !== category),
                { localId: `${Date.now()}-${category}`, category, file },
              ])
            }
            onRemoveStaged={(localId) =>
              setStagedDocs((prev) => prev.filter((d) => d.localId !== localId))
            }
            onRemoveExisting={
              existingCar?._id
                ? async (docId) => {
                    const res = await api.delete<{ success: boolean; data: { car: Car } }>(
                      `/cars/${existingCar._id}/documents/${docId}`
                    );
                    setExistingCar(res.data.data.car);
                    toast.success('Document removed.');
                  }
                : undefined
            }
          />
        )}

        {currentStep === 7 && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Final Listing Preview
                </h3>
                <p className="text-xs text-slate-500">
                  Review all vehicle details, photographs, and private document status before final
                  submission.
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-slate-500">Quoted Selling Price</p>
                <p className="text-2xl font-bold text-blue-600 tabular-nums">
                  {formatCurrency(Number(formSnapshot.expectedPrice))}
                </p>
              </div>
            </div>

            {/* Section Summaries with Jump-to-Edit */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">Vehicle Overview</h4>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 text-xs">
                  <dt className="text-slate-500">Vehicle</dt>
                  <dd className="font-medium text-slate-900">
                    {formSnapshot.brand} {formSnapshot.model} {formSnapshot.variant}
                  </dd>
                  <dt className="text-slate-500">Mfg / Reg Year</dt>
                  <dd className="font-medium text-slate-900">
                    {formSnapshot.manufacturingYear} / {formSnapshot.registrationYear}
                  </dd>
                  <dt className="text-slate-500">Fuel / Transmission</dt>
                  <dd className="font-medium text-slate-900">
                    {formSnapshot.fuelType} &bull; {formSnapshot.transmission}
                  </dd>
                  <dt className="text-slate-500">Kilometres / Owners</dt>
                  <dd className="font-medium text-slate-900">
                    {formatNumber(Number(formSnapshot.kilometersDriven))} km &bull;{' '}
                    {formSnapshot.previousOwners} owner(s)
                  </dd>
                  <dt className="text-slate-500">Colour / Reg No.</dt>
                  <dd className="font-medium text-slate-900">
                    {formSnapshot.color} &bull; {formSnapshot.registrationNumber.toUpperCase()}
                  </dd>
                  <dt className="text-slate-500">Location</dt>
                  <dd className="inline-flex items-center gap-1 font-medium text-slate-900">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    {formSnapshot.location}
                  </dd>
                </dl>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">Condition &amp; History</h4>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
                <dl className="grid grid-cols-2 gap-y-2 text-xs">
                  <dt className="text-slate-500">Engine / Exterior / Interior</dt>
                  <dd className="font-medium text-slate-900">
                    {formSnapshot.engineCondition} / {formSnapshot.exteriorCondition} /{' '}
                    {formSnapshot.interiorCondition}
                  </dd>
                  <dt className="text-slate-500">Accident History</dt>
                  <dd className="font-medium text-slate-900">{formSnapshot.accidentHistory}</dd>
                  <dt className="text-slate-500">Service History</dt>
                  <dd className="font-medium text-slate-900">{formSnapshot.serviceHistory}</dd>
                  <dt className="text-slate-500">Modifications</dt>
                  <dd className="font-medium text-slate-900">{formSnapshot.modifications}</dd>
                </dl>
                <p className="text-xs text-slate-600 border-t border-slate-100 pt-2">
                  {formSnapshot.description}
                </p>
              </div>
            </div>

            {/* Photos Preview */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  Uploaded Photographs ({(existingCar?.images?.length || 0) + stagedImages.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setCurrentStep(5)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit Photos
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {existingCar?.images.map((img) => (
                  <div key={img._id || img.url} className="relative h-24 rounded-lg overflow-hidden border border-slate-200">
                    <img src={img.url} alt={img.category} className="h-full w-full object-cover" />
                    {img.isPrimary && (
                      <span className="absolute top-1 left-1 inline-flex items-center gap-0.5 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                        <Star className="h-2.5 w-2.5 fill-current" /> Primary
                      </span>
                    )}
                  </div>
                ))}
                {stagedImages.map((img) => (
                  <div key={img.localId} className="relative h-24 rounded-lg overflow-hidden border border-slate-200">
                    <img src={img.previewUrl} alt={img.category} className="h-full w-full object-cover" />
                    {img.isPrimary && (
                      <span className="absolute top-1 left-1 inline-flex items-center gap-0.5 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                        <Star className="h-2.5 w-2.5 fill-current" /> Primary
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Documents Status Summary */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-blue-600" />
                  <h4 className="text-sm font-semibold text-slate-900">
                    Private Vehicle Documents Status
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentStep(6)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit Documents
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(['RC', 'Insurance', 'PUC', 'Service Records', 'Other'] as DocumentCategory[]).map(
                  (cat) => {
                    const staged = stagedDocs.find((d) => d.category === cat);
                    const saved = existingCar?.documents.find((d) => d.category === cat);
                    return (
                      <div
                        key={cat}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                          <FileText className="h-3.5 w-3.5 text-slate-400" />
                          {cat}
                        </span>
                        <StatusBadge
                          status={staged ? 'Uploaded' : saved ? saved.uploadStatus : 'Missing'}
                        />
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={() => {
              setCurrentStep((prev) => Math.max(1, prev - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            disabled={currentStep === 1 || isSubmittingListing}
            className="btn-secondary"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous Step
          </button>

          <div className="flex items-center gap-3">
            {currentStep < STEPS.length ? (
              <button type="button" onClick={handleNext} className="btn-primary">
                Next Step
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={isSubmittingListing || isSavingDraft}
                className="btn-primary bg-emerald-600 hover:bg-emerald-700"
              >
                <Send className="h-4 w-4" />
                {isSubmittingListing ? 'Submitting Listing...' : 'Submit Car Listing'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
