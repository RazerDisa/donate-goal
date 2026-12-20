// Свои полоски из картинок: «полная» картинка открывается поверх «пустой» по мере сбора.
// Если пустую не загрузили, используется серая затемнённая версия полной.
window.CUSTOM_DIRECTIONS = {
  up: 'Снизу вверх',
  down: 'Сверху вниз',
  right: 'Слева направо',
  left: 'Справа налево',
  center: 'Из центра в стороны',
  radial: 'По кругу (как часы)',
};

// Маска, открывающая долю p картинки в выбранном направлении
function customClip(img, dir, p) {
  const h = ((1 - p) * 100).toFixed(3) + '%';
  const half = ((1 - p) * 50).toFixed(3) + '%';
  img.style.clipPath = '';
  img.style.webkitMaskImage = img.style.maskImage = '';
  switch (dir) {
    case 'down': img.style.clipPath = `inset(0 0 ${h} 0)`; break;
    case 'right': img.style.clipPath = `inset(0 ${h} 0 0)`; break;
    case 'left': img.style.clipPath = `inset(0 0 0 ${h})`; break;
    case 'center': img.style.clipPath = `inset(0 ${half} 0 ${half})`; break;
    case 'radial': {
      const deg = (p * 360).toFixed(2);
      img.style.webkitMaskImage = img.style.maskImage = p >= 1 ? 'none' : `conic-gradient(#000 ${deg}deg, transparent ${deg}deg)`;
      break;
    }
    default: img.style.clipPath = `inset(${h} 0 0 0)`;
  }
}

// def: { id, name, direction, layout: 'auto'|'row'|'column', fullUrl, emptyUrl?, width?, height? }
function mountCustom(def, el) {
  const wrap = document.createElement('div');
  wrap.className = 'cu-wrap';
  const empty = document.createElement('img');
  const full = document.createElement('img');
  empty.className = 'cu-img cu-empty' + (def.emptyUrl ? '' : ' cu-auto-empty');
  full.className = 'cu-img cu-full';
  empty.src = def.emptyUrl || def.fullUrl;
  full.src = def.fullUrl;
  for (const i of [empty, full]) { i.draggable = false; i.alt = ''; }
  wrap.append(empty, full);
  el.appendChild(wrap);
  const setRatio = (w, h) => {
    if (!w || !h) return;
    wrap.style.aspectRatio = `${w} / ${h}`;
    if (el.id === 'graphic' && el.parentElement?.classList.contains('layout-row')) el.style.aspectRatio = `${w} / ${h}`;
  };
  setRatio(def.width, def.height);
  full.addEventListener('load', () => setRatio(full.naturalWidth, full.naturalHeight));
  let last = 0;
  return {
    update(p) {
      last = p;
      customClip(full, def.direction, Math.max(0, Math.min(1, p)));
      wrap.classList.toggle('cu-done', p >= 1);
    },
    get progress() { return last; },
  };
}

function customLayout(def) {
  if (def.layout === 'row' || def.layout === 'column') return def.layout;
  return def.width && def.height && def.width / def.height > 1.6 ? 'column' : 'row';
}

window.registerCustomDesigns = function (list) {
  for (const id of Object.keys(DESIGNS.list)) if (DESIGNS.list[id].custom) delete DESIGNS.list[id];
  for (const def of list || []) {
    DESIGNS.register(def.id, {
      name: def.name || 'Свой дизайн',
      description: `Своя картинка · ${CUSTOM_DIRECTIONS[def.direction] || CUSTOM_DIRECTIONS.up}`,
      layout: customLayout(def),
      custom: true,
      def,
      mount: (el) => mountCustom(def, el),
    });
  }
};

window.loadCustomDesigns = async function () {
  try {
    const res = await fetch('/api/custom-designs', { cache: 'no-store' });
    registerCustomDesigns(await res.json());
  } catch {
    /* без сервера (например, файл открыт напрямую) — только встроенные дизайны */
  }
};
