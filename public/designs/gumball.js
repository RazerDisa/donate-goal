// 30. Автомат с жвачкой
DESIGNS.register('gumball', {
  name: 'Автомат с жвачкой',
  description: 'Стеклянный шар автомата наполняется разноцветными шариками',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 220 300');
    const C = 110, CY = 112, R = 92;
    const rnd = SVG.rand(21);
    SVG.el('circle', { cx: C, cy: CY, r: R, fill: 'rgba(255,255,255,.12)' }, s);
    // Шарики укладываются рядами снизу вверх внутри круга
    const balls = [];
    const r = 11;
    for (let y = CY + R - r - 4; y > CY - R + r * 2.2; y -= r * 1.75) {
      const half = Math.sqrt(Math.max(0, (R - r - 3) ** 2 - (y - CY) ** 2));
      const row = Math.round((CY + R - y) / (r * 1.75));
      for (let x = C - half + (row % 2 ? r : 0); x <= C + half; x += r * 2.05) balls.push([x + (rnd() - 0.5) * 2, y]);
    }
    const colors = ['#ff5252', '#ffd740', '#40c4ff', '#69f0ae', '#e040fb', '#ff6e40', '#fff'];
    const layer = SVG.el('g', {}, s);
    const update = SVG.counter(balls.length, (i) => {
      const [x, y] = balls[i];
      const g = SVG.el('g', { class: 'cn-brick' }, layer);
      const c = colors[Math.floor(rnd() * colors.length)];
      SVG.el('circle', { cx: x, cy: y, r, fill: c }, g);
      SVG.el('circle', { cx: x - 3.5, cy: y - 3.5, r: 3, fill: '#fff', opacity: 0.6 }, g);
      return g;
    });
    SVG.el('circle', { cx: C, cy: CY, r: R, fill: 'none', stroke: '#fff', 'stroke-width': 5 }, s);
    SVG.el('path', { d: `M${C - 60} ${CY - 50} A70 70 0 0 1 ${C - 20} ${CY - 78}`, stroke: 'rgba(255,255,255,.6)', 'stroke-width': 8, fill: 'none', 'stroke-linecap': 'round' }, s);
    SVG.el('rect', { x: C - 22, y: 14, width: 44, height: 12, rx: 4, fill: '#d32f2f' }, s);
    // Корпус
    SVG.el('path', { d: `M${C - 62} ${CY + 82} H${C + 62} L${C + 74} 290 H${C - 74}Z`, fill: '#d32f2f' }, s);
    SVG.el('rect', { x: C - 74, y: 284, width: 148, height: 10, rx: 4, fill: '#b71c1c' }, s);
    SVG.el('circle', { cx: C, cy: 232, r: 18, fill: '#eceff1', stroke: '#90a4ae', 'stroke-width': 3 }, s);
    SVG.el('rect', { x: C - 4, y: 218, width: 8, height: 28, rx: 3, fill: '#90a4ae', class: 'an-spin' }, s);
    SVG.el('rect', { x: C - 20, y: 258, width: 40, height: 18, rx: 4, fill: '#263238' }, s);
    return { update };
  },
});
