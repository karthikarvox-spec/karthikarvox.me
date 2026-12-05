/* Karthikeyan S, "Now presenting": the page behaves like a deck. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---- Lenis: soft, smooth scrolling, driven by GSAP's ticker so ScrollTrigger stays in step ---- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
    // in-page links glide instead of jumping
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.classList.contains('skip') || a.hasAttribute('data-work') || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = a.getAttribute('href').slice(1);
      const target = id ? document.getElementById(id) : null;
      if (!target && id !== 'top') return;
      e.preventDefault();
      lenis.scrollTo(target || 0);
    });
  }
  const kx = window.kx = { lenis };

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
    if (lenis) lenis.scrollTo(slides[i]);
    else slides[i].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  $('#prev').addEventListener('click', () => go(-1));
  $('#next').addEventListener('click', () => go(1));
  addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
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

  /* ---- the soundtrack: a slow synth loop made in the browser (Web Audio, no audio file). Off until the button is pressed. ---- */
  const soundBtn = $('#sound');
  if (soundBtn && (window.AudioContext || window.webkitAudioContext)) {
    let ac = null, out = null, echo = null, drone = [], tick = 0, next = 0, n = 0, playing = false;
    const ROOTS = [55, 43.65, 65.41, 49]; // A, F, C, G: two bars each
    const SCALE = [1, 1.2, 1.335, 1.5, 1.8, 2, 2.4, 3]; // minor pentatonic above the root
    const LEAD = [0, -1, 3, -1, 5, -1, 3, 4, -1, 2, -1, 5, 6, -1, 4, -1, 0, -1, 3, -1, 5, 7, -1, 4, -1, 2, 3, -1, 6, -1, 5, -1];
    const voice = (type, freq, t, len, vol, cutoff, to) => {
      const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = type; o.frequency.setValueAtTime(freq, t); f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * .3), t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(f); f.connect(g); g.connect(to); o.start(t); o.stop(t + len + .05);
      return o;
    };
    let noise = null;
    const hat = (t, vol) => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7500;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + .05);
      s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + .06);
    };
    const STEP = 60 / 92 / 4; // sixteenth notes at 92 beats a minute
    const schedule = () => {
      while (next < ac.currentTime + .25) {
        const bar = Math.floor(n / 16), s = n % 16, root = ROOTS[Math.floor(bar / 2) % ROOTS.length];
        if (s === 0) drone.forEach((o, k) => o.frequency.setTargetAtTime(root * (k === 2 ? 2 : 1) * (k === 1 ? 1.006 : 1), next, .4));
        if (s % 8 === 0) { const k = voice('sine', 110, next, .32, .5, 600, out); k.frequency.exponentialRampToValueAtTime(42, next + .14); }
        if (s % 4 === 2) hat(next, .05); else if (s % 2 === 1 && bar % 2) hat(next, .018);
        if (s % 4 === 0 || s === 6 || s === 11) voice('sawtooth', root * 2, next, .22, .1, 900, out);
        const note = LEAD[n % LEAD.length];
        if (note >= 0 && bar >= 2) voice(bar % 8 < 4 ? 'triangle' : 'square', root * 4 * SCALE[note], next, .28, bar % 8 < 4 ? .11 : .045, 2600, echo);
        next += STEP; n++;
      }
    };
    const build = () => {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor();
      out = ac.createGain(); out.gain.value = 0; out.connect(comp); comp.connect(ac.destination);
      const delay = ac.createDelay(1), back = ac.createGain(), wet = ac.createGain();
      delay.delayTime.value = STEP * 3; back.gain.value = .42; wet.gain.value = .5;
      echo = ac.createGain(); echo.connect(out); echo.connect(delay); delay.connect(back); back.connect(delay); delay.connect(wet); wet.connect(out);
      // the pad underneath: two detuned saws and an octave, behind a filter that slowly opens and closes
      const padF = ac.createBiquadFilter(), padG = ac.createGain(), lfo = ac.createOscillator(), lfoG = ac.createGain();
      padF.type = 'lowpass'; padF.frequency.value = 420; padF.Q.value = 4; padG.gain.value = .11;
      lfo.frequency.value = .07; lfoG.gain.value = 260; lfo.connect(lfoG); lfoG.connect(padF.frequency); lfo.start();
      drone = ['sawtooth', 'sawtooth', 'sine'].map((type, k) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = 55 * (k === 2 ? 2 : 1); o.connect(padF); o.start(); return o; });
      padF.connect(padG); padG.connect(out);
      noise = ac.createBuffer(1, ac.sampleRate * .1, ac.sampleRate);
      const d = noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    };
    const play = on => {
      if (on && !ac) build();
      if (!ac) return;
      playing = on;
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.title = on ? 'Soundtrack on' : 'Soundtrack';
      clearInterval(tick);
      out.gain.cancelScheduledValues(ac.currentTime);
      if (on) {
        ac.resume(); next = ac.currentTime + .08;
        out.gain.setTargetAtTime(.42, ac.currentTime, .6);
        tick = setInterval(schedule, 60);
      } else {
        out.gain.setTargetAtTime(0, ac.currentTime, .12);
        setTimeout(() => { if (!playing) ac.suspend(); }, 700);
      }
    };
    soundBtn.addEventListener('click', () => play(!playing));
    // quiet when the tab is in the background, and while a video on the page is playing
    let wasOn = false;
    document.addEventListener('visibilitychange', () => { if (document.hidden) { wasOn = playing; play(false); } else if (wasOn) play(true); });
    kx.sound = { pause: () => play(false) };
  } else if (soundBtn) soundBtn.hidden = true;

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
      if (kx.sound) kx.sound.pause(); // the video brings its own sound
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

  /* ---- the projector: a cone of light from the mascot to the slide, and a pool of light on the name that follows the mouse ---- */
  const hero = $('#title'), cone = $('.hero__cone'), bot = $('#mascot'), screenBox = $('.screen'), frameBox = $('.screen__frame'), wallName = $('.hero__name');
  if (hero && cone && bot && frameBox && wallName) {
    // the outline around the mascot's lens and the slide's four corners
    const hull = pts => {
      pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const half = list => { const out = []; for (const p of list) { while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop(); out.push(p); } out.pop(); return out; };
      return half(pts).concat(half(pts.slice().reverse()));
    };
    const draw = () => {
      const h = hero.getBoundingClientRect(), m = bot.getBoundingClientRect(), s = screenBox.getBoundingClientRect();
      const top = s.top - h.top, left = s.left - h.left, fh = s.width * 9 / 16;
      const ax = m.left - h.left + m.width * .5, ay = m.top - h.top + m.height * .42, lens = m.width * .12;
      const corners = [[left, top], [left + s.width, top], [left + s.width, top + fh], [left, top + fh]];
      const shape = hull([[ax - lens, ay - lens], [ax + lens, ay + lens], [ax - lens, ay + lens], [ax + lens, ay - lens], ...corners]);
      hero.style.setProperty('--cone', `polygon(${shape.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`);
      hero.style.setProperty('--ax', ax.toFixed(1) + 'px'); hero.style.setProperty('--ay', ay.toFixed(1) + 'px');
      hero.style.setProperty('--ar', Math.max(...corners.map(p => Math.hypot(p[0] - ax, p[1] - ay))).toFixed(0) + 'px');
      hero.classList.add('has-cone');
    };
    new ResizeObserver(draw).observe(hero);
    addEventListener('load', draw);
    if (!reduce) {
      // the mouse steers the light: the pool on the name, the slide's lean and the shadow it throws
      let tx = .5, ty = .62, x = .5, y = .62, raf = 0;
      const step = () => {
        x += (tx - x) * .08; y += (ty - y) * .08;
        wallName.style.setProperty('--lx', (x * 100).toFixed(2) + '%'); wallName.style.setProperty('--ly', (y * 100).toFixed(2) + '%');
        screenBox.style.setProperty('--sx', ((.5 - x) * -90 + 30).toFixed(1) + 'px'); screenBox.style.setProperty('--sy', ((.5 - y) * 30 - 38).toFixed(1) + 'px');
        frameBox.style.setProperty('--ty', ((x - .5) * 10).toFixed(2) + 'deg'); frameBox.style.setProperty('--tx', ((.5 - y) * 4).toFixed(2) + 'deg');
        raf = Math.abs(tx - x) + Math.abs(ty - y) > .001 ? requestAnimationFrame(step) : 0;
      };
      const aim = (nx, ny) => { tx = nx; ty = ny; if (!raf) raf = requestAnimationFrame(step); };
      hero.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const n = wallName.getBoundingClientRect();
        aim(Math.max(0, Math.min(1, (e.clientX - n.left) / n.width)), Math.max(.1, Math.min(1.2, (e.clientY - n.top) / n.height)));
      });
      hero.addEventListener('pointerleave', () => aim(.5, .62));
    }
  }

  /* ---- the speaker hologram: turns slowly by itself, turns to face the mouse, and pulls its layers apart on hover or tap ---- */
  const holo = $('#holo');
  if (holo) {
    const tilt = $('.holo__tilt', holo);
    let gt = 0;
    const glitch = () => {
      if (reduce) return;
      holo.classList.remove('is-glitching'); void holo.offsetWidth; holo.classList.add('is-glitching');
      clearTimeout(gt); gt = setTimeout(() => holo.classList.remove('is-glitching'), 560);
    };
    let px = 0, py = 0, over = false, rx = -10, ry = -16, raf = 0, on = false;
    const frame = now => {
      raf = requestAnimationFrame(frame);
      const t = now / 1000;
      const wantY = over ? px * 22 : Math.sin(t * 0.42) * 18;
      const wantX = over ? -10 - py * 12 : -10 + Math.sin(t * 0.29) * 2.5;
      rx += (wantX - rx) * 0.07; ry += (wantY - ry) * 0.07;
      tilt.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    };
    if (!reduce) {
      new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting && !on) { on = true; raf = requestAnimationFrame(frame); }
        else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
      })).observe(holo);
      holo.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const r = holo.getBoundingClientRect();
        px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        py = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      });
    }
    holo.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; over = true; holo.classList.add('is-open'); glitch(); });
    holo.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; over = false; holo.classList.remove('is-open'); });
    // a finger cannot hover: a tap opens the layers, the next tap closes them (a scroll that starts here ends in pointercancel, not pointerup)
    holo.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') return; holo.classList.toggle('is-open'); glitch(); });
  }

  /* ---- the mascot: turns its head toward the pointer, reacts when booped (after page-mascot's component) ---- */
  const mascot = $('#mascot');
  // the header shows my face unless at least half the mascot is on screen (below the header)
  const topBar = $('.top');
  if (topBar) {
    if (!mascot) topBar.classList.add('has-face');
    else new IntersectionObserver(es => topBar.classList.toggle('has-face', es[0].intersectionRatio < .5),
      { rootMargin: `-${topBar.offsetHeight}px 0px 0px 0px`, threshold: [0, .5, 1] }).observe(mascot);
  }
  if (mascot) {
    const dirL = $('.mascot__dir', mascot), reactL = $('.mascot__react', mascot), squash = $('.mascot__squash', mascot);
    const DIRS = ['up-left', 'up', 'up-right', 'left', 'center', 'right', 'down-left', 'down', 'down-right'];
    const REACTS = ['blink', 'heart', 'sparkle', 'surprised', 'wink', 'bashful', 'sleepy', 'dizzy', 'delighted'];
    const CLOCK = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right']; // atan2 order, y down
    const SECTOR = Math.PI * 2 / CLOCK.length, HOLD = .12, DEAD = 70;
    const cell = i => `${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%`;
    const look = d => { dirL.style.backgroundPosition = cell(DIRS.indexOf(d)); };
    const react = r => { if (r) reactL.style.backgroundPosition = cell(REACTS.indexOf(r)); mascot.classList.toggle('is-reacting', !!r); };
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let sector = -1, ptr = null, near = true;
      new IntersectionObserver(es => { near = es[0].isIntersecting; }).observe(mascot);
      const aim = () => {
        if (!ptr || !near) return;
        const b = mascot.getBoundingClientRect();
        const dx = ptr.x - (b.left + b.width / 2), dy = ptr.y - (b.top + b.height / 2);
        if (Math.hypot(dx, dy) < DEAD) { sector = -1; look('center'); return; }
        const a = Math.atan2(dy, dx);
        // hold the current direction until the pointer is well past its edge
        if (sector !== -1 && Math.abs(Math.atan2(Math.sin(a - sector * SECTOR), Math.cos(a - sector * SECTOR))) < SECTOR / 2 + HOLD) return;
        sector = (Math.round(a / SECTOR) + CLOCK.length) % CLOCK.length;
        look(CLOCK[sector]);
      };
      addEventListener('pointermove', e => { ptr = { x: e.clientX, y: e.clientY }; aim(); }, { passive: true });
      addEventListener('scroll', aim, { passive: true });
    }
    const PAYOFFS = ['heart', 'sparkle', 'delighted'];
    const SQUASH = [
      { transform: 'scale(1, 1)', easing: 'ease-in' },
      { transform: 'scale(1.10, .86)', offset: .18, easing: 'ease-out' },
      { transform: 'scale(.95, 1.08)', offset: .45, easing: 'ease-in-out' },
      { transform: 'scale(1.03, .97)', offset: .72, easing: 'ease-in-out' },
      { transform: 'scale(1, 1)' }
    ];
    let timers = [];
    const boops = { count: 0, at: 0 };
    mascot.addEventListener('click', () => {
      timers.forEach(clearTimeout); timers = [];
      const later = (ms, r) => timers.push(setTimeout(() => react(r), ms));
      const now = Date.now();
      boops.count = now - boops.at < 1600 ? boops.count + 1 : 1;
      boops.at = now;
      if (boops.count >= 4) { boops.count = 0; react('dizzy'); later(1100, null); }
      else { react('blink'); later(120, PAYOFFS[(boops.count - 1) % PAYOFFS.length]); later(560, null); }
      if (!reduce && squash.animate) squash.animate(SQUASH, { duration: 420, easing: 'linear' });
    });
  }

  /* ---- the exhibition wall: hover or focus opens a panel; a disc follows the pointer ---- */
  const expo = $('.expo'), disc = $('.expo__cursor');
  if (expo) {
    const items = $$('.expo__item', expo);
    const activate = it => items.forEach(x => x.classList.toggle('is-on', x === it));
    items.forEach(it => { it.addEventListener('pointerenter', () => activate(it)); it.addEventListener('focus', () => activate(it)); });
    if (disc && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let x = 0, y = 0, cx = 0, cy = 0, raf = 0, inside = false;
      const loop = () => {
        const ease = reduce ? 1 : .22;
        cx += (x - cx) * ease; cy += (y - cy) * ease;
        disc.style.translate = `${cx.toFixed(1)}px ${cy.toFixed(1)}px`;
        raf = inside && Math.abs(x - cx) + Math.abs(y - cy) > .3 ? requestAnimationFrame(loop) : 0;
      };
      const hide = () => { inside = false; disc.classList.remove('is-on'); expo.classList.remove('has-cursor'); };
      expo.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        x = e.clientX; y = e.clientY;
        if (!inside) { inside = true; cx = x; cy = y; disc.classList.add('is-on'); expo.classList.add('has-cursor'); }
        if (!raf) raf = requestAnimationFrame(loop);
      });
      expo.addEventListener('pointerleave', hide);
      expo.addEventListener('click', hide);
    }
  }

  /* ---- the gallery viewer: every image of a project, here on the page ---- */
  const dlg = $('#viewer'), data = $('#works');
  if (dlg && data && dlg.showModal) {
    const works = JSON.parse(data.textContent);
    const CDN = 'https://mir-s3-cdn-cf.behance.net/project_modules/';
    const fig = $('#viewer-fig'), img = $('#viewer-img'), stage = $('#viewer-stage'), strip = $('#viewer-strip'), hint = $('#viewer-hint');
    const vN = $('#viewer-n'), vOf = $('#viewer-of'), vUnit = $('#viewer-unit'), vT = $('#viewer-t'), vM = $('#viewer-m'), vBe = $('#viewer-be');
    const prevB = $('#viewer-prev'), nextB = $('#viewer-next');
    const big = it => CDN + (it[3] || '1400') + '/' + it[0];
    const thumb = it => new URL('assets/work/' + it[0].split('.')[0] + '.webp', document.baseURI).href;
    const pad = n => String(n).padStart(2, '0');
    let work = null, at = 0, opener = null, pushed = false;

    const animate = cls => {
      if (reduce) return;
      fig.classList.remove('from-next', 'from-prev', 'from-open');
      void fig.offsetWidth;
      fig.classList.add(cls);
    };
    const show = (i, how) => {
      const list = work.img, n = list.length;
      at = (i + n) % n;
      const it = list[at], r = it[1] / it[2], tall = r < .45;
      fig.style.setProperty('--r', r.toFixed(4));
      fig.style.setProperty('--thumb', `url("${thumb(it)}")`);
      stage.classList.toggle('is-tall', tall);
      stage.scrollTop = 0;
      hint.classList.toggle('is-on', tall);
      img.classList.remove('is-in');
      img.alt = `${work.t}, ${work.unit} ${at + 1} of ${n}`;
      img.width = it[1]; img.height = it[2];
      img.src = big(it);
      if (img.complete && img.naturalWidth) img.classList.add('is-in');
      vN.textContent = pad(at + 1);
      vUnit.textContent = ` ${work.unit}s`;
      $$('button', strip).forEach((b, j) => b.setAttribute('aria-current', String(j === at)));
      const cur = strip.children[at];
      if (cur) strip.scrollTo({ left: cur.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2, behavior: reduce || how === 'from-open' ? 'auto' : 'smooth' });
      // fetch the neighbours so the next press is instant
      [at + 1, at - 1].forEach(j => { const nb = list[(j + n) % n]; if (nb) new Image().src = big(nb); });
      if (how) animate(how);
    };
    img.addEventListener('load', () => img.classList.add('is-in'));

    const open = (id, start, from, viaHistory) => {
      const w = works[id];
      if (!w) return;
      work = w; opener = from || null;
      vT.textContent = w.t; vM.textContent = w.m; vBe.href = w.u;
      vOf.textContent = pad(w.img.length);
      prevB.setAttribute('aria-label', `Previous ${w.unit}`);
      nextB.setAttribute('aria-label', `Next ${w.unit}`);
      prevB.hidden = nextB.hidden = w.img.length < 2;
      strip.replaceChildren(...w.img.map((it, j) => {
        const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('img');
        b.type = 'button'; b.setAttribute('aria-label', `${w.unit[0].toUpperCase() + w.unit.slice(1)} ${j + 1}`);
        t.src = thumb(it); t.alt = ''; t.loading = 'lazy'; t.decoding = 'async';
        b.append(t); b.addEventListener('click', () => { if (j !== at) show(j, j > at ? 'from-next' : 'from-prev'); });
        li.append(b); return li;
      }));
      if (!viaHistory) { history.pushState({ work: id }, '', '#work/' + id); pushed = true; }
      document.documentElement.classList.add('is-viewing');
      if (lenis) lenis.stop();
      if (!dlg.open) dlg.showModal();
      show(start || 0, 'from-open');
      $('#viewer-x').focus();
    };
    const close = () => { if (dlg.open) dlg.close(); };
    kx.openWork = (id, start, from) => open(id, start, from);

    dlg.addEventListener('close', () => {
      document.documentElement.classList.remove('is-viewing');
      if (lenis) lenis.start();
      img.removeAttribute('src');
      if (pushed) { pushed = false; history.back(); }
      else if (/^#work\//.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
      if (opener) opener.focus({ preventScroll: true });
    });
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    $('#viewer-x').addEventListener('click', close);
    prevB.addEventListener('click', () => show(at - 1, 'from-prev'));
    nextB.addEventListener('click', () => show(at + 1, 'from-next'));
    dlg.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1, 'from-next'); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1, 'from-prev'); }
      else if (e.key === 'Home') { e.preventDefault(); show(0, 'from-prev'); }
      else if (e.key === 'End') { e.preventDefault(); show(work.img.length - 1, 'from-next'); }
    });
    // a click on the dark around the picture closes it
    stage.addEventListener('click', e => { if (e.target === stage && !stage.classList.contains('is-tall')) close(); });
    stage.addEventListener('scroll', () => { if (stage.scrollTop > 40) hint.classList.remove('is-on'); }, { passive: true });
    // swipe on touch screens
    let sx = 0, sy = 0, touching = false;
    stage.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; touching = true; sx = e.clientX; sy = e.clientY; });
    stage.addEventListener('pointerup', e => {
      if (!touching) return; touching = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) show(at + (dx < 0 ? 1 : -1), dx < 0 ? 'from-next' : 'from-prev');
    });
    stage.addEventListener('pointercancel', () => { touching = false; });

    document.addEventListener('click', e => {
      const a = e.target.closest('[data-work]');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(a.dataset.work, 0, a);
    });
    // the back button closes the viewer; a #work/<id> link opens it
    const fromHash = () => (location.hash.match(/^#work\/(\w+)$/) || [])[1];
    addEventListener('popstate', () => {
      const id = fromHash();
      if (id && works[id]) { if (!dlg.open) open(id, 0, null, true); }
      else if (dlg.open) { pushed = false; dlg.close(); }
    });
    const first = fromHash();
    if (first && works[first]) open(first, 0, $(`[data-work="${first}"]`), true);
  }
})();
