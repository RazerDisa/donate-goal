// 11. Песочные часы: песок пересыпается вниз
DESIGNS.register('hourglass', {
  name: 'Песочные часы',
  description: 'Песок пересыпается в нижнюю колбу по мере сбора',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 160 270');
    const top = 'M30 22 H130 C130 72 96 104 84 132 H76 C64 104 30 72 30 22Z';
    const bot = 'M76 134 H84 C96 162 130 194 130 246 H30 C30 194 64 162 76 134Z';
    const id = SVG.uid('hg');
    const defs = SVG.el('defs', {}, s);
    SVG.el('clipPath', { id: id + 't' }, defs).appendChild(SVG.el('path', { d: top }));
    SVG.el('clipPath', { id: id + 'b' }, defs).appendChild(SVG.el('path', { d: bot }));
    for (const d of [top, bot]) SVG.el('path', { d, fill: 'rgba(255,255,255,.10)' }, s);
    const sandTop = SVG.el('rect', { x: 0, width: 160, fill: '#f6c453', 'clip-path': `url(#${id}t)` }, s);
    const pile = SVG.el('path', { fill: '#f0b232', 'clip-path': `url(#${id}b)` }, s);
    const stream = SVG.el('line', { x1: 80, x2: 80, y1: 130, y2: 244, stroke: '#f6c453', 'stroke-width': 3, 'stroke-dasharray': '4 5', class: 'an-fall' }, s);
    for (const d of [top, bot]) SVG.el('path', { d, fill: 'none', stroke: 'rgba(255,255,255,.9)', 'stroke-width': 4 }, s);
    SVG.el('path', { d: 'M40 34 C42 60 56 80 66 96', stroke: 'rgba(255,255,255,.45)', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' }, s);
    for (const y of [6, 246]) {
      SVG.el('rect', { x: 14, y, width: 132, height: 18, rx: 6, fill: '#8d5524' }, s);
      SVG.el('rect', { x: 14, y, width: 132, height: 5, rx: 3, fill: '#b5743b' }, s);
    }
    for (const x of [20, 134]) SVG.el('rect', { x, y: 22, width: 6, height: 226, rx: 3, fill: '#6d4019' }, s);
    return {
      update(p) {
        const ty = 40 + p * 92;
        sandTop.setAttribute('y', ty);
        sandTop.setAttribute('height', Math.max(0, 132 - ty));
        const h = p * 92, base = 246;
        pile.setAttribute('d', `M20 ${base} L20 ${base - h * 0.75} Q80 ${base - h * 1.25} 140 ${base - h * 0.75} L140 ${base}Z`);
        stream.style.display = p > 0 && p < 1 ? '' : 'none';
      },
    };
  },
});
