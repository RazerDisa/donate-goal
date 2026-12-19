// Быстрая проверка: сервер стартует, считает сумму из вебхука и ручного доната, отдаёт страницы
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { startServer } from '../lib/app.js';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'donate-goal-'));
const app = await startServer({ port: 37771, dataDir });
const base = 'http://localhost:37771';
const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());

try {
  for (const p of ['/', '/overlay', '/static/overlay.js', '/static/designs/jug.js']) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
  await post('/api/goal', { target: 10000, startAt: new Date(Date.now() - 60000).toISOString() });
  const st = await post('/api/services/donatex', { enabled: true, mode: 'webhook' });
  const hook = new URL(st.urls.donatexWebhook).search;
  await post('/webhook/donatex' + hook, { id: 'a', amount: 1000, currency: 'RUB', username: 'Тест' });
  await post('/webhook/donatex' + hook, { id: 'a', amount: 1000, currency: 'RUB' }); // дубликат
  await post('/webhook/donatex' + hook, { id: 'b', amount: 10, currency: 'USD' });
  await post('/api/manual', { amount: 500, note: 'карта' });
  const pub = await (await fetch(base + '/api/public')).json();
  const usd = st.rates.USD;
  assert.equal(pub.total, 1000 + 10 * usd + 500);
  assert.equal((await fetch(base + '/webhook/donatex?secret=wrong', { method: 'POST', body: '{}' })).status, 403);
  console.log('OK: итог', pub.total, pub.currency);
} finally {
  app.server.close();
  app.server.closeAllConnections?.();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
process.exit(0);
