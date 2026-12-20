// Топ донатеров: один человек на разных площадках считается вместе
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { donorKey, isAnonymous, topDonors } from '../lib/top.js';
import { startServer } from '../lib/app.js';

assert.equal(donorKey('  @Ёжик   Петя '), 'ежик петя');
assert.ok(isAnonymous('Аноним'));
assert.ok(isAnonymous(''));
assert.ok(!isAnonymous('Аня'));

const rub = (a, cur) => (cur === 'USD' ? a * 100 : a);
const top = topDonors([
  { name: 'Петя', amount: 500, currency: 'RUB', service: 'donationalerts', at: 1 },
  { name: 'петя', amount: 700, currency: 'RUB', service: 'donatex', at: 5 },
  { name: '@ПЕТЯ', amount: 300, currency: 'RUB', service: 'donatepay', at: 3 },
  { name: 'Bob', amount: 10, currency: 'USD', service: 'donatepay', at: 2 },
  { name: 'Аноним', amount: 99999, currency: 'RUB', service: 'donatex', at: 2 },
  { name: 'A', amount: 100, currency: 'RUB', service: 'donatex', at: 1 },
  { name: 'B', amount: 100, currency: 'RUB', service: 'donatex', at: 0 },
  { name: 'C', amount: 50, currency: 'RUB', service: 'donatex', at: 0 },
  { name: 'D', amount: 40, currency: 'RUB', service: 'donatex', at: 0 },
], rub);
assert.equal(top.length, 5);
assert.deepEqual(top[0], { name: 'Петя', amount: 1500, count: 3, services: ['donationalerts', 'donatex', 'donatepay'] });
assert.equal(top[1].name, 'Bob');
assert.equal(top[1].amount, 1000);
// при равной сумме выше тот, кто задонатил раньше
assert.deepEqual(top.slice(2).map((p) => p.name), ['B', 'A', 'C']);

// Сервер: топ по сбору и по всем сборам
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donate-goal-'));
const now = Date.now();
fs.writeFileSync(path.join(dataDir, 'state.json'), JSON.stringify({
  goal: { title: 'Основной', target: 1000, startAt: new Date(now - 3600e3).toISOString() },
  donations: {
    'donatex:1': { key: 'donatex:1', service: 'donatex', id: '1', name: 'Оля', message: '', amount: 300, currency: 'RUB', at: now - 60e3 },
    'donatepay:2': { key: 'donatepay:2', service: 'donatepay', id: '2', name: 'оля', message: '', amount: 200, currency: 'RUB', at: now - 50e3 },
    'donatex:3': { key: 'donatex:3', service: 'donatex', id: '3', name: 'Ваня', message: '#cam', amount: 900, currency: 'RUB', at: now - 40e3 },
  },
}));
const app = await startServer({ port: 37773, dataDir });
const base = 'http://localhost:37773';
const post = async (p, body) => (await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const pub = async (g) => (await fetch(`${base}/api/public${g ? '?goal=' + g : ''}`)).json();
try {
  let st = await pub();
  assert.equal(st.options.showTop, true);
  assert.equal(st.options.topInterval, 60);
  assert.deepEqual(st.top.map((p) => [p.name, p.amount]), [['Ваня', 900], ['Оля', 500]]);
  const cam = (await post('/api/goals', { title: 'Камера', tags: '#cam' })).createdGoal;
  await post('/api/goal', { goalId: cam, startAt: new Date(now - 3600e3).toISOString() });
  assert.deepEqual((await pub()).top.map((p) => p.name), ['Оля']);
  assert.deepEqual((await pub(cam)).top.map((p) => p.name), ['Ваня']);
  await post('/api/goal', { goalId: 'main', topScope: 'all', topInterval: 3, showTop: false });
  st = await pub();
  assert.deepEqual(st.top.map((p) => p.name), ['Ваня', 'Оля']);
  assert.equal(st.options.topInterval, 10); // не чаще раза в 10 секунд
  assert.equal(st.options.showTop, false);
  console.log('OK: топ донатеров');
} finally {
  await app.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
process.exit(0);
