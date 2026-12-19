// 9. Стопки монет
DESIGNS.register('coins', {
  name: 'Стопки монет',
  description: 'С каждым донатом на стол падают монеты и растут стопки',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 320 280');
    const STACKS = 6, PER = 14, CW = 42, CH = 13, STEP = 14.5, X0 = 22, BASE = 258;
    SVG.el('rect', { x: 6, y: BASE + 4, width: 308, height: 12, rx: 6, fill: '#6d4c41' }, s);
    SVG.el('rect', { x: 6, y: BASE + 4, width: 308, height: 4, rx: 2, fill: '#8d6e63' }, s);
    const layer = SVG.el('g', {}, s);
    // Порядок, в котором появляются монеты: стопки растут почти равномерно, но не одинаково
    const heights = [1, 0.75, 0.9, 0.65, 0.85, 0.7].map((k) => Math.round(PER * k));
    const total = heights.reduce((a, b) => a + b, 0);
    const order = [];
    const filled = new Array(STACKS).fill(0);
    while (order.length < total) {
      let best = -1, bestScore = Infinity;
      for (let i = 0; i < STACKS; i++) {
        if (filled[i] >= heights[i]) continue;
        const score = filled[i] / heights[i];
        if (score < bestScore) { bestScore = score; best = i; }
      }
      order.push([best, filled[best]++]);
    }
    const nodes = [];
    function makeCoin([col, row]) {
      const cx = X0 + col * 48 + CW / 2 + (row % 2 ? 1.5 : -1.5);
      const cy = BASE - row * STEP - CH / 2;
      const g = SVG.el('g', { class: 'cn-brick' }, layer);
      g.style.transformOrigin = `${cx}px ${cy}px`;
      SVG.el('path', { d: `M${cx - CW / 2} ${cy} v${CH / 2} a${CW / 2} ${CH / 2.2} 0 0 0 ${CW} 0 v${-CH / 2}z`, fill: '#e6a800' }, g);
      SVG.el('ellipse', { cx, cy, rx: CW / 2, ry: CH / 2.2, fill: '#ffd54f', stroke: '#ffb300', 'stroke-width': 1.5 }, g);
      SVG.el('ellipse', { cx, cy, rx: CW / 3, ry: CH / 3.6, fill: 'none', stroke: '#ffecb3', 'stroke-width': 1.2 }, g);
      return g;
    }
    return {
      update(p) {
        const n = Math.max(0, Math.min(order.length, Math.floor(p * order.length + 1e-6)));
        while (nodes.length < n) nodes.push(makeCoin(order[nodes.length]));
        while (nodes.length > n) nodes.pop().remove();
      },
    };
  },
});
