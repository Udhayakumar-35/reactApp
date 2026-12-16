import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { LockKeyhole, BellRing, Save, HardDrive, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { FormInput } from '../../components/ui/FormInput';
import { ConfirmationDialog } from '../../components/ui/ConfirmationDialog';
import api, { getApiErrorMessage } from '../../lib/api';
import { resetAllAppData } from '../../lib/localBackend';
import { getMediaStorageStats, MediaStorageStats } from '../../lib/mediaDb';
import { formatFileSize } from '../../lib/formatters';
import { Seller } from '../../types';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

type PasswordValues = z.infer<typeof passwordSchema>;

export const SettingsPage: React.FC = () => {
  const { seller, updateSellerLocal, logout } = useAuth();
  const navigate = useNavigate();

  const [prefs, setPrefs] = useState({
    emailNotifications: seller?.settings?.emailNotifications ?? true,
    smsNotifications: seller?.settings?.smsNotifications ?? true,
    paymentReminders: seller?.settings?.paymentReminders ?? true,
    marketingUpdates: seller?.settings?.marketingUpdates ?? false,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [storageStats, setStorageStats] = useState<MediaStorageStats | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadStorageStats = useCallback(async () => {
    try {
      const stats = await getMediaStorageStats();
      setStorageStats(stats);
    } catch {
      // Ignore if IndexedDB stats fail
    }
  }, []);

  useEffect(() => {
    void loadStorageStats();
  }, [loadStorageStats]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
  });

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    try {
      const res = await api.put<{ success: boolean; data: { seller: Seller } }>('/profile', {
        settings: prefs,
      });
      updateSellerLocal(res.data.data.seller);
      toast.success('Notification preferences saved.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save preferences.'));
    } finally {
      setSavingPrefs(false);
    }
  };

  const onChangePassword = async (values: PasswordValues) => {
    try {
      await api.put('/profile/password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success('Password updated successfully.');
      reset();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not change password.'));
    }
  };

  const handleResetAppData = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await resetAllAppData();
      await logout();
      setResetConfirmOpen(false);
      toast.success('All app data and IndexedDB media cleared.');
      navigate('/register', { replace: true });
    } catch {
      toast.error('Failed to reset application data.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Account Settings</h2>
        <p className="text-sm text-slate-500">
          Configure notification alerts, password security, and browser storage.
        </p>
      </div>

      {/* Notification Preferences */}
      <div className="card p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <BellRing className="h-4 w-4 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">Notification Preferences</h3>
        </div>

        <div className="space-y-4">
          {[
            {
              key: 'emailNotifications' as const,
              title: 'Email Notifications',
              desc: 'Receive listing approval, rejection, and AI verification alerts via email.',
            },
            {
              key: 'smsNotifications' as const,
              title: 'SMS Alerts',
              desc: 'Get urgent OTPs and sale confirmation messages on your mobile number.',
            },
            {
              key: 'paymentReminders' as const,
              title: 'Payment & Low-Balance Reminders',
              desc: 'Notify before monthly 1% charges are due or when advance balance runs low.',
            },
            {
              key: 'marketingUpdates' as const,
              title: 'Marketplace Insights',
              desc: 'Occasional seller tips and seasonal demand updates.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50/70"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </label>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSavePreferences}
            disabled={savingPrefs}
            className="btn-primary"
          >
            <Save className="h-4 w-4" />
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>

      {/* Password Change */}
      <form onSubmit={handleSubmit(onChangePassword)} className="card p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <LockKeyhole className="h-4 w-4 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">Change Password</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormInput
            label="Current Password"
            type="password"
            required
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
          <FormInput
            label="New Password"
            type="password"
            required
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <FormInput
            label="Confirm New Password"
            type="password"
            required
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            <LockKeyhole className="h-4 w-4" />
            {isSubmitting ? 'Updating Password...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Browser Storage & One-Click Reset */}
      <div className="card p-6 space-y-5 border-slate-200">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <HardDrive className="h-4 w-4 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Browser Storage (IndexedDB + LocalStorage)
          </h3>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Uploaded vehicle photos and private documents are stored as binary Blobs inside browser{' '}
          <strong>IndexedDB</strong> (high-capacity storage), while lightweight account, listing,
          payment, and notification records stay in <strong>localStorage</strong>.
        </p>

        {storageStats && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-slate-500">IndexedDB Files Stored</p>
              <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                {storageStats.fileCount} file(s)
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-slate-500">Media Size in IndexedDB</p>
              <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                {formatFileSize(storageStats.mediaBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-slate-500">Estimated Origin Quota</p>
              <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                {storageStats.browserQuotaBytes
                  ? formatFileSize(storageStats.browserQuotaBytes)
                  : 'Browser Managed'}
              </p>
            </div>
          </div>
        )}

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="btn-danger shrink-0"
          >
            <Trash2 className="h-4 w-4" />
            Reset App Data
          </button>
        </div>
      </div>

      <ConfirmationDialog
        isOpen={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleResetAppData}
        title="Reset All Application Data"
        message="This will permanently clear all seller accounts, vehicle listings, IndexedDB photos and documents, payments, transactions, and notifications stored in this browser. You will be redirected to create a fresh seller account."
        confirmLabel="Yes, Reset Everything"
        variant="danger"
        isLoading={resetting}
      />
    </div>
  );
};
