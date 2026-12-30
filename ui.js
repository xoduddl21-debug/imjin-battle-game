// 한산도 대첩 화면과 조작
window.UI1 = function (ctx, data) {
  const $ = i => document.getElementById(i), cv = $('sea'), { NAMES, clamp, sd } = Sim;
  let S = Sim.create(), hard = false, mode = 'title', paused = false, rate = 1, sel = null, aim = null, hold = false, want = false, path = null, follow = true, msgT = 0, tries = {}, quiz = {}, last = 0, acc = 0;
  let V; try { V = makeScene($('sea')); V.init(); ctx.scene(V); } catch (e) { $('start').textContent = '이 기기에서는 3D를 표시할 수 없습니다'; throw e; }

  // ── 소리와 그림 ──
  const snd = ctx.snd, audio = snd.start, drum = snd.drum;
  const pic = (n, alt) => `<img class="art" src="assets/${n}.webp" alt="${alt}" width="1260" height="540" onerror="this.remove()">`;
  let keyArt = false; { const k = new Image(); k.onload = () => { keyArt = true; }; k.src = 'assets/key.webp'; } // 첫 화면 그림이 뜨면 뒤의 3D는 그리지 않는다
  for (const n of ['scout', 'lure', 'wing', 'rout', 'win', 'lose']) setTimeout(() => { new Image().src = `assets/${n}.webp`; }, 2500);
  // 첫 화면 음악은 처음 누르는 순간 시작한다(브라우저가 자동 재생을 막기 때문)
  snd.music('title'); ctx.on('pointerdown', () => audio(), { once: true }); ctx.on('keydown', () => audio(), { once: true });

  // ── 대화 상자 ──
  let back = null;
  function dialog(html) { $('card').classList.remove('wide'); if ($('dlg').hidden) back = document.activeElement; $('card').innerHTML = html; $('dlg').hidden = false; $('card').scrollTop = 0; $('card').focus({ preventScroll: true }); }
  const close = () => { $('dlg').hidden = true; snd.hush(); (back && back.isConnected && back !== document.body ? back : $('sea')).focus({ preventScroll: true }); };
  const open = () => !$('dlg').hidden;
  function info(title, body, btn, cb, art = '', v) { if (v) snd.say(v); dialog(`${art}<h2>${title}</h2>${body}<button class="go" id="ok">${btn}</button>`); $('ok').onclick = () => { close(); cb && cb(); }; }
  function decide(key, title, body, opts, btn, cb, art = '', v, after) { // after: 정답을 고른 뒤 바뀌는 그림
    tries[key] ??= 0; if (v) snd.say(v);
    dialog(`${art}<h2>${title}</h2>${body}<div class="opts">${opts.map((o, i) => `<button data-i="${i}">${o.t}</button>`).join('')}</div><div id="why" role="status"></div>`);
    $('card').querySelectorAll('.opts button').forEach(b => b.onclick = () => {
      const o = opts[b.dataset.i]; b.className = o.ok ? 'yes' : 'no'; $('why').innerHTML = `<p>${o.w}</p>`;
      if (!o.ok) { tries[key]++; b.disabled = true; return; }
      if (after) $('card').querySelector('.art')?.replaceWith(document.createRange().createContextualFragment(after)); $('card').querySelectorAll('.opts button').forEach(x => x.disabled = true); $('why').innerHTML += `<button class="go" id="ok">${btn}</button>`; $('ok').onclick = () => { close(); cb(); }; $('ok').focus(); $('ok').scrollIntoView({ block: 'end' });
    });
  }
  function say(t, tone) { const m = $('msg'); m.textContent = t; m.className = tone || ''; m.hidden = false; msgT = tone ? 7 : 5; }

  // ── 진행 ──
  const PH = { scout: ['정찰', '좁은 물길 견내량에 정박한 적 함대를 살핍니다.', 1], lure: ['유인', '', 2], deploy: ['학익진', '', 3], battle: ['포격전', '', 4], report: ['작전 보고서', '', 5] };
  const camTo = (x, z, d, yaw = 0, pitch = .72) => Object.assign(V.C, { x, z, d, yaw, pitch });
  function begin(at) {
    if (!at && !seen) { audio(); return intro(() => begin()); }
    S = Sim.create({ hard }); window.__S = S; window.__V = V; window.__F = film; tries = {}; quiz = {}; aim = path = null; hold = false; sel = 'D'; follow = true; paused = false; acc = 0; $('pause').textContent = '멈춤'; audio();
    $('title').hidden = $('rep').hidden = true; $('hud').hidden = false; mode = 'play'; $('msg').hidden = true; snd.music('chase');
    if (at === 'report') { S.result = { sample: 1 }; return report(); }
    if (at === 'lure') { camTo(0, -30, 80); return lure(); }
    if (at === 'deploy') { S.skipTo('deploy'); return formation(); }
    if (at === 'chase') { S.skipTo('chase'); sel = 'F'; camTo(0, 40, 72 * (innerWidth < innerHeight ? 1.45 : 1)); V.snap(); hud(); return routed(); }
    camTo(0, -92, 62, .5, .62); hud(); council();
  }
  // ── 역사 영상 ──
  const film = makeFilm(snd); let seen = false; // 여는 영상은 '작전 시작'을 누르면, 맺는 영상은 승리하면 나온다
  const intro = next => { seen = true; snd.music('title'); film.play('intro', next); };
  function council() {
    decide('place', '어디에서 싸우겠습니까?', `<p>견내량은 거제도와 통영 사이의 좁은 해협입니다. 화면에 보이듯 물길이 좁고 암초가 흩어져 있으며, 그 안에 적선 73척이 모여 있습니다.</p>`, [
      { t: '견내량으로 곧장 들어가 공격한다', w: '물길이 좁아 판옥선끼리 부딪히고, 함대가 한꺼번에 포를 쏠 수 없습니다. 적은 불리하면 뭍으로 달아날 수도 있습니다. 다른 방법을 찾으십시오.' },
      { t: '입구를 막고 적이 지치기를 기다린다', w: '좁은 입구에서는 포를 쏠 수 있는 배가 몇 척뿐이고, 적의 지원군이 올 수 있습니다. 화력의 우위를 살릴 다른 방법을 찾으십시오.' },
      { t: '일부 전선으로 유인해 넓은 바다에서 싸운다', ok: 1, w: '그렇습니다. 이순신은 조정에 올린 장계에서 견내량은 좁고 암초가 많아 판옥전선이 싸우기 어렵고, 적이 뭍으로 오를 수 있다는 취지로 유인한 까닭을 설명했습니다.' }], '유인대 출동', lure, pic('scout', '좁은 물길에 일본 함대가 빽빽이 정박한 모습을 그린 삽화'), 'place');
  }
  function lure() {
    snd.music('chase');
    S.start('lure'); sel = 'D'; follow = true; hud();
    info('배를 직접 몰아 적을 끌어내십시오', `<p>노란 표시가 있는 배가 내 배입니다. 나머지 5척은 따라옵니다.</p><div class="how" style="margin-top:12px"><div>${rows('D')}</div></div><p style="margin-top:12px">북쪽 적을 포격해 화나게 한 뒤, 간격 <b>12~26</b>을 지키며 남쪽 노란 원까지 물러나십시오.</p>`, '출항', null, pic('lure', '판옥선 유인대가 물러나고 일본 함대가 뒤쫓는 삽화'), 'lure');
  }
  function formation() {
    mode = 'play'; snd.music('chase'); follow = true; camTo(0, 30, 100, 0, .85); aim = null; hud();
    decide('form', '적이 바다로 나왔습니다. 어떤 진형을 펼치겠습니까?', `<p>적은 길게 늘어서 추격해 옵니다. 우리 본대는 한산도 앞바다에 대기하고 있습니다.</p>`, [
      { t: '장사진: 한 줄로 길게 늘어선다', w: '이동하기에는 좋지만, 이 상황에서는 적을 한쪽에서만 상대하게 되어 화력을 집중하기 어렵습니다.' },
      { t: '학익진: 날개처럼 펼쳐 적을 감싼다', ok: 1, w: '맞습니다. 여러 방향에서 적 선봉에 포격을 집중할 수 있습니다. 이제 <b>언제</b> 펼칠지가 중요합니다. 이르면 후미가 달아나고, 늦으면 중군이 돌파당합니다.' },
      { t: '어린진: 한데 뭉쳐 돌파한다', w: '적이 바라는 접근전이 됩니다. 일본 수군은 배에 올라타 싸우는 데 능했으므로, 거리를 두고 포로 싸우는 편이 유리합니다.' }], '신호를 준비한다', () => { say('배를 몰아 적을 더 끌어들이다가 깃발 신호를 올리십시오. 60척 이상이 목표입니다.'); hud(); }, pic('lure', '일본 함대가 물길을 빠져나와 뒤쫓는 삽화'), 'form', pic('wing', '판옥선들이 날개처럼 둥글게 펼쳐 적 함대를 감싼 학익진 삽화'));
  }

  // ── 조작 ──
  const SHIP = { D: '유인대 선두선', F: '대장선', T: '거북선' }, KEYS = ['F', 'L', 'C', 'R', 'T'], keys = new Set(), joy = { x: 0, y: 0 }; let run = false;
  const drawing = () => !S.training && !S.rout && S.phase === 'battle' && !(S.squads.L.drawn && S.squads.R.drawn) && S.pt < 9;
  const far = () => say('사거리 밖입니다. 흰 원 안쪽을 겨누거나 더 다가가십시오.');
  function fire() { audio(); if (S.grap) return S.cut(); if (!aim) return; if (SHIP[sel]) { if (S.fireAt(aim.x, aim.z) === 'far') { hold = false; far(); } } else { const f = S.focus(sel, aim.x, aim.z); if (f === 'far') say('이 부대의 사거리 밖입니다. 노란 고리나 더 가까운 적을 누르십시오.'); else if (f && guided() && !(S.rout && nextChase())) { tip = pickTip(); if (tip && tip.k !== sel) select(tip.k); } } } // 쏘고 나면 준비된 다음 부대로 넘어간다
  function signal() { audio(); if (S.phase === 'deploy') S.signal(); }
  function signalled() { snd.music('battle'); if (!S.training) snd.say('wing'); select('L'); say('시간이 느려졌습니다. 적의 왼쪽 바다에 선을 그어 좌익을 펼치십시오.', 'alert'); }
  function select(k) {
    if (S.phase !== 'battle') return; if (SHIP[k]) { if (!S.board(k)) return; } else S.unboard();
    const was = !!SHIP[sel]; sel = k; aim = path = null; hold = want = false; follow = true; const tall = innerWidth < innerHeight ? 1.45 : 1; if (SHIP[k] && !was || !SHIP[k] && was || S.pt < .1) { V.C.d = (SHIP[k] ? 72 : 108) * tall; V.C.pitch = SHIP[k] ? .72 : .85; } hud();
  }
  function drawn() { // 선을 다 그었다
    let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    if (len < 8) { aim = path[path.length - 1]; path = null; fire(); return; }
    const first = !S.training && !(S.squads.L.drawn && S.squads.R.drawn); S.line(sel, path); path = null; drum(1);
    if (S.rout && !S.training && !hard) { const n = nextChase(), M = { R: '이번에는 우익으로 북동쪽을 막으십시오.', C: '중군을 적 바로 뒤로 보내십시오. 노란 점에 가로로 그으면 됩니다.', T: '이제 거북선을 몰고 적을 들이받으십시오.' }; if (n && n !== sel) { select(n); say(M[n] || '좌익으로 북서쪽을 막으십시오.', 'alert'); } }
    else if (first) { if (!S.squads.L.drawn) select('L'); else if (!S.squads.R.drawn) { select('R'); say('이제 적의 오른쪽 바다에 선을 그어 우익을 펼치십시오.', 'alert'); } else { select('F'); say('날개가 펼쳐집니다! 왼쪽 위 안내판을 따라 부대마다 집중 포격하십시오.', 'alert'); if (!hard && !briefed) brief(); } }
  }
  // ── 추격: 적이 달아나기 시작하면 순서대로 안내한다 ──
  const ORDER = ['L', 'R', 'C', 'T'], CLINE = () => clamp((S.ec?.z ?? 40) + 17, -12, 84);
  const chased = k => k === 'T' ? !!S.rammed : !!S.squads[k].block, nextChase = () => ORDER.find(k => !chased(k) && S.squads[k].units.some(u => u.st === 'ok'));
  const chasing = () => S.phase === 'battle' && S.rout && !S.training && S.t - S.routT < 7 && !(chased('L') && chased('R'));
  function chaseGuide(k) { if (k === 'L' || k === 'R') { const s = k === 'L' ? -1 : 1; return [[34, -13], [28, -16], [22, -19], [16, -21], [10, -23], [3, -25]].map(([x, z]) => ({ x: x * s, z })); } if (k === 'C') { const z = CLINE(); return [-27, -18, -9, 0, 9, 18, 27].map(x => ({ x, z })); } return []; }
  function routed() { drum(5); snd.music('battle'); if (hard) snd.say('rout'); hold = want = false; path = null; if (hard) return say('적이 견내량으로 달아납니다! 좌익과 우익으로 북쪽 입구를 막으십시오.', 'alert'); select('L'); info('적이 달아납니다!', CHASE(), '추격 시작', () => say('노란 점을 따라 선을 그어 좌익으로 입구를 막으십시오.', 'alert'), pic('rout', '거북선과 판옥선이 달아나는 적선을 뒤쫓는 삽화'), 'rout'); $('card').classList.add('wide'); }
  function chaseCoach() {
    const on = S.phase === 'battle' && S.rout && !S.training && !hard; $('hud').classList.toggle('chase', on); if (!on) return false; const n = nextChase(), W = { L: '좌익: 북서쪽에 선 긋기', R: '우익: 북동쪽에 선 긋기', C: '중군: 적 뒤에 가로선 긋기', T: '거북선: 달려가 들이받기' };
    $('coach').hidden = false; const h = n ? `<p class="now">${ORDER.indexOf(n) + 1}/4 ${W[n]}</p>` : '<p class="now">좋습니다. 부대마다 적을 눌러 집중 포격하십시오.</p>'; if ($('coach').innerHTML !== h) $('coach').innerHTML = h;
    document.querySelectorAll('.hint').forEach(e => e.dataset.q !== n && e.classList.remove('hint')); if (n && n !== sel) document.querySelector(`[data-q=${n}]`)?.classList.add('hint'); else document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); return true;
  }
  // ── 포격전 길잡이(기본 난이도): 지금 할 일을 하나씩 알려 준다 ──
  let tip = null, tipT = 0, briefed = false;
  const guided = () => !hard && !S.training && S.phase === 'battle' && !S.result && !drawing() && S.pt > 3;
  const TKEY = k => touch ? `<b>${SHIP[k] || NAMES[k]}</b> 버튼` : `${K(KEYS.indexOf(k) + 1)} (${SHIP[k] || NAMES[k]})`;
  function pickTip() { // 쏠 준비가 된 부대 가운데 표적이 가장 좋은 곳
    const c = ['L', 'C', 'R'].filter(k => !(S.squads[k].cd > 0)).map(k => ({ k, at: S.best(k) })).filter(o => o.at); if (!c.length) return null;
    return c.find(o => o.k === sel) || c.find(o => tip && o.k === tip.k) || c.reduce((a, o) => o.at.n > a.at.n ? o : a);
  }
  function battleCoach() {
    const now = performance.now(); if (now - tipT > 200) { tipT = now; tip = guided() ? pickTip() : null; if ($('keys').hidden !== (guided() || !tips) && !S.rout) keyPanel(); }
    if (S.rout && !hard && nextChase() && !(S.t - S.routT > 30)) return chaseCoach();
    $('hud').classList.toggle('chase', S.rout && !hard && !S.training); if (!guided()) return false;
    let h, on = null; const F = S.flag, cd = Math.min(...['L', 'C', 'R'].map(k => S.squads[k].cd || 0)); // cd: 가장 먼저 장전될 부대의 남은 시간
    if (F.st === 'ok' && F.hp < F.max * .35 && S.live('E').some(e => Math.hypot(e.x - F.x, e.z - F.z) < 12)) { h = `<p class="now">대장선이 위험합니다</p><p>${sel === 'F' ? '적이 없는 남쪽으로 전력 노젓기로 빠져나오십시오.' : TKEY('F') + '을 골라 남쪽으로 빼내십시오.'}</p>`; on = 'F'; }
    else if (tip && tip.k === sel) h = `<p class="now">${NAMES[sel]} 집중 포격!</p><p>바다의 <b>노란 고리</b>를 ${touch ? '짧게 누르십시오' : '짧게 클릭하십시오'}.</p>`;
    else if (tip) { h = `<p class="now">${NAMES[tip.k]} 포 준비 완료</p><p>${TKEY(tip.k)}를 누르고 노란 고리를 쏘십시오.</p>`.replace('버튼를', '버튼을').replace(')를', ')을'); on = tip.k; }
    else if (cd > 0) h = `<p class="now">세 부대가 장전 중입니다</p><p>${SHIP[sel] ? '그동안 적 가까이 뜨는 노란 고리를 직접 쏘십시오.' : `그동안 ${touch ? '<b>대장선</b>' : K('1') + ' 대장선'}으로 직접 쏘아도 좋습니다.`}</p>`;
    else h = `<p class="now">적이 부대의 사거리 밖에 있습니다</p><p>${S.rout ? '중군을 골라 적의 바로 뒤에 가로선을 긋고 따라붙으십시오.' : '포위망 안으로 들어올 때까지 자리를 지키십시오.'}</p>`;
    $('coach').hidden = false; if ($('coach').dataset.h !== h) { $('coach').dataset.h = h; $('coach').innerHTML = h; }
    document.querySelectorAll('.hint').forEach(e => e.dataset.q !== on && e.classList.remove('hint')); if (on && on !== sel) document.querySelector(`[data-q=${on}]`)?.classList.add('hint'); return true;
  }
  function brief() { briefed = true; info('포격전에서 이기는 법', `<ol><li><b>부대를 번갈아 집중 포격</b>하는 것이 점수에 가장 큽니다. ${touch ? '좌익, 중군, 우익 버튼' : `${K('2')} 좌익, ${K('3')} 중군, ${K('4')} 우익`}을 차례로 고르고, 노란 고리를 한 번씩 ${touch ? '누르십시오' : '클릭하십시오'}. 쏘고 나면 다음 부대로 자동으로 넘어갑니다.</li><li style="margin-top:8px"><b>날개와 중군은 자리를 지킵니다.</b> 물러나면 포위가 풀리고 반격이 거세집니다.</li><li style="margin-top:8px"><b>세 부대가 장전하는 동안</b> ${touch ? '대장선 버튼' : K('1') + ' 대장선'}으로 직접 쏘십시오.</li></ol><p style="margin-top:12px">화면 왼쪽 위 안내판이 지금 할 일을 계속 알려 줍니다.</p>`, '포격 시작', null, pic('wing', '학익진으로 적 함대를 감싼 삽화')); }
  const GUIDE = [[20, 74], [32, 67], [40, 57], [45, 45], [45, 33], [41, 21], [35, 10]];
  function dots() {
    const o = []; if (S.training && mem.guide && !S.squads.L.drawn) for (const g of GUIDE) o.push({ x: -g[0], z: g[1], c: '#ffd23c' }); if (!hard && S.rout && !S.training && !path) { if (!SHIP[sel] && (!S.squads[sel].block || (sel === 'C' && S.squads.C.dz - CLINE() > 14))) for (const g of chaseGuide(sel)) o.push({ ...g, c: '#ffd23c' }); } else if (!hard && S.phase === 'battle' && drawing()) for (const [k, s] of [['L', -1], ['R', 1]]) if (!S.squads[k].drawn) for (const g of GUIDE) o.push({ x: g[0] * s, z: g[1], c: k === sel ? '#ffd23c' : '#8fb5b0' });
    if (path) for (const p of path) o.push({ ...p, c: '#ffffff' }); else if (!SHIP[sel] && S.squads[sel]?.line) for (const p of S.squads[sel].line) o.push({ ...p, c: '#ffffff' }); return o;
  }
  function leadMark() { // 기본 난이도: 조준점 가까운 적의 예상 위치
    if (tip && tip.k === sel && guided()) return tip.at;
    if (!hard && sel === 'T' && S.rout && S.pilot) { const u = S.pilot; let e = null, d = 1e9; for (const x of S.live('E')) { const q = Math.hypot(x.x - u.x, x.z - u.z); if (q < d) { d = q; e = x; } } if (e) { const T = Math.min(4, d / 5.5); return { x: e.x + Math.sin(e.h) * e.v * T, z: e.z + Math.cos(e.h) * e.v * T }; } }
    if (hard || !aim || !S.pilot || !SHIP[sel]) return null; let b = null, d = 11; for (const e of S.live('E')) { const q = Math.hypot(e.x - aim.x, e.z - aim.z); if (q < d) { d = q; b = e; } }
    if (!b) return null; const T = S.flight(Math.hypot(b.x - S.pilot.x, b.z - S.pilot.z)); return { x: b.x + Math.sin(b.h) * b.v * T, z: b.z + Math.cos(b.h) * b.v * T };
  }
  function steerInput() {
    const has = (...k) => k.some(x => keys.has(x)); let r = joy.x + (has('d', 'arrowright') ? 1 : 0) - (has('a', 'arrowleft') ? 1 : 0), d = joy.y + (has('s', 'arrowdown') ? 1 : 0) - (has('w', 'arrowup') ? 1 : 0);
    const l = Math.hypot(r, d); if (l > 1) { r /= l; d /= l; } if (l > .1) follow = true; const c = Math.cos(V.C.yaw), s = Math.sin(V.C.yaw); S.input = { x: r * c + d * s, z: d * c - r * s, run: run || has('shift') };
  }
  function drop() { keys.clear(); run = hold = want = false; path = null; joy.x = joy.y = 0; $('joy').firstElementChild.style.transform = ''; }
  function hud() {
    const p = S.phase, [n, , i] = PH[p]; $('ph').textContent = n; $('steps').innerHTML = [0, 1, 2, 3, 4].map(j => `<i class="${j < i ? 'on' : ''}"></i>`).join('');
    const ship = !!SHIP[sel] && p !== 'scout'; $('joy').style.visibility = ship ? '' : 'hidden'; $('ship').hidden = !ship;
    $('squads').innerHTML = p === 'battle' ? KEYS.map((k, i) => `<button data-q="${k}" aria-pressed="${sel === k}">${i + 1} ${SHIP[k] || NAMES[k]}<small></small></button>`).join('') : '';
    $('acts').innerHTML = (ship ? '<button id="run">전력 노젓기</button>' : '') + (p === 'deploy' ? '<button class="go" id="flag">깃발 신호: 학익진</button>' : '') + (!ship && p === 'battle' ? '<button disabled id="foc">집중 포격 장전<i></i></button>' : '');
    $('gauges').innerHTML = p === 'lure' ? `<div class="g"><div>적과의 간격<b id="g1"></b></div><div class="bar"><u style="left:20%;width:23.4%"></u><s id="b1"></s></div></div><div class="g"><div>적의 추격 의지<b id="g2"></b></div><div class="bar"><i id="b2"></i></div></div>`
      : p === 'deploy' ? `<div class="g"><div>넓은 바다로 나온 적<b id="g1"></b></div><div class="bar"><i id="b1"></i></div></div>`
      : p === 'battle' ? `<div class="g"><div>포위 완성도<b id="g1"></b></div><div class="bar"><i id="b1"></i></div></div><div class="g"><div>적의 사기<b id="g2"></b></div><div class="bar"><i id="b2" style="background:#ff7a62"></i></div></div><div class="g"><div>격파·나포<b id="g3"></b></div><div>달아난 적<b id="g4"></b></div></div><div class="g"><div>지금 점수<b id="g5"></b></div></div>` : '';
    $('gauges').hidden = p === 'scout' || !!S.training; keyPanel(); coach();
  }
  const set = (i, t) => { const e = $(i); if (e && e.textContent !== t) e.textContent = t; }, wid = (i, v, k = 'width') => { const e = $(i); if (e) e.style[k] = clamp(v, 0, 100) + '%'; };
  function tick() {
    const p = S.phase, k = S.stats.sunk + S.stats.captured; let o = PH[p][1];
    if (p === 'lure') { o = !S.awake ? '배를 북쪽으로 몰아 적 함대를 포격하십시오.' : '간격을 지키며 남쪽 노란 원까지 배를 모십시오.'; set('g1', S.awake ? S.gap.toFixed(0) : '추격 전'); wid('b1', S.gap / 60 * 100, 'left'); set('g2', S.awake ? S.anger.toFixed(0) : '추격 전'); wid('b2', S.awake ? S.anger : 0); }
    if (p === 'deploy') { o = '적을 더 끌어들이다가 알맞은 때에 깃발 신호를 올리십시오.'; set('g1', `${S.inside} / 73척`); wid('b1', S.inside / .73); }
    if (p === 'battle') { o = drawing() ? '바다에 선을 그어 좌익과 우익을 펼치십시오.' : S.rout ? { L: '입구 왼쪽에 선을 긋고, 지나가는 적을 눌러 집중 포격하십시오.', R: '입구 오른쪽에 선을 긋고, 지나가는 적을 눌러 집중 포격하십시오.', C: '적 바로 뒤에 가로선을 긋고, 멀어지면 더 북쪽에 다시 그으십시오.', F: '적을 따라 북쪽으로 배를 몰며 앞쪽을 겨누어 쏘십시오.', T: '노란 고리로 달려가 적선을 들이받으십시오.' }[sel] : SHIP[sel] ? sel === 'T' ? '전력 노젓기로 적선을 들이받으십시오.' : '배를 몰며 적의 앞쪽을 겨누어 쏘십시오.' : '선을 그으면 부대가 이동하고, 적을 짧게 누르면 집중 포격합니다.'; set('g1', Math.round(S.cover * 100) + '%'); wid('b1', S.cover * 100); set('g2', String(Math.round(S.moraleNow ?? 100))); wid('b2', S.moraleNow ?? 100); set('g3', k + '척'); set('g4', S.stats.escaped + '척'); }
    if (!S.training && $('obj').textContent !== o) $('obj').textContent = o;
    $('squads').querySelectorAll('button').forEach(b => { const k = b.dataset.q, us = k === 'F' ? [S.flag] : S.squads[k].units, a = us.filter(u => u.st === 'ok'), hp = us.length ? a.reduce((s, u) => s + u.hp / u.max, 0) / us.length : 0, t = SHIP[k] ? `직접 조종 · ${Math.round(hp * 100)}%` : `${a.length}척 · 전력 ${Math.round(hp * 100)}%`, e = b.lastElementChild; if (e.textContent !== t) e.textContent = t; b.disabled = !a.length; });
    if (S.rout && !S.training) { if (sel === 'T' && S.pilot && S.running && S.live('E').some(e => Math.hypot(e.x - S.pilot.x, e.z - S.pilot.z) < 4.6)) S.rammed = true; }
    if (p === 'battle' && !S.training) { if (!battleCoach() && !$('coach').hidden) { $('coach').hidden = true; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); } const P = Sim.now(S, Object.keys(tries).length, Object.values(tries).filter(v => !v).length); set('g5', `${P.total}점${P.next ? ` (${P.next.grade}까지 ${P.next.need})` : ' (S)'}`); }
    if (S.pilot) { wid('s1', 100 - S.gun / (S.gunMax || 2.3) * 100); wid('s2', S.stamina * 100); $('s2').style.background = S.tired ? 'var(--red)' : 'var(--jade)'; wid('s3', S.pilot.hp / S.pilot.max * 100); }
    const f = $('foc'), q = S.squads[sel]; if (f && q) { const c = (q.cd || 0) / (q.cdMax || 1); f.firstElementChild.style.transform = `scaleX(${c})`; const t = c > 0 ? '집중 포격 장전 중' : '집중 포격 준비됨'; if (f.firstChild.data !== t) f.firstChild.data = t; }
    $('rope').hidden = !S.grap; if (S.grap) wid('r1', S.grap.n / S.grap.need * 100);
  }
  const toSea = () => cv.focus({ preventScroll: true });
  $('squads').onclick = e => { const b = e.target.closest('button'); if (b) { select(b.dataset.q); toSea(); } };
  $('acts').onclick = e => { if (e.target.closest('#flag')) { signal(); toSea(); } };
  $('acts').onpointerdown = e => { if (e.target.closest('#run')) { run = true; e.preventDefault(); } }; for (const n of ['pointerup', 'pointercancel']) ctx.on(n, () => run = false); ctx.on('blur', drop);
  $('cut').onclick = () => { if (!paused) S.cut(); }; $('sea').oncontextmenu = e => e.preventDefault();
  { const j = $('joy'), k = j.firstElementChild; let id = null; const mv = e => { if (e.pointerId !== id) return; const r = j.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; k.style.transform = `translate(${x * R * .7}px,${y * R * .7}px)`; };
    j.onpointerdown = e => { audio(); id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = mv; j.onpointerup = j.onpointercancel = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; k.style.transform = ''; }; }
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '계속' : '멈춤'; };
  $('fast').onclick = () => { rate = rate === 1 ? 2 : 1; $('fast').textContent = rate + '배속'; $('fast').setAttribute('aria-pressed', rate === 2); };
  $('follow').onclick = () => { follow = true; V.C.yaw = 0; };
  const sndLabel = () => { $('snd').textContent = ['소리: 꺼짐', '소리: 음악 끔', '소리: 켜짐'][snd.mode]; };
  $('snd').onclick = () => { snd.setMode((snd.mode + 2) % 3); sndLabel(); }; sndLabel();
  // ── 조작 안내: 키보드와 터치에 맞춰 같은 내용을 보여 준다 ──
  let touch = matchMedia('(pointer:coarse)').matches; const K = (...k) => k.map(x => `<kbd>${x}</kbd>`).join('');
  ctx.on('pointerdown', e => { const t = e.pointerType !== 'mouse'; if (t !== touch) { touch = t; keyPanel(); coach(); } }, true);
  const HOW = () => touch ? { move: '왼쪽 아래 조종간 끌기', run: '전력 노젓기 버튼 누르고 있기', fire: '쏠 곳 누르기', ram: '전력 노젓기로 부딪히기', line: '바다에 선 긋기', focus: '적을 짧게 누르기', flag: '깃발 신호 버튼', pick: '아래쪽 이름 버튼', cut: '빨간 상자의 버튼 연타', view: '두 손가락으로 끌기', zoom: '두 손가락 벌리기', }
    : { move: K('W', 'A', 'S', 'D') + ' 또는 ' + K('방향키'), run: K('Shift') + ' 누르고 있기', fire: '바다 클릭 또는 ' + K('Space'), ram: K('Shift') + ' 누르고 부딪히기', line: '왼쪽 버튼으로 바다에 선 긋기', focus: '적을 짧게 클릭', flag: K('G'), pick: K('1') + ' ~ ' + K('5'), cut: K('Space') + ' 연타', view: '오른쪽 버튼으로 끌기', zoom: '마우스 휠' };
  const LABEL = { move: '배 몰기', run: '전력 노젓기', fire: '조준 포격', ram: '들이받기', line: '부대 이동', focus: '집중 포격', flag: '깃발 신호', pick: '배·부대 선택', cut: '밧줄 끊기', view: '시점 이동', zoom: '확대·축소' };
  const USE = { D: ['move', 'run', 'fire'], F: ['move', 'run', 'fire', 'pick'], T: ['move', 'ram', 'fire', 'pick'], S: ['line', 'focus', 'pick'] };
  function rows(k, list) { const h = HOW(); return (list || USE[k]).map(a => `<div><span>${LABEL[a]}</span><span>${h[a]}</span></div>`).join(''); }
  // 작전도: 배가 설 자리와 움직일 방향을 위에서 본 그림
  const planMap = chase => { const ship = (x, y, c, r = 0) => `<path d="M0-7 4 0 3 7H-3L-4 0Z" fill="${c}" transform="translate(${x} ${y}) rotate(${r})"/>`, T = (x, y, t, c = '#fff') => `<text x="${x}" y="${y}" fill="${c}" font-size="13" font-weight="700" text-anchor="middle">${t}</text>`, Y = '#ffd23c', E = '#ff8a70', line = d => `<path d="${d}" fill="none" stroke="${Y}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/>`, arr = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" marker-end="url(#a${c.slice(1)})"/>`;
    return `<svg viewBox="0 0 230 270" role="img" aria-label="${chase ? '추격 작전도: 좌익과 우익이 북쪽 입구를 막고, 중군과 거북선이 남쪽에서 쫓는다' : '학익진 작전도: 좌익과 우익이 적의 양옆을 감싸고 중군이 남쪽을 막는다'}"><defs>${[Y, E].map(c => `<marker id="a${c.slice(1)}" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 8 4 0 8Z" fill="${c}"/></marker>`).join('')}</defs><rect width="230" height="270" fill="#12606b"/><path d="M0 0H96V34Q92 62 20 78L0 90ZM230 0H134V34Q138 62 210 78L230 90Z" fill="#4d8a4c"/>${T(115, 20, '견내량')}` + (chase
      ? `${line('M28 100 Q70 98 108 84')}${line('M202 100 Q160 98 122 84')}${T(48, 124, '좌익')}${T(182, 124, '우익')}${[[92, 142], [115, 134], [138, 142], [104, 162], [127, 162]].map(p => ship(...p, E)).join('')}${arr('M115 122V100', E)}${line('M62 212H168')}${T(48, 236, '중군')}${arr('M88 204V184', Y)}${arr('M142 204V184', Y)}${ship(115, 226, '#7fe0c8')}${arr('M115 214V180', Y)}${T(115, 254, '거북선', '#7fe0c8')}`
      : `${line('M74 214 Q30 186 28 118')}${line('M156 214 Q200 186 202 118')}${T(28, 104, '좌익')}${T(202, 104, '우익')}${[[98, 128], [115, 116], [132, 128], [98, 152], [115, 146], [132, 152]].map(p => ship(...p, E, 180)).join('')}${arr('M115 164V186', E)}${line('M88 226H142')}${T(115, 250, '중군')}`) + '</svg>'; };
  const CHASE = () => `<div class="plan">${planMap(true)}<ol><li><b>좌익:</b> 적의 <b>북서쪽</b>에 선을 긋습니다. 왼쪽 해안에서 물길 입구까지 이으십시오.</li><li><b>우익:</b> 적의 <b>북동쪽</b>에 같은 모양으로 그어 입구를 닫습니다.</li><li><b>중군:</b> 적의 <b>바로 뒤(남쪽)</b>에 가로로 긋습니다. 적이 멀어지면 더 북쪽에 다시 그으며 따라갑니다.</li><li><b>거북선:</b> 직접 몰고 뒤에서 들이받습니다. 적의 꽁무니가 아니라 <b>가는 길 앞</b>으로 모십시오.</li></ol></div><p style="margin-top:10px">선을 그은 뒤에는 그 부대로 적을 짧게 눌러 집중 포격하십시오.</p>`;
  let tips = true;
  function keyPanel() { const p = S.phase, on = tips && !guided() && !S.training && !(S.rout && !hard && nextChase() && !SHIP[sel]) && mode === 'play' && p !== 'scout' && sel; $('keys').hidden = !on; if (on) $('keys').innerHTML = rows(0, [...(p === 'deploy' ? ['flag'] : []), ...(SHIP[sel] ? USE[sel] : USE.S)]); }
  $('tip').onclick = () => { tips = !tips; $('tip').textContent = tips ? '안내판 끔' : '안내판 켬'; $('tip').setAttribute('aria-pressed', tips); keyPanel(); };
  $('help').onclick = () => { if (open()) return; info('조작법', `<div class="how"><div><h3>배를 직접 몰 때</h3>${rows(0, ['move', 'run', 'fire', 'cut'])}</div><div><h3>부대를 지휘할 때</h3>${rows(0, ['pick', 'line', 'focus', 'flag'])}</div><div><h3>화면</h3>${rows(0, ['view', 'zoom'])}<div><span>시점 복귀</span><span>${touch ? '시점 복귀 버튼' : K('F')}</span></div>${touch ? '' : `<div><span>회전</span><span>${K('Q', 'E')}</span></div><div><span>멈춤</span><span>${K('P')}</span></div>`}</div><div><h3>잘 싸우는 요령</h3><ul style="font-size:15px"><li>흰 원 안이 사거리입니다. 조준 표시가 빨가면 닿지 않습니다.</li><li>움직이는 적은 앞쪽을 겨눕니다. 기본 난이도에서는 노란 고리를 쏘면 됩니다.</li><li>옆구리를 적에게 돌리면 5발, 앞뒤로는 2발을 쏩니다.</li><li><b>좌익, 중군, 우익을 번갈아 집중 포격</b>하는 것이 전과에 가장 큽니다.</li><li>격군 체력이 바닥나면 잠시 전력 노젓기를 쓸 수 없습니다.</li></ul></div></div><h3 style="font-size:24px;margin-top:22px">선 긋기 1: 학익진으로 감싸기</h3><div class="plan">${planMap(false)}<ol><li><b>좌익</b>을 고르고 적의 왼쪽을 따라 활처럼 휜 선을 긋습니다.</li><li><b>우익</b>을 고르고 오른쪽에 똑같이 긋습니다.</li><li><b>중군</b>은 남쪽에서 적을 막습니다. 적이 달라붙으면 물러나지 말고 그 앞을 집중 포격하십시오.</li><li>선이 짧으면 배가 여러 줄로 겹치고, 길면 한 줄로 넓게 펼쳐집니다.</li></ol></div><h3 style="font-size:24px;margin-top:22px">선 긋기 2: 달아나는 적 막기</h3>${CHASE()}`, '돌아가기'); $('card').classList.add('wide'); };

  // ── 조작 훈련 ──
  let step = -1, stepT = 0, doneT = 0, mem = {};
  const near = (dx, dz, o) => { const u = S.pilot || S.flag; return S.target(clamp(u.x + dx, -40, 40), clamp(u.z + dz, 8, 90), o); };
  const LESSON = [
    { t: '배 몰기', how: ['move'], d: () => '노란 표시가 있는 배가 내 배입니다. 노란 원까지 가십시오.', hint: '#joy', in: () => { mem.goal = { x: 12, z: 42, s: .3 }; }, ok: () => S.pilot && Math.hypot(S.pilot.x - 12, S.pilot.z - 42) < 5.5 },
    { t: '전력 노젓기', how: ['move', 'run'], d: () => '배를 몰면서 2초 동안 빠르게 달리십시오. 격군 체력이 줄어드는 것도 확인하십시오.', hint: '#run', in: () => { mem.n = 0; }, ok: dt => (mem.n += S.running && S.pilot.v > 2 ? dt : 0) > 2 },
    { t: '조준 포격', how: ['fire'], d: () => '멈춰 있는 표적선을 쏘아 맞히십시오. 흰 원 안이 사거리입니다.', in: () => { near(0, -15); mem.n = S.stats.hits; }, ok: () => S.stats.hits > mem.n },
    { t: '옆구리로 쏘기', how: ['move', 'fire'], d: () => `배를 왼쪽이나 오른쪽으로 몰아 <b>옆구리</b>를 표적선 쪽으로 돌린 뒤 쏘십시오. 2발이 5발로 늘어납니다.`, hint: '#joy', in: () => { near(0, -15); mem.n = S.stats.fired; }, ok: () => { if (S.stats.fired > mem.n) { mem.n = S.stats.fired; if (S.lastGuns === 5) return true; say('방금은 2발만 쏘았습니다. 배를 옆으로 더 돌리십시오.'); } } },
    { t: '움직이는 적 맞히기', how: ['fire'], d: () => `포탄이 날아가는 동안 적도 움직입니다. 적이 <b>가는 방향 앞쪽</b>을 쏘십시오.${hard ? '' : ' 노란 고리가 맞힐 자리입니다.'}`, in: () => { near(0, -15, { patrol: true }); mem.n = S.stats.hits; }, ok: () => S.stats.hits > mem.n },
    { t: '선을 그어 부대 옮기기', how: ['line'], d: () => `좌익을 고르고 ${touch ? '' : '(' + K('2') + ') '}노란 점을 따라 바다에 <b>선을 그으십시오</b>. 배들이 그 선에 늘어섭니다.`, hint: '[data-q=L]', in: () => { S.target(-14, 40); S.squads.L.drawn = false; mem.guide = 1; }, ok: () => S.squads.L.drawn },
    { t: '집중 포격', how: ['focus'], d: () => '부대를 고른 채 표적선을 겨누십시오. 사거리 안의 배가 모두 함께 쏩니다.', hint: '[data-q=L]', in: () => { if (SHIP[sel]) select('L'); }, ok: () => ['L', 'C', 'R'].some(k => S.squads[k].cd > 0) },
    { t: '거북선으로 들이받기', how: ['move', 'ram'], d: () => `거북선을 고르고 ${touch ? '' : '(' + K('5') + ') '}빠르게 달려 표적선을 들이받아 부수십시오.`, hint: '[data-q=T]', in: () => { const t = S.squads.T.units[0]; mem.e = S.target(clamp(t.x - 4, -30, 30), t.z - 24, { hp: 60 }); }, ok: () => mem.e.st !== 'ok' },
    { t: '밧줄 끊기', how: ['cut'], d: () => '적이 갈고리를 걸면 배가 거의 움직이지 못합니다. 빨리 밧줄을 끊으십시오.', in: () => { select('F'); S.hook(); mem.n = S.stats.cut; }, ok: () => { if (S.stats.cut > mem.n) return true; if (!S.grap) { select('F'); S.hook(); } } }];
  function train() {
    snd.hush(); snd.music('title');
    S = Sim.create({ hard }); window.__S = S; window.__V = V; S.train(); sel = 'F'; aim = path = null; hold = false; follow = true; paused = false; acc = 0; rate = 1; $('fast').textContent = '1배속'; $('pause').textContent = '멈춤'; audio(); if (open()) close();
    $('title').hidden = $('rep').hidden = true; $('hud').hidden = false; mode = 'play'; $('msg').hidden = true; camTo(0, 50, innerWidth < innerHeight ? 104 : 74); V.snap(); hud(); go(0); cv.focus({ preventScroll: true });
  }
  function go(i) { step = i; stepT = doneT = 0; mem = {}; if (i >= LESSON.length) return graduate(); LESSON[i].in(); coach(); }
  function coach() {
    const on = S.training && LESSON[step]; if (!on && battleCoach()) return; $('coach').hidden = !on; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); if (!on) return;
    const l = LESSON[step]; $('ph').textContent = l.t; $('obj').textContent = `조작 훈련 ${step + 1} / ${LESSON.length}`;
    $('steps').innerHTML = LESSON.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
    $('coach').innerHTML = doneT ? '<p class="ok">잘했습니다! 다음으로 넘어갑니다.</p>' : `<p>${l.d()}</p><div class="kv">${rows(0, l.how)}</div><div class="row"><button id="skip1">이 단계 넘기기</button><button id="skipall">훈련 마치기</button></div>`;
    if (!doneT) { $('skip1').onclick = () => { go(step + 1); cv.focus({ preventScroll: true }); }; $('skipall').onclick = graduate; if (l.hint) document.querySelector(l.hint)?.classList.add('hint'); }
  }
  function lesson(dt) { if (doneT) { if ((doneT -= dt) <= 0) go(step + 1); return; } stepT += dt; if (LESSON[step]?.ok(dt)) { doneT = 1.3; drum(2); coach(); } }
  const trained = () => { try { return localStorage.getItem('hansando-trained'); } catch { return null; } };
  function graduate() { try { localStorage.setItem('hansando-trained', '1'); } catch { } drop(); S.grap = null; $('rope').hidden = true; info(step >= LESSON.length ? '훈련을 마쳤습니다' : '훈련을 끝냅니다', `<p>전투 중에도 화면의 안내판과 <b>조작법</b> 버튼으로 다시 볼 수 있습니다.</p>`, '실전 작전 시작', () => begin()); $('card').insertAdjacentHTML('beforeend', ' <button id="chasego">추격전 연습</button> <button id="retrain">훈련 다시 하기</button>'); $('chasego').onclick = () => { close(); begin('chase'); }; $('retrain').onclick = train; }
  $('train').onclick = train;
  function launch() { audio(); intro(welcome); }
  function welcome() { if (trained()) return begin();  info('처음이신가요?', '<p>배를 몰고 포를 조준하는 법을 직접 해보며 익힐 수 있습니다. 2~3분쯤 걸리고, 언제든 넘길 수 있습니다.</p>', '조작 훈련부터 하기', train); $('card').insertAdjacentHTML('beforeend', ' <button id="now">바로 작전 시작</button>'); $('now').onclick = () => { close(); begin(); }; }
  $('start').onclick = launch; document.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => { if (b.dataset.skip !== 'chase') return begin(b.dataset.skip); b.textContent = '전장 준비 중'; setTimeout(() => { begin('chase'); b.textContent = '추격전'; }, 40); });
  for (const [id, h] of [['easy', false], ['hard', true]]) $(id).onclick = () => { hard = h; $('easy').setAttribute('aria-pressed', !h); $('hard').setAttribute('aria-pressed', h); $('diffnote').textContent = h ? '어려움: 조준과 배치 도움 표시가 없고, 적의 접근전이 더 강하며 장전이 느립니다.' : '기본: 조준할 곳과 날개를 그릴 자리를 노란 표시로 알려 줍니다.'; };
  // 한글 입력 상태에서도 같은 자리의 키가 작동하도록 글자 대신 자판 위치를 읽는다
  const code = e => { const c = e.code || ''; return c === 'Space' ? ' ' : c.startsWith('Shift') ? 'shift' : c.replace(/^(Key|Digit|Numpad)/, '').toLowerCase(); };
  ctx.on('keydown', e => {
    if (mode !== 'play' || open() || e.ctrlKey || e.metaKey) return; const k = code(e);
    if (k === ' ') { if (e.target.tagName === 'BUTTON' && !S.grap) return; e.preventDefault(); if (!e.repeat && !paused) { if (S.grap) S.cut(); else if (SHIP[sel]) hold = want = true; else fire(); } }
    else if (/^[1-5]$/.test(k)) select(KEYS[k - 1]); else if (k === 'q') V.C.yaw += .2; else if (k === 'e') V.C.yaw -= .2; else if (k === 'p') $('pause').click(); else if (k === 'f') $('follow').click(); else if (k === 'g' && !paused) signal(); else { if (k.startsWith('arrow')) e.preventDefault(); keys.add(k); }
  });
  ctx.on('keyup', e => { keys.delete(code(e)); if (e.code === 'Space') hold = false; });
  const pt = new Map(); let pinch = 0, pan = false;
  const ready = () => mode === 'play' && !open() && !paused && S.phase !== 'scout';
  function shift(dx, dy) { follow = false; const s = V.C.d / cv.clientHeight * .95, c = Math.cos(V.C.yaw), n = Math.sin(V.C.yaw); V.C.x = clamp(V.C.x - (dx * c + dy * n) * s, -95, 95); V.C.z = clamp(V.C.z - (dy * c - dx * n) * s * 1.2, -150, 120); }
  cv.onpointerdown = e => {
    if (mode !== 'play' || open()) return; audio(); cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size > 1) { hold = false; path = null; pinch = 0; return; } pan = e.button > 0; if (pan || !ready()) return;
    if (S.grap) return void S.cut(); const w = V.pick(e.clientX, e.clientY); if (!w) return; if (SHIP[sel]) { aim = w; hold = want = true; } else if (sel) path = [w];
  };
  cv.onpointermove = e => {
    const p = pt.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && ready()) aim = V.pick(e.clientX, e.clientY); return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) V.C.d = clamp(V.C.d * pinch / d, 28, 170); pinch = d; shift(dx / 2, dy / 2); return; }
    if (pan) return shift(dx, dy); const w = V.pick(e.clientX, e.clientY); if (!w) return; aim = w; if (path) { const l = path[path.length - 1]; if (path.length < 90 && Math.hypot(w.x - l.x, w.z - l.z) > 2) path.push(w); }
  };
  cv.onpointerup = e => { if (!pt.delete(e.pointerId)) return; hold = false; if (path) ready() ? drawn() : path = null; };
  cv.onpointercancel = e => { pt.delete(e.pointerId); hold = false; path = null; };
  cv.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'play') V.C.d = clamp(V.C.d * Math.exp(e.deltaY * .001), 28, 170); }, { passive: false });

  // ── 지도 ──
  const mp = $('map'), mg = mp.getContext('2d'), base = document.createElement('canvas'), mx = x => (x + 105) / 210 * 276, mz = z => (z + 150) / 275 * 360; base.width = 276; base.height = 360;
  { const g = base.getContext('2d'); for (let j = 0; j < 180; j++) for (let i = 0; i < 138; i++) { const d = sd(i / 138 * 210 - 105, j / 180 * 275 - 150); g.fillStyle = d < 0 ? (d > -2.5 ? '#e2cd98' : '#4d8a4c') : d < 6 ? '#2f8f90' : '#12606b'; g.fillRect(i * 2, j * 2, 2, 2); } g.font = '21px "Song Myung",serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('견내량', 212, 74); g.fillText('한산도', 238, 296); g.fillText('미륵도', 38, 266); }
  function map() { mg.drawImage(base, 0, 0); for (const u of S.units) { if (u.st !== 'ok') continue; mg.fillStyle = u.side === 'E' ? '#ff5a40' : u.squad === sel ? '#fff' : '#ffd23c'; const r = u.boss || u.flag ? 5 : 3.2; mg.fillRect(mx(u.x) - r, mz(u.z) - r, r * 2, r * 2); } mg.strokeStyle = '#fff'; mg.lineWidth = 2; const w = V.C.d * .9; mg.strokeRect(mx(V.C.x) - w / 2, mz(V.C.z) - w * .32, w, w * .64); }
  mp.onclick = e => { const r = mp.getBoundingClientRect(); follow = false; V.C.x = (e.clientX - r.left) / r.width * 210 - 105; V.C.z = (e.clientY - r.top) / r.height * 275 - 150; };

  const TAGS = [['견내량', 0, 4, -72], ['거제도', 46, 22, -84], ['통영', -46, 22, -84], ['한산도', 86, 24, 62], ['미륵도', -88, 24, 44], ['화도', -44, 14, -8], ['적의 퇴로', 0, 2, -40]]; $('tags').innerHTML = TAGS.map(t => `<span>${t[0]}</span>`).join(''); const tagEl = [...$('tags').children];
  function tags() { TAGS.forEach((t, i) => { const p = V.project(t[1], t[2], t[3]), e = tagEl[i], v = (i < 6 || S.rout) && mode === 'play' && !open() && p.ok && p.x > 10 && p.x < innerWidth - 70 && p.y > 90 && p.y < innerHeight - 130; e.style.display = v ? '' : 'none'; if (v) e.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; }); }

  // ── 작전 보고서 ──
  const QUIZ = [
    ['이순신이 견내량에서 바로 싸우지 않은 가장 큰 까닭은?', ['물길이 좁고 암초가 많아 판옥선이 싸우기 어려워서', '일본 수군이 이미 철수하고 있어서', '명나라 수군을 기다려야 해서'], 0, '장계인 「견내량파왜병장」에 나오는 설명입니다. 적이 뭍으로 달아날 수 있다는 점도 함께 들었습니다.'],
    ['학익진이 포격전에 유리한 까닭은?', ['배를 숨기기 쉬워서', '여러 배의 화력을 한곳에 모을 수 있어서', '노를 젓지 않아도 되어서'], 1, '반원으로 감싸면 많은 배가 동시에 적 선봉을 겨눌 수 있습니다. 적은 일부만 맞설 수 있습니다.'],
    ['한산도 대첩이 전쟁 전체에 미친 영향으로 알맞은 것은?', ['일본군이 곧바로 모두 철수했다', '조선이 한양을 즉시 되찾았다', '일본 수군이 서해로 나아가려는 계획에 큰 타격을 주었다'], 2, '바닷길 보급과 수륙 병진에 타격을 주고 전라도를 지키는 데 기여했습니다. 전쟁은 1598년까지 이어졌습니다.'],
    ['한산도 대첩이 일어나기 직전의 상황으로 알맞은 것은?', ['육지와 바다에서 모두 조선이 이기고 있었다', '육지에서는 밀렸지만 바다에서는 조선 수군이 잇달아 이겼다', '일본군이 이미 부산으로 물러나 있었다'], 1, '한양과 평양이 함락되었지만, 조선 수군은 옥포, 사천, 당포, 당항포에서 이겼습니다. 그래서 일본은 수군 장수들을 바다로 불러들였습니다.'],
    ['한산도 대첩 뒤에 일어난 일을 순서대로 늘어놓은 것은?', ['명량 해전 → 안골포 해전 → 노량 해전', '안골포 해전 → 노량 해전 → 명량 해전', '안골포 해전 → 명량 해전 → 노량 해전'], 2, '안골포 해전은 이틀 뒤인 1592년 7월 10일, 명량 해전은 1597년, 노량 해전은 1598년입니다.', 1], // 이후의 역사를 본 승리자에게만 묻는다
    ['임진왜란 3대 대첩으로 묶이는 것은?', ['한산도 · 진주 · 행주', '한산도 · 명량 · 노량', '옥포 · 사천 · 부산포'], 0, '한산도, 명량, 노량은 이순신의 3대 대첩으로 부르는 묶음입니다.']];
  function record(total) { // 이 기기의 최고 점수(난이도별, 연습 제외)
    if (S.practice) return '연습 기록은 최고 점수에 넣지 않습니다.';
    const k = 'hansando-best-' + (hard ? 'hard' : 'easy'), n = hard ? '어려움' : '기본'; let old = null; try { const v = localStorage.getItem(k); old = v === null ? null : +v; if (old === null || total > old) localStorage.setItem(k, total); } catch { return ''; }
    return old === null ? `${n} 난이도의 첫 기록입니다.` : total > old ? `${n} 난이도 최고 점수를 새로 세웠습니다. (이전 ${old}점)` : `${n} 난이도 최고 점수는 ${old}점입니다.`;
  }
  function report() { // 승리하면 맺는 영상을 먼저 보여 주고 보고서로 넘어간다
    if (!S.result.sample && S.result.ok && !S.practice) { ctx.app.win(1); mode = 'report'; S.phase = 'report'; $('hud').hidden = true; if (open()) close(); snd.music('title'); return film.play('after', debrief); } debrief();
  }
  function debrief() {
    mode = 'report'; S.phase = 'report'; $('hud').hidden = true; if (open()) close(); const r = S.result, s = S.stats, sample = r.sample, won = !sample && r.ok, QZ = QUIZ.filter(q => won || !q[4]), judged = Object.keys(tries).length, first = Object.values(tries).filter(v => !v).length, P = sample ? null : Sim.score(S, judged, first), best = P && record(P.total), A = P && Sim.review(S, judged, first);
    if (sample) snd.music('title'); else if (r.ok) { snd.fanfare(); snd.say('win'); } else { snd.music('title'); snd.say('lose'); }
    const bar = (v, h, t) => `<div class="l ${h ? 'h' : ''}"><i style="width:${v / 73 * 68}%"></i><span>${h ? '실제' : '나'} ${t}</span></div>`;
    const why = sample ? '' : S.flagLost ? '대장선이 침몰해 지휘가 무너졌습니다. 적과 거리를 두고, 갈고리가 걸리면 곧바로 밧줄을 끊으십시오.' : !r.ok ? '아군 전선의 절반 가까이를 잃었습니다. 적이 가까이 붙기 전에 부대를 뒤로 물려 거리를 유지해 보십시오.' : s.auto ? '깃발 신호가 늦어 전열이 흐트러진 채 싸움을 시작했습니다. 적 선봉이 중군에 닿기 전에 신호하십시오.' : S.signalInside < 55 ? `적 ${S.signalInside}척만 나왔을 때 신호해, 나머지가 견내량으로 달아날 틈이 생겼습니다. 60척 이상 들어올 때까지 기다려 보십시오.` : r.cover < .7 ? '신호 시점은 좋았지만 포위가 자주 풀렸습니다. 좌익과 우익을 적의 옆에 붙잡아 두십시오.' : r.kill >= 59 ? '유인, 신호 시점, 포위가 모두 맞아떨어졌습니다.' : '포위는 훌륭했습니다. 부대마다 집중 포격을 쉬지 않고 쓰고, 적이 달아나면 좌익과 우익으로 북쪽 입구를 막고 중군과 거북선으로 뒤쫓아 보십시오.';
    $('rep').innerHTML = `${sample || r.ok ? pic('win', '저녁 바다에 늘어선 조선 함대 삽화') : pic('lose', '돛이 찢긴 판옥선이 빗속에 물러나는 삽화')}<div class="in"><h1>${sample ? '작전 보고서' : r.grade}</h1><p style="margin-top:12px;max-width:42em">${sample ? '전투를 건너뛰어 실제 역사 기록만 표시합니다.' : why}</p>
      ${P ? `<div class="mark"><div class="seal" role="img" aria-label="등급 ${P.grade}"><div><b>${P.grade}</b><span>등급</span></div></div><div><div class="pts">${P.total}<small> / 100점</small></div><p style="font-size:18px;margin-top:6px">${P.title}</p>
        <div class="scale" aria-hidden="true"><i style="width:${P.total}%"></i>${Sim.GRADES.filter(g => g[1]).map(g => `<span style="left:${g[1]}%"><em>${g[0]}</em></span>`).join('')}</div>
        <p>${P.next ? `<b>${P.next.grade}등급까지 ${P.next.need}점</b> 남았습니다.` : '가장 높은 등급입니다.'}</p><p style="font-size:15px;color:var(--soft);margin-top:4px">${best}${P.capped ? ' 패배하면 49점을 넘을 수 없습니다.' : ''}${P.scaled ? ' 건너뛴 단계는 빼고 100점으로 환산했습니다.' : ''}</p></div></div>
      <div class="its">${P.items.map(i => `<div><b>${i.name}</b><div class="bar"><i style="width:${i.got / i.max * 100}%"></i></div><b>${i.got} / ${i.max}</b><small>${i.note}</small></div>`).join('')}</div>
      ${won && !S.practice ? '<div class="unlock"><div><h2>명량 대첩이 열렸습니다</h2><p>5년 뒤, 이순신이 거느린 배는 열세 척뿐입니다. 거센 물살 위에서 적선 133척을 막아 내십시오.</p></div><button class="go" id="next2">명량 대첩 시작</button></div>' : ''}
      ${A.bad.length ? `<h2>${P.total >= 90 ? '더 다듬을 점' : '다음 판에는 이렇게'}</h2><ol class="adv">${A.bad.map(a => `<li><h3>${a.t}</h3><p>${a.d}</p><p class="do">${a.how}</p></li>`).join('')}</ol>` : ''}
      ${A.good.length ? `<h2>잘한 점</h2><ul>${A.good.map(g => `<li>${g}</li>`).join('')}</ul>` : ''}
      <div class="end" style="margin:24px 0 0"><button class="go" id="again2">학익진부터 다시</button><button id="chase2">추격전 연습</button></div>
      <h2>실제 역사와 비교</h2>` : ''}<div class="cmp">${[['격파·나포', r.kill, 59], ['달아난 적선', s.escaped, 14], ['조선 전선 손실', s.lost, 0]].map(([n, a, b]) => `<div class="r"><b>${n}</b>${sample ? '' : bar(a, 0, a + '척')}${bar(b, 1, b + '척')}</div>`).join('')}</div>
      ${sample ? '' : `${S.practice ? '<p style="margin-top:18px">추격전 연습이라 포위전까지의 전과는 자동으로 계산한 값입니다.</p>' : ''}<p style="margin-top:18px">내가 직접 쏘거나 들이받아 잡은 적선은 ${s.mine}척입니다.</p>`}
      ${won ? '<h2>한산도 대첩, 그 뒤</h2><button id="refilm">이후의 역사 영상 다시 보기</button>' : sample ? '' : '<p style="margin-top:18px">전투에서 승리하면 한산도 대첩 이후의 역사를 영상으로 볼 수 있습니다.</p>'}
      <h2>확인 문제 <span id="qn" style="font-size:.7em;color:var(--gold)"></span></h2><div id="qz">${QZ.map((q, i) => `<div class="qz"><p>${q[0]}</p><div>${q[1].map((o, j) => `<button data-q="${i}" data-o="${j}">${o}</button>`).join('')}</div><em hidden>${q[3]}</em></div>`).join('')}</div>
      <h2>함께 토론하기</h2><ol><li>적장 와키자카 야스하루가 추격하지 않았다면, 이순신은 어떤 방법을 택할 수 있었을까요?</li><li>승리에 가장 크게 기여한 것은 지형, 무기, 진형, 지휘 가운데 무엇일까요? 게임 결과와 사료를 근거로 말해 봅시다.</li><li>이 전투의 기록은 조선과 일본에 모두 남아 있습니다. 승자와 패자의 기록은 어떤 점이 다를 수 있을까요?</li></ol>
      <div class="two"><div><h2>역사 기록에 따른 부분</h2><ul><li>날짜와 장소, 적장 와키자카 야스하루</li><li>적선 73척 (대선 36, 중선 24, 소선 13)</li><li>판옥선 5~6척의 유인과 학익진</li><li>격파·나포 59척, 달아난 배 14척</li></ul></div>
      <div><h2>게임을 위해 바꾼 부분</h2><ul><li>한 사람이 배를 몰고 포를 조준하는 방식, 갈고리 끊기</li><li>전투 시간, 배의 속력과 내구도, 섬의 모양과 거리</li><li>전투 중에는 보통 돛을 내리고 노를 저었지만, 배를 알아보기 쉽게 돛을 그렸습니다.</li><li>조선 전선은 거북선 2척을 포함해 56척으로 정했습니다. 자료마다 50여 척 안팎으로 차이가 있습니다.</li><li>학익진의 정확한 모양, 거북선의 구조와 이 전투에서의 활약에는 여러 견해가 있습니다.</li><li>삽화, 음악, 효과음, 해설 음성은 AI로 만들었습니다. 배와 갑옷, 깃발의 세부는 사료가 아니라 상상도입니다.</li></ul></div></div>
      <h2>역사 자료</h2><p class="src">영상의 날짜는 음력입니다. 한산도 대첩은 양력으로 1592년 8월 14일입니다. 병력과 전과의 수는 자료마다 차이가 있고, 일본 수군이 서해로 나아가려 한 구체적인 계획에 대해서는 학계의 견해가 나뉩니다. 지도 위 군대와 함대의 이동 경로, 배의 수와 크기는 이해를 돕기 위해 단순하게 나타냈습니다. 지도 해안선은 오늘날의 지형(Natural Earth)입니다.</p><p class="src">더 읽기(한국민족문화대백과사전): ${[['한산도 대첩', 'E0061676'], ['용인 전투', 'E0039643'], ['행주 대첩', 'E0062859'], ['이순신', 'E0044900']].map(([n, i]) => `<a href="https://encykorea.aks.ac.kr/Article/${i}" target="_blank" rel="noopener">${n}</a>`).join(', ')}</p>
      <div class="end"><button class="go" id="again">다시 도전</button><button id="copy">결과 복사</button><button id="home">처음 화면</button></div><p id="cp" role="status"></p></div>`;
    $('rep').hidden = false; $('rep').scrollTop = 0; ctx.app.extras($('rep').querySelector('.in'));
    $('qz').onclick = e => { const b = e.target.closest('button'); if (!b) return; const q = b.dataset.q; quiz[q] = +b.dataset.o === QZ[q][2]; $('qn').textContent = `${Object.values(quiz).filter(Boolean).length} / ${QZ.length} 정답`; const box = b.closest('.qz'); box.querySelectorAll('button').forEach(x => { x.disabled = true; if (+x.dataset.o === QZ[q][2]) x.className = 'yes'; else if (x === b) x.className = 'no'; }); box.querySelector('em').hidden = false; };
    $('again').onclick = () => begin(); if (P) { $('again2').onclick = () => begin('deploy'); $('chase2').onclick = () => begin('chase'); } $('home').onclick = home; if ($('next2')) $('next2').onclick = () => ctx.app.go(2); if (won) $('refilm').onclick = () => { snd.hush(); film.play('after', () => { }); };
    $('copy').onclick = async () => { const n = Object.keys(quiz).length, t = `한산도 대첩 작전 보고서\n${sample ? '' : `등급: ${P.grade} (${P.total}점 / 100점, ${hard ? '어려움' : '기본'}${S.practice ? ', 추격전 연습' : ''})\n결과: ${r.grade}\n${P.items.map(i => `- ${i.name} ${i.got}/${i.max}`).join('\n')}\n격파·나포 ${r.kill}척 / 달아난 적 ${s.escaped}척 / 아군 손실 ${s.lost}척\n평균 포위 완성도 ${Math.round(r.cover * 100)}%\n직접 포격 명중 ${s.hits}/${s.fired}, 직접 격파·나포 ${s.mine}척\n${judged ? `작전 판단 첫 시도 정답 ${first}/${judged}\n` : ''}`}확인 문제 ${Object.values(quiz).filter(Boolean).length}/${QZ.length} (푼 문제 ${n})`; try { await navigator.clipboard.writeText(t); $('cp').textContent = '복사했습니다. 과제 제출란에 붙여 넣으십시오.'; } catch { $('cp').style.whiteSpace = 'pre-line'; $('cp').textContent = '자동 복사가 막혀 있습니다. 아래 내용을 직접 복사하십시오.\n' + t; } };
  }
  function home() { mode = 'title'; snd.hush(); snd.music('title'); S = Sim.create(); titleScene(); $('rep').hidden = $('hud').hidden = true; $('title').hidden = false; }
  function titleScene() { S.demo = true; S.skipTo('deploy'); S.signal(); for (const k of 'LR') S.order(k, Sim.SLOT[k].x, Sim.SLOT[k].z); for (let i = 0; i < 420; i++) { S.step(1 / 30); } S.ev.length = 0; camTo(-14, 62, 62, .55, .34); V.snap(); }

  // ── 매 프레임 ──
  function events() {
    for (const e of S.ev) {
      if (e.k === 'msg') { if (mode === 'play') say(e.text, e.tone); } else if (V.fx[e.k]) V.fx[e.k](e);
      if (mode !== 'play') continue; const near = clamp(1 - Math.hypot(e.x - V.C.x, e.z - V.C.z) / 130, .12, 1);
      if (e.k === 'shot') { snd.cannon(near); V.shake(.05 * near); } else if (e.k === 'hit') snd.hit(near); else if (e.k === 'splash') snd.splash(near); else if (e.k === 'sink') { snd.sink(near); V.shake(.16 * near); } else if (e.k === 'musket') snd.musket(near); else if (e.k === 'drum' || e.k === 'volley') drum(3); else if (e.k === 'signal') { drum(6); signalled(); } else if (e.k === 'grap') { hold = want = false; path = null; drum(2); } else if (e.k === 'rout') setTimeout(routed, 0); else if (e.k === 'pilot') hud(); else if (e.k === 'arrive') setTimeout(formation, 0);
    } S.ev.length = 0;
  }
  function frame(now) {
    if (ctx.dead) return;
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; const run = (mode === 'title' && !keyArt) || (mode === 'play' && !paused && !open()); let sim = 0;
    if (run) { sim = dt * (mode === 'title' ? .6 : drawing() || chasing() || path ? .28 : rate * (guided() && tip?.k === sel ? .6 : 1)); if (mode === 'play') { steerInput(); if ((hold || want) && S.gun <= 0) { want = false; fire(); } } acc += sim; while (acc >= 1 / 30) { acc -= 1 / 30; S.step(1 / 30); if (S.ev.some(e => e.k === 'arrive')) { acc = 0; break; } } }
    events(); if (run && mode === 'play' && S.training) lesson(dt);
    if (mode === 'title' && (S.result || S.pt > 60)) { S = Sim.create(); titleScene(); }
    if (mode === 'play') {
      if (follow && !open()) { const p = S.phase, tall = innerWidth < innerHeight ? 1.55 : 1; if (p === 'lure') { const q = S.squads.D; Object.assign(V.C, { x: (S.pilot || q).x * .8, z: (S.pilot || q).z - 13 }); if (run && S.pt < 1) { V.C.d = 74 * tall; V.C.pitch = .72; V.C.yaw = 0; } } else if (S.pilot && (p === 'deploy' || SHIP[sel])) { V.C.x = S.pilot.x; V.C.z = S.pilot.z - (p === 'deploy' || S.training ? 20 : 11); } else if (p === 'battle') { const side = S.rout && !hard && nextChase() === sel ? { L: -20, R: 20 }[sel] : 0; V.C.x = side || (guided() && !S.rout && innerWidth > 700 ? -13 : 0); /* 왼쪽 안내판에 좌익이 가리지 않게 비킨다 */ V.C.z = !S.rout ? 46 : sel === 'C' ? clamp(CLINE() - 6, -20, 60) : side ? tall > 1 ? -42 : -31 : -12; } }
      if (open() || paused) { if (keys.size || hold || want || path) drop(); }
      if (S.phase === 'battle' && !S.result && SHIP[sel] && !S.pilot) select(S.board('F') ? 'F' : 'C');
      if (S.fail) { const f = S.fail; S.fail = null; paused = false; info('유인 실패', `<p>${f.why}</p><p>${f.tip}</p>`, '유인 단계 다시 하기', () => { const t = tries; begin('lure'); tries = t; }); S.phase = 'scout'; }
      else if (S.result) report(); else { tick(); map(); }
      if (msgT > 0 && run && (msgT -= dt) <= 0) $('msg').hidden = true;
    }
    { const m = $('mark'), a = mode === 'play' && !open() && !paused && tip && tip.k === sel && guided() && !path && V.project(tip.at.x, .5, tip.at.z); m.hidden = !(a && a.ok); if (!m.hidden) m.style.transform = `translate(${a.x}px,${a.y}px)`; }
    tags(); if (mode === 'play' || mode === 'title' && !keyArt) V.draw(S, { sel: mode === 'play' ? sel : null, ship: mode === 'play' && !!SHIP[sel] && S.phase !== 'scout', aim: mode === 'play' && aim && !path && S.phase !== 'scout' ? { ...aim, r: SHIP[sel] ? 1 : 2, ok: !S.pilot || Math.hypot(aim.x - S.pilot.x, aim.z - S.pilot.z) <= S.reach } : null, lead: mode === 'play' && S.phase !== 'scout' ? leadMark() : null, dots: mode === 'play' ? dots() : null, goal: S.training ? mode === 'play' && mem.goal : S.phase === 'lure', kill: mode === 'play' && !S.training && (S.phase === 'deploy' || S.phase === 'battle'), slots: false }, dt, sim);
    requestAnimationFrame(frame);
  }
  // 명량 대첩: 한산도에서 실제로 이기면 열린다
  titleScene(); $('start').disabled = false; $('start').textContent = '작전 시작';
  // 페이지가 새 버전으로 바뀌어도 하던 단계의 처음으로 돌아간다
  const boot = d => { if (d && d.at) { hard = !!d.hard; $(hard ? 'hard' : 'easy').click(); d.at === 'train' ? train() : begin(d.at); } requestAnimationFrame(frame); };
  ctx.snapshot(() => mode === 'play' ? { at: S.training ? 'train' : S.phase === 'battle' ? 'deploy' : S.phase, hard } : mode === 'report' ? { at: 'report', hard } : {}); boot(data);
};
