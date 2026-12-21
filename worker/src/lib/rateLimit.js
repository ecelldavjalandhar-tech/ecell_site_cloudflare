// D1-backed rate limiter matching backend/config/rate_limiter.php

import { buildCorsHeaders } from './http.js';

export function getClientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    (request.headers.get('X-Forwarded-For') || '').split(',')[0].trim() ||
    'unknown'
  );
}

export async function checkRateLimit(request, env, maxRequests, windowSec) {
  if (!env.DB) return null;

  const url = new URL(request.url);
  const key = `${getClientIp(request)}|${url.pathname.toLowerCase()}`;
  const now = Math.floor(Date.now() / 1000);

  try {
    const row = await env.DB.prepare(
      'SELECT count, window_start FROM rate_limits WHERE rate_key = ?'
    )
      .bind(key)
      .first();

    let count = 0;
    let windowStart = now;

    if (row && now - Number(row.window_start) < windowSec) {
      count = Number(row.count);
      windowStart = Number(row.window_start);
    }

    if (count >= maxRequests) {
      const headers = buildCorsHeaders(request, env);
      headers.set('Retry-After', String(windowSec));
      headers.set('Content-Type', 'application/json; charset=UTF-8');
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Too many requests. Please try again later.',
          retry_after: windowSec,
          timestamp: new Date().toISOString(),
        }),
        { status: 429, headers }
      );
    }

    await env.DB.prepare(
      `INSERT INTO rate_limits (rate_key, count, window_start)
       VALUES (?, ?, ?)
       ON CONFLICT(rate_key) DO UPDATE SET count = excluded.count, window_start = excluded.window_start`
    )
      .bind(key, count + 1, windowStart)
      .run();
  } catch {
    // Do not block legitimate requests if rate_limits table is missing before migration
  }

  return null;
}
