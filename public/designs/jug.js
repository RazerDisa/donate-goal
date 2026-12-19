// 3. Кувшин с водой
DESIGNS.register('jug', {
  name: 'Кувшин с водой',
  description: 'Стеклянный кувшин наполняется водой с волнами и пузырьками',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 220 250');
    const id = SVG.uid('jug');
    const body = 'M60 42 L150 42 L146 62 C178 92 184 152 168 200 C162 222 146 236 105 236 C64 236 48 222 42 200 C26 152 32 92 64 62 Z';
    const defs = SVG.el('defs', {}, s);
    SVG.el('clipPath', { id: id + 'c' }, defs).appendChild(SVG.el('path', { d: body }));
    const lg = SVG.el('linearGradient', { id: id + 'w', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#4fc3f7' }, lg);
    SVG.el('stop', { offset: 1, 'stop-color': '#0d47a1' }, lg);

    // Ручка и носик
    SVG.el('path', { d: 'M150 76 C200 72 206 150 160 170', fill: 'none', stroke: 'rgba(255,255,255,.85)', 'stroke-width': 9, 'stroke-linecap': 'round' }, s);
    SVG.el('path', { d: 'M60 42 L40 30 L50 52', fill: 'rgba(255,255,255,.12)', stroke: 'rgba(255,255,255,.85)', 'stroke-width': 4, 'stroke-linejoin': 'round' }, s);
    SVG.el('path', { d: body, fill: 'rgba(255,255,255,.10)' }, s);

    const water = SVG.el('g', { 'clip-path': `url(#${id}c)` }, s);
    const level = SVG.el('g', {}, water);
    SVG.el('path', { d: SVG.wavePath(5), fill: '#81d4fa', opacity: 0.6, class: 'dg-wave dg-wave-slow' }, level);
    SVG.el('path', { d: SVG.wavePath(6, 4), fill: `url(#${id}w)`, class: 'dg-wave' }, level);
    const bubbles = SVG.el('g', { class: 'dg-bubbles' }, water);
    for (let i = 0; i < 9; i++) {
      const c = SVG.el('circle', { cx: 60 + Math.random() * 100, cy: 232, r: 1.5 + Math.random() * 3, fill: 'rgba(255,255,255,.55)' }, bubbles);
      c.style.animationDelay = (Math.random() * 4).toFixed(2) + 's';
      c.style.animationDuration = (3 + Math.random() * 3).toFixed(2) + 's';
    }

    // Стекло и блики поверх воды
    SVG.el('path', { d: body, fill: 'none', stroke: 'rgba(255,255,255,.9)', 'stroke-width': 5, 'stroke-linejoin': 'round' }, s);
    SVG.el('path', { d: 'M62 90 C50 120 50 170 62 205', fill: 'none', stroke: 'rgba(255,255,255,.45)', 'stroke-width': 6, 'stroke-linecap': 'round' }, s);
    for (let i = 1; i < 4; i++) {
      const y = 234 - i * 47;
      SVG.el('line', { x1: 140, y1: y, x2: 155, y2: y, stroke: 'rgba(255,255,255,.5)', 'stroke-width': 2 }, s);
    }
    const TOP = 46, BOTTOM = 238;
    return {
      update(p) {
        const y = BOTTOM - p * (BOTTOM - TOP);
        level.setAttribute('transform', `translate(0 ${p <= 0 ? 300 : y})`);
        bubbles.style.setProperty('--rise', -(BOTTOM - 6 - y) + 'px');
        bubbles.style.display = p > 0.03 ? '' : 'none';
      },
    };
  },
});
