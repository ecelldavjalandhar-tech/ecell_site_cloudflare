// Contact, Stats, Settings, Dashboard, and Upload APIs
// Matches backend/api/contact.php, stats.php, settings.php, dashboard.php, upload.php

import { isValidEmail, jsonResponse, readJsonBody } from '../lib/http.js';
import { requireAdmin } from '../lib/auth.js';
import { checkRateLimit } from '../lib/rateLimit.js';
import { sendMailNotification } from '../lib/mailer.js';
import {
  deleteCloudinaryByUrl,
  deleteFromCloudinary,
  uploadToCloudinary,
} from '../lib/cloudinary.js';

export async function handleContact(request, env) {
  const url = new URL(request.url);
  const method = request.method;

  if (method === 'POST') {
    const limited = await checkRateLimit(request, env, 3, 60);
    if (limited) return limited;

    const input = await readJsonBody(request);
    const name = String(input.name || '').trim();
    const email = String(input.email || '').trim();
    const phone = String(input.phone || '').trim();
    const subject = String(input.subject || '').trim();
    const message = String(input.message || '').trim();

    if (!name || !email || !subject || !message) {
      return jsonResponse(
        request,
        env,
        false,
        'Please fill in all required fields (Name, Email, Subject, Message).',
        null,
        400
      );
    }

    if (!isValidEmail(email)) {
      return jsonResponse(request, env, false, 'Please provide a valid email address.', null, 400);
    }

    try {
      const res = await env.DB.prepare(
        'INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)'
      )
        .bind(name, email, phone, subject, message)
        .run();

      await sendMailNotification(env, {
        to: email,
        subject: `We received your message: ${subject}`,
        body:
          `Dear ${name},\n\n` +
          `Thank you for reaching out to E-Cell DAV College Jalandhar.\n` +
          `We have received your message and will respond within 48 hours.\n\n` +
          `Your message: ${message}\n\n` +
          `Regards,\nE-Cell DAV College Jalandhar`,
      });

      return jsonResponse(
        request,
        env,
        true,
        'Your message has been received! The E-Cell DAV team will reach out to you shortly.',
        { id: res.meta?.last_row_id }
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;

  if (method === 'GET') {
    try {
      const { results } = await env.DB.prepare(
        'SELECT * FROM contact_messages ORDER BY created_at DESC, id DESC'
      ).all();
      return jsonResponse(request, env, true, 'Messages retrieved', results || []);
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'PATCH' || method === 'PUT') {
    const input = await readJsonBody(request);
    const id = Number.parseInt(url.searchParams.get('id') || input.id || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'ID required', null, 400);

    const updates = [];
    const bindings = [];
    if (input.is_read !== undefined) {
      updates.push('is_read = ?');
      bindings.push(input.is_read ? 1 : 0);
    }
    if (input.replied !== undefined) {
      updates.push('replied = ?');
      bindings.push(input.replied ? 1 : 0);
    }

    try {
      if (updates.length) {
        bindings.push(id);
        await env.DB.prepare(`UPDATE contact_messages SET ${updates.join(', ')} WHERE id = ?`)
          .bind(...bindings)
          .run();
      }
      return jsonResponse(request, env, true, 'Message updated');
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'DELETE') {
    const id = Number.parseInt(url.searchParams.get('id') || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'ID required', null, 400);

    try {
      await env.DB.prepare('DELETE FROM contact_messages WHERE id = ?').bind(id).run();
      return jsonResponse(request, env, true, 'Message deleted');
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}

export async function handleStats(request, env) {
  const method = request.method;

  if (method === 'GET') {
    try {
      const { results } = await env.DB.prepare(
        'SELECT * FROM homepage_stats WHERE is_active = 1 ORDER BY display_order ASC'
      ).all();
      return jsonResponse(request, env, true, 'Homepage stats retrieved', results || []);
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'POST' || method === 'PUT') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    try {
      if (Array.isArray(input.stats)) {
        const stmt = env.DB.prepare(
          'UPDATE homepage_stats SET label = ?, value_number = ?, suffix = ? WHERE id = ?'
        );
        const batch = input.stats.map((item) =>
          stmt.bind(item.label, String(item.value_number), item.suffix ?? '+', item.id)
        );
        if (batch.length) await env.DB.batch(batch);
      }
      return jsonResponse(request, env, true, 'Homepage stats updated successfully');
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}

export async function handleSettings(request, env) {
  const method = request.method;

  if (method === 'GET') {
    try {
      const { results: rawSettings } = await env.DB.prepare(
        'SELECT setting_key, setting_value FROM site_settings'
      ).all();
      const settings = {};
      for (const row of rawSettings || []) {
        settings[row.setting_key] = row.setting_value;
      }

      const { results: socials } = await env.DB.prepare(
        'SELECT * FROM social_links WHERE is_active = 1 ORDER BY display_order ASC'
      ).all();

      return jsonResponse(request, env, true, 'Settings retrieved', {
        settings,
        social_links: socials || [],
      });
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'POST' || method === 'PUT') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    try {
      let oldQrUrl = null;
      let newQrUrl = null;
      const batch = [];
      if (input.settings && typeof input.settings === 'object' && !Array.isArray(input.settings)) {
        if (Object.prototype.hasOwnProperty.call(input.settings, 'upi_qr_url')) {
          const prevQr = await env.DB.prepare(
            "SELECT setting_value FROM site_settings WHERE setting_key = 'upi_qr_url' LIMIT 1"
          ).first();
          oldQrUrl = prevQr?.setting_value || null;
          newQrUrl = String(input.settings.upi_qr_url ?? '').trim();
        }
        const stmt = env.DB.prepare(
          `INSERT INTO site_settings (setting_key, setting_value, updated_at)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`
        );
        for (const [k, v] of Object.entries(input.settings)) {
          batch.push(stmt.bind(k, String(v ?? '')));
        }
      }

      if (Array.isArray(input.social_links)) {
        const sStmt = env.DB.prepare(
          `INSERT INTO social_links (platform, url, handle, icon_name, is_active, display_order)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(platform) DO UPDATE SET url = excluded.url, handle = excluded.handle, is_active = excluded.is_active`
        );
        for (const item of input.social_links) {
          if (item?.platform) {
            batch.push(
              sStmt.bind(
                item.platform,
                item.url ?? '',
                item.handle ?? '',
                item.icon_name ?? 'Globe',
                item.is_active !== undefined ? (item.is_active ? 1 : 0) : 1,
                Number.parseInt(item.display_order ?? 0, 10) || 0
              )
            );
          }
        }
      }

      if (batch.length) await env.DB.batch(batch);

      let cleanup = null;
      if (oldQrUrl && newQrUrl !== null && String(oldQrUrl).trim() !== newQrUrl) {
        cleanup = await deleteCloudinaryByUrl(oldQrUrl, env, env.DB);
      }

      return jsonResponse(
        request,
        env,
        true,
        'Settings saved successfully',
        cleanup ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}

export async function handleDashboard(request, env) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;

  try {
    const [
      eventsCount,
      upcomingEventsCount,
      regCount,
      teamCount,
      galleryCount,
      unreadMessages,
      recentRegs,
      recentMsgs,
    ] = await Promise.all([
      env.DB.prepare('SELECT COUNT(*) AS c FROM events').first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM events WHERE status = 'upcoming'").first(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM event_registrations').first(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM team_members WHERE is_active = 1').first(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM gallery').first(),
      env.DB.prepare('SELECT COUNT(*) AS c FROM contact_messages WHERE is_read = 0').first(),
      env.DB.prepare(
        `SELECT r.*, e.title AS event_title
         FROM event_registrations r
         JOIN events e ON r.event_id = e.id
         ORDER BY r.registered_at DESC, r.id DESC LIMIT 5`
      ).all(),
      env.DB.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC, id DESC LIMIT 5').all(),
    ]);

    return jsonResponse(request, env, true, 'Dashboard overview retrieved', {
      total_events: Number(eventsCount?.c || 0),
      upcoming_events: Number(upcomingEventsCount?.c || 0),
      total_registrations: Number(regCount?.c || 0),
      total_members: Number(teamCount?.c || 0),
      total_gallery: Number(galleryCount?.c || 0),
      unread_messages: Number(unreadMessages?.c || 0),
      recent_registrations: recentRegs.results || [],
      recent_messages: recentMsgs.results || [],
    });
  } catch (err) {
    return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
  }
}

function detectMimeFromMagic(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return 'application/pdf';
  }
  return null;
}

export async function handleEmailConfigStatus(request, env) {
  const configured = Boolean(env.RESEND_API_KEY);
  return jsonResponse(
    request,
    env,
    true,
    configured ? 'Email provider is configured' : 'Email credentials pending',
    {
      configured,
      provider: configured ? 'resend' : 'none',
      from_configured: Boolean(env.NOTIFICATION_FROM_EMAIL),
    }
  );
}

export async function handleUploadPaymentScreenshot(request, env) {
  if (request.method !== 'POST') {
    return jsonResponse(request, env, false, 'Method not allowed', null, 405);
  }

  const limited = await checkRateLimit(request, env, 10, 60);
  if (limited) return limited;

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse(request, env, false, 'Payment screenshot is required.', null, 400);
  }

  const file = formData.get('file');
  if (!file || typeof file === 'string') {
    return jsonResponse(request, env, false, 'Payment screenshot is required.', null, 400);
  }

  if (file.size > 10 * 1024 * 1024) {
    return jsonResponse(request, env, false, 'Screenshot exceeds 10MB limit.', null, 413);
  }

  const headBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const mimeType = detectMimeFromMagic(headBytes);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    return jsonResponse(request, env, false, 'Only JPG, PNG or WEBP screenshots are allowed.', null, 400);
  }

  try {
    const result = await uploadToCloudinary(file, env, 'ecell/payment-screenshots');
    return jsonResponse(request, env, true, 'Screenshot uploaded', { url: result.url });
  } catch (err) {
    return jsonResponse(request, env, false, err.message, null, 502);
  }
}

export async function handleUpload(request, env) {
  const url = new URL(request.url);
  const method = request.method;

  if (method === 'DELETE') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    const targetUrl = String(input.url || url.searchParams.get('url') || '').trim();
    const publicId = String(input.public_id || url.searchParams.get('public_id') || '').trim();
    const resourceType = String(input.resource_type || url.searchParams.get('resource_type') || 'image').trim();

    if (!targetUrl && !publicId) {
      return jsonResponse(request, env, false, 'Either url or public_id is required', null, 400);
    }

    try {
      const res = publicId
        ? await deleteFromCloudinary(publicId, resourceType, env)
        : await deleteCloudinaryByUrl(targetUrl, env, env.DB);

      if (!res.ok) {
        return jsonResponse(request, env, false, `Cloudinary delete failed: ${res.result}`, res, 502);
      }
      return jsonResponse(request, env, true, 'Asset deleted successfully', res);
    } catch (err) {
      return jsonResponse(request, env, false, err.message, null, 502);
    }
  }

  if (method !== 'POST') {
    return jsonResponse(request, env, false, 'Method not allowed', null, 405);
  }

  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse(request, env, false, 'No file uploaded or upload error occurred', null, 400);
  }

  const file = formData.get('file');
  if (!file || typeof file === 'string') {
    return jsonResponse(request, env, false, 'No file uploaded or upload error occurred', null, 400);
  }

  const maxSize = 10 * 1024 * 1024;
  if (file.size > maxSize) {
    return jsonResponse(request, env, false, 'File size exceeds maximum limit of 10MB', null, 400);
  }

  const headBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const mimeType = detectMimeFromMagic(headBytes);
  if (!mimeType) {
    return jsonResponse(
      request,
      env,
      false,
      'Invalid file format. Only JPG, PNG, WEBP, GIF, and PDF files are allowed.',
      null,
      400
    );
  }

  try {
    const result = await uploadToCloudinary(file, env);
    return jsonResponse(request, env, true, 'File uploaded successfully', {
      filename: result.public_id,
      resource_type: result.resource_type,
      url: result.url,
      size: file.size,
      mime: mimeType,
    });
  } catch (err) {
    return jsonResponse(request, env, false, err.message, null, 502);
  }
}
