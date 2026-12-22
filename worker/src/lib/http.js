// HTTP, CORS, and JSON response helpers matching backend/config/cors.php

const DEV_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://localhost',
];

export function buildCorsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const url = new URL(request.url);
  const allowed = new Set([...DEV_ORIGINS, url.origin]);

  const envOrigins = String(env.FRONTEND_URL || '').trim();
  if (envOrigins) {
    for (const item of envOrigins.split(',')) {
      const trimmed = item.trim();
      if (trimmed) allowed.add(trimmed);
    }
  }

  const headers = new Headers({
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, X-Auth-Token',
  });

  if (origin && allowed.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Credentials', 'true');
  } else {
    headers.set('Access-Control-Allow-Origin', '*');
  }

  return headers;
}

export function jsonResponse(request, env, success, message = '', data = null, status = 200) {
  const headers = buildCorsHeaders(request, env);
  headers.set('Content-Type', 'application/json; charset=UTF-8');
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');

  return new Response(
    JSON.stringify({
      success,
      message,
      data,
      timestamp: new Date().toISOString(),
    }),
    { status, headers }
  );
}

export function handleOptions(request, env) {
  return new Response(null, {
    status: 200,
    headers: buildCorsHeaders(request, env),
  });
}

export async function readJsonBody(request) {
  try {
    const text = await request.text();
    if (!text) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function csvResponse(request, env, filename, headersRow, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headersRow.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(','));
  }

  const headers = buildCorsHeaders(request, env);
  headers.set('Content-Type', 'text/csv; charset=utf-8');
  headers.set('Content-Disposition', `attachment; filename=${filename}`);

  return new Response(lines.join('\r\n'), { status: 200, headers });
}
