// DonatePay API v1: GET https://donatepay.ru/api/v1/transactions?access_token=KEY
// API-ключ: Личный кабинет DonatePay → Настройки → API.
// Лимит API: не чаще 1 запроса в 20 секунд, поэтому опрос раз в 25 секунд.
export const meta = { id: 'donatepay', title: 'DonatePay', interval: 25000 };

export function isReady(cfg) {
  return Boolean(cfg.enabled && cfg.apiKey);
}

// created_at бывает строкой или объектом {date, timezone}; время московское
function parseDate(v) {
  const raw = typeof v === 'object' && v ? v.date : v;
  if (!raw) return Date.now();
  const tz = typeof v === 'object' && v?.timezone === 'UTC' ? 'Z' : '+03:00';
  const s = String(raw).replace(' ', 'T').replace(/\.\d+$/, '');
  const t = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : s + tz);
  return Number.isNaN(t) ? Date.now() : t;
}

let backlogCursor = null; // для догрузки истории, если новых донатов больше 100

export async function fetchDonations({ cfg, since, isKnown }) {
  const host = (cfg.host || 'donatepay.ru').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const q = new URLSearchParams({
    access_token: cfg.apiKey,
    type: 'donation',
    status: 'success',
    limit: '100',
    order: 'DESC',
  });
  if (backlogCursor) q.set('before', backlogCursor);
  const res = await fetch(`https://${host}/api/v1/transactions?${q}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.status === 'error') {
    throw new Error(`DonatePay: ${body.message || 'HTTP ' + res.status}`);
  }
  const items = Array.isArray(body.data) ? body.data : [];
  const out = [];
  let reachedOld = items.length < 100;
  for (const d of items) {
    const at = parseDate(d.created_at);
    if (at < since || isKnown(d.id)) { reachedOld = true; continue; }
    out.push({
      service: meta.id,
      id: String(d.id),
      name: d.vars?.name || d.name || 'Аноним',
      message: d.vars?.comment || d.comment || '',
      amount: Number(d.sum) || 0,
      currency: d.currency || (host.endsWith('.eu') ? 'EUR' : 'RUB'),
      at,
    });
  }
  backlogCursor = reachedOld || !items.length ? null : items[items.length - 1].id;
  return out;
}
