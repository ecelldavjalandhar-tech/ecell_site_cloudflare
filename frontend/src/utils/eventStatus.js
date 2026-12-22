// Shared event status & registration deadline helpers (IST +05:30 for DAV College Jalandhar).

const IST_OFFSET = '+05:30';

function parseClockTime(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  const match = cleaned.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/);
  if (!match) return null;

  let hour = Number.parseInt(match[1], 10);
  const minute = match[2] ? Number.parseInt(match[2], 10) : 0;
  const meridiem = match[3] || null;

  if (Number.isNaN(hour) || Number.isNaN(minute) || minute > 59) return null;
  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  if (hour > 23) return null;

  return {
    hh: String(hour).padStart(2, '0'),
    mm: String(minute).padStart(2, '0'),
  };
}

export function parseIstDateTime(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value) return null;

  // Already has an explicit timezone offset or Z
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(value)) {
    const ms = Date.parse(value.replace(' ', 'T'));
    return Number.isNaN(ms) ? null : ms;
  }

  // Date-only YYYY-MM-DD -> end of day IST
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const ms = Date.parse(`${value}T23:59:59${IST_OFFSET}`);
    return Number.isNaN(ms) ? null : ms;
  }

  // YYYY-MM-DD HH:MM(:SS) or YYYY-MM-DDTHH:MM(:SS)
  const normalized = value.replace(' ', 'T');
  const match = normalized.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2}))?/);
  if (match) {
    const seconds = match[2] || '00';
    const ms = Date.parse(`${match[1]}:${seconds}${IST_OFFSET}`);
    return Number.isNaN(ms) ? null : ms;
  }

  const fallback = Date.parse(value);
  return Number.isNaN(fallback) ? null : fallback;
}

export function parseEventEndMs(eventDate, eventTime) {
  if (!eventDate || typeof eventDate !== 'string') return null;
  const datePart = eventDate.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return null;

  let endClock = null;
  if (eventTime && typeof eventTime === 'string') {
    const segments = eventTime.split(/\s*(?:-|–|—|\bto\b)\s*/i).filter(Boolean);
    const candidate = segments.length > 1 ? segments[segments.length - 1] : segments[0];
    endClock = parseClockTime(candidate);
  }

  const timeStr = endClock ? `${endClock.hh}:${endClock.mm}:00` : '23:59:59';
  const ms = Date.parse(`${datePart}T${timeStr}${IST_OFFSET}`);
  return Number.isNaN(ms) ? null : ms;
}

export function splitRegDeadline(regDeadline) {
  if (!regDeadline || typeof regDeadline !== 'string') {
    return { reg_deadline_date: '', reg_deadline_time: '' };
  }
  const value = regDeadline.trim().replace('T', ' ');
  const match = value.match(/^(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?/);
  if (!match) {
    return { reg_deadline_date: '', reg_deadline_time: '' };
  }
  return {
    reg_deadline_date: match[1],
    reg_deadline_time: match[2] || '',
  };
}

export function combineRegDeadline(dateStr, timeStr) {
  const date = String(dateStr || '').trim();
  if (!date) return '';
  const time = String(timeStr || '').trim() || '23:59';
  return `${date} ${time.slice(0, 5)}:00`;
}

export function getEventState(event, nowMs = Date.now()) {
  if (!event) {
    return {
      isCompleted: false,
      isDeadlinePassed: false,
      isFull: false,
      isLive: false,
      isRegistrationClosed: false,
      canRegister: false,
      eventEndMs: null,
      regDeadlineMs: null,
      badge: { label: 'Registration Open', variant: 'open' },
    };
  }

  const eventEndMs = parseEventEndMs(event.event_date, event.event_time);
  const regDeadlineMs = parseIstDateTime(event.reg_deadline);
  const status = String(event.status || '').toLowerCase();

  const isCompleted =
    status === 'past' ||
    status === 'cancelled' ||
    (eventEndMs !== null && nowMs > eventEndMs);

  const isDeadlinePassed = regDeadlineMs !== null && nowMs > regDeadlineMs;

  const maxSeats = Number(event.max_seats || 0);
  const regCount = Number(event.registrations_count || 0);
  const isFull =
    event.available_seats !== null && event.available_seats !== undefined
      ? Number(event.available_seats) <= 0 && maxSeats > 0
      : maxSeats > 0 && regCount >= maxSeats;

  const isLive = !isCompleted && (status === 'live' || status === 'ongoing');
  const isRegistrationClosed =
    !isCompleted &&
    (event.registration_mode === 'closed' || isDeadlinePassed || isFull);

  let badge;
  if (isCompleted) {
    badge = {
      label: status === 'cancelled' ? 'Cancelled' : 'Completed',
      variant: 'completed',
    };
  } else if (isRegistrationClosed) {
    badge = {
      label: isFull && !isDeadlinePassed && event.registration_mode !== 'closed'
        ? 'Seats Full'
        : 'Registration Closed',
      variant: 'closed',
    };
  } else if (isLive) {
    badge = { label: 'Live Now', variant: 'live' };
  } else {
    badge = { label: 'Registration Open', variant: 'open' };
  }

  return {
    isCompleted,
    isDeadlinePassed,
    isFull,
    isLive,
    isRegistrationClosed,
    canRegister: !isCompleted && !isRegistrationClosed,
    eventEndMs,
    regDeadlineMs,
    badge,
  };
}
