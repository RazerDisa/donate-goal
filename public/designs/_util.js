// Общие помощники для дизайнов. Каждый дизайн регистрируется так:
// DESIGNS.register('id', { name, layout: 'row' | 'column', size: [w, h], mount(el) { return { update(p) {} } } })
window.DESIGNS = {
  list: {},
  register(id, def) { this.list[id] = { id, ...def }; },
};

window.SVG = {
  NS: 'http://www.w3.org/2000/svg',
  el(tag, attrs = {}, parent) {
    const n = document.createElementNS(this.NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  },
  root(container, viewBox) {
    const s = this.el('svg', { viewBox, preserveAspectRatio: 'xMidYMid meet', class: 'dg-svg' });
    container.appendChild(s);
    return s;
  },
  uid(prefix) { return prefix + Math.random().toString(36).slice(2, 8); },
  // Волна: период 100 по X, анимируется CSS-классом .dg-wave
  wavePath(amp = 6, off = 0, width = 500, depth = 400) {
    let d = `M-100 ${off}`;
    for (let x = -100; x < width; x += 100) d += ` q25 ${-amp} 50 0 t50 0`;
    return d + ` L${width} ${depth} L-100 ${depth} Z`;
  },
  lerp(a, b, t) { return a + (b - a) * t; },
  mixColor(c1, c2, t) {
    const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const [a, b] = [p(c1), p(c2)];
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
  },
};

// Жидкость внутри фигуры shapeD: волны, градиент, пузырьки. Возвращает update(p).
SVG.liquid = function (s, shapeD, { top, bottom, light = '#81d4fa', dark = '#0d47a1', bubbles = 8, amp = 5, bubbleColor = 'rgba(255,255,255,.55)' }) {
  const id = SVG.uid('lq');
  const defs = SVG.el('defs', {}, s);
  SVG.el('clipPath', { id: id + 'c' }, defs).appendChild(SVG.el('path', { d: shapeD }));
  const lg = SVG.el('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  SVG.el('stop', { offset: 0, 'stop-color': light }, lg);
  SVG.el('stop', { offset: 1, 'stop-color': dark }, lg);
  const box = SVG.el('g', { 'clip-path': `url(#${id}c)` }, s);
  const level = SVG.el('g', {}, box);
  SVG.el('path', { d: SVG.wavePath(amp - 1), fill: light, opacity: 0.55, class: 'dg-wave dg-wave-slow' }, level);
  SVG.el('path', { d: SVG.wavePath(amp, 4), fill: `url(#${id}g)`, class: 'dg-wave' }, level);
  const bub = SVG.el('g', { class: 'dg-bubbles' }, box);
  const bb = SVG.el('path', { d: shapeD }, s); const r = bb.getBBox(); bb.remove();
  for (let i = 0; i < bubbles; i++) {
    const c = SVG.el('circle', { cx: r.x + r.width * (0.2 + Math.random() * 0.6), cy: bottom - 4, r: 1.5 + Math.random() * 3, fill: bubbleColor }, bub);
    c.style.animationDelay = (Math.random() * 4).toFixed(2) + 's';
    c.style.animationDuration = (2.5 + Math.random() * 3).toFixed(2) + 's';
  }
  return (p) => {
    const y = bottom - p * (bottom - top);
    level.setAttribute('transform', `translate(0 ${p <= 0 ? bottom + 300 : y})`);
    bub.style.setProperty('--rise', -(bottom - 6 - y) + 'px');
    bub.style.display = p > 0.03 ? '' : 'none';
  };
};

// N элементов, появляющихся по мере сбора: make(i) создаёт i-й элемент. Возвращает update(p).
SVG.counter = function (n, make) {
  const nodes = [];
  return (p) => {
    const k = Math.max(0, Math.min(n, Math.floor(p * n + 1e-6)));
    while (nodes.length < k) nodes.push(make(nodes.length));
    while (nodes.length > k) nodes.pop().remove();
    return k;
  };
};

// Случайные числа с зерном: одинаковая «случайная» картинка при каждой загрузке
SVG.rand = function (seed = 1) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
};

// Текст в SVG
SVG.text = function (parent, x, y, str, attrs = {}) {
  const t = SVG.el('text', { x, y, fill: '#fff', 'font-size': 14, 'font-weight': 700, 'text-anchor': 'middle', ...attrs }, parent);
  t.textContent = str;
  return t;
};
