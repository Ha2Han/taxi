// 운전석: 대시보드, 핸들과 손, 미터기, 내비, 룸미러
const EYE = new THREE.Vector3(-.37, 1.3, .14);
const C = {};
function buildCockpit(scene, low) {
  const g = C.g = new THREE.Group(); scene.add(g);
  const inner = C.inner = new THREE.Group(); g.add(inner);
  const mat = C.mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: 0x1c1c1c });
  const b = new Builder(true), dash = 0x232425, trim = 0x303233, cream = 0x4a4b49;
  b.add(extr([[-1.35, .55], [-.55, .55], [-.55, .84], [-.72, .96], [-1.35, .95]], 1.66, .04), dash);
  b.box(1.6, .03, .02, 0x55585a, 0, .87, -.545);
  b.add(extr([[-.95, .92], [-.66, .92], [-.66, 1.0], [-.78, 1.06], [-.95, 1.03]], .46, .03).translate(-.37, 0, 0), trim);
  b.box(.34, .3, .5, trim, .06, .62, -.38); for (const x of [-.62, .3, .62]) { b.cyl(.065, .02, 0x2b2521, x, .8, -.548, Math.PI / 2); b.cyl(.045, .03, cream, x, .8, -.546, Math.PI / 2); }
  // 앞유리 기둥, 지붕, 문
  for (const s of [-1, 1]) { b.box(.035, 1.05, .05, cream, s * .84, 1.27, -.62, 0, .78); b.box(.06, .5, 2.6, dash, s * .86, .72, .5); b.box(.07, .04, 2.6, trim, s * .85, .98, .5); b.box(.06, .62, .1, cream, s * .8, 1.3, .62); b.box(.07, .75, .1, cream, s * .72, 1.26, 1.75, 0, -.7); }
  b.box(1.6, .05, 2.1, cream, 0, 1.75, .72); b.box(1.6, .07, .1, cream, 0, 1.72, -.36);
  // 뒷좌석
  b.box(1.4, .2, .55, 0x2e2c2a, 0, .5, 1.25); b.box(1.4, .62, .16, 0x383633, 0, .82, 1.62, 0, .15); for (const x of [-.4, .4]) b.box(.3, .16, .1, 0x2e2c2a, x, 1.18, 1.68);
  b.box(.5, .7, .14, 0x2e2c2a, .4, .8, .62, 0, .1);
  inner.add(new THREE.Mesh(b.build(), mat));
  // 보닛
  const h = new Builder(true); h.add(extr([[-2.35, .5], [-1.2, .5], [-1.2, .9], [-2.2, .78]], 1.66, .1), 0xffffff); C.hoodMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: 0x6a6a66 }); C.hood = new THREE.Mesh(h.build(), C.hoodMat); g.add(C.hood);
  // 핸들과 손
  const w = C.wheel = new THREE.Group(); w.position.set(-.37, .83, -.4); w.rotation.x = -.42; inner.add(w); const spin = C.spin = new THREE.Group(); w.add(spin);
  const wb = new Builder(true); wb.add(UNIT.torus, 0xffffff, 0, 0, 0, .37, .37, .5); C.rimMat = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x1b1c1d }); spin.add(new THREE.Mesh(wb.build(), C.rimMat));
  const hb = new Builder(true); hb.box(.3, .035, .02, 0x2b2d2e, 0, 0, 0); hb.box(.035, .17, .02, 0x2b2d2e, 0, -.09, 0); hb.cyl(.06, .035, 0x36393a, 0, 0, .005, Math.PI / 2);
  for (const s of [-1, 1]) { hb.sph(.04, .055, .045, 0x1a1b1c, s * .185, .03, .025); hb.sph(.018, .036, .02, 0x1a1b1c, s * .15, .06, .035); for (let f = 0; f < 4; f++) hb.sph(.013, .014, .036, 0x222425, s * (.2 - Math.abs(f - 1.5) * .003), .062 - f * .024, -.012); hb.cyl(.045, .2, 0x3a4038, s * .2, -.07, .08, .85, 0, s * -.12); }
  spin.add(new THREE.Mesh(hb.build(), mat));
  // 계기판
  C.gauge = canvasTex(512, 160, () => {}); const gm = new THREE.Mesh(new THREE.PlaneGeometry(.44, .1375), new THREE.MeshBasicMaterial({ map: C.gauge, transparent: true, defines: { NOGRADE: 1 } })); gm.position.set(-.37, 1.0, -.628); gm.rotation.x = -.25; inner.add(gm);
  // 미터기
  const box = new Builder(); box.box(.34, .15, .1, 0x23211f, 0, 0, 0); box.box(.05, .08, .05, 0x23211f, 0, -.1, 0);
  const mt = new THREE.Group(); mt.position.set(.5, 1.03, -.72); mt.rotation.y = -.5; mt.scale.setScalar(.8); mt.add(new THREE.Mesh(box.build(), mat)); inner.add(mt);
  C.meter = canvasTex(256, 112, () => {}); const mp = new THREE.Mesh(new THREE.PlaneGeometry(.32, .135), new THREE.MeshBasicMaterial({ map: C.meter, defines: { NOGRADE: 1 } })); mp.position.z = .052; mt.add(mp);
  // 내비게이션 단말기
  const nb = new Builder(true); nb.box(.37, .235, .018, 0x101213, 0, 0, 0); nb.box(.05, .12, .04, 0x1b1d1e, 0, -.15, -.02); const nv = C.nav = new THREE.Group(); nv.position.set(.1, 1.125, -.66); nv.rotation.set(-.08, -.42, 0, 'YXZ'); nv.add(new THREE.Mesh(nb.build(), mat)); inner.add(nv);
  C.navT = canvasTex(480, 300, () => {}); const ns = new THREE.Mesh(new THREE.PlaneGeometry(.352, .22), new THREE.MeshBasicMaterial({ map: C.navT, defines: { NOGRADE: 1 }, fog: false })); ns.position.z = .0095; nv.add(ns);
  // 대시보드 장식
  C.deco = {};
  const hc = new Builder(); hc.sph(.05, .05, .045, 0xffc93c, 0, .05, 0); const head = new Builder(); head.sph(.06, .055, .055, 0xffc93c, 0, .05, 0); for (const s of [-1, 1]) { head.sph(.012, .016, .01, 0x2a1d18, s * .022, .055, .052); head.sph(.022, .022, .015, 0x3f8f7d, s * .045, .095, 0); } head.sph(.02, .012, .012, 0xff7f6b, 0, .03, .055);
  C.deco.haechi = new THREE.Group(); C.deco.haechi.add(new THREE.Mesh(hc.build(), mat)); C.head = new THREE.Mesh(head.build(), mat); C.head.position.y = .08; C.deco.haechi.add(C.head); C.deco.haechi.position.set(.32, .97, -.82);
  const fl = new Builder(); fl.cyl(.035, .05, 0xd9764a, 0, .025, 0); for (let i = 0; i < 5; i++) fl.sph(.022, .022, .022, 0xff8fb0, Math.cos(i * 1.257) * .028, .11 + Math.sin(i * 1.257) * .028, 0); fl.sph(.016, .016, .02, 0xffd23f, 0, .11, .004); fl.cyl(.005, .06, 0x4f9e5b, 0, .07, 0);
  C.deco.flower = new THREE.Mesh(fl.build(), mat); C.deco.flower.position.set(.6, .97, -.8); for (const k in C.deco) inner.add(C.deco[k]);
  // 룸미러
  C.rt = new THREE.WebGLRenderTarget(low ? 256 : 384, low ? 80 : 120); C.rt.texture.wrapS = THREE.RepeatWrapping; C.rt.texture.repeat.x = -1; C.rt.texture.offset.x = 1;
  const mg = C.mirror = new THREE.Group(); mg.scale.setScalar(.82); mg.position.set(.06, 1.5, -.55); mg.rotation.set(.12, -.36, 0);
  const mf = new Builder(); mf.box(.35, .125, .03, 0x2b2521, 0, 0, 0); mf.box(.03, .1, .03, 0x2b2521, 0, .09, -.02); mg.add(new THREE.Mesh(mf.build(), mat));
  const mm = new THREE.Mesh(new THREE.PlaneGeometry(.33, .105), new THREE.MeshBasicMaterial({ map: C.rt.texture })); mm.position.z = .017; mg.add(mm); inner.add(mg);
  C.mcam = new THREE.PerspectiveCamera(29, 3.2, .1, 160); C.mcam.position.set(0, 1.4, -.35); C.mcam.rotation.set(-.12, Math.PI, 0, 'YXZ'); g.add(C.mcam);
  // 구토 자국
  const ms = new Builder(true); for (let i = 0; i < 9; i++) ms.sph(rand(.05, .13), rand(.03, .06), rand(.04, .09), pick([0x7d7a2e, 0x8f8a3a, 0x6a6a2a]), rand(.05, .65), i < 5 ? rand(.75, 1.1) : .62, i < 5 ? 1.52 : rand(1.05, 1.4)); C.mess = new THREE.Mesh(ms.build(), mat); inner.add(C.mess);
  // 위에서 볼 때 보이는 내 차
  C.ext = new THREE.Mesh(new THREE.BufferGeometry(), W.mats.car); C.ext.castShadow = true; C.ext.visible = false; g.add(C.ext);
  // 전조등
  C.head1 = new THREE.SpotLight(0xffefc4, 0, 46, .62, .7, 1); C.head1.position.set(0, .9, -2); const tg = new THREE.Object3D(); tg.position.set(0, -.6, -16); g.add(C.head1, tg); C.head1.target = tg;
}
function dressCockpit(S) {
  C.hoodMat.color.set(CARS[S.car].color); C.rimMat.color.set(S.deco.cushion ? 0x6a4a2c : 0x1b1c1d);
  C.ext.geometry = carGeo(CARS[S.car].body || 'taxi', CARS[S.car].color); C.mess.visible = !!S.dirty;
  C.deco.haechi.visible = !!S.deco.haechi; C.deco.flower.visible = !!S.deco.flower;
}
let meterKey = '';
function drawMeter(fare, on, kmh, limit, gear, t) {
  const horse = on ? Math.floor(t * clamp(kmh / 12, 1, 8)) % 2 : 0, key = [Math.floor(fare), on, horse, Math.floor(kmh), limit, gear, Math.round(D.rpm * 40), sigLit(-1), sigLit(1), D.cruise].join();
  if (key === meterKey) return; meterKey = key;
  let x = C.meter.ctx; x.fillStyle = '#14110f'; x.fillRect(0, 0, 256, 112); x.textBaseline = 'middle';
  if (on) {
    x.fillStyle = '#ff5b3a'; x.font = '58px ' + FONT; x.textAlign = 'right'; x.fillText(Math.floor(fare).toLocaleString('ko-KR'), 244, 74); x.font = '20px ' + FONT; x.fillText('요금(원)', 244, 22);
    x.fillStyle = '#5dff9a'; x.fillRect(16, 16, 28, 11); x.fillRect(40, 7, 8, 14); x.fillRect(46, 7, 9, 6); x.fillRect(9, 14, 8, 4); // 달리는 말
    for (const [q, l] of horse ? [[14, -7], [22, 5], [34, -5], [42, 7]] : [[18, 4], [22, -4], [36, 4], [40, -4]]) { x.beginPath(); x.moveTo(q, 26); x.lineTo(q + 4, 26); x.lineTo(q + 4 + l, 38); x.lineTo(q + l, 38); x.fill(); }
  } else { x.fillStyle = '#ff3b30'; x.font = '70px ' + FONT; x.textAlign = 'center'; x.fillText('빈차', 128, 60); }
  C.meter.needsUpdate = true;
  x = C.gauge.ctx; x.clearRect(0, 0, 512, 160); x.fillStyle = '#121415'; rrect(x, 0, 0, 512, 160, 26); x.fill(); x.textAlign = 'center';
  const dial = (cx, f, n, red, lb) => { // 바늘 계기: f 0~1
    x.lineWidth = 3; x.strokeStyle = '#d8dcd6'; for (let i = 0; i <= n; i++) { const a = Math.PI * (.8 + 1.4 * i / n), c = Math.cos(a), s = Math.sin(a); x.strokeStyle = i / n > red ? '#ff5b3a' : '#d8dcd6'; x.beginPath(); x.moveTo(cx + c * 66, 88 + s * 66); x.lineTo(cx + c * 54, 88 + s * 54); x.stroke(); }
    const a = Math.PI * (.8 + 1.4 * clamp(f, 0, 1)); x.strokeStyle = '#ff6a35'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx, 88); x.lineTo(cx + Math.cos(a) * 58, 88 + Math.sin(a) * 58); x.stroke(); x.fillStyle = '#3a3e40'; x.beginPath(); x.arc(cx, 88, 11, 0, 7); x.fill(); x.fillStyle = '#aab0ab'; x.font = '20px ' + FONT; x.fillText(lb, cx, 134); };
  dial(84, D.rpm, 8, .8, 'rpm'); dial(428, kmh / 140, 14, 1.1, 'km/h');
  x.fillStyle = kmh > limit + 3 ? '#ff5b3a' : '#fff4dd'; x.font = '66px ' + FONT; x.fillText(Math.floor(kmh), 256, 54); x.font = '28px ' + FONT; x.fillStyle = D.cruise ? '#5dff9a' : '#ffb14a'; x.fillText(D.cruise ? `정속 ${D.cruise}` : gear, 256, 104);
  for (const s of [-1, 1]) { x.fillStyle = sigLit(s) ? '#4dff7c' : '#2a3230'; x.beginPath(); x.moveTo(256 + s * 92, 30); x.lineTo(256 + s * 66, 12); x.lineTo(256 + s * 66, 48); x.fill(); }
  C.gauge.needsUpdate = true;
}

// ---- 내비 화면: 진행 방향이 위쪽인 지도, 회전 안내, 도착 시각, 정체 색 ----
let navN = 0;
function turnGlyph(x, k, cx, cy, s) {
  x.save(); x.translate(cx, cy); x.scale(s, s); x.lineWidth = 9; x.lineCap = 'butt'; x.lineJoin = 'round'; if (k === '우회전') x.scale(-1, 1);
  x.beginPath(); if (k === '우회전' || k === '좌회전') { x.moveTo(12, 26); x.lineTo(12, -4); x.lineTo(-10, -4); x.stroke(); x.beginPath(); x.moveTo(-26, -4); x.lineTo(-8, -18); x.lineTo(-8, 10); }
  else if (k === '유턴') { x.moveTo(15, 26); x.lineTo(15, -4); x.arc(2, -4, 13, 0, Math.PI, true); x.lineTo(-11, 8); x.stroke(); x.beginPath(); x.moveTo(-11, 24); x.lineTo(-25, 6); x.lineTo(3, 6); }
  else { x.moveTo(0, 26); x.lineTo(0, -8); x.stroke(); x.beginPath(); x.moveTo(0, -26); x.lineTo(-15, -6); x.lineTo(15, -6); } x.fill(); x.restore();
}
function drawNav(dt) {
  if ((navN -= dt) > 0) return; navN = .12; { const P = innerHeight > innerWidth; C.nav.position.set(P ? -.2 : .1, P ? 1.165 : 1.125, -.66); C.nav.scale.setScalar(P ? .7 : 1); C.nav.rotation.y = P ? -.2 : -.42; } const x = C.navT.ctx, c = G.car, S = G.S, nt = hour() >= 18.5 || hour() < 6.5, col = nt ? { bg: '#1d2329', r0: '#11151a', r1: '#46505a', al: '#343d46', w: '#17303f', t: '#eef2f5' } : { bg: '#e4e8e4', r0: '#b9c0c4', r1: '#ffffff', al: '#f7f8f8', w: '#a9d0e6', t: '#1b2126' };
  const J = G.job, R = G.route, nav = S.up.nav && R, near = (a, b, p, q) => Math.min(Math.abs(a - c.x), Math.abs(p - c.x)) < 130 && Math.min(Math.abs(b - c.z), Math.abs(q - c.z)) < 130;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = col.bg; x.fillRect(0, 0, 480, 300); x.save(); x.translate(290, 205); x.scale(2.1, 2.1); x.rotate(c.yaw); x.translate(-c.x, -c.z); x.fillStyle = col.w; x.fillRect(-700, 4, 1400, 132);
  const E = []; for (let r = 0; r < NR; r++) for (let q = 0; q < NC; q++) { if (hasH(q, r) && near(COLS[q], ROWS[r], COLS[q + 1], ROWS[r])) E.push([`h:${q}:${r}`, COLS[q], ROWS[r], COLS[q + 1], ROWS[r]]); if (hasV(q, r) && near(COLS[q], ROWS[r], COLS[q], ROWS[r + 1])) E.push([`v:${q}:${r}`, COLS[q], ROWS[r], COLS[q], ROWS[r + 1]]); }
  const line = (w, s, a) => { x.lineWidth = w; x.strokeStyle = s; x.lineCap = 'round'; x.beginPath(); for (const e of a) { x.moveTo(e[1], e[2]); x.lineTo(e[3], e[4]); } x.stroke(); }, al = AL.map(a => a.t === 'v' ? [0, a.p, a.lo, a.p, a.hi] : [0, a.lo, a.p, a.hi, a.p]).filter(e => near(e[1], e[2], e[3], e[4]));
  line(7.5, col.r0, al); line(16, col.r0, E); line(5.5, col.al, al); line(13, col.r1, E);
  for (const s of [-1, 1]) for (const e of E) { const j = T.jam[e[0]] || 0, h = e[0][0] === 'h', o = s * 5; line(1.8, j > .6 ? '#e5342b' : j ? '#f08a24' : '#35b45c', [[0, e[1] + (h ? 9 : o), e[2] + (h ? o : 9), e[3] - (h ? 9 : -o), e[4] + (h ? o : -9)]]); }
  if (nav) for (const [w, s] of [[9, '#ffffff'], [6, '#2468f2']]) { x.lineWidth = w; x.strokeStyle = s; x.lineJoin = 'round'; x.beginPath(); R.pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); }
  const b = G.beaconAt; if (b) { x.fillStyle = '#e5342b'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(b.x, b.z, 5.5, 0, 7); x.fill(); x.stroke(); } x.restore();
  x.save(); x.translate(290, 205); x.fillStyle = '#fff'; x.strokeStyle = '#2468f2'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, -20); x.lineTo(14, 15); x.lineTo(0, 7); x.lineTo(-14, 15); x.closePath(); x.stroke(); x.fillStyle = '#2468f2'; x.fill(); x.restore();
  // 회전 안내판
  x.textBaseline = 'middle'; x.textAlign = 'left'; const turn = nav && R.turn, jam = nav && R.pts.some((p, i) => { if (!i) return false; const q = R.pts[i - 1], L = locate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); return L && !L.node && T.jam[L.key] > .45; });
  x.fillStyle = '#1f5fe0'; rrect(x, 8, 8, 158, 112, 10); x.fill(); x.fillStyle = x.strokeStyle = '#fff'; const d = turn ? turn[1] : nav ? R.len : 0;
  if (nav) { turnGlyph(x, turn ? turn[0] : '', 46, 50, 1.15); x.font = '40px ' + FONT; x.fillText(d >= 1000 ? (d / 1000).toFixed(1) + 'k' : Math.round(d / 10) * 10 + 'm', 82, 46, 80); x.font = '25px ' + FONT; x.fillText(turn ? turn[0] + (turn[0] === '우회전' ? ' 2차로' : ' 1차로') : '목적지 직진', 20, 97, 138); }
  else { x.font = '30px ' + FONT; x.fillText(b ? '목적지' : '안전운행', 22, 44, 132); x.font = '22px ' + FONT; x.fillText(b ? kmText(hyp(b.x - c.x, b.z - c.z)) + ' 직선거리' : '경로 없음', 22, 84, 134); }
  const lim = G.limit || 50, k = Math.abs(c.v) * CFG.kmh; x.fillStyle = '#e03a2f'; x.beginPath(); x.arc(44, 172, 33, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(44, 172, 25, 0, 7); x.fill(); x.fillStyle = '#16191b'; x.textAlign = 'center'; x.font = '32px ' + FONT; x.fillText(lim, 44, 174); x.fillStyle = k > lim + 3 ? '#e5342b' : col.t; x.font = '34px ' + FONT; x.fillText(Math.floor(k), 112, 174);
  if (jam) { x.fillStyle = '#e5342b'; rrect(x, 368, 8, 104, 40, 8); x.fill(); x.fillStyle = '#fff'; x.font = '25px ' + FONT; x.fillText('앞 정체', 420, 29); }
  x.fillStyle = nt ? '#0c0f12' : '#23292e'; x.fillRect(0, 244, 480, 56); x.fillStyle = '#fff'; x.font = '30px ' + FONT; x.textAlign = 'left';
  if (nav) { const t = S.T + R.len / 7 * CFG.minPerSec * (jam ? 1.5 : 1), z = Math.floor(t) % 1440; x.fillText(`도착 ${String(Math.floor(z / 60)).padStart(2, '0')}:${String(z % 60).padStart(2, '0')}`, 16, 273); x.fillStyle = '#8fb8ff'; x.fillText(kmText(R.len), 190, 273); }
  else x.fillText(b ? '경로 안내는 내비 업그레이드 후 이용' : `${clock()} 주행 중`, 16, 273, 448);
  C.navT.needsUpdate = true;
}
