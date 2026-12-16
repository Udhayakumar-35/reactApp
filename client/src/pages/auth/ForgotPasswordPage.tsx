import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Mail } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { FormInput } from '../../components/ui/FormInput';
import api, { getApiErrorMessage } from '../../lib/api';

const forgotSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
});

type ForgotValues = z.infer<typeof forgotSchema>;

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: ForgotValues) => {
    try {
      const res = await api.post<{
        success: boolean;
        message: string;
        data?: { devResetCodePreview?: string };
      }>('/auth/forgot-password', values);

      toast.success(res.data.message);
      navigate('/reset-password', {
        state: {
          email: values.email,
          devResetCodePreview: res.data.data?.devResetCodePreview,
        },
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to initiate password reset.'));
    }
  };

  return (
    <AuthLayout
      title="Forgot Password"
      subtitle="Enter your registered email address to receive a 6-digit reset code."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput
          label="Email Address"
          type="email"
          placeholder="seller@example.com"
          required
          error={errors.email?.message}
          {...register('email')}
        />

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          <Mail className="h-4 w-4" />
          {isSubmitting ? 'Sending reset code...' : 'Send Reset Code'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Remembered your password?{' '}
        <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
          Back to Sign In
        </Link>
      </p>
    </AuthLayout>
  );
};
