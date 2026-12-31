// 효과음과 배경음악. 모두 코드로 만든 소리라 음원 파일이 없다.
const A = { ctx: null, on: true, music: true, vib: true };
// 진동: 안드로이드 크롬 등에서만 된다. 아이폰 사파리는 웹 진동을 지원하지 않아 화면 흔들림이 대신한다.
const canBuzz = typeof navigator.vibrate === 'function';
function buzz(p) { if (!A.vib || !canBuzz || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return; try { navigator.vibrate(p); } catch (e) {} }
function audioStart() {
  if (A.ctx) { A.ctx.state === 'suspended' && A.ctx.resume().catch(() => {}); return; }
  try {
    const x = A.ctx = new (window.AudioContext || window.webkitAudioContext)(); A.out = x.createGain(); A.out.gain.value = A.on ? .8 : 0; A.out.connect(x.destination);
    A.eng = x.createOscillator(); A.eng.type = 'sawtooth'; A.eng2 = x.createOscillator(); A.eng2.type = 'triangle'; A.lp = x.createBiquadFilter(); A.lp.type = 'lowpass'; A.lp.frequency.value = 200; A.eg = x.createGain(); A.eg.gain.value = 0;
    A.eng.connect(A.lp); A.eng2.connect(A.lp); A.lp.connect(A.eg); A.eg.connect(A.out); A.eng.start(); A.eng2.start();
    const n = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; A.noise = n;
    const r = x.createBufferSource(); r.buffer = n; r.loop = true; const f = x.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; A.rg = x.createGain(); A.rg.gain.value = 0; r.connect(f); f.connect(A.rg); A.rg.connect(A.out); r.start();
    A.next = x.currentTime + .1; A.step = 0;
  } catch (e) { A.ctx = null; }
}
function tone(f, t = .15, type = 'sine', v = .15, at = 0, to) {
  if (!A.ctx) return; const x = A.ctx, o = x.createOscillator(), g = x.createGain(), s = x.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + t);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .008); g.gain.exponentialRampToValueAtTime(.0008, s + t); o.connect(g); g.connect(A.out); o.start(s); o.stop(s + t + .03);
}
function burst(t, v, f) { if (!A.ctx) return; const x = A.ctx, s = x.createBufferSource(), g = x.createGain(), b = x.createBiquadFilter(); s.buffer = A.noise; b.type = 'lowpass'; b.frequency.value = f; g.gain.setValueAtTime(v, x.currentTime); g.gain.exponentialRampToValueAtTime(.001, x.currentTime + t); s.connect(b); b.connect(g); g.connect(A.out); s.start(0, Math.random()); s.stop(x.currentTime + t); }
const SFX = {
  tap: () => tone(620, .07, 'triangle', .12), call: () => [784, 988, 1175].forEach((f, i) => tone(f, .16, 'triangle', .16, i * .11)), coin: () => { tone(988, .09, 'square', .07); tone(1319, .3, 'square', .07, .09); },
  door: () => burst(.16, .5, 380), crash: () => { burst(.4, .8, 900); tone(110, .3, 'sawtooth', .14, 0, 45); }, flash: () => { burst(.07, .5, 6000); tone(1900, .1, 'square', .06, .05); tone(420, .4, 'sawtooth', .09, .14); },
  horn: () => { tone(392, .38, 'square', .08); tone(494, .38, 'square', .08); }, bad: () => { tone(300, .18, 'triangle', .18); tone(210, .3, 'triangle', .18, .15); }, beep: () => { tone(1500, .07, 'square', .05); tone(1500, .07, 'square', .05, .14); },
  stamp: () => { burst(.12, .9, 700); tone(90, .25, 'sine', .3, 0, 45); tone(300, .18, 'triangle', .14, .12); tone(210, .3, 'triangle', .14, .27); }, puke: () => { burst(.5, .6, 500); tone(150, .5, 'sawtooth', .07, 0, 70); burst(.9, .3, 1400); }, siren: () => [0, 1, 2, 3].forEach(i => tone(i % 2 ? 660 : 880, .3, 'square', .06, i * .3)),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .28, 'triangle', .17, i * .14)), sleep: () => [659, 587, 494, 392].forEach((f, i) => tone(f, .5, 'sine', .14, i * .28)),
};
const CHORD = [[220, 262, 330, 392], [175, 220, 262, 330], [262, 330, 392, 494], [196, 247, 294, 349]], MEL = [659, 784, 880, 784, 659, 587, 523, 587, 659, 523, 440, 523, 587, 494, 392, 494];
function audioTick(speed, thr, driving, rain) {
  if (!A.ctx) return; const x = A.ctx, t = x.currentTime;
  const f = 42 + (speed % 9) * 5 + speed * 2.2; A.eng.frequency.setTargetAtTime(f, t, .06); A.eng2.frequency.setTargetAtTime(f * 1.5, t, .06); A.lp.frequency.setTargetAtTime(150 + speed * 14 + thr * 220, t, .08); A.eg.gain.setTargetAtTime(driving ? .07 + thr * .06 : 0, t, .1);
  A.rg.gain.setTargetAtTime(driving ? speed * .0022 + (rain ? .05 : 0) : 0, t, .2);
  if (A.next < t - 1) A.next = t; // 탭이 멈췄다가 돌아온 경우
  while (A.next < t + .15) { if (A.music) { const s = A.step, c = CHORD[(s >> 3) % 4], at = A.next - t; if (s % 8 === 0) tone(c[0] / 2, 1.1, 'triangle', .1, at); if (s % 2 === 0) tone(c[(s >> 1) % 4], .4, 'sine', .055, at); if ((s * 7 + (s >> 4)) % 5 < 2) tone(MEL[(s + (s >> 5)) % 16], .45, 'triangle', .035, at); } A.step++; A.next += .27; }
}
