// 사람: 매끈한 단색 캐릭터. 행인은 인스턴싱으로 한꺼번에 그려 수백 명도 가볍다.
const PCOL = { office: 0x2f6fe0, granny: 0x2fa85a, student: 0x27c2e6, tourist: 0xff8a2a, family: 0xff5f9e, drunk: 0x8a45e0, celeb: 0xffc21a, me: 0xe8412c };
const WALKER = [0xe6e8ea, 0xd2d5d8, 0xbcc1c5, 0xa6acb1];
const hex = c => '#' + c.toString(16).padStart(6, '0');
const HGEO = {};
function humanGeo() {
  if (HGEO.body) return HGEO;
  const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
  const b = new Builder(true), w = 0xffffff;
  b.add(lathe([[0, .7], [.12, .7], [.17, .76], [.165, .9], [.2, 1.12], [.215, 1.25], [.17, 1.35], [.07, 1.39], [.065, 1.45], [0, 1.45]]), w, 0, 0, 0, 1, 1, .78);
  b.sph(.185, .2, .185, w, 0, 1.6, 0); HGEO.body = b.build();
  const limb = (r, len, foot) => { const q = new Builder(true); q.add(lathe([[0, 0], [r * .7, -.01], [r, -.07], [r * .82, -len * .55], [r * .74, -len + .04], [0, -len]], 9), w); if (foot) q.sph(r * .95, .05, r * 1.6, w, 0, -len + .03, -.05); else q.sph(r * .95, r, r * .95, w, 0, -len, 0); return q.build(); };
  HGEO.leg = limb(.085, .75, true); HGEO.arm = limb(.062, .56, false);
  return HGEO;
}
const hmat = {}, flatMat = c => hmat[c] || (hmat[c] = new THREE.MeshLambertMaterial({ color: c, defines: { NOGRADE: 1 } }));
// L: { color, cap, extra }  앞은 -z
function makeChar(k) {
  const L = typeof k === 'string' ? { color: PCOL[k], extra: k } : k, G3 = humanGeo(), m = flatMat(L.color), g = new THREE.Group();
  const add = (geo, x, y) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.castShadow = true; g.add(o); return o; };
  const body = add(G3.body, 0, 0), legs = [-1, 1].map(s => add(G3.leg, s * .095, .77)), arms = [-1, 1].map(s => { const o = add(G3.arm, s * .225, 1.28); o.rotation.z = s * .14; return o; });
  const b = new Builder(true);
  if (L.cap) { b.sph(.195, .13, .195, L.cap, 0, 1.69, 0); b.box(.24, .025, .17, L.cap, 0, 1.68, -.22); }
  if (L.extra === 'family') { b.sph(.1, .13, .09, 0xffffff, 0, 1.08, -.24); b.sph(.075, .075, .075, 0xffffff, 0, 1.25, -.26); }
  if (L.extra === 'tourist') b.box(.26, .34, .15, 0xffffff, 0, 1.12, .22);
  if (L.extra === 'office') b.box(.05, .28, .02, 0xffffff, 0, 1.13, -.165);
  if (L.extra === 'celeb') { b.cyl(.15, .06, 0xffffff, 0, 1.79, 0); for (let i = 0; i < 5; i++) b.cone(.045, .12, 0xffffff, Math.cos(i * 1.257) * .12, 1.86, Math.sin(i * 1.257) * .12); }
  if (!b.empty) { const e = new THREE.Mesh(b.build(), W.mats.plain); body.add(e); }
  g.userData = { legs, arms, body, look: L }; return g;
}
function walkAnim(g, ph, amt = 1) { const u = g.userData, s = Math.sin(ph) * .65 * amt; u.legs[0].rotation.x = s; u.legs[1].rotation.x = -s; u.arms[0].rotation.x = -s * .9; if (!u.wave) u.arms[1].rotation.x = s * .9; }
function waveAnim(g, t) { g.userData.wave = true; const a = g.userData.arms[1]; a.rotation.x = 0; a.rotation.z = 2.7 + Math.sin(t * 8) * .28; }
function unwave(g) { g.userData.wave = false; g.userData.arms[1].rotation.z = .14; }

// ---- 번화가: [이름, 낮 인기, 밤 인기] ----
const HOT = [['홍대입구', .6, 1], ['명동', 1, .7], ['강남역', .9, 1], ['이태원', .35, 1], ['동대문 DDP', .55, .9], ['신촌', .7, .85], ['건대입구', .5, 1], ['가로수길', .85, .6], ['코엑스', .85, .4], ['압구정', .6, .75], ['서울역', .75, .45], ['잠실타워', .85, .55]]
  .map(([n, d, k]) => { const p = PLACES.find(q => q.n === n), a = p.key[0] === 'h' ? [1, 0] : [0, 1]; return { n, d, k, p, a, x: p.x - p.R[0] * 5, z: p.z - p.R[1] * 5, now: 0 }; });
function hotLevel(h) { const t = hour(); if (G.surge && G.surge.h === h) return 1; return t >= 18 || t < 1.5 ? h.k : t < 4 ? h.k * .55 : t < 7 ? .08 : t < 10 ? h.d * .55 : h.d; }
const drunkRate = () => { const t = hour(); return t >= 21 || t < 4 ? .3 : t >= 19 ? .1 : 0; };

class Ped {
  constructor() { this.x = 1e6; this.z = 0; this.y = .15; this.yaw = 0; this.lean = 0; this.ph = rand(9); this.sw = 0; this.cool = 0; this.hop = 0; this.stand = 0; this.size = rand(.94, 1.08); this.color = pick(WALKER); }
  pos(n, qx, qz) { return [COLS[n[0]] + qx * (RW + 2.8), ROWS[n[1]] + qz * (RW + 2.8)]; }
  reset() { this.hot = null; this.cross = this.stray = this.talk = this.drunk = false; this.mood = pick(MOODS); this.cool = this.hop = this.stand = 0; this.sp = rand(1.1, 1.7); this.off = rand(-.8, .9); }
  spawn(r0, r1) { // 길을 따라 걷는 행인
    const e = edgesNear(G.car.x, G.car.z, r0, r1); if (!e) return; if (e.d % 2 === 0 && Math.min(e.r, neighbor(e.c, e.r, e.d)[1]) === 4) return;
    this.reset(); this.drunk = Math.random() < drunkRate() * .3; const q = pick([-1, 1]); this.n = [e.c, e.r];
    const F = DIRS[e.d]; this.qx = F[0] || q; this.qz = F[1] || q; const p = this.pos(this.n, this.qx, this.qz); if (p[0] < -548 || p[0] > 548 || p[1] < -488 || p[1] > 518) F[0] ? this.qz = -this.qz : this.qx = -this.qx;
    const o = this.pos(this.n, this.qx, this.qz); this.x = F[0] ? e.x : o[0]; this.z = F[1] ? e.z : o[1]; this.next(e.d);
  }
  toHot(h) { // 번화가 인파
    this.reset(); this.hot = h; this.drunk = Math.random() < drunkRate(); this.side = Math.random() < .62 ? 1 : -1; this.sT = rand(14, 40); const p = this.hotPos(); this.x = p[0]; this.z = p[1]; this.goal = this.hotPos(); if (Math.random() < .45) this.stand = rand(2, 14); this.yaw = rand(TAU);
  }
  hotPos() { const h = this.hot, u = rand(-1, 1) * Math.abs(rand(-1, 1)) ** .3 * 40, v = this.side * rand(RW + 1.5, RW + 3.7); return [h.x + h.a[0] * u + h.p.R[0] * v, h.z + h.a[1] * u + h.p.R[1] * v]; }
  next(force) {
    const [c, r] = this.n, o = []; this.cross = false; const add = (n, qx, qz, w, d) => o.push([{ n, qx, qz, d }, w]);
    const dx = this.qx > 0 ? 1 : 3, dz = this.qz > 0 ? 2 : 0, a = neighbor(c, r, dx), b = neighbor(c, r, dz);
    if (a) add(a, -this.qx, this.qz, 3, dx); if (b && !(Math.min(r, b[1]) === 4)) add(b, this.qx, -this.qz, 3, dz);
    if (isSignal(c, r)) { if (b) add([c, r], -this.qx, this.qz, 3, -1); if (a) add([c, r], this.qx, -this.qz, 3, -2); }
    let t = force !== undefined && (o.find(e => e[0].d === force) || [])[0]; if (!t) t = o.length ? weighted(o) : null; if (!t) { this.x = 1e6; return; }
    this.tgt = t; this.goal = this.pos(t.n, t.qx, t.qz); this.goal[0] += t.qx * this.off; this.goal[1] += t.qz * this.off; this.hold = t.d < 0;
  }
  back() { if (this.stray) { this.stray = 2; this.stand = 0; this.goal = this.home; } } // 경적을 들으면 인도로 돌아간다
  update(dt) {
    const D = hyp(this.x - G.car.x, this.z - G.car.z); if (this.x > 9e5 || D > (this.hot ? 175 : 150)) { this.spawn(45, 140); if (this.x > 9e5) return; }
    this.cool -= dt; let mv = 0; this.lean = this.drunk ? Math.sin(G.time * 2.1 + this.off * 9) * .2 : 0;
    if (this.hop > 0) { this.hop -= dt; this.x += this.hx * dt; this.z += this.hz * dt; this.y = .15 + Math.sin(clamp(this.hop / .7, 0, 1) * Math.PI) * 1.2; if (this.hop <= 0 && this.hot) { this.cross = this.stray = false; const p = this.hotPos(); this.goal = p; } }
    else if (this.talk) { /* 대화 중 */ }
    else if (this.hold) { const [c, r] = this.n, d = this.tgt.d === -1 ? 1 : 0; if (signal(c, r, d) === 'g' && signalLeft(c, r, d) >= 6) { this.hold = false; this.cross = true; } }
    else if (this.stand > 0) { this.stand -= dt; if (this.drunk && this.hot && !this.stray && (this.sT -= dt) < 0) { this.sT = rand(25, 60); if (D < 90 && D > 22 && Math.random() < .5) { this.stand = 0; this.home = [this.x, this.z]; this.stray = 1; this.cross = true; const R = this.hot.p.R, v = this.side * 4.6, a = this.hot.a; this.goal = [a[0] ? this.x : this.hot.x + R[0] * v, a[1] ? this.z : this.hot.z + R[1] * v]; } } }
    else {
      const dx = this.goal[0] - this.x, dz = this.goal[1] - this.z, L = hyp(dx, dz) || 1e-6, ny = Math.min(1.3, L), am = !this.cross && D < 16 && Math.abs(G.car.v) > .8 && alleyMouth(this.x + dx / L * ny, this.z + dz / L * ny) && !alleyMouth(this.x, this.z), sp = am ? 0 : this.cross && !this.stray ? 3.2 : this.stray === 2 ? 3 : this.drunk ? .8 : this.sp;
      if (L < .2) {
        if (this.stray === 1) { this.stand = rand(1, 3); this.stray = 2; this.stand = 0; this.goal = this.home; } else if (this.stray) { this.stray = this.cross = false; this.stand = 4; }
        else if (this.hot) { this.goal = this.hotPos(); if (Math.random() < .5) this.stand = rand(3, 12); } else { this.n = this.tgt.n; this.qx = this.tgt.qx; this.qz = this.tgt.qz; this.next(); }
      } else { mv = sp * dt; this.x += dx / L * mv; this.z += dz / L * mv; const w = this.drunk ? Math.sin(G.time * 1.7 + this.off * 5) * .5 : 0; this.yaw += angDiff(Math.atan2(-dx, -dz) + w - this.yaw) * Math.min(1, dt * 8); }
    }
    if (this.hop <= 0) this.y = this.cross || (D < 60 && alleyMouth(this.x, this.z, -.2)) ? 0 : .15; this.ph += mv * 5; this.sw = lerp(this.sw, mv ? 1 : 0, Math.min(1, dt * 8));
  }
}
const _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), _c = new THREE.Matrix4();
function buildCrowd(n) {
  const g = humanGeo(), mk = (geo, k) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, defines: { NOGRADE: 1 } }), n * k); m.frustumCulled = false; m.castShadow = true; m.count = 0; for (let i = 0; i < n * k; i++) m.setColorAt(i, _col.set(0xffffff)); G.scene.add(m); return m; };
  T.im = { body: mk(g.body, 1), leg: mk(g.leg, 2), arm: mk(g.arm, 2) }; for (let i = 0; i < n; i++) T.peds.push(new Ped());
}
function drawCrowd() {
  const I = T.im; let n = 0;
  for (const p of T.peds) {
    if (p.x > 9e5) continue; const dx = p.x - G.car.x, dz = p.z - G.car.z; if (G.mode === 'drive' && !G.top && dx * -Math.sin(G.car.yaw) + dz * -Math.cos(G.car.yaw) < -45) continue;
    _e.set(0, p.yaw, p.lean, 'YXZ'); _a.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e), _s.setScalar(p.size)); _e.order = 'XYZ'; _col.set(p.drunk ? PCOL.drunk : p.color); I.body.setMatrixAt(n, _a); I.body.setColorAt(n, _col);
    const s = Math.sin(p.ph) * .65 * p.sw;
    for (const k of [0, 1]) { const q = k ? 1 : -1; _b.makeRotationX(-q * s).setPosition(q * .095, .77, 0); _c.multiplyMatrices(_a, _b); I.leg.setMatrixAt(n * 2 + k, _c); I.leg.setColorAt(n * 2 + k, _col); _b.makeRotationX(q * s * .9); _c.makeRotationZ(q * .14); _b.multiply(_c).setPosition(q * .225, 1.28, 0); _c.multiplyMatrices(_a, _b); I.arm.setMatrixAt(n * 2 + k, _c); I.arm.setColorAt(n * 2 + k, _col); }
    n++;
  }
  for (const k in I) { I[k].count = n * (k === 'body' ? 1 : 2); I[k].instanceMatrix.needsUpdate = true; I[k].instanceColor.needsUpdate = true; }
}
function crowdTick(dt, all) { // 가까운 번화가에 행인을 모은다
  if (!all && (T.ct = (T.ct || 0) - dt) > 0) return; T.ct = .12; const c = G.car, cap = T.peds.length;
  for (const h of HOT) {
    const D = hyp(h.x - c.x, h.z - c.z); if (D > 165) continue; h.now = 0; for (const p of T.peds) if (p.hot === h && p.x < 9e5) h.now++;
    const want = Math.round(cap * .62 * hotLevel(h)); let k = all ? 999 : 2;
    for (const p of T.peds) { if (h.now >= want || !k) break; if (p.hot || p.talk || p.hop > 0) continue; const f = (p.x - c.x) * -Math.sin(c.yaw) + (p.z - c.z) * -Math.cos(c.yaw); if (!all && f > -4 && hyp(p.x - c.x, p.z - c.z) < 95 && p.x < 9e5) continue; if (!all && D < 48) { continue; } p.toHot(h); h.now++; k--; }
  }
}
// 인도에 사람이 몰려 있는지 (호객 조건)
function crowdHere() { let n = 0; for (const p of T.peds) if (!p.cross && Math.abs(p.x - G.car.x) < 17 && Math.abs(p.z - G.car.z) < 17 && hyp(p.x - G.car.x, p.z - G.car.z) < 17) n++; return n >= 5; }
