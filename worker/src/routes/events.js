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

function formatEvent(row) {
  return {
    ...row,
    learn_points: parseJsonArray(row.learn_points),
    schedule: parseJsonArray(row.schedule),
    speakers: parseJsonArray(row.speakers),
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
          (SELECT COUNT(*) FROM event_registrations WHERE event_id = e.id) AS registrations_count
          FROM events e WHERE ${id ? 'e.id = ?' : 'e.slug = ?'} LIMIT 1`;
        const row = await env.DB.prepare(sql).bind(id || slug).first();
        if (!row) {
          return jsonResponse(request, env, false, 'Event not found', null, 404);
        }
        return jsonResponse(request, env, true, 'Event details retrieved', formatEvent(row));
      }

      let sql = `SELECT e.*,
        (SELECT COUNT(*) FROM event_registrations WHERE event_id = e.id) AS registrations_count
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

    try {
      const res = await env.DB.prepare(
        `INSERT INTO events
          (slug, title, category, poster_url, event_date, event_time, venue, short_description, about_details, learn_points, eligibility, rules, schedule, speakers, organizers, reg_deadline, max_seats, status, registration_mode, external_reg_url, is_featured)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
      'is_featured',
    ];

    const fields = [];
    const bindings = [];

    for (const f of allowed) {
      if (input[f] !== undefined) {
        fields.push(`${f} = ?`);
        if (f === 'is_featured') {
          bindings.push(input[f] ? 1 : 0);
        } else if (f === 'max_seats') {
          bindings.push(Number.parseInt(input[f], 10) || 0);
        } else {
          bindings.push(input[f]);
        }
      }
    }

    for (const jf of ['learn_points', 'schedule', 'speakers']) {
      if (input[jf] !== undefined) {
        fields.push(`${jf} = ?`);
        bindings.push(Array.isArray(input[jf]) ? JSON.stringify(input[jf]) : String(input[jf]));
      }
    }

    if (!fields.length) {
      return jsonResponse(request, env, false, 'No fields provided for update', null, 400);
    }

    fields.push("updated_at = datetime('now')");
    bindings.push(id);

    try {
      await env.DB.prepare(`UPDATE events SET ${fields.join(', ')} WHERE id = ?`)
        .bind(...bindings)
        .run();
      return jsonResponse(request, env, true, 'Event updated successfully');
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
      const row = await env.DB.prepare('SELECT poster_url FROM events WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      await env.DB.prepare('DELETE FROM events WHERE id = ?').bind(id).run();
      if (row?.poster_url) {
        await deleteCloudinaryByUrl(row.poster_url, env);
      }
      return jsonResponse(request, env, true, 'Event deleted successfully');
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}
