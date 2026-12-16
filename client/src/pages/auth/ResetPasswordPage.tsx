import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { LockKeyhole } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { FormInput } from '../../components/ui/FormInput';
import api, { getApiErrorMessage } from '../../lib/api';

const resetSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address'),
    otp: z.string().trim().regex(/^\d{6}$/, 'Reset code must be 6 digits'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetValues = z.infer<typeof resetSchema>;

export const ResetPasswordPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { email?: string; devResetCodePreview?: string } | null;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      email: state?.email || '',
      otp: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetValues) => {
    try {
      const res = await api.post<{ success: boolean; message: string }>('/auth/reset-password', {
        email: values.email,
        otp: values.otp,
        newPassword: values.newPassword,
      });

      toast.success(res.data.message);
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Password reset failed.'));
    }
  };

  return (
    <AuthLayout
      title="Reset Password"
      subtitle="Enter the 6-digit code and choose a new password for your account."
    >
      {state?.devResetCodePreview && (
        <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800">
          <span className="font-semibold">Development Reset Code:</span>{' '}
          <code className="font-mono font-bold tracking-widest">{state.devResetCodePreview}</code>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput
          label="Email Address"
          type="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />

        <FormInput
          label="6-Digit Reset Code"
          placeholder="123456"
          maxLength={6}
          required
          className="font-mono tracking-widest"
          error={errors.otp?.message}
          {...register('otp')}
        />

        <FormInput
          label="New Password"
          type="password"
          placeholder="Minimum 8 characters"
          required
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />

        <FormInput
          label="Confirm New Password"
          type="password"
          placeholder="Re-enter new password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          <LockKeyhole className="h-4 w-4" />
          {isSubmitting ? 'Updating password...' : 'Reset Password'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
          Return to Sign In
        </Link>
      </p>
    </AuthLayout>
  );
};
