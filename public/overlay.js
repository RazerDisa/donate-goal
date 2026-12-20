(async () => {
  const params = new URLSearchParams(location.search);
  const forcedDesign = params.get('design');
  const previewP = params.has('preview') ? Math.max(0, Math.min(1, Number(params.get('preview')))) : null;
  const demo = params.has('demo');
  if (params.has('bg')) document.body.classList.add('bg-preview');

  const SYMBOLS = { RUB: '₽', USD: '$', EUR: '€', KZT: '₸', UAH: '₴', BYN: 'Br', TRY: '₺', PLN: 'zł', BRL: 'R$' };
  const $ = (s) => document.querySelector(s);
  const stage = $('#stage'), graphic = $('#graphic');

  let state = null;
  let design = null, designId = null;
  let shownP = 0, shownTotal = 0;
  let anim = null;

  const money = (v) => `${Math.round(v).toLocaleString('ru-RU')} ${SYMBOLS[state?.currency] || state?.currency || ''}`;

  function mountDesign(id) {
    const def = DESIGNS.list[id] || DESIGNS.list.jug;
    const key = def.id + (def.def ? `|${def.def.fullUrl}|${def.def.emptyUrl}|${def.def.direction}|${def.def.layout}` : '');
    if (key === designId) return;
    designId = key;
    graphic.innerHTML = '';
    graphic.style.aspectRatio = '';
    document.body.className = document.body.className.replace(/\bdesign-\S+/g, '').trim();
    document.body.classList.add('design-' + def.id);
    stage.className = 'layout-' + def.layout;
    design = def.mount(graphic);
    const svg = graphic.querySelector('svg');
    if (svg && def.layout === 'row') {
      const vb = svg.viewBox.baseVal;
      graphic.style.aspectRatio = `${vb.width} / ${vb.height}`;
    }
    design.update(shownP);
  }

  function renderText() {
    const o = state.options || {};
    document.documentElement.style.setProperty('--text', o.textColor || '#fff');
    $('#info .title').textContent = state.title;
    $('#info .title').classList.toggle('hidden', o.showTitle === false);
    $('#info .amount').classList.toggle('hidden', o.showAmount === false);
    $('#info .percent').classList.toggle('hidden', o.showPercent === false);
    $('#info .target').textContent = '/ ' + money(state.target);
    const bd = $('#info .breakdown');
    bd.classList.toggle('hidden', !o.showBreakdown || !state.breakdown?.length);
    bd.innerHTML = '';
    for (const b of state.breakdown || []) {
      const s = document.createElement('span');
      s.textContent = `${b.title}: ${money(b.amount)}`;
      bd.appendChild(s);
    }
  }

  function drawFrame(p, total) {
    design?.update(p);
    $('#info .current').textContent = money(total);
    $('#info .percent').textContent = Math.floor((total / state.target) * 100) + '%';
  }

  function animateTo(p, total, duration = 1800) {
    cancelAnimationFrame(anim);
    const fromP = shownP, fromT = shownTotal, t0 = performance.now();
    const step = (now) => {
      const k = Math.max(0, Math.min(1, (now - t0) / duration));
      const e = 1 - Math.pow(1 - k, 3);
      shownP = fromP + (p - fromP) * e;
      shownTotal = fromT + (total - fromT) * e;
      drawFrame(shownP, shownTotal);
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  let toastTimer;
  function toast(d) {
    if (!d || state.options?.showLastDonation === false) return;
    const t = $('#toast');
    t.innerHTML = '';
    t.append(`+${money(d.amount)}`);
    const small = document.createElement('small');
    small.textContent = d.name;
    t.appendChild(small);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
  }

  function confetti() {
    const colors = ['#ff4081', '#7c4dff', '#00e5ff', '#ffd54f', '#69f0ae', '#ff6e40'];
    for (let i = 0; i < 90; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
      c.style.animationDelay = Math.random() * 0.8 + 's';
      c.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 6000);
    }
  }

  const triedCustom = new Set();
  function apply(next, isDonation) {
    const wanted = forcedDesign || next.design;
    if (/^custom-/.test(wanted) && !DESIGNS.list[wanted] && !triedCustom.has(wanted)) {
      triedCustom.add(wanted);
      loadCustomDesigns().then(() => apply(next, isDonation));
      return;
    }
    const wasDone = state ? state.total >= state.target : true;
    state = next;
    mountDesign(forcedDesign || state.design);
    renderText();
    animateTo(state.progress, state.total, isDonation ? 2200 : 900);
    if (isDonation) {
      toast(state.lastDonation);
      graphic.classList.remove('pulse'); void graphic.offsetWidth; graphic.classList.add('pulse');
      if (!wasDone && state.total >= state.target) setTimeout(confetti, 1500);
    }
  }

  await loadCustomDesigns();

  // --- Режим предпросмотра (для панели): без сервера, со статичным прогрессом ---
  if (previewP !== null || demo) {
    const make = (p) => ({
      title: params.get('title') || 'На новый микрофон', target: 50000, currency: 'RUB',
      total: Math.round(p * 50000), progress: p, design: forcedDesign || 'jug',
      options: { showTitle: true, showAmount: true, showPercent: true, showBreakdown: params.has('breakdown'), showLastDonation: true },
      breakdown: [{ title: 'DonationAlerts', amount: p * 25000 }, { title: 'DonatePay', amount: p * 15000 }, { title: 'DonateX', amount: p * 10000 }],
    });
    if (demo) {
      let p = 0;
      apply(make(0));
      setInterval(() => {
        p = p >= 1 ? 0 : Math.min(1, p + 0.1 + Math.random() * 0.1);
        if (p === 0) { shownP = 0; shownTotal = 0; }
        apply(make(p), p > 0);
        if (p > 0) toast({ amount: 500 + Math.round(Math.random() * 4500), name: 'Зритель' });
      }, 2500);
    } else {
      apply(make(previewP));
    }
    return;
  }

  // --- Живой режим ---
  function connect() {
    const es = new EventSource('/events' + (params.get('goal') ? '?goal=' + encodeURIComponent(params.get('goal')) : ''));
    es.addEventListener('state', (e) => apply(JSON.parse(e.data), false));
    es.addEventListener('donation', (e) => apply(JSON.parse(e.data), true));
    // Свои дизайны изменились в панели — перечитываем и перерисовываем
    es.addEventListener('designs', async () => {
      await loadCustomDesigns();
      triedCustom.clear();
      designId = null;
      if (state) apply(state, false);
    });
    es.onerror = () => { es.close(); setTimeout(connect, 3000); };
  }
  connect();
})();
