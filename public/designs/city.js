// 23. Ночной город зажигает окна
DESIGNS.register('city', {
  name: 'Ночной город',
  description: 'В небоскрёбах одно за другим зажигаются окна',
  layout: 'column',
  mount(el) {
    const s = SVG.root(el, '0 0 640 170');
    const rnd = SVG.rand(5);
    SVG.el('rect', { x: 0, y: 0, width: 640, height: 170, rx: 18, fill: '#0d1333', opacity: 0.85 }, s);
    for (let i = 0; i < 30; i++) {
      const st = SVG.el('circle', { cx: rnd() * 640, cy: 6 + rnd() * 60, r: rnd() * 1.4 + 0.3, fill: '#fff', class: 'dg-twinkle' }, s);
      st.style.animationDelay = (rnd() * 3).toFixed(2) + 's';
    }
    const moon = SVG.el('circle', { cx: 590, cy: 34, r: 16, fill: '#fff9c4', opacity: 0.35 }, s);
    const windows = [];
    let x = 10;
    while (x < 620) {
      const w = 40 + Math.floor(rnd() * 30), h = 50 + Math.floor(rnd() * 100);
      SVG.el('rect', { x, y: 170 - h, width: w, height: h, fill: ['#1a237e', '#283593', '#311b92', '#263238'][Math.floor(rnd() * 4)] }, s);
      if (rnd() > 0.6) SVG.el('rect', { x: x + w / 2 - 1, y: 170 - h - 14, width: 2, height: 14, fill: '#90a4ae' }, s);
      for (let wy = 170 - h + 8; wy < 160; wy += 14) {
        for (let wx = x + 6; wx < x + w - 10; wx += 12) {
          windows.push([wx, wy]);
          SVG.el('rect', { x: wx, y: wy, width: 7, height: 8, fill: 'rgba(255,255,255,.08)' }, s);
        }
      }
      x += w + 4;
    }
    // Порядок зажигания окон — вперемешку
    const order = windows.map((w, i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => windows[i]);
    const lit = SVG.el('g', {}, s);
    const update = SVG.counter(order.length, (i) => {
      const [wx, wy] = order[i];
      return SVG.el('rect', { x: wx, y: wy, width: 7, height: 8, fill: rnd() > 0.2 ? '#ffd54f' : '#80deea', class: 'an-pop' }, lit);
    });
    return {
      update(p) {
        update(p);
        moon.setAttribute('opacity', 0.35 + p * 0.65);
      },
    };
  },
});
