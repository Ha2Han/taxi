// 차분한 장거리 운전: 변속, 차체 흔들림, 정속 주행, 방향지시등, 라디오, 둘러보기, 와이퍼
const GEARS = [0, 18, 34, 52, 74, 98, 400], PULL = [1.35, 1.1, .95, .85, .78, .72];
const D = { gear: 0, shift: 0, rpm: .15, sig: 0, sigT: 0, sigYaw: 0, tick: 0, cruise: 0, look: 0, lookTo: 0, drag: null, wipe: 0 };

// 변속하는 동안 잠깐 힘이 빠진다. 가속에 곱할 배수를 돌려준다
function gearbox(dt) {
  const c = G.car, k = Math.abs(c.v) * CFG.kmh; let g = D.gear; D.shift = Math.max(0, D.shift - dt);
  if (k > GEARS[g + 1]) { g++; if (c.gas > .2 || D.cruise) { D.shift = .38; SFX.shift(); } } else if (g > 0 && k < GEARS[g] - 5) g--;
  D.gear = g; const r = clamp((k - GEARS[g] + 5) / (GEARS[g + 1] - GEARS[g] + 5), 0, 1); D.rpm = lerp(D.rpm, k < 1 ? .15 + c.gas * .25 : .25 + r * .55, Math.min(1, dt * 7));
  return D.shift > 0 ? .15 : PULL[g];
}
// 가속과 제동에 따라 앞뒤로, 코너에서 옆으로 출렁이는 차체
function sway(dt, rate, v0) {
  dt = Math.max(dt, .001); const c = G.car, tp = clamp(-(c.v - v0) / dt * .0042, -.022, .03), tr = clamp(rate * Math.abs(c.v) * .0042, -.04, .04);
  c.vp = (c.vp || 0) + ((tp - c.pitch) * 52 - (c.vp || 0) * 6.5) * dt; c.pitch += c.vp * dt; c.vr = (c.vr || 0) + ((tr - c.roll) * 44 - (c.vr || 0) * 6) * dt; c.roll += c.vr * dt;
}
// ---- 정속 주행: 제한속도와 앞차를 살피며 속도를 유지한다. 신호는 운전자가 직접 멈춘다 ----
function setCruise(on) {
  const k = Math.abs(G.car.v) * CFG.kmh; if (on && (k < 15 || G.S.gearR || G.car.v < 0)) return toast('시속 15 이상으로 달릴 때 켤 수 있어요', 'warn', 'cru');
  if (!!D.cruise === !!on) return; D.cruise = on ? Math.max(20, Math.round(k / 5) * 5) : 0; SFX.tap(); toast(on ? `정속 주행 ${D.cruise}. 신호에서는 직접 멈추세요` : '정속 주행 해제', on ? 'ok' : 'warn', 'cru'); hudT = 0;
}
function cruiseStep(dt) {
  if (!D.cruise) return false; const c = G.car, I = G.input; if (I.brake || G.S.gearR || I.rev || G.chase || G.S.fuel <= 0 || c.v < 1.5 || G.job && (G.job.phase === 'board' || G.job.phase === 'leave')) { D.cruise = 0; hudT = 0; return false; }
  if (I.gas) return false; let v = Math.min(D.cruise, G.limit || 50) / CFG.kmh - .15; const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
  for (const o of T.cars) { const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz, w = Math.abs(dx * -fz + dz * fx); if (f > 0 && f < 30 && w < 1.7) v = Math.min(v, Math.max(2, (f - (o.half || 2) - 6) * .8)); }
  const e = v - c.v; c.v += clamp(e * 1.2, -4.5, spec().acc * .6 * (D.shift > 0 ? .2 : 1)) * dt; c.gas = clamp(.3 + e * .3, 0, 1); return true;
}
// ---- 방향지시등: 돌고 나면 저절로 꺼진다 ----
function setSig(s) { D.sig = D.sig === s ? 0 : s; D.sigT = 0; D.tick = 0; D.sigYaw = G.car.yaw; hudT = 0; if (!D.sig) SFX.tick(0); }
function sigStep(dt) {
  if (!D.sig) return; const c = G.car, was = Math.floor(D.tick / .4); D.tick += dt; const n = Math.floor(D.tick / .4); if (n !== was) SFX.tick(n % 2);
  if (Math.abs(c.v) > 3) D.sigT += dt; const turned = -angDiff(c.yaw - D.sigYaw) * D.sig;
  if (turned > 1.1 && Math.abs(c.steer) < .3) { D.sig = 0; if (G.job && G.job.phase === 'ride') mood(2); } else if (D.sigT > 14) D.sig = 0;
}
const sigLit = s => D.sig === s && Math.floor(D.tick / .4) % 2 === 0;
// ---- 라디오: 모두 코드로 연주하는 곡 ----
const STATIONS = [
  { n: '골목 로파이', t: .34, ch: [[220, 262, 330, 392], [175, 220, 262, 330], [262, 330, 392, 494], [196, 247, 294, 349]], mel: [659, 784, 880, 784, 659, 587, 523, 587], w: 'triangle', d: 2, drum: 1 },
  { n: '심야 재즈', t: .3, ch: [[147, 220, 262, 349], [196, 247, 349, 440], [131, 196, 247, 330], [220, 277, 330, 392]], mel: [698, 659, 587, 523, 494, 523, 587, 440], w: 'sine', d: 3, walk: 1 },
  { n: '강변 발라드', t: .42, ch: [[262, 330, 392, 523], [196, 294, 392, 494], [220, 262, 330, 440], [175, 262, 349, 440]], mel: [784, 659, 698, 587, 659, 523, 587, 494], w: 'sine', d: 2 },
  { n: '국도 컨트리', t: .24, ch: [[196, 247, 294, 392], [262, 330, 392, 523], [196, 247, 294, 392], [147, 220, 294, 370]], mel: [784, 880, 988, 1175, 988, 880, 784, 659], w: 'triangle', d: 3, pluck: 1 },
];
const station = () => STATIONS[(G.S && G.S.radio) || 0];
function nextRadio() { const S = G.S, n = STATIONS.length; if (!A.music) { A.music = true; S.radio = 0; } else if ((S.radio || 0) + 1 >= n) A.music = false; else S.radio = (S.radio || 0) + 1; SFX.tune(); toast(A.music ? `라디오: ${station().n}` : '라디오 꺼짐', 'ok', 'radio'); hudT = 0; save(); }
function radioTick(at) { // 한 박자
  const s = A.step++, R = station(), c = R.ch[(s >> 3) % 4], b = s % 8; if (b === 0 || R.walk && b % 2 === 0) tone((R.walk ? c[(b >> 1) % 4] : c[0]) / 2, R.t * (R.walk ? 1.8 : 6), 'triangle', .085, at);
  if (R.pluck) tone(c[[0, 2, 1, 3][s % 4]], .28, 'triangle', .045, at); else if (b % 4 === 0) for (const f of c.slice(1)) tone(f, R.t * 3.6, 'sine', .026, at); else if (b % 2 === 0) tone(c[(s >> 1) % 4], .4, 'sine', .03, at);
  if ((s * 7 + (s >> 4) * 3) % 8 < R.d) tone(R.mel[(s + (s >> 5)) % 8], R.t * 1.8, R.w, .03, at); if (R.drum && at < .2) { if (b === 0 || b === 5) tone(70, .12, 'sine', .11, at, 42); if (b === 4) burst(.07, .05, 2600); }
}
// ---- 운전석 장치: 와이퍼, 사이드미러, 위에서 보이는 깜빡이 ----
function buildDrive() {
  const g = C.g; D.wip = [-.62, .12].map(x => { const w = new THREE.Group(), b = new Builder(true); b.box(.018, .5, .014, 0x111213, 0, .25, 0); w.add(new THREE.Mesh(b.build(), C.mat)); w.position.set(x, .96, -.84); w.rotation.set(-.2, 0, -1.35); C.inner.add(w); return w; });
  const m = D.side = new THREE.Group(), b = new Builder(true); b.box(.25, .17, .05, 0x17191a, 0, 0, -.03); b.box(.2, .035, .04, 0x17191a, .16, -.06, -.03); m.add(new THREE.Mesh(b.build(), C.mat));
  const p = new THREE.PlaneGeometry(.225, .145), u = p.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, u.getX(i) * .44); const mm = new THREE.Mesh(p, new THREE.MeshBasicMaterial({ map: C.rt.texture })); mm.position.z = .002; m.add(mm); m.position.set(-1.04, 1.24, -.62); m.rotation.set(0, .62, 0); C.inner.add(m);
  D.bl = [-1, 1].map(s => { const q = new Builder(true); for (const z of [-2.05, 2.05]) q.box(.42, .16, .3, 0xffa21a, s * .72, .75, z); const e = new THREE.Mesh(q.build(), new THREE.MeshBasicMaterial({ vertexColors: true })); e.visible = false; g.add(e); return e; });
}
function viewDrive(dt, top) {
  const rain = G.S.weather && weatherName() !== '눈'; if (G.S.weather) D.wipe += dt * (rain ? 2.6 : 1.7); else D.wipe = 0; const a = -1.35 + (1 - Math.cos(D.wipe)) * .5 * 1.75; for (const w of D.wip) w.rotation.z = -a;
  D.bl.forEach((e, i) => e.visible = top && sigLit(i ? 1 : -1)); D.side.visible = G.mirrorOn && !(G.chase && G.chase.ar); if (!D.drag) D.lookTo = 0; D.look = lerp(D.look, D.lookTo, Math.min(1, dt * (D.drag ? 14 : 4)));
}
function initDrive() {
  const on = (id, f) => document.getElementById(id).addEventListener('click', f); on('sl', () => setSig(-1)); on('sr', () => setSig(1)); on('cru', () => setCruise(!D.cruise)); on('rad', nextRadio);
  const cv = document.getElementById('cv'); cv.addEventListener('pointerdown', e => { if (G.mode !== 'drive' || G.paused || D.drag) return; D.drag = { id: e.pointerId, x: e.clientX }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 합성 이벤트 */ } });
  cv.addEventListener('pointermove', e => { if (D.drag && e.pointerId === D.drag.id) D.lookTo = clamp((e.clientX - D.drag.x) / 150, -1.25, 1.25); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, e => { if (D.drag && e.pointerId === D.drag.id) D.drag = null; });
  addEventListener('keydown', e => { if (G.mode !== 'drive' || e.repeat || !document.getElementById('modal').hidden) return; const f = { KeyZ: () => setSig(-1), KeyX: () => setSig(1), KeyC: () => setCruise(!D.cruise), KeyT: nextRadio }[e.code]; if (f) f(); });
}
function hudDrive() { document.body.classList.toggle('seat', !G.S.view); const q = id => document.getElementById(id); q('sl').classList.toggle('on', D.sig < 0); q('sr').classList.toggle('on', D.sig > 0); q('cru').classList.toggle('on', !!D.cruise); q('cru').textContent = D.cruise ? `정속 ${D.cruise}` : '정속'; q('rad').classList.toggle('off', !A.music); }
