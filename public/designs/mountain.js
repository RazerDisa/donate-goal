// 16. Восхождение на гору
DESIGNS.register('mountain', {
  name: 'Восхождение',
  description: 'Альпинист поднимается по тропе на вершину и ставит флаг',
  layout: 'column',
  mount(el) {
    const s = SVG.root(el, '0 0 640 180');
    const id = SVG.uid('mt');
    const defs = SVG.el('defs', {}, s);
    const lg = SVG.el('linearGradient', { id: id + 'm', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#90a4ae' }, lg);
    SVG.el('stop', { offset: 1, 'stop-color': '#37474f' }, lg);
    for (const [x, y] of [[90, 40], [470, 30]]) {
      const c = SVG.el('g', { class: 'an-swim' }, s);
      for (const [dx, r] of [[0, 14], [16, 18], [34, 13]]) SVG.el('circle', { cx: x + dx, cy: y, r, fill: 'rgba(255,255,255,.5)' }, c);
    }
    SVG.el('path', { d: 'M0 175 L120 95 L190 130 L330 18 L470 120 L540 80 L640 175Z', fill: `url(#${id}m)` }, s);
    SVG.el('path', { d: 'M330 18 L362 44 L348 40 L336 52 L322 42 L306 48Z', fill: '#fff' }, s);
    SVG.el('path', { d: 'M0 175 L640 175', stroke: '#2e7d32', 'stroke-width': 8 }, s);
    const trailD = 'M20 170 L120 150 L90 128 L200 120 L170 98 L270 80 L245 60 L310 46 L330 22';
    SVG.el('path', { d: trailD, fill: 'none', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 3, 'stroke-dasharray': '5 6' }, s);
    const done = SVG.el('path', { d: trailD, fill: 'none', stroke: '#ffd54f', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
    const len = done.getTotalLength();
    done.style.strokeDasharray = `${len} ${len}`;
    const flag = SVG.el('g', { opacity: 0 }, s);
    SVG.el('line', { x1: 330, y1: 22, x2: 330, y2: -4, stroke: '#fff', 'stroke-width': 2.5 }, flag);
    SVG.el('path', { d: 'M330 -4 l24 7 l-24 7z', fill: '#ef5350', class: 'cn-flag-cloth' }, flag);
    const man = SVG.el('g', {}, s);
    const body = SVG.el('g', { class: 'rk-shake' }, man);
    SVG.el('circle', { cx: 0, cy: -20, r: 5, fill: '#ffe0b2' }, body);
    SVG.el('rect', { x: -5, y: -15, width: 10, height: 13, rx: 3, fill: '#e53935' }, body);
    SVG.el('rect', { x: -9, y: -15, width: 5, height: 10, rx: 2, fill: '#1e88e5' }, body);
    SVG.el('path', { d: 'M-3 -2 L-5 6 M3 -2 L5 6', stroke: '#263238', 'stroke-width': 3, 'stroke-linecap': 'round' }, body);
    return {
      update(p) {
        done.style.strokeDashoffset = len * (1 - p);
        const pt = done.getPointAtLength(len * p);
        man.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
        flag.setAttribute('opacity', p >= 1 ? 1 : 0);
      },
    };
  },
});
