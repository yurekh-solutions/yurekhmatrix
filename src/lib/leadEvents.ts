type LeadEvent = 'buyer_material_inquiry_accepted' | 'buyer_rfq_accepted';

type InstrumentedWindow = Window & {
  __RITZYARD_PRERENDER__?: boolean;
  dataLayer?: Array<{ event: LeadEvent }>;
};

const runtime = typeof window === 'undefined' ? undefined : window as InstrumentedWindow;
export const isPrerender = runtime?.__RITZYARD_PRERENDER__ === true;

// Enable only after the site has approved an analytics configuration and its consent policy.
export function recordAcceptedLead(event: LeadEvent) {
  if (!runtime || isPrerender || import.meta.env.VITE_ENABLE_LEAD_EVENTS !== 'true') return;
  try {
    (runtime.dataLayer ??= []).push({ event });
  } catch {
    // Analytics must never turn an accepted form submission into an error.
  }
}
