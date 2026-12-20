// 25. Ёлка с гирляндой
DESIGNS.register('xmastree', {
  name: 'Новогодняя ёлка',
  description: 'На ёлке загораются огоньки гирлянды, на 100% — звезда',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 220 290');
    SVG.el('rect', { x: 96, y: 240, width: 28, height: 30, fill: '#6d4c41' }, s);
    SVG.el('path', { d: 'M74 268 H146 L140 286 H80Z', fill: '#c62828' }, s);
    const tiers = [[110, 36, 50, 100], [110, 80, 72, 170], [110, 130, 96, 245]];
    tiers.forEach(([cx, top, half, bottom], i) => {
      SVG.el('path', { d: `M${cx} ${top} L${cx + half} ${bottom} Q${cx} ${bottom + 10} ${cx - half} ${bottom}Z`, fill: ['#388e3c', '#2e7d32', '#1b5e20'][i] }, s);
    });
    // Точки гирлянды: по 5 наклонным линиям, не выходя за края ёлки
    const halfAt = (y) => {
      for (const [, top, half, bottom] of tiers.slice().reverse()) if (y >= top + 8 && y <= bottom) return (half * (y - top)) / (bottom - top);
      return 0;
    };
    const spots = [];
    [[66, 3], [112, 5], [156, 7], [196, 7], [234, 9]].forEach(([y, n]) => {
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const yy = y - 6 + t * 12;
        const half = halfAt(yy) * 0.82;
        spots.push([110 - half + t * half * 2, yy]);
      }
    });
    SVG.el('path', { d: 'M' + spots.map((p) => p.join(' ')).join(' L'), fill: 'none', stroke: 'rgba(255,255,255,.25)', 'stroke-width': 1.5 }, s);
    const colors = ['#ff1744', '#ffea00', '#00e5ff', '#76ff03', '#ff9100', '#d500f9'];
    const update = SVG.counter(spots.length, (i) => {
      const [x, y] = spots[i];
      const g = SVG.el('g', {}, s);
      const c = SVG.el('circle', { cx: x, cy: y, r: 5, fill: colors[i % colors.length], class: 'an-glow' }, g);
      c.style.animationDelay = (i % 4) * 0.4 + 's';
      c.style.filter = `drop-shadow(0 0 4px ${colors[i % colors.length]})`;
      return g;
    });
    const star = SVG.el('path', { d: 'M110 6 L117 26 L138 26 L121 38 L128 58 L110 46 L92 58 L99 38 L82 26 L103 26Z', fill: '#455a64' }, s);
    return {
      update(p) {
        update(p);
        star.setAttribute('fill', p >= 1 ? '#ffd600' : '#455a64');
        star.style.filter = p >= 1 ? 'drop-shadow(0 0 10px #ffd600)' : '';
      },
    };
  },
});
