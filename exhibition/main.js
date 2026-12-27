import { THREE, Hall, SMALL, REDUCE, cl, mix, io, PIC, hullM, toon } from './kit.js';
import { plaza, rotunda } from './halls.js';
import { machines, maze, code, water, green } from './halls2.js';
import { arena, dojang, camp, stage, archive, summit } from './halls3.js';
import { SIZES, CERTS } from './data.js';
import VOICE from './voice.js';
Object.assign(PIC, SIZES);

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const cv = $('#gl'), secs = $$('main > section[data-stop]');
let R = null; try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) {}
if (!R) { root.classList.add('flat'); $('#load').remove(); } else boot();

async function boot() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .3, 700); scene.fog = new THREE.Fog(0xF1EADB, 60, 260);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.2), sun = new THREE.DirectionalLight(0xFFFFFF, 1.6); scene.add(hemi, sun, sun.target);
  R.outputColorSpace = THREE.SRGBColorSpace; R.shadowMap.enabled = !SMALL; R.shadowMap.type = THREE.PCFShadowMap; sun.castShadow = !SMALL; sun.shadow.mapSize.setScalar(2048); Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 170 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .12;
  try { await Promise.all([document.fonts.load('900 40px Fraunces'), document.fonts.load('700 20px "JetBrains Mono"')]); } catch (e) {}

  const makers = [plaza, rotunda, machines, maze, code, water, green, arena, dojang, camp, stage, () => archive(CERTS), summit], halls = [], bar = $('#load i');
  for (const [i, f] of makers.entries()) { const h = f(); h.i = i; h.done(); scene.add(h.g); halls.push(h); bar.style.transform = `scaleX(${(i + 1) / makers.length})`; await new Promise(r => setTimeout(r)); }

  // ---------- the camera rail: one key per stretch of scrolling (in hundredths of the window height) ----------
  const keys = [], spans = {}; let T = 0;
  for (const s of secs) { const id = s.dataset.stop, h = halls.find(q => q.stops[id]); const t0 = T, off = [0, h.y, h.z]; h.stops[id].forEach(k => { if (typeof k[0] === 'string') { const m = h.pics.find(q => q.userData.pic.key === k[0]); T += k[1]; keys.push({ t: T, h, m, near: 1 }); m.userData.arrive = T; T += k[2]; keys.push({ t: T, h, m, near: .93 }); m.userData.stop = T; return; } T += keys.length ? k[0] : 0; keys.push({ t: T, h, p: [k[1], k[2] + off[1], k[3] + off[2]], l: [k[4], k[5] + off[1], k[6] + off[2]] }); }); spans[id] = [t0, T]; s.hall = h; h.first ??= t0; h.last = T; }
  secs.forEach(s => { const [a, b] = spans[s.dataset.stop]; s.style.height = `calc(${((b - a) * .62).toFixed(2)} * var(--vh))`; }); root.style.setProperty('--end', '100');
  const n = keys.length, tan = f => keys.map((k, i) => k[f].map((_, a) => { const A = keys[Math.max(0, i - 1)], B = keys[Math.min(n - 1, i + 1)]; if (i === 0 || i === n - 1) return 0; const d0 = (k[f][a] - A[f][a]) / (k.t - A.t), d1 = (B[f][a] - k[f][a]) / (B.t - k.t), w0 = B.t - k.t, w1 = k.t - A.t; return d0 * d1 <= 0 ? (d0 + d1) * .18 : (d0 * w0 + d1 * w1) / (w0 + w1); }));
  let Tp, Tl; const wq = new THREE.Quaternion(), wn = new THREE.Vector3(), wp = new THREE.Vector3();
  // stand in front of a picture, as far back as this screen needs to show all of it
  const aim = () => { const tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect, tall = cam.aspect < 1 ? .76 : .74, fill = cam.aspect < 1 ? .9 : .76, lift = cam.aspect < 1 ? .05 : .025; for (const k of keys) if (k.m) { const g = k.m.geometry.parameters, d = Math.max(g.height / 2 / tv / tall, g.width / 2 / th / fill) * k.near, up = lift * 2 * d * tv; k.m.updateWorldMatrix(true, false); k.m.getWorldQuaternion(wq); wn.set(0, 0, 1).applyQuaternion(wq); k.m.getWorldPosition(wp); k.p = [wp.x + wn.x * d, wp.y + wn.y * d + up, wp.z + wn.z * d]; k.l = [wp.x, wp.y + up, wp.z]; } 
    let turn = 0, last = 0; for (const k of keys) { const x = k.l[0] - k.p[0], y = k.l[1] - k.p[1], z = k.l[2] - k.p[2]; let w = Math.atan2(-x, -z) + turn; if (k.h.name === 'The archive' || k.h.name === 'Summit') { const n = Math.round((last - w) / (Math.PI * 2)) * Math.PI * 2; w += n; if (k.h.name === 'Summit') turn += n; } k.a = [w, Math.atan2(y, Math.hypot(x, z))]; last = w; }
    Tp = tan('p'); Tl = tan('a'); };
  const sample = (t, f, M, o) => { let i = 0; while (i < n - 2 && keys[i + 1].t <= t) i++; const A = keys[i], B = keys[i + 1], h = B.t - A.t, u = cl((t - A.t) / h), u2 = u * u, u3 = u2 * u; for (let a = 0; a < o.length; a++) o[a] = (2 * u3 - 3 * u2 + 1) * A[f][a] + (u3 - 2 * u2 + u) * h * M[i][a] + (3 * u2 - 2 * u3) * B[f][a] + (u3 - u2) * h * M[i + 1][a]; return i; };

  // ---------- sharpness, size ----------
  const D = Math.min(devicePixelRatio || 1, SMALL ? 2 : 2), Q = SMALL ? [Math.min(D, 1.75), 1.4, 1.1] : [Math.min(D, 1.75), 1.35, 1, .8]; let tier = 0, vw = 0, vh = 0, fov0 = 60, kick = 0;
  const size = () => { vw = innerWidth; vh = cv.clientHeight || innerHeight; R.setPixelRatio(Q[tier]); R.setSize(vw, vh, false); cam.aspect = vw / vh; const hf = mix(74, 50, cl(1.45 - cam.aspect)); cam.fov = Math.min(80, Math.max(50, 2 * Math.atan(Math.tan(hf * Math.PI / 360) / cam.aspect) * 180 / Math.PI)); cam.updateProjectionMatrix(); fov0 = cam.fov; aim(); };
  const unit = () => (secs[0].offsetHeight / Math.max(1, spans[secs[0].dataset.stop][1] - spans[secs[0].dataset.stop][0]));
  size(); addEventListener('resize', size);

  // ---------- pictures load when you come near ----------
  const loader = new THREE.TextureLoader(), aniso = Math.min(8, R.capabilities.getMaxAnisotropy()), all = halls.flatMap(h => h.pics);
  const ready = [], hang = (m, t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (m.userData.pic.key === 'portrait') { t.repeat.set(.88, .88); t.offset.set(.08, .1); } ready.push([m, t]); };
  const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true; all.forEach(m => { m.material.map = blank; m.material.needsUpdate = true; });
  // decoded off the main thread, then handed to the graphics card one per frame, so the walk does not hitch
  const fetchPic = m => { if (m.userData.on) return; m.userData.on = 1; const src = m.userData.pic.src, plain = () => loader.load(src, t => hang(m, t)); if (!window.createImageBitmap) return plain(); fetch(src).then(r => r.blob()).then(b => createImageBitmap(b, { imageOrientation: 'flipY' })).then(b => { const t = new THREE.Texture(b); t.flipY = false; t.needsUpdate = true; hang(m, t); }).catch(plain); };
  const hangOne = () => { if (!ready.length) return; const far = q => Math.abs((q[0].userData.arrive ?? q[0].userData.hall.first) - cur); let n = 0; ready.forEach((q, i) => { if (far(q) < far(ready[n])) n = i; }); const [m, t] = ready.splice(n, 1)[0]; R.initTexture(t); m.material.map = t; m.material.color.set(0xFFFFFF); };

  // ---------- light and air of the hall you are in ----------
  const cA = new THREE.Color(), cB = new THREE.Color(), bg = new THREE.Color();
  const air = t => { let i = halls.findIndex(h => t < h.last); if (i < 0) i = halls.length - 1; const h = halls[i], nx = halls[i + 1], pv = halls[i - 1], W = 26, [oa, ob] = h.air || [W, W], [ia, ib] = (pv && pv.air) || [W, W]; let a = h, b = h, k = 0; if (nx && t > h.last - oa) { a = h; b = nx; k = io((t - h.last + oa) / (oa + ob)); } else if (pv && t < h.first + ib) { a = pv; b = h; k = io((t - h.first + ia) / (ia + ib)); } const A = a.env, B = b.env, f = q => mix(A[q], B[q], k); bg.copy(cA.set(A.bg)).lerp(cB.set(B.bg), k); scene.background = bg; scene.fog.color.copy(bg); scene.fog.near = f('near'); scene.fog.far = f('far'); hemi.color.set(A.sky).lerp(cB.set(B.sky), k); hemi.groundColor.set(A.ground).lerp(cB.set(B.ground), k); hemi.intensity = f('hemi') * 1.75; sun.intensity = f('sun') * .86; sun.D = [0, 1, 2].map(j => mix(A.dir[j], B.dir[j], k)); return i; };

  // ---------- state ----------
  const p = [0, 0, 0], l = [0, 0], dir = new THREE.Vector3(), want = { t: 0 }; let lead = REDUCE || scrollY > 40 ? 1 : 0, cur = -1, clock = 0, lastT = performance.now(), mx = 0, my = 0, ex = 0, ey = 0, hall = -1, tour = 0, fps = 16, slow = 0, hot = null, open = false, shadowAt = 0, frame = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; });
  const read = () => { want.t = cl(scrollY / unit(), 0, T); };
  addEventListener('scroll', read, { passive: true }); read(); cur = want.t;
  const goto = (t, smooth = true) => scrollTo({ top: t * unit() + 1, behavior: smooth && !REDUCE ? 'smooth' : 'instant' });

  // ---------- floor plan ----------
  const plan = $('#plan'); halls.forEach((h, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<span>${h.name}</span><i></i>`; b.addEventListener('click', () => { plan.classList.remove('open'); $('#planBtn').setAttribute('aria-expanded', 'false'); jump(h); }); plan.append(b); h.btn = b; });
  $('#planBtn').addEventListener('click', () => { const o = plan.classList.toggle('open'); $('#planBtn').setAttribute('aria-expanded', o); });
  const veil = $('#veil'); function jump(h) { stopTour(); const t = h.first + (h.i ? 14 : 0); if (REDUCE) return goto(t, false); veil.classList.add('on'); setTimeout(() => { goto(t, false); read(); cur = want.t; setTimeout(() => veil.classList.remove('on'), 120); }, 330); }
  // the recorded voice is the clock: each caption's stretch of the walk lasts exactly as long as its sentence
  const ids = secs.map(s => s.dataset.stop), spoken = ids.every(i => VOICE[i]), voice = spoken ? new Audio() : null, GAP = .7; let part = -1, tail = 0;
  // where to stand at second s of a caption: walk between pictures, stand still while they are talked about
  const railAt = (id, s, d) => { const [a, b] = spans[id], end = d + GAP, P = [[0, a]]; let was = 0, from = a; (VOICE[id].cues || []).forEach(([c, k], i, L) => { const m = all.find(q => q.userData.pic.key === k).userData, last = i === L.length - 1, n = last ? null : all.find(q => q.userData.pic.key === L[i + 1][1]).userData, at = Math.max(c - .1, was + (m.arrive - from) / 62), nx = last ? end : L[i + 1][0] - .1, way = (last ? b - m.stop : n.arrive - m.stop) / 55, go = Math.max(at + Math.min(.7, (end - at) * .4), nx - way); P.push([at, m.arrive], [last && b - m.stop < 1 ? end : Math.min(go, end - .3), m.stop]); was = go; from = m.stop; }); P.push([end, b]); let i = 0; while (i < P.length - 2 && s >= P[i + 1][0]) i++; const [t0, r0] = P[i], [t1, r1] = P[i + 1], u = cl((s - t0) / Math.max(.01, t1 - t0)); return mix(r0, r1, VOICE[id].cues.length ? io(u) * .5 + u * .5 : u); };
  // clips are fetched whole and kept, so a weak connection cannot stop the tour half-way
  const clips = {}, clip = i => { const id = ids[i]; if (!id) return Promise.resolve(); return clips[id] || (clips[id] = fetch(VOICE[id].src).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { clips[id].url = URL.createObjectURL(b); }).catch(() => { delete clips[id]; })); };
  let gathering = false; const gather = async from => { if (gathering) return; gathering = true; for (let i = from; i < ids.length && tour; i++) await clip(i); gathering = false; };
  let vt = 0, lock = null; const awake = async on => { try { if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (!tour) lock?.release(); } else if (!on) await lock?.release(); } catch (e) { lock = null; } };
  const sing = () => { const p = voice.play(); if (p) p.catch(e => { if (e.name === 'NotAllowedError') stopTour(); }); };
  const speak = (i, from = 0) => { part = i; tail = 0; vt = 0; const c = clips[ids[i]]; voice.src = (c && c.url) || VOICE[ids[i]].src; voice.onloadedmetadata = () => { if (from) { let s = 0; while (s < voice.duration - .3 && railAt(ids[i], s, voice.duration) < from) s += .1; if (s > .3) { voice.currentTime = s; vt = s; } } }; sing(); };
  // the audio clock ticks unevenly, so walk on a clock of our own that keeps leaning towards it
  const follow = dt => { const [a, b] = spans[ids[part]], d = voice.duration; if (!d) return tour; if (voice.ended) { vt = d; tail += dt; } else { const off = voice.currentTime - vt; if (Math.abs(off) > .6) vt = Math.max(vt, voice.currentTime); else if (voice.readyState > 2) vt = Math.min(d, vt + Math.max(0, dt + off * Math.min(1, dt * 3))); } if (tail >= GAP) { if (part === ids.length - 1) { stopTour(); return b; } speak(part + 1); return b; } return cl(railAt(ids[part], vt + tail, d), a, b); };
  const tb = $('#tour'), stopTour = () => { if (tour) { tour = 0; if (voice) voice.pause(); awake(false); tb.setAttribute('aria-pressed', 'false'); tb.lastChild.textContent = 'Play tour'; } };
  if (voice) { let away = false; document.addEventListener('visibilitychange', () => { if (!tour) return; if (document.hidden) { away = true; voice.pause(); } else { away = false; awake(true); if (!voice.ended) sing(); } });
    // paused from outside (headphones out, a call, the media keys): say so on the button
    voice.addEventListener('pause', () => setTimeout(() => { if (tour && !away && voice.paused && !voice.ended) stopTour(); }, 250));
    voice.addEventListener('error', () => { if (tour && voice.error) { const i = part; clip(i).then(() => { if (!tour || part !== i) return; if (clips[ids[i]]) speak(i, tour); else stopTour(); }); } });
    const soon = () => clip(Math.max(0, ids.findIndex(q => want.t < spans[q][1]))); for (const e of ['pointerenter', 'touchstart', 'focus']) tb.addEventListener(e, soon, { passive: true }); setTimeout(() => clip(0).then(() => clip(1)), 2500); }
  let began = 0; tb.addEventListener('click', () => { if (tour) return stopTour(); if (want.t > T - 5) goto(0, false); began = performance.now(); pushed = 0; tour = 1; tour = want.t || .001; if (voice) { const i = Math.max(0, ids.findIndex(q => tour < spans[q][1])); speak(i, tour - spans[ids[i]][0] > 4 ? tour : 0); gather(i); awake(true); } tb.setAttribute('aria-pressed', 'true'); tb.lastChild.textContent = 'Pause'; });
  // only a real scroll takes over from the tour: not a brushed touchpad, a resting finger or the volume key
  let pushed = 0, pushAt = 0, ty = 0; addEventListener('wheel', e => { if (!tour) return; const now = performance.now(); if (now - began < 700) return; if (now - pushAt > 250) pushed = 0; pushAt = now; pushed += Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1); if (pushed > 60) stopTour(); }, { passive: true });
  addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true }); addEventListener('touchmove', e => { if (tour && Math.abs(e.touches[0].clientY - ty) > 28) stopTour(); }, { passive: true });
  addEventListener('keydown', e => { if (tour && (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Escape'].includes(e.key) || (e.key === ' ' && !e.target.closest?.('button,a')))) stopTour(); });
  $('#enter')?.addEventListener('click', e => { e.preventDefault(); goto(halls[1].first + 20); });

  // ---------- pictures open full size ----------
  const box = $('#box'), show = pic => { open = true; $('#boxImg').src = pic.src; $('#boxImg').alt = pic.cap; $('#boxCap').textContent = pic.cap; const a = $('#boxLink'); a.hidden = !pic.link; if (pic.link) a.href = pic.link; box.showModal(); stopTour(); };
  box.addEventListener('close', () => { open = false; }); box.addEventListener('click', e => { if (e.target === box || e.target.closest('[data-close]')) box.close(); });
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); ray.far = 60;
  const pick = (x, y) => { v2.set(x / innerWidth * 2 - 1, -(y / vh) * 2 + 1); ray.setFromCamera(v2, cam); const hs = ray.intersectObjects(all.filter(m => m.userData.hall.g.visible), false); return hs[0] && hs[0].object; };
  let dn = null; addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; });
  addEventListener('click', e => { if (open || e.target.closest('a,button,dialog') || !dn || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 8) return; const m = pick(e.clientX, e.clientY); if (m) show(m.userData.pic); });
  secs.forEach(s => { const list = s.querySelector('.pics'); if (!list) return; for (const k of list.dataset.pics.split(' ')) { const m = all.find(q => q.userData.pic.key === k); if (!m) continue; const b = document.createElement('button'); b.type = 'button'; b.textContent = m.userData.pic.cap; b.addEventListener('click', () => show(m.userData.pic)); list.append(b); } });

  // ---------- draw ----------
  const pose = t => {
    sample(t, 'p', Tp, p); sample(t, 'a', Tl, l);
    if (lead < 1) { const k = Math.pow(1 - lead, 3); p[0] -= 46 * k; p[1] += 44 * k; p[2] += 26 * k; l[0] = mix(l[0], Math.atan2(p[0], p[2]), k); l[1] = mix(l[1], -.18, k); }
    cam.position.set(...p); cam.rotation.set(l[1] - ey * .05, l[0] - ex * .09, 0, 'YXZ'); cam.updateMatrixWorld(); };
  // the world stretches a little when you rush through it
  const rush = (v, dt) => { const k = REDUCE ? 0 : cl(Math.abs(v) / 260); kick += (k * 9 - kick) * Math.min(1, dt * 4); if (Math.abs(cam.fov - fov0 - kick) > .02) { cam.fov = fov0 + kick; cam.updateProjectionMatrix(); } };
  const SEE = [[0, 1], [0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6], [5, 6, 7], [6, 7, 8], [7, 8, 9], [8, 9, 10], [9, 10, 11], [10, 11, 12], [12]];
  function render(dt) {
    ex += (mx - ex) * Math.min(1, dt * 3); ey += (my - ey) * Math.min(1, dt * 3); pose(cur); const i = air(cur), h = halls[i];
    halls.forEach((q, j) => { q.g.visible = SEE[i].includes(j) && !(i === 11 && j === 12 && cam.position.y < 26) && !(i === 10 && j === 12); if (q.g.visible) q.anim.forEach(f => f(clock, cam, id => cl((cur - spans[id][0]) / (spans[id][1] - spans[id][0])))); if (Math.abs(j - i) <= 1) q.pics.forEach(fetchPic); });
    if (i !== hall) { hall = i; halls.forEach((q, j) => { q.btn.toggleAttribute('aria-current', j === i); }); $('#where').textContent = h.name; root.dataset.dark = [3, 4, 7, 10, 11].includes(i) ? '1' : ''; }
    const f = cam.getWorldDirection(dir); sun.target.position.set(cam.position.x + f.x * 26, i === 12 ? 64 : i === 11 ? cam.position.y - 8 : h.y, cam.position.z + f.z * 26); sun.target.position.x = Math.round(sun.target.position.x / 2) * 2; sun.target.position.z = Math.round(sun.target.position.z / 2) * 2; sun.position.copy(sun.target.position).add(dir.set(...sun.D).normalize().multiplyScalar(85)); sun.target.updateMatrixWorld();
    // captions follow the scroll
    secs.forEach(s => { const [a, b] = spans[s.dataset.stop], q = s === secs[0] ? 1 : cl((cur - a) / 7), z = s === secs[secs.length - 1] ? 1 : cl((b - cur) / 6), o = cur < a - 5 || cur > b + 5 ? 0 : Math.min(q, z), c = s.card || (s.card = s.querySelector('.card')); if (c.o !== o) { c.o = o; c.style.opacity = o; c.style.transform = `translateY(${(1 - q) * 26 - (1 - z) * 18}px)`; c.style.visibility = o < .02 ? 'hidden' : 'visible'; } });
    hangOne(); R.render(scene, cam);
  }
  function loop(now) {
    requestAnimationFrame(loop); const raw = now - lastT; if (document.hidden) { lastT = now; return; } const dt = Math.min(.05, raw / 1000); lastT = now; if (open) return;
    if (!REDUCE) clock += dt; if (lead < 1) lead = Math.min(1, lead + dt / 3.4); if (tour) { if (voice) { const q = follow(Math.min(.5, raw / 1000)) || .001; if (tour) tour = q; } else tour = Math.min(T, tour + dt * 32); if (tour) { scrollTo({ top: tour * unit(), behavior: 'instant' }); want.t = tour; } if (!voice && tour >= T) stopTour(); }
    const d = want.t - cur; cur = REDUCE ? want.t : Math.abs(d) < .01 ? want.t : cur + cl(d * (1 - Math.exp(-dt * 5.5)), -dt * Math.max(260, -d * 1.6), dt * Math.max(260, d * 1.6));
    if (REDUCE && Math.abs(d) < .001 && loop.done && !loop.dirty) return; loop.done = true; loop.dirty = false; rush(d * 5.5, dt); if (tier) { R.shadowMap.autoUpdate = false; if (++frame % (1 << tier) === 0) R.shadowMap.needsUpdate = true; } render(dt);
    fps = mix(fps, Math.min(raw, 120), .05); slow = fps > 27 ? slow + 1 : 0; if (slow > 70 && tier < Q.length - 1) { tier++; slow = 0; fps = 16; size(); }
    if (now - shadowAt > 120) { shadowAt = now; const m = matchMedia('(hover:hover)').matches && !document.querySelector('.card:hover') ? pick((mx + 1) / 2 * innerWidth, (my + 1) / 2 * innerHeight) : null; if (m !== hot) { if (hot) hot.userData.frame.scale.setScalar(1); hot = m; if (hot) hot.userData.frame.scale.setScalar(1.025); document.body.style.cursor = hot ? 'zoom-in' : ''; } }
  }
  if (REDUCE) for (const e of ['resize', 'pointermove', 'load']) addEventListener(e, () => { loop.dirty = true; });
  if (REDUCE) setInterval(() => { loop.dirty = true; }, 700);
  window.__ex = { pose, railAt, ids, first: (x, y) => { ray.setFromCamera(v2.set(x, y), cam); ray.far = 90; const h = ray.intersectObjects(halls.filter(q => q.g.visible).map(q => q.g), true).find(q => { for (let o = q.object; o; o = o.parent) if (!o.visible) return false; const m = q.object.material; return !(m.blending === THREE.AdditiveBlending) && !(q.object.isInstancedMesh); }); ray.far = 60; return h && h.object; }, halls, spans, T, cam, R, at: t => { want.t = cur = t; scrollTo({ top: t * unit(), behavior: 'instant' }); read(); cur = want.t; }, still: (t, c = 3) => { lead = 1; cur = want.t = t; clock = c; render(.001); }, info: () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, tier, cur }), pics: all, stop: () => { loop = () => {}; } };
  { const was = new Map(); halls.forEach(h => { h.g.visible = true; h.g.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) { was.set(o, o.frustumCulled); o.frustumCulled = false; } }); }); R.setPixelRatio(.1); R.setSize(vw, vh, false); R.compile(scene, cam); R.render(scene, cam); was.forEach((v, o) => { o.frustumCulled = v; }); size(); }
  render(.016); $('#load').classList.add('done'); setTimeout(() => $('#load').remove(), 900); root.classList.add('ready'); requestAnimationFrame(loop);
}
