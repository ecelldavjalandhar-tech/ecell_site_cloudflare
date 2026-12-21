// Authentication helpers and /auth/login.php, /auth/check.php handlers

import bcrypt from 'bcryptjs';
import { jsonResponse, readJsonBody } from './http.js';
import { generateJwt, getBearerToken, verifyJwt } from './jwt.js';

export async function requireAdmin(request, env) {
  const token = getBearerToken(request);
  if (!token) {
    return {
      error: jsonResponse(request, env, false, 'Unauthorized: Missing token', null, 401),
    };
  }
  const decoded = await verifyJwt(token, env.JWT_SECRET);
  if (!decoded) {
    return {
      error: jsonResponse(request, env, false, 'Unauthorized: Invalid or expired token', null, 401),
    };
  }
  return { user: decoded };
}

export async function handleLogin(request, env) {
  if (request.method !== 'POST') {
    return jsonResponse(request, env, false, 'Method not allowed', null, 405);
  }

  const input = await readJsonBody(request);
  const username = String(input.username || '').trim();
  const password = String(input.password || '').trim();

  if (!username || !password) {
    return jsonResponse(request, env, false, 'Username and password are required', null, 400);
  }

  if (!env.DB) {
    return jsonResponse(
      request,
      env,
      false,
      'Server error: Unable to connect to database. Please try again later.',
      null,
      503
    );
  }

  const admin = await env.DB.prepare(
    'SELECT id, username, email, password_hash, full_name, role, is_active FROM admins WHERE username = ? OR email = ? LIMIT 1'
  )
    .bind(username, username)
    .first();

  // PHP password_hash() produces $2y$ prefixes; bcryptjs expects $2a$/$2b$
  const normalizedHash = admin ? String(admin.password_hash).replace(/^\$2y\$/, '$2b$') : '';
  const validPassword = admin ? bcrypt.compareSync(password, normalizedHash) : false;

  if (!admin || !validPassword) {
    return jsonResponse(request, env, false, 'Invalid username or password', null, 401);
  }

  if (!admin.is_active) {
    return jsonResponse(
      request,
      env,
      false,
      'Account is disabled. Please contact system admin.',
      null,
      403
    );
  }

  const userPayload = {
    id: admin.id,
    username: admin.username,
    email: admin.email,
    full_name: admin.full_name,
    role: admin.role,
  };

  if (!env.JWT_SECRET) {
    return jsonResponse(
      request,
      env,
      false,
      'Server error: JWT_SECRET is not configured. Add it as a Worker secret.',
      null,
      500
    );
  }

  const token = await generateJwt(userPayload, env.JWT_SECRET);

  return jsonResponse(request, env, true, 'Login successful', {
    token,
    user: userPayload,
  });
}

export async function handleAuthCheck(request, env) {
  const { user, error } = await requireAdmin(request, env);
  if (error) return error;

  return jsonResponse(request, env, true, 'Token is valid', {
    user: {
      id: user.id,
      username: user.username,
      email: user.email || '',
      full_name: user.full_name,
      role: user.role,
    },
  });
}
