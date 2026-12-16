import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Camera, Save, ShieldCheck, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FormInput } from '../../components/ui/FormInput';
import { StatusBadge } from '../../components/ui/StatusBadge';
import api, { getApiErrorMessage } from '../../lib/api';
import { Seller } from '../../types';
import { formatDate } from '../../lib/formatters';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Enter a valid email address'),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid mobile number'),
  address: z.string().trim().min(5, 'Address must be at least 5 characters'),
});

type ProfileValues = z.infer<typeof profileSchema>;

export const ProfilePage: React.FC = () => {
  const { seller, updateSellerLocal, logout } = useAuth();
  const navigate = useNavigate();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: seller?.name || '',
      email: seller?.email || '',
      mobile: seller?.mobile || '',
      address: seller?.address || '',
    },
  });

  const onSubmit = async (values: ProfileValues) => {
    try {
      const res = await api.put<{ success: boolean; message: string; data: { seller: Seller } }>(
        '/profile',
        values
      );
      updateSellerLocal(res.data.data.seller);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update profile.'));
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await api.post<{ success: boolean; data: { seller: Seller } }>(
        '/profile/avatar',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      updateSellerLocal(res.data.data.seller);
      toast.success('Profile picture updated.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to upload profile photo.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out.');
    navigate('/login', { replace: true });
  };

  const initials = (seller?.name || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Seller Profile</h2>
        <p className="text-sm text-slate-500">
          Manage your personal contact information and seller verification status.
        </p>
      </div>

      {/* Identity Card */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative">
            {seller?.profileImage ? (
              <img
                src={seller.profileImage}
                alt={seller.name}
                className="h-16 w-16 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-white">
                {initials}
              </div>
            )}
            <label
              htmlFor="avatar-upload"
              className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white bg-blue-600 text-white shadow hover:bg-blue-700"
              title="Upload profile picture"
            >
              <Camera className="h-3.5 w-3.5" />
            </label>
            <input
              id="avatar-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleAvatarChange}
              disabled={uploadingAvatar}
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-slate-900">{seller?.name}</h3>
              <StatusBadge status={seller?.verificationStatus || 'Pending'} size="md" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{seller?.email}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Member since {formatDate(seller?.createdAt)}
            </p>
          </div>
        </div>

        <button type="button" onClick={handleLogout} className="btn-secondary text-red-600">
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      {/* Edit Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="card p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <ShieldCheck className="h-4 w-4 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">Personal Details</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput
            label="Full Name"
            required
            error={errors.name?.message}
            {...register('name')}
          />
          <FormInput
            label="Email Address"
            type="email"
            required
            error={errors.email?.message}
            {...register('email')}
          />
          <FormInput
            label="Mobile Number"
            type="tel"
            required
            error={errors.mobile?.message}
            {...register('mobile')}
          />
          <FormInput
            label="Address"
            required
            error={errors.address?.message}
            {...register('address')}
          />
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            <Save className="h-4 w-4" />
            {isSubmitting ? 'Saving Changes...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
};
