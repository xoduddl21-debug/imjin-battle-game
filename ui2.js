// 명량 대첩 화면과 조작. 규칙은 sim2.js, 그리기는 scene.js
window.UI2 = function (ctx, data) {
  const $ = i => document.getElementById(i), cv = $('sea'), { NAMES, HOLD, REAL, SLACK, clamp, sd, mid, width } = Sim, on = ctx.on, snd = ctx.snd, audio = snd.start, drum = snd.drum;
  cv.setAttribute('aria-label', '명량 물길 전장. 배를 몰고, 바다를 눌러 포를 쏩니다.');
  $('title').innerHTML = `<div><p class="date">1597년 음력 9월 16일, 명량</p><h1>명량 대첩</h1><p class="lead">우리 배는 열세 척, 적의 배는 백서른세 척. 장수들은 겁에 질려 물러나 있다. 거센 물살이 흐르는 좁은 물길에서, 대장선 한 척으로 먼저 버텨야 한다.</p>
    <div class="row"><button class="go" id="start">작전 시작</button><button id="train">조작 훈련</button><div class="seg" role="group" aria-label="난이도"><button id="easy" aria-pressed="true">기본</button><button id="hard" aria-pressed="false">어려움</button></div></div>
    <p id="diffnote" style="margin-top:8px;font-size:15px;color:var(--soft)"></p>
    <details><summary>수업용: 원하는 단계부터 시작</summary><div class="row" style="margin-top:4px"><button data-skip="hold">홀로 버티기</button><button data-skip="save">안위 구하기</button><button data-skip="line">일자진</button><button data-skip="push">총공격</button><button data-skip="report">보고서와 퀴즈</button></div></details></div>`;
  let S = Sim.create(), hard = false, mode = 'title', paused = false, rate = 1, sel = 'F', aim = null, hold = false, want = false, path = null, follow = true, msgT = 0, tries = {}, quiz = {}, last = 0, acc = 0, seen = false;
  let V; try { V = makeScene(cv); V.init(); ctx.scene(V); } catch (e) { $('start').textContent = '이 기기에서는 3D를 표시할 수 없습니다'; $('start').disabled = true; throw e; }
  const pic = (n, alt) => `<img class="art" src="assets/n_${n}.webp" alt="${alt}" width="1260" height="540" onerror="this.remove()">`, film = makeFilm(snd);
  let keyArt = false; { const k = new Image(); k.onload = () => { keyArt = true; }; k.src = 'assets/n_key.webp'; }
  for (const n of ['scout', 'hold', 'call', 'push', 'win']) setTimeout(() => { new Image().src = `assets/n_${n}.webp`; }, 2000);
  snd.music('title'); on('pointerdown', () => audio(), { once: true }); on('keydown', () => audio(), { once: true });

  // ── 대화 상자 ──
  let back = null;
  function dialog(html) { $('card').classList.remove('wide'); if ($('dlg').hidden) back = document.activeElement; $('card').innerHTML = html; $('dlg').hidden = false; $('card').scrollTop = 0; $('card').focus({ preventScroll: true }); }
  const close = () => { $('dlg').hidden = true; snd.hush(); (back && back.isConnected && back !== document.body ? back : cv).focus({ preventScroll: true }); }, open = () => !$('dlg').hidden, toSea = () => cv.focus({ preventScroll: true });
  function info(title, body, btn, cb, art = '', v) { if (v) snd.say(v); dialog(`${art}<h2>${title}</h2>${body}<button class="go" id="ok">${btn}</button>`); $('ok').onclick = () => { close(); cb && cb(); }; }
  function decide(key, title, body, opts, btn, cb, art = '', v) {
    tries[key] ??= 0; if (v) snd.say(v); dialog(`${art}<h2>${title}</h2>${body}<div class="opts">${opts.map((o, i) => `<button data-i="${i}">${o.t}</button>`).join('')}</div><div id="why" role="status"></div>`);
    $('card').querySelectorAll('.opts button').forEach(b => b.onclick = () => {
      const o = opts[b.dataset.i]; b.className = o.ok ? 'yes' : 'no'; $('why').innerHTML = `<p>${o.w}</p>`; if (!o.ok) { tries[key]++; b.disabled = true; return; }
      $('card').querySelectorAll('.opts button').forEach(x => x.disabled = true); $('why').innerHTML += `<button class="go" id="ok">${btn}</button>`; $('ok').onclick = () => { close(); cb(); }; $('ok').focus(); $('ok').scrollIntoView({ block: 'end' });
    });
  }
  $('ship').insertAdjacentHTML('beforeend', '<div><b>닻</b><span class="an" id="s4">올림</span></div>');
  function say(t, tone) { const m = $('msg'); m.textContent = t; m.className = tone || ''; m.hidden = false; msgT = tone ? 7 : 5; }

  // ── 진행 ──
  const PH = { scout: ['정찰', '명량의 좁은 물길을 살핍니다.', 1], hold: ['홀로 버티기', '노란 원을 지키며 다가오는 적을 쏘십시오.', 2], save: ['안위 구하기', '안위의 배에 달라붙은 적선 세 척을 쏘십시오.', 3], line: ['일자진', '', 4], push: ['총공격', '물살에 밀리는 적을 쏘며 나아가십시오.', 5], report: ['작전 보고서', '', 5] };
  const tall = () => innerWidth < innerHeight ? 1.45 : 1, camTo = (x, z, d, yaw = 0, pitch = .72) => Object.assign(V.C, { x, z, d, yaw, pitch, ox: 0, oy: 0 });
  function begin(at, keep) {
    if (!at && !seen) { audio(); return intro(() => begin()); } const old = tries;
    S = Sim.create({ hard }); window.__S = S; window.__V = V; window.__F = film; tries = keep ? old : {}; quiz = {}; aim = path = null; hold = false; sel = 'F'; follow = true; paused = false; acc = 0; tip = null; $('pause').textContent = '멈춤'; audio();
    $('title').hidden = $('rep').hidden = true; $('hud').hidden = false; mode = 'play'; $('msg').hidden = true; snd.music('chase');
    if (at === 'report') { S.result = { sample: 1 }; return report(); }
    if (at === 'hold') { camTo(0, -8, 70 * tall()); V.snap(); return alone(); }
    if (at) { S.skipTo(at); camTo(0, -8, 74 * tall()); V.snap(); hud(); return at === 'save' ? rescue() : at === 'line' ? gather() : ready4(); }
    camTo(0, -40, 74 * tall(), .35, .6); V.snap(); hud(); council();
  }
  const intro = next => { seen = true; snd.music('title'); film.play('mintro', next); };
  function council() {
    decide('place', '어디에서 싸우겠습니까?', '<p>명량은 해남과 진도 사이의 좁은 물길입니다. 물살이 매우 빠르고 소용돌이가 칩니다. 적은 이 물길을 지나 서해로 가려 합니다.</p>', [
      { t: '명량을 지나, 넓은 바다에서 물길을 등지고 싸운다', w: '열세 척이 넓은 바다에 나가면 백 척이 넘는 적에게 에워싸입니다. 등 뒤의 거센 물살 때문에 물러나기도 어렵습니다. 난중일기에도 적은 수로 명량을 등지고 진을 칠 수 없다는 취지의 말이 나옵니다.' },
      { t: '배를 버리고 육지에서 적을 막는다', w: '바닷길이 열리면 적의 배가 서해로 나아갑니다. 이순신은 바다를 버릴 수 없다고 보았습니다.' },
      { t: '우수영 쪽으로 옮겨, 좁은 물길의 어귀를 막는다', ok: 1, w: '그렇습니다. 물길이 좁으면 적이 많아도 한꺼번에 덤비지 못합니다. 이순신은 싸움 전날 우수영으로 진영을 옮기고, 한 사람이 길목을 지키면 천 사람도 두렵게 할 수 있다고 장수들에게 말했습니다.' }], '출전', alone, pic('scout', '바위 언덕 사이 좁은 바다에 소용돌이가 치고 먼바다에 적선이 모인 삽화'), 'mplace');
  }
  function alone() {
    S.start('hold'); sel = 'F'; follow = true; camTo(0, -8, 70 * tall()); hud();
    info('대장선 홀로 물길을 지키십시오', `<p>장수들이 겁을 먹고 뒤로 물러났습니다. 대장선이 버티는 모습을 보여야 그들이 용기를 냅니다.</p><ol style="margin-top:12px"><li><b>노란 원 안</b>에 머무르십시오. 물살이 배를 뒤로 밀어냅니다.</li><li>${touch ? '<b>닻 내리기</b> 버튼을' : K('X') + ' 키로 <b>닻을</b>'} 내리면 밀려나지 않습니다. 닻을 내려도 ${touch ? '조종간으로' : K('A') + K('D') + '로'} 제자리에서 돌 수 있습니다.</li><li><b>옆구리</b>를 적에게 돌리고 노란 고리를 쏘십시오. 옆구리로는 5발이 나갑니다.</li></ol><p style="margin-top:12px"><b>장수들의 용기</b>가 100이 되면 다음 단계로 넘어갑니다.</p>`, '버티기 시작', null, pic('hold', '판옥선 한 척이 다가오는 일본 함대에 홀로 포를 쏘고 뒤쪽 멀리 아군이 머뭇거리는 삽화'), 'mhold');
  }
  function waver() {
    drop(); decide('call', '장수들이 이쪽을 바라봅니다. 어떻게 하겠습니까?', '<p>대장선은 아직 버티고 있습니다. 거제 현령 안위와 중군장 김응함의 배가 멀리서 머뭇거립니다.</p>', [
      { t: '배를 돌려 직접 데리러 간다', w: '대장선이 뱃머리를 돌리면 장수들은 후퇴하는 줄 알고, 적은 그 틈에 밀고 들어옵니다. 난중일기에도 배를 돌리면 적이 덤벼들 것을 걱정하는 대목이 있습니다.' },
      { t: '깃발을 올려 장수들을 부른다', ok: 1, w: '그렇습니다. 이순신은 장수를 부르는 깃발인 초요기를 올렸습니다. 거제 현령 안위의 배가 먼저, 이어서 중군장 김응함의 배가 왔습니다.' },
      { t: '끝까지 혼자 싸운다', w: '한 척의 포와 격군의 힘에는 끝이 있습니다. 용기를 낸 장수들을 불러 함께 싸워야 합니다.' }], '초요기를 올린다', () => { S.call(); hud(); rescue(); }, pic('call', '대장선 갑판에서 노란 깃발을 올리고 북을 치자 판옥선들이 다가오는 삽화'), 'mcall');
  }
  function rescue() { select('F'); snd.music('battle'); snd.say('msave'); say('앞장선 안위의 배에 적선 세 척이 달라붙습니다! 노란 고리를 쏘십시오. 우리 배는 맞지 않습니다.', 'alert'); }
  function gather() {
    if (S.phase !== 'line') S.form(); select('A'); hud(); snd.music('battle');
    info(S.stats.saved === false ? '안위의 배를 잃었지만, 함대가 모였습니다' : '안위를 구했습니다. 이제 함께 싸웁니다', `<div class="plan">${plan()}<ol><li><b>안위 부대:</b> 왼쪽 해안에서 가운데까지 선을 긋습니다.</li><li><b>김응함 부대:</b> 가운데에서 오른쪽 해안까지 이어 긋습니다. 빈틈이 없어야 적이 빠져나가지 못합니다.</li><li>적이 몰려오면 두 부대로 번갈아 <b>집중 포격</b>하십시오.</li><li>화면 위의 <b>물살</b>을 보십시오. 물살이 반대로 바뀌는 순간 <b>총공격 신호</b>를 올리십시오.</li></ol></div>`, '일자진을 친다', () => say('노란 점을 따라 선을 그으십시오. 안위 부대부터 움직입니다.', 'alert'), '', 'mline'); $('card').classList.add('wide');
  }
  function ready4() { select('A'); snd.music('battle'); say('곧 물살이 바뀝니다. 총공격 신호를 준비하십시오.', 'alert'); }
  function attack() { drum(6); S.setAnchor(false); snd.music('battle'); select(S.squads.A.units.some(u => u.st === 'ok') ? 'A' : 'B'); say(S.tide < .1 ? '물살이 적을 밀어냅니다! 노란 고리를 쏘십시오.' : '아직 물살이 거슬러 흐릅니다. 부대가 힘겹게 나아갑니다.', 'alert'); hud(); }

  // ── 조작 ──
  const KEYS = ['F', 'A', 'B'], keys = new Set(), joy = { x: 0, y: 0 }; let run = false;
  const undrawn = () => ['A', 'B'].find(k => !S.squads[k].drawn && S.squads[k].units.some(u => u.st === 'ok')), drawing = () => !S.training && S.phase === 'line' && !!undrawn() && S.pt < 14;
  const active = () => mode === 'play' && S.phase !== 'scout' && S.phase !== 'report', far = () => say('사거리 밖입니다. 흰 원 안쪽을 겨누거나 적이 다가올 때까지 기다리십시오.');
  function fire() { audio(); if (S.grap) return S.cut(); if (!aim || !active()) return; if (sel === 'F') { if (S.fireAt(aim.x, aim.z) === 'far') { hold = false; far(); } } else { const f = S.focus(sel, aim.x, aim.z); if (f === 'far') say('이 부대의 사거리 밖입니다. 노란 고리나 더 가까운 적을 누르십시오.'); else if (f && guided()) { tip = pickTip(); if (tip && tip.k !== sel) select(tip.k); } } }
  function signal() { audio(); if (S.phase !== 'line') return; if (undrawn()) return say('먼저 두 부대로 물길을 막으십시오.'); S.signal(); }
  function anchor() { if (sel === 'F' && active()) { S.setAnchor(!S.anchor); drum(1); if (S.anchor) setTimeout(() => { if (!ctx.dead) snd.splash(.9); }, 420); hud(); say(S.anchor ? '돛을 접고 닻을 내렸습니다. 제자리에서 돌며 쏠 수 있습니다.' : '닻을 올렸습니다. 물살에 밀리지 않게 노를 저으십시오.'); } }
  function select(k) {
    if (k !== 'F' && !S.can(k)) return; if (k === 'F') { if (!S.board()) return; } else S.unboard();
    const was = sel; sel = k; aim = path = null; hold = want = false; follow = true; if ((was === 'F') !== (k === 'F') || S.pt < .1) { V.C.d = (k === 'F' ? 72 : 88) * tall(); V.C.pitch = k === 'F' ? .72 : .85; } hud();
  }
  function drawn() {
    let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    if (len < 8) { aim = path[path.length - 1]; path = null; fire(); return; }
    const first = !S.training && !!undrawn(); S.line(sel, path); path = null; drum(1); if (!first) return; const n = undrawn();
    if (n) { select(n); say(`이제 ${NAMES[n]}로 나머지 물길을 막으십시오.`, 'alert'); } else say('일자진이 펼쳐집니다! 적이 다가오면 노란 고리를 쏘십시오.', 'alert');
  }
  const GUIDE = { A: [-31, -26, -21, -16, -11, -6, -2].map((x, i) => ({ x, z: -1 - i * .6 })), B: [2, 6, 11, 16, 21, 26, 31].map((x, i) => ({ x, z: -4.6 + i * .6 })) };
  function dots() {
    const o = []; if (S.training && mem.guide && !S.squads.A.drawn) for (const g of GUIDE.A) o.push({ x: g.x, z: g.z + 6, c: '#ffd23c' }); else if (!hard && S.phase === 'line' && !S.training) for (const k of 'AB') if (!S.squads[k].drawn) for (const g of GUIDE[k]) o.push({ ...g, c: k === sel ? '#ffd23c' : '#8fb5b0' });
    if (path) for (const p of path) o.push({ ...p, c: '#ffffff' }); else if (sel !== 'F' && S.squads[sel]?.drawn) for (const p of S.squads[sel].line) o.push({ ...p, c: '#ffffff' }); return o;
  }

  // ── 길잡이(기본 난이도): 지금 할 일을 하나씩 알려 준다 ──
  let tip = null, tipT = 0; const guided = () => !hard && !S.training && active() && !S.result && !drawing();
  const lead = e => { const u = S.pilot, T = S.flight(Math.hypot(e.x - u.x, e.z - u.z)), v = S.vel(e); return { x: e.x + v.x * T, z: e.z + v.z * T }; };
  function flagTip() { const u = S.pilot; if (!u) return null; let b = null, d = S.reach - 1.5; for (const e of S.phase === 'save' ? (S.trio || []).filter(e => e.st === 'ok') : S.live('E')) { const p = lead(e), q = Math.hypot(p.x - u.x, p.z - u.z); if (q < d) { d = q; b = p; } } return b && { k: 'F', at: b }; }
  function pickTip() {
    const c = ['A', 'B'].filter(k => S.can(k) && !(S.squads[k].cd > 0)).map(k => ({ k, at: S.best(k) })).filter(o => o.at); return c.find(o => o.k === sel) || c.find(o => tip && o.k === tip.k) || (c.length ? c.reduce((a, o) => o.at.n > a.at.n ? o : a) : sel === 'F' ? flagTip() : null);
  }
  const N1 = k => k === 'F' ? '대장선' : NAMES[k], TKEY = k => touch ? `<b>${N1(k)}</b> 버튼을` : `${K(KEYS.indexOf(k) + 1)} (${N1(k)})을`;
  const side = () => { const u = S.pilot, e = u && flagTip(); return !e || S.broadside(e.at.x, e.at.z); };
  function guide() {
    const now = performance.now(); if (now - tipT > 150) { tipT = now; tip = guided() ? pickTip() : null; } if (!guided()) return false;
    let h, hint = null; const F = S.flag, p = S.phase, X = touch ? '<b>닻 내리기</b> 버튼을' : K('X') + '를', Xu = touch ? '<b>닻 올리기</b> 버튼을' : K('X') + '를', turn = touch ? '조종간을 왼쪽이나 오른쪽으로 밀어' : `${K('A')} 또는 ${K('D')}로`, in4 = p === 'line' && S.toSlack(), ring = touch ? '노란 고리를 짧게 누르십시오' : '노란 고리를 클릭하십시오';
    const danger = F.st === 'ok' && F.hp < F.max * .3 && S.live('E').some(e => Math.hypot(e.x - F.x, e.z - F.z) < 9);
    if (p === 'line' && S.turned) { h = `<p class="now">물살이 바뀌었습니다!</p><p>${touch ? '<b>총공격 신호</b> 버튼을' : K('G') + '를'} 누르십시오.</p>`; hint = '#sig'; }
    else if (danger) h = `<p class="now">대장선이 위험합니다</p><p>${sel === 'F' ? S.anchor ? `${Xu} 눌러 닻을 올리고, 아래쪽으로 물러났다가 돌아오십시오.` : '아래쪽으로 물러나 적과 거리를 두십시오.' : `${TKEY('F')} 골라 아래쪽으로 물리십시오.`}</p>`, hint = sel === 'F' ? S.anchor ? '#anchor' : null : '[data-q=F]';
    else if (p === 'hold' && Math.hypot(F.x - HOLD.x, F.z - HOLD.z) > HOLD.r - 2) { h = `<p class="now">노란 원으로 돌아가십시오</p><p>${S.anchor ? `${Xu} 눌러 닻을 올리고, ` : ''}배를 노란 원 안으로 모십시오.</p>`; hint = S.anchor ? '#anchor' : '#joy'; }
    else if ((p === 'hold' || p === 'save') && !S.anchor && S.t > 1) { h = `<p class="now">닻을 내리십시오</p><p>${X} 누르면 물살에 밀려나지 않습니다.</p>`; hint = '#anchor'; }
    else if ((p === 'hold' || p === 'save') && !side()) { h = `<p class="now">옆구리를 적에게 돌리십시오</p><p>${turn} 배를 돌리면 5발을 쏩니다.</p>`; hint = '#joy'; }
    else if (p === 'save') h = `<p class="now">안위의 배를 구하십시오</p><p>${ring}. 달라붙은 적 ${(S.trio || []).filter(e => e.st === 'ok').length}척이 남았습니다.</p>`;
    else if (in4 > 0 && in4 < 10 && !(tip && tip.k === sel)) h = `<p class="now">물살이 잦아듭니다</p><p>곧 반대로 바뀝니다. 신호를 준비하십시오.</p>`;
    else if (tip && tip.k === sel) h = `<p class="now">${sel === 'F' ? '지금 쏘십시오' : NAMES[sel] + ' 집중 포격!'}</p><p>${ring}.</p>`;
    else if (tip) { h = `<p class="now">${NAMES[tip.k]} 포 준비 완료</p><p>${TKEY(tip.k)} 고르고 노란 고리를 쏘십시오.</p>`; hint = `[data-q=${tip.k}]`; }
    else if (p === 'hold') h = '<p class="now">적이 다가옵니다</p><p>자리를 지키며 흰 원 안으로 들어올 때까지 기다리십시오.</p>';
    else if (['A', 'B'].every(k => S.squads[k].cd > 0)) h = `<p class="now">두 부대가 장전 중입니다</p><p>${sel === 'F' ? '적이 흰 원 안에 들어오면 쏘십시오.' : p === 'push' ? `${touch ? '<b>대장선</b> 버튼' : K(1)}: 대장선으로 직접 쏘기` : `그동안 ${TKEY('F')} 골라 직접 쏘아도 좋습니다.`}</p>`;
    else h = `<p class="now">적이 사거리 밖에 있습니다</p><p>${p === 'push' ? '부대가 스스로 나아가고 있습니다. 잠시 기다리십시오.' : '자리를 지키며 기다리십시오.'}</p>`;
    $('coach').hidden = false; if ($('coach').dataset.h !== h) { $('coach').dataset.h = h; $('coach').innerHTML = h; }
    const el = hint && document.querySelector(hint); document.querySelectorAll('.hint').forEach(e => e !== el && e.classList.remove('hint')); if (el && !el.matches('[aria-pressed=true][data-q]')) el.classList.add('hint'); return true;
  }
  function leadMark() {
    if (tip && tip.k === sel && guided()) return tip.at; if (hard || !aim || !S.pilot) return null; let b = null, d = 11; for (const e of S.live('E')) { const q = Math.hypot(e.x - aim.x, e.z - aim.z); if (q < d) { d = q; b = e; } } return b && lead(b);
  }
  function steerInput() {
    const has = (...k) => k.some(x => keys.has(x)); let r = joy.x + (has('d', 'arrowright') ? 1 : 0) - (has('a', 'arrowleft') ? 1 : 0), d = joy.y + (has('s', 'arrowdown') ? 1 : 0) - (has('w', 'arrowup') ? 1 : 0);
    const l = Math.hypot(r, d); if (l > 1) { r /= l; d /= l; } if (l > .1) follow = true; const c = Math.cos(V.C.yaw), s = Math.sin(V.C.yaw); S.input = { x: r * c + d * s, z: d * c - r * s, run: run || has('shift') };
  }
  function drop() { keys.clear(); run = hold = want = false; path = null; joy.x = joy.y = 0; $('joy').firstElementChild.style.transform = ''; }
  const bar = (n, i, st = '') => `<div class="g"><div>${n}<b id="g${i}"></b></div><div class="bar"><i id="b${i}" style="${st}"></i></div></div>`, num = (n, i) => `<div class="g"${i === 5 ? ' style="grid-column:1/-1"' : ''}><div>${n}<b id="g${i}"></b></div></div>`;
  const tideBar = '<div class="g"><div>물살<b id="g9"></b></div><div class="bar tide"><i></i><u></u><s id="b9"></s></div></div>';
  function hud() {
    const p = S.phase, [n, , i] = PH[p], ship = sel === 'F' && p !== 'scout', two = p === 'line' || p === 'push'; $('ph').textContent = n; $('steps').innerHTML = [0, 1, 2, 3, 4].map(j => `<i class="${j < i ? 'on' : ''}"></i>`).join('');
    $('hud').classList.toggle('rush', p === 'push'); $('hud').classList.toggle('fleet', p === 'push' && !ship); $('joy').style.visibility = ship ? '' : 'hidden'; $('ship').hidden = !ship;
    $('squads').innerHTML = two ? KEYS.map((k, i) => `<button data-q="${k}" aria-pressed="${sel === k}">${i + 1} ${N1(k)}<small></small></button>`).join('') : '';
    $('acts').innerHTML = (ship ? `<button id="run">전력 노젓기</button><button id="anchor" aria-pressed="${S.anchor}">${S.anchor ? '닻 올리기' : '닻 내리기'}</button>` : '') + (p === 'line' && !S.training ? '<button class="go" id="sig">총공격 신호</button>' : '') + (!ship && two ? '<button disabled id="foc">집중 포격 장전<i></i></button>' : '');
    $('gauges').innerHTML = p === 'hold' ? bar('장수들의 용기', 1) + tideBar + num('지나간 적', 4) : p === 'save' ? bar('안위의 배', 1, 'background:#fff') + tideBar : p === 'line' ? bar('일자진', 1) + tideBar + num('격파', 3) + num('지나간 적', 4) + num('지금 점수', 5) : p === 'push' ? bar('격파한 적선', 1) + tideBar + num('지금 점수', 5) : '';
    $('gauges').hidden = p === 'scout' || !!S.training; keyPanel(); coach();
  }
  const set = (i, t) => { const e = $(i); if (e && e.textContent !== t) e.textContent = t; }, wid = (i, v, k = 'width') => { const e = $(i); if (e) e.style[k] = clamp(v, 0, 100) + '%'; };
  function tick() {
    const p = S.phase, k = S.stats.sunk; let o = PH[p][1];
    if (p === 'hold') { set('g1', `${Math.floor(S.courage)}`); wid('b1', S.courage); }
    if (p === 'save') { set('g1', Math.max(0, Math.round(S.an.hp / S.an.max * 100)) + '%'); wid('b1', S.an.hp / S.an.max * 100); }
    if (p === 'line') { o = drawing() ? '바다에 선을 그어 물길을 막으십시오.' : S.turned ? '지금 총공격 신호를 올리십시오!' : '물길을 막은 채 물살이 바뀌기를 기다리십시오.'; set('g1', Math.round(S.wall * 100) + '%'); wid('b1', S.wall * 100); }
    if (p === 'push') { set('g1', `${k}척`); wid('b1', k / REAL * 100); }
    set('g3', k + '척'); set('g4', S.stats.leak + '척'); set('g9', S.tide > .35 ? '우리 쪽으로' : S.tide > -.12 ? '잦아듦' : '적 쪽으로'); wid('b9', 50 - S.tide * 46, 'left');
    if (!S.training && $('obj').textContent !== o) $('obj').textContent = o;
    $('squads').querySelectorAll('button').forEach(b => { const k = b.dataset.q, us = S.squads[k].units, a = us.filter(u => u.st === 'ok'), hp = us.length ? a.reduce((s, u) => s + u.hp / u.max, 0) / us.length : 0, t = k === 'F' ? `직접 조종 · ${Math.round(hp * 100)}%` : `${a.length}척 · 전력 ${Math.round(hp * 100)}%`, e = b.lastElementChild; if (e.textContent !== t) e.textContent = t; b.disabled = !a.length; });
    if (!S.training && !guide() && !$('coach').hidden) { $('coach').hidden = true; $('coach').dataset.h = ''; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); }
    if ($('g5')) { const P = Sim.now(S, Object.keys(tries).length, Object.values(tries).filter(v => !v).length); set('g5', `${P.total}점${P.next ? ` (${P.next.grade}까지 ${P.next.need})` : ' (S)'}`); }
    set('s4', S.anchor ? '내림' : '올림'); $('s4').classList.toggle('dn', S.anchor);
    if (S.pilot) { wid('s1', 100 - S.gun / (S.gunMax || 2.2) * 100); wid('s2', S.stamina * 100); $('s2').style.background = S.tired ? 'var(--red)' : 'var(--jade)'; wid('s3', S.pilot.hp / S.pilot.max * 100); }
    const f = $('foc'), q = S.squads[sel]; if (f && q) { const c = (q.cd || 0) / (q.cdMax || 1); f.firstElementChild.style.transform = `scaleX(${c})`; const t = c > 0 ? '집중 포격 장전 중' : '집중 포격 준비됨'; if (f.firstChild.data !== t) f.firstChild.data = t; }
    $('rope').hidden = !S.grap; if (S.grap) wid('r1', S.grap.n / S.grap.need * 100);
  }
  $('squads').onclick = e => { const b = e.target.closest('button'); if (b) { select(b.dataset.q); toSea(); } };
  $('acts').onclick = e => { if (e.target.closest('#sig')) { signal(); toSea(); } else if (e.target.closest('#anchor')) { anchor(); toSea(); } };
  $('acts').onpointerdown = e => { if (e.target.closest('#run')) { run = true; e.preventDefault(); } }; for (const n of ['pointerup', 'pointercancel']) on(n, () => run = false); on('blur', drop);
  $('cut').onclick = () => { if (!paused) S.cut(); }; cv.oncontextmenu = e => e.preventDefault();
  { const j = $('joy'), k = j.firstElementChild; let id = null; const mv = e => { if (e.pointerId !== id) return; const r = j.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; k.style.transform = `translate(${x * R * .7}px,${y * R * .7}px)`; };
    j.onpointerdown = e => { audio(); id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = mv; j.onpointerup = j.onpointercancel = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; k.style.transform = ''; }; }
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '계속' : '멈춤'; };
  $('fast').onclick = () => { rate = rate === 1 ? 2 : 1; $('fast').textContent = rate + '배속'; $('fast').setAttribute('aria-pressed', rate === 2); };
  $('follow').onclick = () => { follow = true; V.C.yaw = 0; };
  const sndLabel = () => { $('snd').textContent = ['소리: 꺼짐', '소리: 음악 끔', '소리: 켜짐'][snd.mode]; }; $('snd').onclick = () => { snd.setMode((snd.mode + 2) % 3); sndLabel(); }; sndLabel();

  // ── 조작 안내 ──
  let touch = matchMedia('(pointer:coarse)').matches; const K = (...k) => k.map(x => `<kbd>${x}</kbd>`).join('');
  on('pointerdown', e => { const t = e.pointerType !== 'mouse'; if (t !== touch) { touch = t; keyPanel(); coach(); } }, true);
  const HOW = () => touch ? { move: '왼쪽 아래 조종간 끌기', run: '전력 노젓기 버튼 누르고 있기', anchor: '닻 내리기 버튼', turn: '닻을 내린 채 조종간 밀기', fire: '쏠 곳 누르기', line: '바다에 선 긋기', focus: '적을 짧게 누르기', sig: '총공격 신호 버튼', pick: '아래쪽 이름 버튼', cut: '빨간 상자의 버튼 연타', view: '두 손가락으로 끌기', zoom: '두 손가락 벌리기' }
    : { move: K('W', 'A', 'S', 'D') + ' 또는 ' + K('방향키'), run: K('Shift') + ' 누르고 있기', anchor: K('X'), turn: '닻을 내린 채 ' + K('A', 'D'), fire: '바다 클릭 또는 ' + K('Space'), line: '왼쪽 버튼으로 바다에 선 긋기', focus: '적을 짧게 클릭', sig: K('G'), pick: K('1') + ' ~ ' + K('3'), cut: K('Space') + ' 연타', view: '오른쪽 버튼으로 끌기', zoom: '마우스 휠' };
  const LABEL = { move: '배 몰기', run: '전력 노젓기', anchor: '닻 내리기', turn: '제자리 돌기', fire: '조준 포격', line: '부대 이동', focus: '집중 포격', sig: '총공격 신호', pick: '배·부대 선택', cut: '밧줄 끊기', view: '시점 이동', zoom: '확대·축소' };
  function rows(l) { const h = HOW(); return l.map(a => `<div><span>${LABEL[a]}</span><span>${h[a]}</span></div>`).join(''); }
  const plan = () => { const Y = '#ffd23c', E = '#ff8a70', ship = (x, y, c, r = 0) => `<path d="M0-7 4 0 3 7H-3L-4 0Z" fill="${c}" transform="translate(${x} ${y}) rotate(${r})"/>`, T = (x, y, t, c = '#fff', s = 13) => `<text x="${x}" y="${y}" fill="${c}" font-size="${s}" font-weight="700" text-anchor="middle">${t}</text>`, line = d => `<path d="${d}" fill="none" stroke="${Y}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/>`;
    return `<svg viewBox="0 0 230 270" role="img" aria-label="일자진 작전도: 좁은 물길 어귀를 안위 부대와 김응함 부대가 한 줄로 막고, 대장선이 그 뒤에 선다. 물살은 처음에 아래로, 나중에 위로 흐른다"><rect width="230" height="270" fill="#12606b"/><path d="M0 0H40Q88 40 90 78 88 118 46 150 14 180 0 226ZM230 0H190Q142 40 140 78 142 118 184 150 216 180 230 226Z" fill="#7d8443"/>${T(28, 100, '해남')}${T(204, 100, '진도')}${T(115, 82, '명량')}${[[96, 22], [115, 14], [134, 22], [105, 42], [125, 42]].map(p => ship(...p, E, 180)).join('')}${line('M52 160H108')}${line('M122 160H178')}${T(74, 184, '안위 부대')}${T(158, 184, '김응함 부대')}${ship(115, 206, Y)}${T(115, 232, '대장선', Y)}<g fill="none" stroke-width="3"><path d="M107 98V140M102 133l5 7 5-7" stroke="${E}"/><path d="M123 140V98M118 105l5-7 5 7" stroke="#7fe0c8"/></g>${T(86, 128, '처음', E, 11)}${T(147, 128, '나중', '#7fe0c8', 11)}${T(115, 260, '우수영 쪽', '#fff', 12)}</svg>`; };
  let tips = true;
  function keyPanel() { const p = S.phase, v = tips && !S.training && (hard || p === 'hold') && (innerWidth > 700 || hard) && active(); $('keys').hidden = !v; if (v) $('keys').innerHTML = rows(sel === 'F' ? ['move', 'anchor', 'turn', 'fire', ...(p === 'line' ? ['sig'] : [])] : ['line', 'focus', 'pick', ...(p === 'line' ? ['sig'] : [])]); }
  $('tip').onclick = () => { tips = !tips; $('tip').textContent = tips ? '안내판 끔' : '안내판 켬'; $('tip').setAttribute('aria-pressed', tips); keyPanel(); };
  $('help').onclick = () => { if (open()) return; info('조작법', `<div class="how"><div><h3>대장선을 직접 몰 때</h3>${rows(['move', 'run', 'anchor', 'turn', 'fire', 'cut'])}</div><div><h3>부대를 지휘할 때</h3>${rows(['pick', 'line', 'focus', 'sig'])}</div><div><h3>화면</h3>${rows(['view', 'zoom'])}<div><span>시점 복귀</span><span>${touch ? '시점 복귀 버튼' : K('F')}</span></div>${touch ? '' : `<div><span>회전</span><span>${K('Q', 'E')}</span></div><div><span>멈춤</span><span>${K('P')}</span></div>`}</div><div><h3>잘 싸우는 요령</h3><ul style="font-size:15px"><li>닻을 내리면 물살에 밀리지 않습니다. 위험할 때만 닻을 올려 물러나십시오.</li><li>옆구리를 적에게 돌리면 5발, 앞뒤로는 2발을 쏩니다.</li><li>적은 물살을 타고 옵니다. 노란 고리가 맞힐 자리입니다.</li><li>일자진의 빈틈으로 적이 빠져나갑니다. 해안부터 해안까지 이으십시오.</li><li>물살이 반대로 바뀐 직후가 총공격할 때입니다.</li></ul></div></div><h3 style="font-size:24px;margin-top:22px">일자진과 물살</h3><div class="plan">${plan()}<ol><li><b>안위 부대</b>로 왼쪽 절반을, <b>김응함 부대</b>로 오른쪽 절반을 막습니다.</li><li>선을 그은 뒤에는 적을 짧게 눌러 집중 포격합니다.</li><li>물살은 처음에 우리 쪽으로 흐르다가, 나중에 적 쪽으로 바뀝니다.</li></ol></div>`, '돌아가기'); $('card').classList.add('wide'); };

  // ── 조작 훈련 ──
  let step = -1, stepT = 0, doneT = 0, mem = {};
  const near = (dx, dz, o) => { const u = S.pilot || S.flag; return S.target(clamp(u.x + dx, -28, 28), clamp(u.z + dz, -8, 60), o); };
  const LESSON = [
    { t: '물살 거슬러 가기', how: ['move', 'run'], d: () => '물살이 배를 아래로 밀어냅니다. 노를 저어 위쪽 노란 원까지 가십시오.', hint: '#joy', in: () => { mem.goal = { x: 0, z: 8, s: .3 }; }, ok: () => S.pilot && Math.hypot(S.pilot.x, S.pilot.z - 8) < 5.5 },
    { t: '닻 내리기', how: ['anchor'], d: () => '닻을 내리면 거센 물살에도 밀려나지 않습니다. 닻을 내리고 2초 기다리십시오.', hint: '#anchor', in: () => { mem.n = 0; }, ok: dt => (mem.n = S.anchor ? mem.n + dt : 0) > 2 },
    { t: '제자리에서 돌려 옆구리로 쏘기', how: ['turn', 'fire'], d: () => '닻을 내린 채 배를 옆으로 돌린 뒤, 표적선을 쏘십시오. 옆구리로 쏘면 5발이 나갑니다.', hint: '#joy', in: () => { near(0, -17); mem.n = S.stats.fired; S.flag.h = Math.PI; }, ok: () => { if (S.stats.fired > mem.n) { mem.n = S.stats.fired; if (S.lastGuns === 5) return true; say('방금은 2발만 쏘았습니다. 배를 옆으로 더 돌리십시오.'); } } },
    { t: '움직이는 적 맞히기', how: ['turn', 'fire'], d: () => `적이 <b>가는 방향 앞쪽</b>을 쏘십시오.${hard ? '' : ' 노란 고리가 맞힐 자리입니다.'}`, in: () => { near(0, -16, { patrol: true }); mem.n = S.stats.hits; }, ok: () => S.stats.hits > mem.n },
    { t: '선을 그어 물길 막기', how: ['pick', 'line'], d: () => `안위 부대를 고르고 ${touch ? '' : '(' + K('2') + ') '}노란 점을 따라 바다에 <b>선을 그으십시오</b>.`, hint: '[data-q=A]', in: () => { S.target(-14, -24); S.squads.A.drawn = false; mem.guide = 1; }, ok: () => S.squads.A.drawn },
    { t: '집중 포격', how: ['focus'], d: () => '안위 부대를 고른 채 표적선을 짧게 누르십시오. 부대의 배가 모두 함께 쏩니다.', hint: '[data-q=A]', in: () => { if (sel === 'F') select('A'); }, ok: () => ['A', 'B'].some(k => S.squads[k].cd > 0) },
    { t: '밧줄 끊기', how: ['cut'], d: () => '적이 갈고리를 걸면 빨리 밧줄을 끊으십시오.', in: () => { select('F'); S.hook(); mem.n = S.stats.cut; }, ok: () => { if (S.stats.cut > mem.n) return true; if (!S.grap) { select('F'); S.hook(); } } }];
  function train() {
    snd.hush(); snd.music('title'); S = Sim.create({ hard }); window.__S = S; window.__V = V; S.train(); sel = 'F'; aim = path = tip = null; hold = false; follow = true; paused = false; acc = 0; rate = 1; $('fast').textContent = '1배속'; $('pause').textContent = '멈춤'; audio(); if (open()) close();
    $('title').hidden = $('rep').hidden = true; $('hud').hidden = false; mode = 'play'; $('msg').hidden = true; camTo(0, 14, 74 * tall()); V.snap(); hud(); go(0); toSea();
  }
  function go(i) { step = i; stepT = doneT = 0; mem = {}; if (i >= LESSON.length) return graduate(); LESSON[i].in(); coach(); }
  function coach() {
    const l = S.training && LESSON[step]; if (!l) { guide(); return; } $('coach').hidden = false; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); $('coach').dataset.h = '';
    $('ph').textContent = l.t; $('obj').textContent = `조작 훈련 ${step + 1} / ${LESSON.length}`; $('steps').innerHTML = LESSON.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
    $('coach').innerHTML = doneT ? '<p class="ok">잘했습니다! 다음으로 넘어갑니다.</p>' : `<p>${l.d()}</p><div class="kv">${rows(l.how)}</div><div class="row"><button id="skip1">이 단계 넘기기</button><button id="skipall">훈련 마치기</button></div>`;
    if (!doneT) { $('skip1').onclick = () => { go(step + 1); toSea(); }; $('skipall').onclick = graduate; if (l.hint) document.querySelector(l.hint)?.classList.add('hint'); }
  }
  function lesson(dt) { if (doneT) { if ((doneT -= dt) <= 0) go(step + 1); return; } stepT += dt; if (LESSON[step]?.ok(dt)) { doneT = 1.3; drum(2); coach(); } }
  const trained = () => { try { return localStorage.getItem('myeongnyang-trained'); } catch { return null; } };
  function graduate() { try { localStorage.setItem('myeongnyang-trained', '1'); } catch { } drop(); S.grap = null; $('rope').hidden = true; info(step >= LESSON.length ? '훈련을 마쳤습니다' : '훈련을 끝냅니다', '<p>전투 중에도 화면의 안내판과 <b>조작법</b> 버튼으로 다시 볼 수 있습니다.</p>', '실전 작전 시작', () => begin()); $('card').insertAdjacentHTML('beforeend', ' <button id="retrain">훈련 다시 하기</button>'); $('retrain').onclick = train; }
  $('train').onclick = train;
  // 노량 해전: 명량에서 실제로 이기면 열린다
  function welcome() { if (trained()) return begin(); info('명량은 물살이 다릅니다', '<p>한산도와 달리 거센 물살이 배를 밀어냅니다. 닻을 내리고 제자리에서 쏘는 법을 먼저 익혀 두면 훨씬 쉽습니다. 1~2분쯤 걸립니다.</p>', '조작 훈련부터 하기', train); $('card').insertAdjacentHTML('beforeend', ' <button id="now">바로 작전 시작</button>'); $('now').onclick = () => { close(); begin(); }; }
  $('start').onclick = () => { audio(); intro(welcome); }; document.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => { const t = b.textContent; b.textContent = '전장 준비 중'; setTimeout(() => { begin(b.dataset.skip); b.textContent = t; }, 40); });
  const NOTE = ['기본: 조준할 곳과 선을 그을 자리를 노란 표시로 알려 줍니다.', '어려움: 도움 표시가 없고, 적이 더 거세게 달려들며 장전이 느립니다.']; $('diffnote').textContent = NOTE[0];
  for (const [id, h] of [['easy', false], ['hard', true]]) $(id).onclick = () => { hard = h; $('easy').setAttribute('aria-pressed', !h); $('hard').setAttribute('aria-pressed', h); $('diffnote').textContent = NOTE[+h]; };
  const code = e => { const c = e.code || ''; return c === 'Space' ? ' ' : c.startsWith('Shift') ? 'shift' : c.replace(/^(Key|Digit|Numpad)/, '').toLowerCase(); };
  on('keydown', e => {
    if (mode !== 'play' || open() || e.ctrlKey || e.metaKey) return; const k = code(e);
    if (k === ' ') { if (e.target.tagName === 'BUTTON' && !S.grap) return; e.preventDefault(); if (!e.repeat && !paused) { if (S.grap) S.cut(); else if (sel === 'F') hold = want = true; else fire(); } }
    else if (/^[1-3]$/.test(k)) select(KEYS[k - 1]); else if (k === 'q') V.C.yaw += .2; else if (k === 'e') V.C.yaw -= .2; else if (k === 'p') $('pause').click(); else if (k === 'f') $('follow').click(); else if (k === 'g' && !paused) signal(); else if (k === 'x') { if (!e.repeat && !paused) anchor(); } else { if (k.startsWith('arrow')) e.preventDefault(); keys.add(k); }
  });
  on('keyup', e => { keys.delete(code(e)); if (e.code === 'Space') hold = false; });
  const pt = new Map(); let pinch = 0, pan = false; const ready = () => active() && !open() && !paused;
  function shift(dx, dy) { follow = false; const s = V.C.d / cv.clientHeight * .95, c = Math.cos(V.C.yaw), n = Math.sin(V.C.yaw); V.C.x = clamp(V.C.x - (dx * c + dy * n) * s, -95, 95); V.C.z = clamp(V.C.z - (dy * c - dx * n) * s * 1.2, -170, 120); }
  cv.onpointerdown = e => {
    if (mode !== 'play' || open()) return; audio(); cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size > 1) { hold = false; path = null; pinch = 0; return; } pan = e.button > 0; if (pan || !ready()) return;
    if (S.grap) return void S.cut(); const w = V.pick(e.clientX, e.clientY); if (!w) return; if (sel === 'F') { aim = w; hold = want = true; } else path = [w];
  };
  cv.onpointermove = e => {
    const p = pt.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && ready()) aim = V.pick(e.clientX, e.clientY); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) V.C.d = clamp(V.C.d * pinch / d, 28, 170); pinch = d; shift(dx / 2, dy / 2); return; }
    if (pan) return shift(dx, dy); const w = V.pick(e.clientX, e.clientY); if (!w) return; aim = w; if (path) { const l = path[path.length - 1]; if (path.length < 90 && Math.hypot(w.x - l.x, w.z - l.z) > 2) path.push(w); }
  };
  cv.onpointerup = e => { if (!pt.delete(e.pointerId)) return; hold = false; if (path) ready() ? drawn() : path = null; };
  cv.onpointercancel = e => { pt.delete(e.pointerId); hold = false; path = null; };
  cv.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'play') V.C.d = clamp(V.C.d * Math.exp(e.deltaY * .001), 28, 170); }, { passive: false });

  // ── 지도와 땅이름 ──
  const mp = $('map'), mg = mp.getContext('2d'), base = document.createElement('canvas'), mx = x => (x + 105) / 210 * 276, mz = z => (z + 160) / 275 * 360; base.width = 276; base.height = 360;
  { const g = base.getContext('2d'); for (let j = 0; j < 180; j++) for (let i = 0; i < 138; i++) { const d = sd(i / 138 * 210 - 105, j / 180 * 275 - 160); g.fillStyle = d < 0 ? (d > -2.5 ? '#e2cd98' : '#7d8443') : d < 6 ? '#2f8f90' : '#12606b'; g.fillRect(i * 2, j * 2, 2, 2); } g.font = '21px "Song Myung",serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('해남', 44, 160); g.fillText('진도', 232, 160); g.font = '17px "Song Myung",serif'; g.fillText('우수영', 40, 268); g.fillStyle = '#ffd23c'; g.textAlign = 'left'; g.fillText('↖ 북', 8, 24); }
  function map() { mg.drawImage(base, 0, 0); for (const u of S.units) { if (u.st !== 'ok' && u.st !== 'wait') continue; const w = u.st === 'wait'; mg.fillStyle = u.side === 'E' ? w ? '#b5614f' : '#ff5a40' : u.squad === sel ? '#fff' : '#ffd23c'; const r = u.flag ? 5 : w ? 2.2 : 3.2; mg.fillRect(mx(u.x) - r, mz(u.z) - r, r * 2, r * 2); } mg.strokeStyle = '#fff'; mg.lineWidth = 2; const w = V.C.d * .9; mg.strokeRect(mx(V.C.x) - w / 2, mz(V.C.z) - w * .32, w, w * .64); }
  mp.onclick = e => { const r = mp.getBoundingClientRect(); follow = false; V.C.x = (e.clientX - r.left) / r.width * 210 - 105; V.C.z = (e.clientY - r.top) / r.height * 275 - 160; };
  const TAGS = [['명량', 0, 5, -48], ['해남', -40, 20, -46], ['진도', 40, 20, -46], ['우수영', -62, 16, 26], ['양도', -34, 14, 92], ['피난선', 6, 5, 112], ['안위', 0, 8, 0]]; $('tags').innerHTML = TAGS.map(t => `<span>${t[0]}</span>`).join(''); const tagEl = [...$('tags').children]; tagEl[6].style.color = 'var(--gold)';
  function tags() { TAGS.forEach((t, i) => { const an = i === 6, p = V.project(an ? S.an.x : t[1], t[2], an ? S.an.z : t[3]), e = tagEl[i], v = (!an || S.phase === 'save' && S.an.st === 'ok') && mode === 'play' && !open() && p.ok && p.x > 10 && p.x < innerWidth - 70 && p.y > 90 && p.y < innerHeight - 130; e.style.display = v ? '' : 'none'; if (v) e.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; }); }

  // ── 작전 보고서 ──
  const QUIZ = [
    ['명량 대첩 직전, 조선 수군의 처지로 알맞은 것은?', ['한산도에서 이긴 뒤 배가 백 척 넘게 늘어나 있었다', '칠천량에서 크게 져 배가 열 척 남짓만 남아 있었다', '명나라 수군과 함께 싸울 준비를 마친 상태였다'], 1, '1597년 7월 칠천량 해전에서 조선 수군은 큰 피해를 보았습니다. 다시 통제사가 된 이순신은 남은 배를 모아 싸웠습니다.'],
    ['이순신이 싸움 전날 우수영으로 진영을 옮긴 까닭은?', ['적은 수의 배로 명량을 등지고 싸울 수 없어서', '식량을 실은 배를 기다리려고', '임금이 있는 한양으로 돌아가려고'], 0, '난중일기에 나오는 설명입니다. 물길을 등지면 거센 물살과 많은 적 사이에 끼게 됩니다.'],
    ['좁은 물길이 조선 수군에 유리했던 까닭은?', ['배를 숨기고 쉴 수 있어서', '노를 젓지 않아도 움직일 수 있어서', '적이 많아도 한꺼번에 덤비기 어려워서'], 2, '물길이 좁으면 앞에 나선 배만 싸울 수 있습니다. 그래서 수가 적은 쪽이 불리함을 줄일 수 있습니다.'],
    ['명량 대첩의 결과로 알맞은 것은?', ['일본 수군이 서해로 나아가지 못하고 남해안으로 물러났다', '전쟁이 그날로 끝났다', '조선 수군이 곧바로 부산을 되찾았다'], 0, '수가 적은 조선 함대도 싸움 뒤에는 서해로 물러나 힘을 길렀습니다. 전쟁은 1598년까지 이어졌습니다.', 1],
    ['일어난 순서대로 바르게 늘어놓은 것은?', ['명량 해전 → 칠천량 해전 → 한산도 해전', '한산도 해전 → 칠천량 해전 → 명량 해전 → 노량 해전', '한산도 해전 → 노량 해전 → 명량 해전'], 1, '한산도 1592년 7월, 칠천량 1597년 7월, 명량 1597년 9월, 노량 1598년 11월입니다. 모두 음력입니다.']];
  function record(total) {
    if (S.practice) return '총공격 연습 기록은 최고 점수에 넣지 않습니다.'; const k = 'myeongnyang-best-' + (hard ? 'hard' : 'easy'), n = hard ? '어려움' : '기본'; let old = null; try { const v = localStorage.getItem(k); old = v === null ? null : +v; if (old === null || total > old) localStorage.setItem(k, total); } catch { return ''; }
    return old === null ? `${n} 난이도의 첫 기록입니다.` : total > old ? `${n} 난이도 최고 점수를 새로 세웠습니다. (이전 ${old}점)` : `${n} 난이도 최고 점수는 ${old}점입니다.`;
  }
  function report() { if (!S.result.sample && S.result.ok && !S.practice) { ctx.app.win(2); mode = 'report'; S.phase = 'report'; $('hud').hidden = true; if (open()) close(); snd.music('title'); return film.play('mafter', debrief); } debrief(); }
  function debrief() {
    mode = 'report'; S.phase = 'report'; $('hud').hidden = true; if (open()) close(); const r = S.result, s = S.stats, sample = r.sample, won = !sample && r.ok, QZ = QUIZ.filter(q => won || !q[4]), judged = Object.keys(tries).length, first = Object.values(tries).filter(v => !v).length, P = sample ? null : Sim.score(S, judged, first), best = P && record(P.total), A = P && Sim.review(S, judged, first);
    if (sample) snd.music('title'); else if (r.ok) { snd.fanfare(); snd.say('mwin'); } else { snd.music('title'); snd.say('lose'); }
    const cmp = (n, a, b, t, m) => `<div class="r"><b>${n}</b>${a === null ? '' : `<div class="l"><i style="width:${Math.min(1, a / m) * 62}%"></i><span>나 ${a}척</span></div>`}<div class="l h"><i style="width:${b / m * 62}%"></i><span>${t}</span></div></div>`;
    const why = sample ? '' : S.flagLost ? '대장선이 침몰해 지휘가 무너졌습니다. 위험할 때는 닻을 올려 뒤로 물러났다가 다시 나오십시오.' : S.leakLost ? '적선이 너무 많이 물길을 빠져나갔습니다. 해안에서 해안까지 빈틈없이 막아 보십시오.' : !r.ok ? '열세 척 가운데 절반 넘게 잃었습니다. 적이 바짝 붙은 부대 앞부터 쏘아 보십시오.' : S.signalAt < -2 && !S.practice ? '이겼지만, 물살이 바뀌기 전에 공격해 힘겨운 싸움이 되었습니다.' : r.kill >= REAL ? '홀로 버틴 용기, 빈틈없는 일자진, 물살을 기다린 판단이 맞아떨어졌습니다.' : '물길은 지켰습니다. 물살이 바뀐 뒤 두 부대의 집중 포격을 더 자주 쓰면 더 많은 적을 물리칠 수 있습니다.';
    $('rep').innerHTML = `${sample || r.ok ? pic('win', '노을 진 서해로 나아가는 판옥선들과 손을 흔드는 백성들 삽화') : '<img class="art" src="assets/lose.webp" alt="돛이 찢긴 판옥선이 빗속에 물러나는 삽화" width="1260" height="540" onerror="this.remove()">'}<div class="in"><h1>${sample ? '작전 보고서' : r.grade}</h1><p style="margin-top:12px;max-width:42em">${sample ? '전투를 건너뛰어 실제 역사 기록만 표시합니다.' : why}</p>
      ${P ? `<div class="mark"><div class="seal" role="img" aria-label="등급 ${P.grade}"><div><b>${P.grade}</b><span>등급</span></div></div><div><div class="pts">${P.total}<small> / 100점</small></div><p style="font-size:18px;margin-top:6px">${P.title}</p><div class="scale" aria-hidden="true"><i style="width:${P.total}%"></i>${Sim.GRADES.filter(g => g[1]).map(g => `<span style="left:${g[1]}%"><em>${g[0]}</em></span>`).join('')}</div>
        <p>${P.next ? `<b>${P.next.grade}등급까지 ${P.next.need}점</b> 남았습니다.` : '가장 높은 등급입니다.'}</p><p style="font-size:15px;color:var(--soft);margin-top:4px">${best}${P.capped ? ' 패배하면 49점을 넘을 수 없습니다.' : ''}${P.scaled ? ' 건너뛴 단계는 빼고 100점으로 환산했습니다.' : ''}</p></div></div>
      <div class="its">${P.items.map(i => `<div><b>${i.name}</b><div class="bar"><i style="width:${i.got / i.max * 100}%"></i></div><b>${i.got} / ${i.max}</b><small>${i.note}</small></div>`).join('')}</div>
      ${A.bad.length ? `<h2>${P.total >= 90 ? '더 다듬을 점' : '다음 판에는 이렇게'}</h2><ol class="adv">${A.bad.map(a => `<li><h3>${a.t}</h3><p>${a.d}</p><p class="do">${a.how}</p></li>`).join('')}</ol>` : ''}${A.good.length ? `<h2>잘한 점</h2><ul>${A.good.map(g => `<li>${g}</li>`).join('')}</ul>` : ''}
      ${won && !S.practice ? '<div class="unlock u3"><div><h2>노량 해전이 열렸습니다</h2><p>1년 뒤, 전쟁은 끝나 갑니다. 갇힌 적을 구하러 오는 큰 함대를 어둠 속에서 맞으십시오. 7년 전쟁의 마지막 바다 싸움입니다.</p></div><button class="go" id="next4">노량 해전 시작</button></div>' : ''}
      <div class="end" style="margin:24px 0 0"><button class="go" id="again2">일자진부터 다시</button><button id="push2">총공격 연습</button></div><h2>실제 역사와 비교</h2>` : ''}<div class="cmp">${cmp('격파한 적선', sample ? null : r.kill, 31, '실제 31척', 60)}${cmp('싸움에 나온 배', null, 13, '조선 13척', 133)}${cmp('', null, 133, '일본 133척', 133)}</div>
      ${sample ? '' : `<p style="margin-top:18px">잃은 우리 배는 ${s.lost}척, 내가 직접 쏘아 잡은 적선은 ${s.mine}척입니다.</p>`}
      ${won ? '<h2>명량 대첩, 그 뒤</h2><button id="refilm">이후의 역사 영상 다시 보기</button>' : sample ? '' : '<p style="margin-top:18px">전투에서 승리하면 명량 대첩 이후의 역사를 영상으로 볼 수 있습니다.</p>'}
      <h2>확인 문제 <span id="qn" style="font-size:.7em;color:var(--gold)"></span></h2><div id="qz">${QZ.map((q, i) => `<div class="qz"><p>${q[0]}</p><div>${q[1].map((o, j) => `<button data-q="${i}" data-o="${j}">${o}</button>`).join('')}</div><em hidden>${q[3]}</em></div>`).join('')}</div>
      <h2>함께 토론하기</h2><ol><li>대장선이 홀로 싸우는 동안 다른 장수들은 왜 나서지 못했을까요? 나라면 어떻게 했을까요?</li><li>명량의 승리에는 지형, 무기, 지휘 가운데 무엇이 가장 크게 작용했을까요? 게임 결과와 사료를 근거로 말해 봅시다.</li><li>한산도에서는 넓은 바다로 적을 끌어냈고, 명량에서는 좁은 물길을 막았습니다. 두 선택이 달랐던 까닭은 무엇일까요?</li></ol>
      <div class="two"><div><h2>역사 기록에 따른 부분</h2><ul><li>날짜와 장소, 싸움 전날 우수영으로 옮긴 일</li><li>조선 전선 13척과 일본 전선 133척</li><li>대장선이 앞장서 버티고, 깃발로 안위와 김응함을 부른 일</li><li>안위의 배가 적선에 에워싸인 일과 적장 마다시의 죽음</li><li>적선 31척을 깨뜨리자 적이 물러난 일</li></ul></div>
      <div><h2>게임을 위해 바꾼 부분</h2><ul><li>배를 몰고 닻을 내리는 방식, '용기' 수치, 전투 시간과 배의 속력</li><li><b>물살이 바뀌는 때:</b> 싸움 도중 물살이 우리에게 유리하게 바뀌었다는 설명이 널리 알려져 있지만, 그 시각과 영향에는 여러 견해가 있습니다. 게임에서는 한 번 바뀌는 것으로 단순하게 나타냈습니다.</li><li><b>쇠사슬:</b> 물길에 쇠사슬을 걸어 적선을 막았다는 이야기는 난중일기에 나오지 않고 논란이 있어 넣지 않았습니다.</li><li><b>배의 수:</b> 이순신이 임금에게 글을 올릴 때는 12척이었고, 그 뒤 한 척이 더해져 싸움에는 13척이 나갔다고 알려져 있습니다. 더해진 한 척을 누가 가져왔는지는 설명이 엇갈립니다. 적선은 130여 척 또는 300여 척으로 적은 기록도 있습니다.</li><li>총공격 신호, 두 부대를 여섯 척씩 나눈 것, 진형의 모양은 게임을 위한 구성입니다.</li><li>싸우는 장소를 우수영 앞바다로 보는 견해도 있습니다. 지형의 크기와 모양은 단순하게 바꾸었습니다.</li><li>삽화, 음악, 효과음, 해설 음성은 AI로 만들었습니다. 배와 갑옷, 깃발의 세부는 상상도입니다.</li></ul></div></div>
      <h2>역사 자료</h2><p class="src">날짜는 음력입니다. 명량 대첩은 양력으로 1597년 10월 26일입니다. 피난민의 배 100여 척이 뒤에서 함대처럼 보이게 했다는 이야기도 전합니다. 게임에서 아래쪽 바다에 떠 있는 작은 배들이 그것입니다. 지도 위 이동 경로와 배의 수는 이해를 돕기 위해 단순하게 나타냈고, 해안선은 오늘날의 지형(Natural Earth)입니다.</p><p class="src">더 읽기: ${[['명량 대첩(한국민족문화대백과사전)', 'https://encykorea.aks.ac.kr/Article/E0018250'], ['이순신(한국민족문화대백과사전)', 'https://encykorea.aks.ac.kr/Article/E0044900'], ['명량대첩비 해석(위키문헌)', 'https://ko.wikisource.org/wiki/해남_명량대첩비/해석']].map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ')}</p>
      <div class="end"><button class="go" id="again">다시 도전</button><button id="copy">결과 복사</button><button id="home">처음 화면</button><button id="first">한산도 대첩으로</button></div><p id="cp" role="status"></p></div>`;
    $('rep').hidden = false; $('rep').scrollTop = 0; ctx.app.extras($('rep').querySelector('.in'));
    $('qz').onclick = e => { const b = e.target.closest('button'); if (!b) return; const q = b.dataset.q; quiz[q] = +b.dataset.o === QZ[q][2]; $('qn').textContent = `${Object.values(quiz).filter(Boolean).length} / ${QZ.length} 정답`; const box = b.closest('.qz'); box.querySelectorAll('button').forEach(x => { x.disabled = true; if (+x.dataset.o === QZ[q][2]) x.className = 'yes'; else if (x === b) x.className = 'no'; }); box.querySelector('em').hidden = false; };
    $('again').onclick = () => begin(); $('home').onclick = home; if ($('next4')) $('next4').onclick = () => ctx.app.go(3); $('first').onclick = () => ctx.app.go(1); if (P) { $('again2').onclick = () => begin('line'); $('push2').onclick = () => begin('push'); } if (won) $('refilm').onclick = () => { snd.hush(); film.play('mafter', () => { }); };
    $('copy').onclick = async () => { const n = Object.keys(quiz).length, t = `명량 대첩 작전 보고서\n${sample ? '' : `등급: ${P.grade} (${P.total}점 / 100점, ${hard ? '어려움' : '기본'}${S.practice ? ', 총공격 연습' : ''})\n결과: ${r.grade}\n${P.items.map(i => `- ${i.name} ${i.got}/${i.max}`).join('\n')}\n격파 ${r.kill}척 / 지나간 적 ${s.leak}척 / 아군 손실 ${s.lost}척\n직접 포격 명중 ${s.hits}/${s.fired}\n${judged ? `작전 판단 첫 시도 정답 ${first}/${judged}\n` : ''}`}확인 문제 ${Object.values(quiz).filter(Boolean).length}/${QZ.length} (푼 문제 ${n})`; try { await navigator.clipboard.writeText(t); $('cp').textContent = '복사했습니다. 과제 제출란에 붙여 넣으십시오.'; } catch { $('cp').style.whiteSpace = 'pre-line'; $('cp').textContent = '자동 복사가 막혀 있습니다. 아래 내용을 직접 복사하십시오.\n' + t; } };
  }
  function home() { mode = 'title'; snd.hush(); snd.music('title'); titleScene(); $('rep').hidden = $('hud').hidden = true; $('title').hidden = false; }
  function titleScene() { S = Sim.create(); if (!keyArt) { S.demo = true; S.skipTo('push'); S.signal(); S.ev.length = 0; } camTo(-10, 6, 60, .5, .34); V.snap(); }

  // ── 매 프레임 ──
  const later = f => setTimeout(() => { if (!ctx.dead) f(); }, 0);
  function events() {
    for (const e of S.ev) {
      if (e.k === 'msg') { if (mode === 'play') say(e.text, e.tone); } else if (V.fx[e.k]) V.fx[e.k](e); if (mode !== 'play') continue; const near = clamp(1 - Math.hypot(e.x - V.C.x, e.z - V.C.z) / 130, .12, 1);
      if (e.k === 'shot') { snd.cannon(near); V.shake(.05 * near); } else if (e.k === 'hit') snd.hit(near); else if (e.k === 'splash') snd.splash(near); else if (e.k === 'sink') { snd.sink(near); V.shake(.16 * near); } else if (e.k === 'musket') snd.musket(near); else if (e.k === 'drum' || e.k === 'volley') drum(3); else if (e.k === 'grap') { hold = want = false; path = null; drum(2); }
      else if (e.k === 'boss') say('적장 마다시의 배를 격파했습니다! 적의 기세가 꺾입니다.', 'alert'); else if (e.k === 'slack') say('물살이 잦아듭니다. 총공격 신호를 준비하십시오.', 'alert'); else if (e.k === 'turn') { snd.say('mturn'); drum(4); say('물살이 바뀌었습니다! 지금 총공격 신호를 올리십시오.', 'alert'); } else if (e.k === 'signal') later(attack); else if (e.k === 'waver') later(waver); else if (e.k === 'saved') later(gather);
    } S.ev.length = 0;
  }
  // 글상자에 가리지 않는 바다 한가운데로 화면 중심을 옮긴다
  let frT = 0; function framing(now) {
    if (now - frT < 250) return; frT = now; const t = $('top').getBoundingClientRect(), s = $('side').getBoundingClientRect(), h = $('hands').getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (W < H) { V.C.ox = 0; V.C.oy = S.phase === 'push' ? clamp((t.bottom + h.top) / 2 - H / 2, -H * .12, H * .12) : 0; } else { V.C.ox = clamp((t.right + s.left) / 2 - W / 2, 0, W * .16); V.C.oy = 0; }
  }
  // 총공격: 우리 부대와 도망치는 적이 한 화면에 들어오게 한다
  function chaseZ() { const q = S.squads[sel], z = Math.max(q.z, -70), e = S.live('E').map(e => z - e.z).filter(d => d > 0 && d < 60).sort((a, b) => a - b).slice(0, 12); const gap = e.length ? e.reduce((a, b) => a + b, 0) / e.length : 30; return z - clamp(gap * .62, 16, 27); }
  function frame(now) {
    if (ctx.dead) return; const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; const run = (mode === 'title' && !keyArt) || (mode === 'play' && !paused && !open()); let sim = 0;
    if (run) { sim = dt * (mode === 'title' ? .6 : drawing() || path ? .28 : rate * (guided() && sel !== 'F' && tip?.k === sel ? .6 : 1)); if (mode === 'play') { steerInput(); if ((hold || want) && S.gun <= 0) { want = false; fire(); } } acc += sim; while (acc >= 1 / 30) { acc -= 1 / 30; S.step(1 / 30); if (S.ev.some(e => e.k === 'waver' || e.k === 'saved')) { acc = 0; break; } } }
    events(); if (run && mode === 'play' && S.training) lesson(dt); if (mode === 'title' && !keyArt && (S.result || S.pt > 60)) titleScene();
    if (mode === 'play') {
      if (follow && !open() && S.phase !== 'scout') { const lift = innerWidth < innerHeight ? 6 : 0; if (S.pilot && sel === 'F') { V.C.x = S.pilot.x * .8; V.C.z = S.pilot.z - (S.phase === 'push' ? 20 : 12) - lift; } else { V.C.x = 0; V.C.z = S.phase === 'push' ? chaseZ() : -13 - lift; } } framing(now);
      if (open() || paused) { if (keys.size || hold || want || path) drop(); }
      if (active() && !S.result && sel !== 'F' && !S.squads[sel].units.some(u => u.st === 'ok')) select(S.squads.A.units.some(u => u.st === 'ok') ? 'A' : S.squads.B.units.some(u => u.st === 'ok') ? 'B' : 'F');
      if (S.result && !S.result.sample && !S.result.ok && (S.phase === 'hold' || S.phase === 'save')) { const p = S.phase; S.result = null; S.phase = 'scout'; S.training = true; paused = false; hud(); $('gauges').hidden = true; $('rope').hidden = true; info(S.leakLost ? '적이 물길을 빠져나갔습니다' : '대장선을 잃었습니다', p === 'hold' ? '<p>닻을 내린 뒤 옆구리를 적에게 돌리고, 가까이 온 적부터 쏘십시오. 선체가 얼마 남지 않으면 닻을 올려 아래쪽으로 물러났다가, 적을 떼어 낸 뒤 노란 원으로 돌아오십시오.</p>' : '<p>안위의 배에 달라붙은 적만 노리되, 대장선에 바짝 붙은 적이 있으면 그 배부터 쏘십시오.</p>', '이 단계 다시 하기', () => begin(p, true)); }
      else if (S.result) report(); else { tick(); map(); } if (msgT > 0 && run && (msgT -= dt) <= 0) $('msg').hidden = true;
    }
    { const m = $('mark'), a = mode === 'play' && !open() && !paused && tip && tip.k === sel && (sel !== 'F' || S.gun <= .3) && guided() && !path && V.project(tip.at.x, .5, tip.at.z); m.hidden = !(a && a.ok); m.classList.toggle('bare', S.phase === 'push' || (S.stats.fired || 0) + (S.stats.vol.A || 0) + (S.stats.vol.B || 0) > 3); if (!m.hidden) m.style.transform = `translate(${a.x}px,${a.y}px)`; }
    const play = mode === 'play', act = active();
    tags(); if (play || mode === 'title' && !keyArt) V.draw(S, { sel: play ? sel : null, ship: act && sel === 'F', aim: act && aim && !path ? { ...aim, r: sel === 'F' ? 1 : 2, ok: !S.pilot || Math.hypot(aim.x - S.pilot.x, aim.z - S.pilot.z) <= S.reach } : null, lead: act ? leadMark() : null, dots: play ? dots() : null, goal: play && (S.training ? mem.goal : S.phase === 'hold' && { x: HOLD.x, z: HOLD.z, s: HOLD.r / 18 }), mark: play && S.phase === 'save' && S.an.st === 'ok' && S.an, kill: false, slots: false }, dt, sim);
    requestAnimationFrame(frame);
  }
  titleScene(); if (data && data.stage === 2 && data.at) { hard = !!data.hard; $(hard ? 'hard' : 'easy').click(); seen = true; data.at === 'train' ? train() : begin(data.at === 'scout' ? undefined : data.at); }
  ctx.snapshot(() => mode === 'play' ? { at: S.training ? 'train' : S.phase, hard } : mode === 'report' ? { at: 'report', hard } : {}); requestAnimationFrame(frame);
};
