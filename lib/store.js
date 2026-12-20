import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_STATE = () => ({
  goal: {
    title: 'На новый микрофон',
    target: 50000,
    currency: 'RUB',
    startAt: new Date().toISOString(),
    design: 'jug',
    showTitle: true,
    showAmount: true,
    showPercent: true,
    showBreakdown: false,
    showLastDonation: true,
    textColor: '#ffffff',
    // Топ донатеров: оверлей раз в topInterval секунд перелистывается между полоской и топом
    showTop: true,
    topInterval: 60,
    topScope: 'goal',
  },
  services: {
    donationalerts: {
      enabled: false,
      clientId: '',
      clientSecret: '',
      accessToken: '',
      refreshToken: '',
      expiresAt: 0,
      userName: '',
    },
    donatepay: {
      enabled: false,
      apiKey: '',
      host: 'donatepay.ru',
    },
    donatex: {
      enabled: false,
      token: '',
      // donations — считать донаты с даты начала; goal — брать сумму из активной цели DonateX
      countMode: 'donations',
      userName: '',
      lastGoal: null,
    },
  },
  // Суммы, уже собранные на сервисе до запуска приложения (например, цель на сервисе была начата раньше)
  baselines: { donationalerts: 0, donatepay: 0, donatex: 0 },
  // Дополнительные сборы: { id, title, target, startAt, design, tags: ['#камера'], baselines }
  goals: [],
  // Ручные поступления: { id, amount, note, at, goalId }
  manual: [],
  // Свои дизайны из картинок: { id, name, direction, layout, full, empty, width, height }
  customDesigns: [],
  // Сколько рублей стоит 1 единица валюты
  rates: { RUB: 1, USD: 95, EUR: 103, KZT: 0.19, UAH: 2.3, BYN: 29, BRL: 17, TRY: 2.8, PLN: 24 },
  donations: {},
});

function mergeDeep(base, extra) {
  if (typeof base !== 'object' || base === null || Array.isArray(base)) return extra ?? base;
  const out = { ...base };
  for (const [k, v] of Object.entries(extra || {})) {
    out[k] = typeof v === 'object' && v !== null && !Array.isArray(v) && typeof base[k] === 'object'
      ? mergeDeep(base[k], v)
      : v;
  }
  return out;
}

export class Store {
  constructor(file) {
    this.file = file;
    this.state = DEFAULT_STATE();
    if (fs.existsSync(file)) {
      try {
        this.state = mergeDeep(DEFAULT_STATE(), JSON.parse(fs.readFileSync(file, 'utf8')));
      } catch (e) {
        console.error('[store] Не удалось прочитать', file, e.message);
      }
    }
    this.timer = null;
  }

  save() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 300);
  }

  flush() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    fs.renameSync(tmp, this.file);
  }

  patch(section, data) {
    this.state[section] = mergeDeep(this.state[section], data);
    this.save();
  }

  /** Добавляет донаты, возвращает только новые */
  addDonations(list) {
    const fresh = [];
    for (const d of list) {
      const key = `${d.service}:${d.id}`;
      if (this.state.donations[key]) continue;
      this.state.donations[key] = { ...d, key };
      fresh.push(this.state.donations[key]);
    }
    if (fresh.length) this.save();
    return fresh;
  }

  hasDonation(service, id) {
    return Boolean(this.state.donations[`${service}:${id}`]);
  }
}
