const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let S = null;

async function api(path, body, method = body ? 'POST' : 'GET') {
  const res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Ошибка');
  return data;
}

function flash(text, err) {
  const f = $('#flash');
  f.textContent = text;
  f.className = 'show' + (err ? ' err' : '');
  clearTimeout(flash.t);
  flash.t = setTimeout(() => (f.className = err ? 'err' : ''), 2200);
}

const fmt = (v, cur) => `${Math.round(v).toLocaleString('ru-RU')} ${cur || S?.goal.currency || ''}`;
const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

/* ---------- Отрисовка состояния ---------- */
function render(state, { full = false } = {}) {
  S = state;
  const g = S.goal;
  const total = S.summary.total;
  $('#sumTitle').textContent = g.title;
  $('#sumNums').textContent = `${fmt(total)} / ${fmt(g.target)} · ${Math.floor((total / g.target) * 100)}%`;
  $('#sumBar').style.width = Math.min(100, (total / g.target) * 100) + '%';

  if (full) {
    $('#g_title').value = g.title;
    $('#g_target').value = g.target;
    $('#g_currency').value = g.currency;
    $('#g_startAt').value = toLocalInput(g.startAt);
    for (const k of ['showTitle', 'showAmount', 'showPercent', 'showBreakdown', 'showLastDonation']) $('#g_' + k).checked = g[k] !== false;
    $('#g_textColor').value = g.textColor || '#ffffff';

    for (const box of $$('.svc')) {
      const cfg = S.services[box.dataset.svc];
      for (const inp of $$('[data-f]', box)) {
        if (inp.type === 'checkbox') inp.checked = !!cfg[inp.dataset.f];
        else inp.value = cfg[inp.dataset.f] ?? '';
      }
    }
    for (const inp of $$('[data-base]')) inp.value = S.baselines[inp.dataset.base] || '';
    renderRates();
    $('#overlayUrl').value = S.urls.overlay;
    $('#daRedirect').textContent = S.urls.daRedirect;
  }

  $$('.design').forEach((d) => d.classList.toggle('active', d.dataset.id === g.design));

  for (const box of $$('.svc')) {
    const id = box.dataset.svc;
    const st = S.status[id];
    const cfg = S.services[id];
    const badge = $('[data-status]', box);
    const amount = S.summary.by[id] || 0;
    if (!cfg.enabled) { badge.className = 'status'; badge.textContent = 'выключен'; }
    else if (st.ok === false) { badge.className = 'status err'; badge.textContent = 'ошибка'; }
    else if (st.ok) { badge.className = 'status ok'; badge.textContent = `✓ ${fmt(amount)}`; }
    else { badge.className = 'status'; badge.textContent = 'ожидание'; }
    if (id === 'donatex' && cfg.enabled && st.ok !== false) {
      const rt = { connected: '⚡ онлайн', reconnecting: 'переподключение…' }[st.realtime];
      if (rt) badge.textContent = `${rt} · ${fmt(amount)}`;
    }
    $('[data-error]', box).textContent = cfg.enabled && st.error ? st.error : '';
  }
  const da = S.services.donationalerts;
  const dx = S.services.donatex;
  $('[data-svc=donatex] [data-user]').textContent = dx.token ? (dx.userName ? `Подключён канал: ${dx.userName}` : 'Токен сохранён') : 'Токен не указан';
  const dg = S.donatexGoal;
  $('#dxGoal').textContent = dx.token && S.status.donatex.ok ? (dg ? `Активная цель DonateX: «${dg.name}» — ${fmt(dg.currentAmount, '₽')} из ${fmt(dg.goalAmount, '₽')}` : 'В DonateX нет активной цели') : '';
  $('[data-svc=donationalerts] [data-user]').textContent = da.accessToken ? `Подключён аккаунт: ${da.userName || 'да'}` : 'Аккаунт не подключён';

  $('#manList').innerHTML = '';
  for (const m of S.manual) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td></td><td class="num"></td><td style="width:1%"><button class="ghost small">✕</button></td>`;
    tr.children[0].textContent = m.note || '—';
    tr.children[1].textContent = fmt(m.amount);
    tr.querySelector('button').onclick = async () => render(await api('/api/manual/' + m.id, null, 'DELETE'));
    $('#manList').appendChild(tr);
  }

  const since = Date.parse(g.startAt);
  $('#recent').innerHTML = S.recent.length ? '' : '<tr><td colspan="5" class="hint">Пока нет донатов</td></tr>';
  for (const d of S.recent) {
    const tr = document.createElement('tr');
    if (d.at < since) tr.style.opacity = 0.4;
    tr.innerHTML = `<td></td><td><span class="pill ${d.service}"></span></td><td></td><td></td><td class="num"></td>`;
    tr.children[0].textContent = new Date(d.at).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    tr.children[1].firstChild.textContent = d.service;
    tr.children[2].textContent = d.name;
    tr.children[3].textContent = d.message.slice(0, 80);
    tr.children[4].textContent = `${d.amount} ${d.currency}`;
    $('#recent').appendChild(tr);
  }
}

function renderRates() {
  const box = $('#rates');
  box.innerHTML = '';
  for (const [code, v] of Object.entries(S.rates)) {
    if (code === 'RUB') continue;
    const l = document.createElement('label');
    l.textContent = code;
    const i = document.createElement('input');
    i.type = 'number'; i.step = 'any'; i.value = v; i.dataset.rate = code;
    l.appendChild(i);
    box.appendChild(l);
  }
}


/* ---------- Галерея дизайнов ---------- */
function buildGallery() {
  const box = $('#designs');
  for (const d of Object.values(DESIGNS.list)) {
    const card = document.createElement('div');
    card.className = 'design';
    card.dataset.id = d.id;
    card.innerHTML = `<iframe loading="lazy" src="/overlay?design=${d.id}&demo&bg"></iframe><div class="meta"><b></b><span></span></div>`;
    $('b', card).textContent = d.name;
    $('span', card).textContent = d.description || '';
    card.onclick = async () => {
      render(await api('/api/goal', { design: d.id }));
      flash(`Дизайн «${d.name}» включён`);
    };
    box.appendChild(card);
  }
}

/* ---------- Обработчики ---------- */
$('#saveGoal').onclick = async () => {
  const body = {
    title: $('#g_title').value,
    target: Number($('#g_target').value),
    currency: $('#g_currency').value,
    startAt: new Date($('#g_startAt').value).toISOString(),
    textColor: $('#g_textColor').value,
  };
  for (const k of ['showTitle', 'showAmount', 'showPercent', 'showBreakdown', 'showLastDonation']) body[k] = $('#g_' + k).checked;
  render(await api('/api/goal', body), { full: true });
  flash('Цель сохранена');
};

$('#startNow').onclick = async () => {
  if (!confirm('Начать новый сбор? Донаты до этого момента перестанут учитываться (ручные корректировки останутся).')) return;
  render(await api('/api/goal', { startAt: new Date().toISOString() }), { full: true });
  flash('Новый сбор начат');
};

for (const box of $$('.svc')) {
  $('[data-save]', box).onclick = async () => {
    const body = {};
    for (const inp of $$('[data-f]', box)) body[inp.dataset.f] = inp.type === 'checkbox' ? inp.checked : inp.value;
    try {
      render(await api('/api/services/' + box.dataset.svc, body), { full: true });
      flash('Сохранено');
      setTimeout(refresh, 2500);
    } catch (e) { flash(e.message, true); }
  };
}
$('#dxImport').onclick = async () => {
  try {
    render(await api('/api/donatex/import-goal', {}), { full: true });
    flash('Название и сумма взяты из цели DonateX');
  } catch (e) { flash(e.message, true); }
};

$('#daConnect').onclick = () => {
  if (!S.services.donationalerts.clientId) return flash('Сначала сохраните Client ID и Client Secret', true);
  location.href = '/auth/donationalerts';
};

$('#saveBase').onclick = async () => {
  const body = {};
  for (const inp of $$('[data-base]')) body[inp.dataset.base] = Number(inp.value) || 0;
  render(await api('/api/baselines', body));
  flash('Сохранено');
};

$('#manAdd').onclick = async () => {
  try {
    render(await api('/api/manual', { amount: Number($('#manAmount').value), note: $('#manNote').value }));
    $('#manAmount').value = ''; $('#manNote').value = '';
    flash('Добавлено');
  } catch (e) { flash(e.message, true); }
};

$('#addRate').onclick = () => {
  const code = $('#newRate').value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return flash('Введите трёхбуквенный код валюты', true);
  S.rates[code] = S.rates[code] || 1;
  renderRates();
  $('#newRate').value = '';
};
$('#saveRates').onclick = async () => {
  const body = { RUB: 1 };
  for (const i of $$('[data-rate]')) body[i.dataset.rate] = Number(i.value);
  render(await api('/api/rates', body), { full: true });
  flash('Курсы сохранены');
};

$('#testBtn').onclick = async () => {
  await api('/api/test', { amount: Number($('#testAmount').value) || 500 });
  flash('Тестовый донат отправлен');
};

$('#syncBtn').onclick = async () => {
  $('#syncBtn').disabled = true;
  try { render(await api('/api/sync', {})); flash('Обновлено'); } catch (e) { flash(e.message, true); }
  $('#syncBtn').disabled = false;
};

$$('[data-copy]').forEach((b) => (b.onclick = () => {
  navigator.clipboard.writeText($('#' + b.dataset.copy).value).then(() => flash('Скопировано'));
}));

async function refresh() { render(await api('/api/state')); }

(async () => {
  buildGallery();
  render(await api('/api/state'), { full: true });
  if (location.search.includes('connected=donationalerts')) {
    flash('DonationAlerts подключён');
    history.replaceState(null, '', '/');
  }
  setInterval(refresh, 10000);
})();
