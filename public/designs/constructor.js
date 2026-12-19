// 2. Конструктор: домик собирается по кирпичику
DESIGNS.register('constructor', {
  name: 'Конструктор',
  description: 'Домик из деталей конструктора собирается снизу вверх',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 320 300');
    const W = 26, H = 17, X0 = 30, BASE = 262;
    const bricks = [];
    const wallColors = ['#e53935', '#fdd835', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00acc1'];
    // Стены: 7 рядов по 10 деталей. Дверь и окна — отдельными цветами
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 10; c++) {
        let color = wallColors[(r * 3 + c * 5 + (c % 2) * r) % wallColors.length];
        if (r < 4 && (c === 4 || c === 5)) color = '#8d5524';
        if ((r === 4 || r === 5) && (c === 1 || c === 2 || c === 7 || c === 8)) color = '#81d4fa';
        bricks.push({ x: X0 + c * W, y: BASE - (r + 1) * H, w: W, color });
      }
    }
    // Крыша: 6 рядов, сужается
    for (let r = 0; r < 6; r++) {
      const n = 11 - r * 2;
      for (let c = 0; c < n; c++) {
        bricks.push({ x: X0 - W / 2 + (r + c) * W, y: BASE - (8 + r) * H, w: W, color: r % 2 ? '#c62828' : '#b71c1c' });
      }
    }
    // Плита-основание
    SVG.el('rect', { x: 10, y: BASE, width: 300, height: 14, rx: 3, fill: '#2e7d32' }, s);
    for (let i = 0; i < 18; i++) SVG.el('rect', { x: 16 + i * 16.4, y: BASE - 4, width: 9, height: 5, rx: 1.5, fill: '#388e3c' }, s);

    // Чертёж (контуры будущих деталей)
    const ghost = SVG.el('g', { opacity: 0.25 }, s);
    for (const b of bricks) {
      SVG.el('rect', { x: b.x + 1, y: b.y + 1, width: b.w - 2, height: H - 2, rx: 2, fill: 'none', stroke: '#fff', 'stroke-dasharray': '3 3' }, ghost);
    }
    const layer = SVG.el('g', {}, s);
    const flag = SVG.el('g', { class: 'cn-flag', opacity: 0 }, s);
    const top = bricks[bricks.length - 1];
    const fx = top.x + top.w / 2;
    SVG.el('line', { x1: fx, y1: top.y, x2: fx, y2: top.y - 40, stroke: '#eee', 'stroke-width': 3 }, flag);
    SVG.el('path', { d: `M${fx} ${top.y - 40} l28 8 l-28 8 z`, fill: '#ffeb3b', class: 'cn-flag-cloth' }, flag);

    const nodes = [];
    function makeBrick(b) {
      const g = SVG.el('g', { class: 'cn-brick' }, layer);
      g.style.transformOrigin = `${b.x + b.w / 2}px ${b.y}px`;
      SVG.el('rect', { x: b.x + 0.5, y: b.y + 0.5, width: b.w - 1, height: H - 1, rx: 2, fill: b.color }, g);
      SVG.el('rect', { x: b.x + 0.5, y: b.y + H - 4.5, width: b.w - 1, height: 4, rx: 1.5, fill: '#000', opacity: 0.2 }, g);
      SVG.el('rect', { x: b.x + 2, y: b.y + 2, width: b.w - 4, height: 2, rx: 1, fill: '#fff', opacity: 0.35 }, g);
      for (const k of [0.28, 0.72]) {
        SVG.el('rect', { x: b.x + b.w * k - 4, y: b.y - 3.5, width: 8, height: 4.5, rx: 1.5, fill: b.color }, g);
        SVG.el('rect', { x: b.x + b.w * k - 4, y: b.y - 3.5, width: 8, height: 1.5, rx: 1, fill: '#fff', opacity: 0.4 }, g);
      }
      return g;
    }
    return {
      update(p) {
        const n = Math.max(0, Math.min(bricks.length, Math.floor(p * bricks.length + 1e-6)));
        while (nodes.length < n) nodes.push(makeBrick(bricks[nodes.length]));
        while (nodes.length > n) nodes.pop().remove();
        flag.setAttribute('opacity', p >= 1 ? 1 : 0);
      },
    };
  },
});
