// 19. Воздушный шар надувается
DESIGNS.register('balloon', {
  name: 'Воздушный шар',
  description: 'Шарик надувается всё больше, на 100% взлетает',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 200 290');
    const id = SVG.uid('bl');
    const defs = SVG.el('defs', {}, s);
    const rg = SVG.el('radialGradient', { id: id + 'g', cx: '35%', cy: '30%' }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#ff8a80' }, rg);
    SVG.el('stop', { offset: 1, 'stop-color': '#c62828' }, rg);
    const lift = SVG.el('g', {}, s);
    const floaty = SVG.el('g', { class: 'an-float' }, lift);
    const string = SVG.el('path', { fill: 'none', stroke: '#eceff1', 'stroke-width': 2 }, floaty);
    const ball = SVG.el('g', {}, floaty);
    SVG.el('path', { d: 'M0 -100 C60 -100 70 -30 0 0 C-70 -30 -60 -100 0 -100Z', fill: `url(#${id}g)` }, ball);
    SVG.el('ellipse', { cx: -20, cy: -70, rx: 9, ry: 16, fill: '#fff', opacity: 0.45, transform: 'rotate(-25 -20 -70)' }, ball);
    SVG.el('path', { d: 'M-6 6 L6 6 L0 -2Z', fill: '#b71c1c' }, ball);
    SVG.el('rect', { x: 60, y: 262, width: 80, height: 10, rx: 5, fill: '#8d6e63' }, s);
    const stars = SVG.el('g', { opacity: 0 }, s);
    for (const [x, y] of [[40, 40], [160, 60], [30, 130], [170, 150]]) {
      SVG.el('path', { d: 'M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2z', fill: '#fff59d', class: 'dg-twinkle', transform: `translate(${x} ${y})` }, stars);
    }
    return {
      update(p) {
        const k = 0.25 + p * 0.8;
        const knot = 210;
        ball.setAttribute('transform', `translate(100 ${knot}) scale(${k})`);
        string.setAttribute('d', `M100 ${knot + 6} C110 ${knot + 20} 90 ${knot + 30} 100 266`);
        lift.setAttribute('transform', `translate(0 ${p >= 1 ? -16 : 0})`);
        stars.setAttribute('opacity', p >= 1 ? 1 : 0);
      },
    };
  },
});
