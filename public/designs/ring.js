// 21. Неоновое кольцо
DESIGNS.register('ring', {
  name: 'Неоновое кольцо',
  description: 'Круговая шкала с градиентом и процентом в центре',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 220 220');
    const id = SVG.uid('rg');
    const defs = SVG.el('defs', {}, s);
    const lg = SVG.el('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#00e5ff' }, lg);
    SVG.el('stop', { offset: 0.5, 'stop-color': '#7c4dff' }, lg);
    SVG.el('stop', { offset: 1, 'stop-color': '#ff4081' }, lg);
    const R = 86, L = 2 * Math.PI * R;
    SVG.el('circle', { cx: 110, cy: 110, r: 100, fill: 'rgba(0,0,0,.45)' }, s);
    SVG.el('circle', { cx: 110, cy: 110, r: R, fill: 'none', stroke: 'rgba(255,255,255,.12)', 'stroke-width': 18 }, s);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      SVG.el('line', { x1: 110 + Math.cos(a) * 64, y1: 110 + Math.sin(a) * 64, x2: 110 + Math.cos(a) * (i % 10 ? 68 : 72), y2: 110 + Math.sin(a) * (i % 10 ? 68 : 72), stroke: 'rgba(255,255,255,.4)', 'stroke-width': 2 }, s);
    }
    const arc = SVG.el('circle', { cx: 110, cy: 110, r: R, fill: 'none', stroke: `url(#${id}g)`, 'stroke-width': 18, 'stroke-linecap': 'round', transform: 'rotate(-90 110 110)', 'stroke-dasharray': `0 ${L}` }, s);
    arc.style.filter = 'drop-shadow(0 0 8px #7c4dff)';
    const pct = SVG.text(s, 110, 124, '0%', { 'font-size': 40, 'font-weight': 800 });
    return {
      update(p) {
        arc.setAttribute('stroke-dasharray', `${Math.max(0.001, L * p)} ${L}`);
        arc.setAttribute('stroke-width', p > 0 ? 18 : 0);
        pct.textContent = Math.floor(p * 100) + '%';
      },
    };
  },
});
