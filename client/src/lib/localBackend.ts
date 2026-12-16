import {
  clearAllMedia,
  deleteMediaFile,
  getMediaBlob,
  resolveMediaUrl,
  saveMediaFile,
} from './mediaDb';
import {
  Car,
  CarDocument,
  CarFinancials,
  CarImage,
  DashboardResponse,
  DocumentCategory,
  DocumentVerificationItem,
  ImageCategory,
  Notification,
  Payment,
  Seller,
  Transaction,
  VerificationResult,
} from '../types';

const STORE_KEY = 'autovault_seller_store_v1';
export const TOKEN_KEY = 'autovault_seller_token';

interface StoredSeller extends Seller {
  password: string;
  otpCode?: string | null;
  otpExpiresAt?: number | null;
  resetCode?: string | null;
  resetExpiresAt?: number | null;
}

interface LocalStore {
  sellers: StoredSeller[];
  cars: Car[];
  payments: Payment[];
  transactions: Transaction[];
  notifications: Notification[];
  verifications: VerificationResult[];
}

export class ApiError extends Error {
  response: { status: number; data: { success: false; message: string } };

  constructor(status: number, message: string) {
    super(message);
    this.response = {
      status,
      data: { success: false, message },
    };
  }
}

function emptyStore(): LocalStore {
  return {
    sellers: [],
    cars: [],
    payments: [],
    transactions: [],
    notifications: [],
    verifications: [],
  };
}

function readStore(): LocalStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    return {
      sellers: parsed.sellers || [],
      cars: parsed.cars || [],
      payments: parsed.payments || [],
      transactions: parsed.transactions || [],
      notifications: parsed.notifications || [],
      verifications: parsed.verifications || [],
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(store: LocalStore): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    throw new ApiError(
      400,
      'Browser storage limit reached. Please remove older uploaded files or use smaller images.'
    );
  }
}

function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function makeRef(prefix: string): string {
  return `${prefix}-${Date.now().toString().slice(-6)}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

function toSafeSeller(s: StoredSeller): Seller {
  return {
    id: s.id,
    name: s.name,
    email: s.email,
    mobile: s.mobile,
    address: s.address,
    profileImage: s.profileImage || '',
    verificationStatus: s.verificationStatus,
    isEmailVerified: s.isEmailVerified,
    settings: s.settings,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

function requireAuthSeller(store: LocalStore): StoredSeller {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    throw new ApiError(401, 'Authentication required. Please log in.');
  }
  const seller = store.sellers.find((s) => `token_${s.id}` === token);
  if (!seller) {
    localStorage.removeItem(TOKEN_KEY);
    throw new ApiError(401, 'Seller session expired. Please sign in again.');
  }
  return seller;
}

function computeFinancials(expectedPrice: number, existing?: Partial<CarFinancials>): CarFinancials {
  const price = Number(expectedPrice) || 0;
  const advancePercentage = existing?.advancePercentage || 10;
  const monthlyChargePercentage = existing?.monthlyChargePercentage || 1;
  const closingChargePercentage = existing?.closingChargePercentage || 4;

  return {
    advancePercentage,
    advanceRequiredAmount: Math.round((price * advancePercentage) / 100),
    advancePaidAmount: existing?.advancePaidAmount || 0,
    advanceStatus: existing?.advanceStatus || 'Unpaid',
    advancePaidAt: existing?.advancePaidAt || null,
    monthlyChargePercentage,
    monthlyChargeAmount: Math.round((price * monthlyChargePercentage) / 100),
    monthlyPaymentStatus: existing?.monthlyPaymentStatus || 'Not Applicable',
    nextPaymentDueDate: existing?.nextPaymentDueDate || null,
    remainingAdvanceBalance: existing?.remainingAdvanceBalance || 0,
    totalDeductions: existing?.totalDeductions || 0,
    lowBalanceWarning: Boolean(existing?.lowBalanceWarning),
    expiryWarning: Boolean(existing?.expiryWarning),
    closingChargePercentage,
    closingChargeAmount: existing?.closingChargeAmount || 0,
    estimatedRefundAmount: existing?.estimatedRefundAmount || 0,
    soldAt: existing?.soldAt || null,
  };
}

function syncVerificationInStore(store: LocalStore, car: Car): VerificationResult {
  const baseCats: DocumentCategory[] = ['RC', 'Insurance', 'PUC', 'Service Records'];
  const extraCats = (car.documents || [])
    .map((d) => d.category)
    .filter((c) => !baseCats.includes(c));
  const categories = Array.from(new Set([...baseCats, ...extraCats]));

  const docResults: DocumentVerificationItem[] = categories.map((cat) => {
    const uploaded = (car.documents || []).find((d) => d.category === cat);
    if (!uploaded) {
      return {
        documentCategory: cat,
        classifiedAs: 'Not Uploaded',
        isCorrectDocumentType: false,
        overallStatus:
          cat === 'Service Records' || cat === 'Other'
            ? ('Manual Review' as const)
            : ('Missing' as const),
        extractedFields: {} as Record<string, string>,
        comparisons: [],
        notes:
          cat === 'Service Records' || cat === 'Other'
            ? 'Optional supporting document not uploaded.'
            : `Required ${cat} document has not been uploaded yet.`,
      };
    }

    return {
      documentCategory: cat,
      classifiedAs: `${cat} Document Uploaded`,
      isCorrectDocumentType: true,
      overallStatus: 'Matched' as const,
      extractedFields: {
        fileName: uploaded.originalName,
        uploadStatus: uploaded.uploadStatus || 'Uploaded',
      },
      comparisons: [
        {
          fieldName: 'Document Upload Check',
          fieldKey: '',
          sellerValue: uploaded.originalName,
          extractedValue: 'Uploaded',
          status: 'Matched' as const,
          correctionPermitted: false,
        },
      ],
      notes: 'Document uploaded successfully. Verified by upload presence (contents not inspected).',
    };
  });

  const requiredCats: DocumentCategory[] = ['RC', 'Insurance', 'PUC'];
  const allUploaded = requiredCats.every((cat) =>
    (car.documents || []).some((d) => d.category === cat)
  );
  const overallStatus = allUploaded ? ('Matched' as const) : ('Missing' as const);

  const minPrice = Math.round((car.expectedPrice || 500000) * 0.93);
  const maxPrice = Math.round((car.expectedPrice || 500000) * 1.04);

  const existingIdx = store.verifications.findIndex((v) => v.carId === car._id);
  const record: VerificationResult = {
    _id: existingIdx >= 0 ? store.verifications[existingIdx]._id : makeId('ver'),
    carId: car._id,
    overallStatus,
    documentResults: docResults,
    damageResults:
      existingIdx >= 0
        ? store.verifications[existingIdx].damageResults
        : {
            conditionAssessment: 'Upload Intake Completed',
            conditionScore: 85,
            summary:
              'Document upload presence verified without inspecting file contents. Visual damage inspection runs only when connected to an external AI service.',
            detectedIssues: [],
          },
    suggestedPriceRange: {
      minPrice,
      maxPrice,
      recommendedPrice: Math.round((minPrice + maxPrice) / 2),
      currency: 'INR',
      disclaimer:
        'Estimated price range reference only. You remain free to choose your own selling price.',
    },
    analyzedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    store.verifications[existingIdx] = record;
  } else {
    store.verifications.push(record);
  }
  return record;
}

function getMonthBounds(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0).getTime();
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
  return { start, end };
}

async function hydrateSeller(s: StoredSeller): Promise<Seller> {
  const safe = toSafeSeller(s);
  if (safe.profileImage) {
    safe.profileImage = await resolveMediaUrl(safe.profileImage);
  }
  return safe;
}

async function hydrateCar(car: Car): Promise<Car> {
  const images = await Promise.all(
    (car.images || []).map(async (img) => ({
      ...img,
      url: await resolveMediaUrl(img.url),
    }))
  );
  const primaryImage = car.primaryImage
    ? await resolveMediaUrl(car.primaryImage)
    : images.find((i) => i.isPrimary)?.url || images[0]?.url || '';

  return {
    ...car,
    images,
    primaryImage,
  };
}

function compressImageToBlob(file: File): Promise<Blob> {
  if (file.size <= 600 * 1024) {
    return Promise.resolve(file);
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxWidth = 1440;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          resolve(blob || file);
        },
        'image/jpeg',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export async function resetAllAppData(clearRazorpayKey = false): Promise<void> {
  localStorage.removeItem(STORE_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (clearRazorpayKey) {
    localStorage.removeItem('autovault_razorpay_test_key');
  }
  await clearAllMedia();
}

function parseUrl(url: string): { path: string; params: URLSearchParams } {
  const clean = url.replace(/^\/api/, '');
  const [path, query] = clean.split('?');
  return { path, params: new URLSearchParams(query || '') };
}

export async function handleLocalRequest<T = unknown>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  body?: unknown
): Promise<{ data: T }> {
  const { path, params } = parseUrl(url);
  const store = readStore();
  const payload = (body || {}) as Record<string, unknown>;

  // --- AUTH ---
  if (method === 'POST' && path === '/auth/register') {
    const email = String(payload.email || '').toLowerCase().trim();
    if (store.sellers.some((s) => s.email === email)) {
      throw new ApiError(409, 'A seller account with this email address already exists.');
    }
    const otp = makeOtp();
    const now = new Date().toISOString();
    const newSeller: StoredSeller = {
      id: makeId('sel'),
      name: String(payload.name || '').trim(),
      email,
      mobile: String(payload.mobile || '').trim(),
      address: String(payload.address || '').trim(),
      password: String(payload.password || ''),
      profileImage: '',
      verificationStatus: 'Pending',
      isEmailVerified: false,
      otpCode: otp,
      otpExpiresAt: Date.now() + 15 * 60 * 1000,
      settings: {
        emailNotifications: true,
        smsNotifications: true,
        paymentReminders: true,
        marketingUpdates: false,
      },
      createdAt: now,
      updatedAt: now,
    };
    store.sellers.push(newSeller);
    store.notifications.unshift({
      _id: makeId('notif'),
      sellerId: newSeller.id,
      title: 'Welcome to AutoVault Seller Portal',
      message: 'Complete OTP verification and add your first vehicle listing to get started.',
      type: 'listing_submitted',
      isRead: false,
      createdAt: now,
    });
    writeStore(store);

    return {
      data: {
        success: true,
        message: 'Seller account created. Please verify your OTP.',
        data: {
          token: `token_${newSeller.id}`,
          seller: toSafeSeller(newSeller),
          devOtpPreview: otp,
        },
      } as T,
    };
  }

  if (method === 'POST' && path === '/auth/login') {
    const email = String(payload.email || '').toLowerCase().trim();
    const password = String(payload.password || '');
    const seller = store.sellers.find((s) => s.email === email && s.password === password);
    if (!seller) {
      throw new ApiError(401, 'Invalid email address or password.');
    }
    return {
      data: {
        success: true,
        message: 'Signed in successfully.',
        data: {
          token: `token_${seller.id}`,
          seller: await hydrateSeller(seller),
        },
      } as T,
    };
  }

  if (method === 'GET' && path === '/auth/me') {
    const seller = requireAuthSeller(store);
    return {
      data: {
        success: true,
        data: { seller: await hydrateSeller(seller) },
      } as T,
    };
  }

  if (method === 'POST' && path === '/auth/logout') {
    return { data: { success: true, message: 'Logged out successfully.' } as T };
  }

  if (method === 'POST' && path === '/auth/verify-otp') {
    const email = String(payload.email || '').toLowerCase().trim();
    const otp = String(payload.otp || '').trim();
    const seller = store.sellers.find((s) => s.email === email);
    if (!seller) throw new ApiError(404, 'Seller account not found.');
    if (!seller.otpCode || !seller.otpExpiresAt || seller.otpExpiresAt < Date.now()) {
      throw new ApiError(400, 'OTP has expired or was not requested.');
    }
    if (seller.otpCode !== otp) {
      throw new ApiError(400, 'Invalid OTP code. Please check and try again.');
    }
    seller.isEmailVerified = true;
    seller.verificationStatus = 'Verified';
    seller.otpCode = null;
    seller.otpExpiresAt = null;
    seller.updatedAt = new Date().toISOString();
    writeStore(store);

    return {
      data: {
        success: true,
        message: 'Account verified successfully.',
        data: { seller: await hydrateSeller(seller) },
      } as T,
    };
  }

  if (method === 'POST' && path === '/auth/resend-otp') {
    const email = String(payload.email || '').toLowerCase().trim();
    const seller = store.sellers.find((s) => s.email === email);
    if (!seller) throw new ApiError(404, 'Seller account not found.');
    const otp = makeOtp();
    seller.otpCode = otp;
    seller.otpExpiresAt = Date.now() + 15 * 60 * 1000;
    writeStore(store);

    return {
      data: {
        success: true,
        message: 'A new 6-digit verification OTP has been generated.',
        data: { devOtpPreview: otp },
      } as T,
    };
  }

  if (method === 'POST' && path === '/auth/forgot-password') {
    const email = String(payload.email || '').toLowerCase().trim();
    const seller = store.sellers.find((s) => s.email === email);
    if (!seller) {
      return {
        data: {
          success: true,
          message: 'If an account matches this email, a reset code has been generated.',
        } as T,
      };
    }
    const resetCode = makeOtp();
    seller.resetCode = resetCode;
    seller.resetExpiresAt = Date.now() + 15 * 60 * 1000;
    writeStore(store);
    return {
      data: {
        success: true,
        message: 'Password reset code generated.',
        data: { devResetCodePreview: resetCode },
      } as T,
    };
  }

  if (method === 'POST' && path === '/auth/reset-password') {
    const email = String(payload.email || '').toLowerCase().trim();
    const otp = String(payload.otp || '').trim();
    const newPassword = String(payload.newPassword || '');
    const seller = store.sellers.find((s) => s.email === email);
    if (!seller || !seller.resetCode || !seller.resetExpiresAt || seller.resetExpiresAt < Date.now()) {
      throw new ApiError(400, 'Invalid or expired password reset request.');
    }
    if (seller.resetCode !== otp) {
      throw new ApiError(400, 'Incorrect reset code.');
    }
    seller.password = newPassword;
    seller.resetCode = null;
    seller.resetExpiresAt = null;
    seller.updatedAt = new Date().toISOString();
    writeStore(store);

    return {
      data: {
        success: true,
        message: 'Password updated successfully. You can now sign in.',
      } as T,
    };
  }

  // All routes below require authenticated seller
  const seller = requireAuthSeller(store);

  // --- DASHBOARD ---
  if (method === 'GET' && path === '/dashboard') {
    const cars = store.cars
      .filter((c) => c.sellerId === seller.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const transactions = store.transactions
      .filter((t) => t.sellerId === seller.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const payments = store.payments
      .filter((p) => p.sellerId === seller.id)
      .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());
    const notifications = store.notifications
      .filter((n) => n.sellerId === seller.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const submittedCars = cars.filter((c) => !c.isDraft);
    const activeListings = cars.filter((c) => c.status === 'Active');
    const pendingVerification = cars.filter((c) => c.status === 'Pending Verification');
    const rejectedListings = cars.filter((c) => c.status === 'Rejected');
    const expiredListings = cars.filter((c) => c.status === 'Expired' || c.status === 'Suspended');
    const soldCars = cars.filter((c) => c.status === 'Sold');
    const drafts = cars.filter((c) => c.isDraft || c.status === 'Draft');

    const availableAdvanceBalance = cars
      .filter((c) => ['Active', 'Pending Verification'].includes(c.status))
      .reduce((sum, c) => sum + (c.financials?.remainingAdvanceBalance || 0), 0);

    const monthlyListingCharge = activeListings.reduce(
      (sum, c) => sum + (c.financials?.monthlyChargeAmount || 0),
      0
    );

    const carsWithDueDate = cars
      .filter(
        (c) =>
          ['Active', 'Pending Verification'].includes(c.status) &&
          c.financials?.nextPaymentDueDate
      )
      .sort(
        (a, b) =>
          new Date(a.financials.nextPaymentDueDate!).getTime() -
          new Date(b.financials.nextPaymentDueDate!).getTime()
      );

    const nextDueCar = carsWithDueDate[0] || null;

    const now = new Date();
    const monthLabels = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthLabels.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        month: d.toLocaleDateString('en-IN', { month: 'short' }),
        paid: 0,
        deducted: 0,
      });
    }

    for (const tx of transactions) {
      const d = new Date(tx.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthLabels.find((m) => m.key === key);
      if (bucket) {
        if (['Initial Advance', 'Monthly Payment', 'Additional Payment'].includes(tx.transactionType)) {
          bucket.paid += tx.amount;
        } else if (['Advance Deduction', 'Closing Charge'].includes(tx.transactionType)) {
          bucket.deducted += tx.amount;
        }
      }
    }

    const statusDistributionChart = [
      { name: 'Active', value: activeListings.length, color: '#10B981' },
      { name: 'Pending', value: pendingVerification.length, color: '#F59E0B' },
      { name: 'Rejected', value: rejectedListings.length, color: '#EF4444' },
      { name: 'Expired', value: expiredListings.length, color: '#DC2626' },
      { name: 'Sold', value: soldCars.length, color: '#6366F1' },
      { name: 'Draft', value: drafts.length, color: '#94A3B8' },
    ].filter((x) => x.value > 0);

    const dashboardData: DashboardResponse = {
      stats: {
        totalSubmitted: submittedCars.length,
        activeListings: activeListings.length,
        pendingVerification: pendingVerification.length,
        rejectedListings: rejectedListings.length,
        expiredListings: expiredListings.length,
        soldCars: soldCars.length,
        drafts: drafts.length,
      },
      financialOverview: {
        availableAdvanceBalance,
        monthlyListingCharge,
        nextPaymentDueDate: nextDueCar ? nextDueCar.financials.nextPaymentDueDate || null : null,
        nextPaymentCarLabel: nextDueCar ? `${nextDueCar.brand} ${nextDueCar.model}`.trim() : null,
        recentPaymentStatus: payments[0]?.paymentStatus || 'No Payments Yet',
        lowBalanceListingsCount: cars.filter(
          (c) => c.financials?.lowBalanceWarning || c.financials?.expiryWarning
        ).length,
      },
      monthlyPaymentChart: monthLabels.map(({ month, paid, deducted }) => ({
        month,
        paid,
        deducted,
      })),
      statusDistributionChart,
      recentListings: await Promise.all(cars.slice(0, 4).map(hydrateCar)),
      recentTransactions: transactions.slice(0, 5),
      recentNotifications: notifications.slice(0, 5),
    };

    return { data: { success: true, data: dashboardData } as T };
  }

  // --- CARS ---
  if (method === 'GET' && path === '/cars') {
    const cars = store.cars
      .filter((c) => c.sellerId === seller.id)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return { data: { success: true, data: { cars: await Promise.all(cars.map(hydrateCar)) } } as T };
  }

  if (method === 'POST' && path === '/cars') {
    const isDraft = Boolean(payload.isDraft);
    const now = new Date().toISOString();
    const expectedPrice = Number(payload.expectedPrice) || 0;
    const cond = (payload.condition || {}) as Record<string, string>;

    const car: Car = {
      _id: makeId('car'),
      sellerId: seller.id,
      brand: String(payload.brand || ''),
      model: String(payload.model || ''),
      variant: String(payload.variant || ''),
      manufacturingYear: payload.manufacturingYear ? Number(payload.manufacturingYear) : undefined,
      registrationYear: payload.registrationYear ? Number(payload.registrationYear) : undefined,
      fuelType: String(payload.fuelType || ''),
      transmission: String(payload.transmission || ''),
      kilometersDriven: Number(payload.kilometersDriven) || 0,
      previousOwners: Number(payload.previousOwners) || 1,
      color: String(payload.color || ''),
      registrationNumber: String(payload.registrationNumber || '').toUpperCase(),
      expectedPrice,
      location: String(payload.location || ''),
      condition: {
        engine: cond.engine || 'Good',
        exterior: cond.exterior || 'Good',
        interior: cond.interior || 'Good',
        accidentHistory: cond.accidentHistory || 'No Accidents',
        serviceHistory: cond.serviceHistory || 'Complete Authorized Service History',
        modifications: cond.modifications || 'None',
      },
      description: String(payload.description || ''),
      images: [],
      primaryImage: '',
      documents: [],
      status: isDraft ? 'Draft' : 'Pending Verification',
      isDraft,
      submittedAt: isDraft ? null : now,
      financials: computeFinancials(expectedPrice),
      createdAt: now,
      updatedAt: now,
    };

    store.cars.unshift(car);

    if (!isDraft) {
      store.notifications.unshift({
        _id: makeId('notif'),
        sellerId: seller.id,
        carId: car._id,
        title: 'Listing Submitted for Verification',
        message: `${car.brand} ${car.model} (${car.registrationNumber}) has been submitted and is pending verification.`,
        type: 'listing_submitted',
        isRead: false,
        createdAt: now,
      });
      syncVerificationInStore(store, car);
    }

    writeStore(store);
    return {
      data: {
        success: true,
        message: isDraft ? 'Draft saved successfully.' : 'Car listing submitted.',
        data: { car },
      } as T,
    };
  }

  const carIdMatch = /^\/cars\/([^/]+)$/.exec(path);
  if (carIdMatch) {
    const carId = carIdMatch[1];
    const car = store.cars.find((c) => c._id === carId && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');

    if (method === 'GET') {
      return { data: { success: true, data: { car: await hydrateCar(car) } } as T };
    }

    if (method === 'PUT') {
      if (car.status === 'Sold') throw new ApiError(400, 'Sold vehicle listings cannot be modified.');
      const wasDraft = car.isDraft;
      const nextIsDraft =
        payload.isDraft !== undefined ? Boolean(payload.isDraft) : car.isDraft;

      const editableFields = [
        'brand',
        'model',
        'variant',
        'manufacturingYear',
        'registrationYear',
        'fuelType',
        'transmission',
        'kilometersDriven',
        'previousOwners',
        'color',
        'registrationNumber',
        'expectedPrice',
        'location',
        'description',
      ] as const;

      for (const field of editableFields) {
        if (payload[field] !== undefined) {
          (car as unknown as Record<string, unknown>)[field] =
            field === 'registrationNumber'
              ? String(payload[field]).toUpperCase()
              : payload[field];
        }
      }
      if (payload.condition && typeof payload.condition === 'object') {
        car.condition = { ...car.condition, ...(payload.condition as Car['condition']) };
      }
      if (payload.expectedPrice !== undefined) {
        car.financials = computeFinancials(Number(car.expectedPrice), car.financials);
      }

      car.isDraft = nextIsDraft;
      const now = new Date().toISOString();
      if (wasDraft && !nextIsDraft) {
        car.status = 'Pending Verification';
        car.submittedAt = now;
        store.notifications.unshift({
          _id: makeId('notif'),
          sellerId: seller.id,
          carId: car._id,
          title: 'Listing Submitted for Verification',
          message: `${car.brand} ${car.model} has been submitted from drafts.`,
          type: 'listing_submitted',
          isRead: false,
          createdAt: now,
        });
        syncVerificationInStore(store, car);
      } else if (!nextIsDraft && car.status === 'Rejected' && payload.resubmit) {
        car.status = 'Pending Verification';
        car.rejectionReason = '';
        car.submittedAt = now;
      }

      car.updatedAt = now;
      writeStore(store);
      return {
        data: {
          success: true,
          message: nextIsDraft ? 'Draft updated successfully.' : 'Listing updated successfully.',
          data: { car: await hydrateCar(car) },
        } as T,
      };
    }

    if (method === 'DELETE') {
      if (!['Draft', 'Rejected', 'Sold'].includes(car.status)) {
        throw new ApiError(400, 'Only Draft, Rejected, or Sold listings can be deleted.');
      }
      for (const img of car.images || []) {
        if (img._id) await deleteMediaFile(img._id);
      }
      if (car.primaryImage && car.primaryImage.startsWith('idb://')) {
        await deleteMediaFile(car.primaryImage.slice(6));
      }
      for (const doc of car.documents || []) {
        if (doc._id) await deleteMediaFile(doc._id);
      }
      store.cars = store.cars.filter((c) => c._id !== car._id);
      store.verifications = store.verifications.filter((v) => v.carId !== car._id);
      store.notifications = store.notifications.filter((n) => n.carId !== car._id);
      writeStore(store);
      return {
        data: {
          success: true,
          message: 'Vehicle listing and all associated IndexedDB files removed.',
        } as T,
      };
    }
  }

  // --- CAR IMAGES ---
  const carImagesMatch = /^\/cars\/([^/]+)\/images$/.exec(path);
  if (method === 'POST' && carImagesMatch && body instanceof FormData) {
    const car = store.cars.find((c) => c._id === carImagesMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');

    const files = body.getAll('images').filter((f): f is File => f instanceof File);
    let categories: ImageCategory[] = [];
    try {
      categories = JSON.parse(String(body.get('categories') || '[]')) as ImageCategory[];
    } catch {
      categories = [];
    }
    const primaryIndexRaw = body.get('primaryIndex');
    const primaryIndex = primaryIndexRaw !== null ? Number(primaryIndexRaw) : -1;

    const uploadedImgs: CarImage[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const imgId = makeId('img');
      const compressedBlob = await compressImageToBlob(files[i]);
      await saveMediaFile(imgId, compressedBlob, files[i].name);
      uploadedImgs.push({
        _id: imgId,
        url: `idb://${imgId}`,
        filename: files[i].name,
        category: categories[i] || 'Other',
        isPrimary: primaryIndex === i,
      });
    }

    if (primaryIndex >= 0) {
      car.images.forEach((img) => {
        img.isPrimary = false;
      });
    }
    car.images.push(...uploadedImgs);
    const primary = car.images.find((img) => img.isPrimary) || car.images[0];
    if (primary) {
      primary.isPrimary = true;
      car.primaryImage = primary.url;
    }
    car.updatedAt = new Date().toISOString();
    writeStore(store);

    return {
      data: {
        success: true,
        message: `${uploadedImgs.length} image(s) uploaded successfully.`,
        data: { car: await hydrateCar(car) },
      } as T,
    };
  }

  const carPrimaryImgMatch = /^\/cars\/([^/]+)\/images\/([^/]+)\/primary$/.exec(path);
  if (method === 'PATCH' && carPrimaryImgMatch) {
    const car = store.cars.find((c) => c._id === carPrimaryImgMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');
    const target = car.images.find((i) => i._id === carPrimaryImgMatch[2]);
    if (!target) throw new ApiError(404, 'Image not found.');

    car.images.forEach((i) => {
      i.isPrimary = i._id === target._id;
    });
    car.primaryImage = target.url;
    car.updatedAt = new Date().toISOString();
    writeStore(store);
    return {
      data: {
        success: true,
        message: 'Primary vehicle image updated.',
        data: { car: await hydrateCar(car) },
      } as T,
    };
  }

  const carDeleteImgMatch = /^\/cars\/([^/]+)\/images\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && carDeleteImgMatch) {
    const car = store.cars.find((c) => c._id === carDeleteImgMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');
    const target = car.images.find((i) => i._id === carDeleteImgMatch[2]);
    if (!target) throw new ApiError(404, 'Image not found.');

    if (target._id) {
      await deleteMediaFile(target._id);
    }
    car.images = car.images.filter((i) => i._id !== target._id);
    if (car.primaryImage === target.url) {
      const next = car.images[0];
      if (next) {
        next.isPrimary = true;
        car.primaryImage = next.url;
      } else {
        car.primaryImage = '';
      }
    }
    car.updatedAt = new Date().toISOString();
    writeStore(store);
    return {
      data: {
        success: true,
        message: 'Vehicle image removed.',
        data: { car: await hydrateCar(car) },
      } as T,
    };
  }

  // --- CAR DOCUMENTS ---
  const carDocsMatch = /^\/cars\/([^/]+)\/documents$/.exec(path);
  if (method === 'POST' && carDocsMatch && body instanceof FormData) {
    const car = store.cars.find((c) => c._id === carDocsMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');

    const files = body.getAll('documents').filter((f): f is File => f instanceof File);
    let categories: DocumentCategory[] = [];
    try {
      categories = JSON.parse(String(body.get('categories') || '[]')) as DocumentCategory[];
    } catch {
      categories = [];
    }

    const uploadedDocs: CarDocument[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const category = categories[i] || 'Other';
      if (['RC', 'Insurance', 'PUC'].includes(category)) {
        const removedIds = car.documents
          .filter((d) => d.category === category)
          .map((d) => d._id)
          .filter((id): id is string => Boolean(id));
        car.documents = car.documents.filter((d) => d.category !== category);
        for (const rId of removedIds) {
          await deleteMediaFile(rId);
        }
      }

      const docId = makeId('doc');
      await saveMediaFile(docId, files[i], files[i].name);

      uploadedDocs.push({
        _id: docId,
        category,
        originalName: files[i].name,
        filename: files[i].name,
        mimeType: files[i].type,
        size: files[i].size,
        uploadStatus: 'Uploaded',
        uploadedAt: new Date().toISOString(),
      });
    }

    car.documents.push(...uploadedDocs);
    car.updatedAt = new Date().toISOString();
    if (!car.isDraft) {
      syncVerificationInStore(store, car);
    }
    writeStore(store);

    return {
      data: {
        success: true,
        message: `${uploadedDocs.length} private document(s) uploaded to IndexedDB.`,
        data: { car: await hydrateCar(car) },
      } as T,
    };
  }

  const carDocDownloadMatch = /^\/cars\/([^/]+)\/documents\/([^/]+)\/download$/.exec(path);
  if (method === 'GET' && carDocDownloadMatch) {
    const car = store.cars.find((c) => c._id === carDocDownloadMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');
    const doc = car.documents.find((d) => d._id === carDocDownloadMatch[2]);
    if (!doc) throw new ApiError(404, 'Private document not found.');
    const blob = await getMediaBlob(carDocDownloadMatch[2]);
    if (!blob) throw new ApiError(404, 'Document file missing from IndexedDB storage.');
    return { data: blob as T };
  }

  const carDeleteDocMatch = /^\/cars\/([^/]+)\/documents\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && carDeleteDocMatch) {
    const car = store.cars.find((c) => c._id === carDeleteDocMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');

    car.documents = car.documents.filter((d) => d._id !== carDeleteDocMatch[2]);
    await deleteMediaFile(carDeleteDocMatch[2]);
    car.updatedAt = new Date().toISOString();
    if (!car.isDraft) {
      syncVerificationInStore(store, car);
    }
    writeStore(store);
    return { data: { success: true, message: 'Document removed.', data: { car: await hydrateCar(car) } } as T };
  }

  // --- ACTIVATE & MARK AS SOLD ---
  const carActivateMatch = /^\/cars\/([^/]+)\/activate$/.exec(path);
  if (method === 'POST' && carActivateMatch) {
    const car = store.cars.find((c) => c._id === carActivateMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');
    if (car.isDraft || car.status === 'Draft') {
      throw new ApiError(400, 'Submit the draft listing before proceeding to active listing.');
    }
    if (car.status === 'Sold') {
      throw new ApiError(400, 'Sold vehicle listings cannot be reactivated.');
    }

    const fin = computeFinancials(car.expectedPrice, car.financials);
    if (fin.advanceStatus !== 'Paid') {
      throw new ApiError(
        400,
        'Initial listing advance must be paid before proceeding to Active listing.'
      );
    }

    const now = new Date();
    const nextDue =
      fin.nextPaymentDueDate || new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

    fin.monthlyPaymentStatus = 'Up to Date';
    fin.nextPaymentDueDate = nextDue;
    fin.lowBalanceWarning = false;
    fin.expiryWarning = false;

    car.financials = fin;
    car.status = 'Active';
    car.rejectionReason = '';
    car.expiryReason = '';
    car.updatedAt = now.toISOString();

    store.notifications.unshift({
      _id: makeId('notif'),
      sellerId: seller.id,
      carId: car._id,
      title: 'Listing Approved & Active',
      message: `${car.brand} ${car.model} (${car.registrationNumber}) is now Active.`,
      type: 'listing_approved',
      isRead: false,
      createdAt: now.toISOString(),
    });
    writeStore(store);

    return { data: { success: true, message: 'Listing activated successfully.', data: { car: await hydrateCar(car) } } as T };
  }

  const carSoldMatch = /^\/cars\/([^/]+)\/sold$/.exec(path);
  if (method === 'POST' && carSoldMatch) {
    const car = store.cars.find((c) => c._id === carSoldMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');
    if (car.status !== 'Active') {
      throw new ApiError(400, 'Only Active listings can be marked as sold.');
    }

    const fin = car.financials;
    const originalAdvance = fin.advancePaidAmount || 0;
    const totalDeductions = fin.totalDeductions || 0;
    const closingPercentage = fin.closingChargePercentage || 4;
    const closingChargeAmount = Math.round((originalAdvance * closingPercentage) / 100);
    const remainingBeforeClose = Math.max(0, fin.remainingAdvanceBalance);
    const estimatedRefundAmount = Math.max(0, remainingBeforeClose - closingChargeAmount);
    const now = new Date().toISOString();

    fin.closingChargeAmount = closingChargeAmount;
    fin.estimatedRefundAmount = estimatedRefundAmount;
    fin.remainingAdvanceBalance = 0;
    fin.advanceStatus = 'Refunded';
    fin.monthlyPaymentStatus = 'Not Applicable';
    fin.lowBalanceWarning = false;
    fin.expiryWarning = false;
    fin.soldAt = now;

    car.status = 'Sold';
    car.updatedAt = now;

    const baseRef = makeRef('TXN');
    if (closingChargeAmount > 0) {
      store.transactions.unshift({
        _id: makeId('tx'),
        sellerId: seller.id,
        carId: {
          _id: car._id,
          brand: car.brand,
          model: car.model,
          registrationNumber: car.registrationNumber,
        },
        amount: closingChargeAmount,
        transactionType: 'Closing Charge',
        status: 'Completed',
        referenceNumber: `${baseRef}-CLS`,
        description: `Sale closure fee (${closingPercentage}%) for ${car.brand} ${car.model}`,
        date: now,
      });
    }

    if (estimatedRefundAmount > 0) {
      store.transactions.unshift({
        _id: makeId('tx'),
        sellerId: seller.id,
        carId: {
          _id: car._id,
          brand: car.brand,
          model: car.model,
          registrationNumber: car.registrationNumber,
        },
        amount: estimatedRefundAmount,
        transactionType: 'Refund',
        status: 'Processed',
        referenceNumber: `${baseRef}-RFD`,
        description: `Advance balance refund after sale closure for ${car.brand} ${car.model}`,
        date: now,
      });
    }

    store.notifications.unshift({
      _id: makeId('notif'),
      sellerId: seller.id,
      carId: car._id,
      title: 'Vehicle Marked as Sold',
      message: `${car.brand} ${car.model} sale closed. Estimated refund: INR ${estimatedRefundAmount.toLocaleString('en-IN')}.`,
      type: 'vehicle_sold',
      isRead: false,
      createdAt: now,
    });

    writeStore(store);

    return {
      data: {
        success: true,
        message: 'Vehicle marked as sold and closure summary generated.',
        data: {
          car: await hydrateCar(car),
          closureSummary: {
            originalAdvance,
            applicableDeductions: totalDeductions,
            closingChargePercentage: closingPercentage,
            closingChargeAmount,
            estimatedRefundAmount,
            finalStatus: 'Sold',
            soldAt: now,
          },
        },
      } as T,
    };
  }

  // --- VERIFICATION (UPLOAD PRESENCE ONLY) ---
  const carVerifMatch = /^\/cars\/([^/]+)\/verification$/.exec(path);
  if (method === 'GET' && carVerifMatch) {
    const car = store.cars.find((c) => c._id === carVerifMatch[1] && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');
    const verificationResult = syncVerificationInStore(store, car);
    writeStore(store);
    return { data: { success: true, data: { car: await hydrateCar(car), verificationResult } } as T };
  }

  // --- PAYMENTS & TRANSACTIONS ---
  if (method === 'GET' && path === '/payments') {
    const cars = store.cars
      .filter((c) => c.sellerId === seller.id && !c.isDraft)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    const payments = store.payments
      .filter((p) => p.sellerId === seller.id)
      .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());

    const { start, end } = getMonthBounds();
    const paidMonthlyCarIds = Array.from(
      new Set(
        payments
          .filter((p) => {
            const t = new Date(p.paymentDate).getTime();
            return (
              p.paymentType === 'Monthly Charge' &&
              ['Completed', 'Deducted'].includes(p.paymentStatus) &&
              t >= start &&
              t <= end
            );
          })
          .map((p) => (typeof p.carId === 'string' ? p.carId : p.carId._id))
      )
    );

    return {
      data: {
        success: true,
        data: { cars: await Promise.all(cars.map(hydrateCar)), payments, paidMonthlyCarIds },
      } as T,
    };
  }

  if (method === 'POST' && path === '/payments/advance') {
    const car = store.cars.find((c) => c._id === payload.carId && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');
    if (car.isDraft) throw new ApiError(400, 'Submit the draft listing before paying the advance.');
    if (car.financials.advanceStatus === 'Paid') {
      throw new ApiError(400, 'Listing advance has already been paid.');
    }

    const advanceAmount = car.financials.advanceRequiredAmount;
    const monthlyAmount = car.financials.monthlyChargeAmount;
    const ref = String(payload.razorpayPaymentId || makeRef('RZP-ADV'));
    const now = new Date();
    const nextDue = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

    car.financials.advancePaidAmount = advanceAmount;
    car.financials.advanceStatus = 'Paid';
    car.financials.advancePaidAt = now.toISOString();
    car.financials.monthlyChargeAmount = monthlyAmount;
    car.financials.monthlyPaymentStatus = 'Up to Date';
    car.financials.nextPaymentDueDate = nextDue;
    car.financials.remainingAdvanceBalance = advanceAmount;
    car.financials.lowBalanceWarning = false;
    car.financials.expiryWarning = false;
    car.updatedAt = now.toISOString();

    const carSummary = {
      _id: car._id,
      brand: car.brand,
      model: car.model,
      registrationNumber: car.registrationNumber,
    };

    const payment: Payment = {
      _id: makeId('pay'),
      sellerId: seller.id,
      carId: carSummary,
      amount: advanceAmount,
      paymentType: 'Advance',
      paymentStatus: 'Completed',
      transactionReference: ref,
      paymentDate: now.toISOString(),
    };
    const transaction: Transaction = {
      _id: makeId('tx'),
      sellerId: seller.id,
      carId: carSummary,
      amount: advanceAmount,
      transactionType: 'Initial Advance',
      status: 'Completed',
      referenceNumber: ref,
      description: `Razorpay Test Mode Advance (${car.financials.advancePercentage}%) for ${car.brand} ${car.model}`,
      date: now.toISOString(),
    };

    store.payments.unshift(payment);
    store.transactions.unshift(transaction);
    store.notifications.unshift({
      _id: makeId('notif'),
      sellerId: seller.id,
      carId: car._id,
      title: 'Advance Payment Confirmed',
      message: `Razorpay test payment (${ref}) of INR ${advanceAmount.toLocaleString('en-IN')} confirmed for ${car.brand} ${car.model}.`,
      type: 'payment_reminder',
      isRead: false,
      createdAt: now.toISOString(),
    });
    writeStore(store);

    return {
      data: {
        success: true,
        message: 'Advance payment confirmed.',
        data: { car, payment, transaction },
      } as T,
    };
  }

  if (method === 'POST' && path === '/payments/monthly') {
    const car = store.cars.find((c) => c._id === payload.carId && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');
    if (car.financials.advanceStatus !== 'Paid') {
      throw new ApiError(400, 'Initial listing advance must be paid first.');
    }

    const now = new Date();
    const { start, end } = getMonthBounds(now);
    const alreadyPaid = store.payments.some((p) => {
      const pCarId = typeof p.carId === 'string' ? p.carId : p.carId._id;
      const t = new Date(p.paymentDate).getTime();
      return (
        p.sellerId === seller.id &&
        pCarId === car._id &&
        p.paymentType === 'Monthly Charge' &&
        ['Completed', 'Deducted'].includes(p.paymentStatus) &&
        t >= start &&
        t <= end
      );
    });

    if (alreadyPaid) {
      throw new ApiError(400, 'Monthly listing fee for this month has already been paid.');
    }

    const monthlyAmount = car.financials.monthlyChargeAmount;
    const ref = String(payload.razorpayPaymentId || makeRef('RZP-MTH'));
    const baseDate = car.financials.nextPaymentDueDate
      ? new Date(car.financials.nextPaymentDueDate)
      : now;
    const nextDue = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

    car.financials.monthlyPaymentStatus = 'Up to Date';
    car.financials.nextPaymentDueDate = nextDue;
    car.updatedAt = now.toISOString();

    const carSummary = {
      _id: car._id,
      brand: car.brand,
      model: car.model,
      registrationNumber: car.registrationNumber,
    };

    const payment: Payment = {
      _id: makeId('pay'),
      sellerId: seller.id,
      carId: carSummary,
      amount: monthlyAmount,
      paymentType: 'Monthly Charge',
      paymentStatus: 'Completed',
      transactionReference: ref,
      paymentDate: now.toISOString(),
    };
    const transaction: Transaction = {
      _id: makeId('tx'),
      sellerId: seller.id,
      carId: carSummary,
      amount: monthlyAmount,
      transactionType: 'Monthly Payment',
      status: 'Completed',
      referenceNumber: ref,
      description: `Razorpay Test Mode Monthly Fee (${car.financials.monthlyChargePercentage}%) for ${car.brand} ${car.model}`,
      date: now.toISOString(),
    };

    store.payments.unshift(payment);
    store.transactions.unshift(transaction);
    store.notifications.unshift({
      _id: makeId('notif'),
      sellerId: seller.id,
      carId: car._id,
      title: 'Monthly Listing Payment Confirmed',
      message: `Monthly listing fee (${ref}) of INR ${monthlyAmount.toLocaleString('en-IN')} paid for ${car.brand} ${car.model}.`,
      type: 'payment_reminder',
      isRead: false,
      createdAt: now.toISOString(),
    });
    writeStore(store);

    return {
      data: {
        success: true,
        message: 'Monthly listing payment recorded.',
        data: { car, payment, transaction },
      } as T,
    };
  }

  if (method === 'POST' && path === '/payments/topup') {
    const topUp = Number(payload.amount);
    if (!topUp || topUp < 500) {
      throw new ApiError(400, 'Minimum top-up amount is INR 500.');
    }
    const car = store.cars.find((c) => c._id === payload.carId && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');

    const ref = String(payload.razorpayPaymentId || makeRef('RZP-TOP'));
    const now = new Date().toISOString();

    car.financials.remainingAdvanceBalance =
      (car.financials.remainingAdvanceBalance || 0) + topUp;
    car.financials.lowBalanceWarning = false;
    car.financials.expiryWarning = false;
    if (car.status === 'Expired') {
      car.status = 'Pending Verification';
      car.expiryReason = '';
    }
    car.updatedAt = now;

    const carSummary = {
      _id: car._id,
      brand: car.brand,
      model: car.model,
      registrationNumber: car.registrationNumber,
    };

    const payment: Payment = {
      _id: makeId('pay'),
      sellerId: seller.id,
      carId: carSummary,
      amount: topUp,
      paymentType: 'Additional Top-Up',
      paymentStatus: 'Completed',
      transactionReference: ref,
      paymentDate: now,
    };
    const transaction: Transaction = {
      _id: makeId('tx'),
      sellerId: seller.id,
      carId: carSummary,
      amount: topUp,
      transactionType: 'Additional Payment',
      status: 'Completed',
      referenceNumber: ref,
      description: `Razorpay Test Mode Top-Up for ${car.brand} ${car.model}`,
      date: now,
    };

    store.payments.unshift(payment);
    store.transactions.unshift(transaction);
    store.notifications.unshift({
      _id: makeId('notif'),
      sellerId: seller.id,
      carId: car._id,
      title: 'Advance Top-Up Confirmed',
      message: `Advance balance top-up (${ref}) of INR ${topUp.toLocaleString('en-IN')} credited for ${car.brand} ${car.model}.`,
      type: 'payment_reminder',
      isRead: false,
      createdAt: now,
    });
    writeStore(store);

    return {
      data: {
        success: true,
        message: 'Advance balance topped up successfully.',
        data: { car, payment, transaction },
      } as T,
    };
  }

  if (method === 'POST' && path === '/payments/fail') {
    const car = store.cars.find((c) => c._id === payload.carId && c.sellerId === seller.id);
    if (!car) throw new ApiError(404, 'Vehicle listing not found.');

    const checkoutType = String(payload.paymentType || 'advance');
    const amount = Number(payload.amount) || 0;
    const reason = String(
      payload.reason || 'Transaction could not be completed in Razorpay Test Mode.'
    );
    const ref = String(payload.razorpayPaymentId || makeRef('RZP-FAIL'));
    const now = new Date().toISOString();

    const paymentTypeMap: Record<string, Payment['paymentType']> = {
      advance: 'Advance',
      monthly: 'Monthly Charge',
      topup: 'Additional Top-Up',
    };
    const txTypeMap: Record<string, Transaction['transactionType']> = {
      advance: 'Initial Advance',
      monthly: 'Monthly Payment',
      topup: 'Additional Payment',
    };
    const labelMap: Record<string, string> = {
      advance: 'Initial Listing Advance',
      monthly: 'Monthly Listing Fee',
      topup: 'Advance Balance Top-Up',
    };

    const pType = paymentTypeMap[checkoutType] || 'Advance';
    const txType = txTypeMap[checkoutType] || 'Initial Advance';
    const label = labelMap[checkoutType] || 'Listing Payment';

    const carSummary = {
      _id: car._id,
      brand: car.brand,
      model: car.model,
      registrationNumber: car.registrationNumber,
    };

    const payment: Payment = {
      _id: makeId('pay'),
      sellerId: seller.id,
      carId: carSummary,
      amount,
      paymentType: pType,
      paymentStatus: 'Failed',
      transactionReference: ref,
      paymentDate: now,
    };

    const transaction: Transaction = {
      _id: makeId('tx'),
      sellerId: seller.id,
      carId: carSummary,
      amount,
      transactionType: txType,
      status: 'Failed',
      referenceNumber: ref,
      description: `Failed ${label} (${ref}) for ${car.brand} ${car.model} — ${reason}`,
      date: now,
    };

    const notification: Notification = {
      _id: makeId('notif'),
      sellerId: seller.id,
      carId: car._id,
      title: `Payment Failed — ${label}`,
      message: `Your ${label.toLowerCase()} of INR ${amount.toLocaleString('en-IN')} for ${car.brand} ${car.model} (${car.registrationNumber}) failed (${ref}). Explanation: ${reason}. No charge was applied; please retry from Payments.`,
      type: 'payment_failed',
      isRead: false,
      createdAt: now,
    };

    store.payments.unshift(payment);
    store.transactions.unshift(transaction);
    store.notifications.unshift(notification);
    writeStore(store);

    return {
      data: {
        success: true,
        message: 'Failed transaction recorded and notification added.',
        data: { payment, transaction, notification },
      } as T,
    };
  }

  if (method === 'GET' && path === '/transactions') {
    const transactions = store.transactions
      .filter((t) => t.sellerId === seller.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return { data: { success: true, data: { transactions } } as T };
  }

  // --- NOTIFICATIONS ---
  if (method === 'GET' && path === '/notifications') {
    const limit = params.get('limit') ? Number(params.get('limit')) : 100;
    const all = store.notifications
      .filter((n) => n.sellerId === seller.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const unreadCount = all.filter((n) => !n.isRead).length;
    return {
      data: {
        success: true,
        data: { notifications: all.slice(0, limit), unreadCount },
      } as T,
    };
  }

  if (method === 'PATCH' && path === '/notifications/read-all') {
    store.notifications.forEach((n) => {
      if (n.sellerId === seller.id) n.isRead = true;
    });
    writeStore(store);
    return { data: { success: true, message: 'All notifications marked as read.' } as T };
  }

  const notifReadMatch = /^\/notifications\/([^/]+)\/read$/.exec(path);
  if (method === 'PATCH' && notifReadMatch) {
    const notif = store.notifications.find(
      (n) => n._id === notifReadMatch[1] && n.sellerId === seller.id
    );
    if (!notif) throw new ApiError(404, 'Notification not found.');
    notif.isRead = true;
    writeStore(store);
    return { data: { success: true, data: { notification: notif } } as T };
  }

  // --- PROFILE ---
  if (method === 'GET' && path === '/profile') {
    return { data: { success: true, data: { seller: await hydrateSeller(seller) } } as T };
  }

  if (method === 'PUT' && path === '/profile') {
    if (payload.email && String(payload.email).toLowerCase().trim() !== seller.email) {
      const nextEmail = String(payload.email).toLowerCase().trim();
      if (store.sellers.some((s) => s.email === nextEmail && s.id !== seller.id)) {
        throw new ApiError(409, 'Another seller account already uses this email address.');
      }
      seller.email = nextEmail;
    }
    if (payload.name !== undefined) seller.name = String(payload.name).trim();
    if (payload.mobile !== undefined) seller.mobile = String(payload.mobile).trim();
    if (payload.address !== undefined) seller.address = String(payload.address).trim();
    if (payload.settings && typeof payload.settings === 'object') {
      seller.settings = { ...seller.settings, ...(payload.settings as Seller['settings']) };
    }
    seller.updatedAt = new Date().toISOString();
    writeStore(store);
    return {
      data: {
        success: true,
        message: 'Profile updated successfully.',
        data: { seller: await hydrateSeller(seller) },
      } as T,
    };
  }

  if (method === 'PUT' && path === '/profile/password') {
    if (seller.password !== String(payload.currentPassword || '')) {
      throw new ApiError(400, 'Current password is incorrect.');
    }
    if (String(payload.newPassword || '').length < 8) {
      throw new ApiError(400, 'New password must be at least 8 characters.');
    }
    seller.password = String(payload.newPassword);
    seller.updatedAt = new Date().toISOString();
    writeStore(store);
    return { data: { success: true, message: 'Password changed successfully.' } as T };
  }

  if (method === 'POST' && path === '/profile/avatar' && body instanceof FormData) {
    const file = body.get('avatar');
    if (!(file instanceof File)) throw new ApiError(400, 'Please choose an image file.');
    const avatarId = `avatar_${seller.id}`;
    const avatarBlob = await compressImageToBlob(file);
    await saveMediaFile(avatarId, avatarBlob, file.name);
    seller.profileImage = `idb://${avatarId}`;
    seller.updatedAt = new Date().toISOString();
    writeStore(store);
    return {
      data: {
        success: true,
        message: 'Profile picture updated.',
        data: { seller: await hydrateSeller(seller) },
      } as T,
    };
  }

  throw new ApiError(404, `Frontend route not found: ${method} ${path}`);
}
