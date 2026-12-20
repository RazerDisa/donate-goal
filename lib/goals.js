// Несколько сборов одновременно: донат попадает в сбор по метке в сообщении.
// Основной сбор (MAIN) получает все донаты без метки.
export const MAIN = 'main';

const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е');
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** «#камера, cam;  #КАМЕРА» → ['#камера', 'cam'] */
export function parseTags(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(/[,;\n]+/);
  const out = [];
  for (const raw of list) {
    const t = norm(raw).trim().replace(/\s+/g, ' ').slice(0, 32);
    if (t && t !== '#' && !out.includes(t)) out.push(t);
  }
  return out.slice(0, 10);
}

/**
 * Позиция метки в сообщении или -1.
 * «#камера» ищется как есть, но не внутри более длинной метки (#камера2).
 * Метка без # ищется как отдельное слово.
 */
export function tagPosition(message, tag) {
  const t = norm(tag);
  if (!t) return -1;
  const before = t.startsWith('#') ? '' : '(?<![\\p{L}\\p{N}_#])';
  const re = new RegExp(`${before}${escape(t)}(?![\\p{L}\\p{N}_])`, 'u');
  const m = re.exec(norm(message));
  return m ? m.index : -1;
}

/** ID сбора, чья метка встречается в сообщении раньше всех, или null */
export function findTagGoal(message, goals) {
  let best = null;
  let bestPos = Infinity;
  for (const g of goals) {
    for (const tag of g.tags || []) {
      const pos = tagPosition(message, tag);
      if (pos >= 0 && pos < bestPos) { bestPos = pos; best = g.id; }
    }
  }
  return best;
}
