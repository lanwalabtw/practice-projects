document.addEventListener('DOMContentLoaded', () => {
  // Мобильное меню
  const burger = document.getElementById('burgerBtn');
  const nav = document.getElementById('mainNav');
  if (burger && nav) {
    burger.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
    });
    nav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => nav.classList.remove('open'));
    });
  }

  // Универсальный инициализатор анимированных баннеров (галерея и интерьерные студии)
  document.querySelectorAll('[data-slider]').forEach((slider) => {
    const slides = Array.from(slider.querySelectorAll('.slide'));
    const dotsWrap = slider.querySelector('.slider-dots');
    const prev = slider.querySelector('.slider-arrow.prev');
    const next = slider.querySelector('.slider-arrow.next');
    if (slides.length <= 1) return;

    let idx = 0;
    let timer = null;

    if (dotsWrap) {
      dotsWrap.innerHTML = slides
        .map((_, i) => `<button class="slider-dot ${i === 0 ? 'active' : ''}" aria-label="Слайд ${i + 1}"></button>`)
        .join('');
    }
    const dots = dotsWrap ? Array.from(dotsWrap.querySelectorAll('.slider-dot')) : [];

    const go = (n) => {
      idx = (n + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('active', i === idx));
      dots.forEach((d, i) => d.classList.toggle('active', i === idx));
    };

    const startAuto = () => {
      stopAuto();
      timer = setInterval(() => go(idx + 1), 5000);
    };
    const stopAuto = () => {
      if (timer) clearInterval(timer);
    };

    dots.forEach((d, i) => d.addEventListener('click', () => { go(i); startAuto(); }));
    if (prev) prev.addEventListener('click', () => { go(idx - 1); startAuto(); });
    if (next) next.addEventListener('click', () => { go(idx + 1); startAuto(); });

    slider.addEventListener('mouseenter', stopAuto);
    slider.addEventListener('mouseleave', startAuto);
    startAuto();
  });
});
