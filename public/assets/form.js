// The feedback form on /support. It sends to /api/contact (worker/index.js); if that fails, the message stays in the
// form and a link opens it in the person's own email app.
const form = document.getElementById('contact');
const fields = form.elements;
const button = form.querySelector('button[type=submit]');
const label = button.textContent;
const failed = document.getElementById('failed');
const sent = document.getElementById('sent');
const NO_ANSWER = 'The message could not be sent. Please check your connection and try again.';

const topic = () => form.querySelector('[name=topic]:checked');
const showHint = () => form.querySelectorAll('[data-hint]').forEach(h => { h.hidden = h.dataset.hint !== topic().value; });

function showError(name, words) {
  document.getElementById(name + '-error').textContent = words;
  if (words) fields[name].setAttribute('aria-invalid', 'true');
  else fields[name].removeAttribute('aria-invalid');
}

function check() {
  const email = fields.email.value.trim(), message = fields.message.value.trim();
  const errors = {
    message: message.length < 10 ? (message ? 'Please tell us a little more.' : 'Please write your message.') : '',
    email: !email ? 'Please add your email, so we can answer.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? '' : 'Please check the email address.',
    name: '', device: '',
  };
  for (const [name, words] of Object.entries(errors)) showError(name, words);
  const first = Object.keys(errors).find(name => errors[name]);
  if (first) fields[first].focus();
  return !first;
}

function showFailure(words) {
  const body = fields.message.value.trim().slice(0, 1500) + (fields.device.value.trim() ? '\n\n' + fields.device.value.trim() : '');
  document.getElementById('by-email').href = 'mailto:support@evdiag.net?subject=' + encodeURIComponent('codes. - ' + topic().parentNode.textContent.trim())
    + '&body=' + encodeURIComponent(body);
  failed.querySelector('p').textContent = words;
  failed.hidden = false;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  failed.hidden = true;
  if (button.disabled || !check()) return;
  button.disabled = true;
  button.textContent = 'Sending';
  let answer = null;
  try {
    const response = await fetch(form.action, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))), signal: AbortSignal.timeout(20000),
    });
    answer = await response.json();
  } catch { /* no answer, or not one of ours */ }
  button.disabled = false;
  button.textContent = label;
  if (answer && answer.ok) {
    document.getElementById('sent-to').textContent = fields.email.value.trim();
    form.reset();
    showHint();
    form.hidden = true;
    sent.hidden = false;
    sent.focus();
  } else if (answer && answer.field) {
    showError(answer.field, answer.error);
    fields[answer.field].focus();
  } else showFailure(answer && answer.error || NO_ANSWER);
});

form.addEventListener('change', event => { if (event.target.name === 'topic') showHint(); });
form.addEventListener('input', event => { if (event.target.getAttribute('aria-invalid')) showError(event.target.name, ''); });
document.getElementById('again').addEventListener('click', () => { sent.hidden = true; form.hidden = false; fields.message.focus(); });

// /support?topic=idea picks the topic; a link to a question (/support#delete-sync-data) opens it.
function follow() {
  const wanted = document.getElementById(location.hash.slice(1));
  if (wanted && wanted.tagName === 'DETAILS') wanted.open = true;
}
const asked = [...form.querySelectorAll('[name=topic]')].find(t => t.value === new URLSearchParams(location.search).get('topic'));
if (asked) asked.checked = true;
showHint();
follow();
addEventListener('hashchange', follow);
