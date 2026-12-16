# AutoVault — Car Marketplace Seller Portal

A responsive, frontend-only **Seller-Side Car Marketplace Web Application** built with React, TypeScript, and Tailwind CSS. It provides the complete seller workflow—from account registration and multi-step vehicle submission to document verification tracking, Razorpay Test Mode billing, and sale closure—persisted locally in the browser using `localStorage` and `IndexedDB`.

---

## Key Features

- **Seller Authentication & Onboarding**
  - Registration, sign-in, OTP verification, forgot/reset password, and protected routes.
  - Persistent seller session management with field-level Zod validation and toast feedback.
- **Seller Dashboard & Analytics**
  - Summary KPIs across Total Submitted, Active, Pending Verification, Rejected, Expired/Deactivated, and Sold listings (plus Draft count).
  - Financial overview displaying available advance balance, 1% monthly listing charge, next payment due date, and low-balance alerts.
  - Interactive Recharts visualizations for monthly payments/deductions and listing status distribution.
- **7-Step Add New Car Wizard & Drafts**
  - Step-by-step submission covering Basic Details, Specifications, Condition & History, Price & Location, Categorized Multi-Image Upload, Private Document Upload (`RC`, `Insurance`, `PUC`, `Service Records`, `Other`), and Final Listing Preview.
  - Save drafts at any step and resume editing later from **My Cars**.
- **My Cars & Listing Lifecycle**
  - Filterable grid and table views (`All`, `Active`, `Pending`, `Rejected`, `Expired`, `Suspended`, `Sold`, `Drafts`) with keyword search.
  - Advance-gated **Proceed to Active Listing** workflow (enabled only after the initial listing advance is paid).
  - **Mark as Sold** confirmation modal displaying closing charge (3–5% rule) and estimated refund breakdown.
  - Permanent removal of `Draft`, `Rejected`, and `Sold` listings with warning confirmation and full IndexedDB cleanup.
- **Razorpay Test Mode Payments & Ledger**
  - Initial listing advance (10–12% rule), monthly 1% listing fee (enforced once per calendar month), and advance balance top-ups via **Razorpay Checkout (Test Mode Only)**.
  - Failed or cancelled Razorpay attempts are logged as `Failed` transactions and generate unread notifications with failure details.
  - Complete transaction history with filter controls and printable receipt modal.
- **Document Verification & Insights Display**
  - Verifies uploaded vehicle documents strictly by upload presence (`Matched` when uploaded, `Missing` when absent—no document content inspection).
  - Displays non-binding price range references and vehicle condition summaries alongside seller-set pricing.
- **Notifications, Profile & Settings**
  - Notification center with unread counters, read/unread filters, and direct navigation to listings.
  - Profile management (personal details, avatar upload, password update) and browser storage metrics with one-click **Reset App Data**.

---

## Tech Stack

- **UI & Routing**: React 18, TypeScript, Tailwind CSS, React Router DOM, Lucide React
- **Forms & Validation**: React Hook Form, Zod (`@hookform/resolvers`)
- **Charts & Feedback**: Recharts, React Hot Toast
- **Build Tooling**: Vite
- **Browser Storage**: `localStorage` (lightweight JSON records) + `IndexedDB` (binary `Blob` storage for vehicle photos, avatars, and private documents)
- **Payments**: Razorpay Checkout (`https://checkout.razorpay.com/v1/checkout.js`, Test Mode `rzp_test_*` keys only)

---

## Project Structure

```text
carMarketplace/
├── .gitignore
├── package.json
├── vercel.json                  # Root Vercel build & SPA rewrite configuration
└── client/
    ├── .env.example             # Environment variable template
    ├── index.html               # App entry + Razorpay Checkout script
    ├── package.json
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── vercel.json              # Client-root Vercel SPA rewrite configuration
    ├── vite.config.ts
    └── src/
        ├── App.tsx              # Application routes & protected layout
        ├── context/             # AuthContext (session hydration & logout)
        ├── lib/
        │   ├── api.ts           # Frontend API adapter
        │   ├── localBackend.ts  # LocalStorage + IndexedDB service layer
        │   ├── mediaDb.ts       # IndexedDB binary file store
        │   ├── razorpay.ts      # Razorpay Test Mode Checkout wrapper
        │   └── formatters.ts    # Currency, date, file size formatters
        ├── components/          # Reusable UI, Layout (Sidebar/Navbar), Cars, Modals
        ├── pages/               # Auth, Dashboard, My Cars, Add Car, Payments, Transactions, Verification, Notifications, Profile, Settings
        └── types/               # TypeScript domain interfaces
```

---

## Environment Configuration

Create `client/.env` from `client/.env.example` and configure your public Razorpay Test Mode Key ID:

```env
VITE_RAZORPAY_KEY_ID=rzp_test_your_key_here
```

- Only `rzp_test_...` keys are accepted (`rzp_live_...` keys are rejected).
- No `key_secret`, hashing, or server-side signature verification is used.
- `client/.env` is excluded by `.gitignore` and will not be committed to GitHub.

---

## Data Storage & Privacy Model

- **Local Persistence**: Account metadata, car listings, payment records, transactions, and notifications are stored in the user's browser `localStorage` (`autovault_seller_store_v1`, `autovault_seller_token`), while binary photos, avatars, and private documents are stored in browser `IndexedDB` (`autovault_media_db`).
- **Private Documents**: Uploaded RC, Insurance, PUC, and service documents are never exposed via public routes and are accessed solely via seller-owned download requests.
- **Device Isolation**: Because data lives in each browser's local storage and IndexedDB, each device maintains independent local state unless connected to a hosted backend database.

---

## Deployment on Vercel

This repository includes preconfigured SPA rewrite rules (`vercel.json` and `client/vercel.json`) so client-side routes work on direct page loads and refreshes.

1. Push the repository to GitHub (`.gitignore` automatically excludes `node_modules/`, `dist/`, `.env*`, and build artifacts).
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Either keep the project root as `./` (uses root `vercel.json`) or set **Root Directory** to `client` (uses `client/vercel.json` with Vite defaults).
4. Under **Project Settings > Environment Variables**, add:
   - **Name**: `VITE_RAZORPAY_KEY_ID`
   - **Value**: `rzp_test_...`
5. Click **Deploy** to publish your live HTTPS URL.
