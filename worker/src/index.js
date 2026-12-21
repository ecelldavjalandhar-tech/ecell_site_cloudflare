// Cloudflare Worker entrypoint: serves API routes (/api/*, /auth/*, /index.php) and delegates SPA/static assets to ASSETS.

import { handleOptions, jsonResponse } from './lib/http.js';
import { handleAuthCheck, handleLogin } from './lib/auth.js';
import { handleEvents } from './routes/events.js';
import {
  handleJoin,
  handleMemberApplications,
  handleRegister,
  handleRegistrations,
  handleUpiPayments,
} from './routes/register.js';
import {
  handleAchievements,
  handleGallery,
  handleResources,
  handleTeam,
} from './routes/content.js';
import {
  handleContact,
  handleDashboard,
  handleEmailConfigStatus,
  handleSettings,
  handleStats,
  handleUpload,
  handleUploadPaymentScreenshot,
} from './routes/admin.js';

async function handleHealth(request, env) {
  let connected = false;
  try {
    if (env.DB) {
      await env.DB.prepare('SELECT 1').first();
      connected = true;
    }
  } catch {
    connected = false;
  }

  return jsonResponse(request, env, true, 'E-Cell DAV Jalandhar API Server is running', {
    version: '1.0.0',
    status: 'healthy',
    database_connected: connected,
    runtime: 'cloudflare-workers-d1',
    endpoints: {
      events: '/api/events.php',
      register: '/api/register.php',
      team: '/api/team.php',
      gallery: '/api/gallery.php',
      achievements: '/api/achievements.php',
      resources: '/api/resources.php',
      contact: '/api/contact.php',
      stats: '/api/stats.php',
      settings: '/api/settings.php',
      join: '/api/join.php',
      member_applications: '/api/member_applications.php',
      admin_login: '/auth/login.php',
      admin_check: '/auth/check.php',
      admin_dashboard: '/api/dashboard.php',
      admin_registrations: '/api/registrations.php',
      upload: '/api/upload.php',
      upload_payment_screenshot: '/api/upload_payment_screenshot.php',
      upi_payments: '/api/upi_payments.php',
      email_config_status: '/api/email_config_status.php',
    },
  });
}

const ROUTES = {
  '/index.php': handleHealth,
  '/api/health': handleHealth,
  '/auth/login.php': handleLogin,
  '/auth/check.php': handleAuthCheck,
  '/api/events.php': handleEvents,
  '/api/register.php': handleRegister,
  '/api/registrations.php': handleRegistrations,
  '/api/join.php': handleJoin,
  '/api/member_applications.php': handleMemberApplications,
  '/api/team.php': handleTeam,
  '/api/gallery.php': handleGallery,
  '/api/achievements.php': handleAchievements,
  '/api/resources.php': handleResources,
  '/api/contact.php': handleContact,
  '/api/stats.php': handleStats,
  '/api/settings.php': handleSettings,
  '/api/dashboard.php': handleDashboard,
  '/api/upload.php': handleUpload,
  '/api/upload_payment_screenshot.php': handleUploadPaymentScreenshot,
  '/api/upi_payments.php': handleUpiPayments,
  '/api/email_config_status.php': handleEmailConfigStatus,
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'OPTIONS' && (path.startsWith('/api/') || path.startsWith('/auth/') || path === '/index.php')) {
      return handleOptions(request, env);
    }

    const handler = ROUTES[path];
    if (handler) {
      if (!env.DB && path !== '/index.php' && path !== '/api/health' && path !== '/auth/check.php' && path !== '/api/upload.php') {
        return jsonResponse(
          request,
          env,
          false,
          'Server error: Unable to connect to database. Please try again later.',
          null,
          503
        );
      }
      try {
        return await handler(request, env);
      } catch (err) {
        return jsonResponse(
          request,
          env,
          false,
          err?.message || 'Internal server error',
          null,
          500
        );
      }
    }

    if (path.startsWith('/api/') || path.startsWith('/auth/')) {
      return jsonResponse(request, env, false, 'Endpoint not found', null, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
