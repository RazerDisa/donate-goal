// 6. Батарейка заряжается
DESIGNS.register('battery', {
  name: 'Зарядка батареи',
  description: 'Батарея заряжается по делениям: красный → жёлтый → зелёный',
  layout: 'column',
  mount(el) {
    const s = SVG.root(el, '0 0 420 150');
    SVG.el('rect', { x: 12, y: 15, width: 360, height: 120, rx: 22, fill: 'rgba(0,0,0,.45)', stroke: '#fff', 'stroke-width': 6 }, s);
    SVG.el('rect', { x: 374, y: 50, width: 26, height: 50, rx: 8, fill: '#fff' }, s);
    const N = 10, X = 26, Y = 29, W = 34.6, Hh = 92;
    const segs = [];
    for (let i = 0; i < N; i++) {
      SVG.el('rect', { x: X + i * W, y: Y, width: W - 4, height: Hh, rx: 6, fill: 'rgba(255,255,255,.07)' }, s);
      const r = SVG.el('rect', { x: X + i * W, y: Y, width: 0, height: Hh, rx: 6 }, s);
      segs.push(r);
    }
    const bolt = SVG.el('path', {
      d: 'M200 30 L172 80 L194 80 L182 122 L224 66 L200 66 L214 30z',
      fill: '#fff', stroke: '#222', 'stroke-width': 3, 'stroke-linejoin': 'round', class: 'bt-bolt',
    }, s);
    return {
      update(p) {
        const color = p < 0.2 ? '#ef5350' : p < 0.5 ? '#ffca28' : '#66bb6a';
        segs.forEach((r, i) => {
          const f = Math.max(0, Math.min(1, p * N - i));
          r.setAttribute('width', (W - 4) * f);
          r.setAttribute('fill', color);
        });
        bolt.style.opacity = p >= 1 ? 1 : 0.85;
        s.style.filter = `drop-shadow(0 0 10px ${color}66)`;
      },
    };
  },
});
