(() => {
  'use strict';

  /* 무기와 폭발 소리. 소리 파일 없이 그 자리에서 만들어서 용량이 늘지 않아요. */
  const SGJ = window.SGJ;
  let AC = null;
  let out = null;
  let noise = null;
  let beamNode = null;
  const last = {};

  function ready() {
    if (SGJ.muted) return false;
    AC = SGJ.getAC();
    if (!AC || AC.state !== 'running') return false;
    if (!out) {
      const comp = AC.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.16;
      out = AC.createGain();
      out.gain.value = 0.85;
      out.connect(comp);
      comp.connect(AC.destination);
      noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return true;
  }

  // 같은 소리가 한꺼번에 겹쳐 시끄러워지지 않게 간격을 둬요
  function gate(k, gap) {
    const n = performance.now();
    if (n - (last[k] || 0) < gap) return false;
    last[k] = n;
    return true;
  }

  function hiss(dur, vol, type, f0, f1, q = 0.8, delay = 0) {
    const t = AC.currentTime + delay;
    const s = AC.createBufferSource();
    s.buffer = noise;
    const f = AC.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = AC.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 1.2, dur + 0.05);
  }

  function osc(type, f0, f1, dur, vol, delay = 0) {
    const t = AC.currentTime + delay;
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  const snd = {
    vulcan(lv) {
      if (!gate('v', 78) || !ready()) return;
      hiss(0.06, 0.62, 'bandpass', 2200, 700, 0.7);
      osc('square', 230 + lv * 14, 62, 0.07, 0.17);
    },
    missile() {
      if (!gate('m', 140) || !ready()) return;
      hiss(0.4, 0.8, 'bandpass', 420, 2600, 0.9);
      osc('sawtooth', 190, 55, 0.2, 0.2);
    },
    tick() {
      if (!gate('t', 55) || !ready()) return;
      hiss(0.03, 0.17, 'highpass', 2800, 5200, 0.7);
    },
    // size 1 작은 폭발, 2 중간, 3 거대
    boom(size = 1) {
      if (!gate('b' + size, size === 1 ? 45 : 90) || !ready()) return;
      const d = [0, 0.38, 0.75, 1.7][size];
      const v = [0, 0.62, 0.85, 1.05][size];
      hiss(d, v, 'lowpass', [0, 2600, 1900, 1500][size], [0, 160, 90, 45][size], 0.5);
      osc('sine', [0, 150, 120, 95][size], [0, 45, 34, 26][size], d * 0.8, v * 0.95);
      if (size > 1) hiss(d * 0.6, v * 0.35, 'bandpass', 700, 240, 1.4, 0.08);
    },
    power() {
      if (!ready()) return;
      [523, 784, 1046, 1568].forEach((f, i) => osc('square', f, f * 1.01, 0.16, 0.17, i * 0.06));
    },
    down() {
      if (!ready()) return;
      osc('sawtooth', 520, 90, 0.42, 0.3);
      hiss(0.3, 0.8, 'lowpass', 1800, 120, 0.6);
    },
    siren() {
      if (!ready()) return;
      for (let i = 0; i < 4; i++) {
        osc('sawtooth', 340, 640, 0.3, 0.17, i * 0.5);
        osc('sawtooth', 640, 340, 0.2, 0.15, i * 0.5 + 0.3);
      }
    },
    foeBeam() {
      if (!gate('fb', 400) || !ready()) return;
      osc('sawtooth', 90, 60, 0.9, 0.3);
      hiss(0.9, 0.6, 'bandpass', 1500, 500, 1.8);
    },
    charge() {
      if (!gate('ch', 400) || !ready()) return;
      osc('triangle', 180, 1300, 0.75, 0.2);
    },
    bomb(i) {
      if (!ready()) return;
      osc('sawtooth', 110, 900, 0.35, 0.09);
      snd.boom(3);
      if (i === 1) hiss(1.2, 0.3, 'bandpass', 900, 3200, 1.2);
    },
    // 레이저를 쏘는 동안 이어지는 소리
    beam(on, lv = 1) {
      if (!on || !ready()) {
        if (beamNode) {
          const n = beamNode;
          beamNode = null;
          try {
            n.g.gain.cancelScheduledValues(AC.currentTime);
            n.g.gain.setTargetAtTime(0, AC.currentTime, 0.03);
            n.list.forEach(o => o.stop(AC.currentTime + 0.25));
          } catch (e) {}
        }
        return;
      }
      if (!beamNode) {
        const g = AC.createGain();
        const f = AC.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 900;
        g.gain.value = 0;
        const list = [82, 123.5, 165].map((hz, i) => {
          const o = AC.createOscillator();
          o.type = i === 1 ? 'square' : 'sawtooth';
          o.frequency.value = hz * (1 + i * 0.004);
          o.connect(f);
          o.start();
          return o;
        });
        const s = AC.createBufferSource();
        s.buffer = noise;
        s.loop = true;
        const nf = AC.createBiquadFilter();
        nf.type = 'bandpass';
        nf.frequency.value = 2100;
        const ng = AC.createGain();
        ng.gain.value = 0.55;
        s.connect(nf); nf.connect(ng); ng.connect(g);
        s.start();
        list.push(s);
        f.connect(g);
        g.connect(out);
        beamNode = { g, f, list };
      }
      beamNode.g.gain.setTargetAtTime(0.022 + lv * 0.004, AC.currentTime, 0.04);
      beamNode.f.frequency.setTargetAtTime(700 + lv * 260, AC.currentTime, 0.05);
    }
  };

  // 화면을 떠나면 이어지던 소리를 바로 멈춰요
  document.addEventListener('visibilitychange', () => document.hidden && snd.beam(false));

  SGJ.snd = snd;
})();
