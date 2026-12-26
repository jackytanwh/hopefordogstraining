const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

/**
 * Works out the new pricing fields for a booking after one of its sessions is removed.
 * The service fee (and its discounts/surcharges) is prorated across the remaining
 * sessions; product purchases are kept as they are.
 */
export function calculateSessionRemovalUpdate(booking) {
  const totalSessions = (booking?.session_dates || []).length;
  const products = round2(booking?.products_total || 0);
  const currentTotal = round2(booking?.total_price || 0);

  if (totalSessions <= 1) {
    return {
      base_price: 0,
      adoption_discount: 0,
      promo_discount: 0,
      weekend_surcharge: 0,
      total_sentosa_surcharge: 0,
      total_price: products,
      deducted: round2(currentTotal - products),
    };
  }

  const factor = (totalSessions - 1) / totalSessions;
  const scaled = {
    base_price: round2((booking.base_price || 0) * factor),
    adoption_discount: round2((booking.adoption_discount || 0) * factor),
    promo_discount: round2((booking.promo_discount || 0) * factor),
    weekend_surcharge: round2((booking.weekend_surcharge || 0) * factor),
    total_sentosa_surcharge: round2((booking.total_sentosa_surcharge || 0) * factor),
  };

  const serviceTotal = Number(booking.base_price) > 0
    ? round2(scaled.base_price - scaled.adoption_discount - scaled.promo_discount + scaled.weekend_surcharge + scaled.total_sentosa_surcharge)
    : round2((currentTotal - products) * factor);

  const newTotal = round2(serviceTotal + products);

  return {
    ...scaled,
    total_price: newTotal,
    deducted: round2(currentTotal - newTotal),
  };
}