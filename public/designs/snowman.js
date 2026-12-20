// 24. Снеговик лепится по частям
DESIGNS.register('snowman', {
  name: 'Снеговик',
  description: 'Снеговик лепится по частям, на 100% надевает шапку и шарф',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 200 290');
    const rnd = SVG.rand(9);
    const snow = SVG.el('g', {}, s);
    for (let i = 0; i < 18; i++) {
      const f = SVG.el('circle', { cx: rnd() * 200, cy: rnd() * 250, r: 1.5 + rnd() * 2, fill: '#fff', opacity: 0.8, class: 'an-fall' }, snow);
      f.style.animationDuration = (2 + rnd() * 3).toFixed(2) + 's';
      f.style.animationDelay = -(rnd() * 3).toFixed(2) + 's';
    }
    SVG.el('ellipse', { cx: 100, cy: 270, rx: 95, ry: 14, fill: '#e3f2fd' }, s);
    const ball = (cx, cy, r) => (g) => {
      SVG.el('circle', { cx, cy, r, fill: '#fafafa', stroke: '#cfd8dc', 'stroke-width': 2 }, g);
      SVG.el('circle', { cx: cx - r * 0.35, cy: cy - r * 0.35, r: r * 0.3, fill: '#fff' }, g);
    };
    const parts = [
      ball(100, 228, 46),
      ball(100, 160, 34),
      (g) => { for (const y of [146, 162, 178]) SVG.el('circle', { cx: 100, cy: y, r: 4, fill: '#37474f' }, g); },
      ball(100, 106, 26),
      (g) => {
        for (const x of [91, 109]) SVG.el('circle', { cx: x, cy: 100, r: 3.5, fill: '#212121' }, g);
        SVG.el('path', { d: 'M100 108 L128 112 L100 114Z', fill: '#ff7043' }, g);
        SVG.el('path', { d: 'M90 118 Q100 124 110 118', stroke: '#424242', 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round' }, g);
      },
      (g) => {
        SVG.el('path', { d: 'M68 160 L34 132 M34 132 L26 124 M34 132 L24 136', stroke: '#6d4c41', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
        SVG.el('path', { d: 'M132 160 L166 132 M166 132 L174 124 M166 132 L176 136', stroke: '#6d4c41', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
      },
      (g) => {
        SVG.el('path', { d: 'M74 128 Q100 140 126 128 L126 138 Q100 150 74 138Z', fill: '#e53935' }, g);
        SVG.el('path', { d: 'M110 138 L118 170 L106 168 L102 140Z', fill: '#c62828' }, g);
      },
      (g) => {
        SVG.el('rect', { x: 72, y: 80, width: 56, height: 8, rx: 3, fill: '#212121' }, g);
        SVG.el('rect', { x: 80, y: 46, width: 40, height: 36, rx: 4, fill: '#212121' }, g);
        SVG.el('rect', { x: 80, y: 72, width: 40, height: 6, fill: '#e53935' }, g);
      },
    ];
    const update = SVG.counter(parts.length, (i) => {
      const g = SVG.el('g', { class: i % 2 ? 'cn-brick' : 'an-pop' }, s);
      parts[i](g);
      return g;
    });
    return { update };
  },
});
