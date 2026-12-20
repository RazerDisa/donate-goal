// 26. Шкала опыта как в RPG
DESIGNS.register('xpbar', {
  name: 'Шкала опыта',
  description: 'Шкала опыта как в RPG, на 100% — LEVEL UP!',
  layout: 'column',
  mount(el) {
    const s = SVG.root(el, '0 0 640 110');
    const id = SVG.uid('xp');
    const defs = SVG.el('defs', {}, s);
    const lg = SVG.el('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#b2ff59' }, lg);
    SVG.el('stop', { offset: 1, 'stop-color': '#33691e' }, lg);
    // Значок уровня
    SVG.el('path', { d: 'M50 10 L88 32 L88 76 L50 98 L12 76 L12 32Z', fill: '#311b92', stroke: '#ffd54f', 'stroke-width': 4 }, s);
    SVG.text(s, 50, 50, 'LVL', { 'font-size': 14, fill: '#ffd54f' });
    const lvl = SVG.text(s, 50, 76, '1', { 'font-size': 26 });
    SVG.el('rect', { x: 100, y: 38, width: 530, height: 34, rx: 6, fill: 'rgba(0,0,0,.6)', stroke: '#ffd54f', 'stroke-width': 3 }, s);
    const fill = SVG.el('rect', { x: 104, y: 42, width: 0, height: 26, rx: 4, fill: `url(#${id}g)` }, s);
    for (let i = 1; i < 20; i++) SVG.el('line', { x1: 104 + i * 26.1, x2: 104 + i * 26.1, y1: 42, y2: 68, stroke: 'rgba(0,0,0,.35)', 'stroke-width': 2 }, s);
    SVG.el('rect', { x: 104, y: 42, width: 522, height: 8, rx: 4, fill: '#fff', opacity: 0.18 }, s);
    const xp = SVG.text(s, 367, 62, '', { 'font-size': 15 });
    const up = SVG.text(s, 367, 28, 'LEVEL UP!', { 'font-size': 22, fill: '#ffd54f', class: 'an-blink' });
    return {
      update(p) {
        fill.setAttribute('width', 522 * p);
        xp.textContent = `${Math.round(p * 1000)} / 1000 XP`;
        up.style.display = p >= 1 ? '' : 'none';
        lvl.textContent = p >= 1 ? '2' : '1';
      },
    };
  },
});
