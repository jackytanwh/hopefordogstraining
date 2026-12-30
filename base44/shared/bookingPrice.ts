// Server-side authoritative pricing for a booking.
// Mirrors the booking form's pricing rules so the payable amount can be
// verified on the server before a payment is created or confirmed.

const SERVICE_CATALOG: Record<string, { base: number; sessions: number }> = {
  kinder_puppy_in_home: { base: 520, sessions: 4 },
  kinder_puppy_fyog: { base: 520, sessions: 4 },
  basic_manners_in_home: { base: 720, sessions: 6 },
  basic_manners_fyog: { base: 720, sessions: 6 },
  basic_manners_group_class: { base: 520, sessions: 7 },
  adore_hdb_approval: { base: 480, sessions: 4 },
  canine_assessment: { base: 158, sessions: 1 },
  behavioural_modification: { base: 358, sessions: 2 },
  on_demand_1_session: { base: 130, sessions: 1 },
  on_demand_2_sessions: { base: 240, sessions: 2 },
  on_demand_3_sessions: { base: 330, sessions: 3 },
};

const PRODUCT_PRICES: Record<string, number> = {
  'flea & tick defence plus': 25.6,
  'puppy playtime starter kit - s': 37.16,
  'puppy playtime starter kit - m': 43.55,
  'puppy playtime starter kit - l': 47.32,
};

const KINDER_BASE = 520;
const KINDER_EXTRA = 260;
const FYOG_BASE = 720;
const FYOG_EXTRA = 360;
const RESTRICTED_BREED_BASE = 588;
const SENTOSA_PER_SESSION = 10;
const TOLERANCE = 0.02;

const num = (value: any, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

const normalizeName = (name: any) =>
  String(name || '')
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

// The only product the app ever hands out free (complimentary gift).
const COMPLIMENTARY_PRODUCTS = ['flea & tick defence plus'];

function computeProductsTotal(booking: any) {
  const items = Array.isArray(booking?.product_selections) ? booking.product_selections : [];
  let total = 0;
  for (const item of items) {
    const qty = Math.max(0, num(item?.quantity, 1));
    const key = normalizeName(item?.product_name);
    const catalogPrice = PRODUCT_PRICES[key];
    const isComplimentary = COMPLIMENTARY_PRODUCTS.includes(key) && num(item?.discounted_price, -1) === 0;
    const unitPrice = isComplimentary
      ? 0
      : (catalogPrice !== undefined ? catalogPrice : Math.max(0, num(item?.discounted_price, 0)));
    total += unitPrice * qty;
  }
  return round2(total);
}

export function computeBookingComponents(booking: any) {
  const type = String(booking?.service_type || '');
  const catalog = SERVICE_CATALOG[type];
  if (!catalog) return null;

  const furkids = Array.isArray(booking?.furkids) ? booking.furkids : [];
  const adoptedCount = furkids.filter((f: any) => f && f.is_adopted).length;
  // Never trust the stored count alone — the furkid list is part of the same record.
  const participantCount = Math.max(
    1,
    num(booking?.number_of_furkids, 0),
    num(booking?.number_of_clients, 0),
    furkids.length
  );

  let base = catalog.base;
  let adoptionDiscount = 0;

  if (type === 'basic_manners_group_class') {
    base = catalog.base * participantCount;
    adoptionDiscount = adoptedCount * catalog.base * 0.1;
  } else if (type === 'kinder_puppy_in_home' || type === 'kinder_puppy_fyog') {
    base = KINDER_BASE + KINDER_EXTRA * (participantCount - 1);
    adoptionDiscount = adoptedCount * (base / participantCount) * 0.1;
  } else if (type === 'basic_manners_fyog') {
    base = FYOG_BASE + FYOG_EXTRA * (participantCount - 1);
    furkids.forEach((furkid: any, index: number) => {
      if (furkid && furkid.is_adopted) {
        adoptionDiscount += (index === 0 ? FYOG_BASE : FYOG_EXTRA) * 0.1;
      }
    });
  } else if (type === 'behavioural_modification') {
    const restricted = String(booking?.furkid_breed || '').toLowerCase().includes('restricted breed');
    base = restricted ? RESTRICTED_BREED_BASE : catalog.base;
    adoptionDiscount = booking?.is_adopted ? base * 0.1 : 0;
  } else {
    adoptionDiscount = booking?.is_adopted ? base * 0.1 : 0;
  }

  const sentosa = booking?.is_sentosa_booking ? SENTOSA_PER_SESSION * catalog.sessions : 0;

  return {
    base: round2(base),
    adoptionDiscount: round2(adoptionDiscount),
    sentosa: round2(sentosa),
    products: computeProductsTotal(booking),
  };
}

// The promo code a booking may use: active and still under its usage cap.
async function findUsablePromo(base44: any, code: any) {
  if (!code) return null;
  const codes = await base44.asServiceRole.entities.PromoCode
    .filter({ code: String(code).trim().toUpperCase() })
    .catch(() => []);
  return (codes || []).find(
    (p: any) => p && p.active && (!p.max_uses || num(p.usage_count, 0) < num(p.max_uses, 0))
  ) || null;
}

// All totals this booking could legitimately have (with and without a valid promo code).
export async function getVerifiedTotals(base44: any, booking: any): Promise<number[] | null> {
  const components = computeBookingComponents(booking);
  if (!components) return null;

  const trainingTotal = round2(components.base - components.adoptionDiscount + components.sentosa);
  const subtotal = round2(trainingTotal + components.products);
  const totals = [Math.max(0, subtotal)];

  const code = booking?.promo_code;
  if (code) {
    const promo = await findUsablePromo(base44, code);
    if (promo) {
      const value = num(promo.discount_value, 0);
      const discount = promo.discount_type === 'percentage'
        ? (trainingTotal * value) / 100
        : Math.min(value, trainingTotal);
      totals.push(Math.max(0, round2(subtotal - discount)));
    }
  }

  return totals;
}

// Consumes one use of the promo code a booking actually applied. This runs on the
// server because the browser's counter is not trusted (and cannot write the record),
// so a capped code reaches its limit instead of being reusable forever.
export async function consumePromoUsage(base44: any, booking: any): Promise<boolean> {
  const promo = await findUsablePromo(base44, booking?.promo_code);
  if (!promo) return false;

  // findUsablePromo already confirmed the code is active and under its cap.
  await base44.asServiceRole.entities.PromoCode.update(promo.id, {
    usage_count: num(promo.usage_count, 0) + 1,
  });
  return true;
}

export function bookingTotalIsVerified(storedTotal: any, totals: number[]): boolean {
  const stored = Number(storedTotal);
  if (!Number.isFinite(stored) || stored <= 0) return false;
  return totals.some((total) => Math.abs(total - stored) <= TOLERANCE);
}

export function paidAmountMatches(paidAmount: any, expectedAmount: any): boolean {
  const paid = Number(paidAmount);
  const expected = Number(expectedAmount);
  if (!Number.isFinite(paid) || !Number.isFinite(expected) || expected <= 0) return false;
  return Math.abs(paid - expected) <= TOLERANCE;
}