// 5. Термометр
DESIGNS.register('thermometer', {
  name: 'Термометр',
  description: 'Столбик нагревается и меняет цвет от синего к красному',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 130 320');
    const TOP = 30, BOT = 252;
    SVG.el('rect', { x: 42, y: 14, width: 46, height: 252, rx: 23, fill: 'rgba(255,255,255,.14)', stroke: 'rgba(255,255,255,.9)', 'stroke-width': 4 }, s);
    SVG.el('circle', { cx: 65, cy: 278, r: 32, fill: 'rgba(255,255,255,.14)', stroke: 'rgba(255,255,255,.9)', 'stroke-width': 4 }, s);
    const col = SVG.el('rect', { x: 55, y: BOT, width: 20, height: 0, rx: 10 }, s);
    const bulb = SVG.el('circle', { cx: 65, cy: 278, r: 23 }, s);
    SVG.el('rect', { x: 55, y: 248, width: 20, height: 20 }, s).setAttribute('class', 'th-neck');
    SVG.el('path', { d: 'M51 40 L51 236', stroke: 'rgba(255,255,255,.45)', 'stroke-width': 4, 'stroke-linecap': 'round' }, s);
    SVG.el('circle', { cx: 55, cy: 268, r: 7, fill: 'rgba(255,255,255,.35)' }, s);
    for (let i = 0; i <= 10; i++) {
      const y = BOT - (BOT - TOP) * (i / 10);
      SVG.el('line', { x1: 92, x2: i % 5 ? 100 : 108, y1: y, y2: y, stroke: '#fff', 'stroke-width': 2, opacity: 0.8 }, s);
      if (i % 5 === 0) {
        const t = SVG.el('text', { x: 112, y: y + 4, fill: '#fff', 'font-size': 11, 'font-weight': 700 }, s);
        t.textContent = i * 10 + '%';
      }
    }
    const neck = s.querySelector('.th-neck');
    return {
      update(p) {
        const color = p < 0.5 ? SVG.mixColor('#29b6f6', '#ffca28', p * 2) : SVG.mixColor('#ffca28', '#e53935', (p - 0.5) * 2);
        const y = BOT - (BOT - TOP) * p;
        col.setAttribute('y', y);
        col.setAttribute('height', BOT - y + 12);
        for (const n of [col, bulb, neck]) n.setAttribute('fill', color);
        s.style.filter = `drop-shadow(0 0 ${4 + p * 10}px ${color}88)`;
      },
    };
  },
});
