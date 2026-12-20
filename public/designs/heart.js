// 29. Сердце наполняется
DESIGNS.register('heart', {
  name: 'Сердце',
  description: 'Большое сердце наполняется, на 100% начинает биться',
  layout: 'row',
  mount(el) {
    const s = SVG.root(el, '0 0 230 210');
    const heart = 'M115 196 C40 140 10 100 10 62 C10 30 36 8 66 8 C88 8 106 20 115 40 C124 20 142 8 164 8 C194 8 220 30 220 62 C220 100 190 140 115 196Z';
    const beat = SVG.el('g', {}, s);
    SVG.el('path', { d: heart, fill: 'rgba(255,255,255,.10)' }, beat);
    const fill = SVG.liquid(beat, heart, { top: 10, bottom: 196, light: '#ff80ab', dark: '#c51162', bubbles: 8, bubbleColor: 'rgba(255,230,240,.7)' });
    SVG.el('path', { d: heart, fill: 'none', stroke: '#fff', 'stroke-width': 6, 'stroke-linejoin': 'round' }, beat);
    SVG.el('path', { d: 'M40 50 C40 36 52 26 64 26', stroke: 'rgba(255,255,255,.6)', 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round' }, beat);
    return {
      update(p) {
        fill(p);
        beat.classList.toggle('an-beat', p >= 1);
      },
    };
  },
});
