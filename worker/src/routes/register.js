// Registrations & Member Applications handlers
// Matches backend/api/register.php, registrations.php, join.php, member_applications.php

import { csvResponse, isValidEmail, jsonResponse, readJsonBody } from '../lib/http.js';
import { requireAdmin } from '../lib/auth.js';
import { checkRateLimit } from '../lib/rateLimit.js';
import { sendMailNotification } from '../lib/mailer.js';

function randomFiveDigits() {
  const num = Math.floor(100 + Math.random() * 99900);
  return String(num).padStart(5, '0');
}

export async function handleRegister(request, env) {
  const limited = await checkRateLimit(request, env, 5, 60);
  if (limited) return limited;

  if (request.method !== 'POST') {
    return jsonResponse(request, env, false, 'Method not allowed', null, 405);
  }

  const input = await readJsonBody(request);
  const eventId = Number.parseInt(input.event_id || '0', 10);
  const fullName = String(input.full_name || '').trim();
  const email = String(input.email || '').trim();
  const phone = String(input.phone || '').trim();
  const college = String(input.college || '').trim();
  const course = String(input.course || '').trim();
  const semesterYear = String(input.semester_year || '').trim();
  const studentId = String(input.student_id || '').trim();
  const linkedinUrl = String(input.linkedin_url || '').trim();
  const startupIdea = String(input.startup_idea || '').trim();

  if (!eventId || !fullName || !email || !phone || !college || !course || !semesterYear) {
    return jsonResponse(
      request,
      env,
      false,
      'Please fill in all required fields (Name, Email, Phone, College, Course, Year).',
      null,
      400
    );
  }

  if (!isValidEmail(email)) {
    return jsonResponse(request, env, false, 'Please provide a valid email address.', null, 400);
  }

  try {
    const event = await env.DB.prepare(
      `SELECT id, title, event_date, venue, status, registration_mode, reg_deadline, max_seats,
       (SELECT COUNT(*) FROM event_registrations WHERE event_id = events.id) AS current_reg_count
       FROM events WHERE id = ? LIMIT 1`
    )
      .bind(eventId)
      .first();

    if (!event) {
      return jsonResponse(request, env, false, 'The selected event does not exist.', null, 404);
    }

    if (event.registration_mode === 'closed' || event.status === 'past') {
      return jsonResponse(request, env, false, 'Registrations for this event are currently closed.', null, 400);
    }

    if (event.reg_deadline) {
      const deadlineMs = new Date(String(event.reg_deadline).replace(' ', 'T')).getTime();
      if (!Number.isNaN(deadlineMs) && deadlineMs < Date.now()) {
        return jsonResponse(
          request,
          env,
          false,
          'The registration deadline for this event has passed.',
          null,
          400
        );
      }
    }

    if (Number(event.max_seats) > 0 && Number(event.current_reg_count) >= Number(event.max_seats)) {
      return jsonResponse(
        request,
        env,
        false,
        'All available seats for this event have been filled.',
        null,
        400
      );
    }

    const existing = await env.DB.prepare(
      'SELECT id, reg_code FROM event_registrations WHERE event_id = ? AND email = ? LIMIT 1'
    )
      .bind(eventId, email)
      .first();

    if (existing) {
      return jsonResponse(
        request,
        env,
        false,
        `You have already registered for this event with Registration ID: ${existing.reg_code}`,
        { reg_code: existing.reg_code },
        409
      );
    }

    const year = new Date().getFullYear();
    let regCode = `ECELL-${year}-${randomFiveDigits()}`;
    while (
      await env.DB.prepare('SELECT id FROM event_registrations WHERE reg_code = ?').bind(regCode).first()
    ) {
      regCode = `ECELL-${year}-${randomFiveDigits()}`;
    }

    await env.DB.prepare(
      `INSERT INTO event_registrations
       (reg_code, event_id, full_name, email, phone, college, course, semester_year, student_id, linkedin_url, startup_idea, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`
    )
      .bind(
        regCode,
        eventId,
        fullName,
        email,
        phone,
        college,
        course,
        semesterYear,
        studentId,
        linkedinUrl,
        startupIdea
      )
      .run();

    await sendMailNotification(env, {
      to: email,
      subject: `Registration Confirmed: ${event.title}`,
      body:
        `Dear ${fullName},\n\n` +
        `Your registration for "${event.title}" has been confirmed.\n` +
        `Registration ID: ${regCode}\n` +
        `Event Date: ${event.event_date || ''}\n` +
        `Venue: ${event.venue || ''}\n\n` +
        `Please bring this registration ID for entry.\n\n` +
        `Regards,\nE-Cell DAV College Jalandhar`,
    });

    const registeredAt = new Date().toISOString().replace('T', ' ').slice(0, 19);

    return jsonResponse(request, env, true, 'Registration confirmed successfully!', {
      reg_code: regCode,
      event_id: eventId,
      event_title: event.title,
      full_name: fullName,
      email,
      phone,
      college,
      course,
      registered_at: registeredAt,
    });
  } catch (err) {
    return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
  }
}

export async function handleRegistrations(request, env) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const method = request.method;

  if (method === 'GET') {
    const eventId = url.searchParams.get('event_id');
    const search = url.searchParams.get('search');
    const status = url.searchParams.get('status');
    const exportType = url.searchParams.get('export');

    try {
      let sql = `SELECT r.*, e.title AS event_title, e.category AS event_category
                 FROM event_registrations r
                 JOIN events e ON r.event_id = e.id
                 WHERE 1=1`;
      const bindings = [];

      if (eventId && eventId !== 'All') {
        sql += ' AND r.event_id = ?';
        bindings.push(eventId);
      }
      if (status && status !== 'All') {
        sql += ' AND r.status = ?';
        bindings.push(status);
      }
      if (search) {
        sql +=
          ' AND (r.full_name LIKE ? OR r.email LIKE ? OR r.phone LIKE ? OR r.reg_code LIKE ? OR r.college LIKE ?)';
        const term = `%${search}%`;
        bindings.push(term, term, term, term, term);
      }

      sql += ' ORDER BY r.registered_at DESC, r.id DESC';
      const { results } = await env.DB.prepare(sql).bind(...bindings).all();
      const registrations = results || [];

      if (exportType === 'csv') {
        const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
        return csvResponse(
          request,
          env,
          `ecell_registrations_${stamp}.csv`,
          [
            'Reg ID',
            'Event Title',
            'Participant Name',
            'Email',
            'Phone',
            'College',
            'Course',
            'Year',
            'Student ID',
            'LinkedIn',
            'Status',
            'Registered At',
          ],
          registrations.map((row) => [
            row.reg_code,
            row.event_title,
            row.full_name,
            row.email,
            row.phone,
            row.college,
            row.course,
            row.semester_year,
            row.student_id,
            row.linkedin_url,
            row.status,
            row.registered_at,
          ])
        );
      }

      return jsonResponse(request, env, true, 'Registrations retrieved', registrations);
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'PATCH' || method === 'PUT') {
    const input = await readJsonBody(request);
    const id = Number.parseInt(url.searchParams.get('id') || input.id || '0', 10);
    const status = input.status || 'confirmed';
    if (!id) return jsonResponse(request, env, false, 'Registration ID required', null, 400);

    try {
      await env.DB.prepare('UPDATE event_registrations SET status = ? WHERE id = ?')
        .bind(status, id)
        .run();
      return jsonResponse(request, env, true, 'Attendance/Status updated successfully');
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'DELETE') {
    const id = Number.parseInt(url.searchParams.get('id') || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'Registration ID required', null, 400);

    try {
      await env.DB.prepare('DELETE FROM event_registrations WHERE id = ?').bind(id).run();
      return jsonResponse(request, env, true, 'Registration removed successfully');
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}

export async function handleJoin(request, env) {
  const limited = await checkRateLimit(request, env, 5, 60);
  if (limited) return limited;

  if (request.method !== 'POST') {
    return jsonResponse(request, env, false, 'Method not allowed', null, 405);
  }

  const input = await readJsonBody(request);
  const fullName = String(input.full_name || '').trim();
  const email = String(input.email || '').trim();
  const phone = String(input.phone || '').trim();
  const college = String(input.college || 'DAV College Jalandhar').trim();
  const course = String(input.course || '').trim();
  const semesterYear = String(input.semester_year || '').trim();
  const studentId = String(input.student_id || '').trim();
  const departmentInterest = String(input.department_interest || '').trim();
  const whyJoin = String(input.why_join || '').trim();
  const pastExperience = String(input.past_experience || '').trim();
  const linkedinUrl = String(input.linkedin_url || '').trim();

  if (!fullName || !email || !phone || !course || !semesterYear || !departmentInterest || !whyJoin) {
    return jsonResponse(
      request,
      env,
      false,
      'Please fill in all required fields (Name, Email, Phone, Course, Year, Preferred Wing, Statement of Purpose).',
      null,
      400
    );
  }

  if (!isValidEmail(email)) {
    return jsonResponse(request, env, false, 'Please provide a valid email address.', null, 400);
  }

  try {
    const existing = await env.DB.prepare(
      'SELECT id, app_code FROM member_applications WHERE email = ? LIMIT 1'
    )
      .bind(email)
      .first();

    if (existing) {
      return jsonResponse(
        request,
        env,
        false,
        `You have already applied for E-Cell DAV membership with Application ID: ${existing.app_code}`,
        { app_code: existing.app_code },
        409
      );
    }

    const year = new Date().getFullYear();
    let appCode = `ECELL-JOIN-${year}-${randomFiveDigits()}`;
    while (
      await env.DB.prepare('SELECT id FROM member_applications WHERE app_code = ?').bind(appCode).first()
    ) {
      appCode = `ECELL-JOIN-${year}-${randomFiveDigits()}`;
    }

    await env.DB.prepare(
      `INSERT INTO member_applications
       (app_code, full_name, email, phone, college, course, semester_year, student_id, department_interest, why_join, past_experience, linkedin_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
      .bind(
        appCode,
        fullName,
        email,
        phone,
        college,
        course,
        semesterYear,
        studentId,
        departmentInterest,
        whyJoin,
        pastExperience,
        linkedinUrl
      )
      .run();

    await sendMailNotification(env, {
      to: email,
      subject: 'Application Submitted: E-Cell DAV Membership',
      body:
        `Dear ${fullName},\n\n` +
        `Your membership application has been submitted successfully.\n` +
        `Application ID: ${appCode}\n` +
        `Preferred Wing: ${departmentInterest}\n\n` +
        `We will review your application and get back to you.\n\n` +
        `Regards,\nE-Cell DAV College Jalandhar`,
    });

    const appliedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);

    return jsonResponse(
      request,
      env,
      true,
      'Membership application submitted successfully! Welcome to E-Cell DAV.',
      {
        app_code: appCode,
        full_name: fullName,
        email,
        phone,
        college,
        course,
        semester_year: semesterYear,
        department_interest: departmentInterest,
        status: 'pending',
        applied_at: appliedAt,
      }
    );
  } catch (err) {
    return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
  }
}

export async function handleMemberApplications(request, env) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const method = request.method;

  if (method === 'GET') {
    const department = url.searchParams.get('department');
    const status = url.searchParams.get('status');
    const search = url.searchParams.get('search');
    const exportType = url.searchParams.get('export');

    try {
      let sql = 'SELECT * FROM member_applications WHERE 1=1';
      const bindings = [];

      if (department && department !== 'All') {
        sql += ' AND department_interest = ?';
        bindings.push(department);
      }
      if (status && status !== 'All') {
        sql += ' AND status = ?';
        bindings.push(status);
      }
      if (search) {
        sql +=
          ' AND (full_name LIKE ? OR email LIKE ? OR phone LIKE ? OR app_code LIKE ? OR course LIKE ?)';
        const term = `%${search}%`;
        bindings.push(term, term, term, term, term);
      }

      sql += ' ORDER BY applied_at DESC, id DESC';
      const { results } = await env.DB.prepare(sql).bind(...bindings).all();
      const applications = results || [];

      if (exportType === 'csv') {
        const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
        return csvResponse(
          request,
          env,
          `ecell_member_applications_${stamp}.csv`,
          [
            'Application ID',
            'Candidate Name',
            'Email',
            'Phone',
            'College',
            'Course',
            'Year',
            'Student ID',
            'Wing Interest',
            'Why Join',
            'Past Experience',
            'LinkedIn',
            'Status',
            'Applied At',
          ],
          applications.map((row) => [
            row.app_code,
            row.full_name,
            row.email,
            row.phone,
            row.college,
            row.course,
            row.semester_year,
            row.student_id,
            row.department_interest,
            row.why_join,
            row.past_experience,
            row.linkedin_url,
            row.status,
            row.applied_at,
          ])
        );
      }

      return jsonResponse(request, env, true, 'Applications retrieved', applications);
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'PATCH' || method === 'PUT') {
    const input = await readJsonBody(request);
    const id = Number.parseInt(url.searchParams.get('id') || input.id || '0', 10);
    const status = input.status || 'pending';
    const notes = input.notes ?? null;
    if (!id) return jsonResponse(request, env, false, 'Application ID required', null, 400);

    try {
      await env.DB.prepare(
        'UPDATE member_applications SET status = ?, notes = COALESCE(?, notes) WHERE id = ?'
      )
        .bind(status, notes, id)
        .run();
      return jsonResponse(request, env, true, 'Application status updated successfully');
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  if (method === 'DELETE') {
    const id = Number.parseInt(url.searchParams.get('id') || '0', 10);
    if (!id) return jsonResponse(request, env, false, 'Application ID required', null, 400);

    try {
      await env.DB.prepare('DELETE FROM member_applications WHERE id = ?').bind(id).run();
      return jsonResponse(request, env, true, 'Application removed successfully');
    } catch (err) {
      return jsonResponse(request, env, false, `Database error: ${err.message}`, null, 500);
    }
  }

  return jsonResponse(request, env, false, 'Method not allowed', null, 405);
}
