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

// Captured before any global patch so the readiness probe can never re-enter it.
const rawFetch: typeof fetch =
  typeof window !== 'undefined' ? window.fetch.bind(window) : (input, init) => fetch(input, init);

const isLoopbackHost = (hostname: string): boolean =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';

const hostOf = (url: string): string => {
  try {
    return new URL(url, typeof window !== 'undefined' ? window.location.href : 'http://localhost').hostname;
  } catch {
    return '';
  }
};

export const waitForApiReady = async (apiUrl: string = API_BASE_URL): Promise<boolean> => {
  const deadline = Date.now() + 60000;
  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return false;
    try {
      const response = await rawFetch(`${apiUrl}/health`, {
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

/**
 * One shared readiness wait per backend base URL so the several requests a page
 * fires on mount queue behind a single wake-up probe instead of failing at once.
 */
const readyGates = new Map<string, { pending: Promise<boolean> | null; readyUntil: number }>();

export const ensureApiReady = (apiUrl: string = API_BASE_URL): Promise<boolean> => {
  // A locally running backend never sleeps; waiting would only stall development.
  if (isLoopbackHost(hostOf(apiUrl))) return Promise.resolve(true);
  const gate = readyGates.get(apiUrl) || { pending: null, readyUntil: 0 };
  readyGates.set(apiUrl, gate);
  if (Date.now() < gate.readyUntil) return Promise.resolve(true);
  if (!gate.pending) {
    gate.pending = waitForApiReady(apiUrl).then((ready) => {
      gate.pending = null;
      if (ready) gate.readyUntil = Date.now() + 20000;
      return ready;
    });
  }
  return gate.pending;
};

const forgetApiReady = (apiUrl: string): void => {
  const gate = readyGates.get(apiUrl);
  if (gate) gate.readyUntil = 0;
};

const API_SEGMENT = '/api/';

// Requests are only held when they target the exact backend this app is
// configured for. CDNs, uploads and third-party /api/ paths pass through.
const API_ORIGIN = (() => {
  try {
    return new URL(API_BASE_URL, typeof window !== 'undefined' ? window.location.href : 'http://localhost').origin;
  } catch {
    return '';
  }
})();

// The gate may delay a request but must never hang it, so the wait is capped
// far below the browser timeout and the request goes out once the cap is hit.
const MAX_GATE_WAIT_MS = 20000;

const originOf = (url: string): string => {
  try {
    return new URL(url, typeof window !== 'undefined' ? window.location.href : 'http://localhost').origin;
  } catch {
    return '';
  }
};

const apiBaseFromUrl = (url: string): string | null => {
  const index = url.indexOf(API_SEGMENT);
  if (!API_ORIGIN || index === -1) return null;
  if (originOf(url) !== API_ORIGIN) return null;
  return `${API_ORIGIN}${url.slice(index, index + API_SEGMENT.length - 1)}`;
};

/**
 * Readiness wait with a hard ceiling. Resolving false on timeout is deliberate:
 * the caller still issues the request, so a stalled probe costs a delay and
 * never turns into a blocked or failed call.
 */
const waitBounded = (apiUrl: string): Promise<boolean> => {
  let timer: ReturnType<typeof setTimeout> = undefined;
  const cap = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), MAX_GATE_WAIT_MS);
  });
  return Promise.race([ensureApiReady(apiUrl).catch(() => false), cap]).finally(() => {
    if (timer) clearTimeout(timer);
  });
};

/**
 * Queue backend calls on the configured API origin behind one shared wake-up
 * probe. Render's edge answers a sleeping instance without CORS headers, so a
 * request fired during cold start surfaces as a CORS / "Failed to fetch" error
 * even though the API itself is configured correctly. The gate is fail-open:
 * it only ever adds a bounded delay, arguments and callers stay untouched.
 */
export const installApiReadinessGate = (): void => {
  if (typeof window === 'undefined' || (window as any).__ritzyardApiReadyGate) return;
  (window as any).__ritzyardApiReadyGate = true;
  const nativeFetch = rawFetch;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let base: string | null = null;
    try {
      const url =
        typeof input === 'string' ? input
          : input instanceof URL ? input.href
            : (input as Request).url;
      base = apiBaseFromUrl(url);
    } catch {
      base = null;
    }
    if (!base) return nativeFetch(input as RequestInfo, init);
    await waitBounded(base);
    try {
      return await nativeFetch(input as RequestInfo, init);
    } catch (error) {
      try {
        // Readiness can go stale if the instance sleeps mid-session; read-only
        // requests are safe to run once more after a fresh wake-up.
        const method = (init?.method || (input as Request).method || 'GET').toUpperCase();
        const aborted = error instanceof DOMException && error.name === 'AbortError';
        if (aborted || method !== 'GET' || init?.body) throw error;
        forgetApiReady(base);
        await waitBounded(base);
        return await nativeFetch(input as RequestInfo, init);
      } catch {
        throw error;
      }
    }
  };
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
