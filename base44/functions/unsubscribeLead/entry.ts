import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { verifyUnsubscribeToken } from '../../shared/unsubscribeToken.ts';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const { id, token } = await req.json().catch(() => ({}));

        if (!id) {
            return Response.json({ error: 'Missing lead ID' }, { status: 400 });
        }

        // The link carries a per-lead token, so knowing an id alone is not enough.
        const isValid = await verifyUnsubscribeToken(String(id), token);
        if (!isValid) {
            return Response.json({ error: 'Invalid or expired unsubscribe link' }, { status: 403 });
        }

        // Unsubscribing marks the lead instead of destroying it: the admin keeps the
        // contact record, and birthday emails skip anyone with unsubscribed = true.
        await base44.asServiceRole.entities.LeadInquiry.update(id, { unsubscribed: true });

        console.log(`✅ Lead ${id} unsubscribed`);
        return Response.json({ success: true });

    } catch (error) {
        console.error('❌ unsubscribeLead error:', error);
        return Response.json({ success: false, error: 'Unsubscribe failed' }, { status: 500 });
    }
});