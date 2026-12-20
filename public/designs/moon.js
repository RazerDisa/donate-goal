// 28. Фазы луны: от новолуния к полнолунию
DESIGNS.register('moon', {
  name: 'Фазы луны',
  description: 'Луна растёт от новолуния до полнолуния',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 230 230');
    const C = 115, R = 86;
    const rnd = SVG.rand(4);
    for (let i = 0; i < 22; i++) {
      const st = SVG.el('circle', { cx: rnd() * 230, cy: rnd() * 230, r: rnd() * 1.4 + 0.4, fill: '#fff', class: 'dg-twinkle' }, s);
      st.style.animationDelay = (rnd() * 3).toFixed(2) + 's';
    }
    const halo = SVG.el('circle', { cx: C, cy: C, r: R + 10, fill: '#fff9c4', opacity: 0 }, s);
    halo.style.filter = 'blur(12px)';
    SVG.el('circle', { cx: C, cy: C, r: R, fill: '#263044' }, s);
    const lit = SVG.el('path', { fill: '#fff8e1' }, s);
    const craters = SVG.el('g', { opacity: 0.25 }, s);
    for (const [x, y, r] of [[90, 80, 14], [140, 120, 18], [100, 150, 10], [150, 70, 8], [70, 120, 7]]) {
      SVG.el('circle', { cx: x, cy: y, r, fill: '#000', opacity: 0.35 }, craters);
    }
    SVG.el('circle', { cx: C, cy: C, r: R, fill: 'none', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 2 }, s);
    return {
      update(p) {
        const rx = Math.abs(1 - 2 * p) * R;
        const sweep = p < 0.5 ? 0 : 1;
        lit.setAttribute('d', p <= 0 ? '' : p >= 1
          ? `M${C} ${C - R} A${R} ${R} 0 1 1 ${C} ${C + R} A${R} ${R} 0 1 1 ${C} ${C - R}Z`
          : `M${C} ${C - R} A${R} ${R} 0 0 1 ${C} ${C + R} A${rx} ${R} 0 0 ${sweep} ${C} ${C - R}Z`);
        halo.setAttribute('opacity', p * 0.6);
      },
    };
  },
});
