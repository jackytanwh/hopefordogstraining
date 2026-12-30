import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import { computeBookingComponents, getVerifiedTotals, consumePromoUsage } from '../../shared/bookingPrice.ts';
import { findSlotConflicts } from '../../shared/slotAvailability.ts';

const round2 = (value: number) => Math.round(value * 100) / 100;

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await req.json().catch(() => ({}));
    if (!payload || !payload.service_type) {
      return Response.json({ error: 'service_type is required' }, { status: 400 });
    }

    // Price is always derived from the server's own rules, never from the request.
    const components = computeBookingComponents(payload);
    if (!components) {
      return Response.json({ error: 'Unknown service type' }, { status: 400 });
    }

    const totals = await getVerifiedTotals(base44, payload);
    if (!totals || totals.length === 0) {
      return Response.json({ error: 'This booking could not be priced' }, { status: 400 });
    }

    // totals[0] is the subtotal without a promo code; a second entry exists only
    // when the submitted promo code is active and still usable.
    const total = totals.length > 1 ? totals[1] : totals[0];
    const promoDiscount = totals.length > 1 ? round2(totals[0] - total) : 0;

    // Availability is re-checked here because the booking form's slot filter runs in
    // the browser and can be bypassed; without this a caller could claim every slot.
    const conflicts = await findSlotConflicts(base44, payload.service_type, payload.session_dates, user.id);
    if (conflicts.length > 0) {
      return Response.json({ error: conflicts[0] }, { status: 409 });
    }

    const bookingData: Record<string, any> = {
      ...payload,
      booking_status: 'pending',
      base_price: components.base,
      adoption_discount: components.adoptionDiscount,
      weekend_surcharge: 0,
      total_sentosa_surcharge: components.sentosa,
      products_total: components.products,
      promo_discount: promoDiscount,
      total_price: total,
      reminder_sent: false,
    };
    delete bookingData.confirmation_date;
    delete bookingData.pending_alert_sent_at;

    // Created with the caller's own token so the booking stays theirs.
    const booking = await base44.entities.Booking.create(bookingData);

    // A used promo code is counted here, on the server, where the browser cannot
    // skip it; totals[1] exists only when the submitted code was still usable.
    if (totals.length > 1) {
      await consumePromoUsage(base44, bookingData).catch((error) => {
        console.error('❌ Could not record promo usage:', error?.message);
      });
    }

    return Response.json({ booking });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}