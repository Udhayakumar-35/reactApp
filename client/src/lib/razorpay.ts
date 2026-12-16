interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
}

interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
    step?: string;
  };
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: RazorpayFailureResponse) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

export function getRazorpayTestKey(): string {
  return import.meta.env.VITE_RAZORPAY_KEY_ID?.trim() || '';
}

export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      setTimeout(() => resolve(Boolean(window.Razorpay)), 3500);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface StartRazorpayTestPaymentParams {
  amountInInr: number;
  description: string;
  sellerName?: string;
  sellerEmail?: string;
  sellerMobile?: string;
}

/**
 * Opens Razorpay Checkout strictly in frontend Test Mode without order hashing or signature encryption.
 */
export async function startRazorpayTestPayment(
  params: StartRazorpayTestPaymentParams
): Promise<string> {
  const key = getRazorpayTestKey();
  if (!key) {
    throw new Error(
      'CONFIG_ERROR: Set VITE_RAZORPAY_KEY_ID=rzp_test_... in client/.env (or Vercel Environment Variables) and restart/redeploy.'
    );
  }
  if (!key.startsWith('rzp_test_')) {
    throw new Error(
      'CONFIG_ERROR: Only Razorpay Test Mode keys (rzp_test_...) are permitted in VITE_RAZORPAY_KEY_ID.'
    );
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Unable to load Razorpay Checkout script. Please check your internet connection.');
  }

  const RazorpayCtor = window.Razorpay;

  return new Promise((resolve, reject) => {
    let settled = false;

    const rzp = new RazorpayCtor({
      key,
      amount: Math.max(100, Math.round(params.amountInInr * 100)),
      currency: 'INR',
      name: 'AutoVault Seller Portal',
      description: `${params.description} (Test Mode)`,
      prefill: {
        name: params.sellerName || '',
        email: params.sellerEmail || '',
        contact: params.sellerMobile || '',
      },
      theme: {
        color: '#2563EB',
      },
      handler: (response) => {
        if (settled) return;
        settled = true;
        resolve(response.razorpay_payment_id || `pay_test_${Date.now()}`);
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          reject(new Error('Checkout window was closed or cancelled before completing the payment.'));
        },
      },
    });

    rzp.on('payment.failed', (resp) => {
      if (settled) return;
      settled = true;
      const err = resp.error || {};
      const parts = [err.description || 'Payment was declined by Razorpay Test Gateway.'];
      if (err.reason) parts.push(`Reason: ${err.reason}`);
      if (err.step) parts.push(`Step: ${err.step}`);
      if (err.code) parts.push(`Code: ${err.code}`);
      reject(new Error(parts.join(' • ')));
    });

    rzp.open();
  });
}
