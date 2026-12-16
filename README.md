# AutoVault — Car Marketplace Seller Portal (Frontend)

A responsive **Seller-Side Car Marketplace Web Application** built with React, TypeScript, and Tailwind CSS, featuring browser `localStorage` persistence and **Razorpay Test Mode** checkout.

> **Architecture Note**: This is a pure **frontend-only** application with **no MongoDB, no backend server, and no auto-seeded demo data**. Seller accounts, listings, images, private documents, notifications, verification status, and Razorpay test payments are persisted locally in the browser (`localStorage`).

---

## Tech Stack

- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS** (navy sidebar `#0F172A`, light-grey canvas `#F8FAFC`, semantic status badges, Inter typography)
- **React Router DOM** (protected seller routes & dashboard layout)
- **React Hook Form** + **Zod** (multi-step wizard & form validation)
- **Recharts** (monthly payments & listing status analytics)
- **Lucide React** & **React Hot Toast**
- **Razorpay Checkout (Test Mode Only)** via `https://checkout.razorpay.com/v1/checkout.js` without order hashing, encryption, or secret keys

---

## Running from VS Code

1. Open `d:\carMarketplace` in VS Code.
2. Open the Integrated Terminal (`` Ctrl+` ``) and run:
   ```powershell
   npm run dev
   ```
   *(Or run `cd client && npm run dev`.)*
3. Open `http://localhost:5173` in your browser and register a new seller account at `/register`.

---

## Razorpay Test Mode Configuration

1. Set your public **Razorpay Test Key ID** (`rzp_test_...`) in `client/.env` locally (`VITE_RAZORPAY_KEY_ID=rzp_test_...`) and in Vercel Project **Environment Variables** for production.
2. Only `rzp_test_...` keys are accepted. No `key_secret`, hashing, or server-side signature verification is used.

---

## Build Verification

```powershell
cd client
npm run build
```
