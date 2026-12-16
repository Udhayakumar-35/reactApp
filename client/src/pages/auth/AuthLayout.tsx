import React from 'react';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-5/12 bg-navy-900 text-white p-12 flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight">AutoVault</span>
              <span className="block text-xs text-slate-400">Seller Management Portal</span>
            </div>
          </div>

          <h2 className="mt-14 text-3xl font-bold tracking-tight leading-snug">
            Sell vehicles faster with transparent verification &amp; billing.
          </h2>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
            Submit detailed car listings, manage private compliance documents securely, monitor
            advance balances, and close sales from one dedicated seller workspace.
          </p>

          <ul className="mt-10 space-y-4 text-sm text-slate-200">
            {[
              '7-step guided vehicle submission with draft saving',
              'Private document vault for RC, Insurance & PUC',
              'Transparent advance & monthly billing ledger',
              'AI-assisted verification & damage inspection display',
            ].map((item) => (
              <li key={item} className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-500">
          &copy; {new Date().getFullYear()} AutoVault Car Marketplace. Seller Portal.
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col justify-center px-4 py-10 sm:px-8 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-base font-bold text-slate-900">AutoVault Seller Portal</span>
          </div>

          <div className="card p-6 sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
