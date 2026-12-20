// 18. Кружка кофе
DESIGNS.register('coffee', {
  name: 'Кружка кофе',
  description: 'Кружка наполняется кофе, на 100% появляется пенка и пар',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 230 230');
    const mug = 'M36 60 H170 V176 Q170 210 136 210 H70 Q36 210 36 176Z';
    SVG.el('path', { d: 'M168 88 C214 84 214 160 168 160', fill: 'none', stroke: '#eceff1', 'stroke-width': 14 }, s);
    SVG.el('path', { d: mug, fill: 'rgba(255,255,255,.12)' }, s);
    const fill = SVG.liquid(s, mug, { top: 66, bottom: 210, light: '#a1887f', dark: '#3e2723', bubbles: 5, amp: 3 });
    const foam = SVG.el('g', { opacity: 0 }, s);
    SVG.el('ellipse', { cx: 103, cy: 66, rx: 64, ry: 9, fill: '#ffe0b2' }, foam);
    SVG.el('path', { d: 'M88 66 q15 -10 30 0 q-15 8 -30 0z', fill: '#8d6e63' }, foam);
    const steam = SVG.el('g', {}, s);
    for (let i = 0; i < 3; i++) {
      const g = SVG.el('path', { d: `M${78 + i * 25} 48 q-8 -10 0 -20 q8 -10 0 -20`, stroke: 'rgba(255,255,255,.7)', 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round', class: 'an-steam' }, steam);
      g.style.animationDelay = i * 0.8 + 's';
    }
    SVG.el('path', { d: mug, fill: 'none', stroke: '#eceff1', 'stroke-width': 6, 'stroke-linejoin': 'round' }, s);
    SVG.el('rect', { x: 30, y: 54, width: 146, height: 10, rx: 5, fill: '#eceff1' }, s);
    SVG.el('ellipse', { cx: 103, cy: 216, rx: 90, ry: 8, fill: 'rgba(0,0,0,.3)' }, s);
    return {
      update(p) {
        fill(p);
        foam.setAttribute('opacity', p >= 1 ? 1 : 0);
        steam.style.display = p > 0.5 ? '' : 'none';
      },
    };
  },
});
