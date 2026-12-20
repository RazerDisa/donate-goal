import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Store } from './store.js';
import * as donationalerts from './providers/donationalerts.js';
import * as donatepay from './providers/donatepay.js';
import * as donatex from './providers/donatex.js';
import { MAIN, parseTags, findTagGoal } from './goals.js';
import { topDonors } from './top.js';

// Корень проекта (там лежит папка public)
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Запускает сервер Donate Goal.
 * @param {{port?: number, host?: string, dataDir?: string}} opts
 */
export function startServer(opts = {}) {
const PORT = Number(opts.port || process.env.PORT || 3777);
const HOST = opts.host || process.env.HOST || '127.0.0.1';
const DA_REDIRECT = `http://localhost:${PORT}/auth/donationalerts/callback`;

const DATA_DIR = opts.dataDir || process.env.DATA_DIR || path.join(ROOT, 'data');
const UPLOADS = path.join(DATA_DIR, 'uploads');
const store = new Store(path.join(DATA_DIR, 'state.json'));
const providers = { donationalerts, donatepay, donatex };
const status = Object.fromEntries(Object.keys(providers).map((k) => [k, { ok: null, lastSync: 0, error: '' }]));
status.donatex.realtime = 'off';

/* ---------------- Подсчёт суммы ---------------- */

let dxGoal = store.state.services.donatex.lastGoal || null; // активная цель DonateX

function convert(amount, from, to) {
  const rates = store.state.rates;
  const a = from === 'RUB' ? 1 : rates[from];
  const b = to === 'RUB' ? 1 : rates[to];
  if (!a || !b) return 0;
  return (amount * a) / b;
}

/* ---------------- Сборы ---------------- */

function extraGoals() {
  return store.state.goals || (store.state.goals = []);
}

/** Сбор по ID. Валюта и настройки отображения общие — берутся у основного сбора. */
function goalById(id) {
  const main = store.state.goal;
  if (!id || id === MAIN) return { ...main, id: MAIN, isMain: true, tags: [], baselines: store.state.baselines };
  const g = extraGoals().find((x) => x.id === id);
  return g ? { ...g, isMain: false, currency: main.currency, baselines: g.baselines || {} } : null;
}

function allGoals() {
  return [goalById(MAIN), ...extraGoals().map((g) => goalById(g.id))];
}

/** В какой сбор идёт донат: ручная привязка → метка в сообщении → основной */
function goalOf(d) {
  if (d.goalId && (d.goalId === MAIN || extraGoals().some((g) => g.id === d.goalId))) return d.goalId;
  return findTagGoal(d.message, extraGoals()) || MAIN;
}

function summary(goalId = MAIN) {
  const g = goalById(goalId) || goalById(MAIN);
  const { donations, manual } = store.state;
  const since = Date.parse(g.startAt) || 0;
  const by = {};
  for (const id of Object.keys(providers)) by[id] = Number(g.baselines[id]) || 0;
  by.manual = 0;
  // Режим «сумма из цели DonateX» (только для основного сбора): берём прогресс активной цели DonateX
  const dx = store.state.services.donatex;
  const dxFromGoal = g.isMain && dx.enabled && dx.countMode === 'goal';
  if (dxFromGoal && dxGoal) by.donatex += convert(Number(dxGoal.currentAmount) || 0, 'RUB', g.currency);
  for (const d of Object.values(donations)) {
    if (d.at < since || goalOf(d) !== g.id) continue;
    if (dxFromGoal && d.service === 'donatex') continue;
    by[d.service] = (by[d.service] || 0) + convert(d.amount, d.currency, g.currency);
  }
  for (const m of manual) if ((m.goalId || MAIN) === g.id) by.manual += Number(m.amount) || 0;
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  return { total, by };
}

/** Топ-5 донатеров сбора (или всех сборов сразу — настройка topScope) */
function topFor(goalId = MAIN) {
  const g = goalById(goalId) || goalById(MAIN);
  const all = store.state.goal.topScope === 'all';
  const since = all ? Math.min(...allGoals().map((x) => Date.parse(x.startAt) || 0)) : Date.parse(g.startAt) || 0;
  const list = Object.values(store.state.donations).filter((d) => d.at >= since && (all || goalOf(d) === g.id));
  return topDonors(list, (amount, cur) => convert(amount, cur, g.currency));
}

const lastDonation = {}; // по сборам

function publicState(goalId = MAIN) {
  const display = store.state.goal;
  const g = goalById(goalId) || goalById(MAIN);
  const { total, by } = summary(g.id);
  const titles = { donationalerts: 'DonationAlerts', donatepay: 'DonatePay', donatex: 'DonateX', manual: 'Другое' };
  return {
    goalId: g.id,
    title: g.title,
    target: Number(g.target) || 1,
    currency: g.currency,
    total: Math.round(total * 100) / 100,
    progress: Math.min(1, total / (Number(g.target) || 1)),
    design: g.design,
    options: {
      showTitle: display.showTitle,
      showAmount: display.showAmount,
      showPercent: display.showPercent,
      showBreakdown: display.showBreakdown,
      showLastDonation: display.showLastDonation,
      textColor: display.textColor,
      showTop: display.showTop !== false,
      topInterval: display.topInterval || 60,
      topScope: display.topScope === 'all' ? 'all' : 'goal',
    },
    top: topFor(g.id),
    breakdown: Object.entries(by)
      .filter(([, v]) => v > 0)
      .map(([id, amount]) => ({ id, title: titles[id] || id, amount: Math.round(amount) })),
    lastDonation: lastDonation[g.id] || null,
  };
}

/* ---------------- SSE для оверлея ---------------- */

const clients = new Map(); // res → ID сбора, который показывает этот оверлей
/** Отправить событие оверлеям; onlyGoals — только оверлеям этих сборов */
function broadcast(event = 'state', extra = {}, onlyGoals = null) {
  const cache = {};
  for (const [res, gid] of clients) {
    if (onlyGoals && !onlyGoals.includes(gid)) continue;
    cache[gid] ??= JSON.stringify({ ...publicState(gid), ...extra });
    res.write(`event: ${event}\ndata: ${cache[gid]}\n\n`);
  }
}
setInterval(() => { for (const res of clients.keys()) res.write(': ping\n\n'); }, 25000);

function onNewDonations(list) {
  const groups = {};
  for (const d of list) {
    const gid = goalOf(d);
    const g = goalById(gid);
    if (d.at < (Date.parse(g.startAt) || 0)) continue;
    (groups[gid] ||= []).push(d);
  }
  for (const [gid, ds] of Object.entries(groups)) {
    ds.sort((a, b) => a.at - b.at);
    const d = ds[ds.length - 1];
    lastDonation[gid] = {
      name: d.name,
      amount: Math.round(convert(d.amount, d.currency, store.state.goal.currency)),
      service: providers[d.service]?.meta.title || d.service,
    };
    for (const x of ds) console.log(`[donate] ${x.service} → ${goalById(gid).title}: ${x.name} — ${x.amount} ${x.currency}`);
    broadcast('donation', {}, [gid]);
  }
}

/* ---------------- Опрос сервисов ---------------- */

async function syncProvider(id) {
  const p = providers[id];
  const cfg = store.state.services[id];
  if (!p.isReady(cfg)) return;
  try {
    const list = await p.fetchDonations({
      cfg,
      since: Math.min(...allGoals().map((g) => Date.parse(g.startAt) || 0)),
      saveCfg: (patch) => store.patch('services', { [id]: patch }),
      isKnown: (did) => store.hasDonation(id, String(did)),
    });
    onNewDonations(store.addDonations(list));
    status[id] = { ...status[id], ok: true, lastSync: Date.now(), error: '' };
  } catch (e) {
    status[id] = { ...status[id], ok: false, lastSync: Date.now(), error: e.message };
    console.error(`[${id}]`, e.message);
  }
}

for (const id of Object.keys(providers)) {
  const loop = async () => {
    await syncProvider(id);
    setTimeout(loop, providers[id].meta.interval);
  };
  setTimeout(loop, 1000);
}

/* ---------------- DonateX realtime ---------------- */

// Тестовый донат: анимация на оверлее без изменения суммы
function broadcastTest(goalId, name, amount, service) {
  const st = publicState(goalId);
  const total = st.total + amount;
  const data = JSON.stringify({ ...st, total, progress: Math.min(1, total / st.target), lastDonation: { name, amount, service }, test: true });
  for (const [c, gid] of clients) if (gid === st.goalId) c.write(`event: donation\ndata: ${data}\n\n`);
  setTimeout(() => broadcast('state', {}, [st.goalId]), 6000);
}

function setDxGoal(g) {
  dxGoal = g || null;
  store.patch('services', { donatex: { lastGoal: dxGoal } });
  broadcast();
}

let dxRealtime = null;
async function restartDonatex() {
  await dxRealtime?.stop();
  dxRealtime = null;
  const cfg = store.state.services.donatex;
  if (!donatex.isReady(cfg)) { status.donatex.realtime = 'off'; return; }
  donatex.fetchGoal(cfg).then((g) => setDxGoal(g)).catch(() => {});
  dxRealtime = donatex.connect({
    cfg: { ...cfg },
    onDonation(d) {
      if (d.isTest) {
        console.log(`[donatex] тестовый донат ${d.amount} ${d.currency}`);
        return broadcastTest(goalOf(d), d.name, Math.round(convert(d.amount, d.currency, store.state.goal.currency)), 'DonateX (тест)');
      }
      onNewDonations(store.addDonations([d]));
    },
    onGoal: (g) => setDxGoal(g),
    onState(state, err) {
      status.donatex.realtime = state;
      if (state === 'connected') {
        status.donatex = { ...status.donatex, ok: true, error: '' };
        syncProvider('donatex'); // догружаем донаты, пропущенные во время обрыва
      } else if (state === 'error') {
        status.donatex = { ...status.donatex, ok: false, error: `DonateX realtime: ${err?.message || 'нет соединения'}` };
      }
    },
  });
}
restartDonatex();

/* ---------------- HTTP ---------------- */

/** Изменить поля сбора. Возвращает текст ошибки или null. */
function setGoalFields(goalId, f) {
  const patch = {};
  if (f.title !== undefined) patch.title = String(f.title).trim().slice(0, 80) || 'Сбор';
  if (f.target !== undefined) patch.target = Math.max(1, Number(f.target) || 1);
  if (f.startAt !== undefined) patch.startAt = new Date(f.startAt || Date.now()).toISOString();
  if (f.design !== undefined) patch.design = String(f.design);
  if (f.tags !== undefined && goalId && goalId !== MAIN) {
    patch.tags = parseTags(f.tags);
    // Одна метка — один сбор
    for (const g of extraGoals()) {
      if (g.id === goalId) continue;
      const dup = patch.tags.find((t) => (g.tags || []).includes(t));
      if (dup) return `Метка ${dup} уже используется в сборе «${g.title}»`;
    }
  }
  if (!goalId || goalId === MAIN) store.patch('goal', patch);
  else {
    const g = extraGoals().find((x) => x.id === goalId);
    if (!g) return 'Сбор не найден';
    Object.assign(g, patch);
    store.save();
  }
  return null;
}

/* ---------------- Свои дизайны из картинок ---------------- */

const IMAGE_TYPES = [
  { ext: 'png', mime: 'image/png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'jpg', mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'gif', mime: 'image/gif', test: (b) => b.subarray(0, 4).toString('latin1') === 'GIF8' },
  { ext: 'webp', mime: 'image/webp', test: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
];
const MAX_IMAGE = 10 * 1024 * 1024;
const DIRECTIONS = ['up', 'down', 'right', 'left', 'center', 'radial'];

// Картинка из data:URL → файл в папке uploads. Принимаем только PNG, JPG, GIF и WebP по сигнатуре файла.
function saveImage(dataUrl, baseName) {
  const m = /^data:[\w/+.-]+;base64,(.+)$/s.exec(String(dataUrl || ''));
  if (!m) throw new Error('Не удалось прочитать картинку');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length > MAX_IMAGE) throw new Error('Картинка больше 10 МБ');
  const type = IMAGE_TYPES.find((t) => t.test(buf));
  if (!type) throw new Error('Поддерживаются только PNG, JPG, GIF и WebP');
  fs.mkdirSync(UPLOADS, { recursive: true });
  const file = `${baseName}-${crypto.randomBytes(4).toString('hex')}.${type.ext}`;
  fs.writeFileSync(path.join(UPLOADS, file), buf);
  return file;
}

function removeUpload(file) {
  if (file && /^[\w-]+\.(png|jpg|gif|webp)$/.test(file)) fs.rm(path.join(UPLOADS, file), { force: true }, () => {});
}

function customDesignsPublic() {
  return (store.state.customDesigns || []).map((d) => ({
    id: d.id,
    name: d.name,
    direction: d.direction,
    layout: d.layout,
    width: d.width,
    height: d.height,
    fullUrl: `/uploads/${d.full}`,
    emptyUrl: d.empty ? `/uploads/${d.empty}` : null,
  }));
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function serveFile(res, rel) {
  const file = path.join(ROOT, 'public', rel);
  if (!file.startsWith(path.join(ROOT, 'public'))) return send(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    send(res, 200, buf, MIME[path.extname(file)] || 'application/octet-stream');
  });
}

function readBody(req, maxBytes = 1e6) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > maxBytes) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve(Object.fromEntries(new URLSearchParams(raw))); }
    });
    req.on('error', reject);
  });
}

const SECRET_FIELDS = ['clientSecret', 'accessToken', 'refreshToken', 'apiKey', 'token'];
function adminState() {
  const services = {};
  for (const [id, cfg] of Object.entries(store.state.services)) {
    services[id] = { ...cfg };
    for (const f of SECRET_FIELDS) if (f in cfg) services[id][f] = cfg[f] ? '••••••••' : '';
  }
  return {
    goal: store.state.goal,
    goals: allGoals().map((g) => ({ ...g, summary: summary(g.id), top: topFor(g.id) })),
    services,
    status,
    baselines: store.state.baselines,
    manual: store.state.manual,
    rates: store.state.rates,
    summary: summary(),
    donatexGoal: dxGoal,
    customDesigns: customDesignsPublic(),
    recent: Object.values(store.state.donations).sort((a, b) => b.at - a.at).slice(0, 50)
      .map((d) => ({ ...d, goal: goalOf(d), goalManual: Boolean(d.goalId) })),
    urls: {
      overlay: `http://localhost:${PORT}/overlay`,
      daRedirect: DA_REDIRECT,
    },
  };
}

// Панель настроек — только с этого компьютера
function isLocal(req) {
  // Запросы через туннель (ngrok, cloudflared) тоже приходят с 127.0.0.1, но с заголовками прокси
  if (req.headers['x-forwarded-for'] || req.headers['cf-connecting-ip'] || req.headers['forwarded']) return false;
  const a = req.socket.remoteAddress || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;
  try {
    // ----- публичное: оверлей и вебхук -----
    if (p === '/overlay') return serveFile(res, 'overlay.html');
    if (p.startsWith('/static/')) return serveFile(res, p.slice('/static/'.length));
    if (p === '/api/public') return send(res, 200, publicState(url.searchParams.get('goal') || MAIN));
    if (p === '/api/custom-designs' && req.method === 'GET') return send(res, 200, customDesignsPublic());
    const up = p.match(/^\/uploads\/([\w-]+\.(png|jpg|gif|webp))$/);
    if (up) {
      return fs.readFile(path.join(UPLOADS, up[1]), (err, buf) => {
        if (err) return send(res, 404, { error: 'not found' });
        res.writeHead(200, { 'Content-Type': IMAGE_TYPES.find((t) => t.ext === up[2]).mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
        res.end(buf);
      });
    }
    if (p === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      const gid = goalById(url.searchParams.get('goal')) ? url.searchParams.get('goal') || MAIN : MAIN;
      res.write(`event: state\ndata: ${JSON.stringify(publicState(gid))}\n\n`);
      clients.set(res, gid);
      req.on('close', () => clients.delete(res));
      return;
    }

    // ----- дальше только локально -----
    if (!isLocal(req)) return send(res, 403, { error: 'Панель доступна только с этого компьютера' });

    if (p === '/' || p === '/panel') return serveFile(res, 'panel.html');
    if (p === '/api/state') return send(res, 200, adminState());

    // Создать или изменить свой дизайн
    if (p === '/api/custom-designs' && req.method === 'POST') {
      const b = await readBody(req, 30 * 1024 * 1024);
      const list = store.state.customDesigns || (store.state.customDesigns = []);
      const existing = b.id ? list.find((d) => d.id === b.id) : null;
      if (b.id && !existing) return send(res, 404, { error: 'Дизайн не найден' });
      if (!existing && !b.full) return send(res, 400, { error: 'Загрузите картинку заполненной полоски' });
      const id = existing?.id || `custom-${crypto.randomBytes(5).toString('hex')}`;
      const d = existing ? { ...existing } : { id };
      d.name = String(b.name || '').trim().slice(0, 60) || 'Свой дизайн';
      d.direction = DIRECTIONS.includes(b.direction) ? b.direction : 'up';
      d.layout = ['auto', 'row', 'column'].includes(b.layout) ? b.layout : 'auto';
      if (Number(b.width) > 0 && Number(b.height) > 0) { d.width = Math.round(b.width); d.height = Math.round(b.height); }
      try {
        if (b.full) { const f = saveImage(b.full, `${id}-full`); removeUpload(d.full); d.full = f; }
        if (b.empty) { const f = saveImage(b.empty, `${id}-empty`); removeUpload(d.empty); d.empty = f; }
        else if (b.removeEmpty) { removeUpload(d.empty); d.empty = null; }
      } catch (e) {
        return send(res, 400, { error: e.message });
      }
      if (existing) list[list.indexOf(existing)] = d; else list.push(d);
      store.save();
      if (b.select) setGoalFields(b.goalId, { design: id });
      broadcast('designs');
      broadcast();
      return send(res, 200, { ...adminState(), savedDesign: id });
    }
    const cd = p.match(/^\/api\/custom-designs\/(custom-[\w]+)$/);
    if (cd && req.method === 'DELETE') {
      const list = store.state.customDesigns || [];
      const d = list.find((x) => x.id === cd[1]);
      if (d) {
        removeUpload(d.full); removeUpload(d.empty);
        store.state.customDesigns = list.filter((x) => x !== d);
        for (const g of allGoals()) if (g.design === d.id) setGoalFields(g.id, { design: 'jug' });
        store.save();
        broadcast('designs');
        broadcast();
      }
      return send(res, 200, adminState());
    }

    if (p === '/api/goal' && req.method === 'POST') {
      const b = await readBody(req);
      if (!goalById(b.goalId || MAIN)) return send(res, 404, { error: 'Сбор не найден' });
      // Отображение и валюта — общие для всех сборов, хранятся у основного
      const shared = ['currency', 'showTitle', 'showAmount', 'showPercent', 'showBreakdown', 'showLastDonation', 'textColor', 'showTop', 'topInterval', 'topScope'];
      const own = ['title', 'target', 'startAt', 'design', 'tags'];
      const pick = (keys) => Object.fromEntries(Object.entries(b).filter(([k]) => keys.includes(k)));
      const sharedPatch = pick(shared);
      if ('currency' in sharedPatch) sharedPatch.currency = String(sharedPatch.currency).toUpperCase();
      if ('showTop' in sharedPatch) sharedPatch.showTop = Boolean(sharedPatch.showTop);
      if ('topInterval' in sharedPatch) sharedPatch.topInterval = Math.max(10, Math.min(600, Math.round(Number(sharedPatch.topInterval)) || 60));
      if ('topScope' in sharedPatch) sharedPatch.topScope = sharedPatch.topScope === 'all' ? 'all' : 'goal';
      if (Object.keys(sharedPatch).length) store.patch('goal', sharedPatch);
      const err = setGoalFields(b.goalId || MAIN, pick(own));
      if (err) return send(res, 400, { error: err });
      if ('startAt' in b) for (const id of Object.keys(providers)) syncProvider(id);
      broadcast();
      return send(res, 200, adminState());
    }

    // Новый дополнительный сбор
    if (p === '/api/goals' && req.method === 'POST') {
      const b = await readBody(req);
      if (extraGoals().length >= 20) return send(res, 400, { error: 'Не больше 20 дополнительных сборов' });
      const id = 'g-' + crypto.randomBytes(4).toString('hex');
      extraGoals().push({ id, title: 'Новый сбор', target: 10000, startAt: new Date().toISOString(), design: 'ring', tags: [], baselines: {} });
      const err = setGoalFields(id, { title: b.title, target: b.target, tags: b.tags, design: b.design });
      if (err) { store.state.goals = extraGoals().filter((g) => g.id !== id); return send(res, 400, { error: err }); }
      broadcast();
      return send(res, 200, { ...adminState(), createdGoal: id });
    }
    const gdel = p.match(/^\/api\/goals\/(g-[\w]+)$/);
    if (gdel && req.method === 'DELETE') {
      store.state.goals = extraGoals().filter((g) => g.id !== gdel[1]);
      store.state.manual = store.state.manual.filter((m) => m.goalId !== gdel[1]);
      for (const d of Object.values(store.state.donations)) if (d.goalId === gdel[1]) delete d.goalId;
      store.save();
      broadcast();
      return send(res, 200, adminState());
    }

    // Перенести донат в другой сбор вручную (goalId: 'auto' — снова по метке)
    if (p === '/api/donations/assign' && req.method === 'POST') {
      const b = await readBody(req);
      const d = store.state.donations[b.key];
      if (!d) return send(res, 404, { error: 'Донат не найден' });
      if (!b.goalId || b.goalId === 'auto') delete d.goalId;
      else if (goalById(b.goalId)) d.goalId = b.goalId;
      else return send(res, 404, { error: 'Сбор не найден' });
      store.save();
      broadcast();
      return send(res, 200, adminState());
    }

    const svc = p.match(/^\/api\/services\/(\w+)$/);
    if (svc && req.method === 'POST' && providers[svc[1]]) {
      const b = await readBody(req);
      // Маскированные секреты не перезаписываем
      for (const f of SECRET_FIELDS) if (b[f] === '••••••••') delete b[f];
      store.patch('services', { [svc[1]]: b });
      if (svc[1] === 'donatex') {
        await restartDonatex();
        const cfg = store.state.services.donatex;
        if (donatex.isReady(cfg)) {
          try {
            const u = await donatex.fetchUser(cfg);
            store.patch('services', { donatex: { userName: u?.username || '' } });
          } catch (e) {
            status.donatex = { ...status.donatex, ok: false, error: e.message };
          }
        }
      }
      syncProvider(svc[1]).then(() => broadcast());
      return send(res, 200, adminState());
    }

    // Взять название и сумму из активной цели DonateX
    if (p === '/api/donatex/import-goal' && req.method === 'POST') {
      const cfg = store.state.services.donatex;
      if (!cfg.token) return send(res, 400, { error: 'Сначала сохраните токен DonateX' });
      const g = await donatex.fetchGoal(cfg);
      if (!g) return send(res, 404, { error: 'В DonateX сейчас нет активной цели сбора' });
      setDxGoal(g);
      store.patch('goal', { title: g.name, target: Math.round(convert(Number(g.goalAmount) || 1, 'RUB', store.state.goal.currency)) || 1 });
      broadcast();
      return send(res, 200, adminState());
    }

    if (p === '/api/baselines' && req.method === 'POST') {
      const b = await readBody(req);
      const vals = Object.fromEntries(Object.keys(providers).map((k) => [k, Number(b[k]) || 0]));
      if (!b.goalId || b.goalId === MAIN) store.patch('baselines', vals);
      else {
        const g = extraGoals().find((x) => x.id === b.goalId);
        if (!g) return send(res, 404, { error: 'Сбор не найден' });
        g.baselines = vals;
        store.save();
      }
      broadcast();
      return send(res, 200, adminState());
    }

    if (p === '/api/rates' && req.method === 'POST') {
      const b = await readBody(req);
      store.state.rates = Object.fromEntries(Object.entries(b).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k.toUpperCase(), Number(v)]));
      store.state.rates.RUB = 1;
      store.save();
      broadcast();
      return send(res, 200, adminState());
    }

    if (p === '/api/manual' && req.method === 'POST') {
      const b = await readBody(req);
      const amount = Number(b.amount);
      if (!amount) return send(res, 400, { error: 'Укажите сумму' });
      const gid = goalById(b.goalId) ? b.goalId || MAIN : MAIN;
      store.state.manual.push({ id: crypto.randomUUID(), amount, note: String(b.note || ''), at: Date.now(), goalId: gid });
      store.save();
      lastDonation[gid] = { name: b.note || 'Донат', amount: Math.round(amount), service: 'Другое' };
      broadcast('donation', {}, [gid]);
      broadcast('state', {}, allGoals().map((g) => g.id).filter((x) => x !== gid));
      return send(res, 200, adminState());
    }
    const man = p.match(/^\/api\/manual\/([\w-]+)$/);
    if (man && req.method === 'DELETE') {
      store.state.manual = store.state.manual.filter((m) => m.id !== man[1]);
      store.save();
      broadcast();
      return send(res, 200, adminState());
    }

    // Тестовый донат: только анимация на оверлее, в сумму не идёт
    if (p === '/api/test' && req.method === 'POST') {
      const b = await readBody(req);
      broadcastTest(goalById(b.goalId) ? b.goalId || MAIN : MAIN, 'Тест', Number(b.amount) || 500, 'Тест');
      return send(res, 200, { ok: true });
    }

    if (p === '/api/sync' && req.method === 'POST') {
      await Promise.all(Object.keys(providers).map(syncProvider));
      broadcast();
      return send(res, 200, adminState());
    }

    // ----- OAuth DonationAlerts -----
    if (p === '/auth/donationalerts') {
      const cfg = store.state.services.donationalerts;
      if (!cfg.clientId || !cfg.clientSecret) return send(res, 400, 'Сначала укажите Client ID и Client Secret в панели', 'text/plain; charset=utf-8');
      res.writeHead(302, { Location: donationalerts.authUrl(cfg, DA_REDIRECT) });
      return res.end();
    }
    if (p === '/auth/donationalerts/callback') {
      const code = url.searchParams.get('code');
      if (!code) return send(res, 400, 'Нет кода авторизации: ' + (url.searchParams.get('error') || ''), 'text/plain; charset=utf-8');
      const cfg = store.state.services.donationalerts;
      const tokens = await donationalerts.exchangeCode(cfg, code, DA_REDIRECT);
      let userName = '';
      try { userName = (await donationalerts.fetchUser({ ...cfg, ...tokens })).name || ''; } catch {}
      store.patch('services', { donationalerts: { ...tokens, userName, enabled: true } });
      syncProvider('donationalerts').then(() => broadcast());
      res.writeHead(302, { Location: '/?connected=donationalerts' });
      return res.end();
    }

    send(res, 404, { error: 'not found' });
  } catch (e) {
    console.error('[http]', e);
    send(res, 500, { error: e.message });
  }
});

return new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(PORT, HOST, () => {
    server.off('error', reject);
    resolve({
      server,
      port: PORT,
      panelUrl: `http://localhost:${PORT}/`,
      overlayUrl: `http://localhost:${PORT}/overlay`,
      flush: () => store.flush(),
      close: async () => { await dxRealtime?.stop(); server.close(); server.closeAllConnections?.(); },
    });
  });
});
}
