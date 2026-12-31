// 차량 모형과 교통 흐름
// ---- 차량 모형 (실제 비율에 맞춘 저폴리 차체) ----
const extr = (pts, w, bev) => {
  const s = new THREE.Shape(); const n = pts.length, r = .1;
  for (let i = 0; i < n; i++) { const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = hyp(a[0] - p[0], a[1] - p[1]), lb = hyp(b[0] - p[0], b[1] - p[1]), ra = Math.min(r, la / 2.2), rb = Math.min(r, lb / 2.2); const q = [p[0] + (a[0] - p[0]) / la * ra, p[1] + (a[1] - p[1]) / la * ra], e = [p[0] + (b[0] - p[0]) / lb * rb, p[1] + (b[1] - p[1]) / lb * rb]; i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1]); s.quadraticCurveTo(p[0], p[1], e[0], e[1]); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 3 });
  g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-Math.PI / 2); return g; // 도형의 x축이 차의 앞뒤(+x → +z 뒤쪽)
};
const carCache = {};
const CARSIZE = { sedan: [4.6, 1.85], suv: [4.6, 1.9], truck: [5, 1.9], bus: [9.4, 2.4], taxi: [4.6, 1.85], police: [4.6, 1.85], moto: [2.1, .7] };
function carGeo(kind, color) {
  const key = kind + color; if (carCache[key]) return carCache[key];
  const b = new Builder(true), dark = 0x14191c, trim = 0x202325, chrome = 0x8f9496;
  const wheels = (z, x, r) => { for (const s of [-1, 1]) for (const q of [-1, 1]) { b.cyl(r + .07, .06, 0x0d0e0f, s * (x + .05), r + .03, q * z, 0, 0, Math.PI / 2); b.cyl(r, .24, 0x17181a, s * (x + .02), r, q * z, 0, 0, Math.PI / 2); b.cyl(r * .62, .26, chrome, s * (x + .025), r, q * z, 0, 0, Math.PI / 2); b.cyl(r * .2, .28, trim, s * (x + .025), r, q * z, 0, 0, Math.PI / 2); } };
  const ends = (z, y, w, hw) => { for (const s of [-1, 1]) { b.box(.42, .15, .12, 0xe9e6d4, s * w, y, -z + .03, s * -.18); b.box(.4, .17, .08, 0x8f1c14, s * w, y + .07, z); b.box(.16, .07, .09, 0xc7772a, s * w * .72, y + .07, z + .01); } b.box(w * 1.1, .16, .06, trim, 0, y - .02, -z - .01); b.box(hw * 1.7, .16, .1, trim, 0, y - .32, -z + .02); b.box(hw * 1.7, .16, .1, trim, 0, y - .32, z); for (const q of [-1, 1]) b.box(.5, .13, .04, 0xdedbd0, 0, y - .16, q * (z + .035)); };
  if (kind === 'moto') { // 배달 오토바이와 운전자
    for (const z of [-.68, .66]) { b.cyl(.29, .12, 0x141516, 0, .29, z, 0, 0, Math.PI / 2); b.cyl(.16, .14, chrome, 0, .29, z, 0, 0, Math.PI / 2); }
    b.box(.24, .3, .85, color, 0, .58, .02); b.box(.3, .12, .72, 0x1b1c1d, 0, .78, .3); b.box(.3, .62, .1, color, 0, .66, -.46, 0, -.25); b.box(.62, .05, .06, trim, 0, 1.02, -.5); b.box(.16, .12, .08, 0xf2ecd2, 0, .86, -.6); b.box(.14, .08, .05, 0xb01c12, 0, .7, .72);
    b.box(.46, .44, .46, rand(1) < .6 ? 0x1f8f86 : 0xc9a227, 0, 1.12, .62); b.box(.36, .54, .24, 0x24272a, 0, 1.12, .12, 0, .16); b.sph(.17, .18, .19, 0xe6e6e2, 0, 1.55, .02); b.box(.24, .1, .06, 0x111315, 0, 1.55, -.15); for (const s of [-1, 1]) { b.box(.1, .1, .5, 0x24272a, s * .24, 1.17, -.2, 0, .3); b.box(.13, .13, .46, 0x33373c, s * .17, .78, .02); b.box(.12, .42, .12, 0x33373c, s * .19, .52, -.18); }
  } else if (kind === 'bus') {
    b.add(extr([[-4.55, .38], [4.55, .38], [4.55, 3], [-4.45, 3]], 2.4, .08), color); b.box(2.43, .95, 8.5, dark, 0, 2.1, .1); b.box(2.2, 1.35, .08, dark, 0, 2, -4.6); for (let i = -4; i < 5; i++) b.box(2.45, .98, .07, trim, 0, 2.1, i * .98); b.box(1.6, .3, .1, 0xc98a2a, 0, 2.82, -4.6); b.box(1.6, .3, 3, 0xb9bbb8, 0, 3.1, .6); b.box(2.44, .12, 9, trim, 0, .5, 0); wheels(3, 1.05, .48); ends(4.62, .85, .85, 1.2);
  } else if (kind === 'truck') {
    b.add(extr([[-2.4, .4], [-.8, .4], [-.8, 2.05], [-1.95, 2.05], [-2.4, 1.25]], 1.8, .06), color); b.box(1.6, .66, .06, dark, 0, 1.62, -2.25, 0, .5); b.box(1.83, .5, .85, dark, 0, 1.6, -1.42); b.box(1.9, .16, 3.2, trim, 0, .72, .85); b.box(1.86, .42, .06, color, 0, 1, 2.44); for (const s of [-1, 1]) b.box(.06, .42, 3.2, color, s * .92, 1, .85); b.box(1.3, .8, 1.5, 0x6d5a40, 0, 1.2, 1); b.box(.9, .5, .8, 0x55606a, .2, 1.8, .9); wheels(1.55, .82, .36); ends(2.44, .75, .65, .9);
  } else if (kind === 'van') {
    b.add(extr([[-2.4, .32], [2.45, .32], [2.5, 1.12], [-1.6, 1.12], [-2.35, .98], [-2.5, .65]], 1.9, .07), color); b.add(extr([[-1.75, 1.05], [2.47, 1.05], [2.32, 1.9], [-.75, 1.93]], 1.7, .08), color);
    b.box(1.45, 1.12, .04, dark, 0, 1.51, -1.29, 0, .855); for (const z of [-.42, .6, 1.62]) b.box(1.73, .5, .88, dark, 0, 1.47, z); b.box(1.4, .5, .04, dark, 0, 1.5, 2.43, 0, -.17); for (const s of [-1, 1]) { b.box(.18, .2, .16, color, s * 1.02, 1.2, -1.15); for (const z of [-.95, .1, 1.15]) b.box(.02, .62, .02, trim, s * .955, .76, z); b.box(.03, .05, 2, chrome, s * .955, 1.02, 1.1); b.box(.03, .1, 2.2, trim, s * .95, .42, 0); }
    wheels(1.55, .84, .37); ends(2.47, .78, .66, .95); b.box(.66, .17, .24, 0xe9e2c6, 0, 2.02, .1); b.box(.32, .1, .25, 0x9a4a1c, 0, 2.02, .1);
  } else {
    const h = kind === 'suv' ? .2 : 0;
    b.add(extr([[-2.25, .3], [2.25, .3], [2.3, .7], [2.2, .98 + h], [-.95, .95 + h], [-2.15, .8 + h], [-2.3, .6]], 1.82, .07), color);
    b.add(extr([[-1.05, .9 + h], [1.85 + h * .8, .92 + h], [1.15 + h * 3, 1.42 + h], [-.2, 1.45 + h]], 1.5, .08), color);
    b.box(1.3, .62, .04, dark, 0, 1.19 + h, -.68, 0, 1.0); b.box(1.26, .7 - h, .04, dark, 0, 1.19 + h, 1.56 + h * 1.9, 0, -.93 + h * 1.5);
    b.box(1.53, .33, .72, dark, 0, 1.18 + h, .16); b.box(1.53, .33, .72, dark, 0, 1.18 + h, .96); for (const s of [-1, 1]) { b.box(.16, .13, .2, color, s * .98, 1.02 + h, -.62); for (const z of [-.55, .55, 1.4]) b.box(.02, .5, .02, trim, s * .915, .72 + h / 2, z); for (const z of [.3, 1.2]) b.box(.03, .04, .18, chrome, s * .92, .84 + h, z); b.box(.03, .1, 2.2, trim, s * .91, .4, 0); }
    wheels(1.4, .8, .34); ends(2.28, .68, .62, .9);
    if (kind === 'police') { b.box(1.87, .24, 3.9, 0x1d3f86, 0, .64, .05); b.box(1.88, .06, 3.9, 0xd9b52e, 0, .8, .05); b.box(1.1, .06, .32, trim, 0, 1.47, .3); }
    if (kind === 'taxi' || kind === 'hyb') { b.box(.62, .17, .24, 0xe9e2c6, 0, 1.6 + h, .35); b.box(.3, .1, .25, 0x9a4a1c, 0, 1.6 + h, .35); b.box(1.86, .1, 1.5, 0x2a2c2d, 0, .62, .45); }
  }
  const g = b.build(); if (kind === 'hyb') g.scale(.94, 1.04, .86); // 소형차
  return carCache[key] = g;
}

const T = { cars: [], peds: [], player: null };
function edgesNear(x, z, r0, r1) {
  for (let k = 0; k < 40; k++) {
    const c = Math.floor(rand(NC)), r = Math.floor(rand(NR)), d = Math.floor(rand(4)), n = neighbor(c, r, d); if (!n) continue;
    const L = Math.abs(COLS[n[0]] - COLS[c]) + Math.abs(ROWS[n[1]] - ROWS[r]), s = rand(18, L - 24), px = COLS[c] + DIRS[d][0] * s, pz = ROWS[r] + DIRS[d][1] * s, D = hyp(px - x, pz - z);
    if (D > r0 && D < r1) return { c, r, d, s, x: px, z: pz };
  }
  return null;
}
class Traffic {
  constructor(kind, color, rival) {
    this.kind = kind; this.rival = rival; this.half = CARSIZE[kind][0] / 2; this.w = CARSIZE[kind][1] / 2;
    this.mesh = new THREE.Mesh(carGeo(kind, color), W.mats.car); this.mesh.castShadow = true; G.scene.add(this.mesh);
    if (rival) { this.tag = labelSprite(rival.n.split(' ')[1], '#15181a', '#e0a83a', .8); this.tag.position.y = 2.7; this.mesh.add(this.tag); this.fare = 0; }
    this.v = 0; this.x = 1e6; this.z = 0; this.yaw = 0; this.stuck = 0; this.ghost = 0; this.pause = 0; this.rush = 0; this.kx = this.kz = 0;
    this.moto = kind === 'moto'; this.down = 0; this.vmax = this.moto ? rand(12.5, 16) : kind === 'bus' ? 6.8 : rand(7, 9.6) + (rival ? 1.5 : 0);
  }
  spawn(r0, r1) {
    const p = G.car; let e; this.down = 0; if (this.moto) { r0 = Math.min(r0, 95); r1 = Math.min(r1, 210); }
    for (let k = 0; k < 8; k++) { e = edgesNear(p.x, p.z, r0, r1); if (e && !T.cars.some(o => o !== this && hyp(o.x - e.x, o.z - e.z) < 14)) break; e = null; }
    if (!e) { this.x = 1e6; return; }
    this.turn = null; this.stuck = 0; this.ghost = 0; this.pause = 0; this.enter(e.c, e.r, e.d, this.kind === 'bus' || Math.random() < .55 ? 1 : 0, e.s); this.v = 7; this.place();
  }
  enter(c, r, d, lane, s) {
    const n = neighbor(c, r, d); this.c = c; this.r = r; this.d = d; this.lane = lane; this.off = LANE[lane]; this.s = s; this.nx = n; this.wait = 0;
    this.key = edgeKey(c, r, d); this.run = this.moto && Math.random() < .4; this.len = Math.abs(COLS[n[0]] - COLS[c]) + Math.abs(ROWS[n[1]] - ROWS[r]); const o = [[d, 5], [(d + 1) % 4, 2], [(d + 3) % 4, 2]].filter(e => neighbor(n[0], n[1], e[0]));
    if (!this.moto && this.kind !== 'bus' && this.kind !== 'truck' && hasU(n[0], n[1], d)) o.push([(d + 2) % 4, .5]); this.nd = weighted(o);
  }
  okLane(l) { if (this.moto) return true; const rel = (this.nd - this.d + 4) % 4, left = neighbor(this.nx[0], this.nx[1], (this.d + 3) % 4); return l === 0 ? rel >= 2 || (rel === 0 && !left) : rel <= 1; } // 1차로 좌회전·유턴, 2차로 직진·우회전
  fitLane() { // 차로를 못 바꿨으면 지금 차로에 맞는 방향으로 간다
    if (this.okLane(this.lane)) return; const [c, r] = this.nx, o = (this.lane ? [this.d, (this.d + 1) % 4] : [(this.d + 3) % 4, this.d]).find(e => neighbor(c, r, e)); this.nd = o === undefined ? [0, 1, 2, 3].find(e => e !== (this.d + 2) % 4 && neighbor(c, r, e)) : o;
  }
  place() {
    const F = DIRS[this.d], Q = DIRS[(this.d + 1) % 4], l = this.off;
    this.x = COLS[this.c] + F[0] * this.s + Q[0] * l; this.z = ROWS[this.r] + F[1] * this.s + Q[1] * l; this.yaw = yawOf(this.d);
  }
  ahead() { // 앞쪽 장애물에 맞춘 속도 상한
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); let lim = 99;
    const chk = (x, z, half, ov, w) => { const dx = x - this.x, dz = z - this.z, f = dx * fx + dz * fz; if (f <= 0 || f > (this.moto ? 42 : 32)) return; if (Math.abs(dx * -fz + dz * fx) > w) return; const gap = f - this.half - half; lim = Math.min(lim, gap < 1.6 ? 0 : Math.max(0, ov) + (gap - 1.6) * (this.moto ? .55 : .9)); };
    if (this.ghost <= 0) for (const o of T.cars) if (o !== this && Math.abs(o.x - this.x) < 44 && Math.abs(o.z - this.z) < 44) chk(o.x, o.z, o.half, o.v * Math.cos(o.yaw - this.yaw), this.w + o.w - .15);
    const p = G.car; chk(p.x, p.z, 2.1, p.v * Math.cos(p.yaw - this.yaw), this.w + .75);
    for (const q of T.peds) if (q.cross) chk(q.x, q.z, .3, 0, this.w + .7);
    return lim;
  }
  update(dt) {
    if (this.x > 9e5) { this.mesh.visible = false; if (Math.random() < dt * .4) this.spawn(170, 290); return; } this.mesh.visible = true;
    if (this.down > 0) { this.down -= dt; this.v = 0; this.mesh.rotation.z = lerp(this.mesh.rotation.z, 1.35, Math.min(1, dt * 8)); this.kx *= Math.exp(-3 * dt); this.kz *= Math.exp(-3 * dt); this.x += this.kx * dt * 2; this.z += this.kz * dt * 2; this.mesh.position.set(this.x, .1, this.z); if (this.down <= 0) this.x = 1e6; return; } // 넘어진 오토바이
    let v = Math.min(this.vmax * (this.rush > 0 ? 1.35 : 1), this.ahead()); this.rush -= dt; this.ghost -= dt;
    if (this.pause > 0) { this.pause -= dt; v = 0; }
    if (this.turn) v = Math.min(v, this.turn.str ? 99 : this.turn.u ? 4 : this.moto ? 9 : 6);
    else {
      const rem = this.len - (RW + 6 + this.half) - this.s, [c, r] = this.nx, sg = signal(c, r, this.d), rel = (this.nd - this.d + 4) % 4;
      if (rem > 14 && this.s > RW + 10 && !this.okLane(this.lane) && this.v > 2) { const t = 1 - this.lane, F = DIRS[this.d]; if (!T.cars.concat(G.car).some(o => { if (o === this) return false; const dx = o.x - this.x, dz = o.z - this.z, f = dx * F[0] + dz * F[1], q = dx * DIRS[(this.d + 1) % 4][0] + dz * DIRS[(this.d + 1) % 4][1] + this.off - LANE[t]; return Math.abs(f) < 8 && Math.abs(q) < 2; })) this.lane = t; }
      if (rem < 12) this.fitLane(); if (this.moto) this.weave(dt); else this.off += clamp(LANE[this.lane] - this.off, -1.8 * dt, 1.8 * dt);
      const jam = this.moto || this.kind === 'police' ? 0 : T.jam[this.key] || 0; if (jam) v = Math.min(v, 1.3 + (1 - jam) * 6 + 3 * Math.max(0, Math.sin(G.time * .55 + this.s * .05 + this.lane))); // 정체: 가다 서다
      const go = !isSignal(c, r) || (this.run && !T.cars.some(o => o !== this && !o.moto && o.v > 2 && hyp(o.x - COLS[c], o.z - ROWS[r]) < 13)) || (rel === 1 ? sg === 'g' || this.wait > 1 : rel >= 2 ? sg === 'l' : sg === 'g');
      if (rem < 26 && !go) { v = Math.min(v, rem < .4 ? 0 : Math.sqrt(2 * 4 * Math.max(0, rem))); if (rem < 1.5) this.wait += dt; }
      if (rel !== 0 && rem < 14) v = Math.min(v, this.moto ? 10 : 7);
      if (rem <= .4 && go && rel === 2) { this.turn = { u: true, t: 0, x: this.x, z: this.z, s: this.s, L: Math.PI * 3.52 }; }
      else if (rem <= .4 && go && v > .5) {
        const N = DIRS[this.nd], Q = DIRS[(this.nd + 1) % 4], lane = rel === 1 ? 1 : rel === 3 ? 0 : this.lane, F = DIRS[this.d];
        const p2 = [COLS[c] + N[0] * (RW + 5) + Q[0] * LANE[lane], ROWS[r] + N[1] * (RW + 5) + Q[1] * LANE[lane]], p0 = [this.x, this.z], k = (p2[0] - p0[0]) * F[0] + (p2[1] - p0[1]) * F[1], str = rel === 0;
        const p1 = str ? [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] : [p0[0] + F[0] * k, p0[1] + F[1] * k];
        this.turn = { p0, p1, p2, t: 0, str, lane, L: str ? hyp(p2[0] - p0[0], p2[1] - p0[1]) : (hyp(p1[0] - p0[0], p1[1] - p0[1]) + hyp(p2[0] - p1[0], p2[1] - p1[1])) * .85 };
      }
    }
    this.v = v < this.v ? Math.max(v, this.v - (this.moto ? 15 : 11) * dt) : Math.min(v, this.v + (this.moto ? 7 : 4) * dt);
    if (this.v < .2 && !this.pause && (this.turn || !(this.len - this.s < 45))) { if ((this.stuck += dt) > 5) { this.ghost = 2.5; this.stuck = 0; } } else this.stuck = 0;
    const m = this.v * dt;
    if (this.turn && this.turn.u) { // 유턴
      const t = this.turn, F = DIRS[this.d], Q = DIRS[(this.d + 1) % 4], R = 3.52; t.t += m / t.L;
      if (t.t >= 1) { const [c, r] = this.nx, d = (this.d + 2) % 4, s = this.len - t.s; this.turn = null; this.enter(c, r, d, 1, s); this.place(); }
      else { const a = t.t * Math.PI, l = R * (1 - Math.cos(a)), f = R * Math.sin(a); this.x = t.x - Q[0] * l + F[0] * f; this.z = t.z - Q[1] * l + F[1] * f; this.yaw = yawOf(this.d) + a; }
    } else if (this.turn) {
      const t = this.turn; t.t += m / t.L;
      if (t.t >= 1) { const [c, r] = this.nx; this.turn = null; this.enter(c, r, this.nd, t.lane, RW + 5); this.place(); }
      else { const u = t.t, a = (1 - u) ** 2, b = 2 * u * (1 - u), e = u * u; this.x = a * t.p0[0] + b * t.p1[0] + e * t.p2[0]; this.z = a * t.p0[1] + b * t.p1[1] + e * t.p2[1]; const dx = (1 - u) * (t.p1[0] - t.p0[0]) + u * (t.p2[0] - t.p1[0]), dz = (1 - u) * (t.p1[1] - t.p0[1]) + u * (t.p2[1] - t.p1[1]); this.yaw = Math.atan2(-dx, -dz); }
    } else { this.s += m; this.place(); }
    // 부딪혔을 때 밀리는 효과
    this.kx *= Math.exp(-3 * dt); this.kz *= Math.exp(-3 * dt);
    this.mesh.position.set(this.x + this.kx, 0, this.z + this.kz); this.mesh.rotation.y = this.yaw; if (this.moto) this.mesh.rotation.z = lerp(this.mesh.rotation.z, clamp(this.side || 0, -.3, .3), Math.min(1, dt * 6));
    if (hyp(this.x - G.car.x, this.z - G.car.z) > (this.moto ? 240 : 310)) this.spawn(170, 290);
  }
  weave(dt) { // 오토바이는 차 사이로 빠져나간다
    if ((this.wt = (this.wt || 0) - dt) <= 0) {
      this.wt = .18; const F = DIRS[this.d], Q = DIRS[(this.d + 1) % 4], free = l => { let m = 40; for (const o of T.cars.concat(G.car)) { if (o === this || Math.abs(o.x - this.x) > 42 || Math.abs(o.z - this.z) > 42) continue; const dx = o.x - this.x, dz = o.z - this.z, f = dx * F[0] + dz * F[1], q = dx * Q[0] + dz * Q[1] + this.off - l; if (f > -2.5 && f < m && Math.abs(q) < .5 + (o.w || .93)) m = f; } return m; };
      const cur = this.mo === undefined ? this.off : this.mo; let best = cur, bf = free(cur) + 7; for (const l of [1.85, 3.52, 5.2, 6.35]) { const f = free(l) - Math.abs(l - this.off) * 1.5; if (f > bf) { bf = f; best = l; } } this.mo = best;
    }
    const m = clamp(this.mo - this.off, -4.5 * dt, 4.5 * dt); this.off += m; this.side = -m / dt * .07;
  }
}

// 차와 사람 발밑의 부드러운 그림자
function buildShade() {
  const t = canvasTex(64, 64, x => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.6, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const m = T.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 }), 240); m.frustumCulled = false; G.scene.add(m);
}
function drawShade() {
  let n = 0; const put = (x, y, z, yaw, w, l) => { if (n < 240) T.shade.setMatrixAt(n++, _a.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.set(w, 1, l))); };
  for (const c of T.cars) if (c.x < 9e5 && hyp(c.x - G.car.x, c.z - G.car.z) < 130) put(c.x, .03, c.z, c.yaw, c.w * 2.9, c.half * 2.45);
  if (G.top) put(G.car.x, .03, G.car.z, G.car.yaw, 2.7, 5.6); for (const p of T.peds) if (p.x < 9e5 && hyp(p.x - G.car.x, p.z - G.car.z) < 60) put(p.x, p.cross ? .03 : .18, p.z, 0, .95, .95); for (const h of G.hail) put(h.px, .18, h.pz, 0, 1, 1);
  T.shade.count = n; T.shade.instanceMatrix.needsUpdate = true;
}
function initActors(low) {
  const cols = [0xc9cac6, 0xc9cac6, 0x1d1f21, 0x1d1f21, 0x7d8285, 0x9da1a2, 0x4a4e51, 0x25344a, 0x5a2420, 0x57564a];
  for (let i = 0; i < (low ? 32 : 42); i++) { const k = weighted([['sedan', 6], ['suv', 3], ['truck', 1.5], ['bus', 1.5]]); T.cars.push(new Traffic(k, k === 'bus' ? pick([0x23508a, 0x2d6a42]) : pick(cols))); }
  for (let i = 0; i < (low ? 6 : 8); i++) T.cars.push(new Traffic('moto', pick([0x7a2420, 0x24262a, 0x2a3f66, 0xb9bab6]))); for (let i = 0; i < 3; i++) { const p = new Traffic('police', 0xd9dad6); blink(lightBar(p.mesh), false); T.cars.push(p); }
  G.S.rivals.slice(0, 5).forEach((r, i) => T.cars.push(new Traffic('taxi', [0xb8621f, 0xa9adad, 0xc9cac6, 0xb8621f, 0x1d1f21][i], r)));
  buildShade(); buildCrowd(low ? 100 : 160); initPolice();
}
// ---- 번화가 정체: 붐비는 시간에 번화가 도로가 차로 메워진다 ----
T.jam = {};
const jamOf = h => { const t = hour(), rush = (t >= 7.5 && t < 9.5) || (t >= 17 && t < 20.5) ? .25 : t >= 22 && t < 24 ? .1 : 0; return clamp((hotLevel(h) - .5) * 1.6 + rush, 0, 1); };
function jamTick(dt, all) {
  if (!all && (T.jt = (T.jt || 0) - dt) > 0) return; T.jt = .5; T.jam = {}; const c = G.car;
  for (const h of HOT) { const j = jamOf(h); h.jam = j; if (j < .3) continue; T.jam[h.p.key] = Math.max(T.jam[h.p.key] || 0, j); }
  for (const h of HOT) {
    const D = hyp(h.x - c.x, h.z - c.z); if (!(h.jam >= .3) || D > 260) continue; const [t, a, b] = h.p.key.split(':').map((v, i) => i ? +v : v), len = t === 'h' ? COLS[a + 1] - COLS[a] : ROWS[b + 1] - ROWS[b], n = T.cars.filter(o => o.key === h.p.key && o.x < 9e5 && !o.moto).length, want = Math.round(14 * h.jam);
    for (let k = all ? want - n : Math.min(1, want - n); k > 0; k--) {
      const o = T.cars.find(o => !o.moto && !o.rival && o.kind !== 'police' && o.kind !== 'bus' && !T.jam[o.key] && (all || o.x > 9e5 || hyp(o.x - c.x, o.z - c.z) > 120)); if (!o) break;
      for (let q = 0; q < 8; q++) { const d = t === 'h' ? pick([1, 3]) : pick([0, 2]), n0 = d === 1 || d === 2 ? [a, b] : t === 'h' ? [a + 1, b] : [a, b + 1], s = rand(RW + 8, len - RW - 12), lane = pick([0, 1]), F = DIRS[d], Q = DIRS[(d + 1) % 4], x = COLS[n0[0]] + F[0] * s + Q[0] * LANE[lane], z = ROWS[n0[1]] + F[1] * s + Q[1] * LANE[lane];
        if (hyp(x - c.x, z - c.z) < (all ? 16 : 75) || T.cars.some(e => e !== o && Math.abs(e.x - x) < (F[0] ? 7.5 : 2) && Math.abs(e.z - z) < (F[1] ? 7.5 : 2))) continue; o.turn = null; o.pause = o.stuck = 0; o.enter(n0[0], n0[1], d, lane, s); o.v = 1; o.place(); break; }
    }
  }
  // 내비 경로 앞쪽이 막히면 골목으로 빠지라고 알려준다
  const R = G.route; if (!all && R && G.job && !(T.jw > 0)) { let d = 0; for (let i = 1; i < R.pts.length && d < 170; i++) { const p = R.pts[i - 1], q = R.pts[i], L = locate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); d += hyp(q[0] - p[0], q[1] - p[1]); if (L && !L.node && T.jam[L.key] > .45) { T.jw = 45; const h = HOT.find(h => h.p.key === L.key); toast(`앞쪽 ${h.n} 정체, 골목으로 돌아가면 빨라요`, 'warn', 'jam'); break; } } } T.jw = (T.jw || 0) - .5;
}
function resetActors() { T.jw = 0; for (const c of T.cars) c.spawn(35, 280); for (const p of T.peds) { p.x = 1e6; p.spawn(12, 140); } crowdTick(0, true); jamTick(0, true); chaseOff(); }
