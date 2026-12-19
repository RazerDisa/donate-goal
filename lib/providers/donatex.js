// DonateX: публичной документации API нет, поэтому адаптер настраиваемый.
//  1) mode = "webhook": DonateX (или любой другой сервис) шлёт POST на
//     /webhook/donatex?secret=... с JSON доната;
//  2) mode = "poll": приложение само опрашивает URL со списком донатов.
// Названия полей в JSON задаются в панели (idField, amountField и т.д.).
export const meta = { id: 'donatex', title: 'DonateX', interval: 20000 };

export function isReady(cfg) {
  return Boolean(cfg.enabled && cfg.mode === 'poll' && cfg.url);
}

export function getPath(obj, p) {
  if (!p) return obj;
  return String(p).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function parseDate(v) {
  if (v == null || v === '') return Date.now();
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  const s = String(v);
  const t = Date.parse(/\dT\d|[zZ]$|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(' ', 'T') + '+03:00');
  return Number.isNaN(t) ? Date.now() : t;
}

export function normalize(cfg, d) {
  const id = getPath(d, cfg.idField);
  const amount = Number(String(getPath(d, cfg.amountField) ?? '').replace(',', '.'));
  if (id == null || !Number.isFinite(amount)) return null;
  return {
    service: meta.id,
    id: String(id),
    name: String(getPath(d, cfg.nameField) ?? 'Аноним'),
    message: String(getPath(d, cfg.messageField) ?? ''),
    amount,
    currency: String(getPath(d, cfg.currencyField) || 'RUB').toUpperCase(),
    at: parseDate(getPath(d, cfg.dateField)),
  };
}

export function extractItems(cfg, body) {
  const items = getPath(body, cfg.itemsPath);
  if (Array.isArray(items)) return items;
  if (Array.isArray(body)) return body;
  return body && typeof body === 'object' ? [items && typeof items === 'object' ? items : body] : [];
}

export async function fetchDonations({ cfg, since, isKnown }) {
  const headers = { Accept: 'application/json' };
  if (cfg.token) headers[cfg.authHeader || 'Authorization'] = `${cfg.authPrefix ?? ''}${cfg.token}`;
  const res = await fetch(cfg.url, { headers });
  if (!res.ok) throw new Error(`DonateX: HTTP ${res.status}`);
  const body = await res.json();
  return extractItems(cfg, body)
    .map((d) => normalize(cfg, d))
    .filter((d) => d && d.at >= since && !isKnown(d.id));
}
