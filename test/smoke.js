// Быстрая проверка: сервер стартует, считает сумму, отдаёт страницы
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
  await post('/api/manual', { amount: 500, note: 'карта' });
  await post('/api/manual', { amount: 1500, note: 'перевод' });
  const pub = await (await fetch(base + '/api/public')).json();
  assert.equal(pub.total, 2000);
  assert.equal(pub.progress, 0.2);
  console.log('OK: итог', pub.total, pub.currency);
} finally {
  await app.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
process.exit(0);
