// 20. Сундук с сокровищами
DESIGNS.register('chest', {
  name: 'Сундук сокровищ',
  description: 'Сундук наполняется золотом и камнями, на 100% сияет',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 260 230');
    const rays = SVG.el('g', { opacity: 0 }, s);
    const raysInner = SVG.el('g', { class: 'an-glow' }, rays);
    for (let i = 0; i < 12; i++) {
      SVG.el('path', { d: 'M130 120 L122 0 L138 0Z', fill: '#fff59d', opacity: 0.35, transform: `rotate(${i * 30 - 165} 130 120)` }, raysInner);
    }
    // Крышка (откинута назад)
    SVG.el('path', { d: 'M40 100 L52 40 Q130 10 208 40 L220 100Z', fill: '#6d4c41' }, s);
    SVG.el('path', { d: 'M52 44 Q130 16 208 44', fill: 'none', stroke: '#ffb300', 'stroke-width': 6 }, s);
    SVG.el('rect', { x: 40, y: 96, width: 180, height: 10, fill: '#4e342e' }, s);
    const gold = SVG.el('g', {}, s);
    const rnd = SVG.rand(11);
    const coins = [];
    for (let row = 0; row < 6; row++) {
      for (let i = 0; i < 9 - (row > 3 ? row - 3 : 0); i++) {
        coins.push({ x: 54 + i * 19 + (row % 2) * 9 + (row > 3 ? (row - 3) * 9 : 0), y: 150 - row * 11, gem: rnd() < 0.12, c: ['#e53935', '#43a047', '#1e88e5', '#ab47bc'][Math.floor(rnd() * 4)] });
      }
    }
    const update = SVG.counter(coins.length, (i) => {
      const c = coins[i];
      const g = SVG.el('g', { class: 'cn-brick' }, gold);
      if (c.gem) SVG.el('path', { d: `M${c.x} ${c.y - 8} l8 8 l-8 8 l-8 -8z`, fill: c.c, stroke: '#fff', 'stroke-width': 1 }, g);
      else {
        SVG.el('ellipse', { cx: c.x, cy: c.y, rx: 10, ry: 6, fill: '#ffca28', stroke: '#ff8f00', 'stroke-width': 1.5 }, g);
        SVG.el('ellipse', { cx: c.x - 2, cy: c.y - 1, rx: 4, ry: 2, fill: '#fff8e1', opacity: 0.7 }, g);
      }
      return g;
    });
    // Передняя стенка поверх золота
    SVG.el('rect', { x: 36, y: 150, width: 188, height: 66, rx: 6, fill: '#795548' }, s);
    for (const y of [158, 186]) SVG.el('rect', { x: 36, y, width: 188, height: 5, fill: '#5d4037' }, s);
    for (const x of [36, 214]) SVG.el('rect', { x, y: 150, width: 10, height: 66, fill: '#ffb300' }, s);
    SVG.el('rect', { x: 118, y: 160, width: 24, height: 30, rx: 4, fill: '#ffb300' }, s);
    SVG.el('circle', { cx: 130, cy: 172, r: 4, fill: '#4e342e' }, s);
    return {
      update(p) {
        update(p);
        rays.setAttribute('opacity', p >= 1 ? 1 : 0);
      },
    };
  },
});
