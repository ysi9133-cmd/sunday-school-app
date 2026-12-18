// 소리 (파일 없이 WebAudio로 만들어요): 걷기·점프·착지·뿅·도장 + 잔잔한 배경음악
// 끄기 상태는 localStorage('town.mute')에 저장돼요. 'all' = 모두 끄기, 'bgm' = 음악만 끄기
const KEY = 'town.mute';
let ctx = null, master = null, sfxGain = null, bgmGain = null, bgmTimer = 0, bgmStep = 0, started = false;
let mode = (() => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } })();

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.gain.value = mode === 'all' ? 0 : 0.55; sfxGain.connect(master);
  bgmGain = ctx.createGain(); bgmGain.gain.value = mode ? 0 : 0.16; bgmGain.connect(master);
  return ctx;
}

// 처음 화면을 누를 때 소리를 켜요 (브라우저 규칙)
export function unlock() {
  const c = ensure(); if (!c) return;
  if (c.state === 'suspended') c.resume();
  if (!started) { started = true; startBgm(); }
}

function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, attack = 0.005, when = 0, dest = null } = {}) {
  if (!ctx || mode === 'all') return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || sfxGain);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.15, freq = 900, q = 1.2 } = {}) {
  if (!ctx || mode === 'all') return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t);
}

let stepAlt = false;
export const sfx = {
  step(surface) { stepAlt = !stepAlt; noise(0.07, { vol: 0.09, freq: surface === 'wood' ? 600 : stepAlt ? 1500 : 1200, q: 0.9 }); },
  jump() { tone(330, 0.22, { type: 'triangle', vol: 0.22, slide: 420 }); },
  land() { noise(0.1, { vol: 0.14, freq: 500 }); },
  pop() { tone(660, 0.12, { type: 'sine', vol: 0.22, slide: 300 }); },
  click() { tone(880, 0.06, { type: 'triangle', vol: 0.12 }); },
  stamp() { noise(0.14, { vol: 0.3, freq: 300, q: 0.7 }); tone(523, 0.18, { type: 'triangle', vol: 0.18, when: 0.12 }); tone(784, 0.3, { type: 'triangle', vol: 0.18, when: 0.24 }); },
  happy() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.15, when: i * 0.08 })); },
  door() { tone(220, 0.25, { type: 'sine', vol: 0.18, slide: -60 }); noise(0.2, { vol: 0.06, freq: 400 }); },
  shutter() { noise(0.05, { vol: 0.3, freq: 3000 }); noise(0.08, { vol: 0.2, freq: 1800 }); },
  // 찬양: 짧고 밝은 멜로디 (함께면 화음까지)
  praise(big) {
    const mel = [523, 587, 659, 784, 659, 784, 880, 1047];
    mel.forEach((f, i) => tone(f, 0.26, { type: 'triangle', vol: 0.13, when: i * 0.2 }));
    if (big) mel.forEach((f, i) => tone(f * 0.75, 0.3, { type: 'sine', vol: 0.09, when: i * 0.2 }));
  },
    coin() { tone(988, 0.08, { type: 'square', vol: 0.08 }); tone(1319, 0.25, { type: 'square', vol: 0.08, when: 0.08 }); },
};

// 배경음악: 오르골 느낌의 잔잔한 반복 (C장조, 찬양처럼 편안하게)
const MEL = [
  [72, 1], [76, 1], [79, 2], [77, 1], [76, 1], [74, 2], [72, 1], [74, 1], [76, 1], [72, 1], [74, 4],
  [76, 1], [79, 1], [84, 2], [83, 1], [81, 1], [79, 2], [77, 1], [76, 1], [74, 1], [71, 1], [72, 4],
];
const BASS = [48, 53, 55, 48, 45, 50, 55, 48];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function startBgm() {
  if (!ctx) return;
  const beat = 0.42;
  let i = 0, bar = 0, acc = 0;
  const tick = () => {
    if (ctx.state !== 'running') return;
    const [n, len] = MEL[i % MEL.length];
    if (mode === '') {
      tone(mtof(n), len * beat * 0.95, { type: 'sine', vol: 0.5, attack: 0.01, dest: bgmGain });
      tone(mtof(n + 12), len * beat * 0.5, { type: 'triangle', vol: 0.08, attack: 0.01, dest: bgmGain });
      if (acc % 4 === 0) tone(mtof(BASS[bar % BASS.length]), beat * 3.6, { type: 'triangle', vol: 0.35, attack: 0.02, dest: bgmGain });
    }
    acc += len; if (acc % 4 === 0 || len >= 4) bar += Math.max(1, Math.floor(len / 4));
    i += 1; bgmStep = i;
    bgmTimer = setTimeout(tick, len * beat * 1000);
  };
  tick();
}

// 폰이 잠기거나 다른 앱으로 가면 소리를 멈추고, 돌아오면 다시 켜요
let paused = false;
export function pauseAll() {
  paused = true; clearTimeout(bgmTimer);
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
}
export function resumeAll() {
  if (!paused) return; paused = false;
  if (!ctx || !started) return;
  clearTimeout(bgmTimer);
  ctx.resume().then(() => { if (!paused) startBgm(); }).catch(() => {});
}

export function getMode() { return mode; }
// '' → 'bgm'(음악 끄기) → 'all'(모두 끄기) → '' 순서로 바꿔요
export function cycleMode() {
  mode = mode === '' ? 'bgm' : mode === 'bgm' ? 'all' : '';
  try { localStorage.setItem(KEY, mode); } catch (e) {}
  ensure();
  if (sfxGain) sfxGain.gain.value = mode === 'all' ? 0 : 0.55;
  if (bgmGain) bgmGain.gain.value = mode ? 0 : 0.16;
  return mode;
}
export const modeIcon = (m = mode) => m === '' ? '🔊' : m === 'bgm' ? '🔉' : '🔇';
export const modeText = (m = mode) => m === '' ? '소리 켜짐' : m === 'bgm' ? '음악 끔' : '소리 끔';
