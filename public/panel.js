const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let S = null;
let selGoal = 'main'; // выбранный в панели сбор
const curGoal = () => S.goals.find((g) => g.id === selGoal) || S.goals[0];
const overlayUrlFor = (id) => S.urls.overlay + (id === 'main' ? '' : `?goal=${id}`);

/* ---------- Вкладки ---------- */
const TABS = ['home', 'designs', 'custom', 'settings'];
let tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';

// iframe загружается, только пока открыта его вкладка: скрытые превью не тратят процессор
function setFrame(frame, src) {
  if (src !== undefined) frame.dataset.src = src;
  const visible = frame.closest('.tab')?.dataset.tab === tab;
  const want = visible ? frame.dataset.src : 'about:blank';
  if (want && frame.getAttribute('src') !== want) frame.setAttribute('src', want);
}

function setTab(name) {
  tab = TABS.includes(name) ? name : 'home';
  $$('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  $$('iframe[data-src]').forEach((f) => setFrame(f));
  if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab);
}
$$('#tabs button').forEach((b) => (b.onclick = () => { setTab(b.dataset.tab); scrollTo(0, 0); }));
window.addEventListener('hashchange', () => setTab(location.hash.slice(1)));
setTab(tab);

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
  if (!S.goals.some((x) => x.id === selGoal)) { selGoal = 'main'; full = true; }
  const g = curGoal();
  const total = g.summary.total;
  renderGoalCards();
  $$('.goal-picker').forEach(renderGoalPicker);
  renderTopTable(g);

  if (full) {
    const main = S.goal;
    $('#editTitle').textContent = `✏️ Сбор «${g.title}»` + (g.isMain ? ' — основной' : '');
    $('#g_title').value = g.title;
    $('#g_target').value = g.target;
    $('#g_currency').value = main.currency;
    $('#g_startAt').value = toLocalInput(g.startAt);
    $('#g_tags').value = (g.tags || []).join(', ');
    $('#tagsField').style.display = g.isMain ? 'none' : '';
    $('#deleteGoal').style.display = g.isMain ? 'none' : '';
    $('#tagsHint').innerHTML = g.isMain
      ? 'Это <b>основной сбор</b>: сюда попадают все донаты без метки. Добавьте ещё сборы кнопкой «+ Новый сбор», и зрители смогут выбирать, куда донатить, меткой в сообщении.'
      : 'Донатер пишет метку в сообщении, например «На камеру! <b>#камера</b>». Большие и маленькие буквы не важны, «ё» = «е». Метка без # (например, <b>cam</b>) ищется как отдельное слово. Если в сообщении несколько меток, донат идёт в сбор той, что стоит раньше.';
    for (const k of ['showTitle', 'showAmount', 'showPercent', 'showBreakdown', 'showLastDonation']) $('#g_' + k).checked = main[k] !== false;
    $('#g_textColor').value = main.textColor || '#ffffff';
    $('#g_showTop').checked = main.showTop !== false;
    $('#g_topInterval').value = main.topInterval || 60;
    $('#g_topScope').value = main.topScope === 'all' ? 'all' : 'goal';
    $('#corrGoal').textContent = `для сбора «${g.title}»`;
    $('#obsGoal').textContent = `для сбора «${g.title}»`;
    $('#overlayUrl').value = overlayUrlFor(g.id);
    const q = g.id === 'main' ? '' : `&goal=${g.id}`;
    setFrame($('#livePreview'), '/overlay?bg' + q);
    setFrame($('#topPreview'), '/overlay?bg&view=top' + q);
    $('#topUrl').textContent = overlayUrlFor(g.id) + (g.id === 'main' ? '?' : '&') + 'view=top';

    for (const box of $$('.svc')) {
      const cfg = S.services[box.dataset.svc];
      for (const inp of $$('[data-f]', box)) {
        if (inp.type === 'checkbox') inp.checked = !!cfg[inp.dataset.f];
        else inp.value = cfg[inp.dataset.f] ?? '';
      }
    }
    for (const inp of $$('[data-base]')) inp.value = g.baselines[inp.dataset.base] || '';
    renderRates();
    $('#daRedirect').textContent = S.urls.daRedirect;
  }

  $$('.design').forEach((d) => d.classList.toggle('active', d.dataset.id === g.design));
  $('#testBtn').textContent = S.goals.length > 1 ? `Тестовый донат в «${g.title}»` : 'Тестовый донат';

  for (const box of $$('.svc')) {
    const id = box.dataset.svc;
    const st = S.status[id];
    const cfg = S.services[id];
    const badge = $('[data-status]', box);
    const amount = S.goals.reduce((sum, x) => sum + (x.summary.by[id] || 0), 0);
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
  for (const m of S.manual.filter((x) => (x.goalId || 'main') === g.id)) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td></td><td class="num"></td><td style="width:1%"><button class="ghost small">✕</button></td>`;
    tr.children[0].textContent = m.note || '—';
    tr.children[1].textContent = fmt(m.amount);
    tr.querySelector('button').onclick = async () => render(await api('/api/manual/' + m.id, null, 'DELETE'));
    $('#manList').appendChild(tr);
  }

  const since = Math.min(...S.goals.map((x) => Date.parse(x.startAt)));
  $('#recent').innerHTML = S.recent.length ? '' : '<tr><td colspan="6" class="hint">Пока нет донатов</td></tr>';
  for (const d of S.recent) {
    const tr = document.createElement('tr');
    if (d.at < since) tr.style.opacity = 0.4;
    tr.innerHTML = `<td></td><td><span class="pill ${d.service}"></span></td><td></td><td></td><td></td><td class="num"></td>`;
    tr.children[0].textContent = new Date(d.at).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    tr.children[1].firstChild.textContent = d.service;
    tr.children[2].textContent = d.name;
    tr.children[3].textContent = d.message.slice(0, 80);
    tr.children[4].appendChild(goalSelect(d));
    tr.children[5].textContent = `${d.amount} ${d.currency}`;
    $('#recent').appendChild(tr);
  }
}

function selectGoal(id) {
  selGoal = id;
  render(S, { full: true });
}

async function createGoal() {
  try {
    const st = await api('/api/goals', { title: 'Новый сбор', target: 10000 });
    selGoal = st.createdGoal;
    setTab('home');
    render(st, { full: true });
    $('#g_title').focus();
    $('#g_title').select();
    flash('Сбор создан: задайте название и метки');
  } catch (e) { flash(e.message, true); }
}

function renderGoalCards() {
  const box = $('#goalCards');
  box.innerHTML = '';
  for (const g of S.goals) {
    const card = document.createElement('div');
    card.className = 'goal-card' + (g.id === selGoal ? ' active' : '');
    const total = g.summary.total;
    const pct = Math.floor((total / g.target) * 100);
    card.innerHTML = `<div class="t"></div><div class="pct"></div><div class="money"><span></span> <small></small></div>
      <div class="bar"><div></div></div>
      <div class="meta"><span class="tags"></span><button class="ghost small">Ссылка OBS</button></div>`;
    $('.t', card).textContent = (g.isMain ? '⭐ ' : '') + g.title;
    $('.pct', card).textContent = pct + '%';
    $('.money span', card).textContent = fmt(total);
    $('.money small', card).textContent = 'из ' + fmt(g.target);
    $('.bar > div', card).style.width = Math.min(100, pct) + '%';
    $('.tags', card).textContent = g.isMain ? 'донаты без метки' : (g.tags.join(' ') || '⚠ нет меток');
    $('.meta button', card).onclick = (e) => {
      e.stopPropagation();
      navigator.clipboard.writeText(overlayUrlFor(g.id)).then(() => flash(`Ссылка для «${g.title}» скопирована`));
    };
    card.onclick = () => selectGoal(g.id);
    box.appendChild(card);
  }
  const add = document.createElement('div');
  add.className = 'goal-card add';
  add.innerHTML = '<b>+</b>Новый сбор';
  add.onclick = createGoal;
  box.appendChild(add);
}

// Короткий выбор сбора на вкладках «Дизайны» и «Свой дизайн»
function renderGoalPicker(box) {
  box.innerHTML = '';
  for (const g of S.goals) {
    const b = document.createElement('button');
    b.className = g.id === selGoal ? 'active' : '';
    b.textContent = (g.isMain ? '⭐ ' : '') + g.title;
    b.onclick = () => selectGoal(g.id);
    box.appendChild(b);
  }
}

function renderTopTable(g) {
  const box = $('#topTable');
  box.innerHTML = '';
  $('#topGoal').textContent = S.goal.topScope === 'all' ? 'по всем сборам' : `сбора «${g.title}»`;
  for (const [i, p] of (g.top || []).entries()) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="medal"></td><td class="donor"><b></b><span class="dots"></span></td><td class="hint"></td><td class="num"></td>';
    tr.children[0].textContent = ['🥇', '🥈', '🥉'][i] || i + 1;
    $('b', tr).textContent = p.name;
    for (const svc of p.services) {
      const dot = document.createElement('i');
      dot.className = 'dot ' + svc;
      dot.title = svc;
      $('.dots', tr).appendChild(dot);
    }
    tr.children[2].textContent = p.count > 1 ? `${p.count} доната` : '';
    tr.children[3].textContent = fmt(p.amount);
    box.appendChild(tr);
  }
  if (!g.top?.length) box.innerHTML = '<tr><td class="hint">Пока нет донатов с именем</td></tr>';
  $('#topHint').textContent = S.goal.showTop === false
    ? 'На оверлее топ выключен — включить можно в «Настройках».'
    : `Оверлей перелистывается между полоской и этим топом каждые ${S.goal.topInterval || 60} с.`;
}

// Выбор сбора для доната в таблице «Последние донаты»
function goalSelect(d) {
  const wrap = document.createElement('span');
  const sel = document.createElement('select');
  sel.className = 'goal-sel';
  for (const g of S.goals) {
    const o = document.createElement('option');
    o.value = g.id;
    o.textContent = g.title;
    sel.appendChild(o);
  }
  sel.value = d.goal;
  sel.title = d.goalManual ? 'Назначено вручную' : 'Определено по метке';
  sel.onchange = async () => render(await api('/api/donations/assign', { key: d.key, goalId: sel.value }));
  wrap.appendChild(sel);
  if (d.goalManual) {
    const back = document.createElement('button');
    back.className = 'ghost small';
    back.textContent = '⟲';
    back.title = 'Вернуть распределение по метке';
    back.style.marginLeft = '4px';
    back.onclick = async () => render(await api('/api/donations/assign', { key: d.key, goalId: 'auto' }));
    wrap.appendChild(back);
  }
  return wrap;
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
  $('#designs').innerHTML = '';
  $('#myDesigns').innerHTML = '';
  for (const d of Object.values(DESIGNS.list)) {
    $('#designs').appendChild(designCard(d));
    if (d.custom) $('#myDesigns').appendChild(designCard(d));
  }
  $$('.design iframe').forEach((f) => setFrame(f));
  if (!$('#myDesigns').children.length) $('#myDesigns').innerHTML = '<p class="hint" style="margin:0">Своих дизайнов пока нет: загрузите картинку выше.</p>';
  if (S) $$('.design').forEach((c) => c.classList.toggle('active', c.dataset.id === curGoal().design));
}

function designCard(d) {
    const card = document.createElement('div');
    card.className = 'design';
    card.dataset.id = d.id;
    // Версия в адресе, чтобы карточка перерисовалась после правки картинки
    const v = d.def ? encodeURIComponent(d.def.fullUrl + (d.def.emptyUrl || '') + d.def.direction + d.def.layout) : '';
    card.innerHTML = `<iframe loading="lazy"></iframe><div class="meta"><b></b><span></span></div>`;
    $('b', card).textContent = d.name;
    $('span', card).textContent = d.description || '';
    if (d.custom) {
      const badge = document.createElement('div');
      badge.className = 'badge';
      badge.textContent = 'своя';
      const tools = document.createElement('div');
      tools.className = 'tools';
      tools.innerHTML = '<button title="Изменить">✎</button><button title="Удалить">✕</button>';
      const [edit, del] = tools.querySelectorAll('button');
      edit.onclick = (e) => { e.stopPropagation(); startEdit(d.def); };
      del.onclick = async (e) => {
        e.stopPropagation();
        if (!confirm(`Удалить дизайн «${d.name}»?`)) return;
        const st = await api('/api/custom-designs/' + d.id, null, 'DELETE');
        registerCustomDesigns(st.customDesigns);
        buildGallery();
        render(st);
        if (editing?.id === d.id) resetEditor();
        flash('Дизайн удалён');
      };
      card.append(badge, tools);
    }
    card.onclick = async () => {
      render(await api('/api/goal', { goalId: selGoal, design: d.id }));
      flash(`Дизайн «${d.name}» включён для сбора «${curGoal().title}»`);
    };
    setFrame($('iframe', card), `/overlay?design=${d.id}&demo&bg&v=${v}`);
    return card;
}

/* ---------- Своя полоска из картинок ---------- */
const MAX_FILE = 10 * 1024 * 1024;
let editing = null; // дизайн, который редактируем
const slots = { full: null, empty: null }; // { dataUrl, url, width, height } — выбранные картинки
let removeEmpty = false;
let preview = null;
let playTimer = null;

for (const [k, v] of Object.entries(CUSTOM_DIRECTIONS)) {
  const o = document.createElement('option');
  o.value = k; o.textContent = v;
  $('#cu_dir').appendChild(o);
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) return reject(new Error('Нужна картинка PNG, JPG, GIF или WebP'));
    if (file.size > MAX_FILE) return reject(new Error('Картинка больше 10 МБ'));
    const r = new FileReader();
    r.onerror = () => reject(new Error('Не удалось прочитать файл'));
    r.onload = () => {
      const img = new Image();
      img.onload = () => resolve({ dataUrl: r.result, url: r.result, width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(new Error('Файл повреждён или это не картинка'));
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

function showSlot(name) {
  const drop = $(`.drop[data-slot=${name}]`);
  const s = slots[name];
  drop.classList.toggle('has', Boolean(s));
  $('img', drop).src = s ? s.url : '';
}

async function setSlot(name, file) {
  try {
    slots[name] = await readImage(file);
    if (name === 'empty') removeEmpty = false;
    const other = slots[name === 'full' ? 'empty' : 'full'];
    if (other && (other.width / other.height).toFixed(2) !== (slots[name].width / slots[name].height).toFixed(2)) {
      flash('Пропорции пустой и заполненной картинок отличаются: полоска может съехать', true);
    }
    showSlot(name);
    drawPreview();
  } catch (e) { flash(e.message, true); }
}

for (const drop of $$('.drop')) {
  const name = drop.dataset.slot;
  const input = $('input', drop);
  drop.onclick = (e) => { if (!e.target.closest('.drop-clear')) input.click(); };
  input.onchange = () => { if (input.files[0]) setSlot(name, input.files[0]); input.value = ''; };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => {
    e.preventDefault(); drop.classList.remove('over');
    const f = e.dataTransfer.files[0];
    if (f) setSlot(name, f);
  };
}
$('.drop[data-slot=empty] .drop-clear').onclick = (e) => {
  e.stopPropagation();
  slots.empty = null; removeEmpty = true;
  showSlot('empty'); drawPreview();
};

function drawPreview() {
  const stage = $('#cu_stage');
  if (!slots.full) { stage.innerHTML = '<span class="hint">Здесь появится предпросмотр</span>'; preview = null; return; }
  stage.innerHTML = '';
  preview = mountCustom({
    direction: $('#cu_dir').value,
    fullUrl: slots.full.url,
    emptyUrl: slots.empty?.url || null,
    width: slots.full.width,
    height: slots.full.height,
  }, stage);
  preview.update($('#cu_p').value / 100);
}

$('#cu_p').oninput = () => {
  $('#cu_pv').textContent = $('#cu_p').value + '%';
  preview?.update($('#cu_p').value / 100);
};
$('#cu_dir').onchange = drawPreview;
$('#cu_play').onclick = () => {
  if (playTimer) { clearInterval(playTimer); playTimer = null; $('#cu_play').textContent = '▶ Анимация'; return; }
  $('#cu_play').textContent = '■ Стоп';
  let v = 0;
  playTimer = setInterval(() => {
    v = v >= 100 ? 0 : v + 1;
    $('#cu_p').value = v;
    $('#cu_p').oninput();
  }, 40);
};

function resetEditor() {
  editing = null;
  slots.full = slots.empty = null;
  removeEmpty = false;
  $('#cu_name').value = '';
  $('#cu_dir').value = 'up';
  $('#cu_layout').value = 'auto';
  $('#cu_editing').hidden = true;
  $('#cu_save').textContent = 'Сохранить и включить';
  showSlot('full'); showSlot('empty'); drawPreview();
}

function startEdit(def) {
  editing = def;
  $('#cu_name').value = def.name;
  $('#cu_dir').value = def.direction;
  $('#cu_layout').value = def.layout || 'auto';
  slots.full = { url: def.fullUrl, width: def.width, height: def.height };
  slots.empty = def.emptyUrl ? { url: def.emptyUrl } : null;
  removeEmpty = false;
  $('#cu_editing').hidden = false;
  $('#cu_editing b').textContent = def.name;
  $('#cu_save').textContent = 'Сохранить изменения';
  showSlot('full'); showSlot('empty'); drawPreview();
  setTab('custom');
  $('#customSection').scrollIntoView({ behavior: 'smooth' });
}
$('#cu_cancel').onclick = resetEditor;

$('#cu_save').onclick = async () => {
  if (!slots.full) return flash('Загрузите картинку заполненной полоски', true);
  const btn = $('#cu_save');
  btn.disabled = true;
  try {
    const body = {
      id: editing?.id,
      name: $('#cu_name').value,
      direction: $('#cu_dir').value,
      layout: $('#cu_layout').value,
      width: slots.full.width,
      height: slots.full.height,
      select: true,
      goalId: selGoal,
    };
    if (slots.full.dataUrl) body.full = slots.full.dataUrl;
    if (slots.empty?.dataUrl) body.empty = slots.empty.dataUrl;
    if (removeEmpty) body.removeEmpty = true;
    const st = await api('/api/custom-designs', body);
    registerCustomDesigns(st.customDesigns);
    buildGallery();
    render(st);
    flash(editing ? 'Дизайн обновлён' : 'Дизайн сохранён и включён на стриме');
    resetEditor();
  } catch (e) {
    flash(e.message, true);
  }
  btn.disabled = false;
};

/* ---------- Обработчики ---------- */
$('#saveGoal').onclick = async () => {
  const body = {
    goalId: selGoal,
    title: $('#g_title').value,
    target: Number($('#g_target').value),
    startAt: new Date($('#g_startAt').value).toISOString(),
  };
  if (selGoal !== 'main') body.tags = $('#g_tags').value;
  try {
    render(await api('/api/goal', body), { full: true });
    if (selGoal !== 'main' && !curGoal().tags.length) flash('Сохранено, но у сбора нет меток: донаты в него не попадут', true);
    else flash('Сбор сохранён');
  } catch (e) { flash(e.message, true); }
};

$('#saveOverlay').onclick = async () => {
  const body = {
    goalId: 'main',
    currency: $('#g_currency').value,
    textColor: $('#g_textColor').value,
    showTop: $('#g_showTop').checked,
    topInterval: Number($('#g_topInterval').value) || 60,
    topScope: $('#g_topScope').value,
  };
  for (const k of ['showTitle', 'showAmount', 'showPercent', 'showBreakdown', 'showLastDonation']) body[k] = $('#g_' + k).checked;
  try {
    render(await api('/api/goal', body), { full: true });
    flash('Настройки оверлея сохранены');
  } catch (e) { flash(e.message, true); }
};

$('#startNow').onclick = async () => {
  if (!confirm(`Начать сбор «${curGoal().title}» заново? Донаты до этого момента перестанут в нём учитываться (ручные корректировки останутся).`)) return;
  render(await api('/api/goal', { goalId: selGoal, startAt: new Date().toISOString() }), { full: true });
  flash('Сбор начат заново');
};

$('#deleteGoal').onclick = async () => {
  const g = curGoal();
  if (g.isMain || !confirm(`Удалить сбор «${g.title}»? Его донаты вернутся в основной сбор, ручные поступления этого сбора удалятся.`)) return;
  render(await api('/api/goals/' + g.id, null, 'DELETE'), { full: true });
  flash('Сбор удалён');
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
  const body = { goalId: selGoal };
  for (const inp of $$('[data-base]')) body[inp.dataset.base] = Number(inp.value) || 0;
  render(await api('/api/baselines', body));
  flash('Сохранено');
};

$('#manAdd').onclick = async () => {
  try {
    render(await api('/api/manual', { amount: Number($('#manAmount').value), note: $('#manNote').value, goalId: selGoal }));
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
  await api('/api/test', { amount: Number($('#testAmount').value) || 500, goalId: selGoal });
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
  await loadCustomDesigns();
  buildGallery();
  render(await api('/api/state'), { full: true });
  if (location.search.includes('connected=donationalerts')) {
    flash('DonationAlerts подключён');
    history.replaceState(null, '', '/');
  }
  setInterval(refresh, 10000);
})();
