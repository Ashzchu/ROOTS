import {
  api,
  $,
  esc,
  words,
  date,
  options,
  empty,
  notify,
  busy,
  dialog,
  auth,
  support,
  reference,
  pager,
  errorText,
} from './site.js';

const page = document.body.dataset.page;
const links = [
  ['home', '/', 'Home'],
  ['explore', '/explore', 'Explore'],
  ['archive', '/archive', 'Archive'],
];
const params = new URLSearchParams(location.search);
let profile;
$('.site-header').innerHTML = `<div class="nav-inner">
  <a href="/" class="brand"><img width="38" height="38" alt="" src="/assets/mark.svg">ROOTS</a>
  <nav class="nav-links" aria-label="Primary">${links.map(([id, url, text]) => `<a class="nav-link" ${page === id ? 'aria-current="page"' : ''} href="${url}">${text}</a>`).join('')}</nav>
  <div class="actions user-bar"><a href="/workspace#contribute" class="btn btn-sm">＋ Share a story</a><div id="user-actions"></div></div>
</div>`;
function accountActions() {
  const el = $('#user-actions');
  if (!profile) {
    el.innerHTML = '<button class="btn btn-primary btn-sm">Log in / Sign up</button>';
    $('button', el).onclick = () => auth();
  } else {
    el.innerHTML = `<details class="account-menu"><summary class="btn btn-primary btn-sm">${esc(profile.name.slice(0, 17))} ▾</summary>
      <div><small>${words(profile.role)}</small><a href="/workspace">My workspace</a>
      ${profile.role === 'programmer' ? '<a href="/programmer">Programmer console</a>' : ''}
      ${profile.role === 'steward' ? '<a href="/workspace#review">Review queue</a>' : ''}
      <button class="text-btn">Log out</button></div></details>`;
    $('button', el).onclick = (e) =>
      busy(e.target, async () => {
        await api.logout();
        location.href = '/';
      });
    document.addEventListener('click', (e) => {
      if (!el.contains(e.target)) $('details', el).open = false;
    });
    if (profile.role !== 'contributor') {
      const admin =
        profile.role === 'steward' ? ['Review', '/workspace#review'] : ['Console', '/programmer'];
      $('.nav-links').insertAdjacentHTML(
        'beforeend',
        `<a class="nav-link" href="${admin[1]}">${admin[0]}</a>`,
      );
    }
  }
  document.querySelectorAll('[data-open-auth]').forEach((button) => {
    if (profile) button.textContent = 'My workspace';
    button.onclick = () => (profile ? location.assign('/workspace') : auth(true));
  });
}
function message(text) {
  const el = $('#connection');
  el.textContent = text;
  el.hidden = !text;
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data.cachedAt)
      message(
        'Offline copy · Last loaded ' +
          new Date(e.data.cachedAt).toLocaleString() +
          ' · Connect to check for updates.',
      );
  });
}
window.addEventListener('offline', () =>
  message('Offline · Only recently opened public pages are available.'),
);
window.addEventListener('online', () => message('Back online · Refresh to load the latest records.'));
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
api
  .health()
  .then((h) => {
    const local =
      h.database === 'sqlite' ? 'Local SQLite' : h.database === 'turso' ? 'Turso Cloud' : 'PostgreSQL';
    $('#dataset').textContent =
      local +
      (h.demo ? ' · Fictional pilot' : '') +
      ' · ' +
      (h.encoder === 'minilm' ? 'MiniLM' : 'Text matching');
    if (h.demo)
      $('.brand').insertAdjacentHTML(
        'afterend',
        `<span class="demo-flag" title="Fictional pilot records">${h.database === 'sqlite' ? 'Local demo' : 'Demo'}</span>`,
      );
  })
  .catch((e) => {
    if ($('#connection').hidden) message(errorText(e));
  });
const session = api
  .me()
  .catch((e) => {
    if (e.status !== 401 && $('#connection').hidden) message(errorText(e));
    return null;
  })
  .then((user) => {
    profile = user;
    accountActions();
    return user;
  });

function report(account) {
  if (!profile) return auth();
  const modal = dialog(`<form class="stack"><h2>Report an issue</h2><p>${esc(account.title)}</p>
   <label>Request<select name="kind"><option value="correction">Correction</option><option value="removal">Removal</option></select></label>
   <label>Message for the steward<textarea required name="message" rows="5" minlength="5" maxlength="1500"></textarea></label>
   <p class="feedback" role="alert"></p><button class="btn btn-primary">Send for review</button></form>`);
  $('form', modal).onsubmit = (e) => {
    e.preventDefault();
    busy(
      e.submitter,
      async () => {
        await api.report(account.id, Object.fromEntries(new FormData(e.target)));
        $('form', modal).innerHTML =
          '<h2>Request sent</h2><a href="/workspace#mine">Track in my workspace →</a>';
      },
      $('.feedback', modal),
    );
  };
}
async function read(id) {
  const modal = dialog('<p class="wait">Opening story…</p>', 'book-dialog');
  try {
    const item = await api.item(id);
    if (!modal.open) return;
    api.view(id).catch(() => {});
    $('.wait', modal).remove();
    modal.insertAdjacentHTML(
      'beforeend',
      `<div class="book-shell">
      <div class="book-spread">
        <div class="book-page book-page-left">
          <span class="eyebrow">${esc(item.folio)} · ${esc(item.category)}</span>
          <h2>${esc(item.title)}</h2><p>${esc(item.place)}, ${esc(item.state)}, ${esc(item.country)}</p>
          ${support(item.support)}
          <small>Support counts describe what people reported. They cannot establish historical truth.</small>
          <a class="text-btn" href="/workspace?story=${encodeURIComponent(item.id)}&place=${encodeURIComponent(item.placeId)}#contribute">Share your version →</a>
        </div>
        <div class="book-page book-page-right"></div>
      </div>
      <nav class="reader-nav"><button class="btn btn-sm" id="prev">← Previous</button><span></span><button id="next" class="btn btn-sm">Next →</button></nav>
    </div>`,
    );
    const right = $('.book-page-right', modal),
      last = item.accounts.length;
    const prev = $('#prev', modal),
      next = $('#next', modal);
    let i = 0;
    async function turn(index) {
      if (index < 0 || index > last) return;
      i = index;
      prev.disabled = !i;
      next.disabled = i === last;
      next.textContent = i === last - 1 ? 'Connections →' : 'Next →';
      $('.reader-nav span', modal).textContent =
        i === last ? 'Connections & history' : `Account ${i + 1} of ${last}`;
      right.scrollTop = 0;
      if (i < last) {
        const a = item.accounts[i];
        right.innerHTML = `<span class="book-info-heading">${esc(a.language)} · ${words(a.sourceType)} · ${words(a.relation)}</span>
          <h3>${esc(a.title)}</h3><p class="book-story-text" dir="auto" lang="${esc(a.language)}">${esc(a.text)}</p>
          <div class="book-page-footer"><span>${esc(a.attribution || 'Anonymous')} · ${esc(item.year)}</span>${reference(a.evidenceUrl)}</div>
          <button class="text-btn">Suggest a correction or removal</button>`;
        $('button', right).onclick = () => report(a);
      } else {
        right.innerHTML = 'Loading connections…';
        try {
          const [graph, versions] = await Promise.all([api.graph(id), api.versions(id)]);
          if (i !== last) return;
          const title = (key) => {
            const n = graph.nodes.find((node) => node.id === key);
            if (!n) return esc(key);
            if (n.type === 'story' || n.type === 'related') {
              return n.storyId && n.storyId !== id
                ? `<button class="text-btn" data-read="${esc(n.storyId)}">${esc(n.title)}</button>`
                : esc(n.title || 'Story');
            }
            if (n.type === 'place') return esc(n.title || 'Place');
            const idx = item.accounts.findIndex((a) => a.id === key);
            return idx >= 0 ? `Account ${idx + 1}` : esc(n.title || 'Account');
          };
          right.innerHTML = `<h3>Narrative graph</h3>
            ${graph.edges.map((e) => `<div class="edge">${title(e.source)} <small>— ${words(e.type)} —</small> ${title(e.target)}</div>`).join('') || '<p>No connections recorded yet.</p>'}
            <h3>Publication history</h3>${versions.map((v) => `<p>v${v.version} · ${date(v.at)} · ${v.accountIds.length} visible account${v.accountIds.length === 1 ? '' : 's'}${v.corroborated ? ' · corroborated' : ''}</p>`).join('')}`;
          right.querySelectorAll('[data-read]').forEach(
            (b) =>
              (b.onclick = () => {
                modal.close();
                read(b.dataset.read);
              }),
          );
        } catch (e) {
          if (i === last) right.textContent = errorText(e);
        }
      }
    }
    prev.onclick = () => turn(i - 1);
    next.onclick = () => turn(i + 1);
    modal.onkeydown = (e) => {
      if (e.key === 'ArrowLeft') turn(i - 1);
      if (e.key === 'ArrowRight') turn(i + 1);
    };
    let start = 0;
    modal.ontouchstart = (e) => (start = e.touches[0].clientX);
    modal.ontouchend = (e) => {
      const dx = e.changedTouches[0].clientX - start;
      if (Math.abs(dx) > 60) turn(i + (dx < 0 ? 1 : -1));
    };
    turn(0);
  } catch (e) {
    $('.wait', modal).textContent = errorText(e);
  }
}
function cards(container, items) {
  if (!items.length) {
    container.innerHTML = empty('No public stories here yet. Try another filter or share a story.');
    return;
  }
  container.innerHTML = items
    .map(
      (item) => `<button type="button" class="item-card" data-read="${esc(item.id)}">
    <span class="card-cover tone-${(item.category.charCodeAt(0) + item.title.length) % 5}">
      <span class="card-folio">${esc(item.folio)}</span><span class="seal">${esc(item.category[0])}</span>
      <span class="cover-place">${esc(item.place)}</span></span>
    <span class="card-body"><span class="card-tag">${esc(item.category)} · ${esc(item.country)}</span>
    <span class="card-title">${esc(item.title)}</span><span class="card-excerpt">${esc(item.excerpt)}</span>
    <span class="card-loc">${item.support.accounts} ${item.support.accounts === 1 ? 'account' : 'accounts'} · ${words(item.support.status)} <b>↗</b></span></span>
  </button>`,
    )
    .join('');
  container.querySelectorAll('button').forEach((b) => (b.onclick = () => read(b.dataset.read)));
}
async function shelf(selector, filters) {
  const el = $(selector);
  try {
    cards(el, (await api.items({ ...filters, limit: 3 })).items);
  } catch (e) {
    el.innerHTML = empty(errorText(e));
  }
}
async function explore() {
  shelf('#trending', { trending: true });
  shelf('#picks', { checkout: true });
  const list = $('#place-list'),
    selection = $('#selection');
  try {
    const places = await api.places();
    if (!places.length) {
      list.innerHTML = '<li>No places available yet.</li>';
      return;
    }
    let map,
      current =
        places.find((p) => p.id === params.get('placeId')) ||
        places.find((p) => p.id === 'jaipur') ||
        places[0];
    $('#place-stats').textContent =
      `${places.length} places · ${places.reduce((n, p) => n + p.count, 0)} stories`;
    function choose(p, zoom = true) {
      current = p;
      list
        .querySelectorAll('button')
        .forEach((b) => b.classList.toggle('is-active', b.dataset.id === p.id));
      selection.innerHTML = `<span class="eyebrow">${p.fictional ? 'Fictional village' : esc(p.kind)}</span><h2>${esc(p.name)}</h2>
        <small>${esc(p.district)} · ${esc(p.state)} · ${esc(p.country)}</small>
        <p class="selected-place-desc">${esc(p.summary)}</p><small>${p.accounts} accounts · ${p.categoryCount} categories</small>
        <a class="btn btn-primary btn-sm" href="${p.gap ? '/workspace?place=' + encodeURIComponent(p.id) + '#contribute' : '/archive?placeId=' + encodeURIComponent(p.id)}">${p.gap ? 'Share the first story' : 'Open in archive'} →</a>`;
      map?.select(p, zoom);
    }
    function render(query = '') {
      const visible = places.filter((p) =>
        [p.name, p.country, p.district, p.state]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
      );
      list.innerHTML =
        visible
          .map(
            (p) =>
              `<li><button class="place-btn" data-id="${esc(p.id)}"><span><strong>${esc(p.name)}</strong><span class="place-btn-meta">${esc(p.state)}, ${esc(p.country)}</span></span><span class="place-count">${p.count}</span></button></li>`,
          )
          .join('') || '<li>No matching places.</li>';
      list.querySelectorAll('button').forEach((b, i) => (b.onclick = () => choose(visible[i])));
      if (visible.length) choose(visible.includes(current) ? current : visible[0], false);
    }
    $('#place-search').oninput = (e) => render(e.target.value);
    render();
    const { createWorldMap } = await import('./integration/world-map.mjs');
    map = createWorldMap(places, (p) => {
      $('#place-search').value = '';
      render();
      choose(p);
      $('.place-btn.is-active', list)?.scrollIntoView({ block: 'nearest' });
    });
    $('#fit-world').onclick = () => map.reset();
    choose(current, params.has('placeId'));
  } catch (e) {
    selection.textContent = errorText(e);
    if (!list.querySelector('button')) list.textContent = 'Directory unavailable';
  }
}
async function archive() {
  const form = $('#filters'),
    grid = $('#archive-grid'),
    fields = form.elements;
  try {
    const [places, types, languages] = await Promise.all([
      api.places(),
      api.categories(),
      api.languages(),
    ]);
    const uniq = (xs) => [...new Set(xs)].sort((a, b) => a.localeCompare(b));
    function set(key, choices, value) {
      const input = fields[key];
      input.innerHTML = options([['', 'All'], ...choices], value);
    }
    const initial = places.find((p) => p.id === params.get('placeId'));
    fields.q.value = params.get('q') || '';
    set('category', types, params.get('category'));
    const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
    set(
      'language',
      languages.map((code) => {
        try {
          return [code, languageNames.of(code)];
        } catch {
          return [code, code];
        }
      }),
      params.get('language'),
    );
    function depend(first = false) {
      let subset = places;
      for (const key of ['country', 'state', 'district']) {
        const choice = first ? initial?.[key] || params.get(key) : fields[key].value;
        set(key, uniq(subset.map((p) => p[key])), choice);
        if (fields[key].value) subset = subset.filter((p) => p[key] === fields[key].value);
      }
      set(
        'placeId',
        subset.map((p) => [p.id, p.name]),
        first ? initial?.id : fields.placeId.value,
      );
    }
    depend(true);
    let serial = 0;
    async function update(offset = 0) {
      const turn = ++serial;
      const query = new URLSearchParams(new FormData(form));
      for (const k of [...query.keys()]) if (!query.get(k)) query.delete(k);
      if (offset) query.set('offset', offset);
      history.replaceState(null, '', '/archive' + (query.size ? '?' + query : ''));
      $('#count').textContent = 'Searching…';
      try {
        const result = await api.items({ ...Object.fromEntries(query), limit: 12 });
        if (turn !== serial) return;
        if (offset && offset >= result.total) return update();
        cards(grid, result.items);
        $('#count').textContent =
          result.total === 1
            ? '1 story'
            : result.total
              ? `Showing ${offset + 1}–${offset + result.items.length} of ${result.total} stories`
              : 'No matching stories';
        pager($('#pages'), result, (next) => {
          update(next);
          form.scrollIntoView({ block: 'start' });
        });
      } catch (e) {
        if (turn === serial) {
          grid.innerHTML = empty(errorText(e));
          $('#count').textContent = 'Archive unavailable';
          $('#pages').replaceChildren();
        }
      }
    }
    form.onchange = (e) => {
      if (e.target.tagName === 'SELECT') {
        depend();
        update();
      }
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      update();
    };
    form.onreset = (e) => {
      e.preventDefault();
      form.querySelectorAll('input,select').forEach((x) => (x.value = ''));
      depend();
      update();
    };
    update(Math.max(0, parseInt(params.get('offset'), 10) || 0));
    if (params.get('story')) read(params.get('story'));
  } catch (e) {
    $('#count').textContent = errorText(e);
  }
}
if (page === 'home') shelf('#featured', { trending: true });
if (page === 'archive') archive();
if (page === 'explore') explore();
if (['programmer', 'workspace'].includes(page)) {
  const { workspace } = await import('./workspace.js');
  workspace(await session, page);
}
