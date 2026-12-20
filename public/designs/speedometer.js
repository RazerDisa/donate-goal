// 22. Спидометр
DESIGNS.register('speedometer', {
  name: 'Спидометр',
  description: 'Стрелка разгоняется до красной зоны, на 100% — турбо',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 260 190');
    const C = 130, CY = 150, R = 110;
    const pt = (deg, r) => [C + Math.cos((deg * Math.PI) / 180) * r, CY + Math.sin((deg * Math.PI) / 180) * r];
    SVG.el('path', { d: `M${C - 124} ${CY} A124 124 0 0 1 ${C + 124} ${CY} Z`, fill: 'rgba(0,0,0,.55)' }, s);
    const zones = [[180, 252, '#66bb6a'], [252, 306, '#ffca28'], [306, 360, '#ef5350']];
    for (const [a0, a1, c] of zones) {
      const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R);
      SVG.el('path', { d: `M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1}`, fill: 'none', stroke: c, 'stroke-width': 12 }, s);
    }
    for (let i = 0; i <= 20; i++) {
      const a = 180 + i * 9;
      const [x0, y0] = pt(a, R - 12), [x1, y1] = pt(a, R - (i % 5 ? 20 : 28));
      SVG.el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#fff', 'stroke-width': i % 5 ? 2 : 3 }, s);
      if (i % 5 === 0) { const [tx, ty] = pt(a, R - 42); SVG.text(s, tx, ty + 5, String(i * 5), { 'font-size': 13 }); }
    }
    const needle = SVG.el('g', {}, s);
    SVG.el('path', { d: `M${C - 6} ${CY} L${C} ${CY - R + 18} L${C + 6} ${CY}Z`, fill: '#ff1744' }, needle);
    SVG.el('circle', { cx: C, cy: CY, r: 12, fill: '#263238', stroke: '#fff', 'stroke-width': 3 }, s);
    const turbo = SVG.text(s, C, CY - 34, 'TURBO', { 'font-size': 16, fill: '#ff1744', class: 'an-blink' });
    return {
      update(p) {
        needle.setAttribute('transform', `rotate(${-90 + p * 180} ${C} ${CY})`);
        turbo.style.display = p >= 1 ? '' : 'none';
      },
    };
  },
});
