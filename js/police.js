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
  G.trail = [];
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
  let w = witness(o.see), i = G.trail.length; if (!w && !o.force) return false;
  if (!w) { i = Math.max(0, G.trail.length - 26); const p = G.trail[i], q = G.trail[i + 1]; if (!p || !q || hyp(p[0] - G.car.x, p[1] - G.car.z) < 18) { G.pendCop = { why, m, pt, o, t: 2.5 }; return true; } w = { x: p[0], z: p[1], yaw: Math.atan2(p[0] - q[0], p[1] - q[1]) }; }
  G.pendCop = null; if (w.post) w.post.away = 90; if (w.car) w.car.x = 1e6;
  G.trail.push([G.car.x, G.car.z]); const u = COP.units[0]; Object.assign(u, { on: true, x: w.x, z: w.z, yaw: w.yaw, v: 0, i: Math.min(i, G.trail.length - 1), done: 0, hold: 4 }); COP.units[1].on = false;
  G.chase = { why, m, pt, hit: o.hit, t: 0, stop: 0, lost: 0 }; dirtyRecord('위반'); SFX.siren(); toast(`${why}! 경찰이 따라붙었어요`, 'bad', 'cop'); say('앞의 택시, 길가에 세우세요!', 4, '경찰'); mood(-8); return true;
}
function endChase() { G.chase = null; for (const u of COP.units) u.done = u.on ? 6 : 0; }
function chaseOff() { G.chase = null; G.pendCop = null; G.trail.length = 0; for (const u of COP.units) { u.on = false; u.g.visible = false; } for (const p of POSTS) p.away = 0; }
function moveCop(u, dt, gapMin) {
  const c = G.car, tr = G.trail; let v = 0;
  if (u.done > 0) { if ((u.done -= dt) <= 0) u.done = .01; if (hyp(u.x - c.x, u.z - c.z) > 75) u.on = false; }
  else if (u.hold > 0 && (u.hold -= dt) > 0 && (u.x - c.x) * -Math.sin(c.yaw) + (u.z - c.z) * -Math.cos(c.yaw) > -5) u.i = Math.max(0, tr.length - 2); // 앞에서 기다렸다가 지나가면 뒤에 붙는다
  else {
    u.hold = 0; while (u.i < tr.length - 1 && hyp(tr[u.i][0] - u.x, tr[u.i][1] - u.z) < 2.6) u.i++;
    const p = tr[u.i] || [c.x, c.z], gap = hyp(p[0] - u.x, p[1] - u.z) + (tr.length - 1 - u.i) * 2.5, dx = p[0] - u.x, dz = p[1] - u.z, L = hyp(dx, dz) || 1, want = Math.atan2(-dx, -dz), da = angDiff(want - u.yaw), D = hyp(c.x - u.x, c.z - u.z);
    v = gap > 14 ? Math.min(24, Math.abs(c.v) + 7) : gap > gapMin ? Math.abs(c.v) + 1.5 : Math.min(Math.abs(c.v), 24) * .8; if (D < gapMin) v = 0; if (Math.abs(da) > .35) v = Math.min(v, 9); if (alleyAt(u.x, u.z)) v = Math.min(v, 11);
    u.v += clamp(v - u.v, -14 * dt, 7 * dt); if (D > 5.2 && (v > 0 || D > gapMin + 1)) { const m = Math.min(u.v * dt, L); u.x += dx / L * m; u.z += dz / L * m; if (L > .5) u.yaw += da * Math.min(1, dt * 6); }
    for (const o of T.cars) if (Math.abs(o.x - u.x) < 14 && Math.abs(o.z - u.z) < 14) { // 다른 차가 길을 비켜 준다
      const fx = -Math.sin(u.yaw), fz = -Math.cos(u.yaw), X = o.x - u.x, Z = o.z - u.z, f = X * fx + Z * fz, l = X * -fz + Z * fx; if (f > -3 && f < 13 && Math.abs(l) < 2) { const s = l >= 0 ? 1 : -1; o.kx += -fz * s * dt * 9; o.kz += fx * s * dt * 9; }
    }
  }
}
function policeTick(dt) {
  const c = G.car, tr = G.trail, e = tr[tr.length - 1]; if (!e || hyp(e[0] - c.x, e[1] - c.z) > 2.5) tr.push([c.x, c.z]); if (!G.chase && tr.length > 60) tr.splice(0, tr.length - 40);
  for (const p of POSTS) { if (p.away > 0 && (p.away -= dt) <= 0 && hyp(p.x - c.x, p.z - c.z) < 120) p.away = 5; const D = hyp(p.x - c.x, p.z - c.z); p.g.visible = !(p.away > 0) && D < 260; p.o.visible = D < 120; }
  if (G.pendCop && (G.pendCop.t -= dt) <= 0) { const q = G.pendCop; G.pendCop = null; startChase(q.why, q.m, q.pt, q.o); }
  COP.units.forEach((u, i) => { if (u.on) moveCop(u, dt, i ? 13 : 6.5); u.g.visible = u.on; if (u.on) { u.g.position.set(u.x, 0, u.z); u.g.rotation.y = u.yaw; blink(u.L, !(u.done > 0 && u.done < 3)); } });
  const C = G.chase; if (!C) return; C.t += dt; const u = COP.units[0], D = hyp(u.x - c.x, u.z - c.z);
  if ((C.s = (C.s || 1.4) - dt) <= 0) { C.s = 1.3; if (D < 90) SFX.siren(); }
  if (C.t > 18 && !COP.units[1].on && tr.length > 24) { const j = Math.max(0, u.i - 12); Object.assign(COP.units[1], { on: true, x: tr[j][0], z: tr[j][1], yaw: u.yaw, v: u.v, i: j, done: 0, hold: 0 }); toast('순찰차가 한 대 더 붙었어요', 'bad', 'cop'); }
  const run = Math.max(0, C.t - COP.grace), mult = Math.min(2.5, 1 + Math.floor(run / 10) * .5), amt = Math.round(C.m * mult / 1000) * 1000;
  C.stop = Math.abs(c.v) < .7 && D < 15 ? C.stop + dt : 0; C.lost = D > 95 ? C.lost + dt : 0;
  if (C.stop > 1.2) { endChase(); G.S.T += 6; say(mult > 1 ? '왜 도망가셨어요? 가중 처벌입니다.' : '면허증 보여주세요. 안전 운전 하세요.', 5, '경찰'); mood(-6); fine(amt, C.pt, C.why + (mult > 1 ? ', 도주 가중' : '')); }
  else if (C.lost > 5 || C.t > COP.max) { const plate = C.t > COP.max; endChase(); if (C.hit) fine(C.m * 2, Math.max(25, C.pt), '뺑소니, 번호판 조회로 적발'); else if (plate || Math.random() < .35) fine(amt, C.pt, C.why + ', 번호판 조회'); else toast('경찰을 따돌렸어요', 'ok', 'cop'); }
}
