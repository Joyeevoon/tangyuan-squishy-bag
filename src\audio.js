// WebAudio 合成音效：捏、弹、撒、挤、快门
let ctx = null, master = null, noiseBuf = null, muted = false, sauceNode = null;
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.9; if (m) stopBgm(); else startBgm(); }
export function isMuted() { return muted; }
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.0, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    bgmBus = ctx.createGain(); bgmBus.gain.value = 0.0001; bgmBus.connect(master);
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.33; const fb = ctx.createGain(); fb.gain.value = 0.28;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    bgmBus.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  startBgm();
}
export function suspendAudio(hidden) { if (!ctx) return; if (hidden) ctx.suspend(); else if (!muted) ctx.resume(); }
// 录视频时把同一路声音接到 MediaStream
export function recordTap() {
  if (!ctx || !ctx.createMediaStreamDestination) return null;
  const dest = ctx.createMediaStreamDestination(); master.connect(dest);
  return { stream: dest.stream, done() { try { master.disconnect(dest); } catch (e) { } } };
}

// ---------- 背景音乐：八音盒小调（实时合成，无音频文件） ----------
let bgmBus = null, bgmOn = false, bgmTimer = 0, bgmNext = 0, bgmStep = 0;
const BPM = 92, STEP = 60 / BPM / 2; // 八分音符
const CHORDS = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]]; // C Am F G
const MEL = [76, 79, 81, 79, 76, 74, 72, 74, 72, 76, 74, 72, 69, 72, 74, 76, 77, 76, 74, 72, 74, 72, 69, 67, 71, 74, 72, 71, 67, 69, 71, 74];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function bell(when, midi, vol, dur) {
  const f = mtof(midi);
  [[1, 'sine', 1], [2.01, 'sine', 0.32], [3.98, 'triangle', 0.08]].forEach(([k, type, a]) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * k;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol * a, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur / k);
    o.connect(g).connect(bgmBus); o.start(when); o.stop(when + dur + 0.05);
  });
}
function schedule() {
  while (bgmNext < ctx.currentTime + 0.4) {
    const bar = Math.floor(bgmStep / 8) % 4, i = bgmStep % 8, ch = CHORDS[bar];
    bell(bgmNext, ch[[0, 2, 1, 3, 2, 1, 3, 2][i]] - 12, 0.16, 1.2);
    if (i % 2 === 0 || Math.random() < 0.2) bell(bgmNext, MEL[(bgmStep >> 0) % MEL.length], 0.2, 1.6);
    if (i === 0) bell(bgmNext, ch[0] - 24, 0.18, 2.4);
    bgmNext += STEP; bgmStep++;
  }
}
export function startBgm() {
  if (!ctx || muted || bgmOn) return;
  bgmOn = true; bgmNext = ctx.currentTime + 0.1;
  bgmBus.gain.cancelScheduledValues(ctx.currentTime); bgmBus.gain.setTargetAtTime(0.5, ctx.currentTime, 0.8);
  schedule(); bgmTimer = setInterval(schedule, 120);
}
export function stopBgm() {
  if (!bgmOn) return; bgmOn = false; clearInterval(bgmTimer);
  if (bgmBus) bgmBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
}
function noise(dur, type, f0, f1, q, vol, when = 0) {
  if (!ctx) return; const t = ctx.currentTime + when;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl).connect(g).connect(master); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}
function tone(dur, type, f0, f1, vol, when = 0) {
  if (!ctx) return; const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
export const sfx = {
  press() { noise(0.17, 'lowpass', 1300, 260, 1.2, 0.5); tone(0.16, 'sine', 190, 85, 0.32); noise(0.09, 'highpass', 3800, 5200, 0.7, 0.05, 0.02); },
  release() { tone(0.08, 'sine', 380, 760, 0.22); noise(0.06, 'bandpass', 2400, 3600, 2, 0.07); noise(0.12, 'highpass', 4200, 6000, 0.6, 0.045, 0.03); },
  sprinkle(kind) {
    if (kind === 'glitter') { for (let i = 0; i < 4; i++) tone(0.12, 'triangle', 1800 + Math.random() * 1600, 2600 + Math.random() * 1800, 0.035, i * 0.025); }
    else if (kind === 'berry') { tone(0.09, 'sine', 300, 180, 0.2); noise(0.05, 'lowpass', 900, 400, 1, 0.1); }
    else { for (let i = 0; i < 3; i++) noise(0.03, 'bandpass', 2000 + Math.random() * 2500, 1800, 3, 0.09, i * 0.03); }
  },
  sauceStart() {
    if (!ctx || sauceNode) return; const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 520; fl.Q.value = 3;
    const g = ctx.createGain(); g.gain.value = 0.0001; src.connect(fl).connect(g).connect(master); src.start();
    sauceNode = { src, g, fl };
  },
  sauceMove(speed) { if (!sauceNode) return; const t = ctx.currentTime; sauceNode.g.gain.setTargetAtTime(Math.min(0.22, 0.04 + speed * 0.6), t, 0.03); sauceNode.fl.frequency.setTargetAtTime(400 + speed * 1600, t, 0.05); },
  sauceEnd() { if (!sauceNode) return; const n = sauceNode; sauceNode = null; n.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04); setTimeout(() => n.src.stop(), 250); },
  shutter() { noise(0.05, 'highpass', 2000, 4000, 1, 0.3); noise(0.08, 'bandpass', 1200, 800, 2, 0.2, 0.06); },
  tap() { tone(0.05, 'sine', 900, 1300, 0.08); },
  stretch(k) { tone(0.12, 'sine', 160 + k * 220, 120 + k * 380, 0.12); noise(0.1, 'bandpass', 600 + k * 900, 900 + k * 1200, 4, 0.05); },
  snap() { tone(0.14, 'sine', 520, 180, 0.28); noise(0.08, 'lowpass', 1800, 500, 1, 0.22); tone(0.2, 'sine', 140, 70, 0.22, 0.02); },
};
