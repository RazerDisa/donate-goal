// 10. Пиксельные сердечки (как полоска здоровья в ретро-игре)
DESIGNS.register('pixel', {
  name: 'Ретро-сердечки',
  description: 'Пиксельная полоска здоровья: сердечки заполняются по половинке',
  layout: 'column',
  mount(el) {
    const s = SVG.root(el, '0 0 560 70');
    s.setAttribute('shape-rendering', 'crispEdges');
    const HEART = [
      '.XX.XX.',
      'XXXXXXX',
      'XXXXXXX',
      '.XXXXX.',
      '..XXX..',
      '...X...',
    ];
    const N = 10, PX = 7, GAP = 6;
    const hearts = [];
    for (let i = 0; i < N; i++) {
      const g = SVG.el('g', { transform: `translate(${8 + i * (7 * PX + GAP)} 10)` }, s);
      const parts = { left: [], right: [] };
      HEART.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch !== 'X') return;
        SVG.el('rect', { x: x * PX, y: y * PX, width: PX, height: PX, fill: '#3b1f2b' }, g);
        const r = SVG.el('rect', { x: x * PX, y: y * PX, width: PX, height: PX, fill: '#ff1744', opacity: 0 }, g);
        (x <= 3 ? parts.left : parts.right).push(r);
      }));
      // Контур и блик
      SVG.el('rect', { x: PX, y: PX, width: PX, height: PX, fill: '#fff', opacity: 0.0, class: 'px-shine' }, g);
      hearts.push({ g, ...parts });
    }
    return {
      update(p) {
        const halves = Math.floor(p * N * 2 + 1e-6);
        hearts.forEach((h, i) => {
          const l = halves >= i * 2 + 1, r = halves >= i * 2 + 2;
          h.left.forEach((n) => n.setAttribute('opacity', l ? 1 : 0));
          h.right.forEach((n) => n.setAttribute('opacity', r ? 1 : 0));
          h.g.querySelector('.px-shine').setAttribute('opacity', l ? 0.8 : 0);
          h.g.classList.toggle('px-beat', r && i === Math.floor(halves / 2) - 1);
        });
      },
    };
  },
});
