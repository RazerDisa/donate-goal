// Проверка адаптера DonateX на примерах ответов из документации donatex.gg/api-docs
import assert from 'node:assert/strict';
import * as dx from '../lib/providers/donatex.js';

const sample = (id, timestamp, extra = {}) => ({
  id, username: 'NeDrugLegenda1377', message: '', withAIResponse: false, musicLink: '',
  currency: 'USD', amount: 5.0, amountInRub: 460.5, timestamp, wasShown: true, isTest: false, ...extra,
});

const d = dx.normalize(sample('4fd9677b', '2026-10-12T18:42:07Z'));
assert.deepEqual(d, { service: 'donatex', id: '4fd9677b', name: 'NeDrugLegenda1377', message: '', amount: 460.5, currency: 'RUB', at: Date.parse('2026-10-12T18:42:07Z'), isTest: false });

// Постраничная загрузка: останавливаемся на донатах старше начала сбора и на уже известных
const now = Date.now();
const iso = (minAgo) => new Date(now - minAgo * 60000).toISOString();
const page1 = Array.from({ length: 100 }, (_, i) => sample('a' + i, iso(i + 1)));
const page2 = [sample('b0', iso(200)), sample('t', iso(201), { isTest: true }), sample('old', iso(10000))];
const calls = [];
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), auth: init.headers.Authorization });
  const skip = Number(new URL(url).searchParams.get('skip'));
  return new Response(JSON.stringify(skip === 0 ? page1 : page2), { status: 200 });
};
const list = await dx.fetchDonations({ cfg: { token: 'T' }, since: now - 1000 * 60000, isKnown: () => false });
assert.equal(list.length, 101); // 100 + b0, без теста и без старого
assert.equal(calls.length, 2);
assert.match(calls[0].url, /^https:\/\/donatex\.gg\/api\/v1\/donations\?skip=0&take=100&hideTest=true&sortOrder=NewestFirst$/);
assert.equal(calls[0].auth, 'Bearer T');

const known = await dx.fetchDonations({ cfg: { token: 'T' }, since: 0, isKnown: (id) => id === 'a5' });
assert.equal(known.length, 99); // a5 известен; страница 2 не запрашивается, т.к. на первой нашёлся известный
globalThis.fetch = async () => new Response('', { status: 404 });
assert.equal(await dx.fetchGoal({ token: 'T' }), null);
globalThis.fetch = async () => new Response('', { status: 401 });
await assert.rejects(dx.fetchUser({ token: 'T' }), /токен недействителен/);
console.log('OK: адаптер DonateX');
