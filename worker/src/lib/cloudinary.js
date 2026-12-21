// Signed Cloudinary REST API client using Web Crypto SHA-1 (matches backend/config/cloudinary.php)

const encoder = new TextEncoder();

function trimQuotes(val) {
  return String(val || '')
    .trim()
    .replace(/^["'<>]+|["'<>]+$/g, '');
}

export function getCloudinaryConfig(env) {
  let cloud = trimQuotes(env.CLOUDINARY_CLOUD_NAME);
  let key = trimQuotes(env.CLOUDINARY_API_KEY);
  let secret = trimQuotes(env.CLOUDINARY_API_SECRET);
  const url = trimQuotes(env.CLOUDINARY_URL);

  if (url) {
    const match = url.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
    if (match) {
      [, key, secret, cloud] = match;
      cloud = trimQuotes(cloud);
      key = trimQuotes(key);
      secret = trimQuotes(secret);
    }
  }

  if (!cloud || !key || !secret) return null;
  return {
    cloud,
    key,
    secret,
    folder: trimQuotes(env.CLOUDINARY_FOLDER) || 'ecell/uploads',
  };
}

async function sha1Hex(input) {
  const hashBuffer = await crypto.subtle.digest('SHA-1', encoder.encode(input));
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function signParams(params, secret) {
  const sortedKeys = Object.keys(params).sort();
  const toSign = sortedKeys.map((k) => `${k}=${params[k]}`).join('&');
  return sha1Hex(toSign + secret);
}

export async function uploadToCloudinary(file, env, folder = null) {
  const cfg = getCloudinaryConfig(env);
  if (!cfg) {
    throw new Error('Cloudinary is not configured on the server (set CLOUDINARY_URL secret).');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signable = {
    folder: folder || cfg.folder,
    timestamp: String(timestamp),
  };
  const signature = await signParams(signable, cfg.secret);

  const formData = new FormData();
  formData.append('folder', signable.folder);
  formData.append('timestamp', signable.timestamp);
  formData.append('signature', signature);
  formData.append('api_key', cfg.key);
  formData.append('file', file);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloud}/auto/upload`, {
    method: 'POST',
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw new Error(`Cloudinary error: ${data?.error?.message || `HTTP ${res.status}`}`);
  }

  return {
    url: data.secure_url,
    public_id: data.public_id,
    resource_type: data.resource_type || 'image',
    bytes: data.bytes || 0,
    format: data.format || '',
  };
}

export function extractCloudinaryAsset(url, env) {
  if (!url || typeof url !== 'string') return null;
  const cfg = getCloudinaryConfig(env);
  if (!cfg) return null;

  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.hostname !== 'res.cloudinary.com') return null;

  const escapedCloud = cfg.cloud.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = parsed.pathname.match(new RegExp(`^/${escapedCloud}/(image|video|raw)/upload/(.+)$`));
  if (!match) return null;

  const resourceType = match[1];
  const segments = match[2].split('/');

  let startIndex = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (/^v\d+$/.test(seg)) {
      startIndex = i + 1;
      break;
    }
    if (i === startIndex && /^[a-z]{1,3}_[^/,]+(,[a-z]{1,3}_[^/,]+)*$/.test(seg)) {
      startIndex = i + 1;
    }
  }

  const idParts = segments.slice(startIndex);
  if (!idParts.length) return null;

  let publicId = decodeURIComponent(idParts.join('/'));
  if (resourceType !== 'raw') {
    publicId = publicId.replace(/\.[^./]+$/, '');
  }
  if (!publicId) return null;

  return { public_id: publicId, resource_type: resourceType };
}

export function isProtectedPublicId(publicId) {
  if (!publicId || typeof publicId !== 'string') return false;
  const normalized = publicId.trim().replace(/^\/+/, '');
  if (normalized.startsWith('ecell/seed/')) return true;
  const brandAssets = new Set([
    'ecell/logo',
    'ecell/backdrop_night_image',
    'ecell/backdrop_day_image',
    'ecell/backdrop_night_video',
    'ecell/backdrop_day_video',
  ]);
  return brandAssets.has(normalized);
}

export async function isUrlReferenced(db, url, env) {
  if (!db || !url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  const asset = extractCloudinaryAsset(trimmed, env);
  const checks = [
    ['SELECT COUNT(*) AS c FROM events WHERE poster_url = ? OR payment_qr_url = ?', [trimmed, trimmed]],
    ['SELECT COUNT(*) AS c FROM team_members WHERE photo_url = ?', [trimmed]],
    ['SELECT COUNT(*) AS c FROM gallery WHERE image_url = ?', [trimmed]],
    ['SELECT COUNT(*) AS c FROM achievements WHERE image_url = ?', [trimmed]],
    ['SELECT COUNT(*) AS c FROM resources WHERE file_url = ?', [trimmed]],
    ['SELECT COUNT(*) AS c FROM upi_payment_submissions WHERE screenshot_url = ?', [trimmed]],
    ["SELECT COUNT(*) AS c FROM site_settings WHERE setting_key = 'upi_qr_url' AND setting_value = ?", [trimmed]],
  ];

  for (const [sql, params] of checks) {
    try {
      const row = await db.prepare(sql).bind(...params).first();
      if (Number(row?.c || 0) > 0) return true;
    } catch {
      // Ignore missing optional tables/columns during reference check
    }
  }

  try {
    const pattern = `%${asset ? asset.public_id : trimmed}%`;
    const { results } = await db
      .prepare('SELECT speakers FROM events WHERE speakers IS NOT NULL AND speakers LIKE ?')
      .bind(pattern)
      .all();
    for (const row of results || []) {
      let speakers = [];
      try {
        speakers = JSON.parse(row.speakers || '[]');
      } catch {
        continue;
      }
      if (!Array.isArray(speakers)) continue;
      for (const sp of speakers) {
        const photo = String(sp?.photo || '').trim();
        if (!photo) continue;
        if (photo === trimmed) return true;
        if (asset) {
          const spAsset = extractCloudinaryAsset(photo, env);
          if (spAsset && spAsset.public_id === asset.public_id && spAsset.resource_type === asset.resource_type) {
            return true;
          }
        }
      }
    }
  } catch {
    // Non-fatal
  }

  return false;
}

export async function deleteFromCloudinary(publicId, resourceType, env) {
  const cfg = getCloudinaryConfig(env);
  if (!cfg) throw new Error('Cloudinary is not configured on the server.');
  if (!publicId) return { ok: true, result: 'skipped' };
  if (isProtectedPublicId(publicId)) {
    return { ok: true, result: 'skipped_protected' };
  }

  const type = ['image', 'video', 'raw'].includes(resourceType) ? resourceType : 'image';
  const timestamp = Math.floor(Date.now() / 1000);
  const signable = {
    invalidate: 'true',
    public_id: publicId,
    timestamp: String(timestamp),
  };
  const signature = await signParams(signable, cfg.secret);

  const body = new URLSearchParams({
    ...signable,
    signature,
    api_key: cfg.key,
  });

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloud}/${type}/destroy`, {
    method: 'POST',
    body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Cloudinary delete error: ${data?.error?.message || `HTTP ${res.status}`}`);
  }
  const result = data.result || '';
  return { ok: result === 'ok' || result === 'not found', result };
}

export async function deleteCloudinaryByUrl(url, env, db = null) {
  const asset = extractCloudinaryAsset(url, env);
  if (!asset) return { ok: true, result: 'skipped' };
  if (isProtectedPublicId(asset.public_id)) {
    return { ok: true, result: 'skipped_protected' };
  }
  const targetDb = db || env?.DB || null;
  if (targetDb && (await isUrlReferenced(targetDb, url, env))) {
    return { ok: true, result: 'skipped_referenced' };
  }
  try {
    return await deleteFromCloudinary(asset.public_id, asset.resource_type, env);
  } catch (err) {
    return { ok: false, result: err.message };
  }
}
