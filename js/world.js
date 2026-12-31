// 축소판 서울: 도로망, 건물, 신호, 길찾기
const COLS = [-540, -420, -300, -180, -60, 60, 180, 300, 420, 540];
const ROWS = [-480, -360, -240, -120, -10, 150, 270, 390, 510];
const NC = COLS.length, NR = ROWS.length, RW = 7, SW = 4, LANE = [1.85, 5.2];
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];          // 북 동 남 서
const yawOf = d => -d * Math.PI / 2;
const BRIDGES = { 1: '양화대교', 3: '마포대교', 4: '한강대교', 5: '반포대교', 6: '한남대교', 7: '성수대교', 9: '잠실대교' };
const hasH = (c, r) => c >= 0 && c < NC - 1 && r >= 0 && r < NR;
const hasV = (c, r) => c >= 0 && c < NC && r >= 0 && r < NR - 1 && !(r === 4 && !BRIDGES[c]) && !(c === 5 && r === 2);
function neighbor(c, r, d) {
  if (d === 0) return hasV(c, r - 1) ? [c, r - 1] : null;
  if (d === 1) return hasH(c, r) ? [c + 1, r] : null;
  if (d === 2) return hasV(c, r) ? [c, r + 1] : null;
  return hasH(c - 1, r) ? [c - 1, r] : null;
}
const edgeKey = (c, r, d) => d === 0 ? `v:${c}:${r - 1}` : d === 1 ? `h:${c}:${r}` : d === 2 ? `v:${c}:${r}` : `h:${c - 1}:${r}`;
const SCHOOL = new Set(['v:1:2', 'h:7:6', 'h:2:1', 'v:8:6', 'v:5:7']);
const SPEEDCAM = new Set(['h:2:4', 'h:6:4', 'h:3:5', 'h:7:5', 'v:4:4', 'v:6:6', 'h:5:7', 'h:5:1', 'v:7:1', ...SCHOOL]);
const SIGCAM = new Set(['4,0', '4,1', '1,1', '6,6', '6,7', '3,5', '7,6', '8,7', '5,3', '2,6', '3,3', '7,2']);
const limitOf = k => SCHOOL.has(k) ? 30 : (k[0] === 'h' && (k.endsWith(':4') || k.endsWith(':5'))) ? 70 : 50;
const isSignal = (c, r) => [0, 1, 2, 3].filter(d => neighbor(c, r, d)).length >= 3;

function makeStop(def) {
  const [n, type, c, r, dir, t, svc] = def, R = DIRS[(dir + 1) % 4];
  const x = type === 'h' ? lerp(COLS[c], COLS[c + 1], t) : COLS[c], z = type === 'h' ? ROWS[r] : lerp(ROWS[r], ROWS[r + 1], t);
  return { n, dir, key: `${type}:${c}:${r}`, svc, x: x + R[0] * 5, z: z + R[1] * 5, px: x + R[0] * (RW + 1.3), pz: z + R[1] * (RW + 1.3), bx: x + R[0] * 23, bz: z + R[1] * 23, R };
}
const PLACES = PLACE_DEF.map(makeStop), SERVICES = SERVICE_DEF.map(makeStop);
const HOME = SERVICES[0];

// 한국식 4구 신호: 직진(g) → 황색(y) → 좌회전 화살표(l, 적색과 동시 점등) → 황색 → 적색(r)
const SIG = { t: 0 }, CYC = 26, PH = [[6.8, 'g'], [8.2, 'y'], [11.8, 'l'], [12.8, 'y'], [CYC, 'r']];
const phaseT = (c, r, d) => { const t = (SIG.t + (c * 5 + r * 7) % CYC) % CYC; return d % 2 === 0 ? t : (t + CYC / 2) % CYC; };
function signal(c, r, d) { if (!isSignal(c, r)) return 'g'; const k = phaseT(c, r, d); return PH.find(p => k < p[0])[1]; }
function signalLeft(c, r, d) { const k = phaseT(c, r, d); return Math.ceil(PH.find(p => k < p[0])[0] - k); }
// 유턴 구역: d 방향으로 교차로 (c,r)에 들어오는 길. 좌회전 신호에서만 가능
const hasU = (c, r, d) => (c + r + d) % 2 === 0 && isSignal(c, r) && !!neighbor(c, r, (d + 2) % 4);
const UZ = [RW + 5, RW + 24];

// 현재 위치가 어느 도로/교차로인지
function locate(x, z) {
  const c = COLS.findIndex(v => Math.abs(x - v) <= RW + .8), r = ROWS.findIndex(v => Math.abs(z - v) <= RW + .8);
  if (c >= 0 && r >= 0) return { node: true, c, r };
  if (r >= 0) { const k = COLS.findIndex((v, i) => x > v && x < COLS[i + 1]); if (k >= 0) return { type: 'h', c: k, r, key: `h:${k}:${r}`, a: [k, r], b: [k + 1, r], s: x - COLS[k], len: COLS[k + 1] - COLS[k] }; }
  if (c >= 0) { const k = ROWS.findIndex((v, i) => z > v && z < ROWS[i + 1]); if (k >= 0) return { type: 'v', c, r: k, key: `v:${c}:${k}`, a: [c, k], b: [c, k + 1], s: z - ROWS[k], len: ROWS[k + 1] - ROWS[k] }; }
  return null;
}

// 길찾기 (다익스트라). hd: 현재 진행 방향, dest: makeStop 결과나 {x,z,dir}
function findRoute(x, z, hd, dest) {
  const A = locate(x, z), B = locate(dest.x, dest.z), al = !A && alleyAt(x, z, 1);
  if (al) { // 골목 안에서는 앞쪽 출구까지 나간 뒤의 길을 안내한다
    const f = al.t === 'v' ? (hd === 0 ? 0 : hd === 2 ? 1 : z - al.lo > al.hi - z ? 1 : 0) : (hd === 3 ? 0 : hd === 1 ? 1 : x - al.lo > al.hi - x ? 1 : 0), ex = al.t === 'v' ? al.p : COLS[al.c + f], ez = al.t === 'v' ? ROWS[al.r + f] : al.p, r = findRoute(ex, ez, al.t === 'v' ? f * 2 : f ? 1 : 3, dest);
    if (r) { r.pts.unshift([x, z]); r.len += hyp(ex - x, ez - z); } return r;
  }
  if (!A || !B || B.node) return null;
  const pt = n => [COLS[n[0]], ROWS[n[1]]], onAxis = (L, px, pz) => L.type === 'h' ? [px, ROWS[L.r]] : [COLS[L.c], pz];
  const end = onAxis(B, dest.x, dest.z), start = A.node ? [COLS[A.c], ROWS[A.r]] : onAxis(A, x, z);
  const done = pts => { let len = 0; for (let i = 1; i < pts.length; i++) len += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { pts, len }; };
  const dirTo = (p, q) => Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]) ? (q[0] > p[0] ? 1 : 3) : (q[1] > p[1] ? 2 : 0);
  // 상태 = 교차로 × 들어온 방향. 되돌아가기는 유턴 구역에서만 허용한다
  const Q = UZ[0] + 5, on = !A.node && (hd % 2 === 1) === (A.type === 'h'), want = dest.dir === undefined ? null : dest.dir;
  if (!A.node && A.key === B.key) { const L = hyp(end[0] - start[0], end[1] - start[1]), d = L > .1 ? dirTo(start, end) : hd; if ((d === hd || !on) && (want === null || want === d)) return done([start, end]); }
  const N = NC * NR * 4, dist = new Array(N).fill(1e9), prev = new Array(N).fill(-1), seen = new Array(N).fill(false), sid = (n, d) => (n[1] * NC + n[0]) * 4 + d;
  if (A.node) dist[sid([A.c, A.r], hd)] = 0;
  else for (const n of [A.a, A.b]) { const p = pt(n), d = n === A.b ? (A.type === 'h' ? 1 : 2) : (A.type === 'h' ? 3 : 0); if (!on || d === hd) dist[sid(n, d)] = hyp(p[0] - start[0], p[1] - start[1]); }
  const turnCost = (c, r, d, nd, inside) => { const k = (nd - d + 4) % 4; return k === 2 ? (!inside && hasU(c, r, d) ? 30 : 3000) : k === 3 ? 12 : k === 1 ? 4 : 0; };
  let best = -1, bd = 1e9, bx = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < N; i++) if (!seen[i] && dist[i] < 1e9 && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] >= bd) break; seen[u] = true;
    const d = u % 4, k = (u - d) / 4, c = k % NC, r = (k - c) / NC, ins = A.node && prev[u] < 0;
    for (let nd = 0; nd < 4; nd++) {
      const m = neighbor(c, r, nd); if (!m) continue; const p = [COLS[c], ROWS[r]], w0 = dist[u] + turnCost(c, r, d, nd, ins);
      for (const [a, b] of [[B.a, B.b], [B.b, B.a]]) if (a[0] === c && a[1] === r && b[0] === m[0] && b[1] === m[1] && (want === null || want === nd)) {
        const l = hyp(end[0] - p[0], end[1] - p[1]), w = w0 + l + (nd === (d + 2) % 4 && l < Q + 3 ? 3000 : 0); if (w < bd) { bd = w; best = u; bx = nd; }
      }
      const v = sid(m, nd), w = w0 + hyp(COLS[m[0]] - p[0], ROWS[m[1]] - p[1]) + 4; if (w < dist[v]) { dist[v] = w; prev[v] = u; }
    }
  }
  if (best < 0) return null;
  const pts = [end]; let out = bx, first = false;
  for (let u = best; u >= 0; u = prev[u]) {
    const d = u % 4, k = (u - d) / 4, p = [COLS[k % NC], ROWS[(k - k % NC) / NC]];
    if (out === (d + 2) % 4 && !(A.node && prev[u] < 0)) { const q = prev[u] < 0 ? Math.min(Q, Math.abs(p[0] - start[0]) + Math.abs(p[1] - start[1])) : Q; pts.unshift([p[0] - DIRS[d][0] * q, p[1] - DIRS[d][1] * q]); first = prev[u] < 0; } else pts.unshift(p);
    out = d;
  }
  if (!A.node) pts.unshift(start);
  const res = done(pts); res.u = first; return res;
}

const W = { solids: [], mats: {} };
const BLOCK = [
  ['apt', 'villa', 'villa', 'villa', 'office', 'hanok', 'shop', 'shop', 'apt'],
  ['villa', 'shop', 'shop', 'office', 'cityhall', 'shop', 'ddp', 'apt', 'shop'],
  ['villa', 'shop', 'office', 'station', 'namsan', '', 'villa', 'apt', 'villa'],
  ['villa', 'shop', 'office', 'office', 'shop', 'villa', 'apt', 'park', 'apt'],
  null,
  ['apt', 'assembly', 'b63', 'shop', 'apt', 'terminal', 'shop', 'shop', 'apt'],
  ['shop', 'apt', 'apt', 'villa', 'apt', 'office', 'office', 'coex', 'tower'],
  ['office', 'shop', 'villa', 'snu', 'apt', 'sac', 'office', 'apt', 'olympic'],
];

// ---- 골목길: 블록을 가로지르는 폭 6.4m 길. 손님 정류장과 시설을 피해 자리를 고른다 ----
const AH = 3.2, ALLEYS = {}, AL = [];
for (let r = 0; r < NR - 1; r++) for (let c = 0; c < NC - 1; c++) {
  const st = BLOCK[r] && BLOCK[r][c]; if (!['apt', 'villa', 'shop', 'office', 'hanok'].includes(st)) continue;
  const X = [COLS[c] + RW, COLS[c + 1] - RW], Z = [ROWS[r] + RW, ROWS[r + 1] - RW], all = [...PLACES, ...SERVICES], inB = SERVICES.filter(s => s.bx > X[0] && s.bx < X[1] && s.bz > Z[0] && s.bz < Z[1]);
  const find = (lo, hi, k, near) => { const o = st === 'apt' ? [.5] : [[.5, .25, .75], [.75, .5, .25], [.25, .75, .5]][(c * 2 + r) % 3]; for (const f of o) { const p = lerp(lo + SW, hi - SW, f); if (inB.some(s => Math.abs(s['b' + k] - p) < 14) || all.some(s => near(s) && Math.abs(s['p' + k] - p) < 7)) continue; return p; } return null; };
  const v = find(X[0], X[1], 'x', s => s.key === `h:${c}:${r}` || s.key === `h:${c}:${r + 1}`), h = st === 'apt' && r % 2 ? null : find(Z[0], Z[1], 'z', s => s.key === `v:${c}:${r}` || s.key === `v:${c + 1}:${r}`);
  ALLEYS[c + ',' + r] = { v, h }; if (v !== null) AL.push({ t: 'v', p: v, lo: Z[0], hi: Z[1], c, r }); if (h !== null) AL.push({ t: 'h', p: h, lo: X[0], hi: X[1], c, r });
}
function alleyAt(x, z, pad = .3) { for (const a of AL) { const u = a.t === 'v' ? x : z, w = a.t === 'v' ? z : x; if (Math.abs(u - a.p) < AH + pad && w > a.lo && w < a.hi) return a; } return null; }
const alleyMouth = (x, z, pad = 0) => { const a = alleyAt(x, z, pad); if (!a) return null; const w = a.t === 'v' ? z : x; return w < a.lo + SW + .5 || w > a.hi - SW - .5 ? a : null; };

// ---- 경찰 초소: 순찰차가 서 있는 자리 ----
const POSTS = []; {
  const Rn = seeded(77), E = []; for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) for (const d of [1, 2]) { const n = neighbor(c, r, d); if (n && !(d === 2 && r === 4)) E.push([Rn(), c, r, d, n]); }
  for (const [, c, r, d, n] of E.sort((a, b) => a[0] - b[0])) for (const f of [.3, .7]) {
    if (POSTS.length >= 14 || PLACES.some(p => p.key === edgeKey(c, r, d))) continue; const q = (c + r) % 2 ? 1 : -1, Q = DIRS[(d + 1) % 4], x = lerp(COLS[c], COLS[n[0]], f) + Q[0] * q * (RW + 1.35), z = lerp(ROWS[r], ROWS[n[1]], f) + Q[1] * q * (RW + 1.35);
    if (Math.abs(x) > 548 || z < -488 || z > 518 || POSTS.some(p => hyp(p.x - x, p.z - z) < 170) || SERVICES.some(s => hyp(s.px - x, s.pz - z) < 14) || AL.some(a => a.t === 'v' ? Math.abs(a.p - x) < 9 && z > a.lo - 4 && z < a.hi + 4 : Math.abs(a.p - z) < 9 && x > a.lo - 4 && x < a.hi + 4)) continue;
    POSTS.push({ x, z, d: q > 0 ? d : (d + 2) % 4, away: 0 }); break;
  }
}

function buildWorld(scene) {
  const R = seeded(20260), rr = (a, b) => a + (b - a) * R(), rp = a => a[Math.floor(R() * a.length)];
  // ---- 텍스처 ----
  W.noise = noiseTex();
  const cell = 128, drawFac = (kind, lit) => canvasTex(512, 512, x => {
    x.fillStyle = lit ? '#000' : '#fff'; x.fillRect(0, 0, 512, 512); const q = seeded(77 + kind);
    if (!lit && kind === 2) { x.fillStyle = '#d2c8c0'; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 64; j++) for (let i = -1; i < 17; i++) { const v = 170 + q() * 70 | 0; x.fillStyle = `rgb(${v},${v - 8},${v - 12})`; x.fillRect(i * 32 + (j % 2) * 16, j * 8, 30, 6.5); } }
    if (!lit && kind === 0) { x.fillStyle = '#0000001c'; for (let j = 0; j < 4; j++) x.fillRect(0, j * cell, 512, 5); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const a = i * cell, b = j * cell, on = q() < .45, t = q(), [wx, wy, ww, wh] = kind === 0 ? [14, 26, 100, 62] : kind === 1 ? [3, 4, 122, 116] : [32, 30, 64, 64];
      if (lit) { if (on) { const g = x.createLinearGradient(0, b + wy, 0, b + wy + wh); g.addColorStop(0, t < .7 ? '#ffce85' : '#cfe0ee'); g.addColorStop(1, t < .7 ? '#8a5c2a' : '#5f7484'); x.fillStyle = g; x.fillRect(a + wx + 4, b + wy + 4, ww - 8, wh - 8); x.fillStyle = '#0006'; if (t < .4) x.fillRect(a + wx + 4, b + wy + 4, ww * .3, wh - 8); } continue; }
      x.fillStyle = '#4a4d4e'; x.fillRect(a + wx, b + wy, ww, wh); // 창틀
      const g = x.createLinearGradient(a, b + wy, a + ww * .5, b + wy + wh); g.addColorStop(0, kind === 1 ? '#8fa4ad' : '#59666c'); g.addColorStop(.5, '#2b3439'); g.addColorStop(1, '#3f4b51'); x.fillStyle = g; x.fillRect(a + wx + 4, b + wy + 4, ww - 8, wh - 8);
      if (kind !== 1 && t < .5) { x.fillStyle = '#b9b2a255'; x.fillRect(a + wx + 4, b + wy + 4, ww * (.2 + t * .5), wh - 8); }
      x.fillStyle = '#4a4d4e'; if (kind !== 1) x.fillRect(a + wx + ww / 2 - 2, b + wy, 4, wh); else x.fillRect(a, b + 84, 128, 3);
      if (kind === 0) { x.fillStyle = '#9a9a96'; x.fillRect(a + 8, b + 92, 112, 5); for (let k = 0; k < 14; k++) x.fillRect(a + 10 + k * 8, b + 92, 2, 22); x.fillStyle = '#0003'; x.fillRect(a + 8, b + 114, 112, 6); }
      if (kind === 2) { x.fillStyle = '#a9a49a'; x.fillRect(a + wx - 4, b + wy + wh, ww + 8, 6); if (t > .55) { x.fillStyle = '#c4c2ba'; x.fillRect(a + 4, b + 84, 26, 22); x.fillStyle = '#55585a'; x.beginPath(); x.arc(a + 17, b + 95, 8, 0, 7); x.fill(); } }
      if (t > .4) { const h = 20 + t * 40; const k = x.createLinearGradient(0, b + wy + wh, 0, b + wy + wh + h); k.addColorStop(0, '#0004'); k.addColorStop(1, '#0000'); x.fillStyle = k; x.fillRect(a + wx + 8 + t * 40, b + wy + wh, 14, h); } // 빗물 자국
    }
  });
  const facMat = [0, 1, 2].map(k => { const m = drawFac(k), e = drawFac(k, true); for (const t of [m, e]) t.wrapS = t.wrapT = THREE.RepeatWrapping; return grit(new THREE.MeshLambertMaterial({ map: m, vertexColors: true, emissive: 0xffffff, emissiveMap: e, emissiveIntensity: 0 })); });
  const signCols = [['#8e2f26', '#e9e4d6'], ['#2c5a40', '#e9e4d6'], ['#24466e', '#e9e4d6'], ['#b8922f', '#1d1a14'], ['#cfcabb', '#8a231b'], ['#1f2021', '#d9b04a'], ['#6d4a55', '#eee6da'], ['#c9c5b8', '#1d4a38']];
  const names = [...SHOP_SIGNS, ...PLACES.map(p => p.n)];       // 64칸: 8 x 8
  const signTex = canvasTex(1024, 512, x => names.forEach((n, i) => {
    const a = i % 8 * 128, b = (i >> 3) * 64, place = i >= SHOP_SIGNS.length, c = place ? ['#1d6b47', '#fff'] : signCols[(i * 5 + (i >> 3)) % 8];
    x.fillStyle = c[0]; x.fillRect(a, b, 128, 64); x.fillStyle = c[1]; x.font = '40px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, a + 64, b + 34, 116);
  }));
  // 상점 이름 간판: 4칸 x 13줄, 칸마다 4:1
  const SW4 = 384, SH4 = 96, SR = 13, shopTex = canvasTex(SW4 * 4, SH4 * SR, x => SHOPS.forEach(([n, , cc], i) => {
    const a = i % 4 * SW4, b = (i >> 2) * SH4, [bg, fg, ln] = SHOP_COL[cc]; x.fillStyle = bg; x.fillRect(a, b, SW4, SH4); x.fillStyle = ln; x.fillRect(a, b + SH4 - 9, SW4, 9); x.fillStyle = fg; x.font = '62px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, a + SW4 / 2, b + 47, SW4 - 36);
  })); shopTex.anisotropy = 8;
  const uvShop = i => { const u = i % 4 / 4, v = 1 - (i >> 2) / SR; return [u + .002, v - 1 / SR + .002, u + .248, v - .002]; };
  // 동네 성격에 맞는 가게를 겹치지 않게 돌아가며 고른다
  const deck = {}, nextShop = st => { const k = SHOP_MIX[st] || SHOP_MIX.shop; let q = deck[st]; if (!q || !q.length) { q = deck[st] = SHOPS.map((s, i) => i).filter(i => k.includes(SHOPS[i][3])); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } } return q.pop(); };
  const uvSign = i => { const u = i % 8 / 8, v = 1 - (i >> 3) / 8; return [u + .002, v - .123, u + .123, v - .002]; };
  const M = W.mats = {
    vc: grit(new THREE.MeshLambertMaterial({ vertexColors: true })),
    plain: new THREE.MeshLambertMaterial({ vertexColors: true }),
    car: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x5a5a58 }),
    mark: grit(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })),
    leaf: new THREE.MeshLambertMaterial({ vertexColors: true }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    sign: new THREE.MeshLambertMaterial({ map: signTex, vertexColors: true, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0 }),
    shop: new THREE.MeshLambertMaterial({ map: shopTex, vertexColors: true, emissive: 0xffffff, emissiveMap: shopTex, emissiveIntensity: 0 }),
    f0: facMat[0], f1: facMat[1], f2: facMat[2],
  };
  const chunks = {};
  const at = (x, z, k = 'vc') => { const id = Math.floor((x + 720) / 180) + ',' + Math.floor((z + 720) / 180), c = chunks[id] || (chunks[id] = {}); return c[k] || (c[k] = new Builder(k === 'glow' || k === 'sign' || k === 'shop' || k === 'leaf')); };
  const panel = (x, y, z, w, h, d, i) => { // 방향 d를 바라보는 간판
    const n = DIRS[d], a = n[1] * w / 2, b = -n[0] * w / 2;
    at(x, z, 'sign').quad([x - a, y - h / 2, z - b], [x + a, y - h / 2, z + b], [x + a, y + h / 2, z + b], [x - a, y + h / 2, z - b], 0xd8d4c8, uvSign(i));
    at(x, z, 'sign').quad([x + a, y - h / 2, z + b], [x - a, y - h / 2, z - b], [x - a, y + h / 2, z - b], [x + a, y + h / 2, z + b], 0xd8d4c8, uvSign(i)); // 뒷면도 바로 읽히게
  };
  const tree = (x, z, s = 1, y = .1) => { at(x, z).add(UNIT.cyl6, 0x8a5a3a, x, y + 1.1 * s, z, .35 * s, 2.2 * s, .35 * s); for (const o of [-1, 1]) at(x, z, 'leaf').add(UNIT.leaf, rp([0xffffff, 0xd8d8d8, 0xb4b4b4]), x + o * .5 * s, y + (3.2 + o * .45) * s, z - o * .35 * s, rr(2, 2.7) * s, rr(1.9, 2.5) * s, rr(2, 2.7) * s, 0, R() * 6, 0); };
  const solid = (x0, z0, x1, z1) => W.solids.push([x0, z0, x1, z1]);
  const roof = (w, d, h, x, y, z, color = 0x4c5561) => { // 처마가 들린 기와지붕
    const b = at(x, z), W2 = w / 2, D2 = d / 2, rl = Math.max(.2, W2 - D2 * .55), up = h * .28;
    const top = [[x - rl, y + h, z], [x + rl, y + h, z]];
    b.quad([x - W2, y + up, z + D2], [x, y, z + D2], [x, y + h, z], top[0], color); b.quad([x, y, z + D2], [x + W2, y + up, z + D2], top[1], [x, y + h, z], color);
    b.quad([x, y, z - D2], [x - W2, y + up, z - D2], top[0], [x, y + h, z], color); b.quad([x + W2, y + up, z - D2], [x, y, z - D2], [x, y + h, z], top[1], color);
    b.quad([x + W2, y + up, z + D2], [x + W2, y + up, z - D2], top[1], top[1], color); b.quad([x - W2, y + up, z - D2], [x - W2, y + up, z + D2], top[0], top[0], color);
    b.box(rl * 2 + 1, .5, .6, 0x3a424c, x, y + h, z); b.box(w * .9, .7, d * .86, 0x2f7a68, x, y - .1, z);
  };
  const hanok = (w, d, h, x, y, z) => { const b = at(x, z); b.box(w, h, d, 0xf4e6cb, x, y + h / 2, z); for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) b.box(.5, h, .5, 0xb5442e, x - w / 2 + w * i / 4, y + h / 2, z + s * d / 2); roof(w * 1.3, d * 1.5, h * .75, x, y + h, z); };

  // ---- 땅, 강, 도로 ----
  const G = new Builder();
  G.flat(-1500, -1500, 1500, 4, -.3, 0x9cbf83); G.flat(-1500, 136, 1500, 1500, -.3, 0x9cbf83);
  G.quad([-1500, -4, 12], [1500, -4, 12], [1500, -.3, 4], [-1500, -.3, 4], 0xb9b4a6); G.quad([-1500, -.3, 136], [1500, -.3, 136], [1500, -4, 128], [-1500, -4, 128], 0xb9b4a6);
  scene.add(new THREE.Mesh(G.build(), M.vc));
  const water = W.water = new THREE.Mesh(new THREE.PlaneGeometry(3000, 124), new THREE.MeshPhongMaterial({ color: 0x46606a, specular: 0x8a8a80, shininess: 40 })); water.rotation.x = -Math.PI / 2; water.position.set(0, -3.4, 70); scene.add(water);
  for (let i = 0; i < 26; i++) { // 한강공원 둔치
    const x = -640 + i * 50, n = i % 2, w = 50, d = 14 + Math.sin(i * 1.3) * 6, z = n ? 10 + d / 2 : 130 - d / 2;
    if (Math.abs(((x + 540) % 120 + 120) % 120 - 60) > 48) continue;
    at(x, z).box(w, 1, d, 0x8fc777, x, -3.1, z); for (let k = 0; k < 3; k++) tree(x + rr(-20, 20), z + rr(-d / 2 + 2, d / 2 - 2), .8, -2.7);
  }
  for (const [x, s] of [[-60, 1.2], [-240, 1]]) { at(x, 70).cyl(17 * s, 1.4, 0x8fc777, x + 26, -3.1, 70); for (let k = 0; k < 7; k++) tree(x + 26 + rr(-11, 11), 70 + rr(-11, 11), .9, -2.6); }
  const road = 0x474a4c, white = 0xe8e6de, yellow = 0xd9a02a;
  const seg = (h, c, r) => {
    const a = h ? COLS[c] : ROWS[r], b = h ? COLS[c + 1] : ROWS[r + 1], o = h ? ROWS[r] : COLS[c], key = `${h ? 'h' : 'v'}:${c}:${r}`;
    const f = (k, u0, v0, u1, v1, y, col) => h ? at((a + b) / 2, o, k).flat(u0, o + v0, u1, o + v1, y, col) : at(o, (a + b) / 2, k).flat(o + v0, u0, o + v1, u1, y, col);
    f('vc', a + RW, -RW, b - RW, RW, 0, SCHOOL.has(key) ? 0x7a3f36 : road);
    const s = a + RW + 7, e = b - RW - 7;
    const uA = hasU(c, r, h ? 3 : 0), uB = hasU(h ? c + 1 : c, h ? r : r + 1, h ? 1 : 2), m0 = uA ? a + UZ[1] : s, m1 = uB ? b - UZ[1] : e;
    for (const v of [-.22, .22]) f('mark', m0, v - .07, m1, v + .07, .02, yellow);
    for (const [q0, q1, on] of [[s, m0, uA], [m1, e, uB]]) if (on) for (let u = q0; u < q1 - 1; u += 3) f('mark', u, -.1, u + 1.6, .1, .02, white); // 유턴 구역은 흰 점선
    // 노면 화살표: 1차로 좌회전·유턴, 2차로 직진·우회전
    for (const [n, d] of [[[c, r], h ? 3 : 0], [h ? [c + 1, r] : [c, r + 1], h ? 1 : 2]]) if (isSignal(n[0], n[1])) for (const L of [0, 1]) {
      const F = DIRS[d], Q = DIRS[(d + 1) % 4], ox = COLS[n[0]] - F[0] * (RW + 13) + Q[0] * LANE[L], oz = ROWS[n[1]] - F[1] * (RW + 13) + Q[1] * LANE[L], B = at(ox, oz, 'mark');
      const poly = pts => { for (let i = 1; i < pts.length - 1; i++) { const P = [pts[0], pts[i], pts[i + 1]].map(q => [ox + Q[0] * q[0] + F[0] * q[1], .022, oz + Q[1] * q[0] + F[1] * q[1]]); B.quad(P[0], P[1], P[2], P[2], white); } };
      const can = k => neighbor(n[0], n[1], (d + k) % 4), box = (x0, y0, x1, y1) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
      if (L === 0 && can(3)) { box(-.1, -2.2, .1, .6); box(-.55, .42, .1, .62); poly([[-1.15, .52], [-.5, .05], [-.5, 1]]); if (hasU(n[0], n[1], d)) { box(.35, -2.2, .5, -.4); poly([[.42, -2.9], [.75, -2.1], [.1, -2.1]]); } }
      if (L === 1) { if (can(0)) { box(-.1, -2.2, .1, .9); poly([[0, 2], [-.45, .8], [.45, .8]]); } if (can(1)) { box(-.1, -.9, .6, -.7); poly([[1.15, -.8], [.5, -.35], [.5, -1.25]]); if (!can(0)) box(-.1, -2.2, .1, -.7); } }
    }
    for (const v of [-RW + .25, RW - .25]) f('mark', s, v - .07, e, v + .07, .02, white);
    for (const v of [-3.5, 3.5]) for (let u = s; u < e - 3; u += 8) f('mark', u, v - .08, u + 3.5, v + .08, .02, white);
    // 땜질 자국, 맨홀, 타이어 자국
    for (let i = 0; i < 4; i++) { const u = rr(s, e - 8), v = rr(-6, 3); f('mark', u, v, u + rr(2, 7), v + rr(1, 2.6), .008, R() < .5 ? 0x35383a : 0x53565a); }
    for (const v of [-6.1, -4.3, -2.7, -.95, .95, 2.7, 4.3, 6.1]) f('mark', a + RW, v - .16, b - RW, v + .16, .006, 0x3b3e40);
    // 횡단보도와 정지선
    for (const [n, sg, near] of [[h ? [c, r] : [c, r], 1, a], [h ? [c + 1, r] : [c, r + 1], -1, b]]) {
      if (!isSignal(n[0], n[1])) continue;
      const p = q => near + sg * q, mm = (q0, q1) => [Math.min(p(q0), p(q1)), Math.max(p(q0), p(q1))];
      const [z0, z1] = mm(RW + 1, RW + 4.4); for (let v = -RW + .6; v < RW - .4; v += 1.3) f('mark', z0, v, z1, v + .7, .02, white);
      const [l0, l1] = mm(RW + 5.4, RW + 5.9), side = (h ? 1 : -1) * -sg; // 우측통행: 들어오는 차선
      f('mark', l0, side > 0 ? .3 : -RW + .3, l1, side > 0 ? RW - .3 : -.3, .02, white);
    }
    // 단속 카메라와 제한속도 표지
    if (SPEEDCAM.has(key)) {
      const m = (a + b) / 2, lim = limitOf(key);
      for (const d of h ? [1, 3] : [0, 2]) {
        const F = DIRS[d], Q = DIRS[(d + 1) % 4], cx = h ? m : o, cz = h ? o : m, px = cx + Q[0] * (RW + .8), pz = cz + Q[1] * (RW + .8), B = at(px, pz);
        B.cyl(.14, 6.6, 0x8d949c, px, 3.3, pz); B.box(h ? .2 : 6, .2, h ? 6 : .2, 0x8d949c, px - Q[0] * 3, 6.4, pz - Q[1] * 3);
        B.box(.7, .6, .7, 0x33373d, px - Q[0] * 4.2, 6, pz - Q[1] * 4.2); at(px, pz, 'glow').sph(.16, .16, .16, 0xff4236, px - Q[0] * 4.2 - F[0] * .4, 6, pz - Q[1] * 4.2 - F[1] * .4);
        W.limitSigns.push([px - Q[0] * 1.7 - F[0] * .25, 5.3, pz - Q[1] * 1.7 - F[1] * .25, (d + 2) % 4, lim]);
      }
    }
  };
  W.limitSigns = [];
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
    at(COLS[c], ROWS[r]).flat(COLS[c] - RW, ROWS[r] - RW, COLS[c] + RW, ROWS[r] + RW, 0, road);
    if (hasH(c, r)) seg(true, c, r); if (hasV(c, r)) seg(false, c, r);
  }
  // ---- 인도 ----
  const walk = (x0, z0, x1, z1) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; at(x, z).box(x1 - x0, .45, z1 - z0, 0xd9cdb8, x, -.07, z); solid(x0, z0, x1, z1); };
  const nearStop = (x, z) => [...PLACES, ...SERVICES].some(p => hyp(p.px - x, p.pz - z) < 7) || alleyAt(x, z, 1.6) || POSTS.some(p => hyp(p.x - x, p.z - z) < 5);
  const street = (x0, z0, x1, z1) => { // 가로수와 가로등
    const h = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = h ? x1 - x0 : z1 - z0;
    for (let s = 14, i = 0; s < L - 12; s += 13, i++) {
      const x = h ? x0 + s : x0, z = h ? z0 : z0 + s; if (nearStop(x, z)) continue;
      if (i % 3 === 1) { at(x, z).cyl(.11, 5.4, 0x6d747c, x, 2.7, z); at(x, z).box(h ? .3 : 1.6, .15, h ? 1.6 : .3, 0x6d747c, x, 5.4, z); at(x, z, 'glow').sph(.34, .22, .34, 0xffe9b0, x, 5.25, z); W.lamps.push([x, z]); }
      else tree(x, z, .85);
    }
  };
  W.lamps = [];
  const wires = (x0, z0, x1, z1) => { // 전봇대와 전깃줄
    const h = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = h ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 36)); if (L < 30) return;
    for (let i = 0; i < n; i++) { const s = 12 + i * (L - 24) / n, q = (L - 24) / n, x = h ? x0 + s : x0, z = h ? z0 : z0 + s, b = at(x, z); if (!alleyAt(x, z, .6)) b.cyl(.15, 8.6, 0x8b8a85, x, 4.3, z); b.box(h ? .14 : 1.7, .14, h ? 1.7 : .14, 0x55585a, x, 8, z); b.box(.5, .8, .5, 0x6a6d6e, x, 6.8, z); for (const [o, y] of [[-.7, 8.1], [0, 7.4], [.7, 8.1]]) b.box(h ? q : .035, .035, h ? .035 : q, 0x1c1d1e, x + (h ? q / 2 : o), y - .1, z + (h ? o : q / 2)); }
  };
  // ---- 건물 ----
  const pastel = [0xf6d9b8, 0xf2b8a0, 0xf7e7b4, 0xcfe3c8, 0xbfdce6, 0xe8c9d6, 0xe9e2d2, 0xe7b98c], glass = [0xd6ecf5, 0xbfd9e6, 0xe4e4ea, 0xcfe0d8];
  const claim = {};
  const nameBoard = (x, y, z, w, dir, i) => { // 가게 이름 간판: 뒤판과 글자판
    const n = DIRS[dir], a = n[1] * w / 2, b = -n[0] * w / 2, h = w / 4; at(x, z).box(n[0] ? .3 : w + .24, h + .24, n[0] ? w + .24 : .3, 0x24282a, x - n[0] * .17, y, z - n[1] * .17);
    at(x, z, 'shop').quad([x - a, y - h / 2, z - b], [x + a, y - h / 2, z + b], [x + a, y + h / 2, z + b], [x - a, y + h / 2, z - b], 0xffffff, uvShop(i));
  };
  const shopFront = (x, z, w, d, dir, h, style) => {
    const n = DIRS[dir], off = (n[0] ? w : d) / 2, L = (n[0] ? d : w), fx = x + n[0] * (off + .06), fz = z + n[1] * (off + .06), b = at(x, z);
    b.box(n[0] ? .3 : L * .86, 2.3, n[0] ? L * .86 : .3, 0x4f6f80, fx, 1.35, fz);
    b.box(n[0] ? 1.3 : L * .9, .25, n[0] ? L * .9 : 1.3, rp([0xe2483d, 0x2f9e5b, 0xffd23f, 0x2f7fc1, 0xff8f6b]), fx + n[0] * .5, 2.75, fz + n[1] * .5);
    const k = L > 21 ? 3 : L > 12 ? 2 : 1, ids = []; for (let i = 0; i < k; i++) { const o = (i - (k - 1) / 2) * L * .9 / k, s = nextShop(style); ids.push(s); nameBoard(fx + n[0] * .5 + (n[0] ? 0 : o), 3.85, fz + n[1] * .5 + (n[0] ? o : 0), Math.min(6.2, L * .9 / k - .5), dir, s); if (i) b.box(.34, 2.6, .34, 0x3a3f42, fx + (n[0] ? 0 : o - L * .45 / k), 1.4, fz + (n[0] ? o - L * .45 / k : 0)); }
    if (h > 9) ids.slice(0, 2).forEach((s, i) => { const t = SHOPS[s][1]; if (t >= 0) panel(fx + n[0] * 1.1 + (n[0] ? 0 : L * .46), 6.1 + i * 1.7, fz + n[1] * 1.1 + (n[0] ? L * .46 : 0), 2.4, 1.4, (dir + 1) % 4, t); }); // 길을 따라가며 보이는 돌출 간판
  };
  const bldg = (style, x, z, w, d, dir) => {
    if (style === 'hanok') { hanok(w * .72, d * .6, 3.6, x, .1, z); const n = DIRS[dir], q = (n[0] ? w * .36 : d * .3) + .35; nameBoard(x + n[0] * q, 2.9, z + n[1] * q, 4, dir, nextShop('hanok')); return; }
    const h = style === 'office' ? rr(20, 58) : style === 'shop' ? rr(9, 20) : rr(7, 13), ou = Math.floor(R() * 4) / 4;
    at(x, z, style === 'office' ? 'f1' : style === 'shop' ? 'f0' : 'f2').facade(w, h, d, rp(style === 'office' ? glass : pastel), x, .1, z, ou);
    const b = at(x, z); b.box(w + .5, .7, d + .5, style === 'office' ? 0xaab7bf : 0xe9e0cf, x, h + .35, z); b.box(w - .8, .2, d - .8, style === 'office' ? 0x8b979e : 0x5aa57a, x, h + .75, z);
    if (style !== 'office') b.cyl(1.2, 1.8, rp([0xf2c94c, 0x5b9bd5]), x + rr(-w / 4, w / 4), h + 1.7, z + rr(-d / 4, d / 4)); else b.box(4, 2.4, 4, 0x9aa5ab, x, h + 2, z);
    if (style !== 'villa' || R() < .5) shopFront(x, z, w, d, dir, h, style);
  };
  // 골목 바닥과 소품: 담장, 실외기, 쓰레기봉투, 스쿠터, 보안등
  const alleyDress = (A, c, r, style) => {
    for (const a of AL) {
      if (a.c !== c || a.r !== r) continue; const v = a.t === 'v', o = v ? A.h : A.v, P = (s, q) => v ? [a.p + q, s] : [s, a.p + q], spans = !v && o !== null ? [[a.lo, o - AH], [o + AH, a.hi]] : [[a.lo, a.hi]];
      for (const [lo, hi] of spans) { const p = P(lo, -AH), q = P(hi, AH); at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2).flat(p[0], p[1], q[0], q[1], .004, 0x3f4143); const g = P(lo, -.18), k = P(hi, .18); at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 'mark').flat(g[0], g[1], k[0], k[1], .02, 0x2c2e30); }
      for (let s = a.lo + 9, i = 0; s < a.hi - 9; s += 7.5, i++) {
        if (o !== null && Math.abs(s - o) < AH + 4) continue; const sd = R() < .5 ? -1 : 1, [x, z] = P(s, sd * (AH - .32)), b = at(x, z), bx = (l, h, w, col, y, ds = 0) => { const [X, Z] = P(s + ds, sd * (AH - .32)); b.box(v ? w : l, h, v ? l : w, col, X, y, Z); }, k = R();
        if (i % 4 === 1) { b.cyl(.11, 6, 0x8b8a85, x, 3, z); const [lx, lz] = P(s, sd * (AH - 1)); at(x, z, 'glow').sph(.24, .16, .24, 0xffe2a0, lx, 5.3, lz); W.lamps.push([lx, lz]); for (const y of [5.6, 5.9]) { const [m0, m1] = P(s, 0); b.box(v ? AH * 2 : .03, .03, v ? .03 : AH * 2, 0x1c1d1e, m0, y, m1); } }
        else if (k < .25) { bx(.9, .7, .4, 0xb8bab6, 2.6); bx(.9, .7, .4, 0xa9aba7, 3.6, 1.1); }
        else if (k < .45) for (let j = 0; j < 3; j++) b.sph(.3, .26, .28, [0x2b2d2e, 0xd8d6cc, 0x3c5a48][j], x + (v ? 0 : j * .5), .24, z + (v ? j * .5 : 0));
        else if (k < .65) { bx(1.3, .3, .3, rp([0x7a2a22, 0x2a3a55, 0x3a3c3e]), .62); bx(.3, .5, .28, 0x202224, .3, -.5); bx(.3, .5, .28, 0x202224, .3, .5); bx(.1, .5, .5, 0x33363a, 1, .55); }
        else if (k < .85 && style !== 'apt') { const [X, Z] = P(s, sd * (AH - .7)); panel(X, 3.5, Z, 1.3, .9, v ? 0 : 1, Math.floor(R() * 32)); }
        else bx(.5, .9, .5, 0x4d6b57, .45);
      }
      if (style === 'apt' || style === 'office') for (const sd of [-1, 1]) for (let s = a.lo + SW + 25; s < a.hi - SW - 25; s += 6) { if (o !== null && Math.abs(s + 3 - o) < AH + 3.4) continue; const [x, z] = P(s + 3, sd * (AH + .2)); at(x, z).box(v ? .24 : 6, 1.5, v ? 6 : .24, style === 'apt' ? 0x8a8578 : 0x74706a, x, .75, z); }
    }
  };
  const block = (style, c, r) => {
    const x0 = COLS[c] + RW + SW, x1 = COLS[c + 1] - RW - SW, z0 = ROWS[r] + RW + SW, z1 = ROWS[r + 1] - RW - SW, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    const svc = SERVICES.filter(s => s.bx > x0 && s.bx < x1 && s.bz > z0 && s.bz < z1);
    if (LAND[style]) { LAND[style](cx, cz, w, d); return; }
    const A = ALLEYS[c + ',' + r], cut = (lo, hi, p) => p === null ? [[lo, hi]] : [[lo, p - AH], [p + AH, hi]];
    for (const [a, b] of cut(x0, x1, A.v)) for (const [e, f] of cut(z0, z1, A.h)) at((a + b) / 2, (e + f) / 2).box(b - a, .2, f - e, 0xc9c3ae, (a + b) / 2, .08, (e + f) / 2);
    alleyDress(A, c, r, style);
    if (style === 'apt') {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
        const x = cx + (i - .5) * w * .5, z = cz + (j - 1) * d * .36; if (svc.some(s => hyp(s.bx - x, s.bz - z) < 26)) continue;
        const h = rr(28, 46), col = rp([0xf7efe0, 0xf3e3c8, 0xe6ecec, 0xf6dfd2]); at(x, z, 'f0').facade(w * .4, h, 11, col, x, .1, z, i / 4);
        const b = at(x, z); b.box(w * .4 + .6, 1, 11.6, rp([0x4a8f7b, 0xd9764a, 0x4b7bb0]), x, h + .5, z); b.box(5, 3, 5, col, x, h + 2.2, z); b.box(.4, h * .5, 5, rp([0x4a8f7b, 0xd9764a, 0x4b7bb0]), x - w * .2 - .1, h * .68, z);
      }
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) if (!alleyAt(x0 + 5 + i * w / 9, cz + s * (d / 2 - 2.5), 1.5)) tree(x0 + 5 + i * w / 9, cz + s * (d / 2 - 2.5), .8);
      return;
    }
    const nx = 4, nz = 4, lw = w / nx, ld = d / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const inner = i > 0 && i < 3 && j > 0 && j < 3, x = x0 + (i + .5) * lw, z = z0 + (j + .5) * ld;
      if (svc.some(s => Math.abs(s.bx - x) < 18 && Math.abs(s.bz - z) < 18)) continue;
      if (inner && style === 'office') continue;
      // 골목에 닿는 쪽은 골목 폭만큼 물러난다
      let a = x0 + i * lw, b = a + lw, e = z0 + j * ld, f = e + ld, face = -1; const near = (u, p) => p !== null && Math.abs(u - p) < .5;
      if (near(b, A.v)) { b -= AH; face = 1; } if (near(a, A.v)) { a += AH; face = 3; } if (near(f, A.h)) { f -= AH; if (face < 0) face = 2; } if (near(e, A.h)) { e += AH; if (face < 0) face = 0; }
      const m = () => rr(.3, 1.6), a1 = a + m(), b1 = b - m(), e1 = e + m(), f1 = f - m(), X = (a1 + b1) / 2, Z = (e1 + f1) / 2;
      if (inner) { if (face < 0 && R() < .5) tree(X, Z, 1.1); else bldg(style === 'hanok' ? 'hanok' : 'villa', X, Z, b1 - a1, f1 - e1, face < 0 ? 0 : face); continue; }
      bldg(style, X, Z, b1 - a1, f1 - e1, j === 0 ? 0 : j === 3 ? 2 : i === 0 ? 3 : 1);
    }
  };
  const park = (cx, cz, w, d, n) => { at(cx, cz).box(w, .3, d, 0x93cb7a, cx, .1, cz); for (let i = 0; i < n; i++) tree(cx + rr(-w / 2 + 3, w / 2 - 3), cz + rr(-d / 2 + 3, d / 2 - 3), rr(.9, 1.6)); };
  const LAND = {
    '': () => {},
    namsan(cx, cz) {
      cx = 60; const b = at(cx, cz); at(cx - 60, cz).box(218, .3, 98, 0x93cb7a, cx, .1, cz);
      b.add(UNIT.sph, 0x7fb56a, cx, 0, cz, 200, 64, 92);
      for (let i = 0; i < 130; i++) { const a = R() * TAU, q = Math.sqrt(R()) * .97, x = cx + Math.cos(a) * q * 100, z = cz + Math.sin(a) * q * 46; tree(x, z, rr(1, 1.7), 32 * Math.sqrt(1 - q * q) - .5); }
      b.cyl(7, 4, 0xe8e4da, cx, 33, cz); b.cyl(1.9, 34, 0xf3f1ea, cx, 50, cz); b.cyl(5.4, 3, 0xf3f1ea, cx, 62, cz); b.cyl(6, 3, 0x567f96, cx, 65, cz); b.cyl(4.6, 3, 0xf3f1ea, cx, 68, cz); b.cyl(.8, 20, 0xe2604a, cx, 79, cz); b.cyl(.3, 12, 0xf3f1ea, cx, 94, cz);
      at(cx, cz, 'glow').cyl(6.1, .6, 0x6fd0ff, cx, 66.8, cz); at(cx, cz, 'glow').sph(.7, .7, .7, 0xff5b4a, cx, 100, cz);
    },
    ddp(cx, cz, w, d) { const b = at(cx, cz); b.box(w, .2, d, 0xb9c9a4, cx, .1, cz); b.sph(40, 13, 24, 0xc9d0d6, cx - 4, 0, cz - 12); b.sph(26, 10, 30, 0xd9dfe3, cx + 18, 0, cz + 12); b.sph(18, 7, 14, 0xbfc7ce, cx - 26, 0, cz + 26); at(cx, cz, 'glow').box(44, .5, .4, 0xd6f3ff, cx - 4, 3, cz - 36); },
    cityhall(cx, cz, w, d) { const b = at(cx, cz); b.box(w, .3, d, 0xbdb5a2, cx, .1, cz); b.cyl(20, .3, 0x7fc466, cx, .35, cz + 24); b.box(56, 12, 14, 0xd8cfbd, cx, 6, cz - 8); b.box(12, 20, 12, 0xd8cfbd, cx, 10, cz - 8); b.cyl(4, 4, 0x6d8f86, cx, 22, cz - 8); at(cx, cz, 'f1').facade(70, 26, 14, 0xc5e4ee, cx, .1, cz - 34); b.add(UNIT.cyl, 0x9fcbd9, cx, 25, cz - 34, 14, 70, 20, 0, 0, Math.PI / 2); for (let i = 0; i < 8; i++) tree(cx - 42 + i * 12, cz + 44, .9); },
    station(cx, cz, w, d) { const b = at(cx, cz), x = cx + 26; b.box(w, .2, d, 0xc2b9a5, cx, .1, cz); b.box(26, 13, 58, 0xb7573f, x, 6.5, cz - 8); b.box(27, 1, 59, 0xece2cc, x, 13, cz - 8); b.box(28, 17, 16, 0xc4634a, x, 8.5, cz - 8); b.add(UNIT.sph, 0x5b9484, x, 17, cz - 8, 15, 14, 15); b.cyl(1, 4, 0xece2cc, x, 25, cz - 8); at(cx, cz, 'f1').facade(40, 22, 84, 0xd6ecf5, cx - 24, .1, cz); b.box(41, 1, 85, 0xaab7bf, cx - 24, 22.5, cz); b.box(14, 6, 9, 0xc9bda3, x, 3, cz + 36); hanok(12, 6, 4, x, 6, cz + 36); },
    park(cx, cz, w, d) { park(cx, cz, w, d, 62); at(cx, cz).cyl(15, .2, 0x6fc0d8, cx, .3, cz); },
    assembly(cx, cz, w, d) { park(cx, cz, w, d, 16); const b = at(cx, cz); b.box(66, 2, 46, 0xe5ded0, cx, 1, cz); b.box(54, 13, 34, 0xefe9dc, cx, 8, cz); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.box(1.8, 14, 1.8, 0xdcd4c2, cx - 28 + i * 7, 9, cz + s * 20); for (const s of [-1, 1]) for (let j = 0; j < 5; j++) b.box(1.8, 14, 1.8, 0xdcd4c2, cx + s * 30, 9, cz - 16 + j * 8); b.box(64, 1.8, 44, 0xe5ded0, cx, 16.5, cz); b.cyl(13, 3, 0xdcd4c2, cx, 18.5, cz); b.add(UNIT.sph, 0x6fa391, cx, 19.5, cz, 27, 18, 27); },
    b63(cx, cz, w, d) { at(cx, cz).box(w, .2, d, 0xc9c3ae, cx, .1, cz); at(cx, cz, 'f1').facade(24, 92, 18, 0xffc36a, cx + 14, .1, cz + 14); at(cx, cz).box(24.6, 2, 18.6, 0xb8742a, cx + 14, 93, cz + 14); at(cx, cz, 'f1').facade(44, 9, 34, 0xf2c98a, cx + 4, .1, cz + 14); for (const [x, z] of [[-30, -28], [0, -30], [30, -28], [-34, 20]]) bldg('office', cx + x, cz + z, 21, 20, z < 0 ? 0 : 3); },
    terminal(cx, cz, w, d) { const b = at(cx, cz); b.box(w, .2, d, 0xc2b9a5, cx, .1, cz); at(cx, cz, 'f1').facade(74, 15, 34, 0xe4e4ea, cx, .1, cz + 24); b.box(78, 2, 38, 0x3f7fb5, cx, 16, cz + 24); at(cx, cz, 'f1').facade(30, 52, 26, 0xd6ecf5, cx + 24, .1, cz - 22); b.box(31, 1, 27, 0xaab7bf, cx + 24, 52.5, cz - 22); for (let i = 0; i < 4; i++) { b.box(3, 3.2, 11, rp([0xe2483d, 0x2f9e5b, 0xf2c94c]), cx - 36 + i * 10, 2.1, cz - 20); b.box(3.05, 1, 9, 0x33434f, cx - 36 + i * 10, 2.7, cz - 20); } },
    coex(cx, cz, w, d) { const b = at(cx, cz); b.box(w, .2, d, 0xc9c3ae, cx, .1, cz); at(cx, cz, 'f1').facade(78, 18, 44, 0xbfe3e6, cx, .1, cz + 18); b.add(UNIT.cyl, 0xd3ecef, cx, 18, cz + 18, 26, 78, 44, 0, 0, Math.PI / 2); at(cx, cz, 'f1').facade(22, 66, 22, 0xcfe0f5, cx - 28, .1, cz - 28); b.box(23, 1, 23, 0x8b979e, cx - 28, 66.6, cz - 28); at(cx, cz, 'f1').facade(24, 40, 20, 0xe4e4ea, cx + 26, .1, cz - 28); b.box(25, 1, 21, 0x8b979e, cx + 26, 40.6, cz - 28); },
    tower(cx, cz, w, d) { const b = at(cx, cz); park(cx, cz, w, d, 14); at(cx, cz, 'f1').facade(74, 14, 36, 0xe4e4ea, cx, .1, cz + 24); b.box(75, 1, 37, 0xaab7bf, cx, 14.6, cz + 24); let y = 0; for (let i = 0; i < 9; i++) { const s = 25 - i * 2.1; at(cx, cz, 'f1').facade(s, 15, s, 0xdcebf5, cx, y, cz - 16, i % 4 / 4); y += 15; } for (const s of [-1, 1]) b.box(2.2, 13, 6, 0xdcebf5, cx + s * 2.6, y + 6, cz - 16); at(cx, cz, 'glow').box(1.5, 1, 5, 0xfff0c0, cx, y + .5, cz - 16); },
    snu(cx, cz, w, d) { park(cx, cz, w, d, 44); const b = at(cx, cz), z = cz - 34, c = 0x5d7f94; b.box(1.4, 17, 1.4, c, cx - 4, 7.6, z, 0, 0, -.45); b.box(1.4, 17, 1.4, c, cx + 4, 7.6, z, 0, 0, .45); b.box(1.4, 20, 1.4, c, cx + 9.5, 10, z); b.box(7, 1.4, 1.4, c, cx + 11, 9, z); for (const x of [-26, 26]) bldg('villa', cx + x, cz + 20, 30, 16, 0); },
    sac(cx, cz, w, d) { park(cx, cz, w, d, 34); const b = at(cx, cz); b.cyl(21, 11, 0xe9e0cf, cx, 5.5, cz); b.cyl(29, 1.2, 0xc9b796, cx, 11.5, cz); b.add(new THREE.CylinderGeometry(.32, .5, 1, 20), 0xd9c9a8, cx, 16, cz, 34, 8, 34); },
    olympic(cx, cz, w, d) { park(cx, cz, w, d, 50); const b = at(cx, cz), z = cz - 34; for (const s of [-1, 1]) { b.box(4, 13, 7, 0xe5ded0, cx + s * 9, 6.5, z); b.box(17, 1.2, 12, 0x3f8f7d, cx + s * 11, 14.6, z, 0, 0, s * .2); } at(cx, cz, 'glow').sph(.6, .8, .6, 0xffa53d, cx, 1.6, z); b.cyl(1, 1.2, 0xc9b796, cx, .7, z); at(cx, cz).cyl(14, .2, 0x6fc0d8, cx, .3, cz + 14); },
  };
  for (let r = 0; r < NR - 1; r++) {
    if (r === 4) continue;
    for (let c = 0; c < NC - 1; c++) {
      if (r === 2 && c === 5) continue;
      const c2 = r === 2 && c === 4 ? 6 : c + 1, x0 = COLS[c] + RW, x1 = COLS[c2] - RW, z0 = ROWS[r] + RW, z1 = ROWS[r + 1] - RW;
      const A = ALLEYS[c + ',' + r] || { v: null, h: null }, cut = (lo, hi, p) => p === null ? [[lo, hi]] : [[lo, p - AH], [p + AH, hi]];
      for (const [a, b] of cut(x0, x1, A.v)) for (const [e, f] of cut(z0, z1, A.h)) walk(a, e, b, f); street(x0, z0 + 1, x1, z0 + 1); street(x0, z1 - 1, x1, z1 - 1); street(x0 + 1, z0, x0 + 1, z1); street(x1 - 1, z0, x1 - 1, z1);
      if (!['namsan', 'park', 'olympic', 'office'].includes(BLOCK[r][c])) { wires(x0, z1 - 2.6, x1, z1 - 2.6); if (R() < .5) wires(x1 - 2.6, z0, x1 - 2.6, z1); }
      block(BLOCK[r][c], c, r);
    }
  }
  // 강변 산책로와 난간, 다리
  const bs = Object.keys(BRIDGES).map(Number), xs = [-560, ...bs.flatMap(c => [COLS[c] - RW, COLS[c] + RW]), 560];
  for (let i = 0; i < xs.length; i += 2) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 2) continue; solid(a, -3, b, 143);
    for (const [z0, z1, zr] of [[-3, 4, 3.6], [136, 143, 136.4]]) { const x = (a + b) / 2; for (let k = a; k < b; k += 60) { const e = Math.min(b, k + 60), m = (k + e) / 2; at(m, z0).box(e - k, .45, z1 - z0, 0xd9cdb8, m, -.07, (z0 + z1) / 2); at(m, z0).box(e - k, .12, .12, 0x6f9fb0, m, 1.1, zr); at(m, z0).box(e - k, .1, .1, 0x6f9fb0, m, .65, zr); for (let q = k + 2; q < e; q += 4) at(q, z0).box(.12, 1, .12, 0x6f9fb0, q, .6, zr); } street(a, z0 < 0 ? -2 : 142, b, z0 < 0 ? -2 : 142); }
  }
  const bcol = { 1: 0xe9e4d8, 3: 0xe7c46a, 4: 0xd9d4c6, 5: 0xc9d3da, 6: 0x9fb7c4, 7: 0xdf5b49, 9: 0xd8cdb4 };
  for (const c of bs) {
    const x = COLS[c], b = at(x, 70), k = bcol[c]; b.box(22, 1.1, 132, k, x, -.62, 70);
    for (const s of [-1, 1]) { b.box(SW, .4, 132, 0xd9cdb8, x + s * (RW + 2), 0, 70); b.box(.2, .2, 132, k, x + s * 10.8, 1.2, 70); b.box(.15, .15, 132, k, x + s * 10.8, .7, 70); for (let z = 6; z < 136; z += 5) b.box(.2, 1.2, .2, k, x + s * 10.8, .6, z); }
    for (let z = 22; z < 130; z += 24) b.box(14, 4, 3, 0xb9b4a6, x, -2.8, z);
    if (c === 4) for (const s of [-1, 1]) for (const z0 of [36, 104]) for (let i = 0; i <= 12; i++) { const t = i / 12, y = Math.sin(t * Math.PI) * 9, z = z0 - 28 + t * 56; b.box(.9, 1.1, 5.4, 0xd9d4c6, x + s * 10.9, y + 1, z, 0, Math.cos(t * Math.PI) * .46); b.box(.2, y + .5, .2, 0xd9d4c6, x + s * 10.9, y / 2 + .5, z); }
    if (c === 7) for (const s of [-1, 1]) { b.box(.6, .6, 132, k, x + s * 10.9, 7, 70); for (let i = 0; i < 12; i++) { const z = 9.5 + i * 11; b.box(.5, 12.6, .5, k, x + s * 10.9, 3.9, z, 0, i % 2 ? .86 : -.86); } }
    if (c === 1 || c === 9) for (const z of [44, 96]) for (const s of [-1, 1]) { b.box(1.2, 18, 1.2, k, x + s * 10.9, 9, z); for (const e of [-22, -12, 12, 22]) b.box(.18, .18, hyp(e, 16), k, x + s * 10.9, 9, z + e / 2, 0, Math.atan2(16, Math.abs(e)) * Math.sign(e)); }
    for (let z = 14; z < 132; z += 26) for (const s of [-1, 1]) { b.cyl(.1, 5.4, 0x6d747c, x + s * 8.2, 2.7, z); at(x, 70, 'glow').sph(.34, .22, .34, 0xffe9b0, x + s * 7.6, 5.3, z); W.lamps.push([x + s * 7.6, z]); }
  }
  // 반포대교 무지개 분수 (밤에만)
  const fb = new Builder(true), rain = [0xff5d5d, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0xb197fc];
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) for (let k = 0; k < 6; k++) { const t = (k + .5) / 6; fb.box(.35, 1.5, .5, rain[(i >> 2) % 6], COLS[5] + s * (11 + t * 9), .5 + t * 2 - t * t * 5.5, 16 + i * 4.2, 0, 0, s * (.8 + t * .5)); }
  W.fountain = new THREE.Mesh(fb.build(), M.glow); scene.add(W.fountain);
  // ---- 외곽 ----
  const E = 540 + RW, N0 = ROWS[0] - RW, S0 = ROWS[NR - 1] + RW;
  const rim = (x0, z0, x1, z1) => walk(x0, z0, x1, z1);
  rim(-E - 30, N0 - 30, E + 30, N0); rim(-E - 30, S0, E + 30, S0 + 30); rim(-E - 30, N0, -E, 4); rim(-E - 30, 136, -E, S0); rim(E, N0, E + 30, 4); rim(E, 136, E + 30, S0);
  solid(-700, 4, -E, 136); solid(E, 4, 700, 136);
  for (let x = -E + 12; x < E; x += 25) { if (x < -190 || x > 80) bldg(rp(['villa', 'shop', 'villa']), x, N0 - 16, 21, 19, 2); bldg(rp(['shop', 'office', 'villa']), x, S0 + 16, 21, 19, 0); }
  for (let z = N0 + 12; z < S0; z += 25) if (z < -8 || z > 150) { bldg(rp(['villa', 'shop']), -E - 16, z, 19, 21, 1); bldg(rp(['villa', 'shop']), E + 16, z, 19, 21, 3); }
  // 경복궁
  const px = -60, pz = N0 - 12;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = px + s * (28 + i * 26); at(x, pz).box(26, 5, 2, 0xd9c9a8, x, 2.5, pz); at(x, pz).box(26.4, .7, 3, 0x4c5561, x, 5.2, pz); }
  at(px, pz).box(32, 8, 9, 0xd0c4ab, px, 4, pz); for (const i of [-1, 0, 1]) { at(px, pz).box(5, 5.6, 9.2, 0x4b3428, px + i * 9.5, 2.8, pz); at(px, pz).add(UNIT.cyl, 0x4b3428, px + i * 9.5, 5.4, pz, 5, 9.2, 3, Math.PI / 2); }
  hanok(26, 7, 4, px, 8, pz); hanok(20, 5, 3, px, 14.4, pz);
  at(px, pz - 60).box(170, .4, 110, 0xd9cdb0, px, 0, pz - 60); at(px, pz - 60).box(50, 3, 34, 0xe0d8c5, px, 1.5, pz - 56); hanok(34, 20, 7, px, 3, pz - 56); hanok(26, 14, 4, px, 14, pz - 56);
  for (const x of [-62, 62]) hanok(14, 22, 4, px + x, .2, pz - 50); for (let i = 0; i < 26; i++) tree(px + rr(-84, 84), pz - rr(84, 112), 1.4);
  // ---- 산 ----
  const mt = new Builder(true); for (const [x, z, w, h] of [[-60, -800, 300, 150], [120, -880, 420, 210], [-300, -850, 360, 170], [330, -820, 340, 130], [-560, -800, 320, 110], [600, -780, 320, 110], [-160, 900, 440, 170], [160, 860, 340, 110], [-460, 880, 320, 100], [480, 900, 360, 90]]) { mt.add(UNIT.blob, 0xffffff, x, 0, z, w, h * 2, w * .6, 0, x, 0); mt.add(UNIT.blob, 0xeeeeee, x + w * .3, 0, z + 10, w * .7, h * 1.4, w * .5, 0, z, 0); }
  W.mount = new THREE.Mesh(mt.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); scene.add(W.mount);
  // ---- 지역 표지판 ----
  PLACES.forEach((p, i) => { const b = at(p.px, p.pz), fx = p.px + p.R[0] * 1.5, fz = p.pz + p.R[1] * 1.5; b.cyl(.1, 4, 0x6d747c, fx, 2, fz); for (const d of [p.dir, (p.dir + 2) % 4]) panel(fx + DIRS[d][0] * .1, 4, fz + DIRS[d][1] * .1, 3.4, 1.3, d, 32 + i); at(p.bx, p.bz); });
  // ---- 서비스 건물 ----
  for (const s of SERVICES) {
    const b = at(s.bx, s.bz), f = (s.dir + 3) % 4, n = DIRS[f], fx = s.bx + n[0] * 7, fz = s.bz + n[1] * 7;
    const bx = (u, h, v, col, a, y, c) => { const t = DIRS[(f + 1) % 4]; b.box(n[0] ? v : u, h, n[0] ? u : v, col, s.bx + t[0] * a + n[0] * c, y, s.bz + t[1] * a + n[1] * c); };
    if (s.svc === 'home') { bx(15, 7, 11, 0xf5d7a4, 0, 3.5, 0); roof(19, 15, 4, s.bx, 7, s.bz, 0xd95f43); bx(2.4, 3.6, .3, 0x7a4b32, 0, 1.8, 5.6); for (const a of [-4.6, 4.6]) { bx(2.6, 2.2, .3, 0x9fd3e6, a, 3.6, 5.6); bx(3, .5, .8, 0xffffff, a, 2.3, 5.8); } bx(1, 1.2, .8, 0xe2483d, 3, .9, 9); tree(s.bx - 10, s.bz + 5, 1.1); tree(s.bx + 10, s.bz + 5, .9); }
    if (s.svc === 'garage') { bx(22, 8, 13, 0xf1ede2, 0, 4, -2); bx(23, 1.6, 14, 0xe2483d, 0, 8.4, -2); for (const a of [-5, 5]) bx(7.4, 5, .4, 0x55606b, a, 2.6, 4.6); for (let i = 0; i < 4; i++) b.add(UNIT.torus, 0x33373d, fx + (n[0] ? 0 : 9.5), .4 + i * .45, fz + (n[0] ? 9.5 : 0), 1.5, 1.5, 2.4, Math.PI / 2); }
    if (s.svc === 'fuel') { bx(18, .9, 14, 0x2f9e5b, 0, 5.6, 1); bx(18.2, .3, 14.2, 0xffffff, 0, 5, 1); for (const a of [-7, 7]) bx(.7, 5.2, .7, 0xe9e4d8, a, 2.6, 3); for (const a of [-3, 3]) { bx(1.2, 1.9, .9, 0xffd23f, a, 1, 2); bx(.9, .5, .95, 0x33434f, a, 1.5, 2); } bx(16, 4, 4, 0xe9e4d8, 0, 2, -6); }
    if (s.svc === 'store') { bx(15, 4.4, 10, 0xe8e8e4, 0, 2.2, 0); at(s.bx, s.bz, 'glow').box(n[0] ? .3 : 15.2, 1.1, n[0] ? 15.2 : .3, 0x3f8fd0, s.bx + n[0] * 5.2, 4.1, s.bz + n[1] * 5.2); at(s.bx, s.bz, 'glow').box(n[0] ? .2 : 12, 2.7, n[0] ? 12 : .2, 0xd6e2e0, s.bx + n[0] * 5.05, 1.7, s.bz + n[1] * 5.05); for (const a of [-4, 0, 4]) bx(.16, 2.8, .4, 0x33383a, a, 1.7, 5.1); bx(2.6, .12, 1.3, 0x9a4a3a, -4, .8, 8); bx(.1, .8, .1, 0x55585a, -4, .4, 8); }
    if (s.svc === 'food') { bx(17, 5.4, 12, 0xe7a964, 0, 2.7, 0); roof(21, 16, 3, s.bx, 5.4, s.bz, 0x7a4b32); bx(13, 2.2, .3, 0xfff0cf, 0, 1.7, 6.1); for (const a of [-5, 5]) at(s.bx, s.bz, 'glow').sph(.6, .75, .6, 0xff6a3d, fx + (n[0] ? 0 : a), 4, fz + (n[0] ? a : 0)); }
    const L = labelSprite(s.n, { home: '#a8501f', garage: '#8e2f26', fuel: '#2c5a40', food: '#7d4a1f', store: '#2a5f8f' }[s.svc], '#fff', 2.6); L.position.set(s.bx, s.svc === 'home' ? 14.5 : 12.5, s.bz); L.material.fog = true; scene.add(L);
  }
  // ---- 신호등 ----
  const lampPos = []; W.uSigns = []; W.lampRef = [];
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
    if (!isSignal(c, r)) continue;
    for (let d = 0; d < 4; d++) {
      if (!neighbor(c, r, (d + 2) % 4)) continue;
      const F = DIRS[d], Q = DIRS[(d + 1) % 4], x = COLS[c] + F[0] * (RW + 1), z = ROWS[r] + F[1] * (RW + 1), X = q => x + Q[0] * q, Z = q => z + Q[1] * q, h = !!Q[0], b = at(x, z);
      b.cyl(.17, 7.4, 0xe3b73a, X(RW + 1), 3.7, Z(RW + 1)); b.box(h ? 7.6 : .18, .18, h ? .18 : 7.6, 0xe3b73a, X(RW - 2.8), 7.2, Z(RW - 2.8));
      b.box(h ? 6.8 : .3, 2.05, h ? .3 : 6.8, 0xe8e6da, X(3.6) + F[0] * .16, 6.05, Z(3.6) + F[1] * .16); b.box(h ? 6.5 : .5, 1.78, h ? .5 : 6.5, 0x0c0d0e, X(3.6), 6.05, Z(3.6)); // 멀리서도 보이도록 크게
      if (hasU(c, r, d)) W.uSigns.push([X(1.1) - F[0] * .3, 4.3, Z(1.1) - F[1] * .3, d]);
      if (SIGCAM.has(c + ',' + r)) { b.box(.7, .5, .7, 0xf4f1e6, X(6.6), 7.6, Z(6.6)); at(x, z, 'glow').sph(.15, .15, .15, 0xff4236, X(6.6) - F[0] * .4, 7.6, Z(6.6) - F[1] * .4); }
      ['r', 'y', 'l', 'g'].forEach((k, i) => { const q = 3.6 + (i - 1.5) * 1.56; lampPos.push([X(q) - F[0] * .3, 6.05, Z(q) - F[1] * .3, yawOf(d), 1.7]); W.lampRef.push([c, r, d, k]); });
      // 보행 신호등: 차량 진행 방향과 나란한 횡단보도용
      if (neighbor(c, r, (d + 1) % 4)) { const px = COLS[c] + F[0] * (RW + 2.8) + Q[0] * (RW + .7), pz = ROWS[r] + F[1] * (RW + 2.8) + Q[1] * (RW + .7), B = at(px, pz); B.cyl(.07, 2.9, 0x55585a, px, 1.45, pz); B.box(.34, .8, .34, 0x17191a, px, 2.9, pz); for (const [k, y] of [['pr', 3.08], ['pg', 2.72]]) { lampPos.push([px - F[0] * .19, y, pz - F[1] * .19, yawOf(d), .36]); W.lampRef.push([c, r, d, k]); } }
    }
  }
  W.lampMesh = []; // 원형 등과 좌회전 화살표 등
  { const ar = new THREE.Shape(); [[-.4, 0], [0, .36], [0, .13], [.38, .13], [.38, -.13], [0, -.13], [0, -.36]].forEach((p, i) => i ? ar.lineTo(p[0], p[1]) : ar.moveTo(p[0], p[1]));
    for (const [arrow, geo] of [[false, new THREE.CircleGeometry(.4, 14)], [true, new THREE.ShapeGeometry(ar)]]) {
      const ids = lampPos.map((_, i) => i).filter(i => (W.lampRef[i][3] === 'l') === arrow), lm = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ defines: { NOGRADE: 1 } }), ids.length); lm.ids = ids;
      ids.forEach((id, i) => { const p = lampPos[id]; lm.setMatrixAt(i, new THREE.Matrix4().makeRotationY(p[3]).scale(new THREE.Vector3(p[4], p[4], 1)).setPosition(p[0], p[1], p[2])); lm.setColorAt(i, new THREE.Color(0x15181a)); }); lm.frustumCulled = false; scene.add(lm); W.lampMesh.push(lm);
    } }
  W.lampState = [];
  { const t = canvasTex(128, 128, x => { x.fillStyle = '#1f4f94'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(5, 5, 118, 118); x.lineWidth = 11; x.beginPath(); x.moveTo(82, 78); x.lineTo(82, 42); x.arc(64, 42, 18, 0, Math.PI, true); x.lineTo(46, 60); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(28, 56); x.lineTo(64, 56); x.lineTo(46, 80); x.fill(); x.font = '23px ' + FONT; x.textAlign = 'center'; x.fillText('좌회전 신호시', 64, 110, 112); });
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: t }), W.uSigns.length); W.uSigns.forEach((q, i) => im.setMatrixAt(i, new THREE.Matrix4().makeRotationY(yawOf(q[3])).setPosition(q[0], q[1], q[2]))); im.frustumCulled = false; scene.add(im); }
  // 제한속도 표지
  for (const v of [30, 50, 70]) {
    const S = W.limitSigns.filter(s => s[4] === v); if (!S.length) continue;
    const t = canvasTex(64, 64, x => { x.fillStyle = '#e03a2f'; x.beginPath(); x.arc(32, 32, 32, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 24, 0, 7); x.fill(); x.fillStyle = '#222'; x.font = '32px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v, 32, 34); });
    const im = new THREE.InstancedMesh(new THREE.CircleGeometry(.85, 20), new THREE.MeshBasicMaterial({ map: t }), S.length); S.forEach((s, i) => im.setMatrixAt(i, new THREE.Matrix4().makeRotationY(yawOf((s[3] + 2) % 4)).setPosition(s[0], s[1], s[2]))); im.frustumCulled = false; scene.add(im);
  }
  // 가로등 불빛 웅덩이
  const pool = canvasTex(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,214,140,.75)'); g.addColorStop(1, 'rgba(255,214,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  W.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }), W.lamps.length);
  W.lamps.forEach((l, i) => W.pools.setMatrixAt(i, new THREE.Matrix4().makeTranslation(l[0], .2, l[1]))); W.pools.frustumCulled = false; scene.add(W.pools);

  let n = 0;
  for (const c of Object.values(chunks)) for (const k in c) { if (c[k].empty) continue; const m = new THREE.Mesh(c[k].build(), M[k]); m.matrixAutoUpdate = false; if (k !== 'mark' && k !== 'glow' && k !== 'sign' && k !== 'shop') m.castShadow = true; if (k !== 'glow' && k !== 'sign' && k !== 'shop') m.receiveShadow = true; scene.add(m); (W.far = W.far || []).push(m); n++; }
  W.meshes = n;
}

function updateLamps() {
  const C = { r: 0xff2a1c, y: 0xffb01e, l: 0x2dff8a, g: 0x2dff8a, pr: 0xff2a1c, pg: 0x2dff8a, off: 0x24282b };
  for (const L of W.lampMesh) { let ch = false; L.ids.forEach((id, i) => { const [c, r, d, k] = W.lampRef[id], s = signal(c, r, d), walk = s === 'g' && signalLeft(c, r, d) > 1, on = k === 'pg' ? walk : k === 'pr' ? !walk : k === 'r' ? s === 'r' || s === 'l' : s === k; if (W.lampState[id] !== on) { W.lampState[id] = on; L.setColorAt(i, _col.set(on ? C[k] : C.off)); ch = true; } }); if (ch) L.instanceColor.needsUpdate = true; }
}
const LEAF = m => m === 3 || m === 4 ? 0xb9929a : m <= 2 || m === 12 ? 0x8a8478 : m >= 9 ? 0x9a6a2c : 0x51663a;
function setNight(n, month) {
  for (const k of ['f0', 'f1', 'f2']) W.mats[k].emissiveIntensity = n * 1.05;
  W.mats.sign.emissiveIntensity = W.mats.shop.emissiveIntensity = n * .95; W.pools.material.opacity = n * .8; W.pools.visible = n > .02; W.fountain.visible = n > .3;
  W.mats.leaf.color.set(LEAF(month));
}
const SKY = [ // 시각, 하늘 위, 지평선, 햇빛, 주변광
  [0, 0x060b26, 0x16225a, .16, .5], [5, 0x0c1638, 0x34406e, .18, .5], [6.3, 0x5f86bd, 0xffc39a, .7, .66], [8, 0x3f8bdc, 0xcfe6f6, .96, .7], [16, 0x3f8bdc, 0xd8e8f0, .96, .7],
  [17.6, 0x5a78b8, 0xffb070, .85, .66], [18.6, 0x3a3f7c, 0xe0785a, .42, .54], [19.4, 0x0d1540, 0x2a3474, .18, .5], [21, 0x060b26, 0x16225a, .16, .5], [24, 0x060b26, 0x16225a, .16, .5]];
function skyAt(h) {
  let i = 0; while (i < SKY.length - 2 && h >= SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1), mix = k => new THREE.Color(a[k]).lerp(new THREE.Color(b[k]), t);
  return { top: mix(1), hor: mix(2), sun: lerp(a[3], b[3], t), amb: lerp(a[4], b[4], t), night: h < 5 ? 1 : h < 7 ? (7 - h) / 2 : h < 17.8 ? 0 : clamp((h - 17.8) / 1.6, 0, 1) };
}
