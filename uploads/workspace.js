import {
  api,
  $,
  esc,
  words,
  date,
  options,
  empty,
  notify,
  errorText,
  busy,
  dialog,
  auth,
  support,
  reference,
  pager,
} from './site.js';

const work = $('#work');
const query = new URLSearchParams(location.search);
const feedback = '<p class="feedback" role="alert"></p>';
const reason =
  '<label>Reason<textarea name="reason" rows="3" required minlength="5" maxlength="1500"></textarea></label>';
const field = (label, key, values, v = '') =>
  `<label>${label}<select name="${key}">${options(values, v)}</select></label>`;
const check = (key, text) =>
  `<label class="check"><input type="checkbox" name="${key}"> ${text}</label>`;
const payload = (form) => Object.fromEntries([...new FormData(form)].filter(([, v]) => v.trim()));
function onSubmit(form, action) {
  form.onsubmit = (e) => {
    e.preventDefault();
    busy(e.submitter, () => action(payload(form), e.submitter), $('.feedback', form));
  };
}
let generation = 0;
async function render(content) {
  const current = ++generation;
  const box = document.createElement('div');
  box.className = 'stack';
  work.textContent = 'Loading…';
  try {
    await content(box);
    if (current === generation) work.replaceChildren(box);
  } catch (e) {
    if (current === generation) work.innerHTML = empty(errorText(e));
  }
}
export function workspace(user, page) {
  const admin = page === 'programmer';
  if (!user) {
    work.innerHTML = `<section class="panel stack"><h2>${admin ? 'Programmer login required' : 'Log in to share a story'}</h2>
      <p>${admin ? 'Use your programmer account to manage users and database exports.' : 'Create an account to contribute, check reviews and track your requests.'}</p>
      <div class="actions"><button class="btn btn-primary">Log in</button>${admin ? '' : '<button class="btn">Create an account</button>'}</div></section>`;
    work.querySelectorAll('button').forEach((b, i) => (b.onclick = () => auth(i === 1)));
    return;
  }
  if (admin) {
    if (user.role !== 'programmer') {
      work.innerHTML = empty('Programmer access required. Log out and use your programmer account.');
      return;
    }
    return render(consolePanel);
  }
  const tabs = [
    ['contribute', 'Share a story', contribute],
    ['mine', 'My submissions', (box) => records(box, false)],
  ];
  if (user.role === 'steward')
    tabs.push(['review', 'Review queue', (box) => records(box, true)], ['lens', 'Witness Lens', lens]);
  function route() {
    const [key, , view] = tabs.find((t) => '#' + t[0] === location.hash) || tabs[0];
    $('#workspace-tabs').innerHTML = tabs
      .map(
        ([id, label]) =>
          `<a href="/workspace#${id}" ${key === id ? 'aria-current="page"' : ''}>${label}</a>`,
      )
      .join('');
    render(view);
  }
  window.addEventListener('hashchange', route);
  route();
}

async function consolePanel(box) {
  const [info, users] = await Promise.all([api.status(), api.users()]);
  box.innerHTML = `<div class="columns">
    <section class="panel stack"><div class="eyebrow">Active database</div>
      <h2>${info.provider === 'turso' ? 'Turso Cloud' : info.provider === 'sqlite' ? 'Local SQLite' : esc(info.provider)}</h2>
      <code>${esc(info.path || info.databaseUrl || 'Managed connection')}</code>
      <small>${info.bytes ? (info.bytes / 1024).toFixed(1) + ' KiB · ' : ''}${info.demo ? 'Fictional pilot enabled' : 'Live archive'}</small>
      <div class="metrics">${Object.entries(info.tables)
        .map(([table, n]) => `<div><strong>${n}</strong>${words(table)}</div>`)
        .join('')}</div>
      <h3>Backups</h3><p>Keep exports private. They include email addresses, password hashes and restricted accounts. Active sessions are excluded.</p>
      <div class="actions"><a href="/api/programmer/backup.sql" download class="btn">Download SQL ↓</a>${info.path ? '<button id="save" class="btn">Save local copy</button>' : ''}</div>
      <output></output></section>
    <div class="stack"><form class="panel stack"><div class="eyebrow">Access</div><h2>Create a user</h2>
      <label>Name<input name="name" autocomplete="off" required minlength="2" maxlength="120"></label>
      <label>Email<input type="email" name="email" autocomplete="off" required></label>
      <label>Password<input type="password" name="password" required minlength="10" maxlength="128" autocomplete="new-password" placeholder="At least 10 characters"></label>
      ${field('Role', 'role', [
        ['contributor', 'Contributor'],
        ['steward', 'Steward'],
      ])}
      <small>Contributors share accounts. Stewards also decide what appears in the public archive.</small>
      ${feedback}<button class="btn btn-primary">Create user</button></form>
      <section class="panel stack"><h3>Manual entry</h3><p>Add a cultural account and send it to a steward for review.</p><a class="text-btn" href="/workspace#contribute">Share a story →</a></section>
    </div></div>
    <section class="panel stack"><h2>Users (${users.length})</h2>
      ${users.map((u) => `<div class="row"><strong>${esc(u.name)}</strong><span>${esc(u.email)}</span><span class="badge">${esc(u.role)}</span></div>`).join('')}
    </section>`;
  const save = $('#save', box);
  if (save)
    save.onclick = () =>
      busy(
        save,
        async () => {
          $('output', box).textContent = 'Saved to ' + (await api.backup()).path;
        },
        $('output', box),
      );
  onSubmit($('form', box), async (data) => {
    await api.createUser(data);
    notify('User created.');
    render(consolePanel);
  });
}

async function stories(filters) {
  const choices = [];
  let page;
  do {
    page = await api.items({ ...filters, limit: 100, offset: choices.length });
    choices.push(...page.items.map((s) => [s.id, s.title + ' · ' + s.place]));
  } while (page.items.length && choices.length < page.total);
  return choices;
}
function analysis(a) {
  const matches = [...(a.candidates || []), ...(a.related || [])];
  return `<div class="evidence stack"><strong>Suggested category · ${esc(a.prediction.category)}</strong>
    <div>${a.flags.length ? 'Review flags · ' + a.flags.map(words).join(', ') : 'No automated flags'}</div>
    ${
      matches
        .map(
          (
            m,
          ) => `<div><a class="text-btn" href="/archive?story=${encodeURIComponent(m.storyId)}" target="_blank" rel="noopener">${esc(m.title)} ↗</a>
      · ${Math.round(m.similarity * 100)}% similarity ${m.nearDuplicate ? '· possible copy' : ''}</div>`,
        )
        .join('') || '<small>No similar published accounts found.</small>'
    }
    <small>Matches are suggestions. A steward checks every submission.</small></div>`;
}

async function contribute(box) {
  const edit = query.get('edit');
  const [places, categories, old] = await Promise.all([
    api.places(),
    api.categories(),
    edit ? api.contribution(edit) : null,
  ]);
  const proposed = old?.location && !places.some(p => p.id === old.placeId);
  if (proposed) places.push(old.location);
  box.innerHTML = `<form class="panel stack story-form">
    <h2>${edit ? 'Revise your account' : 'Record an account'}</h2>
    ${edit ? '<p>Submitting this revision withdraws the original and sends the replacement for review.</p>' : ''}
    <div class="pair">${field(
      'Place',
      'placeId',
      places.map((p) => [p.id, p.name + ' · ' + p.state + ', ' + p.country]),
      old?.placeId || query.get('place'),
    )}
    ${field('Story', 'storyId', [['', 'New story']])}</div>
    <label>Title<input name="title" required minlength="2" maxlength="120" dir="auto"></label>
    <label>Your account<textarea name="text" required minlength="20" maxlength="6000" rows="7" dir="auto" placeholder="Tell the story in its original language…"></textarea></label>
    <div class="pair">${field('Category', 'category', [['', 'Suggest automatically'], ...categories])}
    <label>Language code<input name="language" required pattern="[a-z]{2,3}(-[a-zA-Z0-9]{2,8}){0,3}" value="en" placeholder="en, hi, bn…"></label></div>
    <h3>Source and permissions</h3><div class="pair">
    ${field('Source', 'sourceType', [
      ['oral', 'Oral account'],
      ['observation', 'First-hand observation'],
      ['document', 'Document'],
      ['web', 'Website'],
      ['unknown', 'Unknown'],
    ])}
    <label>Private source label (optional)<input name="sourceLabel" minlength="2" maxlength="120" placeholder="Reuse the same alias for a retelling"></label></div>
    <div class="pair"><label>Public reference (optional)<input name="evidenceUrl" type="url" placeholder="https://…"></label>
    <label>Public credit (optional)<input name="attribution" minlength="2" maxlength="120" placeholder="Anonymous"></label></div>
    ${check('attributionConsent', 'I have permission to publish this credit.')}
    ${field('Visibility', 'visibility', [
      ['public', 'Public after review'],
      ['restricted', 'Restricted to the contributor and review team'],
    ])}
    ${check('sensitive', 'Sensitive material. Keep this account restricted.')}
    ${check('consent', 'I have permission to store this account and share it at the selected visibility.')}
    <div class="preview" aria-live="polite"></div>${feedback}
    <div class="actions"><button class="btn btn-primary" type="submit">${edit ? 'Replace and resubmit' : 'Submit for review'}</button>
    <button id="analyze" type="submit" class="btn">Check for similar stories</button></div></form>`;
  const form = $('form', box),
    f = form.elements;
  f.consent.required = true;
  if (old) {
    for (const k of [
      'title',
      'text',
      'language',
      'sourceLabel',
      'sourceType',
      'category',
      'evidenceUrl',
      'attribution',
      'visibility',
    ])
      f[k].value = old[k] || '';
    f.sensitive.checked = old.sensitive;
  }
  function sync() {
    f.sourceLabel.disabled = ['unknown', 'observation'].includes(f.sourceType.value);
    f.attributionConsent.required = !!f.attribution.value.trim();
    f.attributionConsent.parentElement.hidden = !f.attributionConsent.required;
    if (!f.attributionConsent.required) f.attributionConsent.checked = false;
    if (f.sensitive.checked) f.visibility.value = 'restricted';
    f.visibility.disabled = f.sensitive.checked;
    $('.preview', form).replaceChildren();
  }
  form.oninput = sync;
  sync();
  let seq = 0;
  async function destinations(selected) {
    const n = ++seq;
    f.storyId.innerHTML = options([['', 'New story']]);
    const entries = await stories({ placeId: f.placeId.value });
    if (seq === n) f.storyId.innerHTML = options([['', 'New story'], ...entries], selected);
  }
  f.placeId.onchange = () => busy(null, () => destinations());
  await destinations(old?.storyId || query.get('story'));
  onSubmit(form, async (data, b) => {
    if (proposed && data.placeId === old.placeId) {
      data.location = old.location;
      delete data.placeId;
    }
    for (const k of ['sensitive', 'consent', 'attributionConsent']) data[k] = f[k].checked;
    data.visibility = f.visibility.value;
    if (b?.id === 'analyze') {
      $('.preview', form).innerHTML = analysis(await api.analyze(data));
      return;
    }
    if (edit) {
      if (!confirm('Withdraw the original and send this version for a new review?')) return;
      await api.replace(edit, data);
    } else await api.submit(data);
    location.assign('/workspace#mine');
  });
}

async function records(box, review) {
  const [places, tickets] = await Promise.all([
    api.places(),
    review ? api.requests() : api.myRequests(),
  ]);
  const names = new Map(places.map((p) => [p.id, p.name]));
  box.innerHTML = `<div class="row"><h2>${review ? 'Review accounts' : 'My submissions'}</h2>
    ${
      review
        ? field('Status', 'status', [
            ['pending', 'Pending'],
            ['request_changes', 'Changes requested'],
            ['approved', 'Approved'],
            ['restricted', 'Restricted'],
            ['rejected', 'Rejected'],
          ])
        : ''
    }</div>
    <div class="records"></div><div class="pager"></div>
    <h2>${review ? 'Open requests' : 'My requests'}</h2>
    ${
      tickets
        .map(
          (
            t,
          ) => `<article class="panel stack"><strong>${words(t.kind)} · ${words(t.status)} · ${date(t.createdAt)}</strong>
      <p>${esc(t.message)}</p>${t.response ? `<p>Response · ${esc(t.response)}</p>` : ''}
      ${review ? '<button class="text-btn" data-request>Review request →</button>' : ''}</article>`,
        )
        .join('') || empty('No correction or removal requests.')
    }`;
  const list = $('.records', box),
    filter = $('select', box);
  let serial = 0;
  function refresh() {
    render((b) => records(b, review));
  }
  async function load(offset = 0) {
    const turn = ++serial;
    list.textContent = 'Loading…';
    try {
      const args = { offset, limit: 15 };
      const page = review ? await api.queue({ ...args, status: filter.value }) : await api.mine(args);
      if (turn !== serial) return;
      list.innerHTML =
        page.items
          .map(
            (a) => `<button class="record" type="button"><span class="badge">${words(a.status)}</span>
        <span><strong>${esc(a.title)}</strong><small>${esc(names.get(a.placeId) || 'Proposed location')} · ${esc(a.language)} · ${date(a.updatedAt)}</small></span>
        <span>Open →</span></button>`,
          )
          .join('') ||
        empty(review ? 'No accounts in this queue.' : 'Your contributions will appear here.');
      list
        .querySelectorAll('button')
        .forEach(
          (button, i) =>
            (button.onclick = () => busy(button, () => detail(page.items[i].id, review, refresh))),
        );
      pager($('.pager', box), page, load);
    } catch (e) {
      list.innerHTML = empty(errorText(e));
    }
  }
  box
    .querySelectorAll('[data-request]')
    .forEach(
      (b, i) =>
        (b.onclick = () => busy(b, () => detail(tickets[i].accountId, true, refresh, tickets[i]))),
    );
  if (filter) filter.onchange = () => load();
  await load();
}
async function detail(key, review, refresh, ticket = null) {
  const a = await api.contribution(key);
  const canPublish =
    review &&
    !ticket &&
    a.status === 'pending' &&
    !a.sensitive &&
    a.visibility === 'public' &&
    a.consent;
  const targets = canPublish ? await stories({ placeId: a.placeId }) : [];
  const modal =
    dialog(`<div class="stack"><div class="eyebrow">${words(a.status)} · ${esc(a.visibility)} · ${esc(a.language)}</div>
    <h2>${esc(a.title)}</h2>
    ${a.location ? '<small>' + esc([a.location.name, a.location.district, a.location.state, a.location.country].filter(Boolean).join(', ')) + '</small>' : ''}
    <p dir="auto" class="original">${esc(a.text)}</p>
    <small>${esc(a.category)} · ${words(a.sourceType)} · ${esc(a.sourceLabel || 'No private label')} · ${esc(a.attribution || 'Anonymous')}</small>
    ${reference(a.evidenceUrl)}
    ${review ? analysis(a) : ''}
    ${a.reviews.map((r) => `<div class="evidence"><strong>${words(r.decision)} · ${date(r.at)}</strong><p>${esc(r.reason)}</p></div>`).join('')}
    ${!review ? `<div class="actions"><a href="/workspace?edit=${encodeURIComponent(key)}#contribute" class="btn">Revise</a><button class="text-btn danger">Withdraw</button></div>` : ''}
    ${ticket ? `<h3>${words(ticket.kind)} request</h3><p>${esc(ticket.message)}</p>` : ''}
    <form class="stack"></form></div>`);
  function done(message) {
    modal.close();
    notify(message);
    refresh();
  }
  if (!review) {
    $('.danger', modal).onclick = (e) =>
      busy(e.target, async () => {
        if (!confirm('Permanently withdraw this account and remove its text from the archive?')) return;
        await api.withdraw(key);
        done('Account withdrawn.');
      });
    return;
  }
  const form = $('form', modal);
  if (ticket) {
    form.innerHTML =
      field('Response', 'decision', [
        ['dismiss', 'Dismiss'],
        ['unpublish', 'Unpublish account'],
      ]) +
      reason +
      feedback +
      '<button class="btn btn-primary">Resolve request</button>';
    onSubmit(form, async (data) => {
      await api.resolve(ticket.id, data);
      done('Request resolved.');
    });
    return;
  }
  if (!['pending', 'approved'].includes(a.status)) return;
  const choices = [['restrict', 'Restrict']];
  if (a.status === 'pending')
    choices.unshift(['request_changes', 'Request changes'], ['reject', 'Reject']);
  if (canPublish) choices.unshift(['approve', 'Approve for publication']);
  form.innerHTML = `${field('Decision', 'decision', choices)}
    <div class="pair">${field('Publish to', 'storyId', [['', 'New story'], ...targets], a.storyId)}
      ${field('Relation', 'relation', [
        ['supports', 'Supports'],
        ['disagrees', 'Disagrees'],
      ])}</div>
    ${reason}${feedback}<button class="btn btn-primary">Save decision</button>`;
  const f = form.elements;
  function sync() {
    $('.pair', form).hidden = f.storyId.disabled = f.decision.value !== 'approve';
    f.relation.disabled = f.storyId.disabled || !f.storyId.value;
  }
  form.onchange = sync;
  sync();
  onSubmit(form, async (data) => {
    if (data.decision === 'approve' && !data.storyId) data.newStory = true;
    await api.decide(key, data);
    done('Decision saved.');
  });
}
async function lens(box) {
  const entries = await stories({});
  if (!entries.length) {
    box.innerHTML = empty('Publish a story to explore its sources.');
    return;
  }
  box.innerHTML = `<section class="panel stack"><h2>Witness Lens</h2><p>Exclude source groups to see how support changes. This simulation does not change the archive.</p>
    ${field('Published story', 'storyId', entries)}${check('pending', 'Include eligible pending accounts in the simulation')}
    <div id="groups" class="stack"></div><div class="pair" id="comparison"></div>${feedback}
    <div class="actions"><a class="text-btn" target="_blank" rel="noopener">Read published accounts ↗</a><button class="btn btn-primary" hidden>Mark as corroborated</button></div></section>`;
  const select = $('select', box),
    pending = $('input', box),
    confirmButton = $('button', box);
  let seq = 0;
  async function compare(reset = false) {
    const n = ++seq,
      id = select.value;
    const excluded = reset ? [] : [...box.querySelectorAll('#groups input:checked')].map((x) => x.value);
    confirmButton.hidden = true;
    $('.feedback', box).textContent = '';
    $('a', box).href = '/archive?story=' + encodeURIComponent(id);
    try {
      const result = await api.lens(id, excluded, pending.checked);
      if (n !== seq) return;
      $('#groups', box).innerHTML =
        result.groups
          .map(
            (g) =>
              `<label class="check"><input type="checkbox" value="${esc(g.id)}" ${excluded.includes(g.id) ? 'checked' : ''}> Exclude ${esc(g.label)} (${g.accountIds.length})</label>`,
          )
          .join('') || '<small>No declared source groups.</small>';
      $('#comparison', box).innerHTML =
        `<div><h3>Before</h3>${support(result.before)}</div><div><h3>After exclusions</h3>${support(result.after)}</div>`;
      confirmButton.hidden =
        pending.checked || excluded.length > 0 || result.before.status !== 'eligible_for_review';
    } catch (e) {
      if (n === seq) {
        $('#comparison', box).replaceChildren();
        $('#groups', box).replaceChildren();
        $('.feedback', box).textContent = errorText(e);
      }
    }
  }
  box.onchange = (e) => compare(e.target === select || e.target === pending);
  confirmButton.onclick = () =>
    busy(
      confirmButton,
      async () => {
        if (!confirm('Have you reviewed the published evidence for this story?')) return;
        await api.corroborate(select.value);
        notify('Corroboration recorded.');
        await compare(true);
      },
      $('.feedback', box),
    );
  await compare();
}
