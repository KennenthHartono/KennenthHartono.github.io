// A small workshop. Its roof lifts off, and you can walk in, drive a robot around, steer the SCARA arm,
// watch a maze being solved, or see the whole place the way a LiDAR does.
// Cost control: furniture is merged into a few meshes, and only the room being looked at has moving machines;
// the machines in the other rooms are shown as merged stills.
const { THREE, builders, REDUCE, C, grad, box, cyl, at, hullMat, isDark, setHull } = window.__shop;
const $ = s => document.querySelector(s);
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

const shop = $('#shop'), canvas = $('#shopGl'), pinsEl = $('#shopPins'), card = $('#shopCard'), nav = $('#shopNav'), intro = $('#shopIntro');
let R = null;
try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) {}
if (!R) shop.hidden = true;                              // the project sections below tell the same story
else setTimeout(start, document.documentElement.classList.contains('intro-on') ? 2600 : 700);   // let the first screen settle

function start() {
  const small = innerWidth < 760;
  const own = Math.min(2, Math.max(devicePixelRatio || 1, 1.25));
  const Q = small ? [1.75, 1.5, 1.3] : [Math.min(1.5, own), 1.25, 1];    // sharpness while the camera moves; at rest it is always `own`
  let tier = 0, shown = 0;

  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  R.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xFFF6E6, 0x8C7F6A, 1.2), sun = new THREE.DirectionalLight(0xFFFFFF, 1.7);
  sun.position.set(-7, 13, 9); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 2, far: 34 });
  const lamps = [[0, 2.6, 2, 9], [0, 2.8, -2.2, 6], [-4.9, 2.6, 0, 7]].map(([x, y, z, p]) => { const l = new THREE.PointLight(0xFFC98A, 0, 9, 1.4); l.position.set(x, y, z); l.p = p; return l; });
  scene.add(hemi, sun, ...lamps);
  const cam = new THREE.PerspectiveCamera(22, 1, .5, 120);

  // ---------- merge: many small meshes -> one toon mesh, one outline mesh, one set of ink lines ----------
  const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
  const ink = new THREE.LineBasicMaterial({ color: C.ink });
  const nm = new THREE.Matrix3(); let shell = null;
  function merge(root) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), solid = { p: [], n: [], c: [] }, hull = [], line = [], keep = [], v = new THREE.Vector3();
    const put = (geo, out, mat, nor, col) => {
      const p = geo.attributes.position, n = geo.attributes.normal, vc = nor && geo.attributes.color, ix = geo.index, N = ix ? ix.count : p.count; nm.getNormalMatrix(mat);
      for (let k = 0; k < N; k++) {
        const i = ix ? ix.getX(k) : k; v.fromBufferAttribute(p, i).applyMatrix4(mat); out.push(v.x, v.y, v.z);
        if (nor) { v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); if (vc) solid.c.push(vc.getX(i), vc.getY(i), vc.getZ(i)); else solid.c.push(col.r, col.g, col.b); }
      }
    };
    root.traverseVisible(o => {
      if (!o.geometry) return;
      m4.multiplyMatrices(inv, o.matrixWorld);
      if (o.isLineSegments && o.material.isLineBasicMaterial && !o.material.isLineDashedMaterial) put(o.geometry, line, m4);
      else if (o.isInstancedMesh) { const mi = new THREE.Matrix4(), ci = new THREE.Color(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, mi); mi.premultiply(m4); if (o.instanceColor) o.getColorAt(i, ci); else ci.copy(o.material.color); put(o.geometry, solid.p, mi, solid.n, ci); } }
      else if (o.isMesh && (o.material === hullMat || o.material === shell)) put(o.geometry, hull, m4);
      else if (o.isMesh && o.material.isMeshToonMaterial && !o.material.map && !o.material.transparent) put(o.geometry, solid.p, m4, solid.n, o.material.color);
      else if (o.isMesh && !o.material.isShadowMaterial && !(o.material.isMeshBasicMaterial && o.material.transparent && !o.userData.keep)) keep.push([o, m4.clone()]);
    });
    const g = new THREE.Group(), geo = (p, n, c) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (n) { b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); } return b; };
    const a = new THREE.Mesh(geo(solid.p, solid.n, solid.c), toon); a.castShadow = a.receiveShadow = true; g.add(a);
    if (hull.length) g.add(new THREE.Mesh(geo(hull), hullMat));
    if (line.length) g.add(new THREE.LineSegments(geo(line), ink));
    for (const [o, m] of keep) { const k = new THREE.Mesh(o.geometry, o.material); k.applyMatrix4(m); k.receiveShadow = true; g.add(k); }
    g.position.copy(root.position); g.quaternion.copy(root.quaternion); g.scale.copy(root.scale);
    return g;
  }

  // ---------- small pieces of furniture ----------
  const P = { wall: 0xF4ECDC, cap: C.orange, wood: 0xC98F62, dark: 0x8A5A3C, slab: 0xD8CBB0, grass: 0x8FA56B, leaf: 0x5E8455, screen: 0x23344F };
  const plain = { edges: false };
  const group = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
  const solid = [], round = [], loose = [];                    // what the driven robot bumps into; loose things get pushed
  const wall = (x0, z0, x1, z1, h) => { solid.push([Math.min(x0, x1) - .08, Math.min(z0, z1) - .08, Math.max(x0, x1) + .08, Math.max(z0, z1) + .08]); const w = Math.abs(x1 - x0) + .16, d = Math.abs(z1 - z0) + .16, x = (x0 + x1) / 2, z = (z0 + z1) / 2; return group(at(box(w, h, d, P.wall), x, h / 2, z), at(box(w + .02, .07, d + .02, P.cap), x, h + .035, z)); };
  const table = (w, d, h, c = P.wood) => { const g = group(at(box(w, .09, d, c), 0, h - .045, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(.08, h - .09, .08, C.ink, plain), x * (w / 2 - .1), (h - .09) / 2, z * (d / 2 - .1))); return g; };
  const plant = (s = 1) => { const g = group(at(cyl(.17, .12, .26, C.rust, 12), 0, .13, 0)); for (let i = 0; i < 6; i++) { const l = box(.09, .5, .03, i % 2 ? P.leaf : C.green); l.position.set(Math.cos(i * 1.05) * .1, .46, Math.sin(i * 1.05) * .1); l.rotation.set(Math.sin(i * 1.05) * .5, -i * 1.05, -Math.cos(i * 1.05) * .5); g.add(l); } g.scale.setScalar(s); return g; };
  const tree = (s = 1) => { const g = group(at(cyl(.09, .12, .8, P.dark, 8), 0, .4, 0), at(cyl(.02, .62, .9, P.leaf, 9), 0, 1.15, 0), at(cyl(.02, .46, .75, 0x769A62, 9), 0, 1.65, 0)); g.scale.setScalar(s); return g; };
  const stool = c => group(at(cyl(.17, .17, .07, c, 14), 0, .42, 0), at(cyl(.035, .035, .38, C.ink, 8, plain), 0, .2, 0), at(cyl(.14, .16, .04, C.ink, 12, plain), 0, .02, 0));
  const monitor = (w = .8, h = .5) => { const g = group(at(box(w, h, .06, C.ink), 0, h / 2 + .16, 0), at(box(w - .08, h - .08, .02, P.screen, plain), 0, h / 2 + .16, .035), at(box(.08, .16, .06, C.ink, plain), 0, .08, -.01), at(box(.32, .03, .2, C.ink, plain), 0, .015, 0)); for (let i = 0; i < 4; i++) g.add(at(box((w - .2) * [.7, .45, .85, .3][i], .025, .01, [C.mustard, C.orange, 0x9FC4C2, C.white][i], plain), -(w - .2) * (1 - [.7, .45, .85, .3][i]) / 2, h + .06 - i * .09, .05)); return g; };
  const crate = (c, w = .4, h = .3) => group(at(box(w, h, w * .8, c), 0, h / 2, 0), at(box(w * .5, .05, .02, C.ink, plain), 0, h * .6, w * .4 + .005));
  const cone = () => group(at(box(.26, .03, .26, C.ink, plain), 0, .015, 0), at(cyl(.02, .11, .36, C.orange, 12), 0, .2, 0), at(cyl(.065, .08, .07, C.white, 12, plain), 0, .22, 0));
  const turn = (o, a) => { o.rotation.y = a; return o; };

  function sign(text, w, h, bg, fg) {
    const cv = document.createElement('canvas'), k = 1024 / w; cv.width = 1024; cv.height = Math.round(h * k); const x = cv.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    let f = cv.height * .74; do { x.font = `900 ${f}px Fraunces, Georgia, serif`; f -= 4; } while (x.measureText(text).width > cv.width * .92);
    x.fillText(text, cv.width / 2, cv.height * .53);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.userData.keep = true; return m;
  }

  // ---------- the building: 3 columns x 2 rows, the front-right cell is a garden with the pond ----------
  const X = [-7, -2.7, 2.7, 7], Z = [-4.3, 0, 4.3];
  setHull(.018);
  const B = new THREE.Group();
  B.add(at(box(17.2, .3, 11.4, P.slab), .1, -.27, .15), at(box(14.3, .12, 8.9, C.ink, plain), 0, -.07, 0));
  const floor = (i, j, c, step, lc) => {
    const w = X[i + 1] - X[i], d = Z[j + 1] - Z[j], x = (X[i] + X[i + 1]) / 2, z = (Z[j] + Z[j + 1]) / 2; B.add(at(box(w, .1, d, c, plain), x, -.05, z));
    if (step) for (let a = step; a < w - .05; a += step) B.add(at(box(.018, .006, d, lc, plain), X[i] + a, .002, z));
    if (step && lc !== P.dark) for (let a = step; a < d - .05; a += step) B.add(at(box(w, .006, .018, lc, plain), x, .002, Z[j] + a));
  };
  floor(0, 0, 0x55698C, .72, 0x475A7C); floor(1, 0, 0xD5CDBB, 0); floor(2, 0, 0xE9C36B, .72, 0xDAB056);
  floor(0, 1, 0xC48A5C, .36, P.dark); floor(1, 1, 0xEADFC8, .6, 0xD8CBB0); floor(2, 1, P.grass, 0);
  // outer walls, then inner walls with doorways
  B.add(wall(X[0], Z[0], X[3], Z[0], 1.7), wall(X[0], Z[0], X[0], Z[2], 1.7));
  const lows = [[X[3], Z[0], X[3], Z[1], .55], [X[0], Z[2], -.75, Z[2], .42], [.75, Z[2], X[2], Z[2], .42], [X[2], Z[1], X[2], 1.2, .42], [X[2], 2.5, X[2], Z[2], .42]].map(a => { const g = wall(...a); g.up = 1.7 / a[4]; return g; });   // full height while the roof is on
  B.add(wall(X[1], Z[0], X[1], -1.4, .95), wall(X[2], Z[0], X[2], -1.4, .95), wall(X[1], 1.5, X[1], Z[2], .75));
  const divs = [[X[0], -4.2], [-3.05, .55], [1.75, X[2]], [X[2], 5.0], [6.2, X[3]]].map(([a, b]) => wall(a, Z[1], b, Z[1], .75));
  // front door: posts, mat, path
  for (const x of [-.75, .75]) B.add(at(box(.2, 1.25, .2, C.orange), x, .62, Z[2]), at(cyl(.1, .1, .1, C.mustard, 12), x, 1.3, Z[2]));
  B.add(at(box(1.1, .03, .6, C.rust), 0, -.1, 4.95), at(box(1.4, .02, 1, 0xE7DDC7, plain), 0, -.115, 5.2));
  B.add(at(plant(1.1), -1.25, -.12, 4.85), at(plant(1.1), 1.25, -.12, 4.85));
  B.add(at(tree(1.15), 7.9, -.12, 4.9), at(tree(.85), 7.85, -.12, .8), at(tree(.95), -8, -.12, 5.1), at(tree(1.2), 8, -.12, -4.6));

  // robotics lab
  const bb = new THREE.Box3();
  const L = (o, x, z, y = 0, r = 0) => { B.add(turn(at(o, x, y, z), r)); B.updateMatrixWorld(true); bb.setFromObject(o); if (bb.min.y < .4 && bb.max.y > .12 && y < .4) solid.push([bb.min.x, bb.min.z, bb.max.x, bb.max.z]); };
  const F = (o, x, z, rad = .19) => loose.push({ o, x, z, x0: x, z0: z, vx: 0, vz: 0, r: rad, a: 0 });
  L(table(2.75, 2.1, .5), -1.2, 1.78);
  L(cyl(.98, .98, .04, C.mustard, 40), 1.35, 2.55, .02); L(cyl(.86, .86, .02, C.white, 40, plain), 1.35, 2.55, .042);
  L(group(at(box(1, .95, .45, C.red), 0, .5, 0), ...[.22, .5, .78].map(y => at(box(.86, .22, .02, 0xA93526, plain), 0, y, .235)), ...[.27, .55, .83].map(y => at(box(.3, .035, .04, C.steel, plain), 0, y, .25))), 2.2, .42);
  L(group(at(box(.3, .16, .2, C.blue), 0, .08, 0), at(box(.2, .04, .05, C.ink, plain), 0, .2, 0)), 2.05, .42, .975);
  L(table(.62, 1.5, .62, P.wood), -2.28, 3.35);
  // 3D printer with a half-finished orange part
  L(group(at(box(.5, .06, .5, C.ink), 0, .03, 0), at(box(.05, .62, .05, C.ink), -.22, .34, -.1), at(box(.05, .62, .05, C.ink), .22, .34, -.1), at(box(.5, .05, .05, C.ink), 0, .64, -.1), at(box(.12, .1, .12, C.orange), .04, .42, -.05), at(box(.46, .03, .04, C.steel, plain), 0, .44, -.1), at(box(.36, .03, .36, C.steel), 0, .09, 0), at(box(.18, .12, .16, C.orange), 0, .165, 0)), -2.28, 3.0, .62, 1.57);
  // oscilloscope
  L(group(at(box(.44, .3, .24, C.white), 0, .15, 0), at(box(.24, .19, .02, P.screen, plain), -.07, .17, .125), at(box(.2, .015, .01, 0x8FE0A0, plain), -.07, .17, .14), at(cyl(.025, .025, .03, C.ink, 8, plain), .13, .22, .13).rotateX(1.57), at(cyl(.025, .025, .03, C.orange, 8, plain), .13, .12, .13).rotateX(1.57)), -2.28, 3.72, .62, 1.57);
  F(stool(C.blue), -1.5, 3.35); F(stool(C.orange), -.75, 3.75); L(crate(P.wood), 2.35, 3.95); F(crate(C.blue, .34, .26), 1.75, 3.9); L(plant(), 2.4, 3.05);

  // maze arena
  L(box(3.3, .14, 3.3, C.ink), 0, -2.5, .07); for (const [x, z] of [[-2.3, -3.8], [2.2, -.5], [-1.9, -.45], [2.3, -3.8], [2.35, -2.2]]) F(cone(), x, z, .15);
  // simulation room: two "hologram" tables and a wall of screens
  L(table(2.3, 2.2, .5, 0x3A4A66), -5.7, -1.35); L(table(1.75, 1.75, .5, 0x3A4A66), -3.75, -2.55, 0);
  for (let i = 0; i < 3; i++) L(monitor(.95, .6), -6.1 + i * 1.08, -4.02, .78); L(box(3.3, .06, .4, C.ink), -5.02, -3.98, .75);
  F(stool(C.mustard), -6.4, -2.95); F(stool(C.orange), -5.2, -2.95);
  // classroom
  L(group(at(box(2.6, .95, .07, P.wood), 0, 0, 0), at(box(2.44, .8, .04, C.green, plain), 0, 0, .04), at(box(.8, .035, .01, C.white, plain), -.6, .2, .065), at(box(1.1, .035, .01, C.white, plain), -.45, .05, .065), at(box(.5, .5, .01, C.mustard, plain), .75, 0, .065), at(box(.4, .4, .012, C.green, plain), .75, 0, .066)), 4.85, -4.18, 1.0);
  L(table(2.95, 2.35, .42, C.white), 4.85, -1.95);
  [[3.05, -1.2, C.red], [3.05, -2.4, C.blue], [6.6, -2.4, C.orange], [6.6, -1.2, C.green], [4.2, -.4, C.mustard], [5.5, -.4, C.blue]].forEach(([x, z, c]) => F(stool(c), x, z));
  F(box(.3, .24, .3, C.red), 3.1, -3.7, .19); F(box(.3, .24, .3, C.blue), 3.55, -3.8, .19); F(box(.3, .24, .3, C.mustard), 6.6, -3.75, .19);
  // the desk
  L(table(2.1, .85, .72, P.dark), -5.55, .75, 0); L(monitor(.95, .58), -5.75, .55, .72); L(group(at(box(.5, .03, .34, C.steel), 0, .015, 0), at(box(.44, .012, .2, C.ink, plain), 0, .035, -.03)), -5.7, .95, .72); L(cyl(.06, .05, .13, C.orange, 12), -4.85, .95, .785);
  L(group(at(cyl(.1, .1, .03, C.ink, 12), 0, .015, 0), at(box(.03, .42, .03, C.ink, plain), 0, .22, 0), at(cyl(.05, .15, .15, C.mustard, 14), .08, .44, .04)), -4.75, .55, .72);
  L(group(at(box(.5, .08, .5, C.orange), 0, .45, 0), at(box(.5, .5, .08, C.orange), 0, .75, .23), at(cyl(.04, .04, .4, C.ink, 8, plain), 0, .22, 0), at(cyl(.24, .26, .05, C.ink, 14, plain), 0, .03, 0)), -5.6, 1.6, 0, .25);
  L(box(2.5, .02, 1.7, C.rust), -5.0, 2.95, .012); L(box(2.2, .02, 1.4, C.mustard, plain), -5.0, 2.95, .02);
  L(group(at(box(1.15, .32, .6, C.blue), 0, .26, 0), at(box(1.15, .5, .16, C.blue), 0, .55, .3), at(box(.15, .45, .7, C.blue), -.6, .35, .03), at(box(.15, .45, .7, C.blue), .6, .35, .03)), -4.9, 3.75, 0, 0); L(table(.8, .5, .3), -5, 2.75);
  for (let i = 0; i < 4; i++) L(group(at(box(.03, .42, .52, C.ink), 0, 0, 0), at(box(.02, .34, .44, i % 2 ? C.paper : C.paper3, plain), .015, 0, 0), at(box(.01, .07, .12, [C.orange, C.mustard, C.blue, C.red][i], plain), .03, -.06, 0)), -6.89, 1.5 + (i % 2) * .72, 1.32 - (i > 1) * .52);
  L(group(at(box(.4, 1.25, 1.1, P.wood), 0, .63, 0), ...[.25, .62, .98].flatMap((y, r) => [0, 1, 2, 3, 4, 5].map(k => at(box(.24, .26, .11, [C.red, C.blue, C.mustard, C.green, C.orange, C.white][(k + r * 2) % 6], plain), .1, y, -.4 + k * .16)))), -6.65, 3.5); L(plant(1.25), -3.15, 3.85); L(plant(1), -6.6, 2.55);
  // pond garden
  for (const [x, z, s] of [[6.6, 3.9, .8], [6.7, .4, .8]]) L(plant(s), x, z);
  for (let i = 0; i < 14; i++) { const a = i * .45 + .2; B.add(at(cyl(.13 + (i % 3) * .03, .16, .14, i % 2 ? C.steel : 0xBDB6A6, 7), 5.05 + Math.cos(a) * 1.6, .04, 2.3 + Math.sin(a) * 1.6)); }
  L(box(.62, .02, .9, P.wood), 3.02, 1.85, .01); round.push([5.05, 2.3, 1.62], [1.35, 2.4, .5], [7.9, 4.9, .4], [7.85, .8, .3], [-8, 5.1, .35], [-1.25, 4.85, .2], [1.25, 4.85, .2], [-.75, Z[2], .12], [.75, Z[2], .12]);
  setHull(0);
  const building = merge(B); scene.add(building);
  const divM = divs.map(d => { const m = merge(d); scene.add(m); return m; });
  const lowM = lows.map(d => { const m = merge(d); m.up = d.up; scene.add(m); return m; });
  let divY = 1;
  loose.forEach(f => { f.m = merge(f.o); f.y = f.o.position.y; scene.add(f.m); });

  // ---------- LiDAR view: a wave turns every surface into the points a scanner would measure ----------
  const U = { r: { value: 0 }, c: { value: new THREE.Vector2(-5.7, -1.35) }, t: { value: 0 }, px: { value: 1 }, on: { value: 1 } }, patched = new Set();
  function patch(m) {                                             // surfaces disappear where the wave has passed
    if (patched.has(m)) return m; patched.add(m);
    m.onBeforeCompile = s => {
      s.uniforms.uR = U.r; s.uniforms.uC = U.c;
      s.vertexShader = 'varying vec2 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xz;');
      s.fragmentShader = 'varying vec2 vWp; uniform float uR; uniform vec2 uC;\n' + s.fragmentShader.replace('void main() {', 'void main() {\n if (uR > 0. && distance(vWp, uC) < uR) discard;');
    };
    m.customProgramCacheKey = () => 'wave'; m.needsUpdate = true; return m;
  }
  [toon, ink].forEach(patch);
  const wsHull = shell = patch(hullMat.clone());                          // the page's other models keep their own outline material
  const wave = o => o.traverse(q => { if (!q.material) return; if (q.material === hullMat) q.material = wsHull; else if (Array.isArray(q.material)) q.material = q.material.map(m => patch(m.clone())); else if (![toon, ink, wsHull].includes(q.material)) { q.material = q.material.clone(); patch(q.material); } });
  [building, ...divM, ...lowM, ...loose.map(f => f.m)].forEach(wave);
  const ptMat = new THREE.ShaderMaterial({
    uniforms: { uR: U.r, uC: U.c, uT: U.t, uPx: U.px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uR, uT, uPx; uniform vec2 uC; varying vec3 vCol; varying float vA;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vec2 d = w.xz - uC; float l = length(d), h = clamp((w.y + .1) / 2., 0., 1.);
        float sweep = fract((atan(d.y, d.x) / 6.28318) - uT * .22), glow = pow(sweep, 7.), edge = exp(-(uR - l) * 1.6);
        vCol = mix(mix(vec3(.16,.42,.62), vec3(.95,.42,.14), smoothstep(.0,.42,h)), vec3(1.,.82,.36), smoothstep(.42,1.,h));
        vCol = mix(vCol, vec3(1.), glow * .55 + clamp(edge, 0., 1.) * .8); vA = l < uR ? .8 + glow * .5 + clamp(edge, 0., 1.) : 0.;
        w.y += clamp(edge, 0., 1.) * .35; vec4 v = viewMatrix * w; gl_Position = projectionMatrix * v; gl_PointSize = vA > 0. ? uPx * (1. + glow * .7 + clamp(edge, 0., 1.)) / -v.z : 0.; }`,
    fragmentShader: 'varying vec3 vCol; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; if (dot(q, q) > .25) discard; gl_FragColor = vec4(vCol, min(vA, 1.)); }',
  });
  let cloud = null, lidar = 0;                                    // lidar: 0 off, 1 on
  function scan(budget) {
    const list = [], T = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), out = new Float32Array(budget * 3); let total = 0;
    const src = [building, ...divM, ...lowM, ...loose.map(f => f.m), ...Object.values(M).map(m => m.still)];
    for (const g of src) { g.updateMatrixWorld(true); const s = g.children[0]; if (s && s.geometry.attributes.position.count) list.push([s.geometry.attributes.position, s.matrixWorld]); }
    for (const [p, m] of list) for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i).applyMatrix4(m); b.fromBufferAttribute(p, i + 1).applyMatrix4(m); c.fromBufferAttribute(p, i + 2).applyMatrix4(m); b.sub(a); c.sub(a); const nx = b.y * c.z - b.z * c.y, ny = b.z * c.x - b.x * c.z, nz = b.x * c.y - b.y * c.x; const ar = Math.hypot(nx, ny, nz); if (a.y < -.14 || ny < -ar * .5) continue; const w = Math.min(ar, 6) * (a.y < .06 && ar > 2 ? .35 : 1) + .012; total += w; T.push([total, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]); }
    let k = 0; for (let i = 0; i < budget; i++) { const q = (i + .5) / budget * total; while (k < T.length - 1 && T[k][0] < q) k++; const t = T[k]; let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } out[i * 3] = t[1] + t[4] * u + t[7] * v; out[i * 3 + 1] = t[2] + t[5] * u + t[8] * v; out[i * 3 + 2] = t[3] + t[6] * u + t[9] * v; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); const p = new THREE.Points(g, ptMat); p.frustumCulled = false; return p;
  }
  function setLidar(on) {
    if (!!lidar === on) return; endDrive(); hand(false); lidar = on ? 1 : 0; tools.lidar.setAttribute('aria-pressed', on); if (on && room) enter(null);
    if (on) { show(); if (cloud) { scene.remove(cloud); cloud.geometry.dispose(); } cloud = scan(small ? 42000 : 95000); scene.add(cloud); if (REDUCE) U.r.value = 24; }
    else if (REDUCE) U.r.value = 0;
    if (!on) show(); paint(); kick();
  }

  // ---------- name board, live screens ----------
  document.fonts.load('900 40px Fraunces').then(() => { const s = sign("Ken's workshop", 4.4, .82, '#E2622B', '#1E1A16'); s.position.set(0, 2.24, -4.19); const b = merge(group(at(box(4.56, .98, .08, C.ink, plain), 0, 2.24, -4.26), at(box(.1, .5, .1, C.ink, plain), -1.7, 1.75, -4.3), at(box(.1, .5, .1, C.ink, plain), 1.7, 1.75, -4.3))); wave(b); wave(s); scene.add(b, s); still(); });
  const scr = (() => {
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 160; const x = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const mt = patch(new THREE.MeshBasicMaterial({ map: t }));
    for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(.87, .52), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (i + uv.getX(k)) / 3); const m = new THREE.Mesh(g, mt); m.position.set(-6.1 + i * 1.08, 1.24, -3.955); scene.add(m); }
    let next = -1;
    return time => {
      if (time < next) return; next = time + .12; x.fillStyle = '#16233A'; x.fillRect(0, 0, 768, 160); x.lineWidth = 3;
      x.strokeStyle = '#2C4468'; for (const r of [24, 46, 68]) { x.beginPath(); x.arc(128, 80, r, 0, 7); x.stroke(); }
      const a = time * 2; x.fillStyle = 'rgba(226,98,43,.75)'; x.beginPath(); x.moveTo(128, 80); x.arc(128, 80, 68, a - .5, a); x.fill();
      x.fillStyle = '#F2C75C'; for (let i = 0; i < 9; i++) { const b = i * 2.4, r = 26 + (i * 17) % 40; x.fillRect(126 + Math.cos(b) * r, 78 + Math.sin(b) * r, 6, 6); }
      [['#E3B03C', 1.1, 34], ['#9FC4C2', 1.9, 18], ['#E2622B', .7, 26]].forEach(([c, f, h], k) => { x.strokeStyle = c; x.beginPath(); for (let i = 0; i <= 46; i++) { const y = 80 + Math.sin((i * .22 + time * 1.6) * f + k) * h * (.6 + .4 * Math.sin(i * .1 + time)); i ? x.lineTo(276 + i * 4.7, y) : x.moveTo(276, y); } x.stroke(); });
      for (let i = 0; i < 8; i++) { const n = Math.floor(time * 3) + i, w = 60 + (n * 53) % 130; x.fillStyle = ['#F1EADB', '#8FE0A0', '#E3B03C', '#6C86B4'][n % 4]; x.fillRect(536, 16 + i * 17, w, 7); }
      t.needsUpdate = true;
    };
  })();

  // ---------- the roof: a saw-tooth factory roof that lifts off when the workshop comes into view ----------
  const roof = []; let roofK = REDUCE ? 1 : 0, roofGo = REDUCE;
  {
    setHull(.02);
    const tooth = (x, w, z0, z1) => {
      const d = z1 - z0, g = new THREE.Group(), sh = new THREE.Shape([[0, 0], [w, 0], [0, 1.05]].map(p => new THREE.Vector2(...p)));
      const e = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), o = new THREE.Mesh(e, new THREE.MeshToonMaterial({ color: C.orange, gradientMap: grad })); o.add(new THREE.LineSegments(new THREE.EdgesGeometry(e, 20), ink)); g.add(o);
      const tilt = Math.atan2(1.05, w), len = Math.hypot(1.05, w); for (let i = 1; i < 5; i++) { const b = box(.05, .02, d, C.rust, plain); b.position.set(w * i / 5, 1.05 * (1 - i / 5) + .015, d / 2); b.rotation.z = -tilt; g.add(b); }
      const wn = Math.round(d / 1.05); for (let i = 0; i < wn; i++) g.add(at(box(.05, .6, d / wn - .16, 0x9FC4C2), -.02, .48, (i + .5) * d / wn));
      g.position.set(x, 1.78, z0); const m = merge(g); wave(m); m.base = m.position.clone(); m.d = roof.length; scene.add(m); roof.push(m);
    };
    const e = .22; tooth(X[0] - e, 2.37, Z[0] - e, Z[2] + e); tooth(X[0] - e + 2.37, 2.15, Z[0] - e, Z[2] + e); tooth(X[1], 1.8, Z[0] - e, Z[2] + e); tooth(X[1] + 1.8, 1.8, Z[0] - e, Z[2] + e); tooth(X[1] + 3.6, 1.8, Z[0] - e, Z[2] + e); tooth(X[2], 2.15, Z[0] - e, Z[1] + e); tooth(X[2] + 2.15, 2.37, Z[0] - e, Z[1] + e);
    setHull(0);
  }
  function poseRoof(dt) {
    const want = roofGo || room || drive ? 1 : 0, was = roofK; roofK = REDUCE ? want : cl(roofK + (want ? dt / 2.3 : -dt / 1.2)); if (roofK === was && poseRoof.done) return roofK > 0 && roofK < 1; poseRoof.done = 1;
    roof.forEach((m, i) => { const k = cl((roofK - i * .055) / .6), q = k * k * (2.4 * k - 1.4 + .9 * (1 - k)); m.visible = k < 1; m.position.set(m.base.x + k * k * (i - 3) * .9, m.base.y + Math.max(0, k * .25 + k * k * k * 11), m.base.z - k * k * 1.2); m.rotation.z = -k * k * (i % 2 ? .5 : -.35); m.rotation.x = k * k * .3; });
    const w = ease(cl((roofK - .3) / .55)); lowM.forEach(m => { m.scale.y = mix(m.up, 1, w); }); shop.classList.toggle('open', roofK > .8);
    return roofK > 0 && roofK < 1;
  }

  // ---------- rooms ----------
  const ROOMS = [
    { id: 'lab', name: 'Robotics lab', star: 1, box: [X[1], 0, Z[1], X[2], 1.7, Z[2]], yaw: .22, pit: .62, pin: [.1, .75, 4.3],
      no: 'Room 01', title: 'Robotics lab', text: '<p>Two machines from my courses: a SCARA arm our team built from scratch, and a two-wheeled robot that keeps itself upright. I programmed both.</p>',
      sw: [['Control the arm', 'hand'], ['Push the robot', 'push'], ['Pull them apart', 'apart']], go: [['Read about the SCARA arm', '#p-scara'], ['Read about the balancing robot', '#p-balance']] },
    { id: 'maze', name: 'Maze arena', box: [X[1], 0, Z[0], X[2], 1, Z[1]], yaw: .12, pit: .86, pin: [0, 1.5, -3.7],
      no: 'Room 02', title: 'Maze arena', text: '<p>My maze robot had to escape an arena it had never seen. This one gets a new random maze every time, and works out the exit live.</p>', sw: [['New maze', 'maze']], live: 1, go: [['Read about the real robot', '#p-ddmr']] },
    { id: 'sim', name: 'Simulation room', box: [X[0], 0, Z[0], X[1], 1.6, Z[1]], yaw: .3, pit: .66, pin: [-5.3, 1.9, -3.4],
      no: 'Room 03', title: 'Simulation room', text: '<p>ROS 2 on the tables: the Mogi robot scanning its world with LiDAR, and three drones carrying one box between them.</p>', sw: [['See it as LiDAR does', 'lidar']], go: [['Read about Mogi', '#p-mogi'], ['Read about the drones', '#p-drone']] },
    { id: 'class', name: 'Classroom', box: [X[2], 0, Z[0], X[3], 1.5, Z[1]], yaw: .25, pit: .66, pin: [5.2, 2.35, -4.2],
      no: 'Room 04', title: 'Classroom', text: '<p>I teach LEGO robotics at Fun Robo and coach World Robot Olympiad teams: three national seasons, three podiums.</p>', go: [['Read about the coaching', '#p-wro']] },
    { id: 'pond', name: 'Shrimp pond', box: [X[2], 0, Z[1], X[3], 1.3, Z[2]], yaw: .38, pit: .5, pin: [5.2, 1.7, 2.1],
      no: 'Outside', title: 'Shrimp pond', text: '<p>WAE Tambak: a water-quality monitor that powers itself from sun and flowing water. I’m its COO and one of its programmers.</p>', go: [['Read about WAE Tambak', '#p-wae']] },
    { id: 'desk', name: 'The desk', box: [X[0], 0, Z[1], X[1], 1.6, Z[2]], yaw: .42, pit: .62, pin: [-5.2, 1.2, 3.9],
      no: 'Room 05', title: 'The desk', text: '<p>Paperwork corner: my CV, the certificates on the wall, and the inbox.</p>', go: [['Download my CV (PDF)', 'assets/cv/CV_Kennenth_Hartono_English.pdf', 1], ['See the awards', '#awards'], ['Send me a message', '#contact']] },
  ];
  const byId = Object.fromEntries(ROOMS.map(r => [r.id, r]));

  // ---------- a maze that is generated and solved on the spot ----------
  function mazeMachine() {
    const N = 7, S = 6.6 / N, root = new THREE.Group(), donor = document.createElement('div'); donor.headless = true; const bot = builders.ddmr(donor).bot; bot.removeFromParent(); bot.scale.setScalar(.82); root.add(bot);
    const px = c => (c - (N - 1) / 2) * S, tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(S * .94, S * .94).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xFFFFFF }), N * N), mm = new THREE.Matrix4(), col = new THREE.Color(); root.add(tiles);
    for (let i = 0; i < N * N; i++) { tiles.setMatrixAt(i, mm.makeTranslation(px(i % N), .012, px(Math.floor(i / N)))); tiles.setColorAt(i, col.setHex(C.white)); }
    const path = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .02, .2), new THREE.MeshBasicMaterial({ color: C.orange }), N * N); path.count = 0; root.add(path);
    let walls = null, open, seen, stack, at0, to, k, head = 0, phase, hold, grow = 0; const D = [[0, 1], [1, 0], [0, -1], [-1, 0]], id = (x, z) => z * N + x;
    const s = { scene: root, tags: [], explodeParts: [], stat: '', bot };
    const paintTile = (i, h) => { tiles.setColorAt(i, col.setHex(h)); tiles.instanceColor.needsUpdate = true; };
    s.fresh = () => {
      if (walls) { root.remove(walls); walls.children.forEach(c => c.geometry.dispose()); }
      open = new Set(); const vis = new Set([0]), st = [0], link = (a, b) => { open.add(a + '-' + b); open.add(b + '-' + a); };
      while (st.length) { const c = st[st.length - 1], x = c % N, z = Math.floor(c / N), o = D.map(([a, b]) => [x + a, z + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && !vis.has(id(a, b))); if (!o.length) { st.pop(); continue; } const [a, b] = o[Math.floor(Math.random() * o.length)]; link(c, id(a, b)); vis.add(id(a, b)); st.push(id(a, b)); }
      setHull(.035); const g = new THREE.Group(), h = .42, w = (x, z, l) => g.add(at(box(l ? S + .09 : .09, h, l ? .09 : S + .09, C.orange), x, h / 2, z));
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { if (x < N - 1 && !open.has(id(x, z) + '-' + id(x + 1, z))) w(px(x) + S / 2, px(z), false); if (z < N - 1 && !open.has(id(x, z) + '-' + id(x, z + 1))) w(px(x), px(z) + S / 2, true); if (!z) w(px(x), px(0) - S / 2, true); if (z === N - 1 && x < N - 1) w(px(x), px(z) + S / 2, true); if (!x) w(px(0) - S / 2, px(z), false); if (x === N - 1) w(px(x) + S / 2, px(z), false); }
      setHull(0); walls = merge(g); wave(walls); root.add(walls); grow = REDUCE ? 1 : 0;
      for (let i = 0; i < N * N; i++) tiles.setColorAt(i, col.setHex(i === N * N - 1 ? C.mustard : C.white)); tiles.instanceColor.needsUpdate = true;
      seen = new Set([0]); stack = [0]; at0 = to = 0; k = 1; phase = 'look'; hold = 0; path.count = 0; s.dead = 0; bot.position.set(px(0), 0, px(0));
    };
    const nextStep = () => {                                      // depth-first search: keep right of unknown, back out of dead ends
      const x = at0 % N, z = Math.floor(at0 / N);
      if (at0 === N * N - 1) { phase = 'done'; hold = 0; const p = stack.slice(); p.forEach((c, i) => path.setMatrixAt(i, mm.makeTranslation(px(c % N), .03, px(Math.floor(c / N))))); path.instanceMatrix.needsUpdate = true; path.max = p.length; return; }
      const o = D.map(([a, b]) => [x + a, z + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => id(a, b)).filter(c => open.has(at0 + '-' + c) && !seen.has(c));
      k = 0; if (o.length) { to = o[0]; seen.add(to); stack.push(to); s.back = false; } else { if (!s.back) s.dead++; s.back = true; paintTile(at0, 0xD9C9B0); stack.pop(); to = stack[stack.length - 1]; }
    };
    s.update = (t, dt) => {
      if (!dt) return; if (grow < 1) { grow = Math.min(1, grow + dt * 1.8); walls.scale.y = Math.max(.02, 1 - Math.pow(1 - grow, 3)); return; } walls.scale.y = 1;
      if (phase === 'done') { hold += dt; path.count = Math.min(path.max, Math.floor(hold * 26)); bot.rotation.y += dt * 5; s.stat = `Out in ${path.max - 1} steps. Explored ${seen.size} of ${N * N} cells.`; if (hold > 4.2) s.fresh(); return; }
      if (k >= 1) { at0 = to; if (stack.includes(at0) && at0 !== N * N - 1) paintTile(at0, 0xF2D48E); nextStep(); if (phase === 'done') return; s.stat = `Explored ${seen.size} of ${N * N} cells · ${s.dead} dead end${s.dead === 1 ? '' : 's'}`; }
      const ax = px(at0 % N), az = px(Math.floor(at0 / N)), bx = px(to % N), bz = px(Math.floor(to / N)), want = Math.atan2(bx - ax, bz - az); let df = want - head; df = Math.atan2(Math.sin(df), Math.cos(df)); head += df * Math.min(1, dt * 16);
      if (Math.abs(df) < .7) k = Math.min(1, k + dt * (s.back ? 5.2 : 3.6)); bot.position.set(mix(ax, bx, k), 0, mix(az, bz, k)); bot.rotation.y = head;
    };
    s.fresh(); return s;
  }

  // ---------- machines ----------
  const DEF = [
    ['scara', 'lab', [-1.2, .5, 1.63], .62, 2.2], ['balancer', 'lab', [1.35, .05, 2.4], .72, 1], ['ddmr', 'maze', [0, .145, -2.5], .47, 1, mazeMachine],
    ['mogi', 'sim', [-5.7, .5, -1.35], .325, 4], ['drones', 'sim', [-3.75, .5, -2.55], .215, 2], ['wro', 'class', [4.85, .44, -1.75], .44, 3], ['wae', 'pond', [5.05, .1, 2.3], .42, 1],
  ];
  const M = {};
  const tidy = g => { const drop = []; g.traverse(o => { if (o.material && o.material.isShadowMaterial) drop.push(o); if (o.isMesh && o.material.isMeshToonMaterial) o.receiveShadow = true; }); drop.forEach(o => o.removeFromParent()); };
  function build([k, where, pos, sc, t0, make]) {
    let s; if (make) s = make(); else { const el = document.createElement('div'); el.headless = true; setHull(.016 / sc); s = builders[k](el); setHull(0); }
    s.scene.fog = null; tidy(s.scene);
    const live = s.scene; live.position.set(...pos); live.scale.setScalar(sc);
    for (let i = 0; i < 40; i++) s.update(t0 + i / 30, 1 / 30, 1 / 30);
    const m = M[k] = { k, s, room: where, live, t: t0 + 1, ex: 0, want: 0, pop: REDUCE ? 1 : 0, sc }; m.still = merge(live); wave(m.still); m.still.visible = live.visible = false; scene.add(live, m.still);
    for (const T of s.tags) { T.d = document.createElement('span'); T.d.className = 'tag3d'; T.d.setAttribute('aria-hidden', 'true'); T.d.textContent = T.text; T.d.style.opacity = 0; pinsEl.appendChild(T.d); }
    show(); still();
  }
  let room = null, drive = null;                                  // room = where the camera is (null: whole workshop)
  const liveIn = () => lidar || U.r.value > 0 ? 'none' : drive ? drive.room || 'lab' : room ? room.id : 'lab';
  function show() {
    for (const k in M) {
      const m = M[k], l = m.room === liveIn(); if (l === m.live.visible && l !== m.still.visible) continue;
      if (!l && m.live.visible) { m.want = m.ex = 0; explode(m); scene.remove(m.still); m.still.children.slice(0, 3).forEach(c => c.geometry && c.geometry.dispose()); m.still = merge(m.live); wave(m.still); scene.add(m.still); }
      m.live.visible = l; m.still.visible = !l;
    }
  }
  function explode(m) { for (const p of m.s.explodeParts) p.o.position.copy(p.base).addScaledVector(p.dir, p.dist * m.ex); }

  // a delivery drone doing rounds above the building
  const courier = (() => { const g = group(at(box(.34, .12, .34, C.ink), 0, 0, 0), at(box(.16, .06, .2, C.mustard), 0, .09, 0), at(box(.3, .24, .3, C.card), 0, -.3, 0), at(box(.02, .2, .02, C.ink, plain), 0, -.12, 0)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, b = box(.62, .04, .06, C.ink, plain); b.rotation.y = -a; g.add(at(b, Math.cos(a) * .3, 0, Math.sin(a) * .3), at(cyl(.06, .06, .1, C.orange, 10), Math.cos(a) * .56, .05, Math.sin(a) * .56)); } const m = merge(g); const pr = new THREE.MeshBasicMaterial({ color: C.ink, transparent: true, opacity: .25, depthWrite: false }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, d = new THREE.Mesh(new THREE.CircleGeometry(.25, 18).rotateX(-Math.PI / 2), pr); d.position.set(Math.cos(a) * .56, .13, Math.sin(a) * .56); m.add(d); } wave(m); scene.add(m); return m; })();
  function fly3(t) { const a = t * .32, x = Math.cos(a) * 6.4, z = Math.sin(a * 2) * 2.6; courier.position.set(x, 3.1 + Math.sin(t * 1.4) * .16, z); const dx = -Math.sin(a) * 6.4, dz = Math.cos(a * 2) * 5.2; courier.rotation.set(dz * .025, Math.atan2(dx, dz), -dx * .025); courier.visible = !room && U.r.value <= 0 && roofK > .75; }

  // ---------- the robot you can drive ----------
  const hud = $('#shopHud'), hudT = hud.querySelector('p'), pad = $('#shopPad'), seen = new Set();
  let rover = null; const key = { x: 0, z: 0 }, keys = {}, RR = .27, stick = { x: 0, y: 0, on: false };
  function makeRover() {
    const el = document.createElement('div'); el.headless = true; setHull(.03); const s = builders.balancer(el); setHull(0); tidy(s.scene); s.cup.visible = false; s.ext = { push: 0, v: 0 }; s.robot.rotation.y = 0;
    const g = new THREE.Group(); g.add(s.scene); s.scene.scale.setScalar(.46); const ring = new THREE.Mesh(new THREE.RingGeometry(.4, .47, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.mustard, transparent: true, opacity: .9 })); ring.position.y = .02; g.add(ring); scene.add(g);
    return { s, g, x: 0, z: 5.1, a: Math.PI, v: 0, y: -.1 };
  }
  function startDrive() {
    if (drive) return; setLidar(false); if (room) enter(null, true); rover = rover || makeRover(); rover.g.visible = true; rover.x = 0; rover.z = 5.1; rover.a = Math.PI; rover.v = 0; drive = { room: null }; seen.clear(); tick(); tools.drive.setAttribute('aria-pressed', true); tools.drive.textContent = 'Stop driving';
    shop.classList.add('driving'); hud.hidden = false; pad.hidden = !matchMedia('(pointer: coarse)').matches; say(pad.hidden ? 'Arrow keys or WASD to drive. Visit all six rooms.' : 'Drag the stick to drive. Visit all six rooms.'); align(); layout(); go(); show(); canvas.focus({ preventScroll: true });
  }
  function endDrive() { if (!drive) return; drive = null; rover.g.visible = conf.visible = false; for (const k in keys) delete keys[k]; stick.on = false; stick.x = stick.y = 0; tools.drive.setAttribute('aria-pressed', false); tools.drive.textContent = 'Drive a robot'; shop.classList.remove('driving'); hud.hidden = pad.hidden = true; loose.forEach(f => { f.x = f.x0; f.z = f.z0; f.vx = f.vz = 0; }); layout(); go(); show(); }
  const say = (t, h) => { hudT.innerHTML = t; if (h) { const a = document.createElement('a'); a.href = h[1]; a.textContent = h[0] + ' ↓'; hudT.append(' ', a); } };
  const tick = () => { hud.querySelector('b').textContent = seen.size + '/6'; };
  function roll(dt) {
    const r = rover; let ix = (keys.r || 0) - (keys.l || 0) + stick.x, iz = (keys.d || 0) - (keys.u || 0) + stick.y; const n = Math.hypot(ix, iz), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw); if (n > 1) { ix /= n; iz /= n; }
    const wx = ix * cy + iz * sy, wz = -ix * sy + iz * cy, m = Math.min(1, n); let want = 0;
    if (m > .08) { let d = Math.atan2(wx, wz) - r.a; d = Math.atan2(Math.sin(d), Math.cos(d)); r.a += d * Math.min(1, dt * 7.5); want = Math.max(0, Math.cos(d)) * m * 3.1; }
    const dv = (want - r.v) * Math.min(1, dt * 5); r.v += dv; r.s.ext.v = r.v / .46; r.s.ext.push = dv / Math.max(dt, .004) * 1.1;
    r.x += Math.sin(r.a) * r.v * dt; r.z += Math.cos(r.a) * r.v * dt; r.x = cl(r.x, -8.2, 8.4); r.z = cl(r.z, -5.2, 5.6);
    for (const f of loose) { const dx = f.x - r.x, dz = f.z - r.z, d = Math.hypot(dx, dz) || 1, o = f.r + RR - d; if (o > 0) { f.x += dx / d * o; f.z += dz / d * o; f.vx = dx / d * (r.v * .9 + .3); f.vz = dz / d * (r.v * .9 + .3); r.v *= .93; } }
    const block = (o, R) => { let hit = 0; for (const b of solid) { const qx = cl(o.x, b[0], b[2]), qz = cl(o.z, b[1], b[3]); let dx = o.x - qx, dz = o.z - qz; const d = Math.hypot(dx, dz); if (d >= R) continue; if (d < 1e-5) { const e = [o.x - b[0], b[2] - o.x, o.z - b[1], b[3] - o.z], i = e.indexOf(Math.min(...e)); if (i < 2) o.x = i ? b[2] + R : b[0] - R; else o.z = i > 2 ? b[3] + R : b[1] - R; } else { o.x = qx + dx / d * R; o.z = qz + dz / d * R; } hit = 1; } for (const c of round) { const dx = o.x - c[0], dz = o.z - c[1], d = Math.hypot(dx, dz) || 1; if (d < c[2] + R) { o.x = c[0] + dx / d * (c[2] + R); o.z = c[1] + dz / d * (c[2] + R); hit = 1; } } return hit; };
    for (const f of loose) { if (!f.vx && !f.vz) continue; f.x += f.vx * dt; f.z += f.vz * dt; f.a += (f.vx + f.vz) * dt * 1.6; const k = Math.exp(-dt * 4); f.vx *= k; f.vz *= k; if (block(f, f.r)) { f.vx *= .5; f.vz *= .5; } if (Math.hypot(f.vx, f.vz) < .03) f.vx = f.vz = 0; }
    if (block(r, RR)) r.v *= .9;
    const inside = Math.abs(r.x) < 7.05 && Math.abs(r.z) < 4.4; r.y += ((inside ? 0 : -.11) - r.y) * Math.min(1, dt * 14);
    r.s.update(clock, dt, dt); r.g.position.set(r.x, r.y, r.z); r.g.rotation.y = r.a;
    const here = inside ? ROOMS.find(q => r.x > q.box[0] && r.x < q.box[3] && r.z > q.box[2] && r.z < q.box[5]) : null;
    if (here && here.id !== drive.room) { drive.room = here.id; const first = !seen.has(here.id); seen.add(here.id); tick(); show(); if (seen.size === 6 && first) { say('All six rooms. You know the place now.', ['Say hi', '#contact']); party(); } else say(`<strong>${here.title}</strong>`, [here.go[0][2] ? 'See the awards' : here.go[0][0], here.go[0][2] ? '#awards' : here.go[0][1]]); }
  }
  // paper confetti for a full tour
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.13, .08), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 140), cp = []; conf.visible = false; conf.frustumCulled = false; scene.add(conf); { const c = new THREE.Color(); for (let i = 0; i < 140; i++) { conf.setColorAt(i, c.setHex([C.orange, C.mustard, C.blue, C.green, C.red, C.white][i % 6])); cp.push({}); } }
  let confT = 9; const dm = new THREE.Object3D();
  function party() { if (REDUCE) return; confT = 0; conf.visible = true; cp.forEach(p => { const a = Math.random() * 6.3, s = Math.random() * 2.6; Object.assign(p, { x: rover.x, y: .7, z: rover.z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 4 + Math.random() * 3.5, r: Math.random() * 6 }); }); }
  function rain(dt) { if (!conf.visible) return; confT += dt; if (confT > 4.5) { conf.visible = false; return; } cp.forEach((p, i) => { p.vy -= 6 * dt; if (p.vy < -1.3) p.vy = -1.3; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(.03, p.y + p.vy * dt); dm.position.set(p.x, p.y, p.z); const sp = p.y > .04 ? confT * 7 + p.r : p.r; dm.rotation.set(p.y > .04 ? sp : -1.57, sp * .6, 0); dm.updateMatrix(); conf.setMatrixAt(i, dm.matrix); }); conf.instanceMatrix.needsUpdate = true; }

  const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }, typing = e => /INPUT|TEXTAREA/.test(e.target.tagName);
  addEventListener('keydown', e => { if (!drive || !vis || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEY[e.code]; if (k) { keys[k] = 1; e.preventDefault(); kick(); } });
  addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys[k] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  { const knob = pad.firstElementChild, mv = e => { const b = pad.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left - R) / (R * .7), y = (e.clientY - b.top - R) / (R * .7); const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * R * .5}px,${y * R * .5}px)`; kick(); }, end = () => { stick.on = false; stick.x = stick.y = 0; knob.style.transform = ''; };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); stick.on = true; pad.setPointerCapture(e.pointerId); mv(e); }); pad.addEventListener('pointermove', e => { if (stick.on) mv(e); }); pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); }

  // ---------- pins, room buttons, tools, card ----------
  ROOMS.forEach(r => {
    const p = document.createElement('button'); p.type = 'button'; p.className = 'pin' + (r.star ? ' star' : ''); p.textContent = r.name; p.addEventListener('click', () => enter(r.id)); pinsEl.appendChild(p); r.p = p;
    p.addEventListener('pointerenter', () => hover(r)); p.addEventListener('pointerleave', () => hover(null));
    r.v = new THREE.Vector3(...r.pin); r.b3 = new THREE.Box3(new THREE.Vector3(r.box[0], -.1, r.box[2]), new THREE.Vector3(r.box[3], .7, r.box[5]));
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.orange, transparent: true, opacity: .32, depthWrite: false })); glow.visible = false; scene.add(glow);
  let hot = null;
  function hover(r) { if (r === hot) return; hot && hot.p.classList.remove('hot'); hot = r; canvas.classList.toggle('over', !!r); glow.visible = !!r && r !== room && !lidar; if (r) { r.p.classList.add('hot'); const b = r.box; glow.position.set((b[0] + b[3]) / 2, .012, (b[2] + b[5]) / 2); glow.scale.set(b[3] - b[0] - .16, 1, b[5] - b[2] - .16); } kick(); }

  const mk = (host, t, c, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (c) b.className = c; b.addEventListener('click', f); host.appendChild(b); return b; };
  mk(nav, '← Whole workshop', 'home', () => enter(null)); ROOMS.forEach(r => { r.n = mk(nav, r.name, '', () => enter(r.id)); });
  const bar = $('#shopTools'), tools = {
    drive: mk(bar, 'Drive a robot', 'go1', () => drive ? endDrive() : startDrive()),
    lidar: mk(bar, 'LiDAR view', '', () => setLidar(!lidar)),
    night: mk(bar, 'Night', '', () => { night = !night; light(); }),
  }; for (const k in tools) tools[k].setAttribute('aria-pressed', 'false');
  shop.querySelectorAll('.shop-intro [data-room]').forEach(b => b.addEventListener('click', () => enter(b.dataset.room)));
  shop.querySelectorAll('.shop-intro [data-drive]').forEach(b => b.addEventListener('click', startDrive));
  addEventListener('keydown', e => { if (e.key !== 'Escape' || document.querySelector('dialog[open]') || shop.getBoundingClientRect().bottom < 80) return; if (drive) endDrive(); else if (room) enter(null); else if (lidar) setLidar(false); });

  let statEl = null;
  const byHand = () => M.scara && M.scara.s.man && !M.scara.s.man.home;
  function hand(on) {
    const m = M.scara; if (!m || !!byHand() === on) return; m.s.hand(on); if (on) m.want = 0; canvas.classList.toggle('aim', on); aimDot.visible = on; const b = card.querySelector('[data-k=hand]'); if (b) b.setAttribute('aria-pressed', on);
    if (statEl) statEl.remove(); statEl = null; if (on) { statEl = document.createElement('p'); statEl.className = 'stat'; statEl.setAttribute('aria-live', 'off'); card.querySelector('.sw').after(statEl); hint = 'Move over the table, click the yellow block to grab it.'; } layout(); kick();
  }
  let hint = '';
  const aimDot = new THREE.Mesh(new THREE.RingGeometry(.09, .13, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.orange, transparent: true, opacity: .9, depthTest: false })); aimDot.visible = false; aimDot.renderOrder = 5; scene.add(aimDot);
  function fill(r) {
    statEl = null; card.innerHTML = `<p class="eyebrow">${r.no}</p><h2>${r.title}</h2>${r.text}${r.sw ? '<div class="sw"></div>' : ''}${r.live ? '<p class="stat"></p>' : ''}<p class="go"></p>`; if (r.live) statEl = card.querySelector('.stat');
    (r.sw || []).forEach(([t, k]) => {
      const b = mk(card.querySelector('.sw'), t, '', () => {
        if (k === 'push' && M.balancer) M.balancer.s.onTap();
        if (k === 'hand') hand(b.getAttribute('aria-pressed') !== 'true');
        if (k === 'maze' && M.ddmr) M.ddmr.s.fresh();
        if (k === 'lidar') setLidar(true);
        if (k === 'apart') { hand(false); const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); for (const n of ['scara', 'balancer']) if (M[n]) M[n].want = on ? 1 : 0; }
        push = performance.now(); kick();
      }); b.dataset.k = k; if (/hand|apart/.test(k)) b.setAttribute('aria-pressed', 'false');
    });
    r.go.forEach(([t, h, dl]) => { const a = document.createElement('a'); a.href = h; a.textContent = t + (dl ? '' : ' ↓'); if (dl) a.setAttribute('download', ''); card.querySelector('.go').appendChild(a); });
  }
  const align = () => { const y = shop.getBoundingClientRect().top; if (Math.abs(y - 66) > 40) scrollTo({ top: scrollY + y - 64, behavior: REDUCE ? 'instant' : 'smooth' }); };
  function go() { yaw = pitch = vy = 0; if (REDUCE) { v = { ...goal() }; fly = 1; } else { from = { ...v }; fly = 0; flyT = performance.now(); } kick(); }
  function enter(id, quiet) {
    const r = id ? byId[id] : null; if (drive) endDrive(); if (r) setLidar(false); if (r === room) return;
    hand(false); room = r; hover(null); shop.classList.toggle('in', !!r);
    ROOMS.forEach(q => { if (q === r) q.n.setAttribute('aria-current', 'true'); else q.n.removeAttribute('aria-current'); });
    card.hidden = true;
    if (r) { fill(r); void card.offsetWidth; card.hidden = false; card.focus({ preventScroll: true }); nav.scrollLeft = r.n.offsetLeft - (nav.clientWidth - r.n.offsetWidth) / 2; align(); }
    else if (!quiet) shop.querySelector('.shop-intro .btn').focus({ preventScroll: true });
    layout(); show(); go();
  }

  // ---------- camera ----------
  let W = 0, H = 0, narrow = false, home0 = null, v = null, from = null, fly = 1, flyT = 0, yaw = 0, pitch = 0, vy = 0, mx = 0, my = 0, ex = 0, ey = 0;
  const p3 = new THREE.Vector3();
  function aim(q, dy = 0, dp = 0) {
    const y = q.yaw + dy, p = cl(q.pit + dp, .3, 1.25), d = q.dist;
    cam.position.set(q.x + d * Math.cos(p) * Math.sin(y), q.y + d * Math.sin(p), q.z + d * Math.cos(p) * Math.cos(y)); cam.lookAt(q.x, q.y, q.z);
    cam.aspect = W / H; cam.setViewOffset(W, H, -q.ox, -q.oy, W, H); cam.updateMatrixWorld(true);
  }
  // distance and offset that place a box inside a screen rectangle
  function fit(b, yw, pt, x0, y0, x1, y1) {
    const q = { x: (b[0] + b[3]) / 2, y: (b[1] + b[4]) / 2, z: (b[2] + b[5]) / 2, yaw: yw, pit: pt, dist: 20, ox: 0, oy: 0 }; let e;
    const ext = () => { aim(q); let a = 1e9, c = -1e9, f = 1e9, g = -1e9; for (let i = 0; i < 8; i++) { p3.set(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]).project(cam); const X = (p3.x * .5 + .5) * W, Y = (.5 - p3.y * .5) * H; a = Math.min(a, X); c = Math.max(c, X); f = Math.min(f, Y); g = Math.max(g, Y); } return [a, f, c, g]; };
    let lo = 5, hi = 110; for (let i = 0; i < 18; i++) { q.dist = (lo + hi) / 2; e = ext(); if (e[2] - e[0] > x1 - x0 || e[3] - e[1] > y1 - y0) lo = q.dist; else hi = q.dist; }
    e = ext(); q.ox = (x0 + x1) / 2 - (e[0] + e[2]) / 2; q.oy = (y0 + y1) / 2 - (e[1] + e[3]) / 2; return q;
  }
  const nameEnd = () => { const g = document.createRange(); g.selectNodeContents(intro.querySelector('.shop-title')); return g.getBoundingClientRect().right - shop.getBoundingClientRect().left + (shop.matches('.in,.driving') ? 40 : 0); };
  function layout() {
    W = shop.clientWidth; narrow = W <= 900;
    if (narrow && (room || drive)) shop.style.height = Math.max(620, Math.min(innerHeight - 58, 780)) + 'px'; else shop.style.height = '';
    H = shop.clientHeight; shown = 0; sharpen();
    const whole = [-8.2, 0, -4.4, 8.4, 2.1, 5.6];
    home0 = narrow ? fit(whole, .5, .74, 4, intro.offsetHeight + 74, W - 4, H - 78) : fit(whole, .38, .68, Math.max(W * .35, nameEnd() - 6), 54, W - 22, H - 26);
    const cr = card.hidden ? null : card.getBoundingClientRect(), sr = shop.getBoundingClientRect(), left = narrow ? 8 : cr ? cr.right - sr.left + 34 : W * .36, bot = narrow && cr ? cr.top - sr.top - 14 : H - 84;
    ROOMS.forEach(r => { r.view = fit(r.box, r.yaw, r.pit, left, narrow ? 12 : 62, W - (narrow ? 8 : 40), bot); });
    if (!v) v = { ...home0 }; else if (fly >= 1) v = { ...goal() };
  }
  const chase = { x: 0, y: .3, z: 0, yaw: .3, pit: .86, dist: 18, ox: 0, oy: 0 };
  function goal() { if (drive) { chase.x = rover.x + Math.sin(rover.a) * rover.v * .28; chase.z = rover.z + Math.cos(rover.a) * rover.v * .28 - .2; chase.dist = Math.max(18.5, 6.4 / (.389 * W / H)); return chase; } return room ? room.view : home0; }
  function sharpen() { const q = moving() ? Math.min(own, Q[tier]) : own; if (q !== shown) { shown = q; R.setPixelRatio(q); R.setSize(W, H, false); U.px.value = (small ? 52 : 58) * q * Math.max(.75, H / 834); } }
  const moving = () => fly < 1 || down || drive || Math.abs(vy) > .002 || (roofK > 0 && roofK < 1);

  // ---------- pointer: drag to look around, click to walk in ----------
  let down = false, lx = 0, ly = 0, trav = 0, push = 0; const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), hitP = new THREE.Vector3(), tab = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.62);
  const cast = e => { const b = canvas.getBoundingClientRect(); nd.set((e.clientX - b.left) / W * 2 - 1, 1 - (e.clientY - b.top) / H * 2); ray.setFromCamera(nd, cam); };
  const pick = e => { cast(e); let best = null, bd = 1e9; for (const r of ROOMS) if (ray.ray.intersectBox(r.b3, hitP)) { const d = hitP.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = r; } } return best; };
  function reach(e, click) {
    const m = byHand() && M.scara.s.man; if (!m || m.go) return; cast(e); if (!ray.ray.intersectPlane(tab, hitP)) return; const o = DEF[0][2]; let x = cl((hitP.x - o[0]) / .62, -1.95, 1.95), z = cl((hitP.z - o[2]) / .62, -.7, 1.75), d = Math.hypot(x, z) || 1; const k = cl(d, .75, 2.34) / d; x *= k; z *= k;
    if (click) { const r = M.scara.s.rest; if (!m.hold && Math.hypot(x - r.x, z - r.z) < .5) { x = r.x; z = r.z; } m.go = true; } m.tx = x; m.tz = z; kick();
  }
  canvas.addEventListener('pointerdown', e => { down = true; trav = 0; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); if (byHand()) reach(e); kick(); });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { const b = canvas.getBoundingClientRect(); mx = (e.clientX - b.left) / W - .5; my = (e.clientY - b.top) / H - .5; }
    if (byHand()) { trav += down ? Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly) : 0; lx = e.clientX; ly = e.clientY; reach(e); return; }
    if (down) { const dx = e.clientX - lx, dy = e.clientY - ly; trav += Math.abs(dx) + Math.abs(dy); if (!drive) { vy = -dx * .006; yaw = cl(yaw + vy, -.75, .75); if (e.pointerType === 'mouse') pitch = cl(pitch + dy * .004, -.25, .35); } lx = e.clientX; ly = e.clientY; kick(); }
    else if (e.pointerType === 'mouse' && fly >= 1 && !drive) { const r = pick(e); hover(r === room ? null : r); }
  });
  const up = e => { if (!down) return; down = false; canvas.classList.remove('drag'); if (e.type === 'pointerup' && trav < 9 && !drive) { if (byHand()) reach(e, true); else { const r = pick(e); if (r && r !== room) enter(r.id); else if (r && r.id === 'lab' && M.balancer) M.balancer.s.onTap(); } } kick(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { mx = my = 0; if (!down) hover(null); });

  // ---------- light ----------
  let night = isDark();
  function light() { const d = night; hemi.intensity = d ? .42 : 1.2; hemi.color.setHex(d ? 0xB9C4E6 : 0xFFF6E6); sun.intensity = d ? .5 : 1.7; sun.color.setHex(d ? 0x9FB2E8 : 0xFFFFFF); lamps.forEach(l => { l.intensity = d ? l.p * 1.15 : 0; l.visible = d; }); tools.night.setAttribute('aria-pressed', d); paint(); still(); }
  function paint() { shop.classList.toggle('dusk', night || !!lidar); shop.classList.toggle('lidar', !!lidar); }
  addEventListener('themechange', () => { night = isDark(); light(); });

  // ---------- drawing ----------
  function tags() {
    for (const k in M) {
      const m = M[k], on = m.live.visible && room && m.ex > .6;
      if (!on) { if (m.lab) { m.s.tags.forEach(T => T.d.style.opacity = 0); m.lab = false; } continue; }
      m.lab = true; const L = [];
      for (const T of m.s.tags) { if (!T.w) { T.w = T.d.offsetWidth; T.h = T.d.offsetHeight; } T.a.getWorldPosition(p3).project(cam); const ax = (p3.x * .5 + .5) * W, ay = (.5 - p3.y * .5) * H; L.push({ T, ax, ay, x: cl(T.side < 0 ? ax - T.w + 4 : T.side > 0 ? ax - 4 : ax - T.w / 2, 6, W - T.w - 6), y: ay - T.h - 14 }); }
      L.sort((a, b) => b.y - a.y).forEach((q, i) => {
        for (let n = 0; n < 8; n++) { const hit = L.slice(0, i).find(o => q.x < o.x + o.T.w && q.x + q.T.w > o.x && q.y < o.y + o.T.h + 5 && q.y + q.T.h + 5 > o.y); if (!hit) break; q.y = hit.y - q.T.h - 6; }
        const st = q.T.d.style; st.opacity = 1; st.transform = `translate(${q.x}px,${q.y}px)`; st.zIndex = Math.round(q.y); st.setProperty('--sx', cl(q.ax - q.x, 4, q.T.w - 6) + 'px'); st.setProperty('--sh', Math.max(0, q.ay - q.y - q.T.h) + 'px');
      });
    }
  }
  function pins() {
    if (room || drive) return; const L = [];
    ROOMS.forEach(r => { if (!r.w) { r.w = r.p.offsetWidth; r.h = r.p.offsetHeight; } p3.copy(r.v).project(cam); L.push({ r, x: cl((p3.x * .5 + .5) * W - r.w / 2, 4, W - r.w - 4), y: (.5 - p3.y * .5) * H - r.h / 2 }); });
    L.forEach((a, i) => { for (const b of L.slice(0, i)) if (a.x < b.x + b.r.w + 4 && a.x + a.r.w + 4 > b.x && Math.abs(a.y - b.y) < a.r.h + 3) a.y = b.y + (a.y < b.y ? -1 : 1) * (a.r.h + 4); a.r.p.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`; });
  }
  let clock = 0, statT = 0;
  function draw(dt) {
    clock += dt; const roofBusy = poseRoof(dt); if (drive) roll(dt);
    const g = goal();
    if (fly < 1) { fly = Math.min(1, (performance.now() - flyT) / 1250); const k = ease(fly); for (const q in g) v[q] = q === 'dist' ? Math.exp(mix(Math.log(from.dist), Math.log(g.dist), k)) : mix(from[q], g[q], k); }
    else if (drive) { const k = 1 - Math.exp(-dt * 6); for (const q in g) v[q] += (g[q] - v[q]) * k; }
    if (!down) { yaw += vy; vy *= .9; if (Math.abs(vy) < .0004) vy = 0; yaw = cl(yaw, -.75, .75); }
    const k2 = 1 - Math.exp(-dt * 3), man = byHand() && M.scara.s.man; ex += ((drive || man ? 0 : mx) - ex) * k2; ey += ((drive || man ? 0 : my) - ey) * k2;
    const w = drive ? .55 : room && Z[0] === room.box[2] ? .22 : 1; divY += REDUCE ? w - divY : (w - divY) * Math.min(1, dt * 5); divM.forEach(d => { d.scale.y = divY * mix(1.7 / .75, 1, ease(cl((roofK - .3) / .55))); });
    // the scan wave
    if (lidar ? U.r.value < 24 : U.r.value > 0) { const was = U.r.value; U.r.value = cl(was + (lidar ? dt * (3.5 + was * .55) : -dt * 26), 0, 24); if (!lidar && U.r.value <= 0) { if (cloud) cloud.visible = false; show(); } } if (cloud && lidar) cloud.visible = true;
    U.t.value = clock; const solidOn = U.r.value < 24; [building, ...divM, ...lowM, ...loose.map(f => f.m)].forEach(o => { o.visible = solidOn; }); if (U.r.value > 0) for (const q in M) M[q].still.visible = solidOn;
    loose.forEach(f => { f.m.position.set(f.x, f.y, f.z); f.m.rotation.y = f.a; });
    scr(clock); if (!REDUCE || clock < 1) fly3(clock); rain(dt);
    for (const q in M) {
      const m = M[q]; if (m.pop < 1 && roofK > .35) { m.pop = Math.min(1, m.pop + dt * 2.2); } if (m.pop <= 1) { const s = m.pop >= 1 ? m.sc : m.sc * (1 + 2.7 * Math.pow(m.pop - 1, 3) + 1.7 * Math.pow(m.pop - 1, 2)); m.live.scale.setScalar(Math.max(.001, s)); m.still.scale.setScalar(Math.max(.001, s)); if (m.pop >= 1) m.pop = 2; }
      if (!m.live.visible) continue; const run = !(m.want && q === 'scara') && !REDUCE; if (run) m.t += dt;
      if (q !== 'scara' || run || m.s.man) m.s.update(m.t, REDUCE && q !== 'ddmr' ? 0 : dt, dt); if (m.s.resume) { m.t = m.s.resume; m.s.resume = 0; }
      if (m.want !== m.ex) { m.ex += (m.want - m.ex) * (REDUCE ? 1 : Math.min(1, dt * 5)); if (Math.abs(m.want - m.ex) < .003) m.ex = m.want; } if (m.ex || m.exd) explode(m); m.exd = m.ex > 0;
    }
    if (man) {
      const o = DEF[0][2]; aimDot.position.set(o[0] + man.tx * .62, .605, o[2] + man.tz * .62);
      if (man.did) { hint = man.did === 'grab' ? 'Got it. Click anywhere to put it down.' : man.did === 'drop' ? 'Placed. Pick it up again?' : 'Nothing there. Aim for the yellow block.'; man.did = null; statT = 0; }
      if (man.q && clock > statT) { statT = clock + .1; const d = a => Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 57.3); statEl.innerHTML = `${hint}<br><b>Joint 1</b> ${d(man.q[0])}° · <b>Joint 2</b> ${d(man.q[1])}°`; }
    } else if (room && room.live && statEl && M.ddmr && clock > statT) { statT = clock + .15; if (statEl.textContent !== M.ddmr.s.stat) statEl.textContent = M.ddmr.s.stat; }
    const sway = REDUCE || room || drive || down ? 0 : Math.sin(clock * .25) * .035;
    aim(v, yaw + sway + ex * .13, pitch + ey * .07); R.shadowMap.needsUpdate = solidOn; R.render(scene, cam); pins(); tags(); return roofBusy;
  }
  let running = false, last = 0, vis = true, late = 0, n = 0, slow = 0, skipT = 0;
  function still() { if (v && !running) kick(); }
  function loop(now) {
    if (!vis || document.hidden || window.__freeze) { running = false; return; }
    const busy = byHand() || (lidar ? U.r.value < 24 : U.r.value > 0) || conf.visible, mv = moving() || Object.values(M).some(m => m.pop < 1) || busy;
    if (!mv && now - skipT < (tier > 1 ? 48 : 30)) { requestAnimationFrame(loop); return; }          // idle: about 30 frames a second is plenty
    const gap = now - last, dt = Math.min(.05, gap / 1000); last = skipT = now; sharpen(); draw(dt);
    if (mv && gap < 250) { late += gap; if (++n === 24) { slow = late / n > 24 ? slow + 1 : 0; if (slow && tier < Q.length - 1) tier++; n = late = 0; } }
    if (REDUCE && !mv && now - push > 1500 && !(room && room.live)) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function kick() { if (!running && vis && !window.__freeze) { running = true; last = performance.now() - 16; requestAnimationFrame(loop); } }
  new IntersectionObserver(e => { vis = e[0].isIntersecting; kick(); }).observe(shop); document.addEventListener('visibilitychange', kick);
  const peek = () => { if (REDUCE) return; const t = shop.getBoundingClientRect().top; if (t < innerHeight * .42) roofGo = true; else if (t > innerHeight * .95) roofGo = false; };
  addEventListener('scroll', peek, { passive: true }); peek();
  addEventListener('resize', () => { if (shop.clientWidth !== W || !narrow) { ROOMS.forEach(r => { r.w = 0; }); layout(); kick(); } });
  document.fonts.ready.then(() => { ROOMS.forEach(r => { r.w = 0; }); layout(); kick(); });

  layout(); light(); draw(.016); shop.classList.add('ready'); kick();
  let i = 0; const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 400 }) : f => setTimeout(f, 40);
  (function next() { if (i < DEF.length) { build(DEF[i++]); idle(next); } })();
  window.__ws = { at: (x, y, z) => { p3.set(x, y, z).project(cam); const b = canvas.getBoundingClientRect(); return [(p3.x * .5 + .5) * W + b.left, (.5 - p3.y * .5) * H + b.top]; }, draw, enter, startDrive, endDrive, setLidar, hand, M, R, ROOMS, U, solid, round, loose, rover: () => rover, keys, info: () => ({ tier, shown, own, calls: R.info.render.calls, tris: R.info.render.triangles, room: room && room.id, drive: drive && drive.room, seen: seen.size, fly, roofK: +roofK.toFixed(2) }) };
}
