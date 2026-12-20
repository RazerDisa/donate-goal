// 12. Костёр разгорается
DESIGNS.register('campfire', {
  name: 'Костёр',
  description: 'Огонь разгорается сильнее с каждым донатом, летят искры',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 220 250');
    const id = SVG.uid('cf');
    const defs = SVG.el('defs', {}, s);
    const rg = SVG.el('radialGradient', { id: id + 'g' }, defs);
    SVG.el('stop', { offset: 0, 'stop-color': '#ffb74d', 'stop-opacity': 0.8 }, rg);
    SVG.el('stop', { offset: 1, 'stop-color': '#ff6d00', 'stop-opacity': 0 }, rg);
    const glow = SVG.el('circle', { cx: 110, cy: 190, r: 40, fill: `url(#${id}g)` }, s);
    const flames = SVG.el('g', {}, s);
    const layers = [['#e65100', 1], ['#ff9800', 0.75], ['#ffeb3b', 0.48]];
    for (const [color, k] of layers) {
      const g = SVG.el('g', {}, flames);
      SVG.el('path', { d: `M${-40 * k} 0 C${-46 * k} ${-50 * k} ${-12 * k} ${-60 * k} 0 ${-120 * k} C${14 * k} ${-70 * k} ${46 * k} ${-50 * k} ${40 * k} 0Z`, fill: color, class: 'an-flicker' }, g)
        .style.animationDelay = (k * 0.2) + 's';
    }
    const sparks = SVG.el('g', {}, s);
    for (let i = 0; i < 10; i++) {
      const c = SVG.el('circle', { cx: 85 + Math.random() * 50, cy: 120 + Math.random() * 40, r: 1.5 + Math.random() * 1.5, fill: '#ffcc80', class: 'an-steam' }, sparks);
      c.style.animationDelay = (Math.random() * 3).toFixed(2) + 's';
    }
    // Брёвна и камни
    SVG.el('rect', { x: 40, y: 196, width: 140, height: 18, rx: 9, fill: '#6d4c41', transform: 'rotate(12 110 205)' }, s);
    SVG.el('rect', { x: 40, y: 196, width: 140, height: 18, rx: 9, fill: '#5d4037', transform: 'rotate(-12 110 205)' }, s);
    for (let i = 0; i < 7; i++) SVG.el('ellipse', { cx: 40 + i * 23, cy: 228, rx: 13, ry: 9, fill: i % 2 ? '#78909c' : '#607d8b' }, s);
    return {
      update(p) {
        const k = 0.2 + p * 0.9;
        flames.setAttribute('transform', `translate(110 206) scale(${k})`);
        glow.setAttribute('r', 30 + p * 90);
        sparks.style.display = p > 0.25 ? '' : 'none';
      },
    };
  },
});
