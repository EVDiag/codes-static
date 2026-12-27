/**
 * codes.evdiag.net: the static pages, and POST /api/contact for the feedback form on /support.
 *
 * The form's message is checked and emailed to CONTACT_TO through Resend. Nothing is stored, and the log never holds
 * a name, an address or a message.
 *
 * Settings (wrangler.toml): CONTACT_TO, CONTACT_FROM, CONTACT_LIMIT. Secret (Cloudflare): RESEND_API_KEY.
 */

// The value the form sends -> the words in the subject line. The form's list is in src/pages/support.html.
export const TOPICS = {
  feedback: 'Feedback',
  idea: 'Idea',
  bug: 'Something is wrong',
  question: 'Question',
  team: 'Team and pairing',
  purchase: 'Purchase',
  delete: 'Delete my data',
  other: 'Something else',
};
export const LIMITS = { name: 120, email: 200, device: 200, message: 5000 };
const MIN_MESSAGE = 10;
const MAX_BODY = 32 * 1024;
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
const BY_EMAIL = 'Please write to support@evdiag.net instead.';

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });
const refuse = (status, error, field) => json({ ok: false, error, ...(field && { field }) }, status);

// One line, safe in a mail header.
const line = v => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim();
// Several lines: line breaks and tabs stay, other control characters go.
const text = v => (typeof v === 'string' ? v : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();

export async function handleContact(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405, { allow: 'POST' });
  if (request.headers.get('origin') !== new URL(request.url).origin) return refuse(403, 'Not allowed from this site.');

  if (env.CONTACT_LIMIT) {
    const { success } = await env.CONTACT_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' });
    if (!success) return refuse(429, 'That was a lot of messages in a short time. Please wait a minute and try again.');
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return refuse(413, 'That message is too long.');
    body = JSON.parse(raw);
  } catch { /* answered below */ }
  if (!body || typeof body !== 'object') return refuse(400, 'The form could not be read. Please reload the page and try again.');

  const name = line(body.name), email = line(body.email), device = line(body.device), message = text(body.message);
  const topic = Object.hasOwn(TOPICS, body.topic) ? TOPICS[body.topic] : TOPICS.other;
  if (!EMAIL.test(email) || email.length > LIMITS.email) return refuse(400, 'Please check the email address.', 'email');
  if (message.length < MIN_MESSAGE) return refuse(400, 'Please tell us a little more.', 'message');
  if (message.length > LIMITS.message) return refuse(400, `Please keep it under ${LIMITS.message} characters.`, 'message');
  if (name.length > LIMITS.name) return refuse(400, 'That name is too long.', 'name');
  if (device.length > LIMITS.device) return refuse(400, 'Please shorten the phone and version.', 'device');

  if (!env.RESEND_API_KEY) {
    console.error('contact: RESEND_API_KEY is not set');
    return refuse(503, `The form is not switched on yet. ${BY_EMAIL}`);
  }

  // The hidden field. A person never sees it, but autofill can fill it, so a message is marked, never dropped.
  const suspect = line(body.hp_check) !== '';
  const mail = [
    message, '', '---',
    `Topic:  ${topic}`,
    `From:   ${name ? `${name} <${email}>` : email}`,
    ...(device ? [`Phone:  ${device}`] : []),
    'Sent with the form on codes.evdiag.net. Reply to this email to answer.',
    ...(suspect ? ['The hidden anti-spam field was filled in, so this may be a robot, or a browser that fills in forms.'] : []),
  ].join('\n');

  let answer;
  try {
    answer = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.CONTACT_FROM,
        to: [env.CONTACT_TO],
        reply_to: email,
        subject: `${suspect ? '[Possible spam] ' : ''}[codes.] ${topic}${name ? ` - ${name}` : ''}`,
        text: mail,
      }),
    });
  } catch { /* answered below */ }
  if (!answer || !answer.ok) {
    console.error('contact: Resend answered', answer ? answer.status : 'nothing');
    return refuse(502, `The message could not be sent. ${BY_EMAIL}`);
  }
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && url.hostname !== 'localhost') {
      url.protocol = 'https:';
      return Response.redirect(url.href, 301);
    }
    if (url.pathname === '/api/contact') return handleContact(request, env);
    return env.ASSETS.fetch(request);
  },
};
