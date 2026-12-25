// Razorpay checkout loader. Fixes the "window.Razorpay is not a constructor" bug.

let loadingPromise: Promise<void> | null = null;

export function loadRazorpayScript(): Promise<void> {
  if (loadingPromise) return loadingPromise;
  if ((window as any).Razorpay) return Promise.resolve();
  loadingPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load Razorpay"));
    document.body.appendChild(s);
  });
  return loadingPromise;
}

export interface CheckoutOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: { color?: string };
  handler: (response: any) => void;
  modal?: { ondismiss?: () => void };
}

export async function openCheckout(options: CheckoutOptions): Promise<void> {
  await loadRazorpayScript();
  // @ts-ignore
  const rz = new window.Razorpay(options);
  rz.open();
}
