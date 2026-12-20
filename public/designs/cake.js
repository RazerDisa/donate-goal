// 15. Торт: ярусы, крем, свечи; на 100% свечи загораются
DESIGNS.register('cake', {
  name: 'Праздничный торт',
  description: 'Торт собирается по ярусам, на 100% загораются свечи',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 220 270');
    SVG.el('ellipse', { cx: 110, cy: 250, rx: 100, ry: 12, fill: '#cfd8dc' }, s);
    SVG.el('ellipse', { cx: 110, cy: 246, rx: 100, ry: 10, fill: '#eceff1' }, s);
    const tiers = [[20, 180, 180, 62, '#8d6e63'], [40, 128, 140, 54, '#f48fb1'], [62, 84, 96, 46, '#fff59d']];
    const parts = [];
    tiers.forEach(([x, y, w, h, c]) => {
      parts.push((g) => {
        SVG.el('rect', { x, y, width: w, height: h, rx: 8, fill: c }, g);
        SVG.el('rect', { x, y: y + h * 0.45, width: w, height: 6, fill: '#fff', opacity: 0.6 }, g);
      });
      parts.push((g) => {
        SVG.el('rect', { x: x - 2, y: y - 4, width: w + 4, height: 12, rx: 6, fill: '#fff' }, g);
        for (let i = x + 6; i < x + w - 6; i += 18) SVG.el('ellipse', { cx: i + 6, cy: y + 10, rx: 4, ry: 7, fill: '#fff' }, g);
      });
    });
    const candleX = [80, 95, 110, 125, 140];
    let flames = [];
    candleX.forEach((x, i) => parts.push((g) => {
      SVG.el('rect', { x: x - 3, y: 56, width: 6, height: 26, rx: 2, fill: ['#4fc3f7', '#ef5350', '#66bb6a', '#ffca28', '#ab47bc'][i] }, g);
      SVG.el('line', { x1: x, y1: 56, x2: x, y2: 51, stroke: '#333', 'stroke-width': 1.5 }, g);
      const f = SVG.el('g', { opacity: 0 }, g);
      SVG.el('path', { d: `M${x} 36 C${x + 6} 44 ${x + 5} 50 ${x} 51 C${x - 5} 50 ${x - 6} 44 ${x} 36Z`, fill: '#ffb300', class: 'an-flicker' }, f);
      flames.push(f);
    }));
    parts.push((g) => {
      SVG.el('circle', { cx: 110, cy: 76, r: 7, fill: '#d32f2f' }, g);
      SVG.el('path', { d: 'M110 70 q4 -10 10 -12', stroke: '#2e7d32', 'stroke-width': 2, fill: 'none' }, g);
    });
    const order = [0, 1, 2, 3, 4, 5, 11, 6, 7, 8, 9, 10];
    const update = SVG.counter(order.length, (i) => {
      const g = SVG.el('g', { class: 'cn-brick' }, s);
      parts[order[i]](g);
      return g;
    });
    return {
      update(p) {
        update(p);
        flames = flames.filter((f) => f.isConnected);
        flames.forEach((f) => f.setAttribute('opacity', p >= 1 ? 1 : 0));
      },
    };
  },
});
