// 13. Аквариум: с каждым донатом появляется рыбка
DESIGNS.register('aquarium', {
  name: 'Аквариум',
  description: 'В аквариуме появляются новые рыбки, пока не станет полный',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 280 220');
    const rnd = SVG.rand(7);
    SVG.el('rect', { x: 10, y: 24, width: 260, height: 180, rx: 12, fill: '#0277bd', opacity: 0.55 }, s);
    SVG.el('rect', { x: 10, y: 24, width: 260, height: 30, rx: 12, fill: '#4fc3f7', opacity: 0.35 }, s);
    SVG.el('path', { d: 'M10 190 Q70 172 140 186 T270 182 V204 H10Z', fill: '#d7b98e' }, s);
    for (const [x, h, c] of [[40, 70, '#2e7d32'], [58, 50, '#43a047'], [220, 80, '#388e3c'], [238, 55, '#66bb6a']]) {
      SVG.el('path', { d: `M${x} 192 C${x - 10} ${192 - h / 2} ${x + 10} ${192 - h / 1.5} ${x} ${192 - h}`, stroke: c, 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round', class: 'an-sway' }, s);
    }
    const fishLayer = SVG.el('g', {}, s);
    const colors = ['#ff7043', '#ffca28', '#ec407a', '#ab47bc', '#26c6da', '#9ccc65', '#ff8a65', '#ffee58'];
    const spots = Array.from({ length: 14 }, (_, i) => ({ x: 40 + rnd() * 190, y: 50 + rnd() * 120, c: colors[i % colors.length], dir: rnd() > 0.5 ? 1 : -1, k: 0.7 + rnd() * 0.6 }));
    const update = SVG.counter(spots.length, (i) => {
      const f = spots[i];
      const g = SVG.el('g', { transform: `translate(${f.x} ${f.y}) scale(${f.dir * f.k} ${f.k})` }, fishLayer);
      const swim = SVG.el('g', { class: 'an-swim' }, g);
      swim.style.animationDelay = -(i * 1.3) + 's';
      const pop = SVG.el('g', { class: 'an-pop' }, swim);
      SVG.el('path', { d: 'M-14 0 C-8 -10 8 -10 14 0 C8 10 -8 10 -14 0Z', fill: f.c }, pop);
      SVG.el('path', { d: 'M-12 0 L-24 -8 L-24 8Z', fill: f.c }, pop);
      SVG.el('circle', { cx: 7, cy: -2, r: 2.2, fill: '#fff' }, pop);
      SVG.el('circle', { cx: 7.5, cy: -2, r: 1.1, fill: '#000' }, pop);
      return g;
    });
    const bub = SVG.el('g', { class: 'dg-bubbles' }, s);
    bub.style.setProperty('--rise', '-150px');
    for (let i = 0; i < 8; i++) {
      const c = SVG.el('circle', { cx: 80 + rnd() * 140, cy: 190, r: 2 + rnd() * 3, fill: 'none', stroke: 'rgba(255,255,255,.7)', 'stroke-width': 1.2 }, bub);
      c.style.animationDelay = (rnd() * 4).toFixed(2) + 's';
    }
    SVG.el('rect', { x: 10, y: 24, width: 260, height: 180, rx: 12, fill: 'none', stroke: 'rgba(255,255,255,.9)', 'stroke-width': 4 }, s);
    SVG.el('rect', { x: 4, y: 16, width: 272, height: 12, rx: 5, fill: '#37474f' }, s);
    return { update };
  },
});
