// 경찰: 길가 초소와 순찰차가 위반을 보면 따라붙는다. 추격차는 내가 지나온 자취(G.trail)를 그대로 밟는다.
const COP = { units: [], see: 90, grace: 8, max: 70 };
function lightBar(g) { // 지붕 경광등
  const mk = (c, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .26), new THREE.MeshBasicMaterial({ color: c, defines: { NOGRADE: 1 } })); m.position.set(x, 1.55, .3); g.add(m); return m; };
  const t = COP.glow || (COP.glow = canvasTex(64, 64, x => { const q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }));
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { NOGRADE: 1 } })); sp.scale.set(4.5, 4.5, 1); sp.position.set(0, 1.7, .3); g.add(sp);
  return { r: mk(0x401010, -.27), b: mk(0x101840, .27), sp };
}
function blink(L, on) { const k = on && Math.floor(G.time * 7) % 2; L.r.material.color.set(on && !k ? 0xff2a1c : 0x401010); L.b.material.color.set(k ? 0x2f6bff : 0x101840); L.sp.visible = !!on; if (on) L.sp.material.color.set(k ? 0x2f6bff : 0xff2a1c); }
function initPolice() {
  const officer = p => { const o = makeChar({ color: 0x1f3f9a, cap: 0x10182e }), Q = DIRS[(p.d + 1) % 4], F = DIRS[p.d]; o.position.set(p.x + F[0] * 3.2 + Q[0] * .4, .15, p.z + F[1] * 3.2 + Q[1] * .4); o.rotation.y = Math.atan2(Q[0], Q[1]); return o; };
  for (const p of POSTS) { p.g = new THREE.Group(); const m = new THREE.Mesh(carGeo('police', 0xd9dad6), W.mats.car); m.castShadow = true; p.g.add(m); p.L = lightBar(p.g); blink(p.L, false); p.g.position.set(p.x, .15, p.z); p.g.rotation.y = yawOf(p.d); p.o = officer(p); G.scene.add(p.g, p.o); }
  for (let i = 0; i < 2; i++) { const g = new THREE.Group(), m = new THREE.Mesh(carGeo('police', 0xd9dad6), W.mats.car); m.castShadow = true; g.add(m); g.visible = false; G.scene.add(g); COP.units.push({ g, L: lightBar(g), on: false, x: 0, z: 0, yaw: 0, v: 0, i: 0 }); }
  COP.man = { g: makeChar({ color: 0x1f3f9a, cap: 0x10182e }), ph: 0, on: false }; COP.man.g.visible = false; G.scene.add(COP.man.g); G.trail = [];
  // 추격 중 후방 화면
  COP.rt = new THREE.WebGLRenderTarget(300, 168); const t = COP.rt.texture; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; COP.cam = new THREE.PerspectiveCamera(48, 150 / 84, .3, 180);
  COP.qs = new THREE.Scene(); COP.qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: t, fog: false, depthTest: false }))); COP.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
}
function rearShot(r) {
  const c = G.car, k = COP.cam, fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), v = C.g.visible, sh = r.shadowMap.autoUpdate; k.position.set(c.x - fx * 2.2, 1.7, c.z - fz * 2.2); k.rotation.set(-.09, c.yaw + Math.PI, 0, 'YXZ');
  C.g.visible = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(COP.rt); r.render(G.scene, k); r.setRenderTarget(null); r.shadowMap.autoUpdate = sh; C.g.visible = v;
}
function rearDraw(r) {
  const e = document.getElementById('rear').getBoundingClientRect(); if (!e.width) return; const y = innerHeight - e.bottom;
  r.setViewport(e.left, y, e.width, e.height); r.setScissor(e.left, y, e.width, e.height); r.setScissorTest(true); r.render(COP.qs, COP.qc); r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight);
}
// 옆으로 나와 나란히 달리다가 앞을 막는다. 직선 도로에서만 하고 교차로 앞에서는 다시 뒤로 붙는다
function sideRun(u, dt) {
  const c = G.car, L = locate(c.x, c.z), d = u.side ? u.sd : heading(), H = d % 2 === 1, F = DIRS[d], Q = DIRS[(d + 1) % 4], rf = (u.x - c.x) * F[0] + (u.z - c.z) * F[1]; u.cd = (u.cd || 0) - dt;
  const quit = () => { if (u.side) { u.side = 0; u.cd = 7; if (rf > -5) u.hold = 5; else u.i = Math.max(0, G.trail.length - 1); } return false; };
  if (!L || (L.node ? !u.side : (T.jam[L.key] || 0) > .3 || H !== (L.type === 'h')) || Math.abs(angDiff(c.yaw - yawOf(d))) > .5) return quit();
  const n = L.node ? neighbor(L.c, L.r, d) : d === 1 || d === 2 ? L.b : L.a; if (!n) return quit(); const off = (x, z) => H ? (z - ROWS[L.r]) * Q[1] : (x - COLS[L.c]) * Q[0], lat = off(c.x, c.z), ul = off(u.x, u.z), rem = (COLS[n[0]] - c.x) * F[0] + (ROWS[n[1]] - c.z) * F[1];
  if (lat < .4 || ((rem < 26 || rem - rf < 14) && !neighbor(n[0], n[1], d))) return quit(); // 막다른 교차로 앞
  if (!u.side) { if (u.cd > 0 || rem < 30 || rf > -4 || rf < -16 || Math.abs(ul - lat) > 5 || c.v < 3) return false; u.side = 1; u.sd = d; u.st = 0; u.cut = 0; say('택시! 당장 세우세요!', 3, '경찰'); }
  u.st += dt; const other = lat > 3.5 ? 1.85 : 5.2; let tl = u.cut ? u.lane : rf < -5.2 || Math.abs(ul - other) < .7 ? other : ul, tf = u.st < 4 ? 1.2 : 11;
  if (!u.cut && Math.abs(ul - other) > .7) tf = Math.min(tf, -6); if (!u.cut && u.st > 4 && rf > 8) { u.cut = u.st; u.lane = lat > 3.5 ? 5.2 : 1.85; }
  if (u.cut && rf < -5) return quit();
  const v = u.cut && u.st > u.cut + 1.6 ? 0 : Math.max(0, c.v + clamp((tf - rf) * 1.2, -4, 7)); u.v += clamp(v - u.v, -(u.cut ? 5 : 14) * dt, 11 * dt); const m = clamp(tl - ul, -2.4 * dt, 2.4 * dt);
  u.x += F[0] * u.v * dt + Q[0] * m; u.z += F[1] * u.v * dt + Q[1] * m; u.yaw += angDiff(yawOf(d) - m / dt * .06 - u.yaw) * Math.min(1, dt * 6); return true;
}
// 내 차와 경찰차가 겹치지 않게 한다
function copWall(u) {
  const c = G.car, fx = -Math.sin(u.yaw), fz = -Math.cos(u.yaw), X = c.x - u.x, Z = c.z - u.z, f = X * fx + Z * fz, l = X * -fz + Z * fx; if (Math.abs(f) > 4.5 || Math.abs(l) > 1.85) return;
  const pf = 4.5 - Math.abs(f), pl = 1.85 - Math.abs(l); if (pl < pf) { const s = l < 0 ? -1 : 1; c.x += -fz * s * pl; c.z += fx * s * pl; return; }
  const s = f < 0 ? -1 : 1, cf = -Math.sin(c.yaw) * fx - Math.cos(c.yaw) * fz; if (s > 0) { u.x -= fx * pf; u.z -= fz * pf; u.v = Math.min(u.v, Math.max(0, c.v * cf)); return; } // 뒤에서 닿으면 경찰차가 물러난다
  c.x -= fx * pf; c.z -= fz * pf; if (c.v * cf > u.v) { const rel = c.v * cf - u.v; if (rel > 2.5) bump(Math.min(rel, 6), null); c.v = u.v * Math.sign(cf || 1); }
}
// 정차 뒤: 경찰관이 내려 운전석 창문까지 걸어온다
function arrest(C, dt) {
  const c = G.car, u = COP.units[0], m = COP.man, a = C.ar, p = m.g.position, at = (f, l) => [c.x - Math.sin(c.yaw) * f - Math.cos(c.yaw) * l, c.z - Math.cos(c.yaw) * f + Math.sin(c.yaw) * l]; c.v = 0; a.t += dt;
  if (!a.n) { a.n = 1; m.on = true; m.back = 0; m.g.visible = true; const q = [u.x - Math.cos(u.yaw) * 1.3, u.z + Math.sin(u.yaw) * 1.3]; p.set(q[0], 0, q[1]); SFX.door(); }
  if (a.n === 1) { const q = at((p.x - c.x) * -Math.sin(c.yaw) + (p.z - c.z) * -Math.cos(c.yaw) > 0 ? 3 : -3, 1.75); if (walkTo(m, q[0], q[1], dt, 4.5) || a.t > 2.5) a.n = 2; }
  else if (a.n === 2) { const q = at(1.05, 1.75); if (walkTo(m, q[0], q[1], dt, 3.2) || a.t > 4) { p.set(q[0], 0, q[1]); { const e = at(-.12, .37); m.g.rotation.y = Math.atan2(-(e[0] - p.x), -(e[1] - p.z)); } a.n = 3; a.t = 0; const L = C.mult > 1 ? '왜 도망가셨어요? 가중 처벌입니다.' : C.hit ? '사람이 다칠 뻔했습니다. 면허증 주세요.' : `${C.why}입니다. 면허증 보여주세요.`; say(L, 4, '경찰'); } }
  else if (a.t > 1.7) { const { amt, pt, why, mult } = C; m.back = 3; endChase(); G.S.T += 6; mood(-6); fine(amt, pt, why + (mult > 1 ? ', 도주 가중' : '')); }
}
// 같은 길에서 볼 수 있는 경찰
function witness(r = COP.see) {
  const c = G.car, see = (x, z) => { const a = Math.abs(x - c.x), b = Math.abs(z - c.z); return (a < RW + 7 || b < RW + 7) && hyp(a, b) < r ? hyp(a, b) : 1e9; }; let best = null, bd = 1e9;
  for (const p of POSTS) if (!(p.away > 0)) { const D = see(p.x, p.z); if (D < bd) { bd = D; best = { post: p, x: p.x, z: p.z, yaw: yawOf(p.d) }; } }
  for (const t of T.cars) if (t.kind === 'police' && t.x < 9e5) { const D = see(t.x, t.z); if (D < bd) { bd = D; best = { car: t, x: t.x, z: t.z, yaw: t.yaw }; } }
  return best;
}
// force: 목격자가 없어도 신고로 출동. hit: 사람을 친 경우(도주하면 뺑소니)
function startChase(why, m, pt, o = {}) {
  if (G.over || G.mode !== 'drive') return false;
  if (G.chase) { const C = G.chase; if (C.why !== why) { C.m += Math.round(m * .5 / 1000) * 1000; C.pt = Math.max(C.pt, pt); C.hit = C.hit || o.hit; toast(`${why} 추가`, 'bad', 'cop'); } return true; }
  let w = witness(o.see), i = G.trail.length; if (!w && !o.force) return false; if (w && o.force && hyp(w.x - G.car.x, w.z - G.car.z) > 45) w = null; // 멀리 있으면 뒤쪽 가까운 순찰차가 대신 온다
  if (!w) { i = Math.max(0, G.trail.length - 16); const p = G.trail[i], q = G.trail[i + 1]; if (!p || !q || hyp(p[0] - G.car.x, p[1] - G.car.z) < 18) { G.pendCop = { why, m, pt, o, t: 2.5 }; return true; } w = { x: p[0], z: p[1], yaw: Math.atan2(p[0] - q[0], p[1] - q[1]) }; }
  G.pendCop = null; if (w.post) w.post.away = 90; if (w.car) w.car.x = 1e6;
  G.trail.push([G.car.x, G.car.z]); const u = COP.units[0]; Object.assign(u, { on: true, x: w.x, z: w.z, yaw: w.yaw, v: 0, i: Math.min(i, G.trail.length - 1), done: 0, hold: 4, side: 0, cd: 0 }); COP.units[1].on = false;
  G.chase = { why, m, pt, hit: o.hit, cam: o.cam, t: 0, stop: 0, lost: 0 }; dirtyRecord('위반'); SFX.siren(); toast(`${why}! 경찰이 따라붙었어요`, 'bad', 'cop'); say('앞의 택시, 길가에 세우세요!', 4, '경찰'); mood(-8); return true;
}
function endChase() { for (const u of COP.units) u.side = 0; G.chase = null; for (const u of COP.units) u.done = u.on ? 6 : 0; }
function chaseOff() { if (COP.man) { COP.man.on = false; COP.man.g.visible = false; } G.chase = null; G.pendCop = null; G.trail.length = 0; for (const u of COP.units) { u.on = false; u.g.visible = false; } for (const p of POSTS) p.away = 0; }
function moveCop(u, dt, gapMin) {
  const c = G.car, tr = G.trail; let v = 0; const live = u === COP.units[0] && G.chase && !G.chase.ar && G.chase.t > 4 && !(u.done > 0) && !(u.hold > 0);
  if (live && sideRun(u, dt)) { yieldTo(u, dt); return; }
  if (u.done > 0) { if ((u.done -= dt) <= 0) u.done = .01; if (hyp(u.x - c.x, u.z - c.z) > 75) u.on = false;
    else if (u.done < 3 && (u.x - c.x) * -Math.sin(c.yaw) + (u.z - c.z) * -Math.cos(c.yaw) > 0) { // 앞에 서 있던 경찰차는 먼저 떠난다
      u.v = Math.min(12, u.v + 5 * dt); u.yaw += angDiff(Math.round(u.yaw / (Math.PI / 2)) * Math.PI / 2 - u.yaw) * Math.min(1, dt * 3); u.x -= Math.sin(u.yaw) * u.v * dt; u.z -= Math.cos(u.yaw) * u.v * dt; yieldTo(u, dt); if (!locate(u.x, u.z)) u.on = false; } else u.v = 0; }
  else if (u.hold > 0 && (u.hold -= dt) > 0 && (u.x - c.x) * -Math.sin(c.yaw) + (u.z - c.z) * -Math.cos(c.yaw) > -5) { u.i = Math.max(0, tr.length - 2); u.v = Math.max(0, u.v - 9 * dt); u.x -= Math.sin(u.yaw) * u.v * dt; u.z -= Math.cos(u.yaw) * u.v * dt; } // 앞에서 기다렸다가 지나가면 뒤에 붙는다
  else {
    if (u.hold) { u.hold = 0; let bd = 1e9; for (let j = Math.max(0, tr.length - 40); j < tr.length; j++) { const q = hyp(tr[j][0] - u.x, tr[j][1] - u.z); if (q < bd) { bd = q; u.i = j; } } } while (u.i < tr.length - 1 && hyp(tr[u.i][0] - u.x, tr[u.i][1] - u.z) < 2.6) u.i++;
    const p = tr[u.i] || [c.x, c.z], gap = hyp(p[0] - u.x, p[1] - u.z) + (tr.length - 1 - u.i) * 2.5, dx = p[0] - u.x, dz = p[1] - u.z, L = hyp(dx, dz) || 1, want = Math.atan2(-dx, -dz), da = angDiff(want - u.yaw), D = hyp(c.x - u.x, c.z - u.z);
    v = gap > 26 ? Math.min(29, Math.abs(c.v) + 13) : gap > 14 ? Math.min(25, Math.abs(c.v) + 7) : gap > gapMin ? Math.abs(c.v) + 1.5 : Math.min(Math.abs(c.v), 24) * .8; if (D < gapMin) v = 0; if (Math.abs(da) > .35) v = Math.min(v, 9); if (alleyAt(u.x, u.z)) v = Math.min(v, 11);
    u.v += clamp(v - u.v, -14 * dt, 10 * dt); if (D > 5.2 && (v > 0 || D > gapMin + 1)) { const m = Math.min(u.v * dt, L); u.x += dx / L * m; u.z += dz / L * m; if (L > .5) u.yaw += da * Math.min(1, dt * 6); }
    yieldTo(u, dt);
  }
}
function yieldTo(u, dt) {
    for (const o of T.cars) if (Math.abs(o.x - u.x) < 14 && Math.abs(o.z - u.z) < 14) { // 다른 차가 길을 비켜 준다
      const fx = -Math.sin(u.yaw), fz = -Math.cos(u.yaw), X = o.x - u.x, Z = o.z - u.z, f = X * fx + Z * fz, l = X * -fz + Z * fx; if (f > -3 && f < 13 && Math.abs(l) < 2) { const s = l >= 0 ? 1 : -1; o.kx += -fz * s * dt * 9; o.kz += fx * s * dt * 9; }
    }
}
function policeTick(dt) {
  const c = G.car, tr = G.trail, e = tr[tr.length - 1]; if (!e || hyp(e[0] - c.x, e[1] - c.z) > 2.5) tr.push([c.x, c.z]); if (!G.chase && tr.length > 60) tr.splice(0, tr.length - 40);
  for (const p of POSTS) { if (p.away > 0 && (p.away -= dt) <= 0 && hyp(p.x - c.x, p.z - c.z) < 120) p.away = 5; const D = hyp(p.x - c.x, p.z - c.z); p.g.visible = !(p.away > 0) && D < 260; p.o.visible = D < 120; }
  if (G.pendCop && (G.pendCop.t -= dt) <= 0) { const q = G.pendCop; G.pendCop = null; startChase(q.why, q.m, q.pt, q.o); }
  COP.units.forEach((u, i) => { if (u.on) { moveCop(u, dt, i ? 13 : 6.5); copWall(u); } u.g.visible = u.on; if (u.on) { u.g.position.set(u.x, 0, u.z); u.g.rotation.y = u.yaw; blink(u.L, !(u.done > 0 && u.done < 3)); } });
  const mn = COP.man; if (mn.back > 0) { const u = COP.units[0]; walkTo(mn, u.x - Math.cos(u.yaw) * 1.4, u.z + Math.sin(u.yaw) * 1.4, dt, 3.6); if ((mn.back -= dt) <= 0) { mn.on = false; mn.g.visible = false; } }
  const C = G.chase; if (!C) return; if (C.ar) { arrest(C, dt); return; } C.t += dt; const u = COP.units[0], D = hyp(u.x - c.x, u.z - c.z);
  if ((C.s = (C.s || 1.4) - dt) <= 0) { C.s = 1.3; if (D < 90) SFX.siren(); buzz(35); }
  if (C.t > 18 && !COP.units[1].on && tr.length > 24) { const j = Math.max(0, u.i - 12); Object.assign(COP.units[1], { on: true, x: tr[j][0], z: tr[j][1], yaw: u.yaw, v: u.v, i: j, done: 0, hold: 0 }); toast('순찰차가 한 대 더 붙었어요', 'bad', 'cop'); }
  const run = Math.max(0, C.t - COP.grace), mult = Math.min(2.5, 1 + Math.floor(run / 10) * .5), amt = Math.round(C.m * mult / 1000) * 1000;
  C.stop = Math.abs(c.v) < .7 && D < 15 ? C.stop + dt : 0; C.lost = D > 95 ? C.lost + dt : 0;
  C.amt = amt; C.mult = mult; if (C.stop > .8) C.ar = { t: 0, n: 0 };
  else if (C.lost > 5 || C.t > COP.max) { const plate = C.t > COP.max; endChase(); if (C.hit) fine(C.m * 2, Math.max(25, C.pt), '뺑소니, 번호판 조회로 적발'); else if (plate || C.cam || Math.random() < .5) fine(amt, C.pt, C.why + ', 번호판 조회'); else toast('경찰을 따돌렸어요', 'ok', 'cop'); }
}
