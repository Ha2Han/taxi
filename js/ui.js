// 화면: 터치 조작, HUD, 상점, 지도
const $ = id => document.getElementById(id);
const setT = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---- 알림 ----
// 알림은 한 번에 하나만. 급한 것(bad)이 먼저고 나머지는 차례를 기다린다
const TQ = [], TR = { ok: 0, warn: 1, bad: 2 }; let tc = null, tt = 0;
function toast(t, k = 'ok', tag) {
  if (G.chase && k !== 'bad' && tag !== 'cop') return; if (tc && tc.t === t || TQ.some(q => q.t === t)) return; const n = { t, k, tag };
  if (!tc || (tag && tc.tag === tag) || TR[k] > TR[tc.k]) return showToast(n); if (tag) { const q = TQ.findIndex(e => e.tag === tag); if (q >= 0) TQ.splice(q, 1); } TQ.push(n); TQ.sort((a, b) => TR[b.k] - TR[a.k]); TQ.length = Math.min(2, TQ.length);
}
function showToast(n) { clearTimeout(tt); tc = n; const b = $('toasts'); b.innerHTML = ''; if (!n) return; const e = document.createElement('div'); e.className = n.k; e.textContent = n.t; b.append(e); tt = setTimeout(() => showToast(TQ.shift() || null), 2400); }
let sayT = 0; function say(t, s = 4, who) { const e = $('say'); clearTimeout(sayT); if (!t) { e.hidden = true; return; } e.innerHTML = `<b>${esc(who || (G.job ? TYPES[G.job.type].n : ''))}</b> ${esc(t)}`; e.hidden = false; sayT = setTimeout(() => e.hidden = true, s * 1000); }
// 화면 가운데 도장 효과와 흔들림, 진동을 함께 낸다
let impT = 0; const BUZZ = { sig: [90, 50, 90], fine: [220, 70, 220, 70, 420], hit: [450] };
function impact(k, title, text) {
  const e = $('imp'); clearTimeout(impT); e.className = k; e.innerHTML = `<b>${esc(title)}</b><span>${esc(text || '')}</span>`; e.hidden = false; void e.offsetWidth; e.classList.add('on'); impT = setTimeout(() => e.hidden = true, k === 'fine' ? 1900 : 1300);
  for (const id of ['cv', 'hud']) { const q = $(id); q.classList.remove('jolt'); void q.offsetWidth; q.classList.add('jolt'); } buzz(BUZZ[k]);
}
function flash(c) { const e = $('flash'); e.className = ''; void e.offsetWidth; e.className = c; }
function fade(fn) { const e = $('fade'); if (e.className) return; e.className = 'on'; G.paused = true; setTimeout(() => { G.paused = false; fn(); e.className = ''; if (!$('modal').hidden) G.paused = true; }, 450); }
let recT = 0; function receipt(f, tip, st, line, extra, bad) { const e = $('receipt'); e.innerHTML = `<div class="row"><span class="stars">${'★'.repeat(st)}<i>${'★'.repeat(5 - st)}</i></span><b class="big">+${won(f + tip)}</b></div><p class="q">"${esc(line)}"</p>${extra ? `<p class="${bad ? 'badt' : 'okt'}">${extra}</p>` : tip ? `<p class="okt">팁 ${won(tip)} 포함</p>` : ''}`; e.hidden = false; say(''); clearTimeout(recT); recT = setTimeout(() => e.hidden = true, 4200); }

// ---- 선택지 ----
function choose(a, fn, ttl, onEnd) { G.choice = { fn, t: ttl, onEnd }; $('choice').innerHTML = a.map((t, i) => `<button data-i="${i}">${esc(t)}</button>`).join(''); $('choice').hidden = false; }
function answer(i) { const c = G.choice; if (!c || i >= $('choice').children.length) return; G.choice = null; $('choice').hidden = true; SFX.tap(); c.fn(i); }
function clearChoice() { const c = G.choice; G.choice = null; $('choice').hidden = true; if (c && c.onEnd) c.onEnd(); }
function tickChoice(dt) { if (G.choice && (G.choice.t -= dt) <= 0) { clearChoice(); say(''); } }

// ---- 콜 카드 ----
function drawOffer(fresh) { const o = G.offer, e = $('call'); if (fresh) { e.innerHTML = `<div><p class="route">${o.from.n} → ${o.dest.n}</p><p class="ci"><strong>${won(o.fare)}</strong> ${TYPES[o.type].n}, ${kmText(o.to)} 앞</p></div><button id="acc">콜 잡기</button><i id="cbar"></i>`; e.hidden = false; } const b = $('cbar'); if (b) b.style.transform = `scaleX(${1 - o.t / o.ttl})`; }
function clearOffer() { G.offer = null; $('call').hidden = true; }

// ---- 창 ----
const queue = [];
function modal(title, html, btns = [['닫기']], first) { const m = { title, html, btns }; if (!$('modal').hidden) { first ? queue.unshift(m) : queue.push(m); return; } showModal(m); }
function showModal(m) { $('mt').textContent = m.title; $('mb').innerHTML = m.html; $('mb').scrollTop = 0; $('mf').innerHTML = m.btns.map((b, i) => `<button data-i="${i}" class="${i === 0 ? 'pri' : ''}">${b[0]}</button>`).join(''); G.mbtns = m.btns; $('modal').hidden = false; G.paused = true; resetHold(); if (m.open) m.open(); }
function closeModal() { $('modal').hidden = true; G.paused = false; G.tab = null; if (queue.length) showModal(queue.shift()); }
function swapModal(title, html, btns, open) { if (!$('modal').hidden) $('modal').hidden = true; showModal({ title, html, btns, open }); }
function resetHold() { Object.assign(G.input, { l: 0, r: 0, gas: 0, brake: 0, pad: null }); document.querySelectorAll('.hold').forEach(e => e.classList.remove('hold')); if (G.stickOff) G.stickOff(); }

const rankRows = R => `<ol class="rank">${R.map((e, i) => `<li class="${e.me ? 'me' : ''}"><b>${i + 1}</b><span>${e.n}</span><i style="width:${Math.max(2, e.score / Math.max(1, R[0].score) * 100)}%"></i><em>${won(e.rev)}</em><u>★${e.rating.toFixed(1)}</u></li>`).join('')}</ol>`;
function ceremony(m, R, txt, win) { if (win) SFX.win(); modal(`${m}월 우수사원 발표`, `${win ? `<div class="cert"><img alt="내 캐릭터 증명사진" src="${portrait()}"><div><b>이달의 우수사원</b><span>위 기사는 ${m}월 한 달 동안 서울을 누비며 가장 뛰어난 실적을 올렸습니다.</span></div></div>` : ''}<p>${txt}</p>${rankRows(R)}`, [['다음 달로']]); }
function dayReport(note) { const t = G.S.today, R = ranking(), me = R.findIndex(e => e.me) + 1; modal('오늘의 정산', `${typeof note === 'string' ? `<p>${note}</p>` : ''}<dl class="sum"><dt>운행</dt><dd>${t.trips}회</dd><dt>매출</dt><dd>${won(t.rev)}</dd><dt>그중 팁</dt><dd>${won(t.tips)}</dd>${t.cut ? `<dt>회사 몫</dt><dd>-${won(t.cut)}</dd>` : ''}${co().base ? `<dt>기본급 (2명 이상)</dt><dd>${dayPay() ? won(dayPay()) : `${t.trips}/2명`}</dd>` : ''}${co().daily ? `<dt>차량 할부</dt><dd>-${won(co().daily)}</dd>` : ''}<dt>연료·식사·정비</dt><dd>-${won(t.cost)}</dd><dt>벌금·사고</dt><dd>-${won(t.fines)}</dd><dt>이번 달 순위</dt><dd>${me}위 / 8명</dd></dl><p>침대에서 자면 다음 날이 돼요.</p>`, [['집으로']]); }
function portrait() { const rt = new THREE.WebGLRenderTarget(160, 160), s = new THREE.Scene(), g = makeChar(myLook(G.S)), cam = new THREE.PerspectiveCamera(26, 1, .1, 10); s.background = new THREE.Color(0x4a5356); s.add(new THREE.HemisphereLight(0xffffff, 0xddccbb, 1), g); g.rotation.y = Math.PI; cam.position.set(0, 1.55, 2.3); cam.lookAt(0, 1.4, 0); G.r.setRenderTarget(rt); G.r.render(s, cam); const px = new Uint8Array(160 * 160 * 4); G.r.readRenderTargetPixels(rt, 0, 0, 160, 160, px); G.r.setRenderTarget(null); rt.dispose(); const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), d = x.createImageData(160, 160); for (let y = 0; y < 160; y++) d.data.set(px.subarray((159 - y) * 640, (160 - y) * 640), y * 640); x.putImageData(d, 0, 0); return c.toDataURL(); }
function tutorial() { modal('운행 안내', `<ul class="how"><li><b>핸들</b> 왼쪽 핸들을 엄지로 좌우로 밀어 돌려요. 멀리 밀수록 많이 감기고, 떼면 바로 풀려요. 엑셀과 브레이크는 오른쪽 버튼이에요. 후진은 멈춘 뒤 R 버튼.</li><li><b>느긋하게</b> 엑셀을 떼도 차가 부드럽게 굴러가요. 정속 버튼은 지금 속도를 유지하고 브레이크를 밟으면 풀려요. 돌기 전에 ◀ ▶ 방향지시등을 켜면 손님이 좋아해요.</li><li><b>시점</b> 화면을 옆으로 밀면 둘러봐요. 시점 버튼으로 위에서 볼 수도 있어요.</li><li><b>손님</b> 색깔 이름표를 단 사람 옆에 멈추거나 콜을 잡아요. 노란 기둥 안에 멈추면 도착.</li><li><b>호객</b> 사람이 몰린 번화가 인도 옆에서 서행하면 할 수 있어요.</li><li><b>신호</b> 1차로는 좌회전과 유턴, 2차로는 직진과 우회전. 좌회전은 초록 화살표에서, 유턴은 흰 점선과 유턴 표지가 있는 곳에서 화살표 신호에. 빨간불 우회전은 한 번 멈춘 뒤에.</li><li><b>신호</b> 화면 아래 신호등과 정지선 색을 보세요. 빨간불에 지나가면 벌금 15,000원과 벌점 15점, 40점이면 면허정지예요. 10번 연속 지키면 벌점이 5점 줄어요.</li><li><b>경찰</b> 신호위반이나 사고를 내면 근처 경찰이 바로 따라와요. 세우면 벌금만, 도망가면 벌금이 늘어요.</li><li><b>골목</b> 번화가가 막히면 건물 사이 골목으로 빠져나가요. 과속 오토바이를 조심하세요.</li><li><b>밤</b> 요금이 비싸지만 보라색 취객이 토하거나 난동을 부릴 수 있어요. 바로 세우세요.</li><li><b>시설</b> 지도에서 편의점, 주유소, 정비소 길안내를 켤 수 있어요.</li></ul><p class="cols">${Object.entries(TYPES).map(([k, t]) => `<span><i style="background:${hex(PCOL[k])}"></i>${t.n}</span>`).join('')}</p>`, [['운행 시작']]); }

// ---- 모범택시 필기
function quiz(i = 0, ok = 0) {
  if (i >= QUIZ.length) { const pass = ok >= 4; if (pass) G.S.exam = { n: 0 }; save(); if (!pass) failExam('필기 점수가 모자랐어요.'); return swapModal(pass ? '필기 합격' : '필기 불합격', `<p>5문제 중 ${ok}개를 맞혔어요.</p><p>${pass ? `다음 운행부터 손님 ${CAREER.exam.rides}명이 실기 심사예요. 위반이나 사고 없이 별 4개 이상을 받으세요.` : '내일 다시 응시할 수 있어요.'}</p>`, [['확인']]); }
  const [q, a] = QUIZ[i], o = a.map((t, k) => [t, () => { toast(k ? `오답. 정답은 "${a[0]}"` : '정답', k ? 'bad' : 'ok'); quiz(i + 1, ok + (k ? 0 : 1)); }]).sort(() => Math.random() - .5); swapModal(`필기 ${i + 1}/${QUIZ.length}`, `<p class="qz">${q}</p>`, o);
}

// ---- 선택 화면의 회전 모형: 본 화면을 그리기 직전에 같은 렌더러로 그려 카드로 옮긴다
const SP = {};
function logoDraw(x, k) { // 256×256
  const c = { corp: ['#17386b', '#f2f0e6', '한빛운수'], plat: ['#15181a', '#f0bd2e', '콜나래'], own: ['#1f5a40', '#f2f0e6', '한강조합'] }[k]; x.fillStyle = c[0]; x.fillRect(0, 0, 256, 256); x.strokeStyle = x.fillStyle = c[1]; x.lineWidth = 7; x.beginPath(); x.arc(128, 128, 114, 0, 7); x.stroke(); x.lineCap = 'round';
  if (k === 'corp') { x.beginPath(); x.arc(128, 132, 34, Math.PI, 0); x.fill(); x.lineWidth = 9; for (let i = 0; i < 7; i++) { const a = Math.PI + i * Math.PI / 6; x.beginPath(); x.moveTo(128 + Math.cos(a) * 46, 128 + Math.sin(a) * 46); x.lineTo(128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72); x.stroke(); } x.fillRect(62, 140, 132, 8); }
  if (k === 'plat') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.lineWidth = 13; x.beginPath(); x.moveTo(128 + s * 10, 140 - i * 6); x.quadraticCurveTo(128 + s * (40 + i * 6), 136 - i * 26, 128 + s * (82 - i * 10), 108 - i * 24); x.stroke(); }
  if (k === 'own') { x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 60, Math.PI, 0); x.stroke(); for (const d of [-36, -12, 12, 36]) { x.beginPath(); x.moveTo(128 + d, 128); x.lineTo(128 + d, 128 - Math.sqrt(3600 - d * d)); x.stroke(); } for (const y of [130, 150]) { x.beginPath(); for (let i = 0; i <= 40; i++) x.lineTo(58 + i * 3.5, y + Math.sin(i * .63) * 5); x.stroke(); } }
  x.font = '34px ' + FONT; x.textAlign = 'center'; x.fillText(c[2], 128, 194);
}
function spinPicks(ts) {
  const L = document.querySelectorAll('#mb canvas[data-spin]'); if (!L.length || $('modal').hidden) return;
  if (!SP.s) { SP.s = new THREE.Scene(); SP.s.background = new THREE.Color(0x15191b); SP.cam = new THREE.PerspectiveCamera(24, 1, .1, 60); const d = new THREE.DirectionalLight(0xfff0d8, .75); d.position.set(4, 7, 6); SP.s.add(new THREE.HemisphereLight(0xdfe8ee, 0x3a3630, .65), d); SP.o = {}; SP.still = matchMedia('(prefers-reduced-motion:reduce)').matches; }
  const full = G.r.getSize(new THREE.Vector2()), pr = G.r.getPixelRatio(), cv = G.r.domElement; G.r.setRenderTarget(null); G.r.setScissorTest(true);
  for (const e of L) {
    const [t, k] = e.dataset.spin.split(':'), W = Math.min(e.clientWidth, full.x), H = Math.min(e.clientHeight, full.y); if (!W || !H) continue; const w = Math.round(W * pr), h = Math.round(H * pr); if (e.width !== w || e.height !== h) { e.width = w; e.height = h; }
    let o = SP.o[e.dataset.spin]; if (!o) {
      if (t === 'car') { o = new THREE.Mesh(carGeo(CARS[k].body || 'taxi', CARS[k].color), W_carMat()); o.position.y = -.85; }
      else { o = new THREE.Group(); const f = new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, x => logoDraw(x, k)), defines: { NOGRADE: 1 } }), g = new THREE.CircleGeometry(1, 40), a = new THREE.Mesh(g, f), b = new THREE.Mesh(g, f); a.position.z = .09; b.position.z = -.09; b.rotation.y = Math.PI; const r = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.03, .17, 40, 1, true), new THREE.MeshPhongMaterial({ color: 0xb9b4a4, shininess: 80 })); r.rotation.x = Math.PI / 2; o.add(a, b, r); }
      SP.o[e.dataset.spin] = o;
    }
    const a = SP.still ? .5 : ts * .001; o.rotation.y = t === 'car' ? a * .9 + .6 : a * 1.3; const as = W / H; SP.cam.aspect = as; if (t === 'car') SP.cam.position.set(0, 2.7, Math.max(7.6, 12.8 / as)); else SP.cam.position.set(0, .2, 5.6); SP.cam.lookAt(0, 0, 0); SP.cam.updateProjectionMatrix();
    SP.s.add(o); G.r.setViewport(0, 0, W, H); G.r.setScissor(0, 0, W, H); G.r.render(SP.s, SP.cam); SP.s.remove(o); e.getContext('2d').drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h);
  }
  G.r.setScissorTest(false); G.r.setViewport(0, 0, full.x, full.y);
}
const W_carMat = () => W.mats.car;

// ---- 새 게임: 회사와 기종 고르기
const pk = { co: 'corp', car: 'old' };
function setup(step = 'co') {
  const c = COMPANIES[pk.co], bar = (n, v) => `<span class="st">${n}<i><b style="width:${clamp(v, .08, 1) * 100}%"></b></i></span>`;
  const html = step === 'co' ? `<p>실제 업계 구조를 본뜬 가상의 회사예요.</p><div class="picks">${Object.entries(COMPANIES).map(([k, o]) => `<button data-pick="co:${k}" aria-pressed="${k === pk.co}" class="${k === pk.co ? 'on' : ''}"><canvas data-spin="co:${k}" aria-hidden="true"></canvas><small>${o.t}</small><strong>${o.n}</strong>${o.good.map(t => `<span class="gd1">${t}</span>`).join('')}${o.bad.map(t => `<span class="bd1">${t}</span>`).join('')}<em>시작 자금 ${won(o.money)}</em></button>`).join('')}</div>`
    : `<p>${c.n}에서 탈 첫 택시예요. 다른 차는 나중에 정비소에서 살 수 있어요.</p><div class="picks">${STARTERS.map(k => { const o = CARS[k]; return `<button data-pick="car:${k}" aria-pressed="${k === pk.car}" class="${k === pk.car ? 'on' : ''}"><canvas data-spin="car:${k}" aria-hidden="true"></canvas><strong><u style="background:#${o.color.toString(16).padStart(6, '0')}"></u>${o.n}</strong>${bar('속도', (o.top - 70) / 25)}${bar('코너링', (o.grip - 6) / 4)}${bar('연비', 1.1 - o.fuel * .6)}${bar('승차감', (o.comfort + 10) / 24)}<span>${o.d}</span></button>`; }).join('')}</div>`;
  const y = $('modal').hidden ? 0 : $('mb').scrollTop; G.step = step;
  swapModal(step === 'co' ? '회사 고르기' : '택시 기종 고르기', html, step === 'co' ? [['다음: 기종 고르기', () => setup('car')], ...(G.mode === 'title' ? [['뒤로']] : [])] : [['운행 시작', () => fade(() => newGame(pk.co, pk.car))], ['회사 다시 고르기', () => setup('co')]]); $('mb').scrollTop = y;
}

// ---- 상점 ----
const pips = (n, m) => `<span class="pips">${Array.from({ length: m }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
function item(id, name, desc, price, state, extra = '') { const poor = G.S.money < price; return `<li><div><b>${name}</b>${extra}<p>${desc}</p></div>${state ? `<span class="own">${state}</span>` : `<button data-buy="${id}" ${poor ? 'disabled' : ''}>${won(price)}</button>`}</li>`; }
const TABS = {
  car: ['차량', () => Object.entries(CARS).map(([k, c]) => S_().cars[k] && S_().car !== k ? `<li><div><b>${c.n}</b><p>${c.d}</p></div><button data-buy="use:${k}">타기</button></li>` : item('car:' + k, c.n, c.d, c.price, S_().car === k ? '운행 중' : k === 'black' && !S_().lic ? '자격 필요' : '')).join('') + (S_().dirty ? item('wash', '실내 세차', '더러워진 뒷좌석을 청소한다', 8000) : '') + (S_().hp < 99 ? item('fix', '차량 수리', `현재 상태 ${Math.round(S_().hp)}%`, fixCost()) : '')],
  up: ['업그레이드', () => Object.entries(UPGRADES).map(([k, u]) => { const l = S_().up[k], n = u.levels[l]; return item('up:' + k, u.n, n ? n[1] : u.levels[l - 1][1], n ? n[0] : 0, n ? '' : '최고 단계', pips(l, u.levels.length)); }).join('')],
  item: ['용품·장식', () => Object.entries(ITEMS).map(([k, i]) => item('item:' + k, `${i.n} (보유 ${S_().items[k] || 0})`, i.d, i.price)).join('') + Object.entries(DECO).map(([k, i]) => item('deco:' + k, i.n, i.d, i.price, S_().deco[k] ? '장착 중' : '')).join('')],
  furn: ['집·가구', () => HOMES.map((h, i) => S_().homes[i] && S_().home !== i ? '' : i < S_().home ? '' : item('home:' + i, h.n, h.comfort ? `휴식 효과 +${h.comfort}` : '정든 첫 집', h.price, S_().home === i ? '거주 중' : '')).join('') + Object.entries(FURN).map(([k, f]) => item('furn:' + k, f.n, `휴식 효과 +${f.comfort}`, f.price, S_().furn[k] ? '보유' : '')).join('')],
  rank: ['순위', () => ''],
  career: ['경력', () => { const S = S_(), O = CAREER.own, E = CAREER.exam, q = (t, a, b) => `<span class="${a >= b ? 'gd1' : 'bd1'}">${t} ${a >= b ? '충족' : `${typeof a === 'number' && a % 1 ? a.toFixed(1) : a}/${b}`}</span>`, cl = S.clean || 0, okO = S.trips >= O.trips && cl >= O.clean, okE = S.co === 'own' && S.trips >= E.trips && cl >= E.clean && myRating() >= E.rating, wait = S.examDay === S.mi * 10 + S.day;
    const li = (n, d, req, btn) => `<li><div><b>${n}</b><p>${d}</p><p class="req">${req}</p></div>${btn}</li>`, b = (id, p, ok) => `<button data-buy="${id}" ${ok && S.money >= p ? '' : 'disabled'}>${won(p)}</button>`, own = t => `<span class="own">${t}</span>`;
    return li('개인택시 전환', '면허를 사서 독립해요. 회사 몫과 할부, 해고가 모두 없어져요.', S.co === 'own' ? '' : q('누적 운행', S.trips, O.trips) + q('연속 무사고·무위반', cl, O.clean), S.co === 'own' ? own('개인택시') : b('indep:1', O.price, okO))
      + li('모범택시 심사', `필기 5문제 중 4개, 이어서 실기로 손님 ${E.rides}명을 위반과 사고 없이 별 4개 이상으로 모셔요.`, S.lic ? '' : q('개인택시', S.co === 'own' ? 1 : 0, 1) + q('누적 운행', S.trips, E.trips) + q('연속 무사고·무위반', cl, E.clean) + q('이달 평점', myRating(), E.rating), S.lic ? own('자격 보유') : S.exam ? own(`실기 ${S.exam.n}/${E.rides}`) : wait ? own('내일 재응시') : b('exam:1', E.price, okE)); }],
};
const S_ = () => G.S, fixCost = () => Math.round((100 - G.S.hp) * 350 * co().fix / 100) * 100;
function openShop(where, tab) {
  const tabs = { garage: ['car', 'up'], store: ['item'], home: ['rank', 'career', 'furn'] }[where]; G.tab = tab || tabs[0]; G.shop = where; const S = G.S;
  const body = G.tab === 'rank' ? `<p>${S.month}월 ${S.day}일차. 실적은 매출에 평점 배수를 곱한 값이에요. 벌점 ${S.points}/40(하루 5점씩 감소), 경고 ${S.warn}/2</p>${rankRows(ranking())}` : `<ul class="shop">${TABS[G.tab][1]()}</ul>`;
  const y = $('modal').hidden ? 0 : $('mb').scrollTop; swapModal({ garage: '정비소', store: '편의점', home: '내 컴퓨터' }[where], `<nav>${tabs.map(t => `<button data-tab="${t}" class="${t === G.tab ? 'on' : ''}">${TABS[t][0]}</button>`).join('')}</nav><p class="cash">가진 돈 <b>${won(S.money)}</b></p>${body}${where === 'home' ? '<p class="hint">차량과 업그레이드는 정비소, 용품은 편의점에서 사요.</p>' : ''}`, [['닫기']]); if (tab) $('mb').scrollTop = y;
}
function buy(id) {
  const S = G.S, [k, v] = id.split(':'), go = p => { if (S.money < p) { toast('돈이 부족해요', 'bad'); return false; } S.money -= p; SFX.coin(); return true; };
  if (k === 'exam') { if (go(CAREER.exam.price)) quiz(); return; } if (k === 'indep' && go(CAREER.own.price)) { S.co = 'own'; S.paid = 1; S.warn = 0; toast('개인택시 기사가 됐어요', 'ok'); SFX.win(); }
  if (k === 'use') S.car = v; if (k === 'car' && go(CARS[v].price)) { S.cars[v] = 1; S.car = v; S.hp = 100; } if (k === 'fix' && go(fixCost())) S.hp = 100; if (k === 'wash' && go(8000)) S.dirty = 0;
  if (k === 'up' && go(UPGRADES[v].levels[S.up[v]][0])) S.up[v]++; if (k === 'item' && go(ITEMS[v].price)) S.items[v] = (S.items[v] || 0) + 1; if (k === 'deco' && go(DECO[v].price)) S.deco[v] = 1;
  if (k === 'furn' && go(FURN[v].price)) S.furn[v] = 1; if (k === 'home' && go(HOMES[v].price)) { S.home = +v; S.homes[v] = 1; }
  dressCockpit(S); if (G.mode === 'home') dressHome(S, hour() > 18.5 || hour() < 6); save(); openShop(G.shop, G.tab);
}
function useItem(k) { const S = G.S; if (!S.items[k]) return; S.items[k]--; if (k === 'drink') { if (S.drinks++ < 2) { S.fatigue = Math.max(0, S.fatigue - 15); toast('피로가 15 줄었어요', 'ok'); } else toast('너무 많이 마셔 효과가 없어요', 'warn'); } else if (k === 'gimbap') { S.fatigue = Math.max(0, S.fatigue - 7); toast('피로가 7 줄었어요', 'ok'); } else if (k === 'wipe') { S.dirty = 0; dressCockpit(S); toast('뒷좌석이 깨끗해졌어요', 'ok'); } else if (k === 'fresh') { S.fresh = 5; toast('차 안이 향긋해졌어요', 'ok'); } else { S.hp = Math.min(100, S.hp + 25); toast('차량 상태를 25 회복했어요', 'ok'); } SFX.coin(); closeModal(); }
function fineLog() {
  const S = G.S, tr = CFG.speedTiers.map(([o, m, p], i, a) => `<dt>과속 ${o > 900 ? a[i - 1][0] + 'km/h 넘게 초과' : o + 'km/h 이하 초과'}</dt><dd>${won(m)}, ${p}점</dd>`).join('');
  modal('단속 기록', `<p>벌점 ${S.points}/${CFG.suspendPoint}. 하루에 5점씩, 신호를 ${CFG.obeyGoal}번 연속 지키면 5점 더 줄어요.</p>${(S.log || []).length ? `<ul class="shop">${S.log.map(l => `<li><div><b>${esc(l.why)}</b><p>${l.d}</p></div><span class="badt">${won(l.m)}, ${l.pt}점</span></li>`).join('')}</ul>` : '<p class="okt">아직 단속된 적이 없어요.</p>'}<p class="hint">벌칙 기준</p><dl class="sum"><dt>신호위반, 불법 유턴</dt><dd>${won(CFG.signalFine)}, ${CFG.signalPoint}점</dd><dt>같은 날 반복할 때마다</dt><dd>+${won(CFG.signalRepeat)}</dd><dt>우회전 일시정지 위반</dt><dd>8,000원, 5점</dd>${tr}<dt>어린이보호구역 과속</dt><dd>두 배</dd><dt>보행자 사고</dt><dd>30,000원, 20점</dd></dl>`, [['닫기']]);
}
function openMenu() {
  if (!$('modal').hidden) return; const S = G.S, d = G.mode === 'drive';
  modal('메뉴', `<ul class="shop"><li><div><b>이달 ${ranking().findIndex(e => e.me) + 1}위</b><p>${S.month}월 ${S.day}일차, 평점 ${myRating().toFixed(1)}</p></div><span class="own">실적 ${won(S.rev)}</span></li>${S.today.ms ? S.today.ms.map(m => `<li><div><b>목표: ${m.n}</b><p>보너스 ${won(m.rw)}</p></div><span class="own">${m.c}/${m.goal}</span></li>`).join('') : ''}${d ? Object.keys(ITEMS).filter(k => S.items[k] && !ITEMS[k].auto).map(k => `<li><div><b>${ITEMS[k].n} (${S.items[k] || 0})</b><p>${ITEMS[k].d}</p></div><button data-use="${k}" ${S.items[k] ? '' : 'disabled'}>사용</button></li>`).join('') : ''}
  ${d && G.job && G.job.phase === 'pickup' ? '<li><div><b>콜 취소</b><p>별점 1점을 받아요</p></div><button data-act="cancel">취소</button></li>' : ''}
  ${d ? `<li><div><b>대리 불러 퇴근</b><p>${G.job ? '손님이 있을 땐 부를 수 없어요' : '지금 바로 집으로 돌아가요'}</p></div><button data-act="proxy" ${G.job ? 'disabled' : ''}>${won(CFG.proxy)}</button></li>` : ''}
  <li><div><b>단속 기록</b><p>벌점 ${S.points}/${CFG.suspendPoint}, 신호 연속 준수 ${S.obey || 0}번</p></div><button data-act="log">보기</button></li><li><div><b>소리</b><p>엔진과 효과음</p></div><button data-act="snd">${A.on ? '켜짐' : '꺼짐'}</button></li><li><div><b>라디오</b><p>누를 때마다 다음 채널</p></div><button data-act="mus">${A.music ? station().n : '꺼짐'}</button></li><li><div><b>진동</b><p>${canBuzz ? '위반, 벌금, 사고 때 울려요' : '이 기기는 진동을 지원하지 않아 화면 흔들림으로 대신해요'}</p></div>${canBuzz ? `<button data-act="vib">${A.vib ? '켜짐' : '꺼짐'}</button>` : ''}</li>
  <li><div><b>전체 화면</b><p>가로로 돌리면 더 넓게 보여요</p></div><button data-act="full">전환</button></li><li><div><b>조작 방법</b><p>처음 안내를 다시 봐요</p></div><button data-act="how">보기</button></li></ul>`, [['계속하기']]);
}
function act(a) {
  if (a === 'snd') { A.on = !A.on; if (A.out) A.out.gain.value = A.on ? .8 : 0; } if (a === 'mus') nextRadio(); if (a === 'vib') { A.vib = !A.vib; buzz(80); }
  if (a === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else goFull(); return; }
  closeModal(); if (a === 'snd' || a === 'mus' || a === 'vib') openMenu(); if (a === 'how') tutorial(); if (a === 'log') fineLog(); if (a === 'cancel') cancelJob(); if (a === 'proxy') { pay(CFG.proxy, 'cost'); fade(() => goHome()); }
}
function goFull() { const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; try { const p = f && f.call(e); if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => toast('이 브라우저에선 전체 화면을 쓸 수 없어요', 'warn')); else if (!f) toast('이 브라우저에선 전체 화면을 쓸 수 없어요', 'warn'); } catch (x) { /* 미지원 */ } }
function closet() { const cols = [['빨강', 0xe8412c], ['남색', 0x24406e], ['녹색', 0x2f6b45], ['주황', 0xe07a20], ['검정', 0x33383b], ['흰색', 0xe6e8ea]], hat = [['검정 모자', 0x22252a], ['남색 모자', 0x1f3558], ['카키 모자', 0x5a5a3c], ['모자 벗기', 0]]; modal('옷 갈아입기', `<p>캐릭터 색</p><div class="sw">${cols.map(c => `<button data-look="top:${c[1]}" style="background:#${c[1].toString(16)}" aria-label="${c[0]}"></button>`).join('')}</div><p>모자</p><div class="sw">${hat.map(c => `<button data-look="cap:${c[1]}" ${c[1] ? `style="background:#${c[1].toString(16)}"` : ''} aria-label="${c[0]}">${c[1] ? '' : '없음'}</button>`).join('')}</div>`, [['완료']]); }

// ---- 지도 ----
const MAP = { s: .5, ox: -600, oz: -545, w: 600, h: 560 };
function bakeMap() {
  const c = document.createElement('canvas'), k = 2; c.width = MAP.w * k; c.height = MAP.h * k; const x = c.getContext('2d'); x.scale(k * MAP.s, k * MAP.s); x.translate(-MAP.ox, -MAP.oz); x.fillStyle = '#3a3f3c'; x.fillRect(-600, -545, 1200, 1120); x.fillStyle = '#2f4a57'; x.fillRect(-600, 4, 1200, 132);
  x.fillStyle = '#46543f'; for (const [a, b, w, h] of [[-49, -229, 218, 98], [311, -109, 98, 88], [431, 401, 98, 98], [-170, -545, 230, 50]]) x.fillRect(a, b, w, h);
  x.lineCap = 'round'; for (const [w, col] of [[19, '#24282a'], [13, '#8b9090']]) { if (w === 19) for (const [aw, ac] of [[9, '#24282a'], [5.6, '#6f7576']]) { x.lineWidth = aw; x.strokeStyle = ac; x.beginPath(); for (const a of AL) a.t === 'v' ? (x.moveTo(a.p, a.lo), x.lineTo(a.p, a.hi)) : (x.moveTo(a.lo, a.p), x.lineTo(a.hi, a.p)); x.stroke(); } x.lineWidth = w; x.strokeStyle = col; x.beginPath(); for (let r = 0; r < NR; r++) for (let q = 0; q < NC; q++) { if (hasH(q, r)) { x.moveTo(COLS[q], ROWS[r]); x.lineTo(COLS[q + 1], ROWS[r]); } if (hasV(q, r)) { x.moveTo(COLS[q], ROWS[r]); x.lineTo(COLS[q], ROWS[r + 1]); } } x.stroke(); }
  MAP.c = c;
}
const SVC_COL = { home: '#d9702a', garage: '#c23a2c', fuel: '#2f9a5a', food: '#a0692f', store: '#2f86d0' };
function drawMap(x, z, big) { // 좌표계가 월드(m)인 상태에서 호출
  x.drawImage(MAP.c, MAP.ox, MAP.oz, 1200, 1120); const nav = G.S.up.nav;
  for (const k in T.jam) { const [t, c, r] = k.split(':').map((v, i) => i ? +v : v); x.lineWidth = 9; x.strokeStyle = T.jam[k] > .6 ? '#d8382c' : '#e08a2a'; x.beginPath(); x.moveTo(COLS[c], ROWS[r]); t === 'h' ? x.lineTo(COLS[c + 1], ROWS[r]) : x.lineTo(COLS[c], ROWS[r + 1]); x.stroke(); } // 정체 구간
  if (nav && G.route) { x.strokeStyle = '#2f7bff'; x.lineWidth = big ? 9 : 8; x.lineJoin = 'round'; x.beginPath(); G.route.pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); }
  if (nav >= 2 || big) { x.fillStyle = '#d0342c'; for (const k of SIGCAM) { const [c, r] = k.split(','); x.fillRect(COLS[c] - 4, ROWS[r] - 4, 8, 8); } for (const k of SPEEDCAM) { const [t, c, r] = k.split(':').map((v, i) => i ? +v : v); const a = t === 'h' ? [(COLS[c] + COLS[c + 1]) / 2, ROWS[r]] : [COLS[c], (ROWS[r] + ROWS[r + 1]) / 2]; x.beginPath(); x.arc(a[0], a[1], 5, 0, 7); x.fill(); } }
  for (const s of SERVICES) { x.fillStyle = SVC_COL[s.svc]; x.beginPath(); x.arc(s.x, s.z, big ? 10 : 8, 0, 7); x.fill(); }
  if (nav >= 3) { x.fillStyle = '#ffb700'; x.strokeStyle = '#33221a'; x.lineWidth = 2; for (const h of G.hail) { x.beginPath(); x.arc(h.x, h.z, 7, 0, 7); x.fill(); x.stroke(); } }
  for (const h of HOT) { const v = hotLevel(h), su = G.surge && G.surge.h === h; if (v < .5 && !su) continue; x.fillStyle = su ? '#ff5a1f88' : '#ffb02055'; x.beginPath(); x.arc(h.x, h.z, su ? 52 : 26 + v * 16, 0, 7); x.fill(); } // 붐비는 번화가
  if (!big) { x.fillStyle = '#4f86ff'; for (const p of POSTS) if (!(p.away > 0)) x.fillRect(p.x - 6, p.z - 6, 12, 12); for (const t of T.cars) if (t.kind === 'police' && t.x < 9e5) x.fillRect(t.x - 6, t.z - 6, 12, 12); for (const u of COP.units) if (u.on) { x.fillStyle = Math.floor(G.time * 6) % 2 ? '#ff2a1c' : '#4f86ff'; x.beginPath(); x.arc(u.x, u.z, 10, 0, 7); x.fill(); } }
  const b = G.beaconAt; if (b) { x.fillStyle = '#ffc928'; x.strokeStyle = '#33221a'; x.lineWidth = 4; x.beginPath(); x.arc(b.x, b.z, 12, 0, 7); x.fill(); x.stroke(); }
}
function carMark(x, k) { x.fillStyle = '#e8642c'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -11 * k); x.lineTo(8 * k, 9 * k); x.lineTo(0, 5 * k); x.lineTo(-8 * k, 9 * k); x.closePath(); x.fill(); x.stroke(); }
function miniMap() {
  const c = $('mini'), x = c.getContext('2d'), w = c.width, k = .95; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#3a3f3c'; x.fillRect(0, 0, w, w); x.translate(w / 2, w * .6); x.rotate(G.car.yaw); x.scale(k, k); x.translate(-G.car.x, -G.car.z); drawMap(x); x.setTransform(1, 0, 0, 1, w / 2, w * .6); carMark(x, 1.2);
}
function openMap() {
  if (!$('modal').hidden) return; modal('서울 지도', `<div class="gd">${[['편의점', 'store'], ['주유소', 'fuel'], ['정비소', 'garage'], ['기사식당', 'food'], ['집', 'home']].map(e => `<button data-guide="${e[1]}"><i style="background:${SVC_COL[e[1]]}"></i>${e[0]} 안내</button>`).join('')}</div><div class="mapw"><canvas id="bigmap" width="1200" height="1120"></canvas></div><p class="leg"><span><i class="sq"></i>단속 카메라</span><span><i class="hot"></i>붐비는 번화가</span><span><i style="background:#d8382c"></i>정체</span></p>`, [['닫기']]);
  const x = $('bigmap').getContext('2d'); x.translate(600, 545); drawMap(x, 0, true); x.font = '23px ' + FONT; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = '#15181a'; x.fillStyle = '#f1ede0'; for (const p of PLACES) { const a = p.x + p.R[0] * 44, b = p.z + p.R[1] * 26 + 8; x.strokeText(p.n, a, b); x.fillText(p.n, a, b); }
  x.translate(G.car.x, G.car.z); x.rotate(-G.car.yaw); carMark(x, 2);
  const b = $('mb'); b.scrollTop = (G.car.z + 545) / 1120 * $('bigmap').clientHeight - b.clientHeight / 2;
}

// ---- HUD ----
function hud() {
  const S = G.S, d = G.mode === 'drive'; if (G.mode === 'title') return;
  const nt = hour() >= 19 || hour() < 6; setT('date', `${nt ? '☾ 밤' : '☀ 낮'} ${clock()}, ${S.day}일차`); $('stat').classList.toggle('night', nt); { setT('goal', S.exam ? `모범 심사 ${S.exam.n}/${CAREER.exam.rides}` : ''); $('goal').hidden = !S.exam; } setT('money', won(S.money)); $('money').classList.toggle('neg', S.money < 0);
  for (const [id, v, bad] of [['bf', S.fatigue, S.fatigue > 70], ['bg', S.fuel, S.fuel < 20], ['bh', S.hp, S.hp < 35]]) { const e = $(id); e.style.width = clamp(v, 0, 100) + '%'; e.parentNode.classList.toggle('low', bad); }
  if (!d) { $('go').hidden = $('tout').hidden = $('warn').hidden = true; return; }
  setT('spd', String(Math.floor(Math.abs(G.car.v) * CFG.kmh))); setT('lim', String(G.limit || 50)); $('lim').classList.toggle('over', Math.abs(G.car.v) * CFG.kmh > (G.limit || 50) + 3);
  const J = G.job, b = $('job'), t = G.beaconAt;
  if ((J || G.guide) && t) {
    b.hidden = false; const ride = J && J.phase === 'ride'; setT('jt', !J ? `${t.n} 가는 길` : ride ? t.n : J.phase === 'pickup' ? `${t.n} 손님 태우기` : t.n); const R = G.route;
    setT('jd', R ? (S.up.nav && R.turn ? `${Math.round(R.turn[1] / 10) * 10}m 앞 ${R.turn[0]}${R.turn[1] < 70 ? { 좌회전: ', 1차로 화살표 신호', 유턴: ', 1차로 유턴 구역', 우회전: ', 2차로' }[R.turn[0]] : `, 총 ${kmText(R.len)}`}` : `남은 거리 ${kmText(R.len)}`) : ''); const left = !J ? 99 : ride ? J.limit - J.t : J.left; setT('jl', !J || left === undefined ? '' : left > 40 ? '여유' : left > 0 ? `${Math.ceil(left)}초` : '늦음'); $('jl').classList.toggle('neg', left < 10);
    $('arr').style.transform = `rotate(${Math.atan2(t.x - G.car.x, -(t.z - G.car.z)) + G.car.yaw}rad)`; $('js').hidden = !ride; if (ride) { $('jsb').style.width = J.sat + '%'; $('jsb').className = J.sat < 48 ? 'low' : ''; }
  } else b.hidden = true;
  const p = G.prompt, L = { home: '퇴근하기', garage: '정비소 들어가기', fuel: '연료 채우기', food: '국밥 먹기 8,000원', store: '편의점 들어가기' }; $('go').hidden = !p; if (p) setT('go', L[p.svc]); $('tout').hidden = !(nearPed() && !G.choice && !p);
  // 다가오는 교차로의 신호를 화면과 정지선에 크게 보여준다
  { const A = G.at, h = heading(), bar = G.stopBar; let s = null; if (A && !A.node && G.mode === 'drive' && (h % 2 === 1) === (A.type === 'h')) { const n = h === 1 || h === 2 ? A.b : A.a, F = DIRS[h], Q = DIRS[(h + 1) % 4], rem = (COLS[n[0]] - G.car.x) * F[0] + (ROWS[n[1]] - G.car.z) * F[1] - RW - 5.4;
      if (isSignal(n[0], n[1]) && rem > -5 && rem < 85) { s = signal(n[0], n[1], h); const left = signalLeft(n[0], n[1], h), e = $('sgl'), v = G.car.v; e.className = s + (G.sgk === n + ':' + h && s === 'r' && v > 3 ? ' alarm' : ''); setT('sgt', { r: rem > 4 ? `정지 ${Math.round(rem)}m` : '정지', y: '곧 빨간불', l: '좌회전만', g: '직진' }[s] + (S.up.nav >= 3 ? ` ${left}초` : ''));
        bar.position.set(COLS[n[0]] - F[0] * (RW + 6.9) + Q[0] * 3.5, .05, ROWS[n[1]] - F[1] * (RW + 6.9) + Q[1] * 3.5); bar.rotation.y = yawOf(h); bar.material.color.set({ r: 0xff2a1c, y: 0xffb01e, l: 0x2dff8a, g: 0x2dff8a }[s]);
        const k = n + ':' + h; if (s === 'r' && v > 5 && rem > 0 && rem < v * v / 11 + 7 && G.sgk !== k) { G.sgk = k; SFX.beep(); buzz(60);  } else if (s !== 'r' && G.sgk === k) G.sgk = null; } }
    $('sgl').hidden = !s; bar.visible = !!s; $('pts').hidden = !S.points; setT('pts', `벌점 ${S.points}/${CFG.suspendPoint}`); $('pts').classList.toggle('hot', S.points >= CFG.suspendPoint / 2); }
  { const e = J && J.ev, C = G.chase; $('warn').hidden = !e && !C; $('warn').classList.toggle('cop', !!C); document.body.classList.toggle('chase', !!C && G.mode === 'drive'); $('call').hidden = !G.offer || !!C; if (!$('warn').hidden) b.hidden = true; $('rear').hidden = !C || !!C.ar || !!S.view; if (C) { setT('wt', C.ar ? '경찰 단속 중' : C.t < COP.grace ? `${C.why}! 길가에 세우세요` : '도주 중, 벌금이 늘어요'); $('wb').style.width = (C.t < COP.grace ? 1 - C.t / COP.grace : clamp((C.t - COP.grace) / (COP.max - COP.grace), 0, 1)) * 100 + '%'; } else if (e) { setT('wt', e.k === 'puke' ? '취객 구토 직전! 지금 차를 세우세요' : e.stop ? '길가에 차를 세우세요' : '취객 난동! 핸들을 꽉 잡으세요'); $('wb').style.width = clamp(e.t / e.max, 0, 1) * 100 + '%'; } $('rev').classList.toggle('on', !!S.gearR); hudDrive(); setT('vw', S.view ? '운전석' : '위에서'); $('dirty').hidden = !S.dirty; }
  $('lid').style.setProperty('--b', S.fatigue > 70 ? (Math.sin(Math.min(1, G.blink) * Math.PI) * clamp((S.fatigue - 60) / 40, .2, .9)).toFixed(3) : 0); miniMap();
}
function showMode() { document.body.dataset.mode = G.mode; $('title').hidden = G.mode !== 'title'; $('hud').hidden = G.mode === 'title'; $('receipt').hidden = true; $('go').hidden = true; hudT = 0; skyT = 0; }
function initUI() {
  bakeMap(); $('cont').hidden = !G.hasSave; $('new').className = G.hasSave ? '' : 'pri'; const I = G.input;
  $('new').onclick = () => { audioStart(); if (G.hasSave && $('new').dataset.ok !== '1') { $('new').dataset.ok = '1'; $('new').textContent = '저장을 지우고 시작'; return; } setup(); }; $('cont').onclick = () => { audioStart(); rebind(); fade(enterHome); };
  addEventListener('pointerdown', audioStart); addEventListener('contextmenu', e => e.preventDefault());
  // 페달
  for (const [id, k] of [['gas', 'gas'], ['brk', 'brake']]) { const e = $(id), up = () => { I[k] = 0; e.classList.remove('hold'); }; e.addEventListener('pointerdown', v => { v.preventDefault(); try { e.setPointerCapture(v.pointerId); } catch (x) { /* 합성 이벤트 */ } I[k] = 1; e.classList.add('hold'); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, up); }
  // 핸들: 자리는 고정. 핸들 가운데를 기준으로 손가락의 좌우 위치만큼 감기고, 떼면 바로 풀린다
  const st = $('steer'), whl = $('whl'); let id = null;
  const mv = v => { if (v.pointerId !== id) return; const b = st.getBoundingClientRect(), d = clamp((v.clientX - b.left - b.width / 2) / 72, -1, 1), a = Math.abs(d); I.pad = a < .1 ? 0 : Math.sign(d) * Math.pow((a - .1) / .9, 1.45); };
  G.stickOff = () => { id = null; I.pad = null; whl.classList.remove('grip'); }; const en = v => { if (v.pointerId === id) G.stickOff(); };
  st.addEventListener('pointerdown', v => { v.preventDefault(); if (id !== null) return; id = v.pointerId; try { st.setPointerCapture(id); } catch (x) { /* 합성 이벤트 */ } whl.classList.add('grip'); mv(v); }); st.addEventListener('pointermove', mv); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(n, en);
  const honk = () => { SFX.horn(); const c = G.car; for (const o of T.cars) { const dx = o.x - c.x, dz = o.z - c.z, f = -dx * Math.sin(c.yaw) - dz * Math.cos(c.yaw); if (f > 0 && f < 22 && hyp(dx, dz) < 23) o.rush = 3; } for (const p of T.peds) if (p.stray && hyp(p.x - c.x, p.z - c.z) < 30) p.back(); };
  const toggleView = () => { G.S.view = G.S.view ? 0 : 1; SFX.tap(); hudT = 0; save(); }, toggleGear = () => { if (Math.abs(G.car.v) > 1.5) return toast('멈춘 뒤에 기어를 바꾸세요', 'warn', 'gear'); G.S.gearR = G.S.gearR ? 0 : 1; SFX.tap(); toast(G.S.gearR ? '후진 기어(R). 엑셀을 밟으면 뒤로 가요' : '전진 기어(D)', 'ok', 'gear'); hudT = 0; };
  const tapOn = (i, f) => $(i).addEventListener('click', f); tapOn('horn', honk); tapOn('view', toggleView); tapOn('rev', toggleGear); tapOn('tout', tout); tapOn('menu', openMenu); tapOn('mini', openMap);
  const homeAct = k => ({ bed: () => sleep(), pc: () => openShop('home'), closet, door: () => G.S.T >= 1700 ? toast('너무 늦었어요. 먼저 주무세요', 'warn') : fade(startShift) })[k](); H.act = homeAct; const go = () => G.mode === 'home' ? H.near && homeAct(H.near.k) : interact(); tapOn('go', go);
  $('homebar').addEventListener('click', e => { const k = e.target.dataset.k; if (k) { SFX.tap(); homeAct(k); } }); $('call').addEventListener('click', e => { if (e.target.id === 'acc') acceptOffer(); }); $('choice').addEventListener('click', e => { if (e.target.dataset.i) answer(+e.target.dataset.i); });
  $('modal').addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; const D = t.dataset; SFX.tap(); if (D.pick) { const [k, v] = D.pick.split(':'); pk[k] = v; return setup(G.step); } if (D.tab) return openShop(G.shop, D.tab); if (D.buy) return buy(D.buy); if (D.use) return useItem(D.use); if (D.guide) { closeModal(); return guideTo(D.guide); } if (D.act) return act(D.act); if (D.look) { const [k, v] = D.look.split(':'); G.S.look[k] = +v; setMyLook(G.S); save(); return; } if (D.i) { const b = G.mbtns[+D.i]; closeModal(); if (b[1]) b[1](); } });
  $('cv').addEventListener('pointerdown', e => { if (G.mode === 'home' && !G.paused) tapHome(e.clientX, e.clientY); });
  const K = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'brake' };
  addEventListener('keydown', e => { if (G.mode === 'title') return; if (!$('modal').hidden) { if (e.code === 'Escape' && !G.over && !document.querySelector('#mb .picks')) closeModal(); return; } if (K[e.code]) { I[K[e.code]] = 1; e.preventDefault(); return; } if (e.repeat) return; const f = { KeyF: acceptOffer, KeyH: tout, KeyQ: honk, KeyE: go, KeyM: openMap, KeyV: toggleView, KeyR: toggleGear, Escape: openMenu, Digit1: () => answer(0), Digit2: () => answer(1), Digit3: () => answer(2), Digit4: () => answer(3) }[e.code]; if (f && (G.mode === 'drive' || e.code === 'KeyE' || e.code === 'Escape')) f(); });
  addEventListener('keyup', e => { if (K[e.code]) I[K[e.code]] = 0; }); addEventListener('blur', resetHold);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { resetHold(); if (A.ctx) A.ctx.suspend(); if (G.mode === 'drive') openMenu(); } else if (A.ctx) A.ctx.resume(); });
}
