import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Store } from './store.js';
import * as donationalerts from './providers/donationalerts.js';
import * as donatepay from './providers/donatepay.js';
import * as donatex from './providers/donatex.js';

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

function summary() {
  const { goal, donations, manual, baselines } = store.state;
  const since = Date.parse(goal.startAt) || 0;
  const by = {};
  for (const id of Object.keys(providers)) by[id] = Number(baselines[id]) || 0;
  by.manual = 0;
  // Режим «сумма из цели DonateX»: берём прогресс активной цели вместо подсчёта донатов
  const dx = store.state.services.donatex;
  const dxFromGoal = dx.enabled && dx.countMode === 'goal';
  if (dxFromGoal && dxGoal) by.donatex += convert(Number(dxGoal.currentAmount) || 0, 'RUB', goal.currency);
  for (const d of Object.values(donations)) {
    if (d.at < since) continue;
    if (dxFromGoal && d.service === 'donatex') continue;
    by[d.service] = (by[d.service] || 0) + convert(d.amount, d.currency, goal.currency);
  }
  for (const m of manual) by.manual += Number(m.amount) || 0;
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  return { total, by };
}

let lastDonation = null;

function publicState() {
  const { goal } = store.state;
  const { total, by } = summary();
  const titles = { donationalerts: 'DonationAlerts', donatepay: 'DonatePay', donatex: 'DonateX', manual: 'Другое' };
  return {
    title: goal.title,
    target: Number(goal.target) || 1,
    currency: goal.currency,
    total: Math.round(total * 100) / 100,
    progress: Math.min(1, total / (Number(goal.target) || 1)),
    design: goal.design,
    options: {
      showTitle: goal.showTitle,
      showAmount: goal.showAmount,
      showPercent: goal.showPercent,
      showBreakdown: goal.showBreakdown,
      showLastDonation: goal.showLastDonation,
      textColor: goal.textColor,
    },
    breakdown: Object.entries(by)
      .filter(([, v]) => v > 0)
      .map(([id, amount]) => ({ id, title: titles[id] || id, amount: Math.round(amount) })),
    lastDonation,
  };
}

/* ---------------- SSE для оверлея ---------------- */

const clients = new Set();
function broadcast(event = 'state', extra = {}) {
  const data = JSON.stringify({ ...publicState(), ...extra });
  for (const res of clients) res.write(`event: ${event}\ndata: ${data}\n\n`);
}
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000);

function onNewDonations(list) {
  if (!list.length) return;
  const since = Date.parse(store.state.goal.startAt) || 0;
  const counted = list.filter((d) => d.at >= since).sort((a, b) => a.at - b.at);
  if (!counted.length) return;
  const d = counted[counted.length - 1];
  lastDonation = {
    name: d.name,
    amount: Math.round(convert(d.amount, d.currency, store.state.goal.currency)),
    service: providers[d.service]?.meta.title || d.service,
  };
  for (const x of counted) console.log(`[donate] ${x.service}: ${x.name} — ${x.amount} ${x.currency}`);
  broadcast('donation');
}

/* ---------------- Опрос сервисов ---------------- */

async function syncProvider(id) {
  const p = providers[id];
  const cfg = store.state.services[id];
  if (!p.isReady(cfg)) return;
  try {
    const list = await p.fetchDonations({
      cfg,
      since: Date.parse(store.state.goal.startAt) || 0,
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
function broadcastTest(name, amount, service) {
  const st = publicState();
  const total = st.total + amount;
  for (const c of clients) {
    c.write(`event: donation\ndata: ${JSON.stringify({ ...st, total, progress: Math.min(1, total / st.target), lastDonation: { name, amount, service }, test: true })}\n\n`);
  }
  setTimeout(() => broadcast(), 6000);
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
        return broadcastTest(d.name, Math.round(convert(d.amount, d.currency, store.state.goal.currency)), 'DonateX (тест)');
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
    services,
    status,
    baselines: store.state.baselines,
    manual: store.state.manual,
    rates: store.state.rates,
    summary: summary(),
    donatexGoal: dxGoal,
    customDesigns: customDesignsPublic(),
    recent: Object.values(store.state.donations).sort((a, b) => b.at - a.at).slice(0, 30),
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
    if (p === '/api/public') return send(res, 200, publicState());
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
      res.write(`event: state\ndata: ${JSON.stringify(publicState())}\n\n`);
      clients.add(res);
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
      if (b.select) store.patch('goal', { design: id });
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
        if (store.state.goal.design === d.id) store.patch('goal', { design: 'jug' });
        store.save();
        broadcast('designs');
        broadcast();
      }
      return send(res, 200, adminState());
    }

    if (p === '/api/goal' && req.method === 'POST') {
      const b = await readBody(req);
      const allowed = ['title', 'target', 'currency', 'startAt', 'design', 'showTitle', 'showAmount', 'showPercent', 'showBreakdown', 'showLastDonation', 'textColor'];
      const patch = Object.fromEntries(Object.entries(b).filter(([k]) => allowed.includes(k)));
      if ('target' in patch) patch.target = Math.max(1, Number(patch.target) || 1);
      if ('currency' in patch) patch.currency = String(patch.currency).toUpperCase();
      if ('startAt' in patch) patch.startAt = new Date(patch.startAt || Date.now()).toISOString();
      store.patch('goal', patch);
      if ('startAt' in patch) for (const id of Object.keys(providers)) syncProvider(id);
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
      store.patch('baselines', Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Number(v) || 0])));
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
      store.state.manual.push({ id: crypto.randomUUID(), amount, note: String(b.note || ''), at: Date.now() });
      store.save();
      lastDonation = { name: b.note || 'Донат', amount: Math.round(amount), service: 'Другое' };
      broadcast('donation');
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
      broadcastTest('Тест', Number(b.amount) || 500, 'Тест');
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
