// 난이도 점검용 자동 운전. 게임에는 포함되지 않는다.
// 브라우저 콘솔: eval(await (await fetch('tools/bot.js')).text()); bot(450)
window.botLog = [];
window.botDrive = (dt) => {
  const c = G.car, I = G.input; let tgt = G.beaconAt; I.gas = I.brake = 0; I.pad = 0; if (G.chase && !window.flee) { I.brake = 1; return; }
  if (G.offer && !G.job && G.offer.t > 1.5) acceptOffer(); if (G.choice) answer(G.job && G.job.ev ? 2 : 0); if (G.job && G.job.ev && G.job.ev.k === 'puke') { I.brake = 1; return; }
  if (G.S.fuel < 18 && !G.job) tgt = SERVICES.filter(s => s.svc === 'fuel').sort((a, b) => hyp(a.x - c.x, a.z - c.z) - hyp(b.x - c.x, b.z - c.z))[0];
  if (G.job && (G.job.phase === 'board' || G.job.phase === 'leave')) { I.brake = 1; return; }
  if (!tgt) tgt = [...G.hail].sort((a, b) => hyp(a.x - c.x, a.z - c.z) - hyp(b.x - c.x, b.z - c.z))[0]; if (!tgt) return;
  if (G.prompt && G.prompt === tgt) { interact(); return; }
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), D = hyp(tgt.x - c.x, tgt.z - c.z), h = heading();
  if ((window.br = (window.br || 0) - dt) <= 0) { window.br = .4; window.rt = findRoute(c.x, c.z, h, tgt); } const r = window.rt; if (!r) return;
  // 차로 중심을 따라 앞쪽 목표점
  const P = r.pts, look = 5 + Math.abs(c.v) * .55; let left = look, aim = null, turnD = 1e9, acc = 0, pd = -1;
  for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], L = hyp(dx, dz); if (L < .5) continue; const d = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0), R = DIRS[(d + 1) % 4];
    if (pd >= 0 && pd !== d && turnD > 1e8) turnD = acc; if (pd < 0 && d !== h) turnD = 0; pd = d; if (!aim) { const s = Math.min(L, left); if (left <= L || i === P.length - 1) aim = [P[i - 1][0] + dx / L * s + R[0] * 4.6, P[i - 1][1] + dz / L * s + R[1] * 4.6]; left -= L; } acc += L; }
  if (D < 14) aim = [tgt.x, tgt.z]; const ax = aim[0] - c.x, az = aim[1] - c.z, f = ax * fx + az * fz, l = ax * -fz + az * fx, a = Math.atan2(l, f); I.pad = clamp(a * 1.9, -1, 1);
  // 유턴 구역에서 화살표 신호를 기다렸다가 돈다
  const A0 = locate(c.x, c.z), nd = turnD < 1e8 ? null : 0; if (window.uy !== undefined) { const d = angDiff(window.uy - c.yaw); if (Math.abs(d) < .35) window.uy = undefined; else { I.pad = -1; I.gas = c.v < 3 ? 1 : 0; return; } }
  let v = Math.min(window.botMax || 10, (G.limit || 50) / CFG.kmh - .6); if (turnD < 24) v = 6.5; if (Math.abs(a) > .5) v = 4.5; v = Math.min(v, Math.sqrt(2 * 4 * Math.max(0, D - 4)));
  const A = locate(c.x, c.z); if (A && !A.node) { const n = h === 1 || h === 2 ? A.b : A.a, rem = Math.abs((h % 2 ? COLS[n[0]] - c.x : ROWS[n[1]] - c.z)) - RW - 8.5; if (rem > -2) {
    const t = r.turn2 = (() => { let cur = h, d = 0; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], L = hyp(dx, dz); if (L < 1) continue; const q = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0); if (q !== cur) return [(q - cur + 4) % 4, d]; d += L; } return [0, 1e9]; })();
    const rel = t[1] < rem + 20 ? t[0] : 0, sg = signal(n[0], n[1], h);
    if (rel === 2) { const F = DIRS[h], Q = DIRS[(h + 1) % 4], zr = rem + 2.5; I.pad = clamp(-(((h % 2 ? c.z - ROWS[A.r] : c.x - COLS[A.c]) * (h % 2 ? Q[1] : Q[0])) - 2.2) * .4 - angDiff(yawOf(h) - c.yaw) * 1.5, -1, 1); if (zr < 13 && sg === 'l' && c.v < 5) { window.uy = yawOf((h + 2) % 4); return; } v = Math.min(v, sg === 'l' ? 3 : Math.sqrt(6 * Math.max(0, zr - 5))); if (c.v < v - .3) I.gas = 1; else if (c.v > v + .5) I.brake = 1; if (sg !== 'l') window.stk = 0; return; }
    if (rel === 1) { if (sg !== 'g' && !(window.halt > 0)) { v = Math.min(v, Math.sqrt(8 * Math.max(0, rem))); if (c.v < .5 && rem < 4) window.halt = 4; } window.halt = (window.halt || 0) - dt; }
    else if (rel === 3 ? sg !== 'l' : sg !== 'g') v = Math.min(v, Math.sqrt(8 * Math.max(0, rem)));
  } }
  for (const o of T.cars) { const dx = o.x - c.x, dz = o.z - c.z, q = dx * fx + dz * fz, w = Math.abs(dx * -fz + dz * fx); if (q > 0 && q < 26 && w < 1.9) v = Math.min(v, Math.max(0, (q - o.half - 4) * .9)); }
  for (const p of T.peds) if (p.cross) { const dx = p.x - c.x, dz = p.z - c.z, q = dx * fx + dz * fz, w = Math.abs(dx * -fz + dz * fx); if (q > 0 && q < 14 && w < 2.5) v = Math.min(v, Math.max(0, (q - 5) * .8)); }
  window.stk = Math.abs(c.v) < .3 && D > 12 ? (window.stk || 0) + dt : 0; if (window.stk > 45) { botLog.push(['stuck', c.x | 0, c.z | 0, G.S.T | 0]); placeCar({ x: tgt.x, z: tgt.z, dir: tgt.dir === undefined ? h : tgt.dir }); window.stk = 0; }
  if (c.v < v - .3) I.gas = 1; else if (c.v > v + .8 || v < .3) I.brake = c.v > .16 ? 1 : 0;
};
window.bot = sec => { const p = G.paused; G.paused = false; const dt = 1 / 30; let bad = 0; for (let t = 0; t < sec && G.mode === 'drive'; t += dt) { botDrive(dt); step(dt); if (!isFinite(G.car.x + G.car.v + G.S.money)) { bad = 1; break; } } resetHold(); G.paused = p; const S = G.S; return { bad, mode: G.mode, clock: clock(), money: S.money, today: S.today, rating: myRating().toFixed(2), fatigue: S.fatigue | 0, fuel: S.fuel | 0, hp: S.hp | 0, points: S.points, rank: ranking().findIndex(e => e.me) + 1, log: botLog.slice(-6) }; };
// 여러 날을 이어서 돌린다: botDays(5)
window.botDays = n => { const out = []; for (let i = 0; i < n && !G.over; i++) { const S = G.S, m = S.month, d = S.day; startShift(); queue.length = 0; if (!$('modal').hidden) closeModal(); const f0 = S.money; let r; for (let k = 0; k < 60 && G.mode === 'drive' && G.S.fatigue < 68; k++) r = bot(20); const tr = G.S.today, R = ranking(), me = R.findIndex(e => e.me); out.push(`${m}/${d} ${r.clock} 운행${tr.trips} 매출${tr.rev} 벌금${tr.fines} 비용${tr.cost} 잔액${G.S.money} 별${r.rating} 피로${r.fatigue} ${me + 1}위 1위매출${Math.round(R[0].rev)}`); clearStreet(); G.S.fatigue = Math.max(0, G.S.fatigue - clamp(31 - G.S.T / 60, 3, 11) * 8.5); nextDay(); G.S.T = 420; } queue.length = 0; if (!$('modal').hidden) closeModal(); return { out, log: botLog }; };
