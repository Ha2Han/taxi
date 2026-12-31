const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const angDiff = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const hyp = Math.hypot;
function weighted(entries) {            // [[값, 가중치], ...]
  let t = rand(entries.reduce((s, e) => s + e[1], 0));
  for (const e of entries) if ((t -= e[1]) <= 0) return e[0];
  return entries[0][0];
}
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

// 여러 도형을 색이 든 하나의 메시로 합친다 (드로콜 절약)
const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(.5, .5, 1, 12),
  cyl6: new THREE.CylinderGeometry(.5, .5, 1, 6),
  cone: new THREE.ConeGeometry(.5, 1, 10),
  sph: new THREE.SphereGeometry(.5, 14, 10),
  blob: new THREE.IcosahedronGeometry(.5, 1),
  torus: new THREE.TorusGeometry(.5, .08, 8, 28),
};
{ // 나뭇잎 덩어리: 울퉁불퉁한 구
  const g = UNIT.leaf = new THREE.IcosahedronGeometry(.5, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 9 + y * 5) * .13 + Math.sin(z * 11 - y * 7) * .13; p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals();
}
// 전체 화면 색보정: 채도를 낮추고 대비를 올리고 어두운 곳은 청록, 밝은 곳은 누렇게
THREE.ShaderChunk.dithering_fragment += `
#ifndef NOGRADE
  vec3 gC = gl_FragColor.rgb; float gY = dot(gC, vec3(.3, .59, .11));
  gC = mix(vec3(gY), gC, 1.12); gC = mix(gC, gC * gC * (3. - 2. * gC), .3);
  gC *= mix(vec3(.94, .98, 1.08), vec3(1.03, 1.01, .97), smoothstep(.08, .7, gY)); gl_FragColor.rgb = gC;
#endif`;
// 이어 붙는 얼룩 무늬. r: 큰 얼룩, g: 잔 알갱이, b: 중간
function noiseTex() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N), q = seeded(4242);
  const layer = f => { const l = Array.from({ length: f * f }, q); return (u, v) => { const a = u / N * f, b = v / N * f, i = a | 0, j = b | 0, s = t => t * t * (3 - 2 * t), fx = s(a - i), fy = s(b - j), g = (m, n) => l[(n % f) * f + m % f]; return lerp(lerp(g(i, j), g(i + 1, j), fx), lerp(g(i, j + 1), g(i + 1, j + 1), fx), fy); }; };
  const L = [4, 8, 16, 32, 64, 128].map(layer);
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const n = L.map(f => f(u, v)), k = (v * N + u) * 4; d.data[k] = 255 * (n[0] * .4 + n[1] * .3 + n[2] * .2 + n[3] * .1); d.data[k + 1] = 255 * (n[4] * .3 + n[5] * .35 + q() * .35); d.data[k + 2] = 255 * (n[2] * .4 + n[3] * .35 + n[4] * .25); d.data[k + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// 재질에 콘크리트·아스팔트 같은 거친 때를 입힌다 (월드 좌표 기준)
function grit(m) {
  m.onBeforeCompile = s => {
    s.uniforms.gN = { value: W.noise };
    s.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = mat3(modelMatrix) * normal;');
    s.fragmentShader = 'uniform sampler2D gN; varying vec3 vWP; varying vec3 vWN;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      bool gUp = abs(vWN.y) > .6; vec2 gQ = gUp ? vWP.xz : vec2(vWP.x + vWP.z, vWP.y);
      float gR = .56 + texture2D(gN, gQ * .031).r * .55 + texture2D(gN, gQ * .29).g * .42;
      if (!gUp) { gR += (texture2D(gN, vec2(gQ.x * .16, gQ.y * .012)).b - .5) * .55; gR *= mix(.6, 1., smoothstep(0., 3.4, vWP.y)); }
      diffuseColor.rgb *= gR;`);
  };
  return m;
}
const _m = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _col = new THREE.Color();

class Builder {
  constructor(raw) { this.raw = raw; this.p = []; this.n = []; this.c = []; this.u = []; }
  // 바랜 듯한 현실적인 색으로 낮춘다. raw면 준 색 그대로.
  tint(c) { _col.set(c); if (this.raw) return; const h = _col.getHSL({}); _col.setHSL(h.h, h.s * .54, (h.l > .5 ? .5 + (h.l - .5) * .62 : h.l) * .96); }
  get empty() { return !this.p.length; }
  add(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    _n3.getNormalMatrix(_m); this.tint(color);
    const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, len = I ? I.count : P.count;
    for (let k = 0; k < len; k++) {
      const i = I ? I.getX(k) : k;
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_col.r, _col.g, _col.b); this.u.push(0, 0);
    }
    return this;
  }
  box(w, h, d, color, x, y, z, ry = 0, rx = 0, rz = 0) { return this.add(UNIT.box, color, x, y, z, w, h, d, rx, ry, rz); }
  cyl(r, h, color, x, y, z, rx = 0, ry = 0, rz = 0) { return this.add(UNIT.cyl, color, x, y, z, r * 2, h, r * 2, rx, ry, rz); }
  sph(rx, ry, rz, color, x, y, z) { return this.add(UNIT.sph, color, x, y, z, rx * 2, ry * 2, rz * 2); }
  cone(r, h, color, x, y, z) { return this.add(UNIT.cone, color, x, y, z, r * 2, h, r * 2); }
  // 네 점 (반시계), uv는 [u0,v0,u1,v1]
  quad(a, b, c, d, color, uv = [0, 0, 0, 0]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = hyp(nx, ny, nz) || 1;
    this.tint(color);
    const uvs = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], pts = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.p.push(...pts[i]); this.n.push(nx / l, ny / l, nz / l); this.c.push(_col.r, _col.g, _col.b); this.u.push(...uvs[i]);
    }
  }
  flat(x0, z0, x1, z1, y, color) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color); }
  // 벽면에 창문 무늬가 반복되는 건물 몸체
  facade(w, h, d, color, x, y, z, ou = 0, cell = 12.8) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
    const U = Math.max(1, Math.round(w / cell * 4)) / 4, V = Math.max(1, Math.round(h / cell * 4)) / 4, D = Math.max(1, Math.round(d / cell * 4)) / 4;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], color, [ou, 0, ou + U, V]);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], color, [ou, 0, ou + U, V]);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], color, [ou, 0, ou + D, V]);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], color, [ou, 0, ou + D, V]);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeBoundingSphere();
    return g;
  }
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.canvas = c; t.ctx = x;
  return t;
}
const FONT = "'Do Hyeon','Malgun Gothic','Apple SD Gothic Neo',sans-serif";
function rrect(x, a, b, w, h, r) {
  x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}
// 머리 위에 뜨는 글자 표지
function labelSprite(text, bg = '#15181a', fg = '#f1ede0', scale = 1) {
  const t = canvasTex(256, 96, (x, w, h) => {
    x.font = '44px ' + FONT; const tw = Math.min(236, x.measureText(text).width + 36);
    x.fillStyle = bg; rrect(x, (w - tw) / 2, 8, tw, 62, 5); x.fill();
    x.beginPath(); x.moveTo(w / 2 - 12, 68); x.lineTo(w / 2 + 12, 68); x.lineTo(w / 2, 88); x.fill();
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 41, 210);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, defines: { NOGRADE: 1 }, fog: false, transparent: true, depthWrite: false }));
  s.scale.set(3.2 * scale, 1.2 * scale, 1);
  return s;
}
function freeSprite(s) { if (!s) return; s.parent && s.parent.remove(s); s.material.map.dispose(); s.material.dispose(); }
