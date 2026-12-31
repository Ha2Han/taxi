// 주행, 영업, 단속, 피로, 날짜 진행
const G = window.G = { mode: 'title', input: { l: 0, r: 0, gas: 0, brake: 0, pad: null }, job: null, offer: null, hail: [], fx: [], time: 0, callT: 6, shake: 0, blink: 0, low: false, mirrorOn: true, paused: false };
const SAVE_KEY = 'seoul-taxi-v1';
const newRival = r => ({ ...r, done: 0, plan: 0, bonus: 0 });
const co = () => { const c = COMPANIES[G.S.co] || NO_CO; return G.S.paid ? { ...c, daily: 0 } : c; }; // 면허를 사서 전환하면 할부가 없다
function freshState() {
  const S = { co: null, month: 3, mi: 0, day: 1, T: 420, money: CFG.startMoney, car: 'old', cars: { old: 1 }, up: { nav: 0, call: 0, engine: 0, brake: 0, tire: 0, susp: 0, seat: 0, bbox: 0 }, items: { drink: 1, kit: 0 }, deco: {}, furn: {}, home: 0, homes: { 0: 1 }, fatigue: 5, fuel: 80, hp: 100, points: 0, warn: 0, rev: 0, rs: 0, rn: 0, rivals: RIVALS.map(newRival), trophies: [], trips: 0, look: {}, drinks: 0, ate: -999, weather: 0, today: newToday(), tut: 0 };
  planRivals(S); return S;
}
const newToday = () => { const a = [...MISSIONS].sort(() => Math.random() - .5).slice(0, 2); return { rev: 0, tips: 0, trips: 0, fines: 0, cost: 0, fails: 0, ms: a.map(m => ({ ...m, c: 0 })) }; };
function prog(k) { for (const m of G.S.today.ms || []) if (m.k === k && m.c < m.goal && ++m.c === m.goal) { G.S.money += m.rw; toast(`목표 달성: ${m.n}, 보너스 ${won(m.rw)}`, 'ok'); SFX.win(); } }
function planRivals(S) { for (const r of S.rivals) { r.plan = r.base * (1 + .1 * S.mi) * rand(.75, 1.25); r.bonus = 0; } }
const rivalRev = r => r.done + r.bonus + r.plan * clamp((G.S.T - 480) / 840, 0, 1);
const score = (rev, rating) => rev * (.7 + .1 * rating);
const myRating = () => G.S.rn ? G.S.rs / G.S.rn : 3;
function ranking() {
  const a = G.S.rivals.map(r => ({ n: r.n, rev: rivalRev(r), rating: r.rating })); a.push({ n: '나', me: true, rev: G.S.rev, rating: myRating() });
  for (const e of a) e.score = score(e.rev, e.rating); return a.sort((p, q) => q.score - p.score);
}
function save() { if (G.over) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.S)); } catch (e) { /* 저장 불가 환경 */ } }
function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!s || !s.rivals) return null; if (s.cars && s.cars.black) s.lic = 1; return { ...freshState(), ...s }; } catch (e) { return null; } }
function spec() {
  const c = CARS[G.S.car], u = G.S.up, wet = G.S.weather ? [.72, .88, 1][u.tire] : 1;
  return { top: c.top * (1 + .12 * u.engine) / CFG.kmh, acc: CFG.accel * c.acc * (1 + .12 * u.engine), brake: c.brake * (1 + .15 * u.brake) * (wet + 1) / 2, grip: c.grip * (1 + .13 * u.tire) * wet, comfort: c.comfort, soft: 1 - .3 * u.susp, fare: c.fare, fuel: c.fuel };
}
function pay(n, kind) { G.S.money -= n; if (kind) G.S.today[kind] += n; }
const clock = () => { const t = Math.floor(G.S.T) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const hour = () => G.S.T / 60 % 24;
const isNight = () => hour() >= 22 || hour() < 4;
const fareOf = (dist, disc) => { const km = dist * CFG.kmPerUnit; return Math.round((CFG.baseFare + Math.max(0, km - CFG.baseKm) * CFG.wonPerKm) * spec().fare * (isNight() ? 1.3 : 1) * (disc ? .75 : 1) / 100) * 100; };
const kmText = d => (d * CFG.kmPerUnit).toFixed(1) + 'km';

// ---- 주행 ----
G.car = { x: 0, z: 0, yaw: 0, v: 0, steer: 0, gas: 0, brk: 0, rev: 0, roll: 0, pitch: 0 };
function placeCar(stop) { Object.assign(G.car, { x: stop.x, z: stop.z, yaw: yawOf(stop.dir), v: 0, steer: 0, yr: 0, gas: 0, brk: 0, rev: 0 }); G.inNode = null; G.camPrev = null; }
const heading = () => ((Math.round(-G.car.yaw / (Math.PI / 2)) % 4) + 4) % 4;
function driveCar(dt) {
  const c = G.car, I = G.input, k = spec(), S = G.S, v0 = c.v, pull = gearbox(dt);
  let st = I.pad !== null ? I.pad : I.r - I.l;
  if (S.fatigue > 78) st = clamp(st + Math.sin(G.time * .9) * Math.sin(G.time * 2.3) * (S.fatigue - 78) * .012, -1, 1); // 졸음운전
  if (G.shove) st = clamp(st + Math.sin(G.time * 5) * G.shove, -1, 1); // 난동으로 핸들이 흔들림
  { const back = Math.abs(st) < Math.abs(c.steer) || st * c.steer < 0, k = (back ? CFG.unwind : CFG.wind) * (I.pad === null ? .55 : 1) / (1 + Math.abs(c.v) * .045); c.steer += (st - c.steer) * (1 - Math.exp(-k * dt)); if (Math.abs(st - c.steer) < .004) c.steer = st; } // 끝에 가까울수록 천천히 멈춰 부드럽다
  const gas = I.gas && S.fuel > 0 ? 1 : 0; c.gas += clamp(gas - c.gas, -dt * 4, dt * 1.7); c.brk += clamp(I.brake - c.brk, -dt * 6, dt * 1.15);
  const rv = I.rev || S.gearR ? -1 : 1; // 기어: 후진이면 엑셀이 뒤로 간다
  if (cruiseStep(dt)) { /* 정속 주행 */ } else if (I.brake && !I.gas) c.v = Math.sign(c.v) * Math.max(0, Math.abs(c.v) - k.brake * (.18 + c.brk * .68) * dt);
  else if (c.gas > 0 && c.v * rv < 0) c.v = Math.sign(c.v) * Math.max(0, Math.abs(c.v) - 9 * dt);
  else if (c.gas > 0) c.v += rv * k.acc * pull * c.gas * (rv < 0 ? .7 * Math.max(0, 1 - Math.abs(c.v) / 5.5) : Math.max(0, 1 - (c.v / k.top) ** 2)) * dt;
  else c.v = Math.sign(c.v) * Math.max(0, Math.abs(c.v) - (.55 + Math.abs(c.v) * .055) * dt);
  const a = Math.abs(c.v), s = c.steer, sg = Math.sign(s), want = Math.min(a / 2.7 * Math.tan(.72 * Math.abs(s)), a > .5 ? k.grip * Math.abs(s) / a : 9) * sg * Math.sign(c.v);
  const rate = c.yr = (c.yr || 0) + (want - (c.yr || 0)) * (1 - Math.exp(-8 * dt)); c.yaw -= rate * dt; // 꺾임을 부드럽게 잇는다
  if (Math.abs(st) < .06 && a > 2) { const ax = Math.round(c.yaw / (Math.PI / 2)) * Math.PI / 2, d = angDiff(ax - c.yaw); if (Math.abs(d) < .5) c.yaw += d * Math.min(1, dt * 3.6);
    const L = G.at; if (L && !L.node && Math.abs(d) < .2 && !S.gearR && !G.chase) { const h = heading(), Q = DIRS[(h + 1) % 4]; if ((h % 2 === 1) === (L.type === 'h')) { const lat = L.type === 'h' ? (c.z - ROWS[L.r]) * Q[1] : (c.x - COLS[L.c]) * Q[0]; if (lat > .6) { const m = clamp((lat > 3.5 ? LANE[1] : LANE[0]) - lat, -.8, .8) * dt * .9; c.x += Q[0] * m; c.z += Q[1] * m; } } } } // 방향과 차로 가운데를 잡아 주는 보조
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); c.x += fx * c.v * dt; c.z += fz * c.v * dt;
  // 벽과 연석
  const rx = -fz, rz = fx;
  for (const q of [1.25, -1.25]) for (const [x0, z0, x1, z1] of W.solids) {
    const px = c.x + fx * q, pz = c.z + fz * q; if (px < x0 - 1 || px > x1 + 1 || pz < z0 - 1 || pz > z1 + 1) continue;
    const nx = clamp(px, x0, x1), nz = clamp(pz, z0, z1); let dx = px - nx, dz = pz - nz, D = hyp(dx, dz), pen;
    if (D > .98) continue;
    if (D < 1e-4) { const o = [[px - x0, -1, 0], [x1 - px, 1, 0], [pz - z0, 0, -1], [z1 - pz, 0, 1]].sort((a, b) => a[0] - b[0])[0]; dx = o[1]; dz = o[2]; pen = o[0] + .98; } else { dx /= D; dz /= D; pen = .98 - D; }
    c.x += dx * pen; c.z += dz * pen; const into = -(fx * dx + fz * dz) * c.v;
    c.yaw -= (rx * dx + rz * dz) * Math.min(pen, .2) * .45 * Math.sign(q);
    if (into > 0) { const f = into / (Math.abs(c.v) + .01); if (into > 3.5) bump(into, null); c.v *= 1 - f * .9; }
  }
  // 다른 차
  for (const o of T.cars) {
    if (Math.abs(o.x - c.x) > 9 || Math.abs(o.z - c.z) > 9) continue; const ox = -Math.sin(o.yaw), oz = -Math.cos(o.yaw), n = o.down > 0 ? [] : o.moto ? [0] : o.kind === 'bus' ? [-3.4, -1.1, 1.1, 3.4] : [-1.2, 1.2];
    for (const q of [1.2, -1.2]) for (const w of n) {
      const dx = c.x + fx * q - o.x - o.kx - ox * w, dz = c.z + fz * q - o.z - o.kz - oz * w, D = hyp(dx, dz) || .01, pen = (o.moto ? 1.4 : 1.85) - D; if (pen <= 0) continue;
      const ux = dx / D, uz = dz / D, rel = -((fx * c.v - ox * o.v) * ux + (fz * c.v - oz * o.v) * uz); c.x += ux * pen; c.z += uz * pen;
      if (rel > .5) { o.kx -= ux * rel * .12; o.kz -= uz * rel * .12; o.v = 0; o.pause = 1.2; if (o.moto && rel > 2.2) { // 오토바이 사고: 뒤에서 와서 박은 것은 내 책임이 아니다
          const mine = Math.abs(c.v) > 2.5 && (fx * -dx + fz * -dz > -.3 || Math.abs(c.steer) > .3); o.down = 5; o.kx = -ux * Math.min(6, rel); o.kz = -uz * Math.min(6, rel); bump(rel, mine ? o : null); if (mine) startChase('오토바이 사고', 20000, 15, { force: rel > 5, hit: true }); else toast('오토바이 과실 사고예요', 'warn'); c.v *= .7; break; }
        if (rel > 2.5) bump(rel, o); c.v *= .45; }
    }
  }
  for (const p of T.peds) if (p.hop <= 0 && Math.abs(p.x - c.x) < 4 && Math.abs(p.z - c.z) < 4) { const dx = p.x - c.x, dz = p.z - c.z, f = dx * fx + dz * fz, l = dx * rx + dz * rz; if (Math.abs(f) < 2.6 && Math.abs(l) < 1.35 && a > 1.2) { p.hop = .7; p.hx = rx * Math.sign(l || 1) * 4 + fx * 3; p.hz = rz * Math.sign(l || 1) * 4 + fz * 3; c.v *= .3; G.shake = .3; SFX.bad(); p.stand = 0; impact('hit', '보행자 사고', '경찰이 출동해요'); startChase('보행자 사고', 30000, 20, { force: true, hit: true }); mood(-30, '사람 칠 뻔했잖아요!'); } }
  S.fuel = Math.max(0, S.fuel - (a * .0062 + c.gas * .035) * k.fuel * dt);
  sway(dt, rate, v0);
  if (c.brk > .85 && c.v > 9 && G.job && G.job.phase === 'ride' && !(G.roughT > 0)) { G.roughT = 4; mood(-6 * k.soft * TYPES[G.job.type].smooth, pick(TYPES[G.job.type].rough)); }
  if (Math.abs(rate * a) > 7.6 && G.job && G.job.phase === 'ride' && !(G.roughT > 0)) { G.roughT = 4; mood(-4 * k.soft * TYPES[G.job.type].smooth, '코너가 너무 급해요!'); }
  G.roughT -= dt;
  if (isFinite(c.x + c.z + c.yaw + c.v)) { G.safe = [c.x, c.z, c.yaw]; } else { const q = G.safe || [HOME.x, HOME.z, 0]; c.x = q[0]; c.z = q[1]; c.yaw = q[2]; c.v = c.yr = c.steer = 0; }
  if (!isFinite(c.pitch + c.roll + c.vp + c.vr)) c.pitch = c.roll = c.vp = c.vr = 0;
}
function bump(p, other) {
  G.shake = Math.min(.35, p * .035); if (G.bumpT > 0) return; buzz(Math.round(clamp(p * 35, 60, 400))); G.bumpT = 1.6; SFX.crash();
  G.S.hp = Math.max(0, G.S.hp - p * (other ? 1.3 : .9)); mood(-p * 1.8, '꺅! 조심 좀 하세요!');
  if (other && G.car.v > 1.5) { dirtyRecord('사고'); const m = Math.round(clamp(p * 1500, 3000, 30000) * (G.S.up.bbox ? .5 : 1) / 100) * 100; pay(m, 'fines'); toast(`접촉 사고, 합의금 ${won(m)}`, 'bad'); }
  if (G.S.hp <= 0) tow();
}
function dirtyRecord(why) { G.S.clean = 0; if (G.S.exam) failExam(`실기 중 ${why}이 있었어요.`); }
function failExam(why) { G.S.exam = null; G.S.examDay = G.S.mi * 10 + G.S.day; toast(`모범 심사 불합격. ${why} 내일 다시 볼 수 있어요`, 'bad'); SFX.bad(); }
function rideRecord(stars) { // 무사고·무위반 연속 기록과 실기 심사
  const S = G.S; S.clean = (S.clean || 0) + 1; if (!S.exam) return;
  if (stars < 4) return failExam('손님 별점이 4개보다 낮았어요.');
  if (++S.exam.n >= CAREER.exam.rides) { S.exam = null; S.lic = 1; SFX.win(); modal('모범택시 심사 합격', '<p>모범택시 자격을 땄어요. 이제 정비소에서 검은 모범택시를 살 수 있고, 요금을 45% 더 받아요.</p>', [['좋아요']]); } else toast(`모범 심사 실기 ${S.exam.n}/${CAREER.exam.rides} 통과`, 'ok');
}
function fine(m, pt, why) {
  pay(m, 'fines'); G.S.points += pt; (G.S.log = G.S.log || []).unshift({ d: `${G.S.month}/${G.S.day} ${clock()}`, why, m, pt }); G.S.log.length = Math.min(8, G.S.log.length); G.S.obey = 0; dirtyRecord('위반'); impact('fine', `벌금 ${won(m)}`, `${why}${pt ? `, 벌점 ${pt}` : ''}`); SFX.stamp(); flash('red');
  if (G.S.points >= CFG.suspendPoint / 2 && G.S.points < CFG.suspendPoint) {}
  if (G.S.points >= CFG.suspendPoint) { G.S.points = 0; lostDay(1, '면허정지', '벌점 40점이 쌓여 면허가 하루 정지됐어요. 단속 카메라가 있는 교차로와 제한속도 표지를 살펴보세요.'); }
}
// 신호를 지키고 지나가면 쌓이고, 연속으로 지키면 벌점이 줄어든다
function obey() { const S = G.S; S.obey = (S.obey || 0) + 1; if (S.obey % CFG.obeyGoal) return; if (S.points > 0) { S.points = Math.max(0, S.points - 5); toast(`신호 ${CFG.obeyGoal}번 연속 준수, 벌점 5점 감면`, 'ok', 'pts'); } else { S.money += 3000; toast(`신호 ${CFG.obeyGoal}번 연속 준수, 안전운전 보너스 3,000원`, 'ok', 'pts'); } SFX.coin(); }
function violate(cam, why, m, pt, line) { mood(-10, line); G.S.obey = 0; { const T0 = G.S.today, k = Math.min(3, T0.sv || 0); T0.sv = (T0.sv || 0) + 1; if (k) { m += CFG.signalRepeat * k; why += ` ${k + 1}회째`; } } if (cam) { SFX.flash(); flash('cam'); } impact('sig', why, cam ? '단속 카메라에 찍혔어요' : ''); if (!startChase(why, m, pt, { force: true, cam })) toast(`${why}! 이번엔 안 걸렸어요`, 'warn'); }
function rules(dt) {
  const c = G.car, S = G.S, L = locate(c.x, c.z); if (!L) { if (alleyAt(c.x, c.z, 1)) { G.at = G.eg = G.inNode = G.camPrev = null; G.slowV = 99; G.wrong = 0; G.limit = 30; } return; }
  G.at = L; const inside = L.node && Math.abs(c.x - COLS[L.c]) < RW && Math.abs(c.z - ROWS[L.r]) < RW;
  if (inside && !G.inNode) { const d = heading(); G.inNode = { c: L.c, r: L.r, d, sg: c.v > .5 ? signal(L.c, L.r, d) : 'g', slow: G.slowV }; G.eg = null; }
  else if (!inside && G.inNode) {
    const n = G.inNode, dx = c.x - COLS[n.c], dz = c.z - ROWS[n.r], out = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0), rel = (out - n.d + 4) % 4, sg = n.sg; G.inNode = null; G.slowV = 99;
    if (isSignal(n.c, n.r) && c.v > 0) { const sv = G.S.today.sv;
      const cam = SIGCAM.has(n.c + ',' + n.r);
      if (rel === 0 && (sg === 'r' || sg === 'l')) violate(cam, '신호위반', CFG.signalFine, CFG.signalPoint, '방금 빨간불 아니었어요?');
      else if (rel === 3 && (sg === 'r' || sg === 'g')) violate(cam, '좌회전 신호위반', CFG.signalFine, CFG.signalPoint, '화살표 신호에 돌아야죠!');
      else if (rel === 1 && (sg === 'r' || sg === 'l') && n.slow > 1.4) violate(cam, '우회전 일시정지 위반', 8000, 5, '빨간불엔 한 번 멈추고 우회전이에요.');
      else if (rel === 2 && !(hasU(n.c, n.r, n.d) && (sg === 'l' || sg === 'y'))) violate(cam, '유턴 위반', CFG.signalFine, CFG.signalPoint, '여기서 유턴해도 돼요?');
      if (G.S.today.sv === sv) obey();
    }
  }
  if (!L.node) { // 도로 위 유턴과 일시정지 확인
    const h = heading(); if (!G.eg || G.eg.key !== L.key) { G.eg = { key: L.key, d: h, x: null }; G.slowV = 99; }
    const e = G.eg, Q = DIRS[(e.d + 1) % 4], F = DIRS[e.d], lat = L.type === 'h' ? (c.z - ROWS[L.r]) * Q[1] : (c.x - COLS[L.c]) * Q[0], n = e.d === 1 || e.d === 2 ? L.b : L.a, rem = (COLS[n[0]] - c.x) * F[0] + (ROWS[n[1]] - c.z) * F[1];
    if (rem < RW + 16) G.slowV = Math.min(G.slowV, Math.abs(c.v));
    if ((e.d % 2 === 1) === (L.type === 'h')) {
      if (lat > 0) e.x = null; else if (lat < -.3 && !e.x) e.x = { sg: signal(n[0], n[1], e.d), zone: hasU(n[0], n[1], e.d) && rem > RW && rem < UZ[1] + 3 };
      if (e.x && Math.abs(angDiff(c.yaw - yawOf(e.d) - Math.PI)) < .5) { const x = e.x; G.eg = { key: L.key, d: (e.d + 2) % 4, x: null }; G.slowV = 99; G.wrong = 0; if (!x.zone) violate(false, '불법 유턴', CFG.signalFine, CFG.signalPoint, '여기 유턴 금지예요!'); else if (x.sg === 'g' || x.sg === 'r') violate(SIGCAM.has(n[0] + ',' + n[1]), '유턴 신호위반', CFG.signalFine, CFG.signalPoint, '유턴은 좌회전 신호에 해야죠.'); }
    } else if (Math.abs(angDiff(c.yaw - yawOf(h))) < .3) G.eg = null;
  }
  if (!L.node) {
    const lim = limitOf(L.key); if (lim === 30 && G.limit !== 30) { toast('어린이보호구역, 시속 30', 'warn', 'zone'); SFX.beep(); } G.limit = lim; const m = L.s - L.len / 2, P = G.camPrev;
    if (SPEEDCAM.has(L.key)) {
      if (P && P.k === L.key && P.m * m <= 0 && P.m !== m) { const over = Math.abs(c.v) * CFG.kmh - G.limit; if (over > 3) { SFX.flash(); flash('cam'); const z = G.limit === 30 ? 2 : 1, [, m1, p1] = CFG.speedTiers.find(t => over <= t[0]); mood(-8, '방금 카메라에 찍혔어요!'); fine(m1 * z, Math.min(40, p1 * z), `${z === 2 ? '보호구역 ' : ''}과속 ${Math.round(Math.abs(c.v) * CFG.kmh)}km/h, 제한 ${G.limit}`); } }
      const d = heading(), ahead = L.type === 'h' ? (d === 1 ? -m : m) : (d === 2 ? -m : m);
      if (S.up.nav >= 2 && ahead > 0 && ahead < 48 && Math.abs(c.v) * CFG.kmh > G.limit && !(G.beepT > 0)) { G.beepT = 1.2; SFX.beep(); toast(`단속 카메라, 제한속도 ${G.limit}`, 'warn', 'cam'); }
    }
    if (Math.abs(c.v) * CFG.kmh > lim + 20 && !(G.spdT > 0) && !G.chase) { G.spdT = 1; { const t = CFG.speedTiers.find(t => Math.abs(c.v) * CFG.kmh - lim <= t[0]), z = lim === 30 ? 2 : 1; if (startChase(z === 2 ? '보호구역 과속' : '과속', t[1] * z, Math.min(40, t[2] * z), { see: 60 })) G.spdT = 12; } }
    G.camPrev = { k: L.key, m };
    const o = L.type === 'h' ? c.z - ROWS[L.r] : c.x - COLS[L.c], F = L.type === 'h' ? -Math.sin(c.yaw) : Math.cos(c.yaw);
    if (o * F < -1.2 && c.v > 4 && Math.abs(F) > .8) { if ((G.wrong = (G.wrong || 0) + dt) > 1.3) { G.wrong = -4; startChase('역주행', 20000, 15); toast('역주행 중! 오른쪽 차로로 돌아가세요', 'bad'); SFX.bad(); mood(-5, '기사님, 반대편이에요!'); } } else if (!(G.wrong < 0)) G.wrong = 0; if (G.wrong < 0) G.wrong += dt;
  }
}

// ---- 손님 ----
const pickType = () => weighted(Object.entries(TYPES).map(([k, t]) => [k, (hour() >= 20.5 || hour() < 4) && t.night ? t.night : t.w]).filter(e => e[1]));
function pickDest(x, z, long) { let best = null; for (let i = 0; i < 12; i++) { const p = pick(PLACES), D = Math.abs(p.x - x) + Math.abs(p.z - z); if (D < (long ? 560 : 260)) continue; if (long || D < 640 || i > 9) return p; best = p; } return best || PLACES.find(p => hyp(p.x - x, p.z - z) > 160); }
function newCust(o) { const c = { type: pickType(), wait: rand(50, 95), ph: rand(9), ...o }; if (!c.g) { c.g = makeChar(TYPES[c.type].look); G.scene.add(c.g); } c.g.position.set(c.px, .15, c.pz); c.g.rotation.y = Math.atan2(c.R[0], c.R[1]); c.tag = labelSprite(TYPES[c.type].n + (c.call ? ' 콜' : ''), hex(PCOL[c.type]), '#fff', 1.1); c.tag.position.set(c.px, 3, c.pz); G.scene.add(c.tag); return c; }
function dropCust(c) { G.scene.remove(c.g); freeSprite(c.tag); c.tag = null; G.hail = G.hail.filter(h => h !== c); }
function spawnHailer(r0 = 70, r1 = 240) {
  const c = G.car; let e = null; const hs = HOT.filter(h => { const D = hyp(h.x - c.x, h.z - c.z); return D > 45 && D < 260 && Math.random() < hotLevel(h); });
  if (hs.length && Math.random() < .55) { const h = G.surge && hs.includes(G.surge.h) ? G.surge.h : pick(hs), d = Math.random() < .6 ? h.p.dir : (h.p.dir + 2) % 4, u = rand(-38, 38); e = { d, x: h.x + h.a[0] * u, z: h.z + h.a[1] * u }; }
  else { e = edgesNear(c.x, c.z, r0, r1); if (!e || (e.d % 2 === 0 && Math.min(e.r, neighbor(e.c, e.r, e.d)[1]) === 4)) return; }
  const R = DIRS[(e.d + 1) % 4], x = e.x + R[0] * 5, z = e.z + R[1] * 5; if ([...G.hail, ...SERVICES].some(h => hyp(h.x - x, h.z - z) < 14)) return;
  G.hail.push(newCust({ x, z, px: e.x + R[0] * (RW + 1), pz: e.z + R[1] * (RW + 1), R, dir: e.d }));
}
function updateHail(dt) {
  const S = G.S, want = (hour() > 7 && hour() < 10) || (hour() > 17 && hour() < 23) ? 8 : 6;
  if (G.hail.length < want + (S.weather ? 2 : 0) && Math.random() < dt * .8) spawnHailer();
  for (const c of [...G.hail]) {
    const D = hyp(c.x - G.car.x, c.z - G.car.z); c.wait -= dt; c.ph += dt; waveAnim(c.g, c.ph); c.g.position.y = .15 + Math.abs(Math.sin(c.ph * 4)) * .08; c.tag.position.y = 2.6 + Math.sin(c.ph * 3) * .12; c.tag.visible = D < 130;
    if (D > 330 || (c.wait < 0 && D > 40)) { dropCust(c); continue; }
    if (!G.job && D < 8.5 && Math.abs(G.car.v) < .7) { G.hail = G.hail.filter(h => h !== c); startBoard(c, false); continue; }
    if (D > 14) for (const o of T.cars) if (o.rival && !(o.fare > 0) && !o.turn && o.d === c.dir && hyp(o.x - c.x, o.z - c.z) < 7) { // 동료가 채간다
      o.fare = 45; o.pause = 2.4; o.rival.bonus += 6000; dropCust(c); if (D < 110) { toast(`${o.rival.n}가 손님을 먼저 태웠어요`, 'warn'); SFX.bad(); } break;
    }
  }
  for (const o of T.cars) if (o.fare > 0) o.fare -= dt;
}
function startBoard(c, call, disc) {
  freeSprite(c.tag); c.tag = null; unwave(c.g); if (!c.dest) c.dest = pickDest(c.x, c.z);
  G.job = { ...(call ? G.job : {}), phase: 'board', cust: c, type: c.type, dest: c.dest, disc, t: 0, call }; G.guide = false; if (!call) { G.route = null; setBeacon(null); } clearOffer(); G.input.gas = 0; const hs = HOT.find(h => hyp(h.x - c.x, h.z - c.z) < 70); G.job.hot = !!hs; G.job.surge = G.surge && hs === G.surge.h; if (G.job.surge) toast('특수 요금 1.5배', 'ok'); hud(true);
}
function walkTo(c, x, z, dt, sp = 3.2) { const p = c.g.position, dx = x - p.x, dz = z - p.z, L = hyp(dx, dz); if (L > .1) { const m = Math.min(L, sp * dt); p.x += dx / L * m; p.z += dz / L * m; c.g.rotation.y = Math.atan2(-dx, -dz); c.ph += m * 5; walkAnim(c.g, c.ph); } return L < .25; }
const doorPos = () => { const c = G.car, r = [Math.cos(c.yaw), -Math.sin(c.yaw)], b = [Math.sin(c.yaw), Math.cos(c.yaw)]; return [c.x + r[0] * 1.35 + b[0] * .9, c.z + r[1] * 1.35 + b[1] * .9]; };
const SEATY = -.2;
function updateJob(dt) {
  const J = G.job, c = G.car; if (!J) return; J.t += dt; const cu = J.cust, ty = TYPES[J.type];
  if (J.phase === 'pickup') {
    cu.ph += dt; waveAnim(cu.g, cu.ph); cu.tag.position.y = 2.6 + Math.sin(cu.ph * 3) * .12; J.left -= dt;
    if (J.left <= 0) { toast('기다리던 손님이 콜을 취소했어요', 'bad'); SFX.bad(); dropCust(cu); endJob(); return; }
    if (hyp(cu.x - c.x, cu.z - c.z) < 9 && Math.abs(c.v) < .7) startBoard(cu, true);
  } else if (J.phase === 'board') {
    c.v *= Math.exp(-6 * dt); const [x, z] = doorPos();
    if (walkTo(cu, x, z, dt) || J.t > 4) {
      SFX.door(); const g = cu.g; G.scene.remove(g); C.inner.add(g); g.position.set(.42, SEATY, 1.28); g.rotation.set(0, 0, 0); g.scale.setScalar(.82); g.userData.legs.forEach(l => l.visible = false);
      const r = findRoute(c.x, c.z, heading(), J.dest), len = r ? r.len : 300;
      Object.assign(J, { phase: 'ride', t: 0, est: len, run: 0, limit: 60 + len / 3.4, sat: clamp(76 + spec().comfort * .4 + (G.S.deco.flower ? 3 : 0) + (J.disc ? 4 : 0) + (G.S.fresh > 0 ? 8 : 0) - (G.S.dirty ? 24 : 0), 0, 100), talkAt: Math.random() < .7 ? rand(.25, .5) * len / 8 : -1 }); G.routeT = 0;
      if (G.S.fresh > 0) G.S.fresh--; if (J.type === 'drunk') { J.evAt = Math.random() < .7 ? rand(8, Math.max(12, len / 14)) : 1e9; J.talkAt = -1; }
      say(G.S.dirty ? '윽, 이게 무슨 냄새예요?' : pick(ty.hi)); toast(`${J.dest.n}까지 가주세요`, 'ok'); setBeacon(J.dest);
    }
  } else if (J.phase === 'ride') {
    J.run += Math.abs(c.v) * dt; J.fare = Math.round(fareOf(Math.min(J.run, J.est * 1.3), J.disc) * (J.surge ? 1.5 : 1) / 100) * 100; if (J.type === 'drunk') { drunkRide(J, dt); if (G.job !== J || J.phase !== 'ride') return; }
    if (J.t > J.limit) { J.sat = Math.max(0, J.sat - .45 * ty.hurry * dt); if (!J.late) { J.late = true; say(ty.hurry > 1 ? '늦었어요, 어떡해!' : '생각보다 오래 걸리네요.'); } }
    if (J.talkAt > 0 && J.t > J.talkAt) { J.talkAt = -1; const q = pick(TALKS); say(q.q, 9); choose(q.a, i => { const ok = i === q.good; mood(ok ? 8 : -4, ok ? pick(['좋아요!', '기사님 센스 최고!', '고마워요.']) : pick(['아... 네.', '그렇군요...'])); }, 9); }
    cu.g.position.y = SEATY + Math.sin(G.time * 9) * .004 * Math.abs(c.v) * .3; cu.g.rotation.z = -c.roll * 3 + (J.type === 'drunk' ? Math.sin(G.time * (J.ev && J.ev.k === 'rage' ? 9 : 1.6)) * (J.ev ? .3 : .14) : 0);
    if (hyp(J.dest.x - c.x, J.dest.z - c.z) < 9.5 && Math.abs(c.v) < .7) finishRide();
  } else if (J.phase === 'leave') { const p = J.dest, ok = walkTo(cu, p.px, p.pz, dt); c.v *= Math.exp(-5 * dt); if (ok || J.t > 2.5) { G.fx.push({ c: cu, t: 6, d: p.dir }); endJob(); } }
}
// 취객 돌발 상황
function drunkRide(J, dt) {
  const c = G.car, S = G.S;
  if (!J.ev && J.t > J.evAt) {
    J.evAt = 1e9; const k = Math.random() < .55 ? 'puke' : 'rage'; J.ev = { k, t: k === 'puke' ? 11 : 16, max: k === 'puke' ? 11 : 16 }; SFX.bad();
    if (k === 'puke') say('욱... 자, 잠깐만요... 세워주세요...', 6);
    else { say('야! 너 지금 길 돌아가는 거지! 내려! 내리라고!', 9); choose(['노래 틀고 달래기', '차 세우고 진정시키기', '112에 신고하기'], i => {
      if (!J.ev) return; if (i === 0) { if (Math.random() < .5) { J.ev = null; say('어... 이 노래 내가 좋아하는 건데... 헤헤.'); toast('취객이 진정했어요', 'ok'); } else { say('노래 끄라고! 어디서 이런 걸!'); J.ev.t += 4; } }
      if (i === 1) { J.ev.stop = true; toast('길가에 멈추면 진정시킬 수 있어요', 'warn'); }
      if (i === 2) police(J);
    }, 14); }
  }
  const e = J.ev; G.shove = e && e.k === 'rage' && Math.abs(c.v) > 2 ? .4 : 0; if (!e) return; e.t -= dt;
  if (e.k === 'puke') {
    if (Math.abs(c.v) < .7) { J.ev = null; J.sat = Math.min(100, J.sat + 10); SFX.puke(); say('우웨엑... 후, 살았다. 고맙습니다아.'); toast('제때 세워서 차는 멀쩡해요', 'ok'); }
    else if (e.t <= 0) { J.ev = null; SFX.puke(); if (S.items.bag > 0) { S.items.bag--; toast('구토 봉투로 막았어요', 'ok'); say('봉투... 감사합니다...'); } else { S.dirty = 1; dressCockpit(S); G.shake = .3; const m = S.up.bbox ? 20000 : 8000; S.money += m; toast(`뒷좌석에 토했어요! 합의금 ${won(m)}. 청소가 필요해요`, 'bad'); say('우웨에엑... 죄송합니다...'); } }
  } else {
    if (Math.abs(c.v) > 2) G.shake = Math.max(G.shake, .12);
    if (e.stop && Math.abs(c.v) < .7) { J.ev = null; clearChoice(); say('...죄송합니다. 제가 좀 취했네요.'); toast('취객이 진정했어요', 'ok'); }
    else if (e.t <= 0) { J.ev = null; clearChoice(); S.hp = Math.max(5, S.hp - 6); say('흥, 알아서 해!'); toast('난동으로 차 내부가 부서졌어요', 'bad'); }
  }
}
function police(J) { J.ev = null; G.shove = 0; const S = G.S, m = J.fare || CFG.baseFare, cut = Math.round(m * co().cut / 100) * 100; S.money += m - cut; S.today.cut = (S.today.cut || 0) + cut; S.rev += m; S.today.rev += m; S.T += 15; unseat(J); toast(`경찰이 취객을 데려갔어요. 요금 ${won(m)}만 받았어요`, 'ok'); G.scene.remove(J.cust.g); SFX.siren(); endJob(); save(); }
function unseat(J) { const g = J.cust.g; C.inner.remove(g); G.scene.add(g); g.userData.legs.forEach(l => l.visible = true); g.scale.setScalar(1); const d = doorPos(); g.position.set(d[0], .1, d[1]); }
function finishRide() {
  const J = G.job, S = G.S, ty = TYPES[J.type]; G.shove = 0; if (!J.late) J.sat = Math.min(100, J.sat + 12);
  const stars = J.sat >= 88 ? 5 : J.sat >= 70 ? 4 : J.sat >= 48 ? 3 : J.sat >= 28 ? 2 : 1; S.combo = stars >= 4 ? (S.combo || 0) + 1 : 0; const cb = Math.min(5, Math.max(0, S.combo - 1));
  let tip = J.sat >= 70 ? J.fare * .1 * ty.tip * [1, 1.2, 1.5][S.up.seat] * (stars === 5 ? 2 : 1) * (1 + cb * .2) : 0; tip = Math.round(tip / 100) * 100;
  let extra = cb ? `연속 친절 ${S.combo}회, 팁 ${cb * 20}% 추가` : '', bad = false, fare = J.fare;
  if (J.type === 'drunk' && Math.random() < .14) { if (S.up.bbox) extra = '도망가려던 손님을 블랙박스로 잡았어요'; else { fare = tip = 0; extra = '취객이 요금을 안 내고 도망갔어요. 블랙박스가 있으면 받을 수 있어요'; bad = true; } }
  const sum = fare + tip, cut = Math.round(fare * co().cut / 100) * 100; if (cut) extra = [extra, `${co().n} 몫 -${won(cut)}`].filter(Boolean).join('<br>'); S.money += sum - cut; S.today.cut = (S.today.cut || 0) + cut; S.rev += sum; S.today.rev += sum; S.today.tips += tip; S.today.trips++; S.trips++; S.rs += stars; S.rn++;
  rideRecord(stars); prog('trip'); if (stars === 5) prog('five'); if (J.hot) prog('hot'); if (J.call) prog('call'); if (J.type === 'drunk' && !bad && !S.dirty) prog('drunk'); if (J.tout) prog('tout');
  unseat(J); SFX.door(); bad ? SFX.bad() : SFX.coin(); receipt(fare, tip, stars, stars >= 4 ? pick(ty.bye) : stars === 3 ? '네, 수고하세요.' : '다신 안 탈래요.', extra, bad); clearChoice(); J.phase = 'leave'; J.t = 0; setBeacon(null); G.route = null; G.callT = rand(5, 10); save();
}
function endJob() { G.job = null; G.shove = 0; G.route = null; setBeacon(null); clearChoice(); hud(true); }
function mood(d, line) { const J = G.job; if (!J || J.phase !== 'ride') return; J.sat = clamp(J.sat + d, 0, 100); if (line) say(line); if (d < 0) SFX.tap(); }
function cancelJob() { const J = G.job; if (!J || J.phase !== 'pickup') return; dropCust(J.cust); G.S.rs += 1; G.S.rn++; toast('콜을 취소해서 별점 1점을 받았어요', 'bad'); endJob(); }

// ---- 콜 ----
function updateCalls(dt) {
  const S = G.S;
  if (G.offer) { const o = G.offer; o.t += dt; if (o.rt && o.t > o.rt) { o.rival.bonus += 5000; SFX.bad(); clearOffer(); } else if (o.t > o.ttl) clearOffer(); else drawOffer(); return; }
  if (G.chase || G.job && !(G.job.phase === 'leave')) return; if ((G.callT -= dt) > 0) return; G.callT = rand(7, 14) * [1, .65, .5][S.up.call] * co().call;
  const near = PLACES.filter(p => { const D = hyp(p.x - G.car.x, p.z - G.car.z); return D > 30 && D < 270; }); if (!near.length) return;
  const from = pick(near), dest = pickDest(from.x, from.z, S.up.call >= 2 && Math.random() < .6), r = findRoute(from.x, from.z, from.dir, dest), to = findRoute(G.car.x, G.car.z, heading(), from); if (!r || !to) return;
  const type = pickType(), ttl = [8, 11, 13][S.up.call];
  G.offer = { type, from, dest, dist: r.len, to: to.len, fare: fareOf(r.len), t: 0, ttl, rt: Math.random() < co().steal ? rand(3.2, ttl) : 0, rival: pick(S.rivals) }; SFX.call(); drawOffer(true);
}
function acceptOffer() {
  const o = G.offer; if (!o || G.job || G.chase) return; const p = o.from; clearOffer();
  const c = newCust({ type: o.type, dest: o.dest, x: p.x, z: p.z, px: p.px, pz: p.pz, R: p.R, dir: p.dir, call: true });
  G.job = { phase: 'pickup', cust: c, type: o.type, dest: o.dest, left: 55 + o.to / 3.6, t: 0, call: true }; G.guide = false; G.routeT = 0; setBeacon(p); SFX.coin(); hud(true);
}
// ---- 호객 ----
function nearPed() { if (G.job || G.chase || Math.abs(G.car.v) > 3 || !crowdHere()) return null; // 인도에 사람이 몰린 곳에서만
  let b = null, bd = 15; for (const p of T.peds) { if (p.cool > 0 || p.cross || p.hop > 0 || p.x > 9e5) continue; const D = hyp(p.x - G.car.x, p.z - G.car.z); if (D < bd) { bd = D; b = p; } } return b; }
function tout() {
  const p = nearPed(); if (!p || G.choice) return; SFX.tap(); p.talk = true; G.car.v *= .3; p.yaw = Math.atan2(-(G.car.x - p.x), -(G.car.z - p.z)); p.stand = 0; say(`(${p.drunk ? '비틀거리며 ' : ''}${p.mood.hint})`, 12, p.drunk ? '취객' : '보행자');
  choose(PITCHES, i => {
    p.talk = false; if (G.job) return; const best = i === p.mood.best, ok = Math.random() < (best ? .92 : i === 3 ? .6 : .22);
    if (!ok) { p.cool = 60; G.S.today.fails++; say(pick(['괜찮아요, 걸어갈게요.', '지하철 탈 거예요.', '바빠요!']), 3, '보행자'); SFX.bad(); if (G.S.today.fails === 3) { G.S.points += 5; toast('호객 민원 접수, 벌점 5', 'bad'); } return; }
    const R = Math.abs(p.x - G.car.x) > Math.abs(p.z - G.car.z) ? [Math.sign(p.x - G.car.x), 0] : [0, Math.sign(p.z - G.car.z)];
    const type = p.drunk ? 'drunk' : weighted(Object.entries(TYPES).filter(([k]) => k !== 'celeb' && k !== 'drunk').map(([k, t]) => [k, t.w])), g = makeChar(type), c = { type, g, ph: 0, x: p.x, z: p.z, px: p.x, pz: p.z, R, tag: null };
    g.position.set(p.x, .15, p.z); G.scene.add(g); p.x = 1e6; say('그래요, 타고 갈게요!', 3, '보행자'); startBoard(c, false, i === 3); G.job.tout = true;
  }, 12, () => { p.talk = false; p.cool = 20; });
}

// ---- 생활 ----
function life(dt) {
  const S = G.S; S.T += dt * CFG.minPerSec; S.fatigue += dt * CFG.minPerSec / 60 * CFG.fatiguePerHour * (hour() >= 22 || hour() < 5 ? 1.5 : 1);
  G.bumpT -= dt; G.beepT -= dt; G.spdT -= dt;
  if (S.fatigue > 70 && !(G.yawnT > 0)) { G.yawnT = rand(5, 9) * (S.fatigue > 85 ? .5 : 1); G.blink = 1; if (S.fatigue < 74) toast('졸려요. 집에서 쉬거나 식사를 하세요', 'warn'); } G.yawnT -= dt; G.blink = Math.max(0, G.blink - dt * .9);
  if (S.fatigue >= 100) { pay(CFG.hospital, 'fines'); S.fatigue = 25; return lostDay(2, '과로로 쓰러졌어요', `병원비 ${won(CFG.hospital)}을 내고 2일 동안 쉬었어요. 피로가 70을 넘으면 집으로 돌아가세요.`); }
  if (S.fuel <= 0 && Math.abs(G.car.v) < .3 && !G.rescued) { G.rescued = true; pay(CFG.rescue, 'cost'); S.fuel = 30; toast(`연료가 떨어져 긴급출동을 불렀어요. ${won(CFG.rescue)}`, 'bad'); } if (S.fuel > 5) G.rescued = false;
  if (S.fuel < 15 && !G.fuelWarn) { G.fuelWarn = true; toast('연료가 부족해요. 주유소로 가세요', 'warn'); } if (S.fuel > 20) G.fuelWarn = false;
  if (G.surge) { if ((G.surge.t -= dt) <= 0) { G.surge = null; } } else if ((G.surgeT = (G.surgeT === undefined ? 35 : G.surgeT) - dt) <= 0) { // 지역 특수
    G.surgeT = rand(70, 120); const hs = HOT.filter(h => hotLevel(h) > .4 && hyp(h.x - G.car.x, h.z - G.car.z) < 700); if (hs.length) { const h = pick(hs); G.surge = { h, t: 90, why: pick(SURGE_WHY[hour() >= 18 || hour() < 5 ? 'night' : 'day']) }; toast(`${h.n} ${G.surge.why}! 잠시 요금 1.5배`, 'warn'); SFX.call(); } }
  { const h = HOT.find(h => hyp(h.x - G.car.x, h.z - G.car.z) < 55); if (h && G.hotIn !== h && !G.job && hotLevel(h) > .4)  G.hotIn = h || null; }
  if (S.money < CFG.bankrupt) return gameOver('파산', '빚이 20만 원을 넘어 더는 택시를 몰 수 없게 됐어요.');
  if (S.T >= 1740 && !G.over) { toast('해가 뜨기 전에 집으로 돌아왔어요', 'warn'); goHome(); }
}
function clearStreet() { D.cruise = D.sig = 0; chaseOff(); G.shove = 0; G.surge = null; G.surgeT = 35; G.guide = false; G.S.gearR = 0; if (G.job) { if (G.job.cust.g.parent) G.job.cust.g.parent.remove(G.job.cust.g); freeSprite(G.job.cust.tag); } for (const c of [...G.hail]) dropCust(c); for (const f of G.fx) G.scene.remove(f.c.g); G.fx = []; G.job = null; clearOffer(); clearChoice(); G.route = null; setBeacon(null); say(''); }
function tow() { pay(CFG.tow, 'fines'); G.S.hp = 60; toast('차가 멈춰 견인됐어요', 'bad'); goHome(`차량이 크게 부서져 견인됐어요. 견인·수리비 ${won(CFG.tow)}.`); }
function startShift() { G.mode = 'drive'; clearStreet(); placeCar(HOME); resetActors(); dressCockpit(G.S); for (let i = 0; i < 4; i++) spawnHailer(40, 200); G.callT = 5; resetInput(); showMode(); if (G.S.tut !== 2) { G.S.tut = 2; tutorial(); } save(); }
function enterHome() { G.mode = 'home'; resetInput(); const n = hour() > 18.5 || hour() < 6; dressHome(G.S, n); setMyLook(G.S); H.me.position.set(n ? 2.8 : -1.5, 0, n ? 1.1 : -.4); H.goal = null; showMode(); }
function goHome(note) { clearStreet(); enterHome(); dayReport(note); save(); }
function lostDay(n, title, text) { clearStreet(); for (let i = 0; i < n && !G.over; i++) nextDay(); G.S.T = 420; if (G.over) return; enterHome(); modal(title, `<p>${text}</p>`, [['확인']], true); save(); }
function sleep() { // 낮에는 저녁까지, 밤에는 아침이나 저녁까지
  const T = G.S.T, am = clamp(31 - T / 60, 3, 11), pm = T < 1000 ? (1080 - T) / 60 : clamp(42 - T / 60, 3, 12);
  modal('얼마나 잘까요?', `<p>낮에는 콜과 관광객이 많고, 밤에는 요금이 30% 비싸고 번화가가 붐비지만 취객이 탈 수 있어요.</p>`, T < 1000 ? [['저녁 6시까지, 야간 근무', () => rest(pm, 1080, false)], ['그만두기']] : [['아침 7시까지, 주간 근무', () => rest(am, 420, true)], ['저녁 6시까지, 야간 근무', () => rest(pm, 1080, true)], ['그만두기']]);
}
function rest(h, T, next) {
  const S = G.S, com = comfort(), before = S.fatigue; S.fatigue = Math.max(0, S.fatigue - h * 8.5 - com); SFX.sleep(); const base = dayPay(); if (next) nextDay(); S.T = T; if (G.over) return;
  fade(() => { enterHome(); modal(T === 420 ? '좋은 아침이에요' : '야간 근무를 준비해요', `<p>${h.toFixed(1)}시간 자고 피로가 ${Math.round(before)}에서 ${Math.round(S.fatigue)}로 줄었어요.${com ? ` 집 덕분에 ${com}만큼 더 쉬었어요.` : ''}</p><p>날씨: ${weatherName()}.${next ? ` 월세와 생활비 ${won(CFG.dailyCost)}이 나갔어요.${co().daily ? ` 차량 할부 ${won(co().daily)}도 나갔어요.` : ''}${co().base ? base ? ` 기본급 ${won(base)}이 들어왔어요.` : ' 어제 2명을 못 태워 기본급이 없어요.' : ''}` : ''}</p><p>오늘의 목표: ${S.today.ms.map(m => `${m.n} ${m.goal}번 (${won(m.rw)})`).join(', ')}</p>`, [['시작']]); save(); });
}
const comfort = () => HOMES[G.S.home].comfort + (G.S.furn.bed3 ? FURN.bed3.comfort : G.S.furn.bed2 ? FURN.bed2.comfort : 0) + Object.keys(G.S.furn).filter(k => !k.startsWith('bed')).reduce((s, k) => s + FURN[k].comfort, 0);
const weatherName = () => G.S.weather ? (G.S.month <= 2 || G.S.month === 12 ? '눈' : '비') : '맑음';
const dayPay = () => G.S.today.trips >= 2 ? co().base : 0; // 법인 기본급은 하루 2명부터
function nextDay() { G.S.points = Math.max(0, (G.S.points || 0) - 5);
  const S = G.S; for (const r of S.rivals) { r.done += r.plan + r.bonus; r.bonus = 0; r.plan = 0; } S.money += dayPay() - co().daily - CFG.dailyCost; S.today = newToday(); S.drinks = 0; S.ate = -999; S.day++; S.weather = Math.random() < .3 ? 1 : 0; S.T = 0;
  if (S.day > CFG.daysPerMonth) monthEnd(); planRivals(S);
}
function monthEnd() {
  const S = G.S, R = ranking(), me = R.findIndex(e => e.me), m = S.month; let txt, prize = CFG.prizes[me] || 0; S.money += prize;
  if (me === 0) { S.trophies.push(m); if (S.warn) S.warn--; txt = `이달의 우수사원으로 뽑혔어요! 포상금 ${won(prize)}, 액자가 집 벽에 걸렸어요.`; } else if (me <= 2) txt = `${me + 1}위로 포상금 ${won(prize)}을 받았어요.`; else if (me >= 6 && S.co === 'own') txt = `${me + 1}위로 마쳤어요. 개인택시라 경고는 없어요.`; else if (me >= 6) { S.warn++; txt = `${me + 1}위. 회사에서 경고를 받았어요 (${S.warn}/2). 두 번이면 해고예요.`; } else txt = `${me + 1}위로 한 달을 마쳤어요. 3위 안에 들면 포상금이 나와요.`;
  ceremony(m, R, txt, me === 0); if (S.warn >= 2) return gameOver('해고', '경고가 두 번 쌓여 회사를 떠나게 됐어요.');
  S.month = m % 12 + 1; S.mi++; S.day = 1; S.rev = S.rs = S.rn = 0; S.points = Math.max(0, S.points - 20); for (const r of S.rivals) r.done = 0;
}
function gameOver(t, d) { G.over = true; clearStreet(); const S = G.S; modal(t, `<p>${d}</p><p>총 운행 ${S.trips}회, 우수사원 ${S.trophies.length}번</p>`, [['처음부터 다시', () => { G.over = false; setup(); }]], true); try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ } }
function rebind() { T.cars.filter(c => c.rival).forEach((c, i) => c.rival = G.S.rivals[i]); }
function newGame(c = 'corp', car = 'old') { const S = G.S = freshState(), k = COMPANIES[c]; S.co = c; S.car = car; S.cars = { [car]: 1 }; S.money = k.money; Object.assign(S.up, k.up); rebind(); startShift(); }
function interact() {
  const s = G.prompt; if (!s) return; SFX.tap();
  if (s.svc === 'home') return G.job ? toast('손님을 먼저 모셔다드리세요', 'warn') : fade(() => goHome());
  if (s.svc === 'garage' || s.svc === 'store') return openShop(s.svc);
  if (s.svc === 'fuel') { const need = 100 - G.S.fuel, m = Math.round(need * 130 * (G.S.car === 'ev' ? .6 : 1) * co().fuel / 100) * 100; if (need < 3) return toast('이미 가득 차 있어요', 'warn'); pay(m, 'cost'); if (G.S.dirty) { pay(8000, 'cost'); G.S.dirty = 0; dressCockpit(G.S); toast('실내 세차도 했어요. 8,000원', 'ok'); } G.S.fuel = 100; G.S.T += 8; if (G.guide) endGuide(); SFX.coin(); toast(`가득 채웠어요. ${won(m)}`, 'ok'); }
  if (s.svc === 'food') { if (G.S.T - G.S.ate < 240) return toast('아직 배가 불러요', 'warn'); pay(8000, 'cost'); G.S.ate = G.S.T; G.S.T += 30; G.S.fatigue = Math.max(0, G.S.fatigue - 18); SFX.coin(); toast('든든한 국밥 한 그릇! 피로 18 감소', 'ok'); }
}

// ---- 매 프레임 ----
// 가까운 시설 길안내
function guideTo(k) { if (G.job) return toast('손님을 모신 뒤에 이용하세요', 'warn'); const s = SERVICES.filter(s => s.svc === k).map(s => { const r = findRoute(G.car.x, G.car.z, heading(), s); return [s, r ? r.len : 1e9]; }).sort((a, b) => a[1] - b[1])[0][0]; G.guide = true; G.routeT = 0; setBeacon(s); toast(`${s.n}까지 안내할게요`, 'ok'); }
function endGuide() { G.guide = false; G.route = null; setBeacon(null); }
function resetInput() { D.drag = null; D.look = D.lookTo = 0; G.look = 0; G.shake = 0; Object.assign(G.input, { l: 0, r: 0, gas: 0, brake: 0, pad: null }); G.car.v = 0; }
function setBeacon(p) { G.beaconAt = p; if (G.beacon) { G.beacon.visible = !!p; if (p) G.beacon.position.set(p.x, 0, p.z); } }
function routeTick(dt) {
  const t = G.beaconAt; if (!t) { G.route = null; return; } if ((G.routeT -= dt) > 0) return; G.routeT = .5;
  const r = findRoute(G.car.x, G.car.z, heading(), t); if (r) { G.route = r; const P = r.pts, dir = (a, b) => Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? (b[0] > a[0] ? 1 : 3) : (b[1] > a[1] ? 2 : 0); let cur = heading(), d = 0; r.turn = null; for (let i = 1; i < P.length; i++) { const l = hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l < 1) continue; const n = dir(P[i - 1], P[i]), k = (n - cur + 4) % 4; if (k) { r.turn = [['', '우회전', '유턴', '좌회전'][k], d]; break; } d += l; cur = n; } }
}
const _mat = new THREE.Matrix4();
function chevrons() {
  const M = G.chev; if (!(G.S.up.nav >= 2) || !G.route) { M.visible = false; return; } M.visible = true; let n = 0, off = (G.time * 5) % 8; const P = G.route.pts;
  for (let i = 1; i < P.length && n < 16; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], L = hyp(dx, dz); if (L < 2) continue; const ux = dx / L, uz = dz / L; for (let s = off; s < L && n < 16; s += 8) { if ((i > 1 && s < 9) || (i < P.length - 1 && L - s < 9)) continue; const x = P[i - 1][0] + ux * s - uz * 3.5, z = P[i - 1][1] + uz * s + ux * 3.5; _mat.makeRotationY(Math.atan2(-ux, -uz)).setPosition(x, .12, z); M.setMatrixAt(n++, _mat); } }
  M.count = n; M.instanceMatrix.needsUpdate = true;
}
function step(dt) { // 게임 논리 한 스텝
  if (!(dt > 0)) return;
  G.time += dt; if (G.mode === 'home') { const I = G.input; updateHome(dt, I.r - I.l, I.brake - I.gas, G.time); return; }
  SIG.t += dt;
  if (G.mode === 'drive') { driveCar(dt); sigStep(dt); rules(dt); updateHail(dt); updateJob(dt); if (G.mode !== 'drive') return; updateCalls(dt); life(dt); if (G.mode !== 'drive') return; routeTick(dt);
    for (const f of [...G.fx]) { const F = DIRS[f.d], p = f.c.g.position; f.t -= dt; walkTo(f.c, p.x + F[0], p.z + F[1], dt, 1.6); if (f.t < 0) { G.scene.remove(f.c.g); G.fx = G.fx.filter(q => q !== f); } }
    G.prompt = Math.abs(G.car.v) < 1 ? SERVICES.find(s => hyp(s.x - G.car.x, s.z - G.car.z) < 10) || null : null; tickChoice(dt); }
  for (const c of T.cars) c.update(dt); for (const p of T.peds) p.update(dt); crowdTick(dt); jamTick(dt); if (G.mode === 'drive') policeTick(dt); if (G.guide && G.prompt && G.prompt === G.beaconAt) endGuide();
}
function applySky() {
  const h = G.mode === 'title' ? 17.2 : hour(), k = skyAt(h), wet = G.mode === 'drive' && G.S.weather, gray = new THREE.Color(0x7d8488).multiplyScalar(1 - k.night * .7);
  if (wet) { k.top.lerp(gray, .7); k.hor.lerp(gray, .6); k.sun *= .5; } G.sky.material.uniforms.a.value.copy(k.top); G.sky.material.uniforms.b.value.copy(k.hor); G.sky.material.uniforms.cc.value.copy(k.hor).lerp(new THREE.Color(0xffffff), .25 * (1 - k.night)); G.sky.material.uniforms.w.value = wet ? 1 : .55;
  G.scene.fog.color.copy(k.hor); G.scene.fog.near = wet ? 25 : 55; const far = G.scene.fog.far = wet ? 300 : G.mode === 'drive' ? 400 : 640; for (const m of W.far) { const b = m.geometry.boundingSphere, o = G.mode === 'title' ? G.cam.position : G.car; m.visible = hyp(b.center.x - o.x, b.center.z - o.z) - b.radius < far; } G.sun.intensity = k.sun; G.amb.intensity = k.amb; G.amb.color.copy(k.hor).lerp(new THREE.Color(k.night > .5 ? 0x7795ee : 0xffffff), .8); G.sun.color.set(k.night > .5 ? 0x7f9cf0 : h < 7.5 || h > 16.8 ? 0xffb066 : 0xfff3dc); W.mount.material.color.set(0x3f4a3c).lerp(k.hor, .72); W.water.material.color.set(0x3b4d50).lerp(k.top, .35); C.head1.intensity = k.night * 2.2; setNight(k.night, G.S.month); G.night = k.night;
  if (G.S.view && G.mode === 'drive') G.amb.intensity *= 1 + k.night * .7;
  const a = clamp((h - 6) / 13, 0, 1) * Math.PI; G.sunDir = [Math.cos(a) * 70, 26 + Math.sin(a) * 52, 34]; G.sky.material.uniforms.s.value.set(...G.sunDir).normalize(); G.sky.material.uniforms.sg.value = (1 - k.night) * (wet ? 0 : 1);
}
function view(dt) {
  const c = G.car, cam = G.cam, as = G.vw / G.vh; cam.aspect = as;
  if (G.mode === 'title') { const a = G.time * .05 + 2.6; cam.fov = as > 1 ? 46 : 62; cam.position.set(60 + Math.cos(a) * 210, 74, -120 + Math.sin(a) * 170); cam.lookAt(60, 30, -150); C.g.visible = false; G.top = false; }
  else {
    const top = G.top = !!G.S.view, v = Math.abs(c.v); C.g.visible = true; G.shake = Math.max(0, G.shake - dt); const sh = G.shake * .1, bob = Math.sin(G.time * 13) * .0016 * Math.min(1, v / 8);
    C.inner.visible = C.hood.visible = !top; C.ext.visible = top; C.g.position.set(c.x, 0, c.z); C.g.rotation.set(0, c.yaw, 0); C.inner.rotation.set(-c.pitch * .5, 0, c.roll * .5); C.inner.position.y = bob;
    if (top) { // 위에서 보는 시점: 진행 방향이 화면 위쪽
      G.cy = G.cy === undefined ? c.yaw : G.cy + angDiff(c.yaw - G.cy) * Math.min(1, dt * 3.5); const bx = Math.sin(G.cy), bz = Math.cos(G.cy), H = as > 1.2 ? 21 : 27; cam.fov = as > 1.2 ? 52 : 60;
      cam.position.set(c.x + bx * 9 + rand(-sh, sh) * 4, H, c.z + bz * 8 + rand(-sh, sh) * 4); cam.lookAt(c.x - bx * 2.5, 0, c.z - bz * 2.5);
    } else { G.cy = undefined; cam.fov = as > 1.25 ? 60 : lerp(84, 60, clamp((as - .5) / .75, 0, 1));
      const e = _v.copy(EYE).applyAxisAngle(_s.set(0, 1, 0), c.yaw); cam.position.set(c.x + e.x + rand(-sh, sh), e.y + bob * .4 + rand(-sh, sh), c.z + e.z); G.look = lerp(G.look || 0, G.chase && G.chase.ar ? .8 : 0, Math.min(1, dt * 4)); cam.rotation.set(-c.pitch * .7 - (as < 1 ? .02 : .045), c.yaw - c.steer * .07 + G.look + D.look, -c.roll * .5, 'YXZ'); }
    C.spin.rotation.z = -c.steer * 1.1; (G.whl || (G.whl = document.getElementById('whl'))).style.transform = `rotate(${(c.steer * 120).toFixed(1)}deg)`; C.head.rotation.x = Math.sin(G.time * 7) * .12 * Math.min(1, v / 5) + c.brk * .2;
    viewDrive(dt, top); if (!top && !G.paused) drawNav(dt); const J = G.job; drawMeter(J && J.phase === 'ride' ? J.fare || CFG.baseFare : 0, J && J.phase === 'ride', v * CFG.kmh, G.limit || 50, G.S.gearR || G.input.rev ? 'R' : 'D' + (D.gear + 1), G.time);
  }
  cam.updateProjectionMatrix(); G.sky.position.copy(cam.position); G.sky.material.uniforms.t.value = G.time;
  const sx = G.mode === 'title' ? 60 : c.x - Math.sin(c.yaw) * 25, sz = G.mode === 'title' ? -140 : c.z - Math.cos(c.yaw) * 25; G.sun.position.set(sx + G.sunDir[0], G.sunDir[1], sz + G.sunDir[2]); G.sun.target.position.set(sx, 0, sz);
  drawCrowd(); drawShade(); if (G.beacon.visible) { G.beacon.material.opacity = (G.beaconOp || (G.beaconOp = G.beacon.material.opacity)) * (G.top ? .6 : clamp((hyp(G.beacon.position.x - c.x, G.beacon.position.z - c.z) - 6) / 14, .06, 1)); const k = 1 + Math.sin(G.time * 4) * .05; G.beacon.scale.set(k, 1, k); } chevrons(); updateLamps();
  const R = G.rain; R.visible = G.mode === 'drive' && !!G.S.weather; if (R.visible) { const snow = weatherName() === '눈'; R.position.set(cam.position.x, 0, cam.position.z); const a = R.geometry.attributes.position, sp = snow ? 2.5 : 17; for (let i = 0; i < a.count; i += 2) { let y = a.getY(i) - sp * dt; if (y < 0) y += 12; a.setY(i, y); a.setY(i + 1, y + (snow ? .06 : .5)); } a.needsUpdate = true; }
}
let last = 0, frame = 0, slow = 0, skyT = 0, hudT = 0;
function loop(ts) {
  requestAnimationFrame(loop); const raw = (ts - last) / 1000 || .016; last = ts; const dt = Math.min(.05, raw); frame++;
  const cv = G.r.domElement; if (cv.clientWidth && (cv.clientWidth !== G.vw || cv.clientHeight !== G.vh)) resize();
  if (!G.paused) try { step(dt); } catch (e) { if (G.err !== e.message) { G.err = e.message; console.error(e); } } // 한 번의 오류로 화면이 멈추지 않게 한다
  if (G.lost) return; spinPicks(ts); renderAll(dt);
  if (raw < .5 && G.mode === 'drive') { slow = lerp(slow, raw, .02); if (slow > .036 && frame % 200 === 0) { if (G.sun.castShadow) { G.sun.castShadow = false; slow = .02; return; } const p = G.r.getPixelRatio(); if (p > .8) { G.r.setPixelRatio(Math.max(.8, p * .8)); resize(); } else G.mirrorOn = false; slow = .02; } }
}
function renderAll(dt) {
  if ((skyT -= dt) <= 0) { skyT = .5; applySky(); } if ((hudT -= dt) <= 0) { hudT = .1; hud(); }
  audioTick(Math.abs(G.car.v), G.car.gas, G.mode === 'drive' && !G.paused, G.S.weather); const r = G.r;
  if (G.mode === 'home') { r.render(H.scene, H.cam); return; }
  view(G.paused ? 0 : dt);
  const rear = G.chase && !G.chase.ar && G.mode === 'drive' && !G.top; if (rear && frame % 2 === 0) rearShot(r);
  else if (G.mode === 'drive' && !G.top && G.mirrorOn && frame % (G.low ? 3 : 2) === 0) { C.mirror.visible = D.side.visible = false; const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(C.rt); r.render(G.scene, C.mcam); r.setRenderTarget(null); r.shadowMap.autoUpdate = sh; C.mirror.visible = true; D.side.visible = G.mirrorOn; }
  r.render(G.scene, G.cam); if (rear) rearDraw(r);
}
function resize() { // 창이 아니라 실제 캔버스 크기에 맞춘다. 회전이나 확대 뒤에 둘이 어긋나면 그림이 구석으로 밀린다
  const e = G.r.domElement; G.vw = e.clientWidth || innerWidth; G.vh = e.clientHeight || innerHeight; G.r.setSize(G.vw, G.vh, false); G.r.setScissorTest(false); G.r.setViewport(0, 0, G.vw, G.vh);
}
function boot() {
  G.low = matchMedia('(pointer:coarse)').matches || innerWidth < 900; G.S = loadSave() || freshState(); G.hasSave = !!loadSave();
  const r = G.r = new THREE.WebGLRenderer({ canvas: document.getElementById('cv'), antialias: !G.low, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(devicePixelRatio || 1, G.low ? 1.5 : 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const s = G.scene = new THREE.Scene(); s.fog = new THREE.Fog(0xffffff, 110, 560); G.cam = new THREE.PerspectiveCamera(60, 1, .08, 1600);
  G.amb = new THREE.HemisphereLight(0xffffff, 0xb9a88c, .7); G.sun = new THREE.DirectionalLight(0xfff0d6, .8); s.add(G.amb, G.sun, G.sun.target); G.sun.castShadow = true; G.sun.shadow.mapSize.set(G.low ? 1024 : 2048, G.low ? 1024 : 2048); Object.assign(G.sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, far: 220 }); G.sun.shadow.bias = -.0006; G.sun.shadow.normalBias = .06;
  G.sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, cc: { value: new THREE.Color() }, s: { value: new THREE.Vector3(0, 1, 0) }, sg: { value: 1 }, w: { value: .5 }, t: { value: 0 }, n: { value: null } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 a,b,cc,s; uniform float sg,w,t; uniform sampler2D n; varying vec3 d;
      void main(){ vec3 p=normalize(d); float h=max(p.y,0.); vec3 c=mix(b,a,smoothstep(0.,.42,h)); vec2 q=p.xz/(h+.16)*.1; float k=texture2D(n,q+t*.0012).r*.62+texture2D(n,q*2.7-t*.002).b*.38; c=mix(c,cc,smoothstep(.62-w*.25,.8,k)*smoothstep(.02,.2,h)*.75); float g=max(dot(p,s),0.); c+=sg*vec3(1.,.8,.5)*(pow(g,350.)*.9+pow(g,14.)*.22); gl_FragColor=vec4(c,1.); }` })); G.sky.renderOrder = -1; s.add(G.sky);
  buildWorld(s); buildCockpit(s, G.low); buildDrive(); buildHome();
  G.sky.material.uniforms.n.value = W.noise;
  G.beacon = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 9, 28, 1, true), new THREE.MeshBasicMaterial({ map: canvasTex(4, 64, x => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.6)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); }), color: 0xffb31e, defines: { NOGRADE: 1 }, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); G.beacon.geometry.translate(0, 4.5, 0); G.beacon.visible = false; s.add(G.beacon);
  const sh = new THREE.Shape(); sh.moveTo(-1.1, -.9); sh.lineTo(0, .5); sh.lineTo(1.1, -.9); sh.lineTo(1.1, 0); sh.lineTo(0, 1.4); sh.lineTo(-1.1, 0); G.chev = new THREE.InstancedMesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x35e0a0, defines: { NOGRADE: 1 }, transparent: true, opacity: .8, depthWrite: false }), 16); G.chev.frustumCulled = false; s.add(G.chev);
  G.stopBar = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2a1c, defines: { NOGRADE: 1 }, transparent: true, opacity: .85, depthWrite: false })); G.stopBar.visible = false; s.add(G.stopBar);
  const rp = []; for (let i = 0; i < (G.low ? 260 : 600); i++) { const a = rand(TAU), d = rand(3.2, 22), y = rand(12); rp.push(Math.cos(a) * d, y, Math.sin(a) * d, Math.cos(a) * d, y + .5, Math.sin(a) * d); } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); G.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xe6f2fa, transparent: true, opacity: .6 })); G.rain.frustumCulled = false; s.add(G.rain);
  placeCar({ x: 60, z: -240, dir: 0 }); initActors(G.low); resetActors(); initDrive(); initUI(); resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 300));
  r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); G.lost = true; save(); }); r.domElement.addEventListener('webglcontextrestored', () => { G.lost = false; skyT = 0; resize(); }); showMode(); requestAnimationFrame(loop);
}
