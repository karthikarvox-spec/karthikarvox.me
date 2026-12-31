/* The slide ring: 24 real slides from four decks in 3D (Three.js), turned by the scroll (GSAP ScrollTrigger),
   with Lenis smoothing the scroll in site.js. Desktop only: phones, reduced motion and browsers without WebGL
   keep the still arc in the markup. Click a slide to open its deck in the gallery viewer. */
const html = document.documentElement;
const orbit = document.getElementById('orbit');

// [image in assets/orbit, deck id in the viewer, slide number in that deck]
const SLIDES = [["01-kinetic.webp","kinetic",0],["02-fintech.webp","fintech",1],["03-pharmacy.webp","pharmacy",0],["04-abstract.webp","abstract",0],["05-kinetic.webp","kinetic",1],["06-fintech.webp","fintech",2],["07-pharmacy.webp","pharmacy",1],["08-abstract.webp","abstract",1],["09-kinetic.webp","kinetic",2],["10-fintech.webp","fintech",3],["11-pharmacy.webp","pharmacy",2],["12-abstract.webp","abstract",2],["13-kinetic.webp","kinetic",3],["14-fintech.webp","fintech",4],["15-pharmacy.webp","pharmacy",3],["16-abstract.webp","abstract",3],["17-kinetic.webp","kinetic",4],["18-fintech.webp","fintech",5],["19-pharmacy.webp","pharmacy",5],["20-abstract.webp","abstract",4],["21-kinetic.webp","kinetic",5],["22-fintech.webp","fintech",6],["23-pharmacy.webp","pharmacy",8],["24-abstract.webp","abstract",8]];
const NAMES = { kinetic: 'Kinetic', fintech: 'Fintech and SaaS', pharmacy: 'Pharmacy', abstract: 'Abstract' };

const fallBack = () => html.classList.remove('orbit-3d');
const clamp01 = x => Math.min(1, Math.max(0, x));
const ease = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const pad = (n, l) => String(n).padStart(l, '0');

if (orbit && !orbit.closest('[hidden]') && html.classList.contains('orbit-3d')) {
  start().catch(err => { console.warn('slide ring:', err); fallBack(); });
}

async function start() {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl || !window.gsap || !window.ScrollTrigger) return fallBack();
  const lose = gl.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext();
  // load the 3D only when the ring is about to come on screen
  await new Promise(done => {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); done(); } }, { rootMargin: '120% 0px' });
    io.observe(orbit);
  });
  const THREE = await import('../assets/vendor/three.min.js?v=187');
  build(THREE);
}

// a 16:9 card with rounded corners, its picture stretched edge to edge
function card(T, w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new T.ShapeGeometry(s, 8), uv = g.attributes.uv, pos = g.attributes.position;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (pos.getX(k) - x) / w, (pos.getY(k) - y) / h);
  uv.needsUpdate = true;
  return g;
}

function build(T) {
  const stage = orbit.querySelector('.orbit__stage');
  const canvas = orbit.querySelector('.orbit__canvas');
  const copy = orbit.querySelector('.orbit__copy');
  const hud = orbit.querySelector('.orbit__hud');
  const out = {
    scroll: document.getElementById('orbit-scroll'), slide: document.getElementById('orbit-slide'),
    rot: document.getElementById('orbit-rot'), deck: document.getElementById('orbit-deck')
  };

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene();
  scene.fog = new T.Fog(0x07080f, 30, 68); // the far side of the ring sinks into the stage
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 120);

  const N = SLIDES.length, W = 2.4, H = 1.35, R = (N * W * 1.08) / (Math.PI * 2), STEP = (Math.PI * 2) / N;
  const ring = new T.Group();
  scene.add(ring);
  const geo = card(T, W, H, 0.08);
  const loader = new T.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  let loaded = 0;
  const cards = SLIDES.map(([file, work, index], i) => {
    const a = i * STEP, holder = new T.Group();
    holder.rotation.y = a;
    const mat = new T.MeshBasicMaterial({ color: 0x141728 });
    // seen from behind, across the ring, a slide shows through dimmed
    const backMat = new T.MeshBasicMaterial({ color: 0x141728, side: T.BackSide });
    const face = new T.Mesh(geo, mat);
    face.userData = { work, index, i };
    holder.add(face, new T.Mesh(geo, backMat));
    ring.add(holder);
    loader.load('assets/orbit/' + file, tex => {
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true;
      backMat.map = tex; backMat.color.set(0x7a7f98); backMat.needsUpdate = true;
      if (++loaded === N) ready();
    }, undefined, () => { if (++loaded === N) ready(); });
    return { holder, face, a, lift: 0 };
  });

  // the scroll position through the held stage, 0 to 1
  let target = 0, p = 0, fit = 1;
  ScrollTrigger.create({
    trigger: orbit, start: 'top top', end: 'bottom bottom',
    onUpdate: s => { target = s.progress; }, onRefresh: s => { target = s.progress; }
  });

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fit = Math.max(1, 1.7 / camera.aspect); // narrower screens step the camera back
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(stage);
  size();

  // hover lifts a slide out of the ring; a click opens its deck
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let pointer = false, hover = null;
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    pointer = e.pointerType === 'mouse' || e.pointerType === 'pen';
  });
  canvas.addEventListener('pointerleave', () => { pointer = false; hover = null; orbit.classList.remove('is-over'); });
  canvas.addEventListener('click', () => {
    if (!hover || !window.kx || !window.kx.openWork) return;
    const { work, index } = hover.userData;
    window.kx.openWork(work, index, null);
  });
  const faces = cards.map(c => c.face);

  // three camera moves: low under the words, the whole ring from above, then close in on its near side
  const A = { y: 6, look: 2.5, dist: 20, tilt: 0.08 }, B = { y: 7, look: -0.8, dist: 17, tilt: 0.08 }, C = { y: 2.6, look: -1.6, dist: 9.5, tilt: 0.04 };
  const pick = (k, a, c) => mix(mix(A[k], B[k], a), C[k], c);
  const pose = (q, t) => {
    const a = ease(0, 0.32, q), c = ease(0.62, 1, q);
    ring.rotation.y = -q * Math.PI * 1.5; // three quarters of a turn over the hold
    ring.rotation.x = pick('tilt', a, c);
    camera.position.set(0, pick('y', a, c), R + pick('dist', a, c) * fit);
    camera.lookAt(0, pick('look', a, c), 0);
    const gone = ease(0.03, 0.14, q);
    copy.style.opacity = String(1 - gone);
    copy.style.transform = `translateY(${(-48 * gone).toFixed(1)}px)`;
    hud.style.opacity = String(ease(0.13, 0.22, q));
    cards.forEach((c, i) => {
      c.lift += ((hover === c.face ? 1 : 0) - c.lift) * 0.16;
      const r = R + c.lift * 0.7;
      c.holder.position.set(Math.sin(c.a) * r, Math.sin(t * 0.9 + i * 0.75) * 0.07 + c.lift * 0.12, Math.cos(c.a) * r);
      c.face.scale.setScalar(1 + c.lift * 0.07);
    });
  };

  let shown = '';
  const readout = q => {
    const turn = -ring.rotation.y;
    const front = ((Math.round(turn / STEP) % N) + N) % N;
    const deg = Math.round((turn * 180) / Math.PI) % 360;
    const focus = hover ? hover.userData : { work: SLIDES[front][1], index: SLIDES[front][2] };
    const line = `${pad(Math.round(q * 100), 3)}%|${pad(front + 1, 2)} / ${N}|${pad(deg, 3)}°|${NAMES[focus.work]}, slide ${focus.index + 1}`;
    if (line === shown) return;
    shown = line;
    const [s, n, r, d] = line.split('|');
    out.scroll.textContent = s; out.slide.textContent = n; out.rot.textContent = r; out.deck.textContent = d;
  };

  let running = false, raf = 0;
  const frame = now => {
    raf = requestAnimationFrame(frame);
    p += (target - p) * 0.14;
    pose(p, now / 1000);
    if (pointer) {
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(faces, false)[0];
      const h = hit ? hit.object : null;
      if (h !== hover) { hover = h; orbit.classList.toggle('is-over', !!h); }
    }
    readout(p);
    renderer.render(scene, camera);
  };
  // draw only while the ring is on screen
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !running) { running = true; raf = requestAnimationFrame(frame); }
    else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
  })).observe(orbit);

  let isReady = false;
  function ready() {
    if (isReady) return;
    isReady = true;
    requestAnimationFrame(() => orbit.classList.add('is-ready'));
  }
  setTimeout(ready, 4000); // show it even if a picture is slow
}
