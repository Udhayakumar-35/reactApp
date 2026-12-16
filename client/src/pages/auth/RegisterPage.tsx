import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { UserPlus } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { FormInput } from '../../components/ui/FormInput';
import api, { getApiErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Seller } from '../../types';

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().min(1, 'Email address is required').email('Enter a valid email address'),
    mobile: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid 10-15 digit mobile number'),
    address: z.string().trim().min(5, 'Please enter your complete address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      const res = await api.post<{
        success: boolean;
        message: string;
        data: { token: string; seller: Seller; devOtpPreview?: string };
      }>('/auth/register', {
        name: values.name,
        email: values.email,
        mobile: values.mobile,
        address: values.address,
        password: values.password,
      });

      loginWithToken(res.data.data.token, res.data.data.seller);
      toast.success('Registration successful! Please verify your OTP.');
      navigate('/verify-otp', {
        state: {
          email: res.data.data.seller.email,
          devOtpPreview: res.data.data.devOtpPreview,
        },
        replace: true,
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not complete registration.'));
    }
  };

  return (
    <AuthLayout
      title="Create Seller Account"
      subtitle="Register as a verified seller to list vehicles on AutoVault."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormInput
          label="Full Name"
          placeholder="e.g. Arjun Mehta"
          required
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput
            label="Email Address"
            type="email"
            placeholder="name@example.com"
            required
            error={errors.email?.message}
            {...register('email')}
          />

          <FormInput
            label="Mobile Number"
            type="tel"
            placeholder="+91 9876543210"
            required
            error={errors.mobile?.message}
            {...register('mobile')}
          />
        </div>

        <FormInput
          label="Address"
          placeholder="Street, City, State, PIN"
          required
          error={errors.address?.message}
          {...register('address')}
        />

        <FormInput
          label="Password"
          type="password"
          placeholder="Minimum 8 characters"
          required
          error={errors.password?.message}
          {...register('password')}
        />

        <FormInput
          label="Confirm Password"
          type="password"
          placeholder="Re-enter your password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          <UserPlus className="h-4 w-4" />
          {isSubmitting ? 'Creating account...' : 'Register Seller Account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
          Sign in instead
        </Link>
      </p>
    </AuthLayout>
  );
};
