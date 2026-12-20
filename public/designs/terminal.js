// 27. Консоль хакера
DESIGNS.register('terminal', {
  name: 'Терминал',
  description: 'Консоль «загружает» сбор: прогресс-бар из символов и мигающий курсор',
  layout: 'column',
  mount(el) {
    const s = SVG.root(el, '0 0 640 160');
    const mono = { 'font-family': 'Consolas, "Courier New", monospace', 'text-anchor': 'start', 'font-weight': 700 };
    SVG.el('rect', { x: 0, y: 0, width: 640, height: 160, rx: 12, fill: '#0b0f14', stroke: '#2e3b4e', 'stroke-width': 2 }, s);
    SVG.el('rect', { x: 0, y: 0, width: 640, height: 26, rx: 12, fill: '#1c2533' }, s);
    ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i) => SVG.el('circle', { cx: 20 + i * 18, cy: 13, r: 6, fill: c }, s));
    SVG.text(s, 320, 18, 'donate-goal — bash', { ...mono, 'text-anchor': 'middle', 'font-size': 12, fill: '#8b9bb4', 'font-weight': 400 });
    SVG.text(s, 16, 54, '$ ./collect --goal', { ...mono, 'font-size': 16, fill: '#8be9fd' });
    const bar = SVG.text(s, 16, 86, '', { ...mono, 'font-size': 18, fill: '#50fa7b' });
    const line3 = SVG.text(s, 16, 118, '', { ...mono, 'font-size': 16, fill: '#f8f8f2' });
    const cursor = SVG.el('rect', { x: 16, y: 128, width: 10, height: 18, fill: '#50fa7b', class: 'an-blink' }, s);
    const msgs = ['подключение к донатам...', 'считаю поддержку чата...', 'почти готово...', '✔ ЦЕЛЬ ДОСТИГНУТА'];
    return {
      update(p) {
        const n = 30, k = Math.round(p * n);
        bar.textContent = `[${'█'.repeat(k)}${'░'.repeat(n - k)}] ${String(Math.floor(p * 100)).padStart(3)}%`;
        line3.textContent = p >= 1 ? msgs[3] : msgs[Math.min(2, Math.floor(p * 3))];
        line3.setAttribute('fill', p >= 1 ? '#50fa7b' : '#f8f8f2');
      },
    };
  },
});
