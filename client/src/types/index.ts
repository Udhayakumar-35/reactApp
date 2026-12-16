export type VerificationStatus = 'Pending' | 'Verified' | 'Rejected';

export type ListingStatus =
  | 'Draft'
  | 'Pending Verification'
  | 'Active'
  | 'Rejected'
  | 'Expired'
  | 'Suspended'
  | 'Sold';

export type ImageCategory =
  | 'Front'
  | 'Rear'
  | 'Left Side'
  | 'Right Side'
  | 'Interior'
  | 'Dashboard'
  | 'Engine'
  | 'Tyres'
  | 'Other';

export type DocumentCategory =
  | 'RC'
  | 'Insurance'
  | 'PUC'
  | 'Service Records'
  | 'Other';

export type DocumentUploadStatus =
  | 'Uploaded'
  | 'Verified'
  | 'Needs Correction'
  | 'Rejected';

export type AIVerificationFieldStatus =
  | 'Matched'
  | 'Mismatched'
  | 'Missing'
  | 'Unable to Verify'
  | 'Manual Review';

export interface SellerSettings {
  emailNotifications: boolean;
  smsNotifications: boolean;
  paymentReminders: boolean;
  marketingUpdates: boolean;
}

export interface Seller {
  id: string;
  name: string;
  email: string;
  mobile: string;
  address: string;
  profileImage?: string;
  verificationStatus: VerificationStatus;
  isEmailVerified: boolean;
  settings: SellerSettings;
  isDemoData?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CarImage {
  _id?: string;
  url: string;
  filename: string;
  category: ImageCategory;
  isPrimary: boolean;
}

export interface CarDocument {
  _id?: string;
  category: DocumentCategory;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  uploadStatus: DocumentUploadStatus;
  uploadedAt: string;
}

export interface CarCondition {
  engine: string;
  exterior: string;
  interior: string;
  accidentHistory: string;
  serviceHistory: string;
  modifications: string;
}

export interface CarFinancials {
  advancePercentage: number;
  advanceRequiredAmount: number;
  advancePaidAmount: number;
  advanceStatus: 'Unpaid' | 'Paid' | 'Partially Paid' | 'Refunded';
  advancePaidAt?: string | null;
  monthlyChargePercentage: number;
  monthlyChargeAmount: number;
  monthlyPaymentStatus:
    | 'Not Applicable'
    | 'Up to Date'
    | 'Due Soon'
    | 'Deducted from Advance'
    | 'Overdue';
  nextPaymentDueDate?: string | null;
  remainingAdvanceBalance: number;
  totalDeductions: number;
  lowBalanceWarning: boolean;
  expiryWarning: boolean;
  closingChargePercentage: number;
  closingChargeAmount: number;
  estimatedRefundAmount: number;
  soldAt?: string | null;
}

export interface Car {
  _id: string;
  sellerId: string;
  brand: string;
  model: string;
  variant: string;
  manufacturingYear?: number;
  registrationYear?: number;
  fuelType: string;
  transmission: string;
  kilometersDriven: number;
  previousOwners: number;
  color: string;
  registrationNumber: string;
  expectedPrice: number;
  location: string;
  condition: CarCondition;
  description: string;
  images: CarImage[];
  primaryImage: string;
  documents: CarDocument[];
  status: ListingStatus;
  isDraft: boolean;
  submittedAt?: string | null;
  rejectionReason?: string;
  expiryReason?: string;
  financials: CarFinancials;
  isDemoData?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  _id: string;
  sellerId: string;
  carId: string | { _id: string; brand: string; model: string; registrationNumber?: string };
  amount: number;
  paymentType: 'Advance' | 'Monthly Charge' | 'Additional Top-Up' | 'Closing Charge';
  paymentStatus: 'Pending' | 'Completed' | 'Failed' | 'Deducted';
  transactionReference: string;
  paymentDate: string;
  isDemoData?: boolean;
}

export interface Transaction {
  _id: string;
  sellerId: string;
  carId: string | { _id: string; brand: string; model: string; registrationNumber?: string };
  amount: number;
  transactionType:
    | 'Initial Advance'
    | 'Monthly Payment'
    | 'Advance Deduction'
    | 'Additional Payment'
    | 'Closing Charge'
    | 'Refund';
  status: 'Completed' | 'Pending' | 'Failed' | 'Processed';
  referenceNumber: string;
  description: string;
  date: string;
  isDemoData?: boolean;
}

export type NotificationType =
  | 'listing_submitted'
  | 'verification_completed'
  | 'document_correction'
  | 'listing_approved'
  | 'listing_rejected'
  | 'payment_reminder'
  | 'payment_failed'
  | 'low_balance'
  | 'listing_expired'
  | 'vehicle_sold';

export interface Notification {
  _id: string;
  sellerId: string;
  carId?: string | null;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  isDemoData?: boolean;
  createdAt: string;
}

export interface FieldComparison {
  fieldName: string;
  fieldKey?: string;
  sellerValue: string;
  extractedValue: string;
  status: AIVerificationFieldStatus;
  correctionPermitted: boolean;
}

export interface DocumentVerificationItem {
  documentCategory: DocumentCategory;
  classifiedAs: string;
  isCorrectDocumentType: boolean;
  overallStatus: AIVerificationFieldStatus;
  extractedFields: Record<string, string>;
  comparisons: FieldComparison[];
  notes: string;
}

export interface DamageItem {
  area: string;
  issueType:
    | 'Scratches'
    | 'Dents'
    | 'Broken Lights'
    | 'Bumper Damage'
    | 'Glass Damage'
    | 'Tyre Wear'
    | 'Other';
  severity: 'Minor' | 'Moderate' | 'Severe';
  confidence: number;
  description: string;
}

export interface VerificationResult {
  _id: string;
  carId: string;
  overallStatus: AIVerificationFieldStatus;
  documentResults: DocumentVerificationItem[];
  damageResults: {
    conditionAssessment: string;
    conditionScore: number;
    summary: string;
    detectedIssues: DamageItem[];
  };
  suggestedPriceRange: {
    minPrice: number;
    maxPrice: number;
    recommendedPrice: number;
    currency: string;
    disclaimer: string;
  };
  analyzedAt: string;
  isDemoData?: boolean;
}

export interface DashboardResponse {
  stats: {
    totalSubmitted: number;
    activeListings: number;
    pendingVerification: number;
    rejectedListings: number;
    expiredListings: number;
    soldCars: number;
    drafts: number;
  };
  financialOverview: {
    availableAdvanceBalance: number;
    monthlyListingCharge: number;
    nextPaymentDueDate: string | null;
    nextPaymentCarLabel?: string | null;
    recentPaymentStatus: string;
    lowBalanceListingsCount: number;
  };
  monthlyPaymentChart: Array<{ month: string; paid: number; deducted: number }>;
  statusDistributionChart: Array<{ name: string; value: number; color: string }>;
  recentListings: Car[];
  recentTransactions: Transaction[];
  recentNotifications: Notification[];
}
