// 8. Колба с зельем
DESIGNS.register('potion', {
  name: 'Волшебное зелье',
  description: 'Круглая колба наполняется светящимся бурлящим зельем',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 220 280');
    const id = SVG.uid('pt');
    const flask = 'M88 22 L132 22 L132 104 A78 78 0 1 1 88 104 Z';
    const defs = SVG.el('defs', {}, s);
    SVG.el('clipPath', { id: id + 'c' }, defs).appendChild(SVG.el('path', { d: flask }));
    const lg = SVG.el('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#e040fb' }, lg);
    SVG.el('stop', { offset: 1, 'stop-color': '#4a148c' }, lg);
    const glow = SVG.el('filter', { id: id + 'f', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    SVG.el('feGaussianBlur', { stdDeviation: 8 }, glow);

    SVG.el('path', { d: flask, fill: 'rgba(255,255,255,.10)' }, s);
    const glowCircle = SVG.el('circle', { cx: 110, cy: 180, r: 60, fill: '#e040fb', filter: `url(#${id}f)`, opacity: 0 }, s);
    const liquid = SVG.el('g', { 'clip-path': `url(#${id}c)` }, s);
    const level = SVG.el('g', {}, liquid);
    SVG.el('path', { d: SVG.wavePath(5), fill: '#f48fb1', opacity: 0.55, class: 'dg-wave dg-wave-slow' }, level);
    SVG.el('path', { d: SVG.wavePath(7, 4), fill: `url(#${id}g)`, class: 'dg-wave' }, level);
    const bubbles = SVG.el('g', { class: 'dg-bubbles' }, liquid);
    for (let i = 0; i < 12; i++) {
      const c = SVG.el('circle', { cx: 50 + Math.random() * 120, cy: 258, r: 2 + Math.random() * 4, fill: 'rgba(255,220,255,.6)' }, bubbles);
      c.style.animationDelay = (Math.random() * 3).toFixed(2) + 's';
      c.style.animationDuration = (2 + Math.random() * 2.5).toFixed(2) + 's';
    }
    SVG.el('path', { d: flask, fill: 'none', stroke: 'rgba(255,255,255,.9)', 'stroke-width': 5, 'stroke-linejoin': 'round' }, s);
    SVG.el('path', { d: 'M62 150 A58 58 0 0 0 66 222', fill: 'none', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 7, 'stroke-linecap': 'round' }, s);
    SVG.el('rect', { x: 82, y: 6, width: 56, height: 22, rx: 6, fill: '#8d6e63', stroke: '#5d4037', 'stroke-width': 3 }, s);
    SVG.el('rect', { x: 80, y: 26, width: 60, height: 8, rx: 4, fill: 'rgba(255,255,255,.85)' }, s);

    const sparkles = SVG.el('g', { opacity: 0 }, s);
    for (let i = 0; i < 6; i++) {
      const sp = SVG.el('path', {
        d: 'M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2z', fill: '#fff59d', class: 'dg-twinkle',
        transform: `translate(${40 + Math.random() * 140} ${20 + Math.random() * 60})`,
      }, sparkles);
      sp.style.animationDelay = (i * 0.3) + 's';
    }
    const TOP = 30, BOT = 262;
    return {
      update(p) {
        const y = BOT - p * (BOT - TOP);
        level.setAttribute('transform', `translate(0 ${p <= 0 ? 300 : y})`);
        bubbles.style.setProperty('--rise', -(BOT - 4 - y) + 'px');
        bubbles.style.display = p > 0.03 ? '' : 'none';
        glowCircle.setAttribute('opacity', 0.15 + p * 0.5);
        sparkles.setAttribute('opacity', p >= 1 ? 1 : 0);
      },
    };
  },
});
