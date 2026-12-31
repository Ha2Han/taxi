// 우리 집: 캐릭터가 돌아다니는 방
const H = { spots: [], goal: null };
function buildHome() {
  const s = H.scene = new THREE.Scene(); H.cam = new THREE.PerspectiveCamera(36, 1, .1, 60);
  H.amb = new THREE.HemisphereLight(0xfff4e0, 0xc9a080, .75); s.add(H.amb);
  H.sun = new THREE.DirectionalLight(0xffe2b8, .6); H.sun.position.set(-3, 8, 5); H.sun.castShadow = true; H.sun.shadow.mapSize.set(1024, 1024); Object.assign(H.sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); H.sun.shadow.bias = -.002; s.add(H.sun);
  H.room = new THREE.Group(); s.add(H.room);
  H.me = makeChar({ color: PCOL.me, cap: 0x22252a }); H.me.scale.setScalar(.95); H.me.position.set(0, 0, 1); s.add(H.me); H.ph = 0;
}
function dressHome(S, night) {
  const g = H.room; while (g.children.length) { const m = g.children.pop(); m.parent = null; m.geometry && m.geometry.dispose(); }
  const t = HOMES[S.home], b = new Builder(), F = S.furn, wood = 0xb57a4a, white = 0xfaf5ea;
  H.scene.background = new THREE.Color(night ? 0x0e1216 : 0x2b2f30);
  b.box(8.4, .3, 6.8, t.floor, 0, -.15, 0); for (let i = 0; i < 9; i++) b.box(8.2, .01, .03, 0x8a5a3a, 0, .005, -3 + i * .75);
  b.box(8.4, 3, .2, t.wall, 0, 1.5, -3.4); b.box(.2, 3, 6.8, t.wall, -4.1, 1.5, 0); b.box(.2, 3, 3, t.wall, 4.1, 1.5, -1.9); b.box(8.2, .18, .06, white, 0, .09, -3.28); b.box(.06, .18, 6.6, white, -3.98, .09, 0);
  // 창밖
  const sky = night ? 0x27305e : 0x9fdcf2; b.box(2.4, 1.4, .06, white, 1.1, 1.75, -3.28); b.box(2.2, 1.2, .06, sky, 1.1, 1.75, -3.26);
  if (S.home === 2) { b.box(2.2, .4, .02, 0x4f9fc4, 1.1, 1.35, -3.22); b.box(2.2, .07, .02, 0xe9e4d8, 1.1, 1.55, -3.215); }
  for (const [x, h] of [[.3, .5], [.65, .75], [1.05, .4], [1.5, .85], [1.9, .55]]) b.box(.3, h, .02, night ? 0x3b4470 : 0xd8e6ea, x, (S.home === 2 ? 1.55 : 1.15) + h / 2 * .8, -3.225);
  b.box(.06, 1.2, .05, white, 1.1, 1.75, -3.2); for (const q of [-1, 1]) b.box(.35, 1.6, .1, 0xff9f6b, 1.1 + q * 1.35, 1.75, -3.2);
  // 침대
  const bc = F.bed3 ? 0xd9c7f0 : F.bed2 ? 0x8fc7b0 : 0xc9b394, bw = F.bed3 ? 2.3 : 1.6, bx = -3.9 + bw / 2;
  b.box(bw, .35, 2.5, wood, bx, .2, -2); b.box(bw - .1, .25, 2.4, white, bx, .47, -2); b.box(bw, .2, 1.6, bc, bx, .58, -1.6); b.sph(bw * .28, .14, .25, white, bx, .7, -2.9); b.box(bw, F.bed3 ? 1.3 : .9, .14, wood, bx, .5, -3.22);
  // 책상과 컴퓨터
  b.box(1.7, .08, .8, wood, 3, .85, -2.8); for (const q of [-.75, .75]) b.box(.08, .85, .7, wood, 3 + q, .42, -2.8); b.box(.9, .56, .06, 0x33373d, 3, 1.3, -2.95); b.box(.82, .48, .02, 0x7fd4ff, 3, 1.3, -2.91); b.box(.1, .15, .1, 0x33373d, 3, .95, -2.95); b.box(.6, .03, .2, white, 3, .9, -2.6); b.cyl(.24, .08, 0xe8842c, 3, .5, -1.9); b.cyl(.05, .5, 0x33373d, 3, .25, -1.9);
  // 옷장, 문
  b.box(.7, 2.1, 1.3, 0xd9a76c, -3.6, 1.05, .6); b.box(.04, 1.9, .04, wood, -3.23, 1.05, .6); for (const q of [-.12, .12]) b.sph(.04, .04, .04, 0xffd23f, -3.22, 1.05, .6 + q);
  b.box(.14, 2.3, 1.2, 0xe8642c, 4.04, 1.15, 1.1); b.sph(.06, .06, .06, 0xffd23f, 3.93, 1.1, 1.5); b.box(1, .03, 1.1, 0x8fb573, 3.35, .015, 1.1);
  // 상장 액자
  S.trophies.slice(-6).forEach((m, i) => { const x = -1.5 + i % 3 * .62, y = 2.35 - (i > 2 ? .62 : 0); b.box(.5, .5, .05, 0xf2c23e, x, y, -3.27); b.box(.4, .4, .03, white, x, y, -3.24); b.sph(.1, .1, .02, 0xb9b4a8, x, y, -3.22); b.sph(.11, .06, .02, 0xe8642c, x, y + .07, -3.21); });
  if (F.rug) { b.cyl(1.35, .03, 0xffd9a0, 0, .02, .9); b.cyl(1, .035, 0xff9f6b, 0, .022, .9); b.cyl(.5, .04, 0xfff3d6, 0, .024, .9); }
  if (F.plant) { b.cyl(.2, .35, 0xf4f1e6, 2, .18, -2.9); for (let i = 0; i < 6; i++) b.sph(.2, .26, .07, 0x4f9e5b, 2 + Math.cos(i) * .2, .8 + i % 3 * .2, -2.9 + Math.sin(i) * .12); }
  if (F.lamp) { b.cyl(.04, 1.3, 0x6d747c, -1.9, .65, -3); b.sph(.24, .24, .24, 0xfff0b0, -1.9, 1.45, -3); }
  if (F.sofa) { b.box(2, .35, .8, 0xf08a3c, -1.3, .3, 2.7); b.box(2, .6, .22, 0xe8772c, -1.3, .6, 3.05); for (const q of [-1, 1]) b.box(.22, .5, .8, 0xe8772c, -1.3 + q, .4, 2.7); b.sph(.2, .2, .1, 0xffe9c0, -1.8, .62, 2.8); }
  if (F.tv) { b.box(1.2, .4, .4, wood, -.5, .2, -3); b.box(1, .75, .5, 0xe2604a, -.5, .8, -3); b.box(.65, .5, .03, 0xbfe8f2, -.6, .82, -2.74); b.cyl(.05, .04, white, -.12, .95, -2.74, Math.PI / 2); for (const q of [-1, 1]) b.cyl(.015, .5, 0x33373d, -.5 + q * .15, 1.38, -3, 0, 0, -q * .5); }
  if (F.fish) { b.box(.5, .6, .9, wood, -3.7, .3, 2.2); b.box(.42, .5, .8, 0x9fe0f0, -3.7, .86, 2.2); b.sph(.03, .06, .1, 0xff7a3c, -3.46, .9, 2.1); b.sph(.03, .05, .08, 0xffd23f, -3.46, .78, 2.4); }
  const m = new THREE.Mesh(b.build(), W.mats.vc); m.receiveShadow = m.castShadow = true; g.add(m);
  if (F.cat) { const c = new Builder(), o = 0xf0a050; c.sph(.16, .15, .26, o, 0, .18, 0); c.sph(.15, .14, .13, o, 0, .36, -.24); for (const s of [-1, 1]) { c.cone(.05, .1, o, s * .08, .5, -.24); c.sph(.016, .022, .01, 0x2a1d18, s * .05, .37, -.365); } c.cyl(.03, .32, 0xd9853a, 0, .32, .27, .3); c.sph(.09, .07, .1, 0xfff3e0, 0, .14, -.12); H.cat = new THREE.Mesh(c.build(), W.mats.vc); H.cat.castShadow = true; H.cat.position.set(1.2, 0, 1.6); g.add(H.cat); } else H.cat = null;
  H.amb.intensity = night ? .55 : .72; H.sun.intensity = night ? .4 : .75;
  H.spots = [{ x: -1.9, z: -1.7, k: 'bed', n: '잠자기' }, { x: 2.9, z: -1.6, k: 'pc', n: '컴퓨터 켜기' }, { x: -2.7, z: .6, k: 'closet', n: '옷 갈아입기' }, { x: 3.3, z: 1.1, k: 'door', n: '출근하기' }];
}
const myLook = S => ({ color: S.look.top || PCOL.me, cap: S.look.cap === undefined ? 0x22252a : S.look.cap });
function setMyLook(S) { const p = H.me.position.clone(); H.scene.remove(H.me); H.me = makeChar(myLook(S)); H.me.scale.setScalar(.95); H.me.position.copy(p); H.scene.add(H.me); }
function updateHome(dt, ix, iz, t) {
  const m = H.me, p = m.position; let dx = ix, dz = iz, mv = 0;
  if (dx || dz) H.goal = null; else if (H.goal) { dx = H.goal.x - p.x; dz = H.goal.z - p.z; if (hyp(dx, dz) < .1 || (H.stall = hyp(p.x - H.lx, p.z - H.lz) < 1e-4 ? (H.stall || 0) + dt : 0) > .3) { const k = H.goal.k; H.goal = null; H.stall = 0; dx = dz = 0; if (k) H.act(k); } H.lx = p.x; H.lz = p.z; }
  const L = hyp(dx, dz);
  if (L > .01) { mv = Math.min(2.8 * dt, H.goal ? L : 9); p.x = clamp(p.x + dx / L * mv, -3.1, 3.6); p.z = clamp(p.z + dz / L * mv, -2.2, 2.9); if (p.x < -1.7 && p.z < -.6) { if (p.x + 1.7 > p.z + .6 - .4) p.x = -1.7; else p.z = -.6; } m.rotation.y += angDiff(Math.atan2(-dx, -dz) - m.rotation.y) * Math.min(1, dt * 12); }
  H.ph += mv * 6; walkAnim(m, H.ph, mv ? 1 : 0);
  if (H.cat) { const c = H.cat.position, a = Math.sin(t * .2) * 1.3 + 1; H.cat.rotation.y += angDiff(Math.atan2(-(a - c.x), .3) - H.cat.rotation.y) * dt * 3; c.x += (a - c.x) * dt; c.y = Math.abs(Math.sin(t * 5)) * .02; }
  H.near = H.spots.find(s => hyp(s.x - p.x, s.z - p.z) < .95) || null;
  const as = innerWidth / innerHeight; H.cam.aspect = as; H.cam.fov = Math.max(34, 2 * Math.atan(.4 / as) * 180 / Math.PI); H.cam.position.set(0, 7.6, 9.6); H.cam.lookAt(0, as > 1.2 ? .35 : .2, -.1); H.cam.updateProjectionMatrix();
}
const _ray = new THREE.Raycaster(), _pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function tapHome(cx, cy) {
  _ray.setFromCamera({ x: cx / innerWidth * 2 - 1, y: 1 - cy / innerHeight * 2 }, H.cam); const q = _ray.ray.intersectPlane(_pl, new THREE.Vector3()); if (!q) return;
  const s = H.spots.find(s => hyp(s.x - q.x, s.z - q.z) < 1.5); H.goal = s ? { x: s.x, z: s.z, k: s.k } : { x: clamp(q.x, -3.1, 3.6), z: clamp(q.z, -2.2, 2.9) };
}
