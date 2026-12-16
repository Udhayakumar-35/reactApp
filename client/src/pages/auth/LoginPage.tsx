import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { LogIn } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { FormInput } from '../../components/ui/FormInput';
import api, { getApiErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Seller } from '../../types';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email address is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const res = await api.post<{
        success: boolean;
        message: string;
        data: { token: string; seller: Seller };
      }>('/auth/login', values);

      loginWithToken(res.data.data.token, res.data.data.seller);
      toast.success('Welcome back to AutoVault Seller Portal');
      navigate(fromPath, { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Invalid credentials. Please try again.'));
    }
  };

  return (
    <AuthLayout
      title="Seller Sign In"
      subtitle="Access your vehicle listings, payments, and verification updates."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput
          label="Email Address"
          type="email"
          placeholder="seller@example.com"
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />

        <FormInput
          label="Password"
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex items-center justify-end text-xs">
          <Link
            to="/forgot-password"
            className="font-medium text-blue-600 hover:text-blue-700"
          >
            Forgot password?
          </Link>
        </div>

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          <LogIn className="h-4 w-4" />
          {isSubmitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        New to AutoVault?{' '}
        <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
          Create a seller account
        </Link>
      </p>
    </AuthLayout>
  );
};
