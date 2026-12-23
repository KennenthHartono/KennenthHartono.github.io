// Scroll journey: the portrait opens into the About screen, then one full-screen 3D stage
// where the parts of each project fly apart and rebuild into the next one.
const { THREE, builders, REDUCE, hullMat, setHull } = window.__journey;
const $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), P = (x, a, d) => cl((x - a) / d), mix = (a, b, t) => a + (b - a) * t;
const io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, out = x => 1 - Math.pow(1 - x, 3);

$$('.split').forEach(h => {
  const words = h.textContent.trim().split(/\s+/);
  h.setAttribute('aria-label', words.join(' '));
  h.innerHTML = words.map(w => `<span class="w" aria-hidden="true"><i>${w}</i></span>`).join(' ');
});

const INK = '#1E1A16', CREAM = '#F1EADB';
// len = screens of scrolling, bg/word = colours, cam(u) = u runs 0..1 through the chapter
const CH = [
  { b: 'balancer', len: 2.3, bg: '#F1EADB', word: '#E3B03C', side: -1, size: .86, ex: u => io(P(u, .24, .2)) * (1 - io(P(u, .68, .18))), time: (c, u) => c, cam: u => ({ yaw: mix(-1.0, 1.5, u), ty: .1, zoom: 1.42 }), label: .55 },
  { b: 'scara', len: 1.5, bg: '#E3B03C', word: '#F1EADB', side: 1, time: (c, u) => c * .45 + u * 7 + 1, cam: u => ({ yaw: mix(-1.1, .5, u), pit: .06, ty: 0, zoom: 1.42 }) },
  { b: 'ddmr', len: 1.9, bg: '#1E1A16', word: '#E2622B', side: -1, time: (c, u) => 1.2 + u * 21, cam: u => ({ yaw: mix(-.9, .45, u), pit: mix(-.15, .12, u), ty: 0, zoom: 1.55 }) },
  { b: 'mogi', len: 1.5, bg: '#E7DDC7', word: '#E2622B', side: 1, time: c => c, cam: u => ({ yaw: mix(-.8, .5, u), pit: mix(.15, -.1, u), zoom: 1.45 }) },
  { b: 'drones', len: 1.6, bg: '#E2622B', word: '#E3B03C', side: -1, time: (c, u) => 1.4 + u * 5 + Math.sin(c * .5) * .3, cam: u => ({ yaw: mix(-.5, .5, u), pit: mix(-.2, .12, u), ty: .15, zoom: 1.5 }) },
  { b: 'wae', len: 1.9, bg: '#9CC0BF', word: '#F1EADB', side: 1, ex: u => io(P(u, .4, .2)) * (1 - io(P(u, .74, .16))), time: c => c, cam: u => ({ yaw: mix(-1, .7, u), pit: mix(.1, -.03, u), ty: .05, zoom: 1.5 }), label: .6 },
  { b: 'wro', len: 1.6, bg: '#F1EADB', word: '#E3B03C', side: -1, time: c => c * .8, cam: u => ({ yaw: mix(-.7, .5, u), pit: mix(.05, -.12, u), ty: 0, zoom: 1.42 }) },
];
const WORDS = ['Balance', 'Reach', 'Escape', 'Sense', 'Lift', 'Float', 'Teach'];
const darkUI = () => root.dataset.theme === 'dark';
const bgOf = i => darkUI() && /F1EADB|E7DDC7/.test(CH[i].bg) ? '#3B3029' : CH[i].bg;
const wordOf = i => darkUI() && /F1EADB|E7DDC7/.test(CH[i].bg) ? '#A8662F' : CH[i].word;
const isDark = i => /1E1A16|3B3029/.test(bgOf(i));
let acc = 0; for (const c of CH) { c.a = acc; acc += c.len; } const TOTAL = acc, HALF = .42;

// ---------- WebGL ----------
const stageEl = $('.j-stage'), canvas = $('.j-gl');
let R = null;
if (!REDUCE) try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch (e) {}

if (R) start(); // otherwise the plain blocks in the page are the fallback

function start() {
  root.classList.add('sj');
  const small = innerWidth < 760;
  // sharpness: a frame at rest is always drawn at the screen's own resolution (up to 2x). While things move it may
  // drop a little, never below 1 (1.3 on phones), and shadows go first. Each step is [pixel ratio, shadows].
  const own = Math.min(2, Math.max(devicePixelRatio || 1, 1.25)), mv = Math.min(1.5, Math.max(1, devicePixelRatio || 1)), Q = small ? [[1.75, 0], [1.5, 0], [1.3, 0]] : [[mv, 1], [mv, 0], [Math.min(mv, 1.25), 0], [1, 0]];
  let tier = 0, moving = true;
  const ratio = () => moving ? Math.min(own, Q[tier][0]) : own;
  let shown = 0; const sharpen = () => { const q = ratio(); if (q !== shown) { shown = q; R.setPixelRatio(q); R.setSize(W, H, false); } };
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.autoClear = false; R.info.autoReset = false;
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false;
  scene.add(new THREE.HemisphereLight(0xFFF6E6, 0x8C7F6A, 1.2));
  const sun = new THREE.DirectionalLight(0xFFFFFF, 1.6); sun.position.set(4, 8, 5); sun.castShadow = !!Q[tier][1];
  sun.shadow.mapSize.setScalar(small ? 512 : 1024); sun.shadow.bias = -.0008;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 30 }); scene.add(sun, sun.target); sun.updateMatrixWorld(true); sun.target.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 200);

  // ---------- backdrop, drawn in the same pass: photo or colour, the opening circle, the big word ----------
  const back2d = new THREE.Scene(), ortho = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1);
  const hex = h => new THREE.Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const bgU = { a: { value: hex(CREAM) }, b: { value: hex(CREAM) }, ink: { value: hex(INK) }, c: { value: new THREE.Vector3(0, 0, 0) }, photo: { value: null }, rect: { value: new THREE.Vector3() }, g: { value: new THREE.Vector4() }, usePhoto: { value: 0 } };
  const flat = { depthTest: false, depthWrite: false, side: THREE.DoubleSide };
  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.5, .5, 0), new THREE.ShaderMaterial({ uniforms: bgU, ...flat,
    vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 p; uniform vec3 a, b, ink, c, rect; uniform vec4 g; uniform sampler2D photo; uniform float usePhoto;
      void main(){ vec3 A = a;
        if (usePhoto > .5) { vec2 q = (p - rect.xy) / rect.z; A = ink;
          if (q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) { float t = g.w > .5 ? -p.y : p.x, k;
            k = t < g.x + g.y ? mix(1., g.w > .5 ? .72 : .63, clamp((t - g.x) / g.y, 0., 1.)) : mix(g.w > .5 ? .72 : .63, 0., clamp((t - g.x - g.y) / g.z, 0., 1.));
            A = mix(texture2D(photo, q).rgb, ink, k); } }
        gl_FragColor = vec4(mix(A, b, clamp(c.z - distance(p, c.xy) + .5, 0., 1.)), 1.); }` }));
  bgMesh.renderOrder = 0; back2d.add(bgMesh); bgMesh.frustumCulled = false;
  const photoImg = $('.p-photo img'), usePhoto = () => {
    const n = small ? 1500 : 2200, cv = document.createElement('canvas'); cv.width = cv.height = n; cv.getContext('2d').drawImage(photoImg, 0, 0, n, n);
    const t = new THREE.CanvasTexture(cv); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; bgU.photo.value = t; R.initTexture(t);
  };
  photoImg.decode().then(usePhoto, () => {});
  const ghosts = [];
  function makeGhosts() {
    CH.forEach((c, i) => {
      const cv = document.createElement('canvas'), x = cv.getContext('2d'), F = small ? 260 : 420, set = () => { x.font = `900 ${F}px Fraunces, Georgia, serif`; if ('letterSpacing' in x) x.letterSpacing = -.05 * F + 'px'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; };
      set(); const w = x.measureText(WORDS[i]).width; cv.width = Math.ceil(w + F * .2); cv.height = Math.ceil(F * 1.3); set(); x.fillText(WORDS[i], F * .06, cv.height / 2);
      const t = new THREE.CanvasTexture(cv); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; R.initTexture(t);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.5, .5, 0), new THREE.ShaderMaterial({ ...flat, transparent: true, uniforms: { t: { value: t }, col: { value: new THREE.Vector3() }, o: { value: 1 } },
        vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec3 col; uniform float o; void main(){ float a = texture2D(t, u).a, w = max(fwidth(a) * .75, .02); gl_FragColor = vec4(col, smoothstep(.5 - w, .5 + w, a) * o); }' }));
      m.renderOrder = 1; m.frustumCulled = false; m.visible = false; back2d.add(m); ghosts[i] = { m, w: cv.width / F, h: cv.height / F };
    });
  }

  // ---------- models: built one per idle moment, each split into flying parts and the rest ----------
  const M = [];
  const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function build(k) {
    if (M[k]) return M[k];
    const el = document.createElement('div'); el.headless = true;
    setHull(.02); const s = builders[CH[k].b](el); setHull(0);
    const g = s.scene, parts = [], rest = []; scene.add(g);
    const visit = o => {
      const isPart = o.isMesh && (Array.isArray(o.material) || o.material.isMeshToonMaterial) && o.geometry.type !== 'PlaneGeometry';
      if (isPart) {
        o.geometry.computeBoundingBox(); const d = o.geometry.boundingBox.getSize(new THREE.Vector3());
        parts.push({ o, vol: Math.max(d.x, d.y, d.z), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(),
          delay: rnd() * .3, spin: new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), turn: (rnd() < .5 ? -1 : 1) * (2.5 + rnd() * 4),
          dir: new THREE.Vector3(rnd() - .5, rnd() - .25, rnd() - .5).normalize().multiplyScalar(1 + rnd() * 1.8) });
        return;
      }
      if (o.isMesh || o.isLine) { rest.push(o); return; }
      o.children.forEach(visit);
    };
    visit(g); parts.sort((a, b) => b.vol - a.vol);
    const layer = $('.j-tags');
    if (CH[k].label) s.tags.filter(T => !narrow || !/IMU|Buck|Motor driver/.test(T.text)).forEach(T => { T.d = document.createElement('span'); T.d.className = 'tag3d'; T.d.textContent = T.text; layer.appendChild(T.d); });
    // step the balance spring a little so it starts settled
    if (s.update) for (let i = 0; i < 30; i++) s.update(i / 30, 1 / 30, 1 / 30);
    return M[k] = { s, g, parts, rest, last: null };
  }

  // pose a model for this frame, then read every part's place in the world
  function pose(k, u, clock, dt) {
    const m = build(k), c = CH[k], t = c.time(clock, u);
    const d = m.last === null ? 0 : Math.abs(t - m.last); m.last = t;
    if (m.s.update) m.s.update(t, Math.min(.05, CH[k].b === 'ddmr' ? d : dt) || 1e-4, dt);
    const e = c.ex ? c.ex(u) : 0; m.ex = e;
    for (const p of m.s.explodeParts) p.o.position.copy(p.base).addScaledVector(p.dir, p.dist * e);
    m.g.visible = true; m.g.updateMatrixWorld(true);
    for (const p of m.parts) p.o.matrixWorld.decompose(p.p, p.q, p.s);
    return m;
  }
  const pv = new THREE.Vector3(), sv = new THREE.Vector3(), qv = new THREE.Quaternion();
  function put(p, pos, quat, scale) {
    p.o.matrixWorld.compose(pos, quat, sv.copy(p.s).multiplyScalar(Math.max(1e-4, scale)));
    for (const ch of p.o.children) ch.matrixWorld.multiplyMatrices(p.o.matrixWorld, ch.matrix);
  }
  const shrink = (m, f) => m.rest.forEach(o => {
    if (o.geometry.type === 'PlaneGeometry' && o.material.isMeshToonMaterial) { o.material.opacity = .92 * f; o.visible = f > .01; return; }
    if (f < 1) o.matrixWorld.premultiply(m4.makeScale(Math.max(1e-4, f), Math.max(1e-4, f), Math.max(1e-4, f)));
  });
  // t 0..1: A's parts leave, tumble, and arrive as B's parts
  function morph(A, B, t) {
    const n = B.parts.length, na = A ? A.parts.length : 0, N = Math.max(n, na);
    for (let i = 0; i < N; i++) {
      const b = B.parts[i % n], a = na ? A.parts[i % na] : null, w = (i < na ? A.parts[i] : b);
      const x = io(P(t, w.delay, .7)), arc = Math.sin(Math.PI * x);
      if (a) pv.lerpVectors(a.p, b.p, x).addScaledVector(w.dir, arc);
      else pv.copy(b.p).addScaledVector(w.dir, (1 - x) * 3.6).addScaledVector(b.p, (1 - x) * .8);
      qv.setFromAxisAngle(w.spin, w.turn * (a ? arc : 1 - x));
      const swap = x >= .5;
      if (i < na) { if (swap) put(A.parts[i], pv, a.q, 0); else put(A.parts[i], pv, q0.copy(a.q).multiply(qv), i < n ? 1 - x * .9 : 1 - x * 2); }
      if (i < n) { const from = a ? (i < na ? .1 + x * .9 : x * 2 - 1) : x; if (a && !swap) put(b, pv, b.q, 0); else put(b, pv, q0.copy(b.q).multiply(qv), from); }
    }
    if (A) shrink(A, 1 - P(t, 0, .3)); shrink(B, out(P(t, .7, .3)));
  }

  // ---------- layout ----------
  const heroPin = $('#heroPin'), hero = $('.hero'), journey = $('#work'), portal = $('#portal');
  const photoEl = $('.p-photo'), shade = $('.p-shade'), ring = $('.p-ring'), back = $('.p-back'), pText = $('.p-text');
  const orbitEl = $('.hero-stage .scene'), heroText = $('.hero-text'), sunEl = $('.hero-stage .retro-sun'), hint = $('.drag-hint'), faceEl = $('.face');
  const arts = $$('.j-ch'), dots = $$('.j-nav button');
  let W = 0, H = 0, vh = 0, pinY = 0, jTop = 0, narrow = false, sg = { x: 0, y: 0, h: 0 }, ph = {};
  function layout() {
    W = root.clientWidth; const nh = stageEl.clientHeight;
    // phones: ignore the small height jumps of the address bar
    if (Math.abs(nh - H) > 130 || !H || W !== layout.w) H = nh;
    layout.w = W; vh = H; narrow = W <= 900;
    const navH = $('#nav').offsetHeight, hh = hero.offsetHeight;
    root.style.setProperty('--hero-h', hh + 'px');
    const top = Math.min(navH, H - hh); root.style.setProperty('--hero-top', top + 'px');
    heroPin.style.height = hh + vh * 1.1 + 'px';
    pinY = heroPin.offsetTop - top; root.style.setProperty('--hero-off', Math.max(0, hh + top - H) + 'px');
    journey.style.height = (TOTAL + .55) * vh + H + 'px';
    jTop = journey.offsetTop;
    shown = 0; sharpen(); canvas.style.height = H + 'px';
    ortho.right = W; ortho.bottom = H; ortho.top = 0; ortho.updateProjectionMatrix(); bgMesh.scale.set(W, H, 1);
    // resting place of the hero portrait once the hero is pinned (cached: nothing is measured while scrolling)
    const st = orbitEl.parentElement, sr = st.getBoundingClientRect(); sg = { x: sr.left + sr.width / 2, /* from the window's edge: the hero is centred on wide screens */ y: st.offsetTop + st.offsetHeight / 2 + top, h: st.offsetHeight };
    const s1 = narrow ? Math.max(H * .74, W * 1.02) : Math.max(H * 1.1, W * .68), x1 = narrow ? cl(W * .5 - .585 * s1, W - s1, 0) : W - s1, y1 = narrow ? 0 : Math.min(48, (H - s1) * .3);
    ph = { s1, x1, y1 }; photoEl.style.width = photoEl.style.height = s1 + 'px';
    const d = s1 * 1.113; ring.style.width = ring.style.height = d + 'px'; ring.style.margin = `${-s1 * .0565}px 0 0 ${-s1 * .0565}px`; ring.style.border = `${s1 * .0565}px solid #E2622B`;
    ring.style.boxShadow = `0 0 0 ${s1 * .013}px ${INK}, inset 0 0 0 ${s1 * .014}px ${INK}`;
    // the photo's edge melts into the dark: g = solid until, first ramp, second ramp (px), axis
    sg.g = narrow ? [-s1, H * .11, H * .34, 1] : [x1 + W * .005, W * .125, W * .21, 0];
    shade.style.background = narrow ? `linear-gradient(0deg,${INK} ${H - s1}px,#1E1A16B8 ${H - s1 + H * .11}px,#1E1A1600 ${H - s1 + H * .45}px)` : `linear-gradient(90deg,${INK} ${sg.g[0]}px,#1E1A16A0 ${sg.g[0] + sg.g[1]}px,#1E1A1600 ${sg.g[0] + sg.g[1] + sg.g[2]}px)`;
    $('#about').style.top = (pinY + vh * 1.45 - heroPin.offsetTop) + 'px';
  }

  // ---------- portrait -> full screen -> hole ----------
  const D0 = .1884 * 2;                                  // photo diameter / canvas height in the orbit scene
  let lastP = null, hole = 1;
  const holeAt = () => (jTop - pinY) / vh;
  function place(p, z) {
    const { s1, x1, y1 } = ph, d0 = D0 * sg.h * 1.28, over = 1 + .07 * P(p, 1, 1.05), S = mix(d0, s1 * over, z);
    return [mix(sg.x - d0 / 2, x1 - s1 * (over - 1) * (narrow ? .5 : 1), z), mix(sg.y - d0 / 2, y1 - (narrow ? 0 : s1 * (over - 1) * .3), z), S];
  }
  function drawPortal(p) {
    const from = holeAt(), on = p > .004 && p < from; hole = P(p, from, .75);
    if (p === lastP) return; lastP = p;
    portal.classList.toggle('on', on);
    document.body.classList.toggle('sj-heavy', p > .004 && scrollY < jTop + journey.offsetHeight - 80);
    orbitEl._pause = p > .06; if (!orbitEl._pause && orbitEl._stage) orbitEl._stage.kick();
    if (p > from) return;
    const z = io(P(p, 0, 1));
    heroText.style.opacity = 1 - P(p, .05, .4); if (!narrow) heroText.style.transform = p > 0 ? `translateX(${-P(p, 0, .8) * 26}vw)` : '';
    const oo = 1 - P(p, .03, narrow ? .2 : .28);   // the orbit is a still while the photo opens: gone before it would look enlarged
    orbitEl.style.transform = p > 0 ? `scale(${1 + .5 * P(p, 0, .4)})` : ''; orbitEl.style.opacity = oo; orbitEl.style.visibility = oo ? '' : 'hidden';
    sunEl.style.transform = p > 0 ? `scale(${1 + z * 1.6})` : ''; hint.style.opacity = 1 - P(p, 0, .1);
    faceEl.style.visibility = p > .054 ? 'hidden' : '';
    hero.style.visibility = p > .85 ? 'hidden' : '';
    if (!on) return;
    const [X, Y, S] = place(p, z), grow = io(P(p, .8, .4)), T = `translate(${X}px,${Y}px) scale(${S / ph.s1})`;
    photoEl.style.transform = T; photoEl.style.borderRadius = `${50 * (1 - grow)}%`;
    ring.style.transform = T; ring.style.opacity = 1 - P(p, .78, .16);
    portal.style.opacity = P(p, .004, .05);
    back.style.opacity = io(P(p, .3, .5)); shade.style.opacity = P(p, .62, .26);
    const tin = P(p, .78, .5), tout = P(p, from - .28, .26);
    words(pText, tin, tout); rise(pText.querySelector('.eyebrow'), P(tin, 0, .5), tout); rise(pText.querySelector('.p-lead'), P(tin, .4, .6), tout);
  }
  function words(el, tin, tout) {
    const ws = el._w || (el._w = $$('.split .w>i', el));
    ws.forEach((w, i) => { const a = out(P(tin, i * .09, .55)), b = P(tout, i * .05, .7); w.style.transform = `translateY(${(1 - a) * 140 - b * b * 140}%) rotate(${(1 - a) * 6}deg)`; });
  }
  function rise(el, a, b) { a = out(a); el.style.opacity = a * (1 - b); el.style.transform = `translateY(${(1 - a) * 34 - b * 34}px)`; }

  // ---------- part labels ----------
  function labels(m, k, show) {
    const L = [];
    for (const T of m.s.tags) {
      if (!T.d) continue;
      T.d.style.opacity = show ? 1 : 0; if (!show) continue;
      if (!T.w) { T.w = T.d.offsetWidth; T.h = T.d.offsetHeight; }
      T.a.getWorldPosition(v).project(cam);
      const ax = (v.x * .5 + .5) * W, ay = (-v.y * .5 + .5) * H;
      L.push({ T, ax, ay, x: cl(T.side < 0 ? ax - T.w + 4 : T.side > 0 ? ax - 4 : ax - T.w / 2, 6, W - T.w - 44), y: ay - T.h - 16 });
    }
    L.sort((p, q) => q.y - p.y).forEach((p, i) => {
      for (let n = 0; n < 8; n++) { const hit = L.slice(0, i).find(q => p.x < q.x + q.T.w && p.x + p.T.w > q.x && p.y < q.y + q.T.h + 6 && p.y + p.T.h + 6 > q.y); if (!hit) break; p.y = hit.y - p.T.h - 7; }
      p.y = Math.max(narrow ? 104 : 74, p.y); const st = p.T.d.style; st.transform = `translate(${p.x}px,${p.y}px)`; st.zIndex = Math.round(p.y);
      st.setProperty('--sx', cl(p.ax - p.x, 4, p.T.w - 6) + 'px'); st.setProperty('--sh', Math.max(0, p.ay - p.y - p.T.h) + 'px');
    });
  }

  // ---------- the journey ----------
  let px = 0, py = 0, ex = 0, ey = 0, drag = 0, vd = 0, dragging = false, lx = 0;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stageEl.addEventListener('pointermove', e => { px = e.clientX / W * 2 - 1; py = e.clientY / H * 2 - 1; if (dragging) { vd = (lx - e.clientX) * .007; drag += vd; lx = e.clientX; } });
    canvas.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; canvas.setPointerCapture(e.pointerId); });
    ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { dragging = false; }));
  }
  const view = (k, u) => {
    const c = CH[k], V = M[k].s.view, a = c.cam(u), tg = V.target, b = [V.cam[0] - tg[0], V.cam[1] - tg[1], V.cam[2] - tg[2]], r = Math.hypot(...b);
    const aspect = W / H, fit = narrow ? Math.max(1, .98 / aspect) * .92 + .32 * Math.max(0, .8 - aspect) : Math.max(1, 1.5 / aspect);
    return { yaw: Math.atan2(b[0], b[2]) + a.yaw * (narrow ? .8 : 1), pit: Math.asin(b[1] / r) + (a.pit || 0), r: r * (a.zoom || 1) * fit * (1 + .32 * (c.ex ? c.ex(u) : 0)), x: tg[0], y: tg[1] + (a.ty || 0), z: tg[2], fov: V.fov, sx: narrow ? 0 : c.side * .2, sy: narrow ? .165 : 0 };
  };
  const colA = new THREE.Color(), colB = new THREE.Color();
  let curK = -1, shownBg = '', odd = 0; const navEl = $('.j-nav'), skipEl = $('.j-skip');
  function drawJourney(s, clock, dt) {
    let k = 0; while (k < CH.length - 1 && s >= CH[k + 1].a) k++;
    const c = CH[k], u = cl((s - c.a) / c.len);
    // which neighbour are we changing with?
    let A = k, B = k, t = 1;
    if (k > 0 && s - c.a < HALF) { A = k - 1; t = .5 + (s - c.a) / HALF / 2; }
    else if (k < CH.length - 1 && c.a + c.len - s < HALF) { B = k + 1; t = .5 - (c.a + c.len - s) / HALF / 2; }
    const entry = k === 0 && s < .9 ? P(s, 0, .85) : 1;
    M.forEach((m, i) => { if (m && i !== A && i !== B) { m.g.visible = false; if (m.lab) { labels(m, i, false); m.lab = false; } } });
    const ua = cl((s - CH[A].a) / CH[A].len), ub = cl((s - CH[B].a) / CH[B].len);
    const mb = pose(B, ub, clock, dt), ma = A !== B ? pose(A, ua, clock, dt) : null;
    if (ma) morph(ma, mb, t); else if (entry < 1) morph(null, mb, entry); else shrink(mb, 1);
    // camera
    const e = io(t), vb = view(B, ub), va = A !== B ? view(A, ua) : vb, n = {};
    for (const q in vb) n[q] = mix(va[q], vb[q], e);
    ex += (px - ex) * Math.min(1, dt * 3); ey += (py - ey) * Math.min(1, dt * 3);
    if (!dragging) { drag += vd; vd *= .92; drag *= 1 - Math.min(1, dt * .9); }
    const pull = 1 + .22 * Math.sin(Math.PI * (A !== B ? e : 0)), yaw = n.yaw + ex * .16 + drag, pit = cl(n.pit + ey * .06, .05, 1.35), rr = n.r * pull;
    cam.position.set(n.x + rr * Math.cos(pit) * Math.sin(yaw), n.y + rr * Math.sin(pit), n.z + rr * Math.cos(pit) * Math.cos(yaw));
    cam.lookAt(n.x, n.y, n.z); cam.fov = n.fov; cam.aspect = W / H;
    cam.setViewOffset(W, H, n.sx * W, n.sy * H, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    // backdrop: the next colour opens as a circle behind the parts; the first one opens out of the photo
    const half = t >= .5 ? B : A, dark = isDark(half), cut0 = k === 0 && hole < 1;
    if (shownBg !== A + '-' + B + darkUI()) { shownBg = A + '-' + B + darkUI(); bgU.a.value.copy(hex(bgOf(A))); bgU.b.value.copy(hex(bgOf(B))); }
    bgU.usePhoto.value = cut0 && bgU.photo.value ? 1 : 0;
    if (cut0) { const [X, Y, S] = place(holeAt(), 1), g = sg.g; bgU.rect.value.set(X, Y, S); bgU.g.value.set(g[0], g[1], g[2], g[3]); }
    if (cut0) bgU.c.value.set(W * (narrow ? .5 : .7), H * (narrow ? .33 : .5), io(hole) * Math.hypot(W, H) * .95 - 1);
    else bgU.c.value.set(W * (.5 - mix(va.sx, vb.sx, e)), narrow ? H * .335 : H * .5, A !== B ? io(P(t, .18, .6)) * Math.hypot(W, H) : 1e5);
    hullMat.color.set(bgOf(half) === '#3B3029' ? CREAM : dark ? '#0B0908' : INK);
    if (stageEl._jn !== dark + '' + cut0) { stageEl._jn = dark + '' + cut0; stageEl.style.setProperty('--jn', dark || (cut0 && !narrow && 0) ? CREAM : INK); }
    const ui = k === 0 ? P(hole, .7, .3) : 1; if (ui !== stageEl._ui) { stageEl._ui = ui; navEl.style.opacity = skipEl.style.opacity = ui; }
    const fs = W * (narrow ? .46 : .3);
    ghosts.forEach((g, i) => {
      const q = (s - CH[i].a) / CH[i].len, on = q > -.25 && q < 1.25 && (i === A || i === B) && !(i === 0 && hole < .5); g.m.visible = on; if (!on) return;
      const vis = i === 0 ? out(P(hole, .5, .5)) : P(s, CH[i].a - .1, .3), gone = i === CH.length - 1 ? 0 : P(s, CH[i].a + CH[i].len - .3, .3), w = g.w * fs, h = g.h * fs;
      g.m.material.uniforms.col.value.copy(hex(wordOf(i))); g.m.material.uniforms.o.value = vis * (1 - gone);
      g.m.position.set(mix(W * .5, W * .5 - w, q * .7 + .15), H * (narrow ? .27 : .34) - h * .5, 0); g.m.scale.set(w, h, 1);
    });
    // text
    arts.forEach((a, i) => {
      const x0 = CH[i].a + (i ? .2 : .5), x1 = CH[i].a + CH[i].len - .32, on = s > x0 - .05 && s < x1 + .32 || i === CH.length - 1 && s > x0; a.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
      const tin = P(s, x0, .42), tout = i === CH.length - 1 ? 0 : P(s, x1, .26);
      a.style.setProperty('--jc', isDark(i) ? CREAM : INK); words(a, tin, tout);
      const kids = a._k || (a._k = [...a.children].filter(x => !x.matches('.split')));
      kids.forEach((x, j) => rise(x, P(tin, .12 + j * .1, .45), P(tout, j * .06, .6)));
    });
    if (half !== curK) { curK = half; dots.forEach((d, i) => i === half ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')); }
    [ma, mb].forEach((m, j) => { if (!m || !CH[j ? B : A].label) return; const show = m.ex > CH[j ? B : A].label && (A === B); if (show || m.lab) labels(m, j ? B : A, show); m.lab = show; });
    if (Q[tier][1] && (A !== B || k === 0 && s < .9 || (odd ^= 1))) R.shadowMap.needsUpdate = true;   // shadows of a slow scene can lag one frame
    // a plain background is just a clear; the full-screen shader only runs while a circle or the photo is showing
    const plain = !cut0 && A === B; bgMesh.visible = !plain;
    if (plain) R.setClearColor(bgOf(B), 1);
    R.info.reset(); R.clear(); R.render(back2d, ortho); R.clearDepth(); R.render(scene, cam);
  }

  // ---------- loop: only runs while the hero or the journey is on screen ----------
  let sp = null, ss = null, last = 0, clock = 0, running = false, late = 0, frames = 0, busy = 0, skip = 0, slow = 0, warmup = 0;
  const heavy = () => scrollY < jTop + journey.offsetHeight;
  function step(now, force) {
    const dt = force ? 1 / 60 : Math.min(.05, (now - last) / 1000 || .016); last = now; clock += dt;
    const p = (scrollY - pinY) / vh, s = (scrollY - jTop) / vh, k = force ? 1 : 1 - Math.exp(-dt * 10);
    sp = sp === null || Math.abs(p - sp) > 3 ? p : sp + (p - sp) * k; ss = ss === null || Math.abs(s - ss) > 3 ? s : ss + (s - ss) * k;
    drawPortal(sp);
    if (sp >= holeAt() - .02) drawJourney(cl(ss + .02, 0, TOTAL - .001), clock, dt);
    // running late while moving? after two slow stretches in a row take one step down
    if (!force && moving && ss > 0 && now - step.t < 200 && ++warmup > 8) { late += now - step.t; if (++frames === 30) { slow = late / 30 > 22 ? slow + 1 : 0; if (slow > 1 && tier < Q.length - 1) { tier++; slow = 0; warmup = 0; sun.castShadow = !!Q[tier][1]; } frames = 0; late = 0; } }
    step.t = now;
  }
  function loop(now) {
    if (window.__freeze) { running = false; return; }
    const p = (scrollY - pinY) / vh, was = moving;
    moving = dragging || now - busy < 160 || Math.abs(p - sp) > .003;
    if (moving && !was) { warmup = 0; frames = 0; late = 0; }
    // at rest: full sharpness, and fewer frames are plenty for the idle motion
    if (!moving && !was && (skip = (skip + 1) % (tier > 1 ? 4 : 2))) { requestAnimationFrame(loop); return; }
    sharpen(); step(now); if (heavy() && !document.hidden) requestAnimationFrame(loop); else running = false;
  }
  function kick() { if (!running && heavy() && !window.__freeze) { running = true; last = step.t = performance.now(); requestAnimationFrame(loop); } }
  addEventListener('scroll', () => { busy = performance.now(); kick(); extras(); }, { passive: true }); document.addEventListener('visibilitychange', kick);
  addEventListener('themechange', () => { if (!running) step(performance.now(), true); });
  addEventListener('resize', () => { layout(); layoutOff(); extras(); kick(); });

  // small touches further down the page
  const ep = $('.exp-photo img'), cs = $('.contact .retro-sun'), ct = $('.contact');
  const band = $('.exp-band'), bandIn = $('.exp-band .ph-in'), off = $('.off'), offView = $('.off-view'), track = $('.off-grid'), cards = $$('.off-grid .ph').map(f => ({ f, img: f.querySelector('img') }));
  let run = 0;
  function layoutOff() { run = Math.max(0, track.scrollWidth - W); off.style.height = offView.offsetHeight + run + 'px'; cards.forEach(c => { c.x = c.f.offsetLeft; c.w = c.f.offsetWidth; }); }
  function extras() {
    if (band) { const r = band.getBoundingClientRect(); if (r.top < H && r.bottom > 0) { const q = io(P(H - r.top, H * .05, H * .8)); bandIn.style.transform = q < 1 ? `scale(${mix(.62, 1, q)})` : ''; bandIn.style.borderRadius = q < 1 ? mix(40, 0, q) + 'px' : ''; } }
    if (run) { const r = off.getBoundingClientRect(); if (r.top < H && r.bottom > 0) { const x = cl(-r.top, 0, run); track.style.transform = `translate3d(${-x}px,0,0)`; cards.forEach(c => { const q = (c.x - x + c.w / 2) / W - .5; if (q > -1 && q < 1) c.img.style.transform = `translate3d(${(-q * 9).toFixed(2)}%,0,0) scale(1.14)`; }); } }
    if (cs) { const r = ct.getBoundingClientRect(); if (r.top < H && r.bottom > 0) cs.style.transform = `scale(${mix(.45, 1.12, out(P(H - r.top, 0, H * 1.1)))})`; }
    if (ep) { const r = $('.exp').getBoundingClientRect(); if (r.top < H && r.bottom > 0) ep.style.objectPosition = `50% ${mix(20, 62, P(H - r.top, 0, r.height + H))}%`; }
  }

  const go = i => scrollTo({ top: jTop + (CH[i].a + CH[i].len * (i ? .45 : .5)) * vh, behavior: 'smooth' });
  dots.forEach(d => d.addEventListener('click', () => go(+d.dataset.go)));
  // keyboard users tabbing into a chapter's links are taken to that chapter
  arts.forEach((a, i) => a.addEventListener('focusin', () => { if (i !== curK) go(i); }));

  layout(); layoutOff(); document.fonts.ready.then(() => { layout(); layoutOff(); kick(); }); addEventListener('load', () => { layout(); layoutOff(); }); new ResizeObserver(() => { const j = journey.offsetTop; if (j !== jTop) layout(); }).observe(document.body);
  document.fonts.load('900 40px Fraunces').then(makeGhosts, makeGhosts);
  const warm = k => {                               // draw it once, tiny, with and without shadows, so nothing compiles mid-scroll
    build(k); M.forEach((m, i) => { m.g.visible = i === k; }); M[k].g.updateMatrixWorld(true); R.setViewport(0, 0, 8, 8);
    const keep = sun.castShadow, back = []; M[k].g.traverse(o => { if (!o.visible) { back.push(o); o.visible = true; } if (o.frustumCulled) { o.frustumCulled = false; o._c = 1; } });
    for (const c of [!keep, keep]) { sun.castShadow = c; R.shadowMap.needsUpdate = true; R.render(scene, cam); }
    if (k === 0) { ghosts.forEach(g => { g.m.visible = true; }); R.render(back2d, ortho); ghosts.forEach(g => { g.m.visible = false; }); }
    M[k].g.traverse(o => { if (o._c) { o.frustumCulled = true; o._c = 0; } }); back.forEach(o => { o.visible = false; }); M[k].g.visible = false; R.setViewport(0, 0, W, H);
  };
  cam.position.set(0, 6, 14); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  setTimeout(() => { if (sp === null || sp < holeAt()) warm(0); }, 60); build(0).g.visible = false;
  let nx = 1; const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 500 }) : f => setTimeout(f, 60);
  const more = () => { if (nx < CH.length) { if (scrollY < jTop - vh * .3) warm(nx); else if (!M[nx]) build(nx).g.visible = false; nx++; idle(more); } }; setTimeout(() => idle(more), 500);
  if (location.hash === '#work' || location.hash === '#about') setTimeout(() => $(location.hash).scrollIntoView(), 50);
  kick(); extras();
  window.__sj = { step, jump: y => { sp = ss = lastP = null; scrollTo({ top: y, behavior: 'instant' }); step(performance.now(), true); }, at: s => jTop + s * vh, pin: p => pinY + p * vh, CH, TOTAL, M, R, tier: () => tier, rest: () => { moving = false; sharpen(); }, info: () => ({ shown, own, tier, moving }) };
}
