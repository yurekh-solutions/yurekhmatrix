// API Integration Service for yurekhmatrix
// Connects to backendmatrix for RFQ submissions

const NEW_BACKEND = 'https://backendmatrix-ritzyard.onrender.com/api';

/**
 * Get the appropriate API URL based on the current environment
 */
const getApiUrl = (): string => {
  // Always prefer the env var if set
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:5000/api';
    }
  }

  // Production fallback
  return NEW_BACKEND;
};

const API_BASE_URL = getApiUrl();

export const waitForApiReady = async (): Promise<boolean> => {
  const deadline = Date.now() + 60000;
  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return false;
    try {
      const response = await fetch(`${API_BASE_URL}/health`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(Math.min(10000, remaining)),
      });
      if (response.ok) {
        const health = await response.json();
        // Older servers report liveness only; accept them during rollout.
        if (health?.success === true && health.ready !== false) return true;
      }
    } catch {
      // The probe is safe to repeat during a startup or network interruption.
    }
    await new Promise(resolve => setTimeout(resolve, Math.max(0, Math.min(2000, deadline - Date.now()))));
  }
};

export const requestUnits = ['MT', 'kg', 'g', 'units', 'pcs', 'bars', 'bags', 'boxes', 'sheets', 'rolls', 'bundles', 'm', 'ft', 'sq ft', 'sq m', 'm³', 'L'];
export const validRequestQuantity = (quantity: number) =>
  Number.isFinite(quantity) && quantity > 0 && quantity <= 1e9 && Number(quantity.toFixed(6)) === quantity;

export interface BuyerOrderLine {
  productName: string;
  sku?: string;
  unit: string;
  orderedQuantity: number;
  shippedQuantity: number;
  cancelledQuantity: number;
}

export interface RFQSubmission {
  customerName: string;
  company: string;
  location: string;
  email: string;
  phone: string;
  items: Array<{
    productId: string;
    productName: string;
    category: string;
    brand: string;
    grade: string;
    quantity: number;
    unit?: string;
  }>;
  totalItems: number;
}

export const submitRFQ = async (rfqData: RFQSubmission): Promise<{ success: boolean; message: string; rfqNumber?: string }> => {
  const unavailable = 'The service is temporarily unavailable. Your RFQ was not sent. Please try again shortly.';
  const unconfirmed = 'We could not confirm your RFQ was received. Check your RFQs before submitting again.';
  if (!(await waitForApiReady())) return { success: false, message: unavailable };

  try {
    // A failed response can follow a successful write. Never automatically resend this request.
    const response = await fetch(`${API_BASE_URL}/rfqs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rfqData),
      credentials: 'omit',
      signal: AbortSignal.timeout(90000),
    });
    const data = await response.json().catch(() => null);
    if (response.status === 503 && data?.code === 'API_NOT_READY') {
      return { success: false, message: unavailable };
    }
    if (response.status >= 400 && response.status < 500 && response.status !== 408 && data?.success === false) {
      return { success: false, message: data?.message || 'The RFQ was not accepted. Please review your details.' };
    }
    if (!response.ok || typeof data?.success !== 'boolean') {
      return { success: false, message: unconfirmed };
    }
    return {
      success: data.success,
      message: data.message || (data.success ? 'RFQ submitted successfully.' : 'The RFQ was not accepted.'),
      rfqNumber: data.success ? data.rfqNumber || undefined : undefined,
    };
  } catch {
    return { success: false, message: unconfirmed };
  }
};

// Export API URL for other modules
export { getApiUrl, API_BASE_URL };
