// The eleven halls. Local space of every hall: you enter at z = 0 and walk towards -z; y = 0 is its floor.
import { THREE, C, P, Hall, SMALL, REDUCE, cl, mix, io, toonOf, glow, beamM, plate, trophy, hullM, grad, SPH } from './kit.js';
import { model, solarTexture, gear, chip, wheel, drone, lock, chain, servo, bolt } from './models.js';

const TAU = Math.PI * 2, rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20261227), group = (...o) => { const g = new THREE.Group(); g.add(...o); return g; };
const E = (bg, near, far, sky, ground, hemi, sun, dir = [-.45, 1, .55]) => ({ bg, near, far, sky, ground, hemi, sun, dir });
const put = (h, o, s, x, y, z, ry = 0) => { o.scale.setScalar(s); o.position.set(x, y, z); o.rotation.y = ry; h.g.add(o); return o; };
const tree = (h, x, z, s = 1, y = 0) => h.cyl(.22 * s, .3 * s, 2.4 * s, P.dark, x, y + 1.2 * s, z, { seg: 7 }).cyl(.05, 1.7 * s, 2.6 * s, P.leaf, x, y + 3.2 * s, z, { seg: 8 }).cyl(.05, 1.25 * s, 2.1 * s, 0x769A62, x, y + 4.7 * s, z, { seg: 8 });
const spread = (n, f) => Array.from({ length: n }, (_, i) => f(i, rnd));

// ---------------------------------------------------------------- 1. plaza
function plaza() {
  const h = new Hall('Plaza', 0, 0, 0, E(0xF1EADB, 90, 300, 0xFFF6E6, 0xA89A80, 1.25, 1.75)); h.line = .1;
  h.floor(260, 190, P.sand, 0, 60).floor(18, 96, P.stone, 0, 44, .03, .3);
  for (let i = 0; i < 13; i++) h.box(17, .04, .22, P.cream, 0, .06, 84 - i * 7, { ink: 0 });
  // a retro sun behind the building
  const back = new THREE.Group(); h.g.add(back); const sun = new THREE.Mesh(new THREE.CircleGeometry(47, 80), glow(0xE3B03C, .999)); sun.material.fog = false; sun.position.set(0, 34, -92); back.add(sun); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(100, 1.2 + i * .75), glow(0xF1EADB, .998)); b.material.fog = false; b.position.set(0, 26 - i * 6.4, -91.5); back.add(b); }
  // facade
  h.gate(0, 34, 32, 10, 13, P.cream, { t: 7, trim: P.orange });
  for (const s of [-1, 1]) {
    h.box(26, 21, 6, P.cream, s * 30, 10.5, -.6).box(27, 1.3, 7, P.orange, s * 30, 21.6, -.6).box(12, 14, 5, P.cream, s * 49, 7, -1.4).box(13, 1.1, 6, P.orange, s * 49, 14.5, -1.4);
    for (let i = 0; i < 4; i++) h.box(1.5, 23, 1.6, i % 2 ? P.stone : P.white, s * (8.4 + i * 2.55), 11.5, 4, {}).box(2, .8, 2.1, P.orange, s * (8.4 + i * 2.55), 23.3, 4);
    for (let i = 0; i < 5; i++) h.box(2.6, 12, .4, P.sky, s * (21 + i * 4.6), 11, 2.5).box(2.7, .25, .5, P.ink, s * (21 + i * 4.6), 11, 2.55, { ink: 0 });
    for (let i = 0; i < 4; i++) { const sh = new THREE.Shape([[0, 0], [6.4, 0], [0, 4.4]].map(p => new THREE.Vector2(...p))); h.geo(new THREE.ExtrudeGeometry(sh, { depth: 5, bevelEnabled: false }), P.orange, s * 30 - 13 + i * 6.5, 22.2, -3.2); }
  }
  h.box(36, 1.6, 8.4, P.orange, 0, 32.8, 0).box(30, 2.2, 6, P.cream, 0, 34.7, 0).box(33, 1.1, 3, P.ink, 0, 25.2, 4.1);
  h.text('Kennenth', 7.4, 0, 36, 2, { depth: .22 }).text('the exhibition', 4, 0, 26.6, 3.55, { c: P.ink, depth: .1, side: P.orange });
  for (let i = 0; i < 5; i++) h.box(20 + i * 2.2, .34, 1.5, i % 2 ? P.stone : P.white, 0, .17 + (4 - i) * .26 - .5, 5 + i * 1.4);
  h.photo('profil', 9.5, -30, 11.4, 3.1, { cap: 'Surabaya, 2026' }); h.photo('camera', 9.5, 30, 11.4, 3.1, { frame: P.mustard, cap: 'Camera duty at a live event' });
  // avenue: trees, lamps, flags
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { if (i < 4) tree(h, s * (20 + (i % 2) * 3), 78 - i * 9, 1.25 + (i % 3) * .2); h.cyl(.1, .16, 7, P.ink, s * 10.6, 3.5, 74 - i * 10, { seg: 8 }).ball(.55, P.mustard, s * 10.6, 7.3, 74 - i * 10); }
  const flags = []; for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (44 + (i % 3) * 7); h.cyl(.12, .18, 20, P.white, x, 10, 16, { seg: 8 }); const f = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.6, 12, 1), new THREE.MeshToonMaterial({ color: [P.orange, P.mustard, P.blue][i % 3], gradientMap: grad, side: THREE.DoubleSide })); f.geometry.translate(3, 0, 0); h.add(f, x, 17.8, 16); flags.push(f); }
  const doors = [-1, 1].map(s => { const d = new THREE.Group(), leaf = (w, hh, dp, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dp), toonOf(c)); m.position.set(x, y, z); m.castShadow = true; d.add(m); }; leaf(5, 13, .5, P.ink, -s * 2.5, 6.5, 0); leaf(4.7, 12.7, .6, P.orange, -s * 2.5, 6.5, 0); for (let i = 0; i < 4; i++) leaf(3.5, 2.3, .72, i % 2 ? P.mustard : P.cream, -s * 2.5, 1.9 + i * 3.05, 0); leaf(.4, 2.6, 1.3, P.ink, -s * 4.4, 6.2, 0); h.add(d, s * 5, 0, 2.6); return d; });
  const g1 = put(h, gear(), 13, -33, 7.4, 38), g2 = put(h, gear(), 8.5, -26.4, 3.6, 38.4); g1.rotation.set(Math.PI / 2, 0, 0); g2.rotation.set(Math.PI / 2, 0, 0); h.box(10, 1.2, 6, P.ink, -31, .6, 38).cyl(3.4, 3.9, 1.2, P.ink, 33, .6, 38, { seg: 30 });
  const bot = model('balancer', .02); put(h, bot.scene, 4.2, 33, 1.2, 38, .25);
  const fl = spread(3, () => { const d = drone(); put(h, d, 6, 0, 26, 30); return d; });
  // airship
  const ship = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), toonOf(P.orange)); body.scale.set(13, 4.6, 4.6); const bo = new THREE.Mesh(body.geometry, hullM); bo.scale.set(13.12, 4.72, 4.72); ship.add(body, bo); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(4.35, .22, 6, 40), toonOf(P.white)); b.rotation.y = Math.PI / 2; b.position.x = s * 4; ship.add(b); } for (const r of [0, 1, 2, 3]) { const f = new THREE.Mesh(new THREE.BoxGeometry(4, 3.8, .3), toonOf(P.mustard)); const q = group(f); f.position.set(-11, 3.4, 0); q.rotation.x = r * Math.PI / 2; ship.add(q); } const cab = new THREE.Mesh(new THREE.BoxGeometry(5, 1.6, 2), toonOf(P.ink)); cab.position.y = -5; ship.add(cab); h.g.add(ship);
  h.people([...spread(46, (i, r) => [(r() - .5) * 26, 0, 12 + r() * 62]), ...spread(20, (i, r) => [(r() < .5 ? -1 : 1) * (22 + r() * 22), 0, 12 + r() * 40])]);
  h.tick((t, cam) => {
    back.visible = cam.position.z > 8; const op = io((50 - cam.position.z) / 17); doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * op * -1.75; }); g1.rotation.y = t * .25; g2.rotation.y = -t * .38 + .2; bot.update(t, .016, .016); ship.position.set(-34 + Math.sin(t * .06) * 16, 53 + Math.sin(t * .5) * .8, 4); ship.rotation.y = .16;
    fl.forEach((d, i) => { const a = t * .3 + i * 2.1; d.position.set(Math.cos(a) * 30, 30 + Math.sin(t + i) * 2 + i * 2, 24 + Math.sin(a) * 16); (d.userData.props || []).forEach(p => p.rotation.y = t * 30); });
    flags.forEach((f, j) => { const a = f.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 1.1 - t * 4 + j) * .12 * a.getX(i)); a.needsUpdate = true; f.geometry.computeVertexNormals(); });
  });
  h.stops = { plaza: [[0, 0, 7, 92, 0, 20, 0], [90, 3, 4, 52, 0, 17, 0], [80, 0, 3, 27, 0, 12, -10]] };
  return h;
}

// ---------------------------------------------------------------- 2. rotunda
function rotunda() {
  const L = 72, R = 27, cz = -36, h = new Hall('Rotunda', -4, 0, L, E(0xF3E6C8, 60, 190, 0xFFF1D6, 0xA88F6A, 1.3, 1.5)); h.line = .08;
  h.floor(R * 2 + 8, L, P.stone, 0, cz);
  for (let i = 0; i < 6; i++) { const r = R - 2 - i * 4; h.geo(new THREE.CylinderGeometry(r, r, .12, 64), i % 2 ? P.cream : [P.orange, P.mustard, P.blue][i / 2 | 0], 0, .02 + i * .03, cz, { ink: 0 }); }
  h.still(() => { const N = 28; for (let i = 0; i < N; i++) {
    const a = (i + .5) / N * TAU, x = Math.sin(a) * R, z = cz + Math.cos(a) * R, w = TAU * R / N + .3, door = Math.abs(x) < 7;
    if (door) h.box(w, 11, 1.2, P.cream, x, 18.5, z, { ry: a }); else { h.box(w, 24, 1.2, P.cream, x, 12, z, { ry: a }); if (i % 2) h.box(3.4, 10, .3, 0xE9C98B, x * .972, 7.4, cz + (z - cz) * .972, { ry: a }); }
    h.box(w + .2, 1.4, 2.6, P.orange, x * .98, 24.6, cz + (z - cz) * .98, { ry: a }).box(w, .5, 3.4, P.white, x * .95, 13, cz + (z - cz) * .95, { ry: a });
    if (!door) h.box(w, 1, .16, P.mustard, x * .894, 13.8, cz + (z - cz) * .894, { ry: a, ink: .04 });
    if (i % 2 === 0 && Math.abs(x) > 6) h.cyl(.85, 1, 22.5, P.white, x * .87, 11.3, cz + (z - cz) * .87, { seg: 18 }).box(2.6, .9, 2.6, P.orange, x * .87, 23.2, cz + (z - cz) * .87, { ry: a }).box(2.6, .8, 2.6, P.ink, x * .87, .4, cz + (z - cz) * .87, { ry: a });
  } });
  // dome with ribs and an open eye
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + .4, 56, 20, 0, TAU, .24, Math.PI / 2 - .24), new THREE.MeshToonMaterial({ color: 0xF7E3B0, gradientMap: grad, side: THREE.BackSide })); dome.scale.y = .82; h.add(dome, 0, 25, cz);
  for (let i = 0; i < 14; i++) { const t = new THREE.TorusGeometry(R, .32, 6, 22, Math.PI / 2 - .24), a = i / 14 * TAU; t.applyMatrix4(new THREE.Matrix4().makeScale(1, .82, 1)).rotateY(a); h.geo(t, P.orange, 0, 25, cz, { ink: .05 }); }
  { const t = new THREE.TorusGeometry(6.7, .5, 8, 48); t.rotateX(Math.PI / 2); h.geo(t, P.ink, 0, 25 + R * .8, cz, { ink: 0 }); }
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(6, 13, 46, 40, 1, true), beamM(0xFFE2A0, .16)); h.add(ray, 0, 23, cz);
  // the medallion
  const med = new THREE.Group(); h.add(med, 0, 13.2, cz); const sunD = new THREE.Mesh(new THREE.CircleGeometry(10.6, 72), new THREE.MeshBasicMaterial({ color: 0xE3B03C, side: THREE.DoubleSide })); sunD.position.set(0, .8, -1.2); med.add(sunD);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(22, .45 + i * .22), new THREE.MeshBasicMaterial({ color: 0xF3E6C8 })); b.position.set(0, -3 - i * 1.7, -1.1); med.add(b); }
  const ringG = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, .9, 72), toonOf(P.orange)); ringG.rotation.x = Math.PI / 2; ringG.position.z = -.5; med.add(ringG); const rim = new THREE.Mesh(new THREE.CylinderGeometry(7.75, 7.75, .8, 72), toonOf(P.ink)); rim.rotation.x = Math.PI / 2; rim.position.z = -.62; med.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(6.9, 72), new THREE.MeshBasicMaterial({ color: 0xCFC6B4 })); face.userData = { pic: { key: 'portrait', cap: 'Kennenth Hartono', link: '', src: 'img/portrait.webp', iw: 1100, ih: 1100 }, hall: h, frame: med }; h.pics.push(face); med.add(face);
  const orb = [gear, chip, wheel, drone, lock, chain, servo, bolt].map((f, i) => { const o = f(); o.scale.setScalar(4.2 + (i % 3)); return o; });
  const rings = [0, 1, 2].map(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(12.6 + i * 2, .055, 6, 110), toonOf(P.ink)); r.rotation.x = Math.PI / 2; const q = group(r); q.rotation.x = .74; med.add(q); return q; });
  h.gate(-L + .6, R * 2 + 8, 30, 10, 11, P.cream, { title: 'Machines', size: 3 });
  h.people([...spread(26, (i, r) => { const a = r() * TAU, q = 9 + r() * 12; return [Math.sin(a) * q, .1, cz + Math.cos(a) * q]; }), ...spread(18, i => { const a = .5 + i / 18 * (Math.PI - 1) + (i % 2 ? Math.PI : 0); return [Math.sin(a) * 25, 13.25, cz + Math.cos(a) * 25]; })], 3);
  const w = new THREE.Vector3();
  h.tick((t, cam) => { h.g.worldToLocal(w.copy(cam.position)); med.rotation.y = Math.atan2(w.x, w.z - cz); orb.forEach((o, i) => { const a = t * .16 + i / 8 * TAU, r = 12.6 + (i % 3) * 2; if (!o.parent) rings[i % 3].add(o); o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); o.rotation.set(t * .4 + i, t * .5, i); }); });
  h.stops = { hello: [[80, 0, 3, -5, 0, 13, -36], [80, -9, 7, -20, 0, 13, -36]], numbers: [[80, -18, 13.5, -38, 0, 13, -36], [50, -5, 8.6, -53, 1, 8, -80], [50, 0, 5.6, -68, 0, 7, -98]] };
  return h;
}

export { plaza, rotunda, E, TAU, rnd, group, put, tree, spread };
