// DonationAlerts API v1: https://www.donationalerts.com/apidoc
// Авторизация OAuth2 (authorization code). Приложение создаётся на
// https://www.donationalerts.com/application/clients
const BASE = 'https://www.donationalerts.com';
const SCOPES = 'oauth-user-show oauth-donation-index';

export const meta = { id: 'donationalerts', title: 'DonationAlerts', interval: 15000 };

export function isReady(cfg) {
  return Boolean(cfg.enabled && cfg.accessToken);
}

export function authUrl(cfg, redirectUri) {
  const q = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
  });
  return `${BASE}/oauth/authorize?${q}`;
}

async function tokenRequest(params) {
  const res = await fetch(`${BASE}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    throw new Error(`DonationAlerts: не удалось получить токен (${res.status}) ${body.message || body.error || ''}`);
  }
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token || '',
    expiresAt: Date.now() + (body.expires_in || 3600) * 1000,
  };
}

export function exchangeCode(cfg, code, redirectUri) {
  return tokenRequest({
    grant_type: 'authorization_code',
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    redirect_uri: redirectUri,
    code,
  });
}

async function ensureToken(cfg, saveCfg) {
  if (!cfg.refreshToken || cfg.expiresAt - Date.now() > 5 * 60 * 1000) return cfg;
  const t = await tokenRequest({
    grant_type: 'refresh_token',
    refresh_token: cfg.refreshToken,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    scope: SCOPES,
  });
  saveCfg(t);
  return { ...cfg, ...t };
}

async function api(cfg, p) {
  const res = await fetch(`${BASE}${p}`, { headers: { Authorization: `Bearer ${cfg.accessToken}` } });
  if (res.status === 401) throw new Error('DonationAlerts: токен недействителен, подключите аккаунт заново');
  if (!res.ok) throw new Error(`DonationAlerts: HTTP ${res.status}`);
  return res.json();
}

export async function fetchUser(cfg) {
  const body = await api(cfg, '/api/v1/user/oauth');
  return body.data || {};
}

// "2024-05-01 18:22:10" приходит в UTC
function parseDate(s) {
  if (!s) return Date.now();
  const iso = /\dT\d/.test(s) ? s : s.replace(' ', 'T') + 'Z';
  const t = Date.parse(iso);
  return Number.isNaN(t) ? Date.now() : t;
}

export async function fetchDonations({ cfg, since, saveCfg, isKnown }) {
  cfg = await ensureToken(cfg, saveCfg);
  const out = [];
  for (let page = 1; page <= 10; page++) {
    const body = await api(cfg, `/api/v1/alerts/donations?page=${page}`);
    const items = body.data || [];
    let stop = items.length === 0;
    for (const d of items) {
      const at = parseDate(d.created_at);
      if (at < since || isKnown(d.id)) { stop = true; continue; }
      out.push({
        service: meta.id,
        id: String(d.id),
        name: d.username || 'Аноним',
        message: d.message || '',
        amount: Number(d.amount) || 0,
        currency: d.currency || 'RUB',
        at,
      });
    }
    const last = body.meta?.last_page;
    if (stop || (last && page >= last) || !body.links?.next) break;
  }
  return out;
}
