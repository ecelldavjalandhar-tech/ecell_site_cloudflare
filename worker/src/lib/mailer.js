// Optional non-fatal email notification helper (supports free-tier Resend if RESEND_API_KEY is configured)

export async function sendMailNotification(env, { to, subject, body }) {
  if (!env.RESEND_API_KEY || !to || !subject || !body) return false;

  const fromEmail = env.NOTIFICATION_FROM_EMAIL || 'onboarding@resend.dev';
  const fromName = env.NOTIFICATION_FROM_NAME || 'E-Cell DAV Jalandhar';

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: [to],
        subject,
        text: body,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
