// 7. Растение растёт
DESIGNS.register('plant', {
  name: 'Растущий цветок',
  description: 'Росток вытягивается, появляются листья, на 100% распускается цветок',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 220 320');
    const stem = SVG.el('path', {
      d: 'M110 236 C96 200 126 168 108 132 C92 100 122 76 110 48',
      fill: 'none', stroke: '#43a047', 'stroke-width': 7, 'stroke-linecap': 'round',
    }, s);
    const len = stem.getTotalLength();
    stem.style.strokeDasharray = `${len} ${len}`;

    const leaves = [];
    const spots = [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84];
    spots.forEach((t, i) => {
      const pt = stem.getPointAtLength(len * t);
      const side = i % 2 ? 1 : -1;
      const g = SVG.el('g', { transform: `translate(${pt.x} ${pt.y})` }, s);
      const leaf = SVG.el('g', { class: 'pl-leaf' }, g);
      leaf.style.transform = 'scale(0)';
      SVG.el('path', { d: `M0 0 C${side * 14} -16 ${side * 34} -14 ${side * 42} -4 C${side * 30} 8 ${side * 12} 8 0 0z`, fill: i % 2 ? '#66bb6a' : '#4caf50' }, leaf);
      SVG.el('path', { d: `M0 0 Q${side * 20} -6 ${side * 38} -4`, stroke: '#2e7d32', 'stroke-width': 1.5, fill: 'none' }, leaf);
      leaves.push({ t: t + 0.04, leaf, side });
    });

    const top = stem.getPointAtLength(len);
    const flowerWrap = SVG.el('g', { transform: `translate(${top.x} ${top.y})` }, s);
    const flower = SVG.el('g', { class: 'pl-flower' }, flowerWrap);
    flower.style.transform = 'scale(0)';
    const petals = SVG.el('g', { class: 'pl-petals' }, flower);
    for (let i = 0; i < 8; i++) {
      SVG.el('ellipse', { cx: 0, cy: -18, rx: 9, ry: 17, fill: i % 2 ? '#f06292' : '#ec407a', transform: `rotate(${i * 45})` }, petals);
    }
    SVG.el('circle', { r: 11, fill: '#ffca28' }, flower);
    SVG.el('circle', { r: 5, fill: '#ff8f00', cx: -3, cy: -3, opacity: 0.6 }, flower);
    const bud = SVG.el('ellipse', { cx: top.x, cy: top.y, rx: 6, ry: 10, fill: '#ec407a', opacity: 0 }, s);

    // Горшок поверх стебля
    SVG.el('ellipse', { cx: 110, cy: 238, rx: 58, ry: 9, fill: '#5d4037' }, s);
    SVG.el('path', { d: 'M48 236 L172 236 L160 304 Q158 312 150 312 L70 312 Q62 312 60 304z', fill: '#e0763c' }, s);
    SVG.el('rect', { x: 42, y: 226, width: 136, height: 20, rx: 5, fill: '#f08a4b' }, s);
    SVG.el('path', { d: 'M64 256 L72 300', stroke: '#fff', 'stroke-width': 4, opacity: 0.25, 'stroke-linecap': 'round' }, s);

    return {
      update(p) {
        stem.style.strokeDashoffset = len * (1 - Math.max(0.02, p));
        for (const l of leaves) l.leaf.style.transform = `scale(${p >= l.t ? 1 : 0})`;
        bud.setAttribute('opacity', p >= 0.9 && p < 1 ? 1 : 0);
        flower.style.transform = `scale(${p >= 1 ? 1 : 0})`;
      },
    };
  },
});
