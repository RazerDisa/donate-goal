// 1. Неоновая полоса
DESIGNS.register('classic', {
  name: 'Неоновая полоса',
  description: 'Классическая полоса с градиентом, бликом и свечением',
  layout: 'column',
  mount(el) {
    el.innerHTML = `
      <div class="cl-track">
        <div class="cl-fill"><div class="cl-shine"></div></div>
        <div class="cl-tick" style="left:25%"></div>
        <div class="cl-tick" style="left:50%"></div>
        <div class="cl-tick" style="left:75%"></div>
      </div>`;
    const fill = el.querySelector('.cl-fill');
    return {
      update(p) { fill.style.width = (p * 100).toFixed(2) + '%'; },
    };
  },
});
