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
    const t = setTimeout(endIntro, 1000);
    const skip = () => { clearTimeout(t); endIntro(); };
    intro.addEventListener('click', skip, { once: true });
    addEventListener('keydown', skip, { once: true });
  }

  /* ---- builds: number each slide's parts so they arrive in order ---- */
  // a slide marked hidden is out of the deck: the rest are numbered again, on their labels and in the presenter bar
  const slides = $$('[data-slide]').filter(s => !s.hidden);
  slides.forEach((s, i) => { const n = $('.slide-no b', s); if (n) n.textContent = String(i + 1).padStart(2, '0'); });
  { const of = $('.presenter__now span'); if (of) of.textContent = '/ ' + String(slides.length).padStart(2, '0'); }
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
    // the address follows the slide, so a copied link opens on it
    if (settled && !/^#work\//.test(location.hash) && !document.querySelector('dialog[open]')) {
      const want = i ? '#' + s.id : '';
      if (location.hash !== want) history.replaceState(history.state, '', location.pathname + location.search + want);
    }
  };
  // not before the page has gone to the slide its own address names
  let settled = false;
  setTimeout(() => { settled = true; }, 1500);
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

  /* ---- the grid lights, in time with the soundtrack: each zip in the music sends one light along a grid line (down
          or up a column; across a row for the second zip). With the sound off they drift on their own (site.css). ---- */
  const lines = $('.gridlines');
  if (lines && !reduce && lines.animate) {
    kx.onZap = across => {
      const set = [...lines.querySelectorAll(across ? 'b' : 'i')].filter(l => l.offsetParent !== null || getComputedStyle(l).display !== 'none');
      const line = set[Math.floor(Math.random() * set.length)];
      if (!line || document.hidden) return;
      const size = across ? innerWidth : innerHeight, ax = across ? 'X' : 'Y', back = Math.random() < .5;
      const a = `translate${ax}(-150px)`, b = `translate${ax}(${size}px)`;
      try { line.animate([{ transform: back ? b : a }, { transform: back ? a : b }], { duration: across ? 1100 : 800, easing: 'cubic-bezier(.3, 0, .2, 1)', pseudoElement: '::after' }); } catch (e) {}
    };
  }

  /* ---- the soundtrack: a mild techno loop made in the browser: soft kick, round bass, a warm pad and echoing plucks (Web Audio, no audio file). Browsers allow sound only
     after a click, tap or key, so it starts at the visitor's first one, unless they switched it off on an earlier visit. ---- */
  const soundBtn = $('#sound');
  if (soundBtn && (window.AudioContext || window.webkitAudioContext)) {
    let ac = null, out = null, echo = null, grit = null, pad = null, padOsc = [], noise = null, tick = 0, next = 0, n = 0, playing = false;
    const STEP = 60 / 94 / 4; // sixteenth notes at 94 beats a minute
    const ROOTS = [36.71, 36.71, 29.14, 32.7]; // D, D, B flat, C: two bars each
    const semi = s => Math.pow(2, s / 12);
    const BASS = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 3, 0, 12, 10]; // the running bass line, in semitones above the root
    const ARP = [12, 19, 15, 24, 19, 15, 22, 19]; // high plucks
    const LEAD = [[0, 0, 6], [6, 3, 2], [8, 7, 6], [16, 5, 4], [20, 3, 2], [22, 2, 8], [32, 0, 4], [36, 7, 4], [40, 10, 6], [48, 8, 4], [52, 7, 10]]; // [step in a 4-bar phrase, semitone, length in steps]
    const voice = (type, freq, t, len, vol, cutoff, to, q) => {
      const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      f.type = 'lowpass'; f.Q.value = q || 1; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(Math.max(90, cutoff * .25), t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(f); f.connect(g); g.connect(to); o.start(t); o.stop(t + len + .05);
      return o;
    };
    const hiss = (t, len, vol, type, freq, to) => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 1.2 : .7;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(f); f.connect(g); g.connect(to || out); s.start(t); s.stop(t + len + .02);
    };
    const schedule = () => {
      while (next < ac.currentTime + .25) {
        const bar = Math.floor(n / 16), s = n % 16, root = ROOTS[Math.floor(bar / 2) % ROOTS.length], part = Math.floor(bar / 4) % 4;
        if (s === 0) padOsc.forEach((o, k) => o.frequency.setTargetAtTime(root * 4 * [1, 1.007, 1.498, 2.004][k], next, .25));
        // kick on every beat, and the pad ducks under it (the pumping of the genre)
        if (s % 4 === 0) {
          if (kx.onKick) setTimeout(kx.onKick, Math.max(0, (next - ac.currentTime) * 1000));
          const k = voice('sine', 105, next, .26, .5, 500, out); k.frequency.exponentialRampToValueAtTime(44, next + .12);
          pad.gain.cancelScheduledValues(next); pad.gain.setValueAtTime(.04, next); pad.gain.linearRampToValueAtTime(.075, next + STEP * 3.4);
        }
        // an electric zip at the top of each bar (and a second one half-way through every other bar): a light runs down
        // a grid line at the same moment (kx.onZap, below)
        if (s === 0 || (s === 8 && bar % 2 === 1)) {
          const across = s === 8, z = voice('sawtooth', across ? 2640 : 1760, next, .16, .035, 6000, echo, 5);
          z.frequency.exponentialRampToValueAtTime(across ? 660 : 330, next + .14);
          if (kx.onZap) setTimeout(kx.onZap, Math.max(0, (next - ac.currentTime) * 1000), across);
        }
        // a soft clap on beats two and four, and a light hat between the beats
        if (s === 4 || s === 12) hiss(next, .11, .07, 'bandpass', 1500, echo);
        if (s % 4 === 2) hiss(next, .05, .035, 'highpass', 8500);
        // the bass: a round note on every other sixteenth, its filter opening and closing gently over eight bars
        const open = 240 + 420 * (.5 - .5 * Math.cos((n / 128) * Math.PI * 2));
        if (s % 2 === 0) voice('triangle', root * 2 * semi(BASS[s]), next, STEP * 1.8, .3, open * 2, grit, 2);
        if (part !== 0 && s % 2 === 0) voice('triangle', root * 8 * semi(ARP[(n / 2) % ARP.length]), next, .2, .07, 2400, echo, 1);
        if (part >= 2) {
          const p = n % 64;
          LEAD.forEach(([at, st, len]) => { if (at === p) { const o = voice('sine', root * 8 * semi(st), next, STEP * len, .075, 2000, echo, 1); o.frequency.setValueAtTime(root * 8 * semi(st - 2), next); o.frequency.exponentialRampToValueAtTime(root * 8 * semi(st), next + .07); } });
        }
        // a rising sweep into each new four-bar part
        if (s === 0 && bar % 4 === 3) { const sw = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); sw.buffer = noise; sw.loop = true; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(400, next); f.frequency.exponentialRampToValueAtTime(7000, next + STEP * 16); g.gain.setValueAtTime(0.0001, next); g.gain.exponentialRampToValueAtTime(.03, next + STEP * 15); g.gain.linearRampToValueAtTime(0, next + STEP * 16); sw.connect(f); f.connect(g); g.connect(out); sw.start(next); sw.stop(next + STEP * 16.1); }
        next += STEP; n++;
      }
    };
    const build = () => {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 5;
      out = ac.createGain(); out.gain.value = 0; out.connect(comp); comp.connect(ac.destination);
      const delay = ac.createDelay(1), back = ac.createGain(), wet = ac.createGain();
      delay.delayTime.value = STEP * 3; back.gain.value = .46; wet.gain.value = .55;
      echo = ac.createGain(); echo.connect(out); echo.connect(delay); delay.connect(back); back.connect(delay); delay.connect(wet); wet.connect(out);
      // a touch of warmth on the bass: a very gentle clipper
      grit = ac.createWaveShaper();
      const curve = new Float32Array(1024); for (let k = 0; k < 1024; k++) { const x = (k / 512) - 1; curve[k] = Math.tanh(x * 1.2); }
      grit.curve = curve; grit.oversample = '2x';
      const gritG = ac.createGain(); gritG.gain.value = .5; grit.connect(gritG); gritG.connect(out);
      // the pad: four detuned saws, a fifth among them, pumping under the kick
      const padF = ac.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 800; padF.Q.value = .7;
      pad = ac.createGain(); pad.gain.value = .07;
      padOsc = [0, 1, 2, 3].map(() => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 146.8; o.connect(padF); o.start(); return o; });
      padF.connect(pad); pad.connect(out);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    };
    const play = on => {
      if (on && !ac) build();
      if (!ac) return;
      playing = on;
      document.documentElement.classList.toggle('is-music', on); // the grid lights then follow the beat
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.title = on ? 'Soundtrack on' : 'Soundtrack off';
      clearInterval(tick);
      out.gain.cancelScheduledValues(ac.currentTime);
      if (on) {
        ac.resume(); next = ac.currentTime + .08;
        out.gain.setTargetAtTime(.3, ac.currentTime, 1.2);
        tick = setInterval(schedule, 60);
      } else {
        out.gain.setTargetAtTime(0, ac.currentTime, .12);
        setTimeout(() => { if (!playing) ac.suspend(); }, 700);
      }
    };
    const remember = v => { try { localStorage.setItem('kx-sound', v); } catch (e) {} };
    let wanted = false;
    try { wanted = localStorage.getItem('kx-sound') === 'on'; } catch (e) {}
    soundBtn.addEventListener('click', () => { play(!playing); remember(playing ? 'on' : 'off'); });
    // off until asked for; once switched on it comes back on later visits, with the first click, tap or key
    if (wanted) {
      // browsers that already trust the site let it start with the page; the others wait for the first press
      try { build(); const go = () => { if (ac.state === 'running' && !playing && !document.hidden) play(true); }; go(); setTimeout(go, 400); } catch (e) {}
      const kinds = ['pointerdown', 'mousedown', 'click', 'keydown', 'touchstart', 'touchend'];
      const first = e => {
        if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab')) return;
        kinds.forEach(k => removeEventListener(k, first, true));
        if (!playing && !(e.target.closest && e.target.closest('#sound'))) play(true);
      };
      kinds.forEach(k => addEventListener(k, first, true));
    }
    // quiet when the tab is in the background, and while a video on the page is playing
    let wasOn = false;
    document.addEventListener('visibilitychange', () => { if (document.hidden) { wasOn = playing; play(false); } else if (wasOn) play(true); });
    kx.sound = { pause: () => play(false) };
  } else if (soundBtn) soundBtn.hidden = true;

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

  /* ---- the name: it is drawn as lines with the mascot standing between the letters; then its O switches on and
     beats with the soundtrack, and the mascot nods along. The mouse steers the pool of light on the letters. ---- */
  const hero = $('#title'), bot = $('#mascot'), wallName = $('.hero__name'), lens = $('.hero__lens');
  if (hero && wallName && lens) {
    const letters = $$('.hero__letters i');
    // the name on an airport departure board. Every letter is a 5 by 7 block of lamps; a plane crosses the board and
    // the lamps switch on in its wake (site.css, .is-led). Without JavaScript the plain letters stay.
    {
      const FONT = { K: '10001100101010011000101001001010001', A: '01110100011000111111100011000110001', R: '11110100011000111110101001001010001', V: '10001100011000110001100010101000100', O: '01110100011000110001100011000101110', X: '10001100010101000100010101000110001', T: '11111001000010000100001000010000100', H: '10001100011000111111100011000110001', N: '10001110011010110011100011000110001', Y: '10001100010101000100001000010000100', U: '10001100011000110001100011000101110', '.': '00000000000000000000000000110001100' };
      wallName.classList.add('is-led');
      document.documentElement.classList.add('led'); // the buttons take the board look too (site.css)
      // the closing "Thank you." on the same board, two rows; the words stay in the page for screen readers
      const bye = $('.thanks__big');
      if (bye) {
        let k = 0;
        const row = w => '<span class="led-row" aria-hidden="true">' + [...w].map(ch => `<i style="--k:${k++}">${[...FONT[ch]].map((c, n) => `<s${c === '1' ? ' class="on"' : ''} style="--c:${n % 5}"></s>`).join('')}</i>`).join('') + '</span>';
        bye.classList.add('is-led');
        bye.innerHTML = '<span class="sr-only">Thank you.</span>' + row('THANK') + row('YOU.');
      }
      // --g counts lamp columns across the whole name (with room for the mascot after KAR), so the lamps can switch
      // on from left to right just behind the plane that flies across the board
      letters.forEach((l, n) => {
        const map = FONT[l.textContent.trim().toUpperCase()];
        if (map) l.innerHTML = [...map].map((c, k) => `<s${c === '1' ? ' class="on"' : ''} style="--g:${n * 6 + (n > 2 ? 9 : 0) + k % 5}"></s>`).join('');
      });
      const row = wallName.querySelector('.hero__letters');
      if (!reduce) row.insertAdjacentHTML('beforeend', '<span class="led-plane" aria-hidden="true"><svg viewBox="0 0 30 22"><path d="M0 9h8L4 0h4l9 9h9c2 0 4 1 4 2s-2 2-4 2h-9l-9 9H4l4-9H0l-3-2z"/></svg></span>');
      // under the name, a line that is typed, held and typed over, with the board's block cursor
      row.insertAdjacentHTML('beforeend', '<span class="led-line" aria-hidden="true">A Karthikeyan <b>deck</b><span class="led-cursor"></span></span>');
      if (!reduce) {
        const word = row.querySelector('.led-line b'), WORDS = ['deck', 'brand', 'system', 'pitch', 'story'];
        const wait = ms => new Promise(r => setTimeout(r, ms));
        word.textContent = '';
        (async () => {
          while (!hero.classList.contains('is-lit')) await wait(200);
          for (let w = 0; ; w = (w + 1) % WORDS.length) {
            for (let k = 1; k <= WORDS[w].length; k++) { word.textContent = WORDS[w].slice(0, k); await wait(90); }
            await wait(1700);
            for (let k = WORDS[w].length - 1; k >= 0; k--) { word.textContent = WORDS[w].slice(0, k); await wait(45); }
            await wait(350);
          }
        })();
      }
    }
    let lensAt = [.5, .5];
    const draw = () => {
      // layout boxes, so letters still flying in are measured where they will land
      const box = wallName.querySelector('.hero__letters');
      // offsets are measured from the hero, which is the positioned ancestor of the name and of its row of letters
      letters.forEach(l => { l.style.setProperty('--ox', (box.offsetLeft - wallName.offsetLeft + l.offsetLeft) + 'px'); l.style.setProperty('--oy', (box.offsetTop - wallName.offsetTop + l.offsetTop) + 'px'); });
      const lx = box.offsetLeft + lens.offsetLeft + lens.offsetWidth / 2, ly = box.offsetTop + lens.offsetTop + lens.offsetHeight * .5, lr = lens.offsetWidth * .12;
      lensAt = [(lx - wallName.offsetLeft) / wallName.offsetWidth, (ly - wallName.offsetTop) / wallName.offsetHeight];
      if (!steering) rest();
    };
    // the pool of light on the name, in pixels from the name's corner
    let steering = false;
    const light = (x, y) => { wallName.style.setProperty('--lxp', (x * wallName.offsetWidth).toFixed(1) + 'px'); wallName.style.setProperty('--lyp', (y * wallName.offsetHeight).toFixed(1) + 'px'); };
    const rest = () => light(lensAt[0], lensAt[1]);
    new ResizeObserver(draw).observe(hero);
    addEventListener('load', draw);
    document.fonts && document.fonts.ready.then(draw);
    // the show: wait for the title card, build the name, then switch the lens on
    const intro = $('#intro');
    // the drawing: every letter is traced as a line, K to X, the way you would draw it with a pen; when a tracing closes,
    // the real letter takes its place. One SVG lies over the name and is taken away at the end.
    const assemble = () => {
      const NS = 'http://www.w3.org/2000/svg', hr = hero.getBoundingClientRect();
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'hero__trace'); svg.setAttribute('viewBox', `0 0 ${hr.width} ${hr.height}`); svg.setAttribute('aria-hidden', 'true');
      const DRAW = 850, GAP = 170, T0 = 150, probe = document.createElement('canvas').getContext('2d');
      letters.forEach((l, j) => {
        const r = l.getBoundingClientRect(), cs = getComputedStyle(l), fs = parseFloat(cs.fontSize), ch = l.textContent.toUpperCase();
        probe.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
        const m = probe.measureText(ch), asc = m.fontBoundingBoxAscent || fs * .8, desc = m.fontBoundingBoxDescent || fs * .2;
        const t = document.createElementNS(NS, 'text'), len = fs * 9, at = T0 + j * GAP;
        t.textContent = ch;
        t.setAttribute('x', r.left - hr.left); t.setAttribute('y', r.top - hr.top + (r.height - (asc + desc)) / 2 + asc);
        t.style.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
        t.style.strokeDasharray = len; t.style.strokeDashoffset = len;
        svg.append(t);
        t.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: DRAW, delay: at, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' });
        t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, delay: at + DRAW, fill: 'forwards' });
        setTimeout(() => { l.classList.remove('is-wait'); l.classList.add('is-locked'); }, at + DRAW);
      });
      hero.append(svg);
      setTimeout(() => svg.remove(), T0 + (letters.length - 1) * GAP + DRAW + 400);
    };
    const begin = () => {
      draw(); hero.classList.add('is-assembled');
      if (!reduce) {
        letters.forEach(l => l.classList.add('is-wait'));
        // the tracing needs the real letter shapes, so wait for the face (but never for long)
        const face = document.fonts ? document.fonts.load('400 100px "Major Mono Display"') : Promise.resolve();
        Promise.race([face, new Promise(r => setTimeout(r, 1200))]).then(assemble, assemble);
      }
      setTimeout(() => hero.classList.add('is-lit'), reduce ? 0 : 2000);
    };
    if (!intro || intro.classList.contains('is-done')) begin();
    else { const mo = new MutationObserver(() => { if (intro.classList.contains('is-done')) { mo.disconnect(); begin(); } }); mo.observe(intro, { attributes: true, attributeFilter: ['class'] }); }
    // the O beats with the soundtrack's kick, and the mascot nods
    kx.onKick = () => {
      if (reduce || !hero.classList.contains('is-lit')) return;
      if (lens.animate) lens.animate([{ scale: 1.1, filter: 'drop-shadow(0 0 22px #fff) drop-shadow(0 0 70px rgba(255,192,29,.9))' }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
      if (bot && bot.animate) bot.animate([{ translate: '0 0' }, { translate: '0 -5%', offset: .35 }, { translate: '0 0' }], { duration: 300, easing: 'ease-out' });
    };
    // a boop glitches the face, cyan and magenta apart, like a bad signal
    const faceArt = bot && bot.classList.contains('mascot--face') && $('.mascot__dir', bot);
    if (faceArt && faceArt.animate && !reduce) bot.addEventListener('click', () => faceArt.animate([
      { filter: 'drop-shadow(-8px 0 0 rgba(255,192,29,.85)) drop-shadow(8px 0 0 rgba(255,192,29,.85))', translate: '3px 0' },
      { filter: 'drop-shadow(6px 0 0 rgba(255,192,29,.8)) drop-shadow(-6px 0 0 rgba(255,192,29,.8))', translate: '-3px 0', offset: .35 },
      { filter: 'drop-shadow(-3px 0 0 rgba(255,192,29,.6)) drop-shadow(3px 0 0 rgba(255,192,29,.6))', translate: '1px 0', offset: .7 },
      { filter: 'drop-shadow(0 0 0 rgba(255,192,29,0)) drop-shadow(0 0 0 rgba(255,192,29,0))', translate: '0 0' }], { duration: 380, easing: 'steps(6)' }));
    if (!reduce) {
      // the mouse steers the pool of light on the name
      let tx = .5, ty = .5, x = .5, y = .5, raf = 0;
      const step = () => {
        x += (tx - x) * .08; y += (ty - y) * .08;
        light(x, y);
        raf = Math.abs(tx - x) + Math.abs(ty - y) > .001 ? requestAnimationFrame(step) : 0;
      };
      const aim = (nx, ny) => { tx = nx; ty = ny; if (!raf) raf = requestAnimationFrame(step); };
      hero.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        if (!steering) { steering = true; x = lensAt[0]; y = lensAt[1]; }
        const n = wallName.getBoundingClientRect();
        aim(Math.max(0, Math.min(1, (e.clientX - n.left) / n.width)), Math.max(.1, Math.min(1.2, (e.clientY - n.top) / n.height)));
      });
      hero.addEventListener('pointerleave', () => aim(lensAt[0], lensAt[1]));
    }
  }

  /* ---- the portrait: the colour photograph shows inside a soft pool that trails the pointer; a tap shows or hides all of it ---- */
  const draw = $('#draw');
  if (draw && $('.draw__colour', draw)) {
    const pic = $('.draw__pic', draw);
    // the pool trails the pointer: each frame it closes a fraction of the gap, so it glides and settles
    let tx = 50, ty = 50, cx = 50, cy = 50, raf = 0;
    const put = () => { draw.style.setProperty('--rx', cx.toFixed(1) + '%'); draw.style.setProperty('--ry', cy.toFixed(1) + '%'); };
    const step = () => {
      cx += (tx - cx) * .14; cy += (ty - cy) * .14; put();
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > .1 ? requestAnimationFrame(step) : 0;
    };
    const aim = (e, jump) => {
      const r = pic.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width) * 100; ty = ((e.clientY - r.top) / r.height) * 100;
      if (jump || reduce) { cx = tx; cy = ty; put(); } else if (!raf) raf = requestAnimationFrame(step);
    };
    draw.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; aim(e, !draw.classList.contains('is-peek')); draw.classList.add('is-peek'); });
    draw.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') draw.classList.remove('is-peek'); });
    // a finger cannot hover (a scroll that starts here ends in pointercancel, not pointerup)
    draw.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') return; aim(e, true); draw.classList.toggle('is-peek-all'); });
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
    } else {
      // touch screens have no pointer to follow: the head turns to where a finger lands, and glances around between touches
      let seen = true, back = 0, busyUntil = 0;
      new IntersectionObserver(es => { seen = es[0].isIntersecting; }).observe(mascot);
      const toward = (x, y) => {
        const b = mascot.getBoundingClientRect(), dx = x - (b.left + b.width / 2), dy = y - (b.top + b.height / 2);
        return Math.hypot(dx, dy) < DEAD ? 'center' : CLOCK[(Math.round(Math.atan2(dy, dx) / SECTOR) + CLOCK.length) % CLOCK.length];
      };
      addEventListener('pointerdown', e => {
        if (!seen || mascot.contains(e.target)) return;
        look(toward(e.clientX, e.clientY)); busyUntil = Date.now() + 1600;
        clearTimeout(back); back = setTimeout(() => look('center'), 1500);
      }, { passive: true });
      if (!reduce) setInterval(() => {
        if (!seen || document.hidden || Date.now() < busyUntil) return;
        look(CLOCK[Math.floor(Math.random() * CLOCK.length)]);
        clearTimeout(back); back = setTimeout(() => look('center'), 900);
      }, 3400);
      mascot.addEventListener('click', () => { busyUntil = Date.now() + 1800; clearTimeout(back); });
    }
    // my face has head turns but no drawn reactions, so a boop plays a move instead: a nod, a shake, then a roll of the head
    if (mascot.classList.contains('mascot--face')) {
      const MOVES = [['down', 'center', 'down', 'center'], ['left', 'right', 'left', 'right', 'center'], [...CLOCK, 'right', 'center']];
      let move = 0, steps = [];
      mascot.addEventListener('click', () => {
        steps.forEach(clearTimeout);
        const m = MOVES[move++ % MOVES.length];
        steps = m.map((d, k) => setTimeout(() => look(d), reduce ? 0 : k * (m.length > 6 ? 90 : 150)));
      });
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

  /* ---- brand pitches: the same slide in each brand's voice ---- */
  const swap = $('.swap');
  if (swap) {
    const tabs = $$('[role="tab"]', swap), shots = $$('.swap__stage img', swap), say = $('#swap-say'), panel = $('#swap-panel');
    let on = 0, timer = 0;
    const pick = (i, focus) => {
      on = (i + tabs.length) % tabs.length;
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === on)); t.tabIndex = j === on ? 0 : -1; });
      shots.forEach((im, j) => im.classList.toggle('is-on', j === on));
      swap.style.setProperty('--brand', tabs[on].dataset.brand);
      say.textContent = tabs[on].dataset.say;
      panel.setAttribute('aria-labelledby', tabs[on].id);
      if (focus) tabs[on].focus();
    };
    const stop = () => { clearInterval(timer); timer = 0; };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { stop(); pick(i); });
      t.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault(); e.stopPropagation(); stop(); pick(on + (e.key === 'ArrowRight' ? 1 : -1), true);
      });
    });
    // it turns by itself while on screen, until someone picks a brand
    if (!reduce) new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !timer) timer = setInterval(() => pick(on + 1), 3200);
      else if (!e.isIntersecting) stop();
    }), { threshold: .4 }).observe(swap);
    swap.addEventListener('pointerenter', stop);
  }

  /* ---- the gallery viewer: every image of a project, here on the page ---- */
  const dlg = $('#viewer'), data = $('#works');
  if (dlg && data && dlg.showModal) {
    const works = JSON.parse(data.textContent);
    const CDN = 'https://mir-s3-cdn-cf.behance.net/project_modules/';
    const fig = $('#viewer-fig'), img = $('#viewer-img'), stage = $('#viewer-stage'), strip = $('#viewer-strip'), hint = $('#viewer-hint');
    const vN = $('#viewer-n'), vOf = $('#viewer-of'), vUnit = $('#viewer-unit'), vT = $('#viewer-t'), vM = $('#viewer-m'), vBe = $('#viewer-be');
    const prevB = $('#viewer-prev'), nextB = $('#viewer-next');
    const big = it => work.base ? new URL(work.base + it[0], document.baseURI).href : CDN + (it[3] || '1400') + '/' + it[0];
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
      vT.textContent = w.t; vM.textContent = w.m; vBe.hidden = !w.u; if (w.u) vBe.href = w.u;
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
      open(a.dataset.work, +a.dataset.at || 0, a);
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
  // ---------- photorealistic templates: a live slide whose points build in ----------
  (() => {
    const live = document.getElementById('live');
    if (!live || !('IntersectionObserver' in window)) return;
    const frame = document.getElementById('live-frame'), tabs = [...live.querySelectorAll('.live__tabs button')];
    const nameEl = document.getElementById('live-name'), kindEl = document.getElementById('live-kind'), replay = document.getElementById('live-replay');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let data = null, at = 0, stage = null, seen = false;
    const fit = () => { if (stage) stage.style.setProperty('--s', (frame.clientWidth / 1920).toFixed(5)); };
    const promptEl = document.getElementById('live-prompt');
    let run = 0, typer = 0;
    const PHASES = ['is-prompt', 'is-photo', 'is-play'];
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const play = async () => {
      const me = ++run, d = data[at];
      clearInterval(typer);
      live.classList.remove(...PHASES);
      promptEl.textContent = '';
      void live.offsetWidth;
      if (!seen) return;
      if (!still) {
        // 1 the prompt is typed, 2 the photo arrives, 3 the points build
        live.classList.add('is-prompt');
        const text = d.prompt || ''; let n = 0;
        typer = setInterval(() => { n += 3; promptEl.textContent = text.slice(0, n); if (n >= text.length) clearInterval(typer); }, 30);
        await wait(text.length * 10 + 700);
        if (me !== run) return;
        live.classList.add('is-photo');
        await wait(1100);
        if (me !== run) return;
      } else live.classList.add('is-photo');
      live.classList.add('is-play');
    };
    const show = i => {
      const d = data[i]; at = i;
      const el = document.createElement('div');
      el.className = 'stage ' + d.cls; el.style.cssText = d.style;
      el.innerHTML = '<div class="bg" style="background-image:url(assets/photo/bg-' + d.id + '.webp)"></div>' + d.html;
      el.querySelectorAll('[data-node]').forEach(n => n.style.setProperty('--n', n.dataset.node));
      const lines = [...el.querySelectorAll('.lines > *')], per = {};
      lines.forEach(l => { (per[l.tagName] = per[l.tagName] || []).push(l); });
      Object.values(per).forEach(g => g.forEach((l, k) => l.style.setProperty('--n', Math.floor(k * d.nodes / g.length))));
      if (stage) stage.remove();
      stage = el; frame.append(el); fit();
      nameEl.textContent = d.name; kindEl.textContent = d.kind + ' \u00b7 ' + d.nodes + ' nodes';
      tabs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      new Image().src = 'assets/photo/bg-' + data[(i + 1) % data.length].id + '.webp';
      play();
    };
    const start = () => fetch('assets/photo/live.json').then(r => r.json()).then(list => {
      data = list; live.classList.add('is-js');
      replay.hidden = false;
      new ResizeObserver(fit).observe(frame);
      show(0);
      new IntersectionObserver(es => {
        const on = es[0].isIntersecting;
        if (on && !seen) { seen = true; play(); }
        else if (!on && seen) { seen = false; run++; clearInterval(typer); live.classList.remove(...PHASES); }
      }, { threshold: .35 }).observe(frame);
      tabs.forEach((b, k) => b.addEventListener('click', () => show(k)));
      replay.addEventListener('click', play);
      frame.addEventListener('click', () => { if (kx.openWork) kx.openWork('photo', data[at].at, tabs[at]); });
    }).catch(() => {});
    const near = new IntersectionObserver(es => { if (es[0].isIntersecting) { near.disconnect(); start(); } }, { rootMargin: '900px 0px' });
    near.observe(live);
  })();
  // ---------- the card: "Hire me" lands on it, and the address can be copied ----------
  (() => {
    const card = document.querySelector('.bcard'), copy = document.querySelector('.bcard__copy');
    if (!card) return;
    document.addEventListener('click', e => {
      if (!e.target.closest('a[href="#thanks"]')) return;
      card.classList.remove('is-called'); void card.offsetWidth; card.classList.add('is-called');
    });
    if (copy && navigator.clipboard) {
      copy.hidden = false;
      copy.addEventListener('click', () => navigator.clipboard.writeText(copy.dataset.copy).then(() => {
        copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
      }).catch(() => {}));
    }
  })();
  // ---------- small screens: the presenter bar steps aside while the page moves down ----------
  (() => {
    const bar = document.querySelector('.presenter');
    if (!bar) return;
    let last = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY;
      if (Math.abs(y - last) < 8) return;
      bar.classList.toggle('is-away', y > last && y > 200);
      last = y;
    }, { passive: true });
  })();
})();
