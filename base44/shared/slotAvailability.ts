// Server-side slot availability.
// The booking form hides taken slots in the browser, but that check is advisory
// only: createBooking must repeat it, otherwise a scripted caller can claim every
// free slot and take the trainer's whole calendar without paying for anything.

type Slot = { date: string; start: number; end: number };

// Group classes are capacity based: every participant shares the same class times,
// so one participant's booking must not block the next participant.
const SHARED_SLOT_SERVICES = new Set(['basic_manners_group_class']);

// A booked session also holds the hour after it, matching the booking form's buffer.
const BOOKING_BUFFER_MINUTES = 60;

const toMinutes = (value: unknown): number | null => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? '').trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
};

const overlaps = (a: Slot, b: Slot) => a.start < b.end && b.start < a.end;

const singaporeToday = () => new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);

// Returns a list of human readable problems; an empty list means every requested
// session is free and can be created.
export async function findSlotConflicts(
  base44: any,
  serviceType: string,
  sessionDates: unknown,
  ownUserId?: string
): Promise<string[]> {
  if (!Array.isArray(sessionDates) || sessionDates.length === 0) return [];

  const requested: Slot[] = [];
  const problems: string[] = [];
  const today = singaporeToday();

  for (const raw of sessionDates as any[]) {
    const date = String(raw?.date ?? '').trim();
    const start = toMinutes(raw?.start_time);
    const end = toMinutes(raw?.end_time);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || start === null || end === null || end <= start) {
      problems.push('One of the selected session times is invalid. Please choose your sessions again.');
      continue;
    }
    if (date < today) {
      problems.push(`The session on ${date} is in the past. Please choose a future date.`);
      continue;
    }
    requested.push({ date, start, end });
  }
  if (problems.length > 0) return [...new Set(problems)];

  // Sessions inside one booking may not collide either.
  for (let i = 0; i < requested.length; i++) {
    for (let j = i + 1; j < requested.length; j++) {
      if (requested[i].date === requested[j].date && overlaps(requested[i], requested[j])) {
        problems.push(`Two of the selected sessions overlap on ${requested[i].date}.`);
      }
    }
  }

  if (!SHARED_SLOT_SERVICES.has(serviceType)) {
    const [bookings, blockedSlots] = await Promise.all([
      base44.asServiceRole.entities.Booking.list(),
      base44.asServiceRole.entities.BlockedSlot.list(),
    ]);

    for (const booking of bookings || []) {
      // Cancelled and paused bookings do not hold their times (same rule as getBookedSlots).
      if (booking.booking_status === 'cancelled' || booking.booking_status === 'paused') continue;
      // A retry of the caller's own submission must not be blocked by that booking.
      if (ownUserId && booking.created_by_id === ownUserId) continue;
      for (const session of booking.session_dates || []) {
        const start = toMinutes(session?.start_time);
        const end = toMinutes(session?.end_time);
        if (!session?.date || start === null || end === null) continue;
        const held: Slot = { date: session.date, start, end: end + BOOKING_BUFFER_MINUTES };
        if (requested.some((slot) => slot.date === held.date && overlaps(slot, held))) {
          problems.push(
            `The ${session.start_time} session on ${session.date} is no longer available. Please pick another time.`
          );
        }
      }
    }

    for (const block of blockedSlots || []) {
      if (!block?.date) continue;
      const start = toMinutes(block.start_time);
      const end = toMinutes(block.end_time);
      const isFullDay = block.is_full_day || start === null || end === null;
      for (const slot of requested) {
        if (slot.date !== block.date) continue;
        if (isFullDay || overlaps(slot, { date: block.date, start: start as number, end: end as number })) {
          problems.push(`${block.date} is unavailable. Please pick another date.`);
        }
      }
    }
  }

  return [...new Set(problems)];
}