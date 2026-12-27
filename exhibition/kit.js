// Building kit: everything that stands still in a hall is merged into one toon mesh and one ink outline.
import * as THREE from '../js/three.module.min.js';
import GLYPH from './glyphs.js';
import { C, grad } from './models.js';

export { THREE, C, grad };
export const SMALL = Math.min(innerWidth, innerHeight) < 600, REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const io = x => { x = cl(x); return x * x * (3 - 2 * x); };
export const P = { ...C, cream: 0xF4ECDC, stone: 0xD8CBB0, sand: 0xE6D9BF, wood: 0xC98F62, dark: 0x7A4B34, leaf: 0x5E8455, moss: 0x8FA56B, navy: 0x1B2745, night: 0x0E1428, plum: 0x2B2036, sky: 0x9FC4C2, teal: 0x2F6B73, white: 0xFBF7EE };

export const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
export const hullM = new THREE.MeshBasicMaterial({ color: 0x1E1A16, side: THREE.BackSide });
export const toonOf = (() => { const m = {}; return c => m[c] || (m[c] = new THREE.MeshToonMaterial({ color: c, gradientMap: grad })); })();
export const glow = (() => { const m = {}; return (c, o = 1) => m[c + '/' + o] || (m[c + '/' + o] = new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o === 1 })); })();
const beamT = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
export const beamM = (c, o = .3) => new THREE.MeshBasicMaterial({ color: c, map: beamT, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });

const cache = {}, geoOf = (k, f) => cache[k] || (cache[k] = f().toNonIndexed());
const BOX = () => geoOf('box', () => new THREE.BoxGeometry(1, 1, 1));
const CYL = (s, r) => geoOf('cyl' + s + '/' + r.toFixed(3), () => new THREE.CylinderGeometry(r, 1, 1, s));
export const SPH = (a = 14, b = 10) => geoOf('sph' + a + '/' + b, () => new THREE.SphereGeometry(1, a, b));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Matrix3(), _c = new THREE.Color();

const letters = {};
function letter(ch, depth) {
  const k = ch + depth; if (letters[k]) return letters[k];
  const sp = new THREE.ShapePath();
  for (const [o, ...a] of GLYPH[ch][1]) { if (o === 'M') sp.moveTo(...a); else if (o === 'L') sp.lineTo(...a); else if (o === 'Q') sp.quadraticCurveTo(...a); else sp.bezierCurveTo(...a); }
  const area = q => Math.abs(THREE.ShapeUtils.area(q)), inside = (pt, q) => { let k = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i].y > pt.y) !== (q[j].y > pt.y) && pt.x < (q[j].x - q[i].x) * (pt.y - q[i].y) / (q[j].y - q[i].y) + q[i].x) k = !k; return k; };
  const subs = sp.subPaths.map(s => ({ s, pts: s.getPoints(6) })).sort((a, b) => area(b.pts) - area(a.pts)), shapes = [];
  for (const q of subs) { const host = shapes.find(o => inside(q.pts[0], o.pts)); if (host) host.shape.holes.push(new THREE.Path().copy(q.s)); else { const shape = new THREE.Shape(); shape.curves = q.s.curves; shapes.push({ shape, pts: q.pts }); } }
  const g = new THREE.ExtrudeGeometry(shapes.map(o => o.shape), { depth, bevelEnabled: false, curveSegments: 5 });
  return (letters[k] = g.index ? g.toNonIndexed() : g);
}

export class Hall {
  constructor(name, z, y, len, env) { Object.assign(this, { name, z, y, len, env }); this.g = new THREE.Group(); this.g.position.set(0, y, z); this.sp = []; this.sn = []; this.sc = []; this.hp = []; this.anim = []; this.pics = []; this.line = .07; this.parts = []; }
  // walls and roofs only receive shadows, so halls stay bright
  still(f) { const k = [this.sp, this.sn, this.sc]; this.sp = []; this.sn = []; this.sc = []; f(); this.parts.push([this.sp, this.sn, this.sc]); [this.sp, this.sn, this.sc] = k; return this; }
  push(geo, m, color, hull) {                        // hull: outline thickness in metres, grown along the normals
    const p = geo.attributes.position, n = geo.attributes.normal; _n.getNormalMatrix(m); _c.set(color); const r = _c.r, g = _c.g, b = _c.b;
    for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(m); this.sp.push(_v.x, _v.y, _v.z); const x = _v.x, y = _v.y, z = _v.z; _v.fromBufferAttribute(n, i).applyMatrix3(_n).normalize(); this.sn.push(_v.x, _v.y, _v.z); this.sc.push(r, g, b); if (hull) this.hp.push(x + _v.x * hull, y + _v.y * hull, z + _v.z * hull); }
  }
  mat(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) { return _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); }
  box(w, h, d, c, x, y, z, o = {}) {
    const t = o.ink === 0 ? 0 : o.ink || this.line; this.push(BOX(), this.mat(x, y, z, w, h, d, o.rx, o.ry, o.rz), c, 0);
    if (t) { const p = BOX().attributes.position; this.mat(x, y, z, w + 2 * t, h + 2 * t, d + 2 * t, o.rx, o.ry, o.rz); for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(_m); this.hp.push(_v.x, _v.y, _v.z); } }
    return this;
  }
  cyl(rt, rb, h, c, x, y, z, o = {}) {
    const s = o.seg || 16, t = o.ink === 0 ? 0 : o.ink || this.line, k = rt / rb; this.push(CYL(s, k), this.mat(x, y, z, rb, h, rb, o.rx, o.ry, o.rz), c, 0);
    if (t) { const g = CYL(s, (rt + t) / (rb + t)), p = g.attributes.position; this.mat(x, y, z, rb + t, h + 2 * t, rb + t, o.rx, o.ry, o.rz); for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(_m); this.hp.push(_v.x, _v.y, _v.z); } }
    return this;
  }
  ball(r, c, x, y, z, o = {}) { this.push(SPH(o.a, o.b), this.mat(x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), 0, o.ry), c, o.ink === 0 ? 0 : o.ink || this.line); return this; }
  geo(g, c, x, y, z, o = {}) { this.push(g.index ? g.toNonIndexed() : g, this.mat(x, y, z, o.s || 1, o.s || 1, o.s || 1, o.rx, o.ry, o.rz), c, o.ink === 0 ? 0 : o.ink || this.line); return this; }
  width(str, size) { return [...str].reduce((a, ch) => a + (GLYPH[ch] ? GLYPH[ch][0] : .3) * size * .97, 0); }
  text(str, size, x, y, z, { c = P.orange, depth = .16, ry = 0, align = .5, side = 0x1E1A16 } = {}) {   // baseline at y, facing +z when ry = 0
    let u = -this.width(str, size) * align; const base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), q = new THREE.Matrix4();
    for (const ch of str) {
      if (GLYPH[ch] && GLYPH[ch][1].length) {
        const g = letter(ch, depth), n = g.attributes.normal, s0 = this.sc.length; q.makeScale(size, size, size).setPosition(u, 0, 0).premultiply(base); this.push(g, q, c, 0);
        const cc = new THREE.Color(side); for (let i = 0; i < n.count; i++) if (n.getZ(i) < .9) { this.sc[s0 + i * 3] = cc.r; this.sc[s0 + i * 3 + 1] = cc.g; this.sc[s0 + i * 3 + 2] = cc.b; }
      }
      u += (GLYPH[ch] ? GLYPH[ch][0] : .3) * size * .97;
    }
    return this;
  }
  // a wall across the walkway with an opening in it
  gate(...a) { return this.still(() => this._gate(...a)); }
  _gate(z, W, H, dw, dh, c, { t = 1.2, trim = P.orange, title, tc = P.ink, size = 2.6, y = 0 } = {}) {
    const s = (W - dw) / 2;
    this.box(s, H, t, c, -(dw + s) / 2, y + H / 2, z).box(s, H, t, c, (dw + s) / 2, y + H / 2, z).box(dw, H - dh, t, c, 0, y + dh + (H - dh) / 2, z);
    this.box(.7, dh + .7, t + .8, trim, -(dw / 2 + .35), y + dh / 2 + .35, z).box(.7, dh + .7, t + .8, trim, dw / 2 + .35, y + dh / 2 + .35, z).box(dw + 1.4, .7, t + .8, trim, 0, y + dh + .35, z);
    if (title) this.text(title, size, 0, y + dh + 1.7, z + t / 2, { c: tc, depth: .1 });
    return this;
  }
  floor(w, d, c, x = 0, z = 0, y = 0, h = .6) { this.box(w, h, d, c, x, y - h / 2, z, { ink: 0 }); return this; }
  add(o, x, y, z) { if (x !== undefined) o.position.set(x, y, z); this.g.add(o); return o; }
  tick(f) { this.anim.push(f); return this; }
  // framed picture; the picture itself is unlit so it stays true and sharp
  photo(key, w, x, y, z, { ry = 0, rx = 0, frame = P.orange, pad = .22, cap = '', link = '', legs = 0, k = 0, src } = {}) {
    const [iw, ih] = PIC[key] || [1600, 1131], h = w * ih / iw, g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0, 'YXZ');
    const b = new THREE.Mesh(new THREE.BoxGeometry(w + pad * 2, h + pad * 2, .3), toonOf(frame)), e = new THREE.Mesh(new THREE.BoxGeometry(w + pad * 2 + this.line * 2, h + pad * 2 + this.line * 2, .3 + this.line * 2), hullM); b.castShadow = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xCFC6B4 })); m.position.z = .17;
    if (legs) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.35, legs, .35), toonOf(P.ink)); l.position.set(s * w * .36, -h / 2 - legs / 2, -.1); l.castShadow = true; g.add(l); }
    g.add(b, e, m); this.g.add(g); m.userData = { pic: { key, cap, link, src: src || `img/${key}.webp`, iw, ih }, hall: this, frame: g }; this.pics.push(m); return g;
  }
  people(list, seed = 1) {                          // [x, y, z, facing?]
    const n = list.length, body = new THREE.InstancedMesh(new THREE.CylinderGeometry(.2, .3, 1.15, 8), new THREE.MeshToonMaterial({ gradientMap: grad }), n), head = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 10, 8), new THREE.MeshToonMaterial({ gradientMap: grad }), n), out = new THREE.InstancedMesh(new THREE.CylinderGeometry(.245, .345, 1.24, 8), hullM, n);
    const cols = [P.orange, P.mustard, P.blue, P.green, P.white, P.red, P.ink, P.sky], skin = [0xE8B98E, 0xC98F62, 0xA9713F, 0xF0CDA8]; let r = seed * 7919;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; body.castShadow = true;
    const set = t => { for (let i = 0; i < n; i++) { const [x, y, z, j = 0] = list[i], h = j ? Math.abs(Math.sin(t * 5 + i * 1.7)) * j : 0; _m.makeTranslation(x, y + .58 + h, z); body.setMatrixAt(i, _m); out.setMatrixAt(i, _m); _m.makeTranslation(x, y + 1.38 + h, z); head.setMatrixAt(i, _m); } for (const m of [body, head, out]) m.instanceMatrix.needsUpdate = true; };
    for (let i = 0; i < n; i++) { body.setColorAt(i, _c.set(cols[Math.floor(rnd() * cols.length)])); head.setColorAt(i, _c.set(skin[Math.floor(rnd() * 4)])); }
    set(0); for (const m of [body, out, head]) { m.frustumCulled = false; this.g.add(m); } if (list.some(l => l[3])) this.tick(set); return this;
  }
  done() {
    const bg = (p, n, c) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (n) { b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); } return b; };
    if (this.sp.length) { const m = new THREE.Mesh(bg(this.sp, this.sn, this.sc), toon); m.castShadow = m.receiveShadow = true; this.g.add(m); }
    let far = 0; for (const [p, n, c] of this.parts) { if (!p.length) continue; const m = new THREE.Mesh(bg(p, n, c), toon); m.receiveShadow = true; this.g.add(m); far += p.length / 9; }
    if (this.hp.length) this.g.add(new THREE.Mesh(bg(this.hp), hullM));
    this.tris = this.sp.length / 9; this.sp = this.sn = this.sc = this.hp = null; return this;
  }
}
export const PIC = {};
// canvas-drawn plate, for small lettering
export function plate(w, h, draw, scale = 100) { const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const x = c.getContext('2d'); draw(x, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true })); }
export const trophy = (c = P.mustard) => {
  const g = new THREE.Group(), pts = [[.0, 0], [.5, 0], [.5, .12], [.16, .22], [.11, .55], [.3, .72], [.52, 1.05], [.58, 1.5], [.5, 1.5], [.42, 1.08], [0, .86]].map(p => new THREE.Vector2(...p)), geo = new THREE.LatheGeometry(pts, 24), m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: c, gradientMap: grad, side: THREE.DoubleSide })); m.castShadow = true; g.add(m);
  const o = new THREE.Mesh(new THREE.LatheGeometry(pts.slice(1, 9).map(p => new THREE.Vector2(p.x + .025, p.y + (p.y > 1.4 ? .02 : 0))), 24), hullM); g.add(o);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.26, .05, 8, 18, Math.PI * 1.25), m.material); h.position.set(s * .56, 1.15, 0); h.rotation.z = s > 0 ? -Math.PI * .62 : Math.PI * .37; g.add(h); }
  return g;
};
