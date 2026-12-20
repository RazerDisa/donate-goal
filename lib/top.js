// Топ донатеров: один и тот же человек на разных площадках считается вместе.
// Человек определяется по имени: регистр, «ё»/«е», пробелы и @ в начале не важны.

const ANONYMOUS = new Set(['', 'аноним', 'анонимно', 'анонимус', 'anonymous', 'anon', 'неизвестный', 'гость']);

export function donorKey(name) {
  return String(name ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .trim()
    .replace(/^@+/, '')
    .replace(/\s+/g, ' ');
}

export const isAnonymous = (name) => ANONYMOUS.has(donorKey(name).replace(/[.!]+$/, ''));

/**
 * @param list    донаты { name, amount, currency, service, at }
 * @param toMoney (amount, currency) → сумма в валюте сбора
 * @returns [{ name, amount, count, services }] по убыванию суммы
 */
export function topDonors(list, toMoney, limit = 5) {
  const people = new Map();
  for (const d of list) {
    if (isAnonymous(d.name)) continue;
    const key = donorKey(d.name);
    const p = people.get(key) || { amount: 0, count: 0, services: [], first: Infinity, spellings: new Map() };
    p.amount += toMoney(Number(d.amount) || 0, d.currency);
    p.count += 1;
    if (!p.services.includes(d.service)) p.services.push(d.service);
    p.first = Math.min(p.first, d.at || 0);
    const spelling = String(d.name).trim().replace(/^@+/, '').replace(/\s+/g, ' ').slice(0, 40);
    const sp = p.spellings.get(spelling) || { n: 0, at: 0 };
    p.spellings.set(spelling, { n: sp.n + 1, at: Math.max(sp.at, d.at || 0) });
    people.set(key, p);
  }
  return [...people.values()]
    .filter((p) => p.amount > 0)
    // При равной сумме выше тот, кто задонатил раньше
    .sort((a, b) => b.amount - a.amount || a.first - b.first)
    .slice(0, limit)
    .map(({ spellings, amount, count, services }) => ({ name: bestSpelling(spellings), amount: Math.round(amount * 100) / 100, count, services }));
}

/** Как показывать имя: самое частое написание, затем аккуратное (с заглавной, не капсом), затем самое свежее */
function bestSpelling(spellings) {
  // «Петя» лучше, чем «ПЕТЯ», а «ПЕТЯ» лучше, чем «петя»
  const capital = (s) => (s[0] === s[0].toLowerCase() ? 0 : s === s.toUpperCase() && s.length > 1 ? 1 : 2);
  return [...spellings.entries()]
    .sort(([a, x], [b, y]) => y.n - x.n || capital(b) - capital(a) || y.at - x.at)[0][0];
}
