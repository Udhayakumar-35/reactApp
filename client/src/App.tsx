import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { SellerLayout } from './components/layout/SellerLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { VerifyOtpPage } from './pages/auth/VerifyOtpPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { AddCarPage } from './pages/cars/AddCarPage';
import { MyCarsPage } from './pages/cars/MyCarsPage';
import { CarDetailPage } from './pages/cars/CarDetailPage';
import { PaymentsPage } from './pages/payments/PaymentsPage';
import { TransactionsPage } from './pages/transactions/TransactionsPage';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { AiVerificationPage } from './pages/verification/AiVerificationPage';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              borderRadius: '10px',
              background: '#0F172A',
              color: '#F8FAFC',
              fontSize: '13px',
            },
          }}
        />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-otp" element={<VerifyOtpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<SellerLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/cars" element={<MyCarsPage />} />
              <Route path="/cars/new" element={<AddCarPage />} />
              <Route path="/cars/:id" element={<CarDetailPage />} />
              <Route path="/cars/:id/edit" element={<AddCarPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/verification" element={<AiVerificationPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
