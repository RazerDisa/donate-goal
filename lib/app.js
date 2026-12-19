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
 * @param {{port?: number, host?: string, publicUrl?: string, dataDir?: string}} opts
 */
export function startServer(opts = {}) {
const PORT = Number(opts.port || process.env.PORT || 3777);
const HOST = opts.host || process.env.HOST || '127.0.0.1';
const PUBLIC_URL = (opts.publicUrl || process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const DA_REDIRECT = `http://localhost:${PORT}/auth/donationalerts/callback`;

const store = new Store(path.join(opts.dataDir || process.env.DATA_DIR || path.join(ROOT, 'data'), 'state.json'));
const providers = { donationalerts, donatepay, donatex };
const status = Object.fromEntries(Object.keys(providers).map((k) => [k, { ok: null, lastSync: 0, error: '' }]));

if (!store.state.services.donatex.webhookSecret) {
  store.patch('services', { donatex: { webhookSecret: crypto.randomBytes(12).toString('hex') } });
}

/* ---------------- Подсчёт суммы ---------------- */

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
  for (const d of Object.values(donations)) {
    if (d.at < since) continue;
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
    status[id] = { ok: true, lastSync: Date.now(), error: '' };
  } catch (e) {
    status[id] = { ok: false, lastSync: Date.now(), error: e.message };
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

/* ---------------- HTTP ---------------- */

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

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 1e6) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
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
    recent: Object.values(store.state.donations).sort((a, b) => b.at - a.at).slice(0, 30),
    urls: {
      overlay: `http://localhost:${PORT}/overlay`,
      daRedirect: DA_REDIRECT,
      donatexWebhook: `${PUBLIC_URL}/webhook/donatex?secret=${store.state.services.donatex.webhookSecret}`,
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
    if (p === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(`event: state\ndata: ${JSON.stringify(publicState())}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (p === '/webhook/donatex' && req.method === 'POST') {
      const cfg = store.state.services.donatex;
      if (!cfg.enabled || url.searchParams.get('secret') !== cfg.webhookSecret) return send(res, 403, { error: 'bad secret' });
      const body = await readBody(req);
      const list = donatex.extractItems(cfg, body).map((d) => donatex.normalize(cfg, d)).filter(Boolean);
      onNewDonations(store.addDonations(list));
      status.donatex = { ok: true, lastSync: Date.now(), error: '' };
      return send(res, 200, { ok: true, received: list.length });
    }

    // ----- дальше только локально -----
    if (!isLocal(req)) return send(res, 403, { error: 'Панель доступна только с этого компьютера' });

    if (p === '/' || p === '/panel') return serveFile(res, 'panel.html');
    if (p === '/api/state') return send(res, 200, adminState());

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
      syncProvider(svc[1]).then(() => broadcast());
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
      const amount = Number(b.amount) || 500;
      const st = publicState();
      const total = st.total + amount;
      const data = { total, progress: Math.min(1, total / st.target), lastDonation: { name: 'Тест', amount, service: 'Тест' }, test: true };
      for (const c of clients) c.write(`event: donation\ndata: ${JSON.stringify({ ...st, ...data })}\n\n`);
      setTimeout(() => broadcast(), 6000);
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
    });
  });
});
}
