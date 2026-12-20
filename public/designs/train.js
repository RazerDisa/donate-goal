// 17. Поезд загружается и едет к станции
DESIGNS.register('train', {
  name: 'Грузовой поезд',
  description: 'Вагоны наполняются грузом, а поезд едет к станции',
  layout: 'column',
  mount(el) {
    const s = SVG.root(el, '0 0 640 150');
    SVG.el('rect', { x: 0, y: 122, width: 640, height: 6, fill: '#8d6e63' }, s);
    for (let x = 0; x < 640; x += 18) SVG.el('rect', { x, y: 126, width: 10, height: 10, fill: '#5d4037' }, s);
    SVG.el('rect', { x: 0, y: 118, width: 640, height: 4, fill: '#b0bec5' }, s);
    // Станция
    SVG.el('rect', { x: 560, y: 62, width: 72, height: 56, fill: '#ffcc80' }, s);
    SVG.el('path', { d: 'M552 64 L596 36 L640 64Z', fill: '#d84315' }, s);
    SVG.el('rect', { x: 586, y: 86, width: 20, height: 32, fill: '#6d4c41' }, s);
    SVG.text(s, 596, 58, '🏁', { 'font-size': 14 });
    const train = SVG.el('g', {}, s);
    const W = 5;
    const cargo = [];
    for (let i = 0; i < W; i++) {
      const x = -i * 74 - 74;
      SVG.el('rect', { x, y: 74, width: 66, height: 38, rx: 4, fill: ['#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#e53935'][i] }, train);
      SVG.el('rect', { x: x + 66, y: 98, width: 8, height: 4, fill: '#455a64' }, train);
      for (const dx of [14, 52]) SVG.el('circle', { cx: x + dx, cy: 114, r: 8, fill: '#263238', stroke: '#90a4ae', 'stroke-width': 2 }, train);
      cargo.push([x, i]);
    }
    const loco = SVG.el('g', {}, train);
    SVG.el('rect', { x: 0, y: 64, width: 70, height: 48, rx: 5, fill: '#c62828' }, loco);
    SVG.el('rect', { x: 8, y: 44, width: 30, height: 26, rx: 3, fill: '#b71c1c' }, loco);
    SVG.el('rect', { x: 13, y: 50, width: 20, height: 12, rx: 2, fill: '#bbdefb' }, loco);
    SVG.el('rect', { x: 50, y: 46, width: 12, height: 20, fill: '#37474f' }, loco);
    SVG.el('path', { d: 'M70 104 L82 114 L70 114Z', fill: '#ffca28' }, loco);
    for (const dx of [16, 52]) SVG.el('circle', { cx: dx, cy: 112, r: 10, fill: '#263238', stroke: '#90a4ae', 'stroke-width': 2 }, loco);
    const smoke = SVG.el('g', {}, loco);
    for (let i = 0; i < 4; i++) {
      const c = SVG.el('circle', { cx: 56 - i * 6, cy: 40 - i * 4, r: 6 + i * 2, fill: 'rgba(255,255,255,.6)', class: 'an-steam' }, smoke);
      c.style.animationDelay = i * 0.6 + 's';
    }
    const load = SVG.counter(W * 3, (k) => {
      const [x] = cargo[Math.floor(k / 3)];
      const g = SVG.el('g', { class: 'cn-brick' }, train);
      SVG.el('circle', { cx: x + 14 + (k % 3) * 19, cy: 70, r: 9, fill: '#ffd54f', stroke: '#ffb300', 'stroke-width': 2 }, g);
      return g;
    });
    return {
      update(p) {
        load(p);
        train.setAttribute('transform', `translate(${180 + p * 300} 0)`);
      },
    };
  },
});
