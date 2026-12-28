import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import { escapeHtml } from '../../shared/escapeHtml.ts';

function getClientEmails(booking) {
  const emails = [];
  if (booking.client_email) emails.push(booking.client_email);
  if (booking.clients && booking.clients.length > 0) {
    for (const c of booking.clients) {
      const email = c.client_email || c.clientEmail || '';
      if (email && !emails.includes(email)) emails.push(email);
    }
  }
  return emails;
}

function getClientName(booking) {
  if (booking.client_name) return booking.client_name;
  if (booking.clients && booking.clients.length > 0) {
    return booking.clients[0].client_name || booking.clients[0].clientName || 'Valued Client';
  }
  return 'Valued Client';
}

function getFurkidName(booking) {
  if (booking.furkid_name) return booking.furkid_name;
  if (booking.furkids && booking.furkids.length > 0) {
    const f = booking.furkids.find(fk => fk?.furkid_name);
    if (f) return f.furkid_name;
  }
  return 'your furkid';
}

function buildPromoSection(furkidName) {
  return '<div style="background: #f0fdf4; border: 1px solid #86efac; border-radius: 12px; padding: 24px; margin: 24px 0; text-align: center;">'
    + '<p style="font-size: 16px; font-weight: 700; color: #166534; margin: 0 0 8px 0;">&#127873; A special gift for you!</p>'
    + '<p style="font-size: 14px; color: #15803d; line-height: 1.6; margin: 0 0 16px 0;">Ready to take the next step with <strong>' + furkidName + '</strong>? Here\'s an exclusive promo code if you wish to enrol for other programs!</p>'
    + '<div style="display: inline-block; background: white; border: 2px dashed #22c55e; border-radius: 8px; padding: 12px 24px; margin-bottom: 12px;">'
    + '<span style="font-size: 16px; font-weight: 600; letter-spacing: 0px; color: #16a34a;">PAWGRESS10</span>'
    + '</div>'
    + '</div>';
}

function buildReviewEmailHtml(rawClientName, rawFurkidName, rawServiceName, isKinderPuppy, isCanineAssessment, isBehaviouralModification) {
  const clientName = escapeHtml(rawClientName);
  const furkidName = escapeHtml(rawFurkidName);
  const serviceName = escapeHtml(rawServiceName);
  const promoHtml = (isKinderPuppy || isCanineAssessment) ? buildPromoSection(furkidName) : '';

  let openingParagraphs;
  if (isCanineAssessment) {
    openingParagraphs = '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 16px 0;">How was your recent experience with us?</p>';
  } else if (isBehaviouralModification) {
    openingParagraphs = '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 16px 0;">Thank you for trusting Hopefordogs Canine Training to support you and <strong>' + furkidName + '</strong>.</p>'
      + '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 16px 0;">It has been a pleasure working with both of you. Behaviour change is rarely a straight line, and I appreciate the time, patience, and consistency you have invested throughout the programme. Every small step forward contributes to long-term success.</p>'
      + '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 16px 0;">Remember that setbacks can happen and are a normal part of the learning process. Progress is often measured over weeks and months rather than days.</p>'
      + '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 16px 0;">Should you encounter any challenges or have questions along the way, please don\'t hesitate to get in touch. I\'m always happy to point you in the right direction.</p>'
      + '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 16px 0;">Should you require additional training sessions, you may book them here:<br/><a href="https://bookings.hopefordogs.sg/bookservice?service=on_demand_training" style="color: #0369a1;">https://bookings.hopefordogs.sg/bookservice?service=on_demand_training</a></p>';
  } else {
    openingParagraphs = '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 16px 0;">What a journey it has been! &#128062; We are so proud of <strong>' + furkidName + '</strong> and the incredible progress made throughout the program.</p>'
      + '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 16px 0;">Your commitment and dedication have made all the difference \u2014 keep up the amazing work!</p>';
  }

  return '<div style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f1f5f9;">'
    + '<div style="background: linear-gradient(135deg, #ffe990 0%, #fde172 100%); padding: 32px 24px; text-align: center; border-radius: 12px 12px 0 0;">'
    + '<img src="https://media.base44.com/images/public/690f36a014bb3e1119479c64/981c2d0c1_DogLogonewSmallCustom.png" alt="Hopefordogs" style="height: 60px; width: auto; object-fit: contain; margin-bottom: 16px;" />'
    + '<h1 style="margin: 0 0 8px 0; font-size: 24px; color: #1b1b42; font-weight: 700;">&#127881; Congratulations!</h1>'
    + '<p style="margin: 0; color: #1b1b42; font-size: 15px;">' + serviceName + ' \u2013 Completed</p>'
    + '</div>'
    + '<div style="background: white; padding: 32px 24px; border: 1px solid #e2e8f0; border-top: none;">'
    + '<p style="font-size: 16px; color: #1e293b; margin: 0 0 16px 0;">Hello <strong>' + clientName + '</strong> and <strong>' + furkidName + '</strong>,</p>'
    + openingParagraphs
    + promoHtml
    + '<div style="background: #fefce8; border: 1px solid #fde68a; border-radius: 12px; padding: 24px; margin: 24px 0; text-align: center;">'
    + '<p style="font-size: 16px; font-weight: 700; color: #92400e; margin: 0 0 8px 0;">We\'d love your feedback!</p>'
    + '<p style="font-size: 14px; color: #78350f; line-height: 1.6; margin: 0 0 20px 0;">If you\'ve enjoyed training with us, a review would mean the world to our small team. It takes less than a minute and helps other furkid families find us!</p>'
    + '<p style="font-size: 20px; margin: 0 0 12px 0; letter-spacing: 2px;">&#11088;&#11088;&#11088;&#11088;&#11088;</p>'
    + '<a href="https://g.page/r/CSi2srpL-Sw7EBM/review" target="_blank" style="display: inline-block; background: #f59e0b; color: white; font-size: 15px; font-weight: 700; text-decoration: none; padding: 14px 28px; border-radius: 8px;">Leave us a Google Review</a>'
    + '</div>'
    + '<p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 16px 0 0 0;">' + (isBehaviouralModification ? 'I wish both of you many happy years together.' : 'Thank you for trusting us to be part of <strong>' + furkidName + '</strong>\'s journey. We hope to see you again soon! &#128021;') + '</p>'
    + '</div>'
    + '<div style="padding: 24px; text-align: center; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; background: #f8fafc;">'
    + '<p style="margin: 0 0 4px 0; font-size: 14px; font-weight: 600; color: #334155;">Hopefordogs Canine Training</p>'
    + '<p style="margin: 0; font-size: 13px; color: #94a3b8;">Educate | Advocate | Empower</p>'
    + '<p style="margin: 12px 0 0 0; font-size: 12px; color: #94a3b8;">WhatsApp: +65 8222 8376</p>'
    + '<p style="margin: 10px 0 0 0;"><a href="https://www.instagram.com/hopefordogscaninetraining/" target="_blank" style="display: inline-flex; align-items: center; gap: 6px; text-decoration: none; color: #e1306c; font-size: 13px; font-weight: 500;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#e1306c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>Follow us!</a></p>'
    + '</div>'
    + '</div>';
}

const KINDER_PUPPY_SERVICE_TYPES = ['kinder_puppy_in_home', 'kinder_puppy_fyog'];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const user = await base44.auth.me();
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    // Calculate today's date in Singapore timezone (SGT = UTC+8)
    const now = new Date();
    const sgOffset = 8 * 60;
    const sgNow = new Date(now.getTime() + (sgOffset + now.getTimezoneOffset()) * 60000);
    const todayStr = sgNow.toISOString().split('T')[0];

    console.log('Checking for bookings whose last session was yesterday (today is ' + todayStr + ')');

    const yesterday = new Date(sgNow);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    console.log('Looking for bookings with last session on ' + yesterdayStr);

    const allBookings = await base44.asServiceRole.entities.Booking.filter({});
    const confirmedBookings = allBookings.filter(b => b.booking_status === 'confirmed');

    console.log('Found ' + confirmedBookings.length + ' confirmed bookings to check');

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL");

    if (!RESEND_API_KEY) {
      return Response.json({ error: 'RESEND_API_KEY not set' }, { status: 500 });
    }

    const { Resend } = await import('npm:resend');
    const resend = new Resend(RESEND_API_KEY);
    const fromAddress = RESEND_FROM_EMAIL || 'onboarding@resend.dev';

    let completedCount = 0;
    let emailsSent = 0;

    for (const booking of confirmedBookings) {
      if (!booking.session_dates || booking.session_dates.length === 0) continue;

      const sortedSessions = [...booking.session_dates].sort((a, b) => a.date > b.date ? 1 : -1);
      const lastSession = sortedSessions[sortedSessions.length - 1];

      if (lastSession.date !== yesterdayStr) continue;

      console.log('Booking ' + booking.id + ' (' + booking.service_name + ') — last session was yesterday. Marking as completed.');

      await base44.asServiceRole.entities.Booking.update(booking.id, { booking_status: 'completed' });
      completedCount++;

      const clientEmails = getClientEmails(booking);
      if (clientEmails.length === 0) {
        console.log('No email found for booking ' + booking.id + ', skipping review email');
        continue;
      }

      const clientName = getClientName(booking);
      const furkidName = getFurkidName(booking);
      const serviceName = booking.service_name || 'Training Service';
      const isKinderPuppy = KINDER_PUPPY_SERVICE_TYPES.includes(booking.service_type);
      const isCanineAssessment = booking.service_type === 'canine_assessment';
      const isBehaviouralModification = booking.service_type === 'behavioural_modification';

      for (const email of clientEmails) {
        try {
          await resend.emails.send({
            from: fromAddress,
            to: [email],
            subject: 'Congratulations on completing ' + serviceName + '! 🎉',
            html: buildReviewEmailHtml(clientName, furkidName, serviceName, isKinderPuppy, isCanineAssessment, isBehaviouralModification),
          });
          console.log('Review request email sent to ' + email + ((isKinderPuppy || isCanineAssessment) ? ' (with PAWGRESS10 promo)' : ''));
          emailsSent++;
        } catch (emailErr) {
          console.error('Failed to send review email to ' + email + ':', emailErr.message);
        }
      }
    }

    console.log('Done. Completed ' + completedCount + ' booking(s), sent ' + emailsSent + ' review email(s).');
    return Response.json({ success: true, completed: completedCount, emails_sent: emailsSent, checked_date: yesterdayStr });

  } catch (error) {
    console.error('completeBookingsAndRequestReview error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});