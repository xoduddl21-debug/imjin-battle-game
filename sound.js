// 소리: assets/ 의 음원을 쓰고, 불러오지 못하면 합성음으로 대신한다.
// mode: 2 모두 켬, 1 배경음악만 끔, 0 모두 끔
function makeSound() {
  const SFX = ['cannon', 'hit', 'splash', 'sink', 'drum', 'sea'], buf = {}, asked = {}, last = {};
  let ac = null, held = false, mode = 2, out, musicBus, voiceBus, noise, now = null, want = null, voice = null, wantVoice = null;
  const load = n => asked[n] ??= fetch(`assets/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).catch(() => null);
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };

  function start() { // 브라우저 규칙: 반드시 클릭이나 키 입력 안에서 처음 부른다
    if (ac) { if (mode && ac.state === 'suspended') ac.resume(); return; } if (!mode) return;
    try { ac = new AudioContext(); } catch { return; }
    out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 6; out.connect(ac.destination);
    musicBus = gain(mode === 2 ? 1 : 0, out); voiceBus = gain(1, out);
    noise = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const n of SFX) load(n).then(b => { buf[n] = b; if (n === 'sea' && b) loop(b, .22, out, 1.5); });
    if (want) { const w = want; want = null; music(w); } if (wantVoice) { const w = wantVoice; wantVoice = null; say(w); }
  }
  // 끝과 처음을 겹쳐 이어지는 반복 재생
  function loop(b, vol, to, over = 3) {
    const bus = gain(vol, to), live = new Set(); let timer = 0, dead = false;
    const next = t => {
      if (dead) return; const s = ac.createBufferSource(), g = gain(0, bus), end = t + b.duration; s.buffer = b; s.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + over); g.gain.setValueAtTime(1, end - over); g.gain.linearRampToValueAtTime(0, end);
      s.start(t); live.add(s); s.onended = () => live.delete(s); const plan = () => { const left = end - over - ac.currentTime; if (left < 1.5) next(end - over); else timer = setTimeout(plan, Math.max(250, (left - 1) * 1000)); }; timer = setTimeout(plan, 500);
    };
    next(ac.currentTime + .05);
    return { stop(f = 1.6) { dead = true; clearTimeout(timer); const t = ac.currentTime; bus.gain.setValueAtTime(vol, t); bus.gain.linearRampToValueAtTime(0, t + f); setTimeout(() => { live.forEach(s => { try { s.stop(); } catch { } }); bus.disconnect(); }, f * 1000 + 200); } };
  }
  document.addEventListener('visibilitychange', () => { if (ac && mode && !held) document.hidden ? ac.suspend() : ac.resume(); }); // 다른 탭을 보면 소리를 멈춘다
  const VOL = { title: .5, chase: .42, battle: .42 };
  function music(n) { // title | chase | battle | null
    if (n === want) return; want = n; if (!ac) return; now?.stop(); now = null;
    if (n) load('m_' + n).then(b => { delete asked['m_' + n]; if (b && want === n && !now) now = loop(b, VOL[n], musicBus); });
  }
  function shot(n, vol, rate = 1) { const b = buf[n]; if (!b) return false; const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(gain(vol, out)); s.start(); return true; }
  function burst(vol, freq, len) { const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = gain(vol, out); s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(60, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g); s.start(t, Math.random() * .4, len); }
  const ready = (k, ms) => { if (!ac || !mode) return false; const t = performance.now(); if (t - (last[k] || -1e9) < ms) return false; last[k] = t; return true; }, vary = () => .88 + Math.random() * .26;
  function drum(n = 4) {
    if (!ac || !mode) return;
    for (let i = 0; i < n; i++) { const t = ac.currentTime + i * .24; if (buf.drum) { const s = ac.createBufferSource(), g = gain(.55, out); s.buffer = buf.drum; s.connect(g); s.start(t); continue; }
      const o = ac.createOscillator(), g = gain(.5, out); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(48, t + .25); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g); o.start(t); o.stop(t + .45); }
  }
  function hush() { wantVoice = null; if (!voice) return; try { voice.stop(); } catch { } voice = null; }
  function hold(v) { held = v; if (ac && mode) v ? ac.suspend() : ac.resume(); } // 영상 멈춤
  const preload = l => { if (ac && mode) l.forEach(n => load('v_' + n)); };
  function duck(on) { if (ac && mode === 2) musicBus.gain.setTargetAtTime(on ? .35 : 1, ac.currentTime, .25); }
  function say(n) { // 해설: 말하는 동안 음악을 줄인다
    hush(); wantVoice = n; if (!ac || !mode) return;
    load('v_' + n).then(b => { if (!b || wantVoice !== n || !mode) return; wantVoice = null; const s = voice = ac.createBufferSource(); s.buffer = b; s.connect(voiceBus); duck(true); s.onended = () => { if (voice === s) voice = null; if (!voice) duck(false); }; s.start(ac.currentTime + .25); });
  }
  function fanfare() { music(null); if (ac && mode === 2) load('m_win').then(b => { if (b && !want) { const s = ac.createBufferSource(); s.buffer = b; s.connect(gain(.5, musicBus)); s.start(); s.onended = () => { if (!want) music('title'); }; } }); else want = 'title'; }
  function setMode(m) { mode = m; if (!m) hush(); if (!ac) return start(); m ? ac.resume() : ac.suspend(); musicBus.gain.setTargetAtTime(m === 2 ? 1 : 0, ac.currentTime, .1); }
  return { start, music, say, hush, hold, preload, drum, fanfare, setMode, get mode() { return mode; }, get state() { return { ac: ac?.state, want, playing: !!now, sfx: Object.keys(buf).filter(k => buf[k]) }; },
    cannon(v) { if (ready('cannon', 70) && !shot('cannon', v * .8, vary())) burst(v * .35, 700, .9); },
    hit(v) { if (ready('hit', 120)) shot('hit', v * .4, vary()); },
    splash(v) { if (ready('splash', 160)) shot('splash', v * .35, vary()); },
    sink(v) { if (ready('sink', 350) && !shot('sink', v * .6, vary())) burst(v * .5, 320, 1.4); },
    bow(v) { if (ready('bow', 60)) burst(v * .09, 2200, .13); },
    flute(i) { if (!ac || !mode) return; const t = ac.currentTime, o = ac.createOscillator(), h = ac.createOscillator(), l = ac.createOscillator(), d = ac.createGain(), g = gain(0, out), k = gain(.12, g); const f = [440, 523.3, 587.3, 659.3, 784, 659.3, 587.3, 523.3, 440, 392][i % 10]; o.type = 'triangle'; o.frequency.value = f; h.frequency.value = f * 2; l.frequency.value = 5; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(f * .012, t + .7); l.connect(d); d.connect(o.frequency); o.connect(g); h.connect(k); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.26, t + .09); g.gain.setValueAtTime(.26, t + .9); g.gain.linearRampToValueAtTime(0, t + 1.5); for (const x of [o, h, l]) { x.start(t); x.stop(t + 1.55); } }, // 피리: 떨림이 있는 부드러운 음
    musket(v) { if (ready('musket', 60)) burst(v * .06, 3000, .12); } };
}
