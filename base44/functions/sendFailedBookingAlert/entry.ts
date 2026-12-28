import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import { escapeHtml } from '../../shared/escapeHtml.ts';

// Server-to-server only: invoked by hitpayWebhook when a payment fails.
// The caller passes a booking id and an internal token; everything shown in the
// email is re-derived from the stored booking, never from request values.
Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const body = await req.json().catch(() => ({}));
        const { bookingId, internalToken } = body || {};

        const expectedToken = Deno.env.get("HITPAY_SALT");
        if (!expectedToken || internalToken !== expectedToken) {
            return Response.json({ error: 'Forbidden' }, { status: 403 });
        }

        if (!bookingId) {
            return Response.json({ error: 'bookingId is required' }, { status: 400 });
        }

        const booking = await base44.asServiceRole.entities.Booking
            .get(bookingId)
            .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        if (!booking) {
            return Response.json({ error: 'Booking not found' }, { status: 404 });
        }

        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
        const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL");

        if (!RESEND_API_KEY) {
            return Response.json({ error: 'RESEND_API_KEY not configured' }, { status: 500 });
        }

        const clientName = booking.client_name || booking.clients?.[0]?.client_name || 'Unknown Client';
        const clientEmail = booking.client_email || booking.clients?.[0]?.client_email || '';
        const clientMobile = booking.client_mobile || booking.clients?.[0]?.client_mobile || '';
        const serviceName = booking.service_name || 'Unknown Service';
        const errorReason = `Payment ${booking.booking_status === 'failed' ? 'failed' : 'unsuccessful'}`;

        const { Resend } = await import('npm:resend');
        const resend = new Resend(RESEND_API_KEY);
        const fromAddress = RESEND_FROM_EMAIL || 'onboarding@resend.dev';

        const subject = `⚠️ Failed Booking: ${clientName} — ${serviceName}`;

        const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 20px; margin-bottom: 16px;">
                <h2 style="color: #dc2626; margin: 0 0 8px 0;">⚠️ Unsuccessful Booking Alert</h2>
                <p style="color: #7f1d1d; margin: 0; font-size: 14px;">A client attempted to book but the payment was unsuccessful.</p>
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 10px 0; color: #64748b; font-weight: 600; width: 40%;">Booking ID</td>
                    <td style="padding: 10px 0; color: #1e293b;">${escapeHtml(booking.id)}</td>
                </tr>
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Client Name</td>
                    <td style="padding: 10px 0; color: #1e293b;">${escapeHtml(clientName)}</td>
                </tr>
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Client Email</td>
                    <td style="padding: 10px 0; color: #1e293b;">${escapeHtml(clientEmail) || 'N/A'}</td>
                </tr>
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Client Mobile</td>
                    <td style="padding: 10px 0; color: #1e293b;">${escapeHtml(clientMobile) || 'N/A'}</td>
                </tr>
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Service</td>
                    <td style="padding: 10px 0; color: #1e293b;">${escapeHtml(serviceName)}</td>
                </tr>
                <tr>
                    <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Failure Reason</td>
                    <td style="padding: 10px 0; color: #dc2626;">${escapeHtml(errorReason)}</td>
                </tr>
            </table>
            <p style="font-size: 12px; color: #94a3b8; margin-top: 24px;">You may want to follow up with this client directly.</p>
        </div>`;

        await resend.emails.send({
            from: fromAddress,
            to: [Deno.env.get("ADMIN_EMAIL")],
            subject,
            html,
        });

        console.log(`✅ Failed booking alert sent for booking ${booking.id}`);
        return Response.json({ success: true });

    } catch (error) {
        console.error('❌ sendFailedBookingAlert error:', error);
        return Response.json({ success: false, error: error.message }, { status: 500 });
    }
});