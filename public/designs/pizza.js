// 14. Пицца собирается по кусочкам
DESIGNS.register('pizza', {
  name: 'Пицца',
  description: 'На тарелке собирается пицца: кусочек за кусочком',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 240 240');
    const C = 120, R = 92, N = 8;
    SVG.el('circle', { cx: C, cy: C, r: 112, fill: '#eceff1' }, s);
    SVG.el('circle', { cx: C, cy: C, r: 100, fill: 'none', stroke: '#cfd8dc', 'stroke-width': 2 }, s);
    SVG.el('circle', { cx: C, cy: C, r: R, fill: 'none', stroke: 'rgba(0,0,0,.18)', 'stroke-width': 2, 'stroke-dasharray': '5 5' }, s);
    const rnd = SVG.rand(3);
    const update = SVG.counter(N, (i) => {
      const a0 = (i / N) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / N) * Math.PI * 2 - Math.PI / 2;
      const pt = (a, r) => `${C + Math.cos(a) * r} ${C + Math.sin(a) * r}`;
      const g = SVG.el('g', { class: 'an-pop' }, s);
      SVG.el('path', { d: `M${C} ${C} L${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)}Z`, fill: '#e0a040', stroke: '#c77d22', 'stroke-width': 1.5 }, g);
      SVG.el('path', { d: `M${C} ${C} L${pt(a0, R - 12)} A${R - 12} ${R - 12} 0 0 1 ${pt(a1, R - 12)}Z`, fill: '#ffd54f' }, g);
      SVG.el('path', { d: `M${C} ${C} L${pt(a0, R - 16)} A${R - 16} ${R - 16} 0 0 1 ${pt(a1, R - 16)}Z`, fill: '#ef5350', opacity: 0.35 }, g);
      for (let k = 0; k < 2; k++) {
        const a = a0 + (a1 - a0) * (0.3 + 0.4 * rnd()), r = 30 + rnd() * 40;
        SVG.el('circle', { cx: C + Math.cos(a) * r, cy: C + Math.sin(a) * r, r: 9, fill: '#c62828' }, g);
        SVG.el('circle', { cx: C + Math.cos(a) * r - 2, cy: C + Math.sin(a) * r - 2, r: 2.5, fill: '#e57373' }, g);
      }
      const a = (a0 + a1) / 2;
      SVG.el('ellipse', { cx: C + Math.cos(a) * 58, cy: C + Math.sin(a) * 58, rx: 4, ry: 7, fill: '#43a047', transform: `rotate(${a * 57} ${C + Math.cos(a) * 58} ${C + Math.sin(a) * 58})` }, g);
      return g;
    });
    return { update };
  },
});
