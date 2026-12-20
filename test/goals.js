// Распознавание меток в сообщениях и распределение донатов по сборам
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parseTags, tagPosition, findTagGoal } from '../lib/goals.js';
import { startServer } from '../lib/app.js';

assert.deepEqual(parseTags(' #Камера, cam ;#камера\n#Ёлка '), ['#камера', 'cam', '#елка']);
assert.ok(tagPosition('Держи на камеру #КАМЕРА!', '#камера') > 0);
assert.equal(tagPosition('#камера2 лучше', '#камера'), -1); // не часть другой метки
assert.equal(tagPosition('мой camera', 'cam'), -1); // слово без # — только целиком
assert.ok(tagPosition('на cam, спасибо', 'cam') >= 0);
assert.ok(tagPosition('на ёлку #ёлка', '#елка') > 0); // ё = е
const goals = [{ id: 'a', tags: ['#камера'] }, { id: 'b', tags: ['#мик', 'микрофон'] }];
assert.equal(findTagGoal('сначала #мик, потом #камера', goals), 'b'); // раньше в тексте
assert.equal(findTagGoal('просто спасибо', goals), null);

// Сервер: два сбора и распределение донатов
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donate-goal-'));
fs.writeFileSync(path.join(dataDir, 'state.json'), JSON.stringify({
  goal: { title: 'Основной', target: 1000, startAt: new Date(Date.now() - 3600e3).toISOString() },
  donations: {
    'donatex:1': { key: 'donatex:1', service: 'donatex', id: '1', name: 'A', message: 'на камеру #камера', amount: 300, currency: 'RUB', at: Date.now() - 60e3 },
    'donatex:2': { key: 'donatex:2', service: 'donatex', id: '2', name: 'B', message: 'просто так', amount: 200, currency: 'RUB', at: Date.now() - 50e3 },
    'donatex:3': { key: 'donatex:3', service: 'donatex', id: '3', name: 'C', message: '#КАМЕРА', amount: 10, currency: 'USD', at: Date.now() - 40e3 },
  },
}));
const app = await startServer({ port: 37772, dataDir });
const base = 'http://localhost:37772';
const post = async (p, body) => {
  const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
try {
  const created = await post('/api/goals', { title: 'Камера', target: 5000, tags: '#камера, cam' });
  const cam = created.body.createdGoal;
  assert.ok(cam);
  // старт сбора по умолчанию — сейчас; сдвигаем назад, чтобы учесть донаты за последний час
  await post('/api/goal', { goalId: cam, startAt: new Date(Date.now() - 3600e3).toISOString() });
  const pub = async (g) => (await fetch(`${base}/api/public${g ? '?goal=' + g : ''}`)).json();
  const usd = created.body.rates.USD;
  assert.equal((await pub(cam)).total, 300 + 10 * usd);
  assert.equal((await pub()).total, 200);
  // Метка не может быть у двух сборов
  const dup = await post('/api/goals', { title: 'Другой', tags: '#камера' });
  assert.equal(dup.status, 400);
  // Ручной перенос доната и возврат к авто
  await post('/api/donations/assign', { key: 'donatex:2', goalId: cam });
  assert.equal((await pub(cam)).total, 500 + 10 * usd);
  assert.equal((await pub()).total, 0);
  await post('/api/donations/assign', { key: 'donatex:2', goalId: 'auto' });
  assert.equal((await pub()).total, 200);
  // Ручное поступление в нужный сбор
  await post('/api/manual', { amount: 100, note: 'карта', goalId: cam });
  assert.equal((await pub(cam)).total, 400 + 10 * usd);
  assert.equal((await pub()).total, 200);
  // Удаление сбора: донаты возвращаются в основной
  await fetch(`${base}/api/goals/${cam}`, { method: 'DELETE' });
  assert.equal((await pub()).total, 500 + 10 * usd);
  console.log('OK: несколько сборов и метки');
} finally {
  await app.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
process.exit(0);
