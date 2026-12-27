// 소리: 파일 없이 브라우저가 바로 만들어 낸다
let A, eng, wind, sea, skid, master, on = true;
const noise = () => { const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .96 + (Math.random() * 2 - 1) * .3; d[i] = l; } const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
const band = (type, f, q = .7) => { const s = noise(), b = A.createBiquadFilter(), g = A.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(master); return { b, g }; };
export const sound = {
  wake() {
    try {
      if (!A) { A = new (window.AudioContext || window.webkitAudioContext)(); master = A.createGain(); master.gain.value = on ? .8 : 0; master.connect(A.destination); wind = band('lowpass', 500); sea = band('lowpass', 420, .3); skid = band('bandpass', 1500, 2.5); }
      A.resume();
    } catch (e) { A = null; }
  },
  start(ev) {
    this.wake(); if (!A) return;
    try {
      if (eng) eng.o.forEach(o => o.stop()); const g = A.createGain(), f = A.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 400; f.connect(g).connect(master); eng = { g, f, ev, o: (ev ? [['sine', 6, .5], ['triangle', 9.02, .22]] : [['sawtooth', 1, .34], ['square', .5, .22], ['sawtooth', 1.505, .12]]).map(([t, m, v]) => { const o = A.createOscillator(), q = A.createGain(); o.type = t; q.gain.value = v; o.connect(q).connect(f); o.m = m; o.start(); return o; }) };
    } catch (e) { A = null; }
  },
  drive(v, gas, slip, off, shore, fan = 0) {
    if (!A || !eng) return; const t = A.currentTime, s = Math.abs(v), set = (p, x, k = .08) => p.setTargetAtTime(x, t, k), gear = eng.ev ? 0 : Math.min(4, s / 8.5 | 0), r = eng.ev ? s / 40 : Math.min(2, .28 + (s - gear * 8.5) / 8.5 * .5 + gear * .05);
    for (const o of eng.o) set(o.frequency, (34 + r * 74 + fan * 46) * o.m); set(eng.f.frequency, 220 + r * 700 + gas * 500); set(eng.g.gain, eng.ev ? .015 + s * .0011 + fan * .035 : .05 + gas * .055 + r * .03); set(wind.g.gain, Math.min(.5, s * s * .00042) * (1 - fan * .4) + fan * .12 + off * Math.min(.35, s * .03)); set(wind.b.frequency, 260 + s * 26 + off * 300); set(skid.g.gain, slip > .25 && s > 4 ? Math.min(.5, slip * .4) : 0, .04); set(sea.g.gain, shore * (.32 + .16 * Math.sin(t * .8)), .3);
  },
  jet(p) { if (!A || !p && !this.jt) return; this.jt ||= [band('lowpass', 900, .6), band('bandpass', 2600, .8)]; const t = A.currentTime; this.jt[0].g.gain.setTargetAtTime(p * .75, t, .06); this.jt[1].g.gain.setTargetAtTime(p * .16, t, .06); }, // 부스터의 분사음
  ignite() { this.crash(.25); this.hop(3); },
  note(f, d = .16, w = 0, type = 'sine', v = .22) { if (!A) return; const t = A.currentTime + w, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + .05); },
  pick(n) { const s = [0, 2, 4, 7, 9][n % 5]; this.note(660 * 2 ** (s / 12), .18); this.note(1320 * 2 ** (s / 12), .24, .05, 'sine', .12); },
  hit(p) { if (!A) return; const g = A.createGain(), s = noise(), f = A.createBiquadFilter(), t = A.currentTime; f.type = 'lowpass'; f.frequency.value = 300 + p * 60; g.gain.setValueAtTime(Math.min(1.4, .3 + p * .09), t); g.gain.exponentialRampToValueAtTime(.001, t + .28); s.connect(f).connect(g).connect(master); s.stop(t + .3); },
  crash(k = 1) { if (!A) return; const t = A.currentTime, d = .5 + k * .9; for (const [f0, f1, v] of [[900, 140, .9], [2600, 500, .32]]) { const g = A.createGain(), s = noise(), f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v * (.45 + k * .8), t + .03); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(master); s.stop(t + d + .05); } },
  splash() { if (!A) return; const t = A.currentTime, g = A.createGain(), s = noise(), f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2400, t + .5); f.Q.value = .5; g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(1.1, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + .9); s.connect(f).connect(g).connect(master); s.stop(t + 1); },
  hop(n = 0) { if (!A) return; const t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(300 + n * 90, t); o.frequency.exponentialRampToValueAtTime(720 + n * 160, t + .13); g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(master); o.start(t); o.stop(t + .22); },
  camera() { this.note(1900, .05, 0, 'square', .12); this.note(1500, .07, .07, 'square', .12); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { this.note(f, .5, i * .13, 'triangle', .2); this.note(f / 2, .5, i * .13, 'sine', .12); }); },
  quiet() { if (A && eng) for (const x of [eng.g, wind.g, skid.g, ...(this.jt || []).map(j => j.g)]) x.gain.setTargetAtTime(0, A.currentTime, .15); },
  toggle() { on = !on; if (master) master.gain.setTargetAtTime(on ? .8 : 0, A.currentTime, .05); return on; }, get on() { return on; },
};
