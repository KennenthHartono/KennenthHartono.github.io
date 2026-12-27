// Low-poly, ink-outlined 3D sketches of Kennenth's projects (three.js).
// Each scene is built lazily when it nears the viewport and only renders while visible.
import * as THREE from 'three';

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = {
  orange: 0xE2622B, ink: 0x1E1A16, paper: 0xF1EADB, paper3: 0xFBF8F1, mustard: 0xE3B03C,
  blue: 0x3D5A98, green: 0x2F6B4F, steel: 0xA4A8AD, acrylic: 0x2A2622, red: 0xC8402F,
  white: 0xEDE8DC, brass: 0xC9A24B, water: 0x4F8A93, card: 0xC89B5E, rust: 0xB4431A,
};

// ---------- theme (light / dark) ----------
const isDark = () => document.documentElement.dataset.theme === 'dark';
const TH = { bg: [0xFBF8F1, 0x27221D], grid: [0xD9CFBA, 0x3F372F], line: [0x1E1A16, 0xF1EADB] };
const themed = { stages: [], grids: [], lines: [], floors: [] };
function applyTheme() {
  const d = isDark() ? 1 : 0;
  themed.stages.forEach(st => { if (st.scene.fog) st.scene.fog.color.setHex(TH.bg[d]); });
  themed.grids.forEach(g => { const m = Array.isArray(g.material) ? g.material : [g.material]; m.forEach(x => x.color.setHex(g.userData.dark ? g.userData.dark[d] : TH.grid[d])); });
  themed.lines.forEach(m => m.color.setHex(TH.line[d]));
  themed.floors.forEach(m => m.opacity = d ? .38 : .16);
  themed.stages.forEach(st => { if (st.ready) st.draw(); });
}
addEventListener('themechange', applyTheme);

// ---------- shared look: toon shading + ink edges ----------
const grad = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const matCache = {};
function mat(color) {
  if (!matCache[color]) matCache[color] = new THREE.MeshToonMaterial({ color, gradientMap: grad });
  return matCache[color];
}
const hullMat = new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide });
let HULL = 0;                                       // > 0 while building the workshop: thick comic outlines
const edgeMat = new THREE.LineBasicMaterial({ color: C.ink });
function mesh(geo, color, { edges = true, angle = 28 } = {}) {
  const m = new THREE.Mesh(geo, mat(color));
  m.castShadow = true;
  if (edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), edgeMat));
  if (edges && HULL) {
    geo.computeBoundingBox(); const d = geo.boundingBox.getSize(new THREE.Vector3());
    const h = new THREE.Mesh(geo, hullMat); h.scale.set(1 + 2 * HULL / d.x, 1 + 2 * HULL / d.y, 1 + 2 * HULL / d.z); m.add(h);
  }
  return m;
}
const box = (w, h, d, c, o) => mesh(new THREE.BoxGeometry(w, h, d), c, o);
const cyl = (rt, rb, h, c, seg = 20, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c, o);
function at(obj, x = 0, y = 0, z = 0) { obj.position.set(x, y, z); return obj; }

function shadowDisk(r = 1.4, opacity = .22) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'); const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, `rgba(30,26,22,${opacity})`); rg.addColorStop(1, 'rgba(30,26,22,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .002; return m;
}
function gridFloor(size, div, color = 0xD9CFBA) {
  if (HULL) return new THREE.Group();
  const g = new THREE.GridHelper(size, div, color, color); g.position.y = 0.001;
  if (color !== 0xD9CFBA) g.userData.dark = [color, 0x3A332C];
  themed.grids.push(g);
  g.material.vertexColors = false; const d = isDark() ? 1 : 0; g.material.color.setHex(g.userData.dark ? g.userData.dark[d] : TH.grid[d]);
  return g;
}

// ---------- one WebGL context for the whole page ----------
// Phones allow only a handful of live contexts, so every scene is drawn by the same
// renderer and copied into its own plain 2D canvas.
const SMALL = innerWidth < 760;
const GL = (() => {
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }
  r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  let W = 0, H = 0;
  return {
    draw(scene, camera, ctx, w, h, bg) {
      if (w > W || h > H) { W = Math.max(W, w); H = Math.max(H, h); r.setSize(W, H, false); }
      r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true);
      if (bg === null) r.setClearColor(0, 0); else r.setClearColor(bg, 1);
      r.render(scene, camera);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(r.domElement, 0, H - h, w, h, 0, 0, w, h);
    },
  };
})();

// ---------- a stage without its own canvas: the workshop poses and draws it ----------
function headless(el, view) {
  const s = { scene: new THREE.Group(), el, view, tags: [], explodeParts: [], ex: 0, t: 0, headless: true, kick() {}, bar: () => el.barEl || (el.barEl = el.appendChild(document.createElement('div'))) };
  s.floor = (size = 12, y = 0) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity: .2 })); f.rotation.x = -Math.PI / 2; f.position.y = y + .003; f.receiveShadow = true; s.scene.add(f); };
  s.tag = (obj, text, off = [0, .15, 0], side = 0) => { const a = new THREE.Object3D(); a.position.set(...off); obj.add(a); s.tags.push({ a, text, side }); return obj; };
  s.explodable = (groups, dist = .6) => explodeList(groups, dist, s.explodeParts);
  return s;
}
function explodeList(groups, dist, list) {
  for (const g of groups) {
    g.updateMatrixWorld(true);
    const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()); g.worldToLocal(c);
    for (const ch of g.children) {
      if (ch.isLineSegments || (ch.material && (ch.material.isMeshBasicMaterial || ch.material.isShadowMaterial))) continue;
      const bc = new THREE.Box3().setFromObject(ch).getCenter(new THREE.Vector3()); g.worldToLocal(bc);
      const dir = bc.sub(c); if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0);
      list.push({ o: ch, base: ch.position.clone(), dir: dir.normalize(), dist });
    }
  }
}

// ---------- scene runner ----------
function makeStage(el, { bg = null, fov = 30, cam = [5, 4, 6], target = [0, 1, 0], yawDrag = true, maxDpr = 0, pitch = [-0.15, 0.35], shadow = true } = {}) {
  if (el.headless) return headless(el, { fov, cam, target });
  if (!GL) { el.classList.add('no-gl'); el.textContent = 'This 3D model needs WebGL.'; return null; }
  const cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:100%;display:block';
  el.appendChild(cv);
  const ctx = cv.getContext('2d'), DPR = Math.min(devicePixelRatio || 1, maxDpr || (SMALL ? 1.5 : 1.75));

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xFFF6E6, 0x8C7F6A, 1.15));
  const sun = new THREE.DirectionalLight(0xFFFFFF, 1.6); sun.position.set(4, 8, 5);
  if (shadow) {
    sun.castShadow = true; const sz = SMALL ? 512 : 1024; sun.shadow.mapSize.set(sz, sz);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 30 });
    sun.shadow.radius = 4; sun.shadow.bias = -.0008;
  }
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(fov, 1, .05, 200);
  const tgt = new THREE.Vector3(...target);
  const base = new THREE.Vector3(...cam).sub(tgt);
  const R0 = base.length();
  let yaw = Math.atan2(base.x, base.z), pit = Math.asin(base.y / R0);
  const pit0 = pit;
  let vy = 0, dragging = false, lastX = 0, lastY = 0, idle = 0, moved = 0;
  let px = 0, py = 0, ppx = 0, ppy = 0;          // pointer parallax (target, eased)
  let scrollYaw = 0;

  let zoom = 1, stage = { ex: 0 };
  function placeCam() {
    const radius = R0 * zoom;
    const y = yaw + ppx * .22 + scrollYaw, p = pit + ppy * .1;
    camera.position.set(tgt.x + radius * Math.cos(p) * Math.sin(y), tgt.y + radius * Math.sin(p), tgt.z + radius * Math.cos(p) * Math.cos(y));
    camera.lookAt(tgt);
    const e = stage.ex || 0; if (e) camera.position.y += stage.exLift * e;
  }
  placeCam();

  cv.addEventListener('pointerdown', e => { dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    px = ((e.clientX - r.left) / r.width - .5) * 2; py = ((e.clientY - r.top) / r.height - .5) * 2; kick();
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (yawDrag) { vy = -dx * .008; yaw += vy; }
    pit = Math.min(pitch[1] + pit0, Math.max(pitch[0] + pit0 - .2, pit + dy * .005));
    idle = 0;
  });
  cv.addEventListener('pointerleave', () => { px = py = 0; });
  const end = e => { dragging = false; if (e.pointerType === 'touch') px = py = 0; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  // HTML layer for part labels
  const layer = document.createElement('div'); layer.className = 'tags3d'; el.appendChild(layer);

  stage = { scene, camera, el, hold: false, exZoom: 1.18, exLift: 0, update: null, onTap: null, t: 0, visible: false, running: false,
    tags: [], explodeParts: [], ex: 0, exTarget: 0 };
  cv.addEventListener('click', () => { if (moved < 6 && stage.onTap) { stage.onTap(); kick(); } });

  // a floor that only shows shadows
  stage.floor = (size = 12, y = 0) => {
    if (!shadow) return;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity: isDark() ? .38 : .16 })); themed.floors.push(f.material);
    f.rotation.x = -Math.PI / 2; f.position.y = y + .003; f.receiveShadow = true; scene.add(f);
  };
  // label a part: the tag follows the object, explode moves the object
  stage.tag = (obj, text, off = [0, .15, 0], side = 0) => {
    const a = new THREE.Object3D(); a.position.set(...off); obj.add(a);
    const d = document.createElement('span'); d.className = 'tag3d'; d.textContent = text; layer.appendChild(d);
    stage.tags.push({ a, d, side }); return obj;
  };
  // exploded view: push the given children out from their group's centre
  stage.explodable = (groups, dist = .6) => {
    for (const g of groups) {
      g.updateMatrixWorld(true);
      const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()); g.worldToLocal(c);
      for (const ch of g.children) {
        if (ch.isLineSegments || (ch.material && (ch.material.isMeshBasicMaterial || ch.material.isShadowMaterial))) continue;
        const bc = new THREE.Box3().setFromObject(ch).getCenter(new THREE.Vector3()); g.worldToLocal(bc);
        const dir = bc.sub(c); if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0);
        dir.normalize();
        stage.explodeParts.push({ o: ch, base: ch.position.clone(), dir, dist });
      }
    }
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Explode parts'; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', e => { e.stopPropagation(); stage.exTarget = stage.exTarget ? 0 : 1; b.setAttribute('aria-pressed', !!stage.exTarget); b.textContent = stage.exTarget ? 'Assemble' : 'Explode parts'; el.classList.toggle('exploded', !!stage.exTarget); kick(); });
    stage.assemble = () => { if (stage.exTarget) b.click(); };
    stage.bar().appendChild(b);
  };
  let barEl = null;
  stage.bar = () => { if (!barEl) { barEl = document.createElement('div'); barEl.className = 'tool3d'; el.appendChild(barEl); } return barEl; };

  function size() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    const W = Math.round(w * DPR), H = Math.round(h * DPR);
    if (cv.width === W && cv.height === H) return;
    cv.width = W; cv.height = H; camera.aspect = w / h; camera.updateProjectionMatrix();
    if (stage.ready) stage.draw();
  }
  stage.draw = () => GL.draw(scene, camera, ctx, cv.width, cv.height, bg === null ? null : TH.bg[isDark() ? 1 : 0]);
  new ResizeObserver(size).observe(el); size();

  const v3 = new THREE.Vector3();
  const clock = new THREE.Clock();
  function frame() {
    if (!stage.running) return;
    if (el._pause) { stage.running = false; return; }
    const dt = Math.min(clock.getDelta(), .05);
    if (!REDUCE) stage.t += dt;
    if (!dragging) {
      vy *= .93; yaw += vy; idle += dt;
      if (idle > 2.5 && !REDUCE && !stage.hold) yaw += dt * .12;
      if (idle > 2.5) pit += (pit0 - pit) * Math.min(1, dt * 1.5);
    }
    ppx += (px - ppx) * Math.min(1, dt * 3); ppy += (py - ppy) * Math.min(1, dt * 3);
    if (!REDUCE && !stage.hold) { const r = el.getBoundingClientRect(); const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight; scrollYaw = Math.max(-1, Math.min(1, c)) * .7; }
    zoom += ((stage.hold ? (el.clientWidth < 420 ? 1.45 : 1.25) : stage.exTarget ? stage.exZoom : 1) - zoom) * Math.min(1, dt * 4);
    placeCam();
    if (stage.update) stage.update(stage.t, REDUCE ? 0 : dt, dt);
    // explode easing
    stage.ex += (stage.exTarget - stage.ex) * (REDUCE ? 1 : Math.min(1, dt * 5));
    const e = stage.ex * stage.ex * (3 - 2 * stage.ex);
    for (const p of stage.explodeParts) p.o.position.copy(p.base).addScaledVector(p.dir, p.dist * e);
    stage.draw(); stage.ready = true;
    // labels
    if (stage.tags.length) {
      const w = el.clientWidth, h = el.clientHeight, show = stage.ex > .5;
      if (show) {
        // place labels above their part, stacking upward when two would overlap
        const L = stage.tags.map(T => {
          if (!T.w) { T.w = T.d.offsetWidth; T.h = T.d.offsetHeight; }
          T.a.getWorldPosition(v3); v3.project(camera);
          const ax = (v3.x * .5 + .5) * w, ay = (-v3.y * .5 + .5) * h;
          return { T, ax, ay, x: Math.max(4, Math.min(w - T.w - 8, T.side < 0 ? ax - T.w + 4 : T.side > 0 ? ax - 4 : ax - T.w / 2)), y: ay - T.h - 12 };
        }).sort((p, q) => q.y - p.y);
        L.forEach((p, i) => {
          for (let n = 0; n < 8; n++) {
            const hit = L.slice(0, i).find(q => p.x < q.x + q.T.w && p.x + p.T.w > q.x && p.y < q.y + q.T.h + 5 && p.y + p.T.h + 5 > q.y);
            if (!hit) break; p.y = hit.y - p.T.h - 6;
          }
          p.y = Math.max(2, p.y);
          p.T.d.style.transform = `translate(${p.x}px,${p.y}px)`;
          p.T.d.style.zIndex = Math.round(p.y);      // stems pass behind lower labels
          p.T.d.style.setProperty('--sx', Math.max(4, Math.min(p.T.w - 6, p.ax - p.x)) + 'px');
          p.T.d.style.setProperty('--sh', Math.max(0, p.ay - p.y - p.T.h) + 'px');
        });
      }
      for (const { d } of stage.tags) d.style.opacity = show ? 1 : 0;
    }
    if (REDUCE && !stage.hold && !dragging && Math.abs(vy) < 1e-4 && Math.abs(stage.exTarget - stage.ex) < .001) { stage.running = false; return; }
    requestAnimationFrame(frame);
  }
  function kick() { if (!el._pause && stage.visible && !stage.running) { stage.running = true; clock.getDelta(); requestAnimationFrame(frame); } }
  stage.kick = kick; el._stage = stage;
  themed.stages.push(stage);
  new IntersectionObserver(es => es.forEach(en => {
    stage.visible = en.isIntersecting && el.offsetParent !== null;
    if (stage.visible) kick(); else stage.running = false;
  }), { threshold: .05 }).observe(el);
  if (REDUCE) addEventListener('scroll', () => kick(), { passive: true });
  return stage;
}

// ============ 1. SELF-BALANCING ROBOT WITH GRIPPER ============
function balancer(el) {
  const s = makeStage(el, { bg: C.paper3, fov: 28, cam: [4.5, 2.5, 6.0], target: [0, 1.0, .35] });
  if (!s) return;
  s.scene.add(gridFloor(10, 20)); s.floor(10);
  const T = (p, m, txt, side) => { p.add(m); s.tag(m, txt, [0, .06, 0], side); return m; };
  const R = .42;                                   // wheel radius
  const robot = new THREE.Group(); s.scene.add(robot);
  const tilt = new THREE.Group(); tilt.position.y = R; robot.add(tilt);   // pivots on the axle

  // body: printed orange frame with slots
  const body = new THREE.Group(); tilt.add(body);
  at(body, 0, 0, 0);
  body.add(at(box(.86, .9, .62, C.orange), 0, .5, 0));
  for (let i = -1; i <= 1; i++) body.add(at(box(.05, .55, .02, C.rust, { edges: false }), i * .16, .5, .315));
  body.add(at(box(1.04, .07, .74, C.orange), 0, .99, 0));                // top deck
  T(body, at(box(.9, .04, .6, C.green), 0, 1.05, 0), 'Custom PCB', -1);
  T(body, at(box(.34, .05, .16, C.ink), -.12, 1.095, .1), 'ESP32', -1);
  T(body, at(box(.14, .05, .14, C.red), .22, 1.095, .12), 'Motor driver', 1);
  T(body, at(box(.14, .04, .14, C.blue), .22, 1.09, -.12), 'IMU', 1);
  T(body, at(box(.2, .1, .14, C.blue), -.25, 1.12, -.16), 'Buck converter', -1);
  for (const [x, z] of [[-.4, .26], [.4, .26], [-.4, -.26], [.4, -.26]]) body.add(at(cyl(.025, .025, .3, C.brass, 8, { edges: false }), x, 1.2, z));
  T(body, at(box(.5, .26, .3, C.white), 0, .62, -.47), 'Li-ion pack', 1);

  // wheels on the axle (x axis)
  const wheels = [];
  for (const side of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(side * .56, 0, 0); tilt.add(w);
    const tire = cyl(R, R, .2, C.ink, 28); tire.rotation.z = Math.PI / 2; w.add(tire);
    const rim = cyl(R * .62, R * .62, .21, C.blue, 10); rim.rotation.z = Math.PI / 2; w.add(rim);
    const hub = cyl(.07, .07, .24, C.steel, 10); hub.rotation.z = Math.PI / 2; w.add(hub);
    wheels.push(w); if (side > 0) s.tag(w, 'DC motor + wheel', [0, .5, 0]);
  }

  // gripper arm on a servo, at the front
  const shoulder = new THREE.Group(); shoulder.position.set(0, .45, .34); body.add(shoulder);
  shoulder.add(at(box(.22, .2, .16, C.steel), 0, 0, .02));
  const arm = at(box(.18, .12, .62, C.orange), 0, -.02, .36); shoulder.add(arm);
  const claw = new THREE.Group(); claw.position.set(0, -.04, .66); shoulder.add(claw);
  claw.add(at(box(.36, .1, .1, C.orange), 0, 0, 0));
  const fingers = [];
  for (const side of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(side * .16, 0, .04); claw.add(f);
    f.add(at(box(.06, .1, .34, C.orange), 0, 0, .17));
    f.add(at(box(.08, .1, .05, C.orange), -side * .03, 0, .33));
    fingers.push([f, side]);
  }
  s.tag(claw, 'Servo gripper', [0, .15, .2]);
  // a little cup to grab
  const cup = at(cyl(.12, .12, .3, C.paper3, 20), -.55, .15, 1.05); s.scene.add(cup);

  robot.add(shadowDisk(1.5));
  robot.rotation.y = -.5;
  s.explodable([body], .55); s.exZoom = 1.5; s.exLift = .8;
  wheels.forEach((w, i) => s.explodeParts.push({ o: w, base: w.position.clone(), dir: new THREE.Vector3(i ? 1 : -1, 0, 0), dist: .45 }));

  // drop-off pad for the driving game
  const pad = at(cyl(.34, .34, .02, C.mustard, 28), 1.5, .012, -1.2); pad.visible = false; s.scene.add(pad);

  // ---- drive mode: arrow keys / WASD / on-screen pad, plus a gripper that really carries the cup ----
  const key = { f: 0, b: 0, l: 0, r: 0 };
  const LOW = .62, HIGH = .12;
  let driving = false, vel = 0, carry = false, dropping = false, snap = 0, armA = .08, grip = 0, won = 0;
  const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Drive it'; btn.setAttribute('aria-pressed', 'false');
  s.bar().prepend(btn);
  const ui = document.createElement('div'); ui.className = 'drive'; ui.hidden = true;
  ui.innerHTML = '<div class="dpad"><button type="button" data-k="f" aria-label="Forward">▲</button><button type="button" data-k="l" aria-label="Turn left">◀</button><button type="button" data-k="b" aria-label="Backward">▼</button><button type="button" data-k="r" aria-label="Turn right">▶</button></div><button type="button" class="grip">Grip</button>';
  const msg = document.createElement('p'); msg.className = 'drive-msg'; msg.hidden = true; msg.setAttribute('role', 'status');
  el.append(ui, msg);
  const say = t => { msg.textContent = t; };
  const START = 'Grab the cup, drop it on the yellow pad. ' + (matchMedia('(hover: none)').matches ? 'Use the buttons.' : 'Arrow keys + space.');
  const resetCup = () => { s.scene.add(cup); cup.position.set(-.55 + Math.random() * .4, .15, 1.05); cup.rotation.set(0, 0, 0); carry = dropping = false; };
  function setDrive(on) {
    driving = s.hold = on; pad.visible = on; ui.hidden = msg.hidden = !on;
    s.bar().classList.toggle('driving', on);
    btn.textContent = on ? 'Stop' : 'Drive it'; btn.setAttribute('aria-pressed', on);
    key.f = key.b = key.l = key.r = 0; vel = 0;
    if (on) { s.assemble && s.assemble(); say(START); }
    else { robot.position.set(0, 0, 0); robot.rotation.y = -.5; resetCup(); }
    s.kick();
  }
  btn.addEventListener('click', () => setDrive(!driving));
  ui.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k, up = () => { key[k] = 0; };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); key[k] = 1; });
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault());
  });
  const tip = new THREE.Vector3();
  const tipPos = () => { claw.updateWorldMatrix(true, false); return claw.localToWorld(tip.set(0, 0, .27)); };
  function gripAction() {
    if (dropping) return;
    if (carry) { dropping = true; return; }
    const p = tipPos();
    if (Math.hypot(p.x - cup.position.x, p.z - cup.position.z) < .36) { claw.attach(cup); cup.position.set(0, -.02, .27); carry = true; say('Got it. Now to the yellow pad.'); }
    else { snap = .35; say('Too far. Line the gripper up with the cup.'); }
  }
  ui.querySelector('.grip').addEventListener('click', gripAction);
  const KEYS = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  const typing = e => /INPUT|TEXTAREA/.test(e.target.tagName);
  addEventListener('keydown', e => {
    if (!driving || !s.visible || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) { key[KEYS[e.code]] = 1; e.preventDefault(); }
    else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) gripAction(); }
    else if (e.code === 'Escape') setDrive(false);
  });
  addEventListener('keyup', e => {
    if (!driving) return;
    if (KEYS[e.code]) key[KEYS[e.code]] = 0;
    else if (e.code === 'Space' && !typing(e)) e.preventDefault();   // no click on a focused button
  });
  addEventListener('blur', () => { key.f = key.b = key.l = key.r = 0; });

  // inverted-pendulum-ish balance: a damped spring on pitch, nudged by taps and by accelerating
  let th = .1, w = 0, roll = 0;
  s.robot = robot; s.cup = cup;
  s.onTap = () => { w += (Math.random() < .5 ? -1 : 1) * 2.6; };
  s.update = (t, dtA, dtRaw) => {
    const dt = driving ? dtRaw : dtA;               // driving works with reduced motion too: the visitor asked for it
    if (!dt) { tilt.rotation.x = .04; return; }
    let push = 0;
    if (driving) {
      const want = (key.f - key.b) * 1.5, dv = (want - vel) * Math.min(1, dt * 4);
      vel += dv; push = dv / dt * 1.3;
      robot.rotation.y += (key.l - key.r) * 2.1 * dt;
      robot.position.x = Math.max(-2.1, Math.min(2.1, robot.position.x + Math.sin(robot.rotation.y) * vel * dt));
      robot.position.z = Math.max(-2.1, Math.min(2.1, robot.position.z + Math.cos(robot.rotation.y) * vel * dt));
      if (!carry) {                                 // the body nudges the cup out of the way
        const dx = cup.position.x - robot.position.x, dz = cup.position.z - robot.position.z, d = Math.hypot(dx, dz) || 1;
        if (d < .66) { cup.position.x += dx / d * (.66 - d); cup.position.z += dz / d * (.66 - d); }
        cup.position.x = Math.max(-2.2, Math.min(2.2, cup.position.x)); cup.position.z = Math.max(-2.2, Math.min(2.2, cup.position.z));
      }
    }
    if (s.ext) push = s.ext.push;                    // the workshop drives this robot around itself
    const acc = -38 * th - 5.2 * w + (REDUCE ? 0 : Math.sin(t * 1.7) * .9) + push;
    w += acc * dt; th += w * dt; th = Math.max(-.6, Math.min(.6, th));
    tilt.rotation.x = th;
    roll += (s.ext ? s.ext.v / R : driving ? vel / R : -w * 2.4) * dt;
    wheels.forEach(wl => wl.rotation.x = roll);
    tilt.position.z = driving || s.ext ? 0 : -roll * R * .25;
    if (driving) {
      snap = Math.max(0, snap - dt);
      const near = Math.hypot(robot.position.x - cup.position.x, robot.position.z - cup.position.z) < 1.7;
      const wantA = carry && !dropping ? HIGH : (near || dropping ? LOW : .2);
      armA += (wantA - armA) * Math.min(1, dt * 6);
      shoulder.rotation.x = armA - th;              // the arm servo cancels the lean
      grip += ((carry || snap ? .02 : .38) - grip) * Math.min(1, dt * 12);
      fingers.forEach(([f, side]) => f.rotation.y = side * grip);
      if (dropping && armA > LOW - .05) {
        s.scene.attach(cup); cup.position.y = .15; cup.rotation.set(0, 0, 0); carry = dropping = false;
        if (Math.hypot(cup.position.x - pad.position.x, cup.position.z - pad.position.z) < .4) { say('Delivered! Nice driving.'); won = 2.2; w += 2; }
        else say('Dropped. Try to land it on the yellow pad.');
      }
      if (won > 0 && (won -= dt) <= 0) { resetCup(); say(START); }
    } else {
      const open = (Math.sin(t * 1.1) + 1) / 2;
      fingers.forEach(([f, side]) => f.rotation.y = side * (.05 + open * .35));
      shoulder.rotation.x = .08 + Math.sin(t * .55) * .12;
    }
  };
  s.kick();
  return s;
}

// ============ 2. SCARA ARM ============
function scara(el) {
  const s = makeStage(el, { bg: C.paper3, fov: 30, cam: [5.0, 4.2, 5.8], target: [0, 1.1, .4] });
  if (!s) return;
  s.scene.add(gridFloor(8, 16)); s.floor(10);
  const tb0 = at(box(4.2, .12, 3.2, C.white), 0, .06, .3); tb0.receiveShadow = true; s.scene.add(tb0);
  const baseG = new THREE.Group(); s.scene.add(baseG);
  baseG.add(at(box(.9, .3, .9, C.ink), 0, .27, 0));
  baseG.add(at(cyl(.22, .22, 1.3, C.orange, 18), 0, 1.05, 0));             // column
  const L1 = 1.3, L2 = 1.1;
  const j1 = new THREE.Group(); j1.position.y = 1.75; baseG.add(j1);
  j1.add(at(cyl(.3, .3, .22, C.orange, 20), 0, 0, 0));
  j1.add(at(box(.34, .16, L1, C.orange), 0, 0, L1 / 2));
  const j2 = new THREE.Group(); j2.position.set(0, -.05, L1); j1.add(j2);
  j2.add(at(cyl(.26, .26, .34, C.steel, 18), 0, .04, 0));
  j2.add(at(box(.3, .14, L2, C.orange), 0, -.16, L2 / 2));
  const zAxis = new THREE.Group(); zAxis.position.set(0, 0, L2); j2.add(zAxis);
  zAxis.add(at(cyl(.12, .12, .34, C.ink, 14), 0, -.1, 0));
  const quill = new THREE.Group(); zAxis.add(quill);
  quill.add(at(cyl(.05, .05, 1.5, C.steel, 10), 0, -.15, 0));          // long enough to stay in its housing at full reach
  quill.add(at(cyl(.075, .075, .05, C.ink, 12), 0, .6, 0));             // end stop on top
  quill.add(at(box(.44, .08, .2, C.ink), 0, -.89, 0));
  const fA = at(box(.04, .24, .1, C.ink), -.18, -1.03, 0), fB = at(box(.04, .24, .1, C.ink), .18, -1.03, 0);
  quill.add(fA, fB);
  const part = at(box(.22, .22, .22, C.mustard), 0, .23, 0); s.scene.add(part);
  s.tag(baseG.children[0], 'Base + drivers', [0, .2, .3]); s.tag(baseG.children[1], 'Column', [.25, .2, 0]); s.tag(j1, 'Joint 1 (revolute)', [0, .25, 0]); s.tag(j2, 'Joint 2 (revolute)', [0, .25, 0]); s.tag(quill, 'Z-axis + gripper', [0, -1.15, 0]);
  s.explodable([baseG], .3);
  const padA = new THREE.Vector3(1.4, 0, 1.0), padB = new THREE.Vector3(-1.3, 0, 1.2);
  for (const p of [padA, padB]) { const r = at(box(.5, .02, .5, C.paper), p.x, .125, p.z); s.scene.add(r); }
  s.scene.add(shadowDisk(1.2, .18));

  function ik(p) {                                  // planar 2-link IK on x/z
    const x = p.x, z = p.z, d = Math.min(Math.hypot(x, z), L1 + L2 - .01);
    const c2 = (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), q2 = Math.acos(Math.max(-1, Math.min(1, c2)));
    const q1 = Math.atan2(x, z) - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2));
    return [q1, q2];
  }
  const ease = u => u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const H = new THREE.Vector3(.2, 0, 1.6), A = padA, B = padB;
  // [from, to, zStart, zEnd, grip, carry, seconds]
  const P = [[H, A, 0, 0, 0, 0, 1.4], [A, A, 0, 1, 0, 0, .7], [A, A, 1, 1, 1, 0, .4], [A, A, 1, 0, 1, 1, .6],
             [A, B, 0, 0, 1, 1, 1.6], [B, B, 0, 1, 1, 1, .7], [B, B, 1, 1, 0, 0, .4], [B, B, 1, 0, 0, 0, .6], [B, H, 0, 0, 0, 0, 1.2],
             [H, B, 0, 0, 0, 0, 1.2], [B, B, 0, 1, 0, 0, .7], [B, B, 1, 1, 1, 0, .4], [B, B, 1, 0, 1, 1, .6],
             [B, A, 0, 0, 1, 1, 1.6], [A, A, 0, 1, 1, 1, .7], [A, A, 1, 1, 0, 0, .4], [A, A, 1, 0, 0, 0, .6], [A, H, 0, 0, 0, 0, 1.4]];
  const total = P.reduce((a, p) => a + p[6], 0);
  const rest = new THREE.Vector3(A.x, .23, A.z);
  part.position.copy(rest); { const [a, b] = ik(A); part.rotation.y = a + b; }
  const ee = new THREE.Vector3();
  // hand control: the gripper goes where it is told, the joint angles come from the inverse kinematics above
  s.part = part; s.quill = quill;
  s.rest = rest;
  s.hand = on => {                                  // take over from wherever the arm is; on release it tidies the block away, then resumes
    if (!on) { if (s.man) s.man.home = true; return; }
    if (s.man) { s.man.home = false; return; }
    quill.updateWorldMatrix(true, false); ee.set(0, -1.05, 0); quill.localToWorld(ee); s.scene.worldToLocal(ee);
    s.man = { x: ee.x, z: ee.z, tx: ee.x, tz: ee.z, dn: Math.min(1, -quill.position.y / .42), g: s.carrying ? 1 : 0, hold: !!s.carrying, go: false };
  };
  function byHand(dt) {
    const m = s.man, k = 1 - Math.exp(-dt * 8);
    if (m.home && !m.go && m.dn <= 0) {
      if (m.hold) { m.tx = A.x; m.tz = A.z; m.go = true; }
      else if (Math.hypot(rest.x - A.x, rest.z - A.z) > .03) { m.tx = rest.x; m.tz = rest.z; m.go = true; }
      else if (Math.hypot(m.x - A.x, m.z - A.z) > .01) { m.tx = A.x; m.tz = A.z; }
      else { s.man = null; s.carrying = false; s.resume = P[0][6]; return; }
    } m.x += (m.tx - m.x) * k; m.z += (m.tz - m.z) * k;
    m.dn = Math.max(0, Math.min(1, m.dn + (m.go ? (Math.hypot(m.tx - m.x, m.tz - m.z) < .012 ? 1 : 0) : -1) * dt * 2.8));
    if (m.go && m.dn >= 1) { if (m.hold) { m.hold = false; m.did = 'drop'; } else if (Math.hypot(m.x - rest.x, m.z - rest.z) < .2) { m.hold = true; m.did = 'grab'; } else m.did = 'miss'; m.go = false; }
    m.g += ((m.hold ? 1 : 0) - m.g) * Math.min(1, dt * 14);
    const [q1, q2] = ik(m); m.q = [q1, q2]; j1.rotation.y = q1; j2.rotation.y = q2; quill.position.y = -m.dn * .42; fA.position.x = -.18 + m.g * .045; fB.position.x = .18 - m.g * .045;
    if (m.hold) { ee.set(m.x, Math.max(.23, .23 + (1 - m.dn) * .42), m.z); part.position.copy(ee); part.rotation.y = q1 + q2; rest.set(m.x, .23, m.z); } else part.position.copy(rest);
  }
  s.update = (t, dtA, dtRaw) => {
    if (s.man) return byHand(dtRaw || dtA || .016);
    let u = t % total, i = 0; while (u > P[i][6] && i < P.length - 1) { u -= P[i][6]; i++; }
    const [a, b, z0, z1, grip, carry, dur] = P[i]; const k = ease(Math.min(1, u / dur));
    const [q1, q2] = ik(a.clone().lerp(b, k));
    j1.rotation.y = q1; j2.rotation.y = q2;
    quill.position.y = -(z0 + (z1 - z0) * k) * .42;
    const g = grip ? (z0 === 1 && z1 === 1 ? k : 1) : (z0 === 1 && z1 === 1 ? 1 - k : 0);
    fA.position.x = -.18 + g * .045; fB.position.x = .18 - g * .045;     // close onto the sides of the block
    s.carrying = !!carry;
    if (carry) {
      quill.updateWorldMatrix(true, false); ee.set(0, -1.05, 0); quill.localToWorld(ee); s.scene.worldToLocal(ee);   // the arm may stand inside a scaled, moved scene
      part.position.copy(ee); part.rotation.y = q1 + q2;
      rest.set(ee.x, .23, ee.z);
    } else { part.position.copy(rest); }
  };
  s.kick();
  return s;
}

// ============ 3. DDMR IN A MAZE ============
function ddmr(el) {
  const s = makeStage(el, { bg: C.paper3, fov: 32, cam: [5.2, 8.4, 7.6], target: [0, 0, 0], pitch: [-.2, .2] });
  if (!s) return;
  const N = 5, cell = 1.2, off = -(N - 1) * cell / 2;
  const cpos = (cx, cz) => new THREE.Vector3(off + cx * cell, 0, off + cz * cell);
  s.scene.add(at(box(N * cell + .3, .08, N * cell + .3, C.white, { edges: false }), 0, -.04, 0));
  s.scene.add(gridFloor(N * cell, N, 0xE2D8C2));
  const path = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [3, 3], [3, 4], [4, 4]];
  const open = new Set();
  const key = (a, b) => [a, b].map(c => c.join(',')).sort().join('|');
  for (let i = 1; i < path.length; i++) open.add(key(path[i - 1], path[i]));
  [[[1, 2], [1, 1]], [[1, 1], [1, 0]], [[0, 2], [0, 3]], [[0, 3], [0, 4]], [[0, 4], [1, 4]], [[1, 4], [1, 3]], [[1, 3], [2, 3]], [[2, 3], [2, 4]], [[3, 1], [3, 2]], [[3, 2], [4, 2]]].forEach(([a, b]) => open.add(key(a, b)));
  const wallH = .42, wallT = .08;
  const walls = new THREE.Group(); s.scene.add(walls);
  const wall = (x, z, horiz) => walls.add(at(box(horiz ? cell + wallT : wallT, wallH, horiz ? wallT : cell + wallT, C.orange), x, wallH / 2, z));
  for (let cx = 0; cx < N; cx++) for (let cz = 0; cz < N; cz++) {
    const p = cpos(cx, cz);
    if (cx < N - 1 && !open.has(key([cx, cz], [cx + 1, cz]))) wall(p.x + cell / 2, p.z, false);
    if (cz < N - 1 && !open.has(key([cx, cz], [cx, cz + 1]))) wall(p.x, p.z + cell / 2, true);
  }
  for (let i = 0; i < N; i++) {
    const a = cpos(i, 0), b = cpos(i, N - 1), l = cpos(0, i), r = cpos(N - 1, i);
    if (i !== 0) wall(a.x, a.z - cell / 2, true);          // entrance at (0,0) south
    if (i !== N - 1) wall(b.x, b.z + cell / 2, true);      // exit at (4,4) north
    wall(l.x - cell / 2, l.z, false); wall(r.x + cell / 2, r.z, false);
  }
  // start & goal markers
  const st = cpos(0, 0), gl = cpos(4, 4);
  s.scene.add(at(box(.6, .02, .2, C.mustard, { edges: false }), st.x, .01, st.z - cell / 2 - .05));
  s.scene.add(at(box(.6, .02, .2, C.ink, { edges: false }), gl.x, .01, gl.z + cell / 2 + .05));

  // robot: two octagonal acrylic decks, ultrasonic sensors, standoffs
  const bot = new THREE.Group(); s.scene.add(bot);
  const deck = (y) => { const d = cyl(.38, .38, .04, C.acrylic, 8); d.position.y = y; d.rotation.y = Math.PI / 8; return d; };
  bot.add(deck(.1), deck(.32));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; bot.add(at(cyl(.015, .015, .22, C.brass, 6, { edges: false }), Math.cos(a) * .27, .21, Math.sin(a) * .27)); }
  { const pcb = at(box(.36, .03, .24, C.green), 0, .15, 0); bot.add(pcb); s.tag(pcb, 'Controller board'); }
  for (const a of [0, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const sn = new THREE.Group(); sn.rotation.y = a; bot.add(sn); if (a === 0) s.tag(sn, 'Ultrasonic sensor', [0, .3, .4]);
    sn.add(at(box(.2, .08, .04, C.blue), 0, .21, .36));
    for (const x of [-.05, .05]) { const eye = cyl(.03, .03, .04, C.steel, 12, { edges: false }); eye.rotation.x = Math.PI / 2; sn.add(at(eye, x, .21, .39)); }
  }
  for (const x of [-.36, .36]) { const wh = cyl(.09, .09, .05, C.ink, 16); wh.rotation.z = Math.PI / 2; bot.add(at(wh, x, .09, 0)); }
  s.bot = bot;
  const ping = new THREE.Mesh(new THREE.ConeGeometry(.22, .9, 16, 1, true), new THREE.MeshBasicMaterial({ color: C.orange, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false }));
  ping.rotation.x = -Math.PI / 2; ping.position.set(0, .21, .85); bot.add(ping);
  bot.add(shadowDisk(.55, .25));
  s.floor(10);
  s.explodable([bot], .35);

  // waypoints: enter at the door, run the path, leave by the other door
  const pts = [st.clone().add(new THREE.Vector3(0, 0, -cell * .38)), ...path.map(([x, z]) => cpos(x, z)), gl.clone().add(new THREE.Vector3(0, 0, cell * .38))];
  const run = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const a = pts[i].clone().sub(pts[i - 1]), b = pts[i + 1].clone().sub(pts[i]); if (Math.abs(a.x * b.z - a.z * b.x) > 1e-4) run.push(pts[i]); } run.push(pts[pts.length - 1]);
  // a timeline of moves: drive a straight, stop, turn on the spot, drive on
  const plan = []; let T0 = .5, ang = 0; const soft = x => x * x * (3 - 2 * x);
  for (let i = 1; i < run.length; i++) {
    const A = run[i - 1], B = run[i], w = Math.atan2(B.x - A.x, B.z - A.z), df = Math.atan2(Math.sin(w - ang), Math.cos(w - ang));
    if (i > 1) { const d = .12 + Math.abs(df) * .34; plan.push({ t: T0, d, A, B: A, a: ang, b: ang + df }); T0 += d; } ang += df;
    const d = .3 + A.distanceTo(B) / 1.05; plan.push({ t: T0, d, A, B, a: ang, b: ang }); T0 += d;
  }
  const cycle = T0 + 1.1;
  const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => p.clone().setY(.02))), new THREE.LineDashedMaterial({ color: C.rust, dashSize: .12, gapSize: .1 }));
  trail.computeLineDistances(); s.scene.add(trail);
  s.update = (t) => {
    const u = ((t % cycle) + cycle) % cycle, q = plan.find(m => u < m.t + m.d) || plan[plan.length - 1], k = soft(Math.min(1, Math.max(0, (u - q.t) / q.d)));
    bot.position.copy(q.A).lerp(q.B, k); bot.rotation.y = q.a + (q.b - q.a) * k;
    const show = soft(Math.min(1, u / .45)) * (1 - soft(Math.min(1, Math.max(0, (u - T0 - .35) / .45)))); bot.scale.setScalar(Math.max(.001, show));
    ping.material.opacity = .12 + .18 * (Math.sin(t * 9) * .5 + .5);
  };
  s.kick();
  return s;
}

// ============ 4. THREE DRONES CARRYING A BOX ============
function drones(el) {
  const s = makeStage(el, { bg: C.paper3, fov: 32, cam: [7, 5.2, 8], target: [0, 1.6, 0] });
  if (!s) return;
  s.scene.add(gridFloor(14, 28)); s.floor(16);
  const pillar = at(cyl(.45, .45, 3.2, HULL ? C.white : C.orange, 18), 0, 1.6, 0); s.scene.add(pillar);
  s.scene.add(at(box(1.4, .6, .6, C.rust), 2.6, .3, -2.2));
  const goal = new THREE.Group(); goal.position.set(-3, .01, 2.4); s.scene.add(goal);
  goal.add(at(box(1.2, .02, 1.2, C.mustard, { edges: false }), 0, 0, 0));
  goal.add(at(box(1.0, .03, .08, C.ink, { edges: false }), 0, .01, 0)); const g2 = at(box(1.0, .03, .08, C.ink, { edges: false }), 0, .01, 0); g2.rotation.y = Math.PI / 2; goal.add(g2);

  function quad() {
    const q = new THREE.Group();
    q.add(at(box(.34, .12, .34, C.ink), 0, 0, 0));
    q.add(at(box(.14, .06, .2, C.mustard), 0, .09, 0));
    const props = [];
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const arm = box(.62, .04, .06, C.acrylic, { edges: false }); arm.rotation.y = -a; arm.position.set(Math.cos(a) * .3, 0, Math.sin(a) * .3); q.add(arm);
      q.add(at(cyl(.06, .06, .1, C.orange, 10), Math.cos(a) * .56, .05, Math.sin(a) * .56));
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .01, 20), new THREE.MeshBasicMaterial({ color: C.ink, transparent: true, opacity: .22, depthWrite: false }));
      p.position.set(Math.cos(a) * .56, .12, Math.sin(a) * .56); q.add(p);
      const blade = box(.44, .01, .05, C.ink, { edges: false }); blade.position.copy(p.position); q.add(blade); props.push(blade);
    }
    q.userData.props = props; return q;
  }
  const team = new THREE.Group(); s.scene.add(team);
  const payload = at(box(.6, .45, .6, C.card), 0, 0, 0); team.add(payload);
  const qs = [0, 1, 2].map(i => { const q = quad(); const a = i * Math.PI * 2 / 3; q.userData.off = new THREE.Vector3(Math.cos(a) * 1.05, 1.5, Math.sin(a) * 1.05); team.add(q); return q; });
  const cables = qs.map(() => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: C.ink })); team.add(l); return l; });
  const sh = shadowDisk(1.6, .18); s.scene.add(sh);

  s.update = (t, dt) => {
    const a = t * .35;
    const px = Math.cos(a) * 3.0, pz = Math.sin(a * 1) * 2.4;
    team.position.set(px, 1.6 + Math.sin(t * 1.3) * .12, pz);
    team.rotation.y = -a;
    payload.rotation.z = Math.sin(t * 1.7) * .06; payload.position.y = Math.sin(t * 2.1) * .04;
    sh.position.set(px, .005, pz);
    qs.forEach((q, i) => {
      q.position.copy(q.userData.off).add(new THREE.Vector3(0, Math.sin(t * 2 + i) * .06, 0));
      q.rotation.x = Math.sin(t + i) * .06; q.rotation.z = Math.cos(t * .8 + i) * .06;
      q.userData.props.forEach((p, j) => p.rotation.y = t * 40 * (j % 2 ? 1 : -1));
      const top = q.position.clone().add(new THREE.Vector3(0, -.06, 0));
      const corner = new THREE.Vector3(Math.sign(q.userData.off.x) * .25, payload.position.y + .22, Math.sign(q.userData.off.z || 1) * .25);
      const cp = cables[i].geometry.attributes.position; cp.setXYZ(0, top.x, top.y, top.z); cp.setXYZ(1, corner.x, corner.y, corner.z); cp.needsUpdate = true;
    });
  };
  s.kick();
  return s;
}

// ============ 5. WAE TAMBAK FLOATING UNIT ============
function solarTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
  const g = cv.getContext('2d'); g.fillStyle = '#1E2E57'; g.fillRect(0, 0, 256, 160);
  g.strokeStyle = '#9FB3D9'; g.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 160); g.stroke(); }
  for (let y = 0; y <= 160; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function wae(el) {
  const s = makeStage(el, { bg: C.paper3, fov: 30, cam: [5.8, 3.6, 6.4], target: [0, .7, 0] });
  if (!s) return;
  // pond water
  s.scene.fog = new THREE.Fog(TH.bg[isDark() ? 1 : 0], 7, 15);
  const wg = HULL ? new THREE.PlaneGeometry(6.8, 6.8, 26, 26) : new THREE.PlaneGeometry(30, 30, 60, 60); wg.rotateX(-Math.PI / 2);
  if (HULL) {                                       // the workshop shows a round slice of the pond instead of open water
    const a = wg.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / 3.4, z = a.getZ(i) / 3.4; a.setX(i, x * Math.sqrt(1 - z * z / 2) * 3.4); a.setZ(i, z * Math.sqrt(1 - x * x / 2) * 3.4); }
    s.scene.add(at(cyl(3.42, 3.2, .7, 0x2F6B73, 48), 0, -.46, 0));
  }
  const water = new THREE.Mesh(wg, new THREE.MeshToonMaterial({ color: C.water, gradientMap: grad, transparent: true, opacity: .92 }));
  water.receiveShadow = true; s.scene.add(water);
  const wpos = wg.attributes.position, base = wpos.array.slice();
  // floating unit
  const unit = new THREE.Group(); s.scene.add(unit);
  for (const z of [-.75, .75]) {
    const p = cyl(.32, .32, 2.6, C.orange, 22); p.rotation.z = Math.PI / 2; unit.add(at(p, 0, .12, z));
    for (const x of [-1.32, 1.32]) { const cap = cyl(.33, .33, .08, C.red, 22); cap.rotation.z = Math.PI / 2; unit.add(at(cap, x, .12, z)); }
  }
  const alu = C.steel;
  for (const z of [-.75, .75]) unit.add(at(box(2.4, .07, .07, alu), 0, .5, z));
  for (const x of [-1.05, 0, 1.05]) unit.add(at(box(.07, .07, 1.6, alu), x, .5, 0));
  for (const [x, z] of [[-1.05, -.75], [1.05, -.75], [-1.05, .75], [1.05, .75]]) unit.add(at(box(.06, .42, .06, alu), x, .32, z));
  // control box with front panel
  const cb = new THREE.Group(); cb.position.set(.2, 1.0, 0); unit.add(cb);
  cb.add(at(box(.9, .9, .62, C.white), 0, 0, 0));
  cb.add(at(box(.88, .16, .02, C.blue, { edges: false }), 0, -.1, .32));
  cb.add(at(box(.88, .06, .02, C.orange, { edges: false }), 0, -.22, .32));
  cb.add(at(box(.18, .18, .02, C.ink, { edges: false }), -.24, .22, .32));
  for (const x of [.12, .3]) cb.add(at(cyl(.035, .035, .03, x > .2 ? 0x3E8E5A : C.mustard, 10, { edges: false }), x, .22, .32).rotateX(Math.PI / 2));
  // tilted solar panel on a mast
  unit.add(at(box(.06, .8, .06, alu), -.85, .9, 0));
  const panel = new THREE.Group(); panel.position.set(-.85, 1.35, 0); panel.rotation.z = .42; unit.add(panel);
  const pv = new THREE.Mesh(new THREE.BoxGeometry(1.5, .05, 1.1), [mat(alu), mat(alu), new THREE.MeshToonMaterial({ map: solarTexture(), gradientMap: grad }), mat(alu), mat(alu), mat(alu)]);
  pv.add(new THREE.LineSegments(new THREE.EdgesGeometry(pv.geometry), edgeMat)); panel.add(pv);
  // hydrokinetic turbine at the back, half submerged
  const tb = new THREE.Group(); tb.position.set(1.55, .05, 0); unit.add(tb);
  const hub = cyl(.08, .08, .2, C.ink, 12); hub.rotation.z = Math.PI / 2; tb.add(hub);
  const rotor = new THREE.Group(); tb.add(rotor);
  for (let i = 0; i < 3; i++) { const b = box(.04, .5, .14, C.mustard); b.position.y = .22; const arm = new THREE.Group(); arm.rotation.x = i * Math.PI * 2 / 3; arm.add(b); rotor.add(arm); }
  // sensor probes hanging into the water
  for (const z of [-.3, .3]) unit.add(at(cyl(.03, .03, .7, C.ink, 8, { edges: false }), -.2, .05, z));
  s.tag(panel, 'Solar panel', [0, .2, 0]); s.tag(cb, 'Controller + AIoT', [0, .55, 0]); s.tag(tb, 'Hydrokinetic turbine', [0, .45, 0]); s.tag(unit.children[0], 'Pontoon', [0, .4, 0]); s.tag(unit.children[unit.children.length - 1], 'DO / pH probes', [0, -.2, 0]);
  s.explodable([unit], .45);

  s.update = (t) => {
    for (let i = 0; i < wpos.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2];
      wpos.array[i * 3 + 1] = Math.sin(x * .9 + t * 1.2) * .05 + Math.cos(z * 1.1 + t * .9) * .05;
    }
    wpos.needsUpdate = true; wg.computeVertexNormals();
    unit.position.y = Math.sin(t * 1.1) * .05;
    unit.rotation.x = Math.sin(t * .9) * .025; unit.rotation.z = Math.cos(t * .7) * .02;
    rotor.rotation.x = t * 3;
  };
  s.kick();
  return s;
}



// ---------- little parts used by the hero orbit and the intro burst ----------
const gear = () => { const g = new THREE.Group(); g.add(cyl(.26, .26, .12, C.orange, 18)); for (let i = 0; i < 10; i++) { const t = box(.1, .12, .12, C.orange); const a = i / 10 * Math.PI * 2; t.position.set(Math.cos(a) * .3, 0, Math.sin(a) * .3); t.rotation.y = -a; g.add(t); } g.add(at(cyl(.08, .08, .14, C.ink, 12), 0, 0, 0)); g.rotation.x = Math.PI / 2; const w = new THREE.Group(); w.add(g); return w; };
const chip = () => { const g = new THREE.Group(); g.add(box(.5, .08, .5, C.ink)); g.add(at(box(.22, .02, .22, C.steel, { edges: false }), 0, .05, 0)); for (let i = -2; i <= 2; i++) for (const sd of [-1, 1]) { g.add(at(box(.04, .03, .12, C.brass, { edges: false }), i * .09, -.02, sd * .3)); g.add(at(box(.12, .03, .04, C.brass, { edges: false }), sd * .3, -.02, i * .09)); } return g; };
const wheel = () => { const g = new THREE.Group(); const t = cyl(.3, .3, .14, C.ink, 22); t.rotation.z = Math.PI / 2; g.add(t); const r = cyl(.18, .18, .15, C.blue, 8); r.rotation.z = Math.PI / 2; g.add(r); return g; };
const drone = () => { const g = new THREE.Group(); g.add(box(.2, .08, .2, C.ink)); const props = []; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const arm = box(.36, .03, .04, C.acrylic, { edges: false }); arm.rotation.y = -a; arm.position.set(Math.cos(a) * .17, 0, Math.sin(a) * .17); g.add(arm); const p = box(.24, .01, .04, C.orange, { edges: false }); p.position.set(Math.cos(a) * .33, .05, Math.sin(a) * .33); g.add(p); props.push(p); } g.userData.props = props; return g; };
const lock = () => { const g = new THREE.Group(); g.add(at(box(.38, .3, .14, C.mustard), 0, 0, 0)); const sh = new THREE.Mesh(new THREE.TorusGeometry(.13, .035, 8, 20, Math.PI), mat(C.steel)); sh.position.y = .15; g.add(sh); g.add(at(cyl(.035, .035, .16, C.ink, 8, { edges: false }), 0, -.02, .07).rotateX(Math.PI / 2)); return g; };
const chain = () => { const g = new THREE.Group(); [[-.26, 0], [0, .12], [.26, 0]].forEach(([x, y], i) => g.add(at(box(.2, .2, .2, i === 1 ? C.orange : C.blue), x, y, 0))); return g; };
const servo = () => { const g = new THREE.Group(); g.add(box(.42, .22, .22, C.blue)); g.add(at(cyl(.07, .07, .08, C.white, 12), .1, .15, 0)); g.add(at(box(.3, .03, .06, C.white, { edges: false }), .1, .2, 0)); return g; };
const bolt = () => { const g = new THREE.Group(); g.add(at(cyl(.16, .16, .1, C.steel, 6), 0, .2, 0)); g.add(cyl(.07, .07, .42, C.steel, 10)); return g; };


// ============ HERO: PORTRAIT WITH ORBITING OBJECTS ============
function orbit(el) {
  const s = makeStage(el, { bg: null, fov: 34, cam: [0, 1.15, 12.3], target: [0, 0, 0], pitch: [-.25, .3], shadow: false, maxDpr: 2 });
  if (!s) return;
  // portrait disc, always facing the camera
  const face = new THREE.Group(); s.scene.add(face);
  // the portrait itself is an ordinary image under this canvas (always sharp); this invisible disc
  // only hides the objects that pass behind it
  const mask = new THREE.Mesh(new THREE.CircleGeometry(1.64, 72), new THREE.MeshBasicMaterial({ colorWrite: false }));
  mask.renderOrder = -1; face.add(mask);

  // tilted orbit system
  const sys = new THREE.Group(); sys.rotation.set(.38, 0, -.16); s.scene.add(sys);
  const R = 2.55;
  const path = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 120 }, (_, i) => new THREE.Vector3(Math.cos(i / 120 * Math.PI * 2) * R, 0, Math.sin(i / 120 * Math.PI * 2) * R))),
    new THREE.LineDashedMaterial({ color: TH.line[isDark() ? 1 : 0], dashSize: .08, gapSize: .08 }));
  themed.lines.push(path.material);
  path.computeLineDistances(); sys.add(path);
  const sys2 = new THREE.Group(); sys2.rotation.set(-.5, 0, .5); s.scene.add(sys2);
  const R2 = 3.15;
  const path2 = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 140 }, (_, i) => new THREE.Vector3(Math.cos(i / 140 * Math.PI * 2) * R2, 0, Math.sin(i / 140 * Math.PI * 2) * R2))),
    new THREE.LineDashedMaterial({ color: C.rust, dashSize: .04, gapSize: .12 }));
  path2.computeLineDistances(); sys2.add(path2);

  const items = [];
  [gear, chip, wheel, drone, lock, chain].forEach((f, i) => { const o = f(); sys.add(o); items.push({ o, sys: 0, a: i / 6 * Math.PI * 2, sp: .9 + (i % 3) * .5 }); });
  [servo, bolt, gear].forEach((f, i) => { const o = f(); o.scale.setScalar(.75); sys2.add(o); items.push({ o, sys: 1, a: i / 3 * Math.PI * 2 + .6, sp: 1.3 }); });
  // a few retro "sparkles"
  const sparks = [];
  for (let i = 0; i < 14; i++) { const sp = new THREE.Mesh(new THREE.OctahedronGeometry(.05), new THREE.MeshBasicMaterial({ color: i % 2 ? C.orange : TH.line[isDark() ? 1 : 0] })); if (!(i % 2)) themed.lines.push(sp.material); sp.position.set((Math.random() - .5) * 7, (Math.random() - .5) * 5, (Math.random() - .5) * 3 - 1); s.scene.add(sp); sparks.push(sp); }

  let boost = 0;
  s.onTap = () => { boost = 3.5; };
  s.update = (t, dt) => {
    face.quaternion.copy(s.camera.quaternion);
    boost *= dt ? Math.pow(.25, dt) : 1;
    const v = .35 + boost;
    items.forEach(it => {
      it.a += dt * v * (it.sys ? -.7 : 1);
      const r = it.sys ? R2 : R;
      it.o.position.set(Math.cos(it.a) * r, 0, Math.sin(it.a) * r);
      it.o.rotation.y += dt * it.sp; it.o.rotation.x = Math.sin(t * it.sp) * .4;
      if (it.o.userData.props) it.o.userData.props.forEach((p, j) => p.rotation.y = t * 30 * (j % 2 ? 1 : -1));
    });
    path.material.dashOffset = -t * .2;
    sparks.forEach((sp, i) => { sp.rotation.y = t * 2 + i; sp.scale.setScalar(.6 + .5 * Math.abs(Math.sin(t * 1.5 + i))); });
  };
  s.kick();
  return s;
}

// ============ MOGI ROBOT: LIDAR SWEEP + RED BALL ============
function mogi(el) {
  const s = makeStage(el, { bg: C.paper3, fov: 32, cam: [7.2, 6.8, 7.8], target: [0, 0, 0] });
  if (!s) return;
  s.scene.add(gridFloor(10, 20)); s.floor(12);
  const walls = [[0, -3, 6.4, .14], [0, 3, 6.4, .14], [-3.2, 0, .14, 6], [3.2, 0, .14, 6], [-.25, -.5, 1.6, .14], [.55, .3, .14, 1.4]];
  walls.forEach(([x, z, w, d]) => s.scene.add(at(box(w, .6, d, 0xD69A92), x, .3, z)));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.28, 24, 16), mat(C.red)); ball.position.set(2.45, .28, -2.25); s.scene.add(ball);
  const tag = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.75, .75, .75)), new THREE.LineBasicMaterial({ color: C.orange }));
  tag.position.copy(ball.position); s.scene.add(tag);
  const bot = new THREE.Group(); s.scene.add(bot);
  bot.add(at(box(.7, .18, .9, C.ink), 0, .2, 0));
  bot.add(at(box(.6, .06, .8, C.orange), 0, .32, 0));
  for (const x of [-.4, .4]) { const w = cyl(.17, .17, .08, C.ink, 18); w.rotation.z = Math.PI / 2; bot.add(at(w, x, .17, .2)); }
  bot.add(at(cyl(.06, .06, .1, C.steel, 10), 0, .1, -.32));
  { const cam = at(box(.18, .12, .08, C.blue), 0, .42, .43); bot.add(cam); s.tag(cam, 'Camera'); }
  const lidar = new THREE.Group(); lidar.position.set(0, .45, 0); bot.add(lidar);
  lidar.add(cyl(.12, .12, .14, C.ink, 18));
  lidar.add(at(cyl(.1, .1, .04, C.mustard, 18, { edges: false }), 0, .09, 0));
  // scanning fan
  const RAYS = 26, REACH = 2.6, fanGeo = new THREE.BufferGeometry(), fp = new Float32Array((RAYS + 2) * 3), idx = [];
  for (let i = 1; i <= RAYS; i++) idx.push(0, i, i + 1);
  fanGeo.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fanGeo.setIndex(idx);
  const fan = new THREE.Mesh(fanGeo, new THREE.MeshBasicMaterial({ color: C.orange, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false }));
  fan.frustumCulled = false; s.scene.add(fan);
  // distance from (x, z) along a direction to the nearest wall: the scan stops there, like a real LiDAR
  const reach = (x, z, dx, dz) => walls.reduce((best, [wx, wz, w, d]) => {
    const ax = (wx - w / 2 - x) / dx, bx = (wx + w / 2 - x) / dx, az = (wz - d / 2 - z) / dz, bz = (wz + d / 2 - z) / dz;
    const near = Math.max(Math.min(ax, bx), Math.min(az, bz)), far = Math.min(Math.max(ax, bx), Math.max(az, bz));
    return near > 0 && near <= far ? Math.min(best, near) : best;
  }, REACH);
  s.tag(lidar, 'LiDAR', [0, .2, 0]); s.tag(bot.children[0], 'Chassis', [.4, 0, 0]);
  bot.add(shadowDisk(.8, .25));
  s.explodable([bot], .4);
  s.update = (t) => {
    const a = t * .45;
    bot.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 1.95);   // a loop around the inner walls
    bot.rotation.y = Math.atan2(-2.2 * Math.sin(a), 1.95 * Math.cos(a));
    lidar.rotation.y = t * 6;
    const x = bot.position.x, z = bot.position.z; fp.set([x, .48, z]);
    for (let i = 0; i <= RAYS; i++) { const h = t * 6 + bot.rotation.y + i / RAYS * .9, dx = Math.sin(h) || 1e-6, dz = Math.cos(h) || 1e-6, d = reach(x, z, dx, dz); fp.set([x + dx * d, .48, z + dz * d], i * 3 + 3); }
    fanGeo.attributes.position.needsUpdate = true;
    const toBall = ball.position.clone().sub(bot.position); const fwd = new THREE.Vector3(Math.sin(bot.rotation.y), 0, Math.cos(bot.rotation.y));
    const seen = toBall.normalize().dot(fwd) > .55;
    tag.visible = seen || (Math.sin(t * 6) > .6);
    tag.rotation.y = t;
  };
  s.kick();
  return s;
}

// ============ WRO: LEGO-STYLE ROBOT ON A MAT ============
function wro(el) {
  const s = makeStage(el, { bg: C.paper3, fov: 32, cam: [6.6, 6.4, 7.6], target: [0, .2, -.3] });
  if (!s) return;
  { const m = at(box(6, .04, 4, C.white), 0, -.02, 0); m.receiveShadow = true; s.scene.add(m); }
  [[-2.2, -1.2, C.red], [-2.2, 1.2, C.green], [2.2, -1.2, C.blue], [2.2, 1.2, C.mustard]].forEach(([x, z, c]) => s.scene.add(at(box(1, .02, .8, c, { edges: false }), x, .01, z)));
  const lineMat = C.ink;
  [[0, -1.2, 4.4, .06], [0, 1.2, 4.4, .06], [-2.2, 0, .06, 2.4], [2.2, 0, .06, 2.4]].forEach(([x, z, w, d]) => s.scene.add(at(box(w, .02, d, lineMat, { edges: false }), x, .015, z)));
  // podium with 3rd place lit
  const pod = new THREE.Group(); pod.position.set(0, 0, -2.8); s.scene.add(pod);
  pod.add(at(box(.7, .9, .6, C.paper), 0, .45, 0), at(box(.7, .65, .6, C.paper), -.72, .33, 0), at(box(.7, .45, .6, C.orange), .72, .23, 0));
  const cup = new THREE.Group(); cup.position.set(.72, .46, 0); pod.add(cup);
  cup.add(at(cyl(.12, .06, .22, C.mustard, 16), 0, .2, 0), at(cyl(.05, .05, .1, C.mustard, 8), 0, .05, 0), at(box(.2, .04, .2, C.ink), 0, 0, 0));
  // brick robot
  const bot = new THREE.Group(); s.scene.add(bot);
  bot.add(at(box(.7, .3, .9, C.white), 0, .32, 0));
  bot.add(at(box(.6, .18, .5, C.ink), 0, .56, -.1));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) bot.add(at(cyl(.05, .05, .05, C.ink, 10, { edges: false }), -.12 + j * .24, .67, -.28 + i * .18));
  for (const x of [-.42, .42]) { const w = cyl(.2, .2, .12, C.ink, 18); w.rotation.z = Math.PI / 2; bot.add(at(w, x, .2, .1)); }
  { const cs = at(box(.12, .1, .12, C.red), 0, .12, .5); bot.add(cs); s.tag(cs, 'Color sensor'); }
  const arm = new THREE.Group(); arm.position.set(0, .45, .45); bot.add(arm);
  arm.add(at(box(.5, .06, .4, C.mustard), 0, 0, .2));
  s.tag(bot.children[0], 'Brick hub', [0, .45, 0]); s.tag(arm, 'Attachment arm', [0, .1, .4]);
  bot.add(shadowDisk(.7, .25));
  s.explodable([bot], .35);
  const corners = [[-2.2, -1.2], [2.2, -1.2], [2.2, 1.2], [-2.2, 1.2]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const seg = 4.4 / .9, side = 2.4 / .9, dur = [seg, side, seg, side], T = dur.reduce((a, b) => a + b);
  s.update = (t) => {
    let u = t % T, i = 0; while (u > dur[i]) { u -= dur[i]; i++; }
    const a = corners[i], b = corners[(i + 1) % 4], k = u / dur[i];
    bot.position.copy(a).lerp(b, k);
    const d = b.clone().sub(a); bot.rotation.y = Math.atan2(d.x, d.z);
    arm.rotation.x = -Math.max(0, Math.sin(t * 2.2)) * .6;
    cup.rotation.y = t;
  };
  s.kick();
  return s;
}


// ============ INTRO: PARTS BURST OUT OF THE SUN ============
function introBurst() {
  const host = document.getElementById('intro'); if (!host) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setClearColor(0, 0);
  const cv = renderer.domElement; cv.className = 'intro-gl'; host.appendChild(cv);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xFFF6E6, 0x8C7F6A, 1.2));
  const sun = new THREE.DirectionalLight(0xFFFFFF, 1.6); sun.position.set(3, 6, 8); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 100); camera.position.set(0, 0, 12);
  const size = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  size(); addEventListener('resize', size);
  const makers = [gear, chip, wheel, drone, lock, chain, servo, bolt];
  const parts = [];
  const N = innerWidth < 700 ? 14 : 22;
  for (let i = 0; i < N; i++) {
    const o = makers[i % makers.length](); o.scale.setScalar(0); scene.add(o);
    const a = (i / N) * Math.PI * 2 + Math.random() * .3;
    const sp = 5 + Math.random() * 6;
    parts.push({ o, v: new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp * .8, 2 + Math.random() * 6), spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3), size: 1.1 + Math.random() * 1.2, delay: Math.random() * .12 });
  }
  let t0 = 0, go = false;
  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), .05);
    if (go) {
      const t = (performance.now() - t0) / 1000;
      for (const p of parts) {
        const u = Math.max(0, t - p.delay);
        p.o.position.copy(p.v).multiplyScalar(u).add(new THREE.Vector3(0, -2.2 * u * u, 0));
        p.o.scale.setScalar(p.size * Math.min(1, u * 7));
        p.o.rotation.x += p.spin.x * dt; p.o.rotation.y += p.spin.y * dt; p.o.rotation.z += p.spin.z * dt;
        if (p.o.userData.props) p.o.userData.props.forEach((q, j) => q.rotation.y += dt * 40 * (j % 2 ? 1 : -1));
      }
      if (t > 2.2) { renderer.dispose(); renderer.forceContextLoss(); removeEventListener('resize', size); cv.remove(); return; }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__introBurst = () => { go = true; t0 = performance.now(); clock.getDelta(); };
}

// ---------- boot: build each scene when it gets near the screen ----------
if (!REDUCE && document.getElementById('intro')) introBurst();
const builders = { orbit, balancer, scara, ddmr, mogi, drones, wae, wro };
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  io.unobserve(e.target);
  const fn = builders[e.target.dataset.scene];
  if (fn) fn(e.target);
}), { rootMargin: '300px 0px' });
document.querySelectorAll('[data-scene]').forEach(el => io.observe(el));

if (document.getElementById('shop')) {
  window.__shop = { THREE, builders, REDUCE, C, grad, mat, box, cyl, at, hullMat, isDark, setHull: v => { HULL = v; } };
  import('./workshop.js');
}
