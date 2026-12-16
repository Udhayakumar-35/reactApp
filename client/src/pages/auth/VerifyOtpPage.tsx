import React, { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { KeyRound, RefreshCw } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { FormInput } from '../../components/ui/FormInput';
import api, { getApiErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Seller } from '../../types';

const otpSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit numeric OTP'),
});

type OtpFormValues = z.infer<typeof otpSchema>;

export const VerifyOtpPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { seller, updateSellerLocal } = useAuth();
  const state = location.state as { email?: string; devOtpPreview?: string } | null;

  const [devOtpHint, setDevOtpHint] = useState<string | undefined>(state?.devOtpPreview);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<OtpFormValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: {
      email: state?.email || seller?.email || '',
      otp: '',
    },
  });

  const onSubmit = async (values: OtpFormValues) => {
    try {
      const res = await api.post<{
        success: boolean;
        message: string;
        data: { seller: Seller };
      }>('/auth/verify-otp', values);

      updateSellerLocal(res.data.data.seller);
      toast.success('Account verified! Redirecting to dashboard...');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'OTP verification failed.'));
    }
  };

  const handleResend = async () => {
    const email = getValues('email');
    if (!email) {
      toast.error('Please enter your registered email address first.');
      return;
    }
    setResending(true);
    try {
      const res = await api.post<{
        success: boolean;
        message: string;
        data?: { devOtpPreview?: string };
      }>('/auth/resend-otp', { email });
      if (res.data.data?.devOtpPreview) {
        setDevOtpHint(res.data.data.devOtpPreview);
      }
      toast.success('A new 6-digit OTP has been sent.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not resend OTP.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Verify Your Account"
      subtitle="Enter the 6-digit OTP code sent to your email/mobile."
    >
      {devOtpHint && (
        <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800">
          <span className="font-semibold">Development OTP Preview:</span>{' '}
          <code className="font-mono font-bold tracking-widest">{devOtpHint}</code>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput
          label="Registered Email"
          type="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />

        <FormInput
          label="6-Digit OTP Code"
          placeholder="123456"
          maxLength={6}
          required
          className="tracking-widest font-mono text-center text-base"
          error={errors.otp?.message}
          {...register('otp')}
        />

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          <KeyRound className="h-4 w-4" />
          {isSubmitting ? 'Verifying...' : 'Verify & Continue'}
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
          {resending ? 'Sending...' : 'Resend OTP'}
        </button>
        <Link to="/dashboard" className="text-slate-500 hover:text-slate-700">
          Skip to Dashboard
        </Link>
      </div>
    </AuthLayout>
  );
};
