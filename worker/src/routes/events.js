// Events API handler (matches backend/api/events.php)

import { jsonResponse, readJsonBody } from '../lib/http.js';
import { requireAdmin } from '../lib/auth.js';
import { deleteCloudinaryByUrl } from '../lib/cloudinary.js';

function generateSlug(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
}

function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  if (!val || typeof val !== 'string') return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseClockTime(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().toUpperCase().match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/);
  if (!match) return null;
  let hour = Number.parseInt(match[1], 10);
  const minute = match[2] ? Number.parseInt(match[2], 10) : 0;
  const meridiem = match[3] || null;
  if (Number.isNaN(hour) || Number.isNaN(minute) || minute > 59) return null;
  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  if (hour > 23) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
}

export function parseIstMs(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value) return null;
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(value)) {
    const ms = Date.parse(value.replace(' ', 'T'));
    return Number.isNaN(ms) ? null : ms;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const ms = Date.parse(`${value}T23:59:59+05:30`);
    return Number.isNaN(ms) ? null : ms;
  }
  const m = value.replace(' ', 'T').match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2}))?/);
  if (m) {
    const ms = Date.parse(`${m[1]}:${m[2] || '00'}+05:30`);
    return Number.isNaN(ms) ? null : ms;
  }
  const fallback = Date.parse(value);
  return Number.isNaN(fallback) ? null : fallback;
}

export function parseEventEndMs(eventDate, eventTime) {
  if (!eventDate || typeof eventDate !== 'string') return null;
  const datePart = eventDate.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return null;
  let endTime = null;
  if (eventTime && typeof eventTime === 'string') {
    const parts = eventTime.split(/\s*(?:-|–|—|\bto\b)\s*/i).filter(Boolean);
    endTime = parseClockTime(parts.length > 1 ? parts[parts.length - 1] : parts[0]);
  }
  const ms = Date.parse(`${datePart}T${endTime || '23:59:59'}+05:30`);
  return Number.isNaN(ms) ? null : ms;
}

function formatEvent(row) {
  const maxSeats = Number.parseInt(row.max_seats ?? 0, 10) || 0;
  const regCount = Number.parseInt(row.registrations_count ?? 0, 10) || 0;
  const nowMs = Date.now();
  const endMs = parseEventEndMs(row.event_date, row.event_time);
  const deadlineMs = parseIstMs(row.reg_deadline);
  const status = String(row.status || '').toLowerCase();
  const isCompleted = status === 'past' || status === 'cancelled' || (endMs !== null && nowMs > endMs);
  const isDeadlinePassed = deadlineMs !== null && nowMs > deadlineMs;
  const isFull = maxSeats > 0 && regCount >= maxSeats;
  const isRegClosed = !isCompleted && (row.registration_mode === 'closed' || isDeadlinePassed || isFull);
  return {
    ...row,
    learn_points: parseJsonArray(row.learn_points),
    schedule: parseJsonArray(row.schedule),
    speakers: parseJsonArray(row.speakers),
    available_seats: maxSeats > 0 ? Math.max(0, maxSeats - regCount) : null,
    is_completed: isCompleted,
    is_deadline_passed: isDeadlinePassed,
    is_reg_closed: isRegClosed,
  };
}

export async function handleEvents(request, env) {
  const url = new URL(request.url);
  const method = request.method;

  if (method === 'GET') {
    const id = url.searchParams.get('id');
    const slug = url.searchParams.get('slug');
    const category = url.searchParams.get('category');
    const status = url.searchParams.get('status');
    const search = url.searchParams.get('search');

    try {
      if (id || slug) {
        const sql = `SELECT e.*,
          (SELECT COALESCE(SUM(CASE WHEN e.participation_type = 'team' AND r.team_size IS NOT NULL THEN r.team_size ELSE 1 END), 0)
           FROM event_registrations r WHERE r.event_id = e.id) AS registrations_count
          FROM events e WHERE ${id ? 'e.id = ?' : 'e.slug = ?'} LIMIT 1`;
        const row = await env.DB.prepare(sql).bind(id || slug).first();
        if (!row) {
          return jsonResponse(request, env, false, 'Event not found', null, 404);
        }
        return jsonResponse(request, env, true, 'Event details retrieved', formatEvent(row));
      }

      let sql = `SELECT e.*,
        (SELECT COALESCE(SUM(CASE WHEN e.participation_type = 'team' AND r.team_size IS NOT NULL THEN r.team_size ELSE 1 END), 0)
         FROM event_registrations r WHERE r.event_id = e.id) AS registrations_count
        FROM events e WHERE 1=1`;
      const bindings = [];

      if (category && category !== 'All') {
        sql += ' AND e.category = ?';
        bindings.push(category);
      }
      if (status && status !== 'All') {
        sql += ' AND e.status = ?';
        bindings.push(status);
      }
      if (search) {
        sql += ' AND (e.title LIKE ? OR e.short_description LIKE ? OR e.venue LIKE ?)';
        const term = `%${search}%`;
        bindings.push(term, term, term);
      }

      sql += ' ORDER BY e.event_date ASC, e.id DESC';
      const { results } = await env.DB.prepare(sql).bind(...bindings).all();
      return jsonResponse(request, env, true, 'Events retrieved successfully', (results || []).map(formatEvent));
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'POST') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    const title = String(input.title || '').trim();
    if (!title) {
      return jsonResponse(request, env, false, 'Event title is required', null, 400);
    }

    const slug = String(input.slug || '').trim() || generateSlug(title);
    const learnPoints = Array.isArray(input.learn_points)
      ? JSON.stringify(input.learn_points)
      : String(input.learn_points ?? '[]');
    const schedule = Array.isArray(input.schedule)
      ? JSON.stringify(input.schedule)
      : String(input.schedule ?? '[]');
    const speakers = Array.isArray(input.speakers)
      ? JSON.stringify(input.speakers)
      : String(input.speakers ?? '[]');

    const participationType = input.participation_type === 'team' ? 'team' : 'individual';
    const teamMinSize = Math.max(1, Number.parseInt(input.team_min_size ?? 1, 10) || 1);
    const teamMaxSize = Math.max(teamMinSize, Number.parseInt(input.team_max_size ?? teamMinSize, 10) || teamMinSize);
    const isPaid = input.is_paid ? 1 : 0;
    const feeAmount = Math.max(0, Number.parseFloat(input.fee_amount ?? 0) || 0);
    const paymentQrUrl = String(input.payment_qr_url || '').trim() || null;

    try {
      const res = await env.DB.prepare(
        `INSERT INTO events
          (slug, title, category, poster_url, event_date, event_time, venue, short_description, about_details, learn_points, eligibility, rules, schedule, speakers, organizers, reg_deadline, max_seats, status, registration_mode, external_reg_url, participation_type, team_min_size, team_max_size, is_paid, fee_amount, payment_qr_url, is_featured)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          slug,
          title,
          input.category ?? 'Workshop',
          input.poster_url ?? '',
          input.event_date ?? new Date().toISOString().slice(0, 10),
          input.event_time ?? '10:00 AM',
          input.venue ?? 'DAV College Jalandhar',
          input.short_description ?? '',
          input.about_details ?? '',
          learnPoints,
          input.eligibility ?? 'Open to all students',
          input.rules ?? '',
          schedule,
          speakers,
          input.organizers ?? 'E-Cell Team',
          input.reg_deadline ? input.reg_deadline : null,
          Number.parseInt(input.max_seats ?? 100, 10) || 100,
          input.status ?? 'upcoming',
          input.registration_mode ?? 'internal',
          input.external_reg_url ?? null,
          participationType,
          participationType === 'team' ? teamMinSize : 1,
          participationType === 'team' ? teamMaxSize : 1,
          isPaid,
          feeAmount,
          paymentQrUrl,
          input.is_featured ? 1 : 0
        )
        .run();

      return jsonResponse(request, env, true, 'Event created successfully', {
        id: res.meta?.last_row_id,
        slug,
      });
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'PUT' || method === 'PATCH') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    const id = Number.parseInt(url.searchParams.get('id') || input.id || '0', 10);
    if (!id) {
      return jsonResponse(request, env, false, 'Event ID is required', null, 400);
    }

    const allowed = [
      'slug',
      'title',
      'category',
      'poster_url',
      'event_date',
      'event_time',
      'venue',
      'short_description',
      'about_details',
      'eligibility',
      'rules',
      'organizers',
      'reg_deadline',
      'max_seats',
      'status',
      'registration_mode',
      'external_reg_url',
      'participation_type',
      'team_min_size',
      'team_max_size',
      'is_paid',
      'fee_amount',
      'payment_qr_url',
      'is_featured',
    ];

    const fields = [];
    const bindings = [];

    for (const f of allowed) {
      if (Object.prototype.hasOwnProperty.call(input, f)) {
        fields.push(`${f} = ?`);
        if (f === 'is_featured' || f === 'is_paid') {
          bindings.push(input[f] ? 1 : 0);
        } else if (f === 'max_seats' || f === 'team_min_size' || f === 'team_max_size') {
          bindings.push(Number.parseInt(input[f], 10) || (f === 'max_seats' ? 0 : 1));
        } else if (f === 'fee_amount') {
          bindings.push(Math.max(0, Number.parseFloat(input[f]) || 0));
        } else if (f === 'payment_qr_url' || f === 'reg_deadline' || f === 'external_reg_url') {
          bindings.push(String(input[f] ?? '').trim() || null);
        } else {
          bindings.push(input[f]);
        }
      }
    }

    let newSpeakersJson = null;
    for (const jf of ['learn_points', 'schedule', 'speakers']) {
      if (Object.prototype.hasOwnProperty.call(input, jf)) {
        const encoded = Array.isArray(input[jf]) ? JSON.stringify(input[jf]) : String(input[jf] ?? '[]');
        fields.push(`${jf} = ?`);
        bindings.push(encoded);
        if (jf === 'speakers') newSpeakersJson = encoded;
      }
    }

    if (!fields.length) {
      return jsonResponse(request, env, false, 'No fields provided for update', null, 400);
    }

    fields.push("updated_at = datetime('now')");
    bindings.push(id);

    try {
      const prev = await env.DB.prepare(
        'SELECT poster_url, payment_qr_url, speakers FROM events WHERE id = ? LIMIT 1'
      )
        .bind(id)
        .first();

      await env.DB.prepare(`UPDATE events SET ${fields.join(', ')} WHERE id = ?`)
        .bind(...bindings)
        .run();

      const urlsToClean = [];
      if (
        Object.prototype.hasOwnProperty.call(input, 'poster_url') &&
        prev?.poster_url &&
        String(input.poster_url ?? '').trim() !== String(prev.poster_url).trim()
      ) {
        urlsToClean.push(prev.poster_url);
      }
      if (
        Object.prototype.hasOwnProperty.call(input, 'payment_qr_url') &&
        prev?.payment_qr_url &&
        String(input.payment_qr_url ?? '').trim() !== String(prev.payment_qr_url).trim()
      ) {
        urlsToClean.push(prev.payment_qr_url);
      }
      if (newSpeakersJson !== null && prev?.speakers) {
        const oldSpeakers = parseJsonArray(prev.speakers);
        const newSpeakers = parseJsonArray(newSpeakersJson);
        const newPhotos = new Set(newSpeakers.map((s) => String(s?.photo || '').trim()).filter(Boolean));
        for (const sp of oldSpeakers) {
          const oldPhoto = String(sp?.photo || '').trim();
          if (oldPhoto && !newPhotos.has(oldPhoto)) urlsToClean.push(oldPhoto);
        }
      }

      const cleanup = {};
      for (const u of new Set(urlsToClean)) {
        cleanup[u] = await deleteCloudinaryByUrl(u, env, env.DB);
      }

      return jsonResponse(
        request,
        env,
        true,
        'Event updated successfully',
        Object.keys(cleanup).length ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'DELETE') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const id = Number.parseInt(url.searchParams.get('id') || '0', 10);
    if (!id) {
      return jsonResponse(request, env, false, 'Event ID is required', null, 400);
    }

    try {
      const row = await env.DB.prepare(
        'SELECT poster_url, payment_qr_url, speakers FROM events WHERE id = ? LIMIT 1'
      )
        .bind(id)
        .first();
      await env.DB.prepare('DELETE FROM events WHERE id = ?').bind(id).run();

      const urlsToClean = [];
      if (row?.poster_url) urlsToClean.push(row.poster_url);
      if (row?.payment_qr_url) urlsToClean.push(row.payment_qr_url);
      for (const sp of parseJsonArray(row?.speakers)) {
        if (sp?.photo) urlsToClean.push(sp.photo);
      }

      const cleanup = {};
      for (const u of new Set(urlsToClean)) {
        cleanup[u] = await deleteCloudinaryByUrl(u, env, env.DB);
      }

      return jsonResponse(
        request,
        env,
        true,
        'Event deleted successfully',
        Object.keys(cleanup).length ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}
