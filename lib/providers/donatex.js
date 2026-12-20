// DonateX API: https://donatex.gg/api-docs
// Авторизация: external token (кабинет DonateX → Настройки → API и доступ),
// передаётся в заголовке Authorization: Bearer <token>.
// Новые донаты приходят мгновенно через SignalR-хаб /api/public-donations-hub,
// а GET /v1/donations догружает то, что пришло, пока приложение было выключено.
import * as signalR from '@microsoft/signalr';

const BASE = 'https://donatex.gg/api';
const HUB = `${BASE}/public-donations-hub?affectsOnline=false`; // не включать «В эфире» на странице стримера

// Опрос — только страховка на случай обрыва realtime (лимит API: 600 запросов в минуту)
export const meta = { id: 'donatex', title: 'DonateX', interval: 120000 };

export function isReady(cfg) {
  return Boolean(cfg.enabled && cfg.token);
}

async function api(cfg, p) {
  const res = await fetch(BASE + p, { headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/json' } });
  if (res.status === 401) throw new Error('DonateX: токен недействителен. Скопируйте его заново: кабинет DonateX → Настройки → API и доступ');
  if (res.status === 429) throw new Error(`DonateX: слишком много запросов, повтор через ${res.headers.get('retry-after') || 'минуту'} с`);
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`DonateX: HTTP ${res.status} ${text.slice(0, 200)}`);
  }
  return res.json();
}

/** Донат DonateX → общий формат. Сумма берётся в рублях (amountInRub). */
export function normalize(d) {
  const inRub = d.amountInRub != null;
  return {
    service: meta.id,
    id: String(d.id),
    name: d.username || 'Аноним',
    message: d.message || '',
    amount: Number(inRub ? d.amountInRub : d.amount) || 0,
    currency: inRub ? 'RUB' : String(d.currency || 'RUB').toUpperCase(),
    at: Date.parse(d.timestamp) || Date.now(),
    isTest: Boolean(d.isTest),
  };
}

export function fetchUser(cfg) {
  return api(cfg, '/v1/user/me');
}

/** Активная цель DonateX или null, если цели нет */
export function fetchGoal(cfg) {
  return api(cfg, '/v1/goals/current');
}

export async function fetchDonations({ cfg, since, isKnown }) {
  const out = [];
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ skip: String(page * 100), take: '100', hideTest: 'true', sortOrder: 'NewestFirst' });
    const items = (await api(cfg, `/v1/donations?${q}`)) || [];
    let stop = items.length < 100;
    for (const raw of items) {
      const d = normalize(raw);
      if (d.at < since || isKnown(d.id)) { stop = true; continue; }
      if (!d.isTest) out.push(d);
    }
    if (stop) break;
  }
  return out;
}

/**
 * Realtime-подключение к SignalR-хабу. Переподключается само.
 * @returns {{ stop(): Promise<void> }}
 */
export function connect({ cfg, onDonation, onGoal, onState }) {
  let stopped = false;
  let retryTimer = null;
  const conn = new signalR.HubConnectionBuilder()
    .withUrl(HUB, { accessTokenFactory: () => cfg.token })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(signalR.LogLevel.None)
    .build();

  conn.on('DonationCreated', (d) => onDonation(normalize(d)));
  conn.on('GoalUpdated', (g) => onGoal(g));
  conn.onreconnecting(() => onState('reconnecting'));
  conn.onreconnected(() => onState('connected'));
  conn.onclose((err) => {
    if (stopped) return;
    onState('error', err);
    schedule();
  });

  function schedule() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(start, 30000);
  }
  function start() {
    if (stopped) return;
    conn.start()
      .then(() => onState('connected'))
      .catch((err) => { onState('error', err); schedule(); });
  }
  start();

  return {
    async stop() {
      stopped = true;
      clearTimeout(retryTimer);
      await conn.stop().catch(() => {});
    },
  };
}
