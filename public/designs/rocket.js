// 4. Ракета летит к планете
DESIGNS.register('rocket', {
  name: 'Полёт ракеты',
  description: 'Ракета летит от Земли к планете, на 100% — посадка с флагом',
  layout: 'column',
  mount(el) {
    const s = SVG.root(el, '0 0 640 150');
    const id = SVG.uid('rk');
    const defs = SVG.el('defs', {}, s);
    const g1 = SVG.el('linearGradient', { id: id + 't' }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#ff9800', 'stop-opacity': 0.1 }, g1);
    SVG.el('stop', { offset: 1, 'stop-color': '#ffeb3b' }, g1);
    const rg = SVG.el('radialGradient', { id: id + 'p', cx: '35%', cy: '35%' }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#e1bee7' }, rg);
    SVG.el('stop', { offset: 1, 'stop-color': '#6a1b9a' }, rg);

    SVG.el('rect', { x: 0, y: 0, width: 640, height: 150, rx: 22, fill: '#0b1026', opacity: 0.85 }, s);
    for (let i = 0; i < 45; i++) {
      const st = SVG.el('circle', { cx: Math.random() * 640, cy: 8 + Math.random() * 134, r: Math.random() * 1.6 + 0.3, fill: '#fff', class: 'dg-twinkle' }, s);
      st.style.animationDelay = (Math.random() * 3).toFixed(2) + 's';
    }
    // Земля
    SVG.el('circle', { cx: 42, cy: 75, r: 34, fill: '#1e88e5' }, s);
    SVG.el('path', { d: 'M22 60 q12 -12 22 -2 q8 8 -4 14 q-12 4 -18 -12z M48 86 q14 -6 20 6 q-6 12 -18 6z', fill: '#43a047' }, s);
    // Планета
    SVG.el('ellipse', { cx: 598, cy: 75, rx: 56, ry: 12, fill: 'none', stroke: '#ce93d8', 'stroke-width': 3, opacity: 0.8 }, s);
    SVG.el('circle', { cx: 598, cy: 75, r: 32, fill: `url(#${id}p)` }, s);
    SVG.el('path', { d: 'M566 80 a32 32 0 0 0 64 -10', fill: 'none', stroke: '#ce93d8', 'stroke-width': 3, opacity: 0.9 }, s);

    const X0 = 86, X1 = 548;
    SVG.el('line', { x1: X0, y1: 75, x2: X1, y2: 75, stroke: 'rgba(255,255,255,.35)', 'stroke-width': 3, 'stroke-dasharray': '6 9', 'stroke-linecap': 'round' }, s);
    const trail = SVG.el('rect', { x: X0, y: 70, height: 10, width: 0, rx: 5, fill: `url(#${id}t)` }, s);
    for (const k of [0.25, 0.5, 0.75]) {
      SVG.el('circle', { cx: X0 + (X1 - X0) * k, cy: 75, r: 4, fill: 'rgba(255,255,255,.5)' }, s);
    }

    const rocket = SVG.el('g', {}, s);
    const shake = SVG.el('g', { class: 'rk-shake' }, rocket);
    const flame = SVG.el('path', { d: 'M-30 -7 Q-52 0 -30 7 Q-38 0 -30 -7z', fill: '#ff9800', class: 'rk-flame' }, shake);
    SVG.el('path', { d: 'M-28 -4 Q-42 0 -28 4z', fill: '#ffeb3b', class: 'rk-flame' }, shake);
    SVG.el('path', { d: 'M-22 -10 L-34 -22 L-14 -12z M-22 10 L-34 22 L-14 12z', fill: '#e53935' }, shake);
    SVG.el('path', { d: 'M-30 -11 L12 -11 Q34 -8 40 0 Q34 8 12 11 L-30 11z', fill: '#eceff1' }, shake);
    SVG.el('path', { d: 'M22 -9.5 Q34 -7 40 0 Q34 7 22 9.5z', fill: '#e53935' }, shake);
    SVG.el('circle', { cx: 6, cy: 0, r: 5.5, fill: '#4fc3f7', stroke: '#90a4ae', 'stroke-width': 2 }, shake);
    SVG.el('rect', { x: -30, y: -11, width: 6, height: 22, fill: '#90a4ae' }, shake);

    const flag = SVG.el('g', { opacity: 0 }, s);
    SVG.el('line', { x1: 598, y1: 43, x2: 598, y2: 16, stroke: '#fff', 'stroke-width': 2.5 }, flag);
    SVG.el('path', { d: 'M598 16 l22 6 l-22 6z', fill: '#ffeb3b', class: 'cn-flag-cloth' }, flag);
    return {
      update(p) {
        const x = X0 + (X1 - X0 - 30) * p;
        trail.setAttribute('width', Math.max(0, x - X0 - 30));
        rocket.setAttribute('transform', `translate(${x + 10} 75)`);
        flame.parentNode.style.opacity = 1;
        flag.setAttribute('opacity', p >= 1 ? 1 : 0);
      },
    };
  },
});
