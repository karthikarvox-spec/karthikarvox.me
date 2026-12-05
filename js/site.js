/* Karthikeyan S, "Now presenting": the page behaves like a deck. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---- title card: once a visit, skipped under reduced motion, a click or a key ends it ---- */
  const intro = $('#intro');
  let seen = false;
  try { seen = sessionStorage.getItem('kx-intro') === '1'; } catch (e) {}
  const endIntro = () => { intro.classList.add('is-done'); try { sessionStorage.setItem('kx-intro', '1'); } catch (e) {} };
  if (!intro || seen || reduce) { intro && intro.classList.add('is-done'); }
  else {
    const t = setTimeout(endIntro, 1700);
    const skip = () => { clearTimeout(t); endIntro(); };
    intro.addEventListener('click', skip, { once: true });
    addEventListener('keydown', skip, { once: true });
  }

  /* ---- builds: number each slide's parts so they arrive in order ---- */
  const slides = $$('[data-slide]');
  slides.forEach(s => $$('[data-build]', s).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 8))));
  const builder = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-built'); builder.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  slides.forEach(s => builder.observe(s));
  // the title slide builds at once
  $('#title') && $('#title').classList.add('is-built');

  /* ---- presenter bar: where you are, arrows and keys to move ---- */
  const nowN = $('#now-n'), nowT = $('#now-t'), bar = $('#progress'), top = $('.top');
  const navLinks = $$('.top__nav a');
  let current = 0;
  const setNow = i => {
    current = i;
    const s = slides[i];
    nowN.textContent = String(i + 1).padStart(2, '0');
    nowT.textContent = s.dataset.slide;
    navLinks.forEach(a => { if (a.hash === '#' + s.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };
  const watcher = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) setNow(slides.indexOf(e.target));
  }), { rootMargin: '-45% 0px -50% 0px' });
  slides.forEach(s => watcher.observe(s));
  const go = d => {
    const i = Math.max(0, Math.min(slides.length - 1, current + d));
    slides[i].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  $('#prev').addEventListener('click', () => go(-1));
  $('#next').addEventListener('click', () => go(1));
  addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
  });
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      top.classList.toggle('is-scrolled', scrollY > 24);
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---- the projector: real slides from my decks, one after another ---- */
  const imgs = $$('.screen__img'), count = $('#screen-n'), pause = $('#screen-pause');
  let k = 0, timer = null, paused = reduce;
  const load = img => { if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); } };
  const show = i => {
    imgs[k].classList.remove('is-on');
    k = (i + imgs.length) % imgs.length;
    load(imgs[(k + 1) % imgs.length]);
    imgs[k].classList.add('is-on');
    count.textContent = k + 1;
  };
  const play = () => { stop(); if (!paused) timer = setInterval(() => show(k + 1), 3200); };
  const stop = () => { clearInterval(timer); timer = null; };
  if (imgs.length) {
    load(imgs[1]);
    pause.textContent = paused ? 'Play' : 'Pause';
    pause.setAttribute('aria-pressed', String(paused));
    pause.addEventListener('click', () => {
      paused = !paused; pause.textContent = paused ? 'Play' : 'Pause'; pause.setAttribute('aria-pressed', String(paused));
      paused ? stop() : play();
    });
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : play());
    play();
  }

  /* ---- videos: YouTube loads only when you press play ---- */
  $$('.video').forEach(btn => {
    const title = $('.video__t', btn).textContent;
    btn.setAttribute('aria-label', 'Play video: ' + title);
    btn.addEventListener('click', () => {
      if (btn.querySelector('iframe')) return;
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${btn.dataset.yt}?autoplay=1&rel=0`;
      f.title = title;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      const box = document.createElement('div');
      box.className = 'video is-playing';
      box.append(f);
      btn.replaceWith(box);
      f.focus();
    });
  });

  /* ---- the slide builder: the same parts rebuild into each layout ---- */
  const parts = {
    title: ['b-t', 'b-s', 'b-img'],
    cards: ['b-t', 'b-c1', 'b-c2', 'b-c3'],
    chart: ['b-t', 'b-s', 'b-ch'],
    timeline: ['b-t', 'b-tl', 'b-c1', 'b-c2', 'b-c3'],
    kpi: ['b-t', 'b-c1', 'b-c2', 'b-c3']
  };
  const slide = $('#builder'), btns = $$('.layouts button');
  const lay = id => {
    slide.dataset.layout = id;
    $$('.b', slide).forEach(b => b.classList.toggle('on', parts[id].some(c => b.classList.contains(c))));
    btns.forEach(b => { const on = b.dataset.layout === id; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  };
  if (slide) {
    lay('title');
    btns.forEach(b => b.addEventListener('click', () => { lay(b.dataset.layout); auto = false; }));
    // it cycles by itself while on screen until someone picks a layout
    const order = Object.keys(parts); let auto = !reduce, j = 0, cyc = null;
    new IntersectionObserver(es => es.forEach(e => {
      clearInterval(cyc);
      if (e.isIntersecting && auto) cyc = setInterval(() => { if (!auto) return clearInterval(cyc); j = (j + 1) % order.length; lay(order[j]); }, 2600);
    }), { threshold: .4 }).observe(slide);
  }
})();
