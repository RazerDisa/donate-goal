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
