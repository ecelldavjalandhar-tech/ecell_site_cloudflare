// Content APIs: team.php, gallery.php, achievements.php, resources.php

import { jsonResponse, readJsonBody } from '../lib/http.js';
import { requireAdmin } from '../lib/auth.js';
import { deleteCloudinaryByUrl } from '../lib/cloudinary.js';

export async function handleTeam(request, env) {
  const url = new URL(request.url);
  const method = request.method;

  if (method === 'GET') {
    const category = url.searchParams.get('category');
    const leadership = url.searchParams.get('leadership');

    try {
      let sql = 'SELECT * FROM team_members WHERE is_active = 1';
      const bindings = [];
      if (category && category !== 'All') {
        sql += ' AND category = ?';
        bindings.push(category);
      }
      if (leadership === '1' || leadership === 'true') {
        sql += ' AND is_leadership = 1';
      }
      sql += ' ORDER BY display_order ASC, id ASC';
      const { results } = await env.DB.prepare(sql).bind(...bindings).all();
      return jsonResponse(request, env, true, 'Team members retrieved', results || []);
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'POST') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    const name = String(input.name || '').trim();
    const designation = String(input.designation || '').trim();
    if (!name || !designation) {
      return jsonResponse(request, env, false, 'Name and designation are required', null, 400);
    }

    try {
      const res = await env.DB.prepare(
        `INSERT INTO team_members
         (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          name,
          designation,
          String(input.department || '').trim(),
          String(input.category || 'Core Team').trim(),
          input.is_leadership ? 1 : 0,
          String(input.bio || '').trim(),
          String(input.photo_url || '').trim(),
          String(input.linkedin_url || '').trim(),
          String(input.instagram_url || '').trim(),
          String(input.email || '').trim(),
          Number.parseInt(input.display_order ?? 0, 10) || 0
        )
        .run();
      return jsonResponse(request, env, true, 'Team member added successfully', {
        id: res.meta?.last_row_id,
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
    if (!id) return jsonResponse(request, env, false, 'Member ID required', null, 400);

    const allowed = [
      'name',
      'designation',
      'department',
      'category',
      'is_leadership',
      'bio',
      'photo_url',
      'linkedin_url',
      'instagram_url',
      'email',
      'display_order',
      'is_active',
    ];
    const fields = [];
    const bindings = [];
    for (const f of allowed) {
      if (Object.prototype.hasOwnProperty.call(input, f)) {
        fields.push(`${f} = ?`);
        if (f === 'is_leadership' || f === 'is_active') {
          bindings.push(input[f] ? 1 : 0);
        } else if (f === 'display_order') {
          bindings.push(Number.parseInt(input[f], 10) || 0);
        } else {
          bindings.push(input[f]);
        }
      }
    }
    if (!fields.length) return jsonResponse(request, env, false, 'No update fields', null, 400);

    fields.push("updated_at = datetime('now')");
    bindings.push(id);

    try {
      const prev = await env.DB.prepare('SELECT photo_url FROM team_members WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      await env.DB.prepare(`UPDATE team_members SET ${fields.join(', ')} WHERE id = ?`)
        .bind(...bindings)
        .run();

      let cleanup = null;
      if (
        Object.prototype.hasOwnProperty.call(input, 'photo_url') &&
        prev?.photo_url &&
        String(input.photo_url ?? '').trim() !== String(prev.photo_url).trim()
      ) {
        cleanup = await deleteCloudinaryByUrl(prev.photo_url, env, env.DB);
      }

      return jsonResponse(
        request,
        env,
        true,
        'Team member updated successfully',
        cleanup ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'DELETE') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const id = Number.parseInt(url.searchParams.get('id') || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'Member ID required', null, 400);

    try {
      const row = await env.DB.prepare('SELECT photo_url FROM team_members WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      await env.DB.prepare('DELETE FROM team_members WHERE id = ?').bind(id).run();
      let cleanup = null;
      if (row?.photo_url) {
        cleanup = await deleteCloudinaryByUrl(row.photo_url, env, env.DB);
      }
      return jsonResponse(
        request,
        env,
        true,
        'Team member deleted successfully',
        cleanup ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}

export async function handleGallery(request, env) {
  const url = new URL(request.url);
  const method = request.method;

  if (method === 'GET') {
    const category = url.searchParams.get('category');
    const featured = url.searchParams.get('featured');

    try {
      let sql = 'SELECT * FROM gallery WHERE 1=1';
      const bindings = [];
      if (category && category !== 'All') {
        sql += ' AND category = ?';
        bindings.push(category);
      }
      if (featured === '1' || featured === 'true') {
        sql += ' AND is_featured = 1';
      }
      sql += ' ORDER BY display_order ASC, id DESC';
      const { results } = await env.DB.prepare(sql).bind(...bindings).all();
      return jsonResponse(request, env, true, 'Gallery images retrieved', results || []);
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'POST') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    const title = String(input.title || '').trim();
    const imageUrl = String(input.image_url || '').trim();
    if (!title || !imageUrl) {
      return jsonResponse(request, env, false, 'Title and Image URL are required', null, 400);
    }

    try {
      const res = await env.DB.prepare(
        'INSERT INTO gallery (title, category, image_url, event_name, caption, is_featured, display_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(
          title,
          String(input.category || 'Events').trim(),
          imageUrl,
          String(input.event_name || '').trim(),
          String(input.caption || '').trim(),
          input.is_featured ? 1 : 0,
          Number.parseInt(input.display_order ?? 0, 10) || 0
        )
        .run();
      return jsonResponse(request, env, true, 'Gallery item created', { id: res.meta?.last_row_id });
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'PUT' || method === 'PATCH') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    const id = Number.parseInt(url.searchParams.get('id') || input.id || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'ID required', null, 400);

    const allowed = ['title', 'category', 'image_url', 'event_name', 'caption', 'is_featured', 'display_order'];
    const updates = [];
    const bindings = [];
    for (const field of allowed) {
      if (Object.prototype.hasOwnProperty.call(input, field)) {
        updates.push(`${field} = ?`);
        if (field === 'is_featured') {
          bindings.push(input[field] ? 1 : 0);
        } else if (field === 'display_order') {
          bindings.push(Number.parseInt(input[field], 10) || 0);
        } else {
          bindings.push(String(input[field] ?? '').trim());
        }
      }
    }
    if (!updates.length) return jsonResponse(request, env, false, 'No fields to update', null, 400);
    bindings.push(id);

    try {
      const prev = await env.DB.prepare('SELECT image_url FROM gallery WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      await env.DB.prepare(`UPDATE gallery SET ${updates.join(', ')} WHERE id = ?`)
        .bind(...bindings)
        .run();

      let cleanup = null;
      if (
        Object.prototype.hasOwnProperty.call(input, 'image_url') &&
        prev?.image_url &&
        String(input.image_url ?? '').trim() !== String(prev.image_url).trim()
      ) {
        cleanup = await deleteCloudinaryByUrl(prev.image_url, env, env.DB);
      }

      return jsonResponse(
        request,
        env,
        true,
        'Gallery item updated',
        cleanup ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'DELETE') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const id = Number.parseInt(url.searchParams.get('id') || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'ID required', null, 400);

    try {
      const row = await env.DB.prepare('SELECT image_url FROM gallery WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      await env.DB.prepare('DELETE FROM gallery WHERE id = ?').bind(id).run();
      let cleanup = null;
      if (row?.image_url) {
        cleanup = await deleteCloudinaryByUrl(row.image_url, env, env.DB);
      }
      return jsonResponse(
        request,
        env,
        true,
        'Gallery item removed',
        cleanup ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}

export async function handleAchievements(request, env) {
  const url = new URL(request.url);
  const method = request.method;

  if (method === 'GET') {
    try {
      const { results } = await env.DB.prepare(
        'SELECT * FROM achievements ORDER BY display_order ASC, id DESC'
      ).all();
      const formatted = (results || []).map((row) => {
        let keyPoints = [];
        if (row.key_points) {
          try {
            const parsed = JSON.parse(row.key_points);
            if (Array.isArray(parsed)) keyPoints = parsed;
          } catch {
            keyPoints = [];
          }
        }
        return { ...row, key_points: keyPoints };
      });
      return jsonResponse(request, env, true, 'Achievements retrieved', formatted);
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'POST' || method === 'PUT') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    const id = Number.parseInt(url.searchParams.get('id') || input.id || '0', 10);
    const title = String(input.title || '').trim();
    const description = String(input.description || '').trim();
    if (!title || !description) {
      return jsonResponse(request, env, false, 'Title and description are required', null, 400);
    }

    const defaultDate = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const achievementDate = String(input.achievement_date || defaultDate).trim();
    const category = String(input.category || 'Competition').trim();
    const imageUrl = String(input.image_url || '').trim();
    const proofLink = String(input.proof_link || '').trim();
    const isFeatured = input.is_featured ? 1 : 0;
    const displayOrder = Number.parseInt(input.display_order ?? 0, 10) || 0;
    let keyPointsJson = null;
    if (Array.isArray(input.key_points)) {
      const cleaned = input.key_points
        .map((kp) => ({
          value: String(kp?.value ?? '').trim(),
          label: String(kp?.label ?? '').trim(),
        }))
        .filter((kp) => kp.value || kp.label);
      keyPointsJson = cleaned.length ? JSON.stringify(cleaned) : null;
    } else if (typeof input.key_points === 'string' && input.key_points.trim()) {
      keyPointsJson = input.key_points.trim();
    }

    try {
      if (id > 0) {
        if (isFeatured) {
          await env.DB.prepare('UPDATE achievements SET is_featured = 0 WHERE id != ?').bind(id).run();
        }
        const prev = await env.DB.prepare('SELECT image_url FROM achievements WHERE id = ? LIMIT 1')
          .bind(id)
          .first();
        await env.DB.prepare(
          `UPDATE achievements
           SET title = ?, description = ?, achievement_date = ?, category = ?, image_url = ?, proof_link = ?, key_points = ?, is_featured = ?, display_order = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
          .bind(title, description, achievementDate, category, imageUrl, proofLink, keyPointsJson, isFeatured, displayOrder, id)
          .run();

        let cleanup = null;
        if (prev?.image_url && imageUrl !== String(prev.image_url).trim()) {
          cleanup = await deleteCloudinaryByUrl(prev.image_url, env, env.DB);
        }

        const respData = { id };
        if (cleanup) respData.cloudinary_cleanup = cleanup;
        return jsonResponse(request, env, true, 'Achievement updated successfully', respData);
      }

      if (isFeatured) {
        await env.DB.prepare('UPDATE achievements SET is_featured = 0').run();
      }
      const res = await env.DB.prepare(
        `INSERT INTO achievements (title, description, achievement_date, category, image_url, proof_link, key_points, is_featured, display_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(title, description, achievementDate, category, imageUrl, proofLink, keyPointsJson, isFeatured, displayOrder)
        .run();
      return jsonResponse(request, env, true, 'Achievement created successfully', {
        id: res.meta?.last_row_id,
      });
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'DELETE') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const id = Number.parseInt(url.searchParams.get('id') || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'ID required', null, 400);

    try {
      const row = await env.DB.prepare('SELECT image_url FROM achievements WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      await env.DB.prepare('DELETE FROM achievements WHERE id = ?').bind(id).run();
      let cleanup = null;
      if (row?.image_url) {
        cleanup = await deleteCloudinaryByUrl(row.image_url, env, env.DB);
      }
      return jsonResponse(
        request,
        env,
        true,
        'Achievement deleted successfully',
        cleanup ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}

export async function handleResources(request, env) {
  const url = new URL(request.url);
  const method = request.method;

  if (method === 'GET') {
    const category = url.searchParams.get('category');
    const type = url.searchParams.get('type');

    try {
      let sql = 'SELECT * FROM resources WHERE 1=1';
      const bindings = [];
      if (category && category !== 'All') {
        sql += ' AND category = ?';
        bindings.push(category);
      }
      if (type && type !== 'All') {
        sql += ' AND resource_type = ?';
        bindings.push(type);
      }
      sql += ' ORDER BY is_featured DESC, id DESC';
      const { results } = await env.DB.prepare(sql).bind(...bindings).all();
      return jsonResponse(request, env, true, 'Resources retrieved', results || []);
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'POST') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const input = await readJsonBody(request);
    const title = String(input.title || '').trim();
    const description = String(input.description || '').trim();
    if (!title || !description) {
      return jsonResponse(request, env, false, 'Title and description are required', null, 400);
    }

    try {
      const res = await env.DB.prepare(
        `INSERT INTO resources (title, category, resource_type, file_url, link_url, description, tags, is_featured)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          title,
          String(input.category || 'Entrepreneurship').trim(),
          String(input.resource_type || 'Guide').trim(),
          String(input.file_url || '').trim(),
          String(input.link_url || '').trim(),
          description,
          String(input.tags || '').trim(),
          input.is_featured ? 1 : 0
        )
        .run();
      return jsonResponse(request, env, true, 'Resource created successfully', {
        id: res.meta?.last_row_id,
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
    if (!id) return jsonResponse(request, env, false, 'ID required', null, 400);

    const allowed = ['title', 'category', 'resource_type', 'file_url', 'link_url', 'description', 'tags', 'is_featured'];
    const updates = [];
    const bindings = [];
    for (const field of allowed) {
      if (Object.prototype.hasOwnProperty.call(input, field)) {
        updates.push(`${field} = ?`);
        if (field === 'is_featured') {
          bindings.push(input[field] ? 1 : 0);
        } else {
          bindings.push(String(input[field] ?? '').trim());
        }
      }
    }
    if (!updates.length) return jsonResponse(request, env, false, 'No fields to update', null, 400);
    updates.push("updated_at = datetime('now')");
    bindings.push(id);

    try {
      const prev = await env.DB.prepare('SELECT file_url FROM resources WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      await env.DB.prepare(`UPDATE resources SET ${updates.join(', ')} WHERE id = ?`)
        .bind(...bindings)
        .run();

      let cleanup = null;
      if (
        Object.prototype.hasOwnProperty.call(input, 'file_url') &&
        prev?.file_url &&
        String(input.file_url ?? '').trim() !== String(prev.file_url).trim()
      ) {
        cleanup = await deleteCloudinaryByUrl(prev.file_url, env, env.DB);
      }

      return jsonResponse(
        request,
        env,
        true,
        'Resource updated',
        cleanup ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'DELETE') {
    const auth = await requireAdmin(request, env);
    if (auth.error) return auth.error;

    const id = Number.parseInt(url.searchParams.get('id') || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'ID required', null, 400);

    try {
      const row = await env.DB.prepare('SELECT file_url FROM resources WHERE id = ? LIMIT 1')
        .bind(id)
        .first();
      await env.DB.prepare('DELETE FROM resources WHERE id = ?').bind(id).run();
      let cleanup = null;
      if (row?.file_url) {
        cleanup = await deleteCloudinaryByUrl(row.file_url, env, env.DB);
      }
      return jsonResponse(
        request,
        env,
        true,
        'Resource deleted successfully',
        cleanup ? { cloudinary_cleanup: cleanup } : null
      );
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}
