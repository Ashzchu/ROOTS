import { createRootsClient } from './integration/roots-api.mjs';

export const api = createRootsClient();
export const $ = (s, parent = document) => parent.querySelector(s);
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );
export const words = (s) => esc(s).replaceAll('_', ' ');
export const date = (v) =>
  new Date(v).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
export const empty = (text) => `<div class="empty-state">${esc(text)}</div>`;
export const options = (rows, selected = '') =>
  rows
    .map((r) => {
      const [value, label] = Array.isArray(r) ? r : [r, r];
      return `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`;
    })
    .join('');
export function notify(message) {
  const box = $('#notice');
  box.textContent = message;
  box.hidden = false;
  clearTimeout(notify.reset);
  notify.reset = setTimeout(() => (box.hidden = true), 5400);
}
export function errorText(e) {
  return e instanceof TypeError && /fetch|network/i.test(e.message)
    ? 'Connection unavailable. Reconnect to continue.'
    : e.message;
}
export async function busy(button, action, output) {
  if (button?.disabled) return;
  if (button) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
  }
  if (output) output.textContent = '';
  try {
    await action();
  } catch (e) {
    if (output) output.textContent = errorText(e);
    else notify(errorText(e));
  } finally {
    if (button) {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  }
}
export function dialog(content, name = 'panel-dialog') {
  const el = document.createElement('dialog');
  el.className = name;
  el.innerHTML = `<button class="modal-close" aria-label="Close" type="button">×</button>${content}`;
  document.body.append(el);
  $('.modal-close', el).onclick = () => el.close();
  el.addEventListener('close', () => el.remove(), { once: true });
  el.showModal();
  return el;
}
export function auth(signup = false) {
  const modal = dialog(
    `<form class="stack" id="signin">
    <span class="eyebrow">ROOTS account</span><h2></h2>
    <label>Full name<input name="name" minlength="2" maxlength="120" autocomplete="name"></label>
    <label>Email<input name="email" type="email" required autocomplete="email"></label>
    <label>Password<input name="password" type="password" required minlength="10" maxlength="128"></label>
    <small>Use 10 to 128 characters.</small><p class="feedback" role="alert"></p>
    <button type="submit" class="btn btn-primary"></button>
    <button type="button" class="text-btn" id="switch"></button></form>`,
    'panel-dialog narrow',
  );
  const form = $('form', modal);
  function mode() {
    $('h2', modal).textContent = signup ? 'Join the archive' : 'Welcome back';
    form.elements.name.required = signup;
    form.elements.name.parentElement.hidden = !signup;
    form.elements.password.autocomplete = signup ? 'new-password' : 'current-password';
    $('#switch', modal).textContent = signup
      ? 'Already registered? Log in'
      : 'New here? Create an account';
    $('button[type=submit]', modal).textContent = signup ? 'Create account' : 'Log in';
    $('.feedback', modal).textContent = '';
    form.elements[signup ? 'name' : 'email'].focus();
  }
  mode();
  $('#switch', modal).onclick = () => {
    signup = !signup;
    mode();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    busy(
      event.submitter,
      async () => {
        const data = Object.fromEntries(new FormData(form));
        if (!signup) delete data.name;
        const profile = await api[signup ? 'signup' : 'login'](data);
        modal.close();
        if (document.body.dataset.page === 'programmer' && profile.role !== 'programmer')
          location.href = '/workspace';
        else location.reload();
      },
      $('.feedback', modal),
    );
  };
}
export function support(s) {
  const count = (n, label, plural = label + 's') => n + ' ' + (n === 1 ? label : plural);
  return `<div class="evidence"><strong>${words(s.status)}</strong>
    <div>${count(s.accounts, 'account')} · ${count(s.supportingGroups, 'supporting group')} of ${s.declaredGroups} declared</div>
    <small>${count(s.unknownProvenance, 'unknown source')} · ${count(s.nearDuplicates, 'copy', 'copies')} · ${count(s.disagreements, 'disagreement')} · ${count(s.references, 'reference')}</small></div>`;
}
export function reference(url) {
  if (!url || !/^https?:\/\//i.test(url)) return '';
  return `<a class="text-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Source link ↗</a>`;
}
export function pager(box, page, change) {
  const { limit, offset, total } = page;
  box.innerHTML =
    total <= limit
      ? ''
      : `<button class="btn btn-sm" ${offset ? '' : 'disabled'}>← Previous</button>
    <span>${Math.floor(offset / limit) + 1} / ${Math.ceil(total / limit)}</span>
    <button class="btn btn-sm" ${offset + limit >= total ? 'disabled' : ''}>Next →</button>`;
  box
    .querySelectorAll('button')
    .forEach((b, i) => (b.onclick = () => change(offset + (i ? limit : -limit))));
}
