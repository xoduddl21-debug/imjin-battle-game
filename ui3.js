// 노량 해전 화면과 조작. 규칙은 sim3.js, 그리기는 scene.js
window.UI3 = function (ctx, data) {
  const $ = i => document.getElementById(i), cv = $('sea'), { NAMES, NET, REAL, DAWN, IDEAL, WIN, clamp, sd } = Sim, on = ctx.on, snd = ctx.snd, audio = snd.start, drum = snd.drum;
  cv.setAttribute('aria-label', '노량 앞바다 전장. 배를 몰고, 바다를 눌러 포와 불화살을 쏩니다.');
  $('title').innerHTML = `<div><p class="date">1598년 음력 11월 18일 밤, 노량</p><h1>노량 해전</h1><p class="lead">7년 전쟁의 마지막 바다 싸움. 갇힌 일본군을 구하러 큰 함대가 몰려온다. 어둠 속에 숨어 기다렸다가, 달아나는 적을 끝까지 쫓아야 한다.</p>
    <div class="row"><button class="go" id="start">작전 시작</button><button id="train">조작 훈련</button><div class="seg" role="group" aria-label="난이도"><button id="easy" aria-pressed="true">기본</button><button id="hard" aria-pressed="false">어려움</button></div></div>
    <p id="diffnote" style="margin-top:8px;font-size:15px;color:var(--soft)"></p>
    <details><summary>수업용: 원하는 단계부터 시작</summary><div class="row" style="margin-top:4px"><button data-skip="lurk">야간 매복</button><button data-skip="night">야간 전투</button><button data-skip="save">진린 구하기</button><button data-skip="seal">관음포 봉쇄</button><button data-skip="last">마지막 추격</button><button data-skip="report">보고서와 퀴즈</button></div></details></div>`;
  let S = Sim.create(), hard = false, mode = 'title', paused = false, rate = 1, sel = 'F', aim = null, hold = false, want = false, path = null, follow = true, msgT = 0, tries = {}, quiz = {}, last = 0, acc = 0, seen = false;
  let V; try { V = makeScene(cv); V.init(); ctx.scene(V); } catch (e) { $('start').textContent = '이 기기에서는 3D를 표시할 수 없습니다'; $('start').disabled = true; throw e; }
  const pic = (n, alt) => `<img class="art" src="assets/o_${n}.webp" alt="${alt}" width="1260" height="540" onerror="this.remove()">`, film = makeFilm(snd);
  let keyArt = false; { const k = new Image(); k.onload = () => { keyArt = true; }; k.src = 'assets/o_key.webp'; }
  for (const n of ['scout', 'lurk', 'save', 'seal', 'drum', 'win']) setTimeout(() => { new Image().src = `assets/o_${n}.webp`; }, 2000);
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
  $('ship').insertAdjacentHTML('beforeend', '<div><b>포탄</b><span class="an" id="s4">대포</span></div>');
  function say(t, tone) { const m = $('msg'); m.textContent = t; m.className = tone || ''; m.hidden = false; msgT = tone ? 7 : 5; }

  // ── 진행 ──
  const PH = { scout: ['작전 회의', '노량으로 오는 적을 어떻게 맞을지 정합니다.', 1], lurk: ['야간 매복', '적이 노란 원 안에 모이면 기습 신호를 올리십시오.', 2], night: ['야간 전투', '뭉친 적은 불화살로, 홀로 있는 큰 배는 대포로 쏘십시오.', 2], save: ['진린 구하기', '금색 지붕의 적 대장선을 쏘아 포위를 푸십시오.', 3], seal: ['관음포 봉쇄', '', 4], last: ['마지막 추격', '만 안으로 나아가 남은 적을 쫓으십시오.', 5], report: ['작전 보고서', '', 5] };
  const bayView = () => S.phase === 'seal' || S.phase === 'last', yaw0 = () => bayView() ? -Math.PI / 2 : 0; // 관음포에서는 만 안쪽이 화면 위로 오게 돌려 본다
  const tall = () => innerWidth < innerHeight ? 1.45 : 1, camTo = (x, z, d, yaw = 0, pitch = .72) => Object.assign(V.C, { x, z, d, yaw, pitch, ox: 0, oy: 0 });
  function begin(at, keep) {
    if (!at && !seen) { audio(); return intro(() => begin()); } const old = tries;
    S = Sim.create({ hard }); window.__S = S; window.__V = V; window.__F = film; tries = keep ? old : {}; quiz = {}; aim = path = null; hold = false; sel = 'F'; follow = true; paused = false; acc = 0; tip = null; $('pause').textContent = '멈춤'; audio();
    $('title').hidden = $('rep').hidden = true; $('hud').hidden = false; mode = 'play'; $('msg').hidden = true; snd.music('chase');
    if (at === 'report') { S.result = { sample: 1 }; return report(); }
    if (at === 'lurk') { camTo(12, -14, 92 * tall()); V.snap(); return lurk(); }
    if (at) { S.skipTo(at); camTo(20, -14, 78 * tall(), yaw0()); V.snap(); hud(); return at === 'save' ? rescue() : at === 'seal' ? gather() : at === 'last' ? chase() : strike(); }
    camTo(4, -40, 88 * tall(), .3, .55); V.snap(); hud(); council();
  }
  const intro = next => { seen = true; snd.music('title'); film.play('rintro', next); };
  function council() {
    decide('place', '구원 함대가 옵니다. 어떻게 하겠습니까?', '<p>순천의 왜성에는 고니시 유키나가의 군대가 갇혀 있습니다. 그런데 사천 쪽에서 이들을 구하려는 일본 함대가 노량의 좁은 물길로 오고 있습니다.</p>', [
      { t: '순천 앞바다에 남아 봉쇄를 계속한다', w: '구원 함대가 도착하면 앞에는 구원 함대, 뒤에는 갇혀 있던 적입니다. 양쪽에서 공격받게 됩니다.' },
      { t: '길을 열어 주고 전쟁이 끝나기를 기다린다', w: '진린은 한때 고니시의 부탁에 마음이 흔들렸습니다. 이순신은 침략한 적을 그냥 보낼 수 없다며 반대했습니다.' },
      { t: '명나라 수군과 함께 노량으로 나아가, 밤에 먼저 친다', ok: 1, w: '그렇습니다. 두 적이 만나기 전에 구원 함대부터 막아야 합니다. 이순신은 진린을 설득해 함께 노량으로 나아갔습니다. 명나라 수군은 왼쪽 죽도 부근, 조선 수군은 오른쪽 관음포 쪽에 자리를 잡았다고 전합니다.' }], '어둠 속에 숨는다', lurk, pic('scout', '겨울 저녁 좁은 물길 너머로 작은 불빛을 단 배들이 다가오고, 가까운 만에 조선과 명나라 배들이 숨어 있는 삽화'), 'rplace');
  }
  function lurk() {
    S.start('lurk'); sel = 'F'; follow = true; camTo(12, -14, 92 * tall()); hud(); snd.music('title');
    info('등불을 끄고 기다리십시오', `<p>일본 함대가 위쪽의 좁은 물길을 줄지어 빠져나옵니다. 붉은 등불이 적입니다.</p><ol style="margin-top:12px"><li>적이 <b>노란 원 안</b>에 들어와 모일 때까지 쏘지 않고 기다립니다.</li><li>포위망 안의 적이 <b>${IDEAL}척</b>을 넘으면 ${touch ? '<b>기습 신호</b> 버튼을 누릅니다' : K('G') + ' 키로 <b>기습 신호</b>를 올립니다'}. 많이 모일수록 효과가 큽니다.</li><li>적에게 너무 다가가거나, 적이 원을 지나치면 들킵니다.</li></ol>`, '매복 시작', null, pic('lurk', '달빛 아래 조선 판옥선들이 섬 그늘에 숨어 지나가는 일본 함대를 기다리는 삽화'), 'rlurk');
  }
  function strike() { drum(6); snd.music('battle'); select('F'); say(S.stats.auto ? S.seen === 'near' ? '적에게 들켰습니다! 바로 싸움이 시작됩니다.' : '적이 포위망을 지나쳤습니다! 바로 싸움이 시작됩니다.' : '기습입니다! 모든 배가 일제히 쏩니다. 적이 놀란 지금 쏘십시오.', 'alert'); hud(); }
  function siege() {
    drop(); decide('call', '진린의 배가 에워싸였습니다. 어떻게 하겠습니까?', '<p>명나라 수군을 이끄는 도독 진린의 배가 앞으로 깊이 나아갔다가 적에게 둘러싸였습니다. 금색 지붕의 적 대장선이 포위를 지휘합니다.</p>', [
      { t: '우리 배를 지키기 위해 그대로 둔다', w: '진린이 쓰러지면 명나라 수군이 흔들리고, 연합 함대의 왼쪽이 무너집니다. 이순신과 진린은 이날 서로 위급할 때 도왔다고 전합니다.' },
      { t: '진린의 배 둘레로 불화살을 쏟아붓는다', w: '배들이 바짝 붙어 있습니다. 불이 진린의 배로 옮겨붙을 수 있습니다. 포위를 지휘하는 배 하나를 정확히 노리는 편이 낫습니다.' },
      { t: '달려가서 적의 대장선부터 친다', ok: 1, w: '그렇습니다. 이순신이 적의 대장선을 공격해 진린의 포위를 풀었다고 전합니다. 지휘하는 배가 무너지면 에워싼 배들도 흩어집니다.' }], '진린에게 간다', () => { S.call(); S.setAmmo('ball'); hud(); rescue(); }, pic('save', '밤바다에서 일본 배에 둘러싸인 명나라 배를 향해 판옥선이 포와 불화살을 쏘며 다가가는 삽화'), 'rcall');
  }
  function rescue() { select('F'); snd.music('battle'); snd.say('rsave'); say(`${touch ? '전력 노젓기 버튼을' : K0('Shift') + ' 키를'} 누르며 진린에게 다가가, 금색 지붕의 대장선을 쏘십시오.`, 'alert'); }
  function gather() {
    if (S.phase !== 'seal') S.form(); select('A'); camTo(64, 30, 88 * tall(), -Math.PI / 2, .85); hud(); snd.music('battle');
    info(S.stats.saved === false ? '진린의 배가 물러났지만, 적도 달아납니다' : '진린을 구했습니다. 적이 관음포로 달아납니다', `<div class="plan">${plan()}<ol><li>관음포는 육지로 둘러싸인 만입니다. <b>어귀만 막으면</b> 적이 갇힙니다.</li><li><b>좌부대:</b> 왼쪽 해안에서 가운데까지 선을 긋습니다.</li><li><b>우부대:</b> 가운데에서 오른쪽 해안까지 이어 긋습니다.</li><li>갇힌 적이 되돌아 나오려 합니다. 날이 밝을 때까지 두 부대로 번갈아 <b>집중 포격</b>하십시오.</li></ol></div>`, '어귀를 막는다', () => say('노란 점을 따라 선을 그으십시오. 좌부대부터 움직입니다.', 'alert'), '', 'rseal'); $('card').classList.add('wide');
  }
  function chase() { drum(5); snd.music('battle'); snd.say('rlast'); select(S.squads.A.units.some(u => u.st === 'ok') ? 'A' : 'B'); say('날이 밝아 옵니다! 두 부대가 만 안으로 나아갑니다. 노란 고리를 쏘십시오.', 'alert'); hud(); }
  function fallen() { // 이순신의 전사: 장면은 절제해서 보여 주고, 조작은 북을 치는 일로 바뀐다
    drop(); snd.hush(); snd.music(null); select(S.squads.A.units.some(u => u.st === 'ok') ? 'A' : 'B'); hud();
    info('“싸움이 급하니, 내가 죽었다는 말을 하지 말라”', `<p>동틀 무렵, 달아나는 적을 쫓던 이순신이 총탄에 맞았습니다. 그가 남긴 말로 전해지는 것이 위의 한마디입니다.</p><p style="margin-top:10px">실록에는 곁에 있던 사람이 울음을 그치게 하고 북을 치며 나아가, 군사들이 장군의 죽음을 모른 채 싸웠다고 나옵니다.</p><p style="margin-top:10px"><b>이제 여러분이 북을 칩니다.</b> ${touch ? '<b>북 치기</b> 버튼을' : K('G') + ' 키를'} 꾸준히 눌러 북소리를 이어 가십시오. 북소리가 클수록 부대가 빨리 장전하고 세게 쏩니다. 틈틈이 두 부대로 집중 포격도 하십시오.</p>`, '북채를 잡는다', () => { snd.music('battle'); S.beat(); say('북소리를 이어 가며 남은 적을 물리치십시오.', 'alert'); }, pic('drum', '새벽 판옥선 갑판에서 장수가 큰 북을 치고, 난간에 투구가 놓인 삽화'), 'rfall');
  }

  // ── 조작 ──
  const KEYS = ['F', 'A', 'B'], keys = new Set(), joy = { x: 0, y: 0 }; let run = false;
  const undrawn = () => ['A', 'B'].find(k => !S.squads[k].drawn && S.squads[k].units.some(u => u.st === 'ok')), drawing = () => !S.training && S.phase === 'seal' && !!undrawn() && S.pt < 14;
  const active = () => mode === 'play' && S.phase !== 'scout' && S.phase !== 'report', far = () => say('사거리 밖입니다. 흰 원 안쪽을 겨누거나 적이 다가올 때까지 기다리십시오.');
  function fire() { audio(); if (S.grap) return S.cut(); if (!aim || !active()) return; if (sel === 'F') { const f = S.fireAt(aim.x, aim.z); if (f === 'far') { hold = false; far(); } else if (f === 'hush') { hold = false; say('쏘면 들킵니다. 적이 모이면 기습 신호부터 올리십시오.'); } } else { const f = S.focus(sel, aim.x, aim.z); if (f === 'far') say('이 부대의 사거리 밖입니다. 노란 고리나 더 가까운 적을 누르십시오.'); else if (f && guided()) { tip = pickTip(); if (tip && tip.k !== sel) select(tip.k); } } }
  function signal() { audio(); if (S.fallen) return S.beat(); if (S.phase !== 'lurk' || S.signal() || S.pt >= 2) return; say('적이 아직 멀리 있습니다. 조금만 더 기다리십시오.'); }
  function swap() { if (sel === 'F' && active()) { S.setAmmo(S.ammo === 'fire' ? 'ball' : 'fire'); hud(); say(S.ammo === 'fire' ? '불화살로 바꿨습니다. 불은 가까이 있는 배로 옮겨붙습니다.' : '대포로 바꿨습니다. 홀로 있는 큰 배에 좋습니다.'); } }
  function select(k) {
    if (k !== 'F' && !S.can(k)) return; if (k === 'F') { if (!S.board()) return; } else S.unboard();
    const was = sel; sel = k; aim = path = null; hold = want = false; follow = true; if ((was === 'F') !== (k === 'F') || S.pt < .1) { V.C.d = (k === 'F' ? 72 : 88) * tall(); V.C.pitch = k === 'F' ? .72 : .85; } V.C.yaw = yaw0(); hud();
  }
  function drawn() {
    let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    if (len < 6) { aim = path[path.length - 1]; path = null; fire(); return; }
    const first = !S.training && !!undrawn(); S.line(sel, path); path = null; drum(1); if (!first) return; const n = undrawn();
    if (n) { select(n); say(`이제 ${NAMES[n]}로 나머지 어귀를 막으십시오.`, 'alert'); } else say('어귀를 막았습니다! 적이 되돌아 나오면 노란 고리를 쏘십시오.', 'alert');
  }
  const GUIDE = { A: [16, 18.5, 21, 23.5, 26, 28.5].map((z, i) => ({ z, x: 55.6 + i * .3 })), B: [31.5, 34, 36.5, 39, 41.5, 44].map((z, i) => ({ z, x: 57.1 - i * .3 })) };
  function dots() {
    const o = []; if (S.training && mem.guide && !S.squads.A.drawn) for (const g of GUIDE.A) o.push({ ...g, c: '#ffd23c' }); else if (!hard && S.phase === 'seal' && !S.training) for (const k of 'AB') if (!S.squads[k].drawn) for (const g of GUIDE[k]) o.push({ ...g, c: k === sel ? '#ffd23c' : '#8fb5b0' });
    if (path) for (const p of path) o.push({ ...p, c: '#ffffff' }); else if (sel !== 'F' && S.squads[sel]?.drawn) for (const p of S.squads[sel].line) o.push({ ...p, c: '#ffffff' }); return o;
  }

  // ── 길잡이(기본 난이도): 지금 할 일을 하나씩 알려 준다 ──
  let tip = null, tipT = 0; const guided = () => !hard && !S.training && active() && !S.result && !drawing();
  const lead = e => { const u = S.pilot, T = S.flight(Math.hypot(e.x - u.x, e.z - u.z)), v = S.vel(e); return { x: e.x + v.x * T, z: e.z + v.z * T }; };
  const boss1 = () => S.phase === 'save' && S.boss.st === 'ok', crowd = p => S.live('E').filter(e => Math.hypot(e.x - p.x, e.z - p.z) < 6.5 && !(e.burn > 0)).length;
  function flagTip() { const u = S.pilot; if (!u || S.phase === 'lurk') return null; let b = null, d = S.reach - 1.5, m = -1; for (const e of boss1() ? [S.boss] : S.live('E')) { const p = lead(e), q = Math.hypot(p.x - u.x, p.z - u.z); if (q > S.reach - 1.5) continue; const v = (S.ammo === 'fire' ? crowd(p) * 9 : 0) - q; if (!b || v > m) { m = v; b = p; } } return b && { k: 'F', at: b, n: crowd(b) }; }
  function pickTip() {
    const c = ['A', 'B'].filter(k => S.can(k) && !(S.squads[k].cd > 0)).map(k => ({ k, at: S.best(k) })).filter(o => o.at); return c.find(o => o.k === sel) || c.find(o => tip && o.k === tip.k) || (c.length ? c.reduce((a, o) => o.at.n > a.at.n ? o : a) : sel === 'F' ? flagTip() : null);
  }
  const N1 = k => k === 'F' ? '대장선' : NAMES[k], TKEY = k => touch ? `<b>${N1(k)}</b> 버튼을` : `${K(KEYS.indexOf(k) + 1)} (${N1(k)})을`;
  const side = () => { const u = S.pilot, e = u && flagTip(); return !e || S.broadside(e.at.x, e.at.z); };
  function guide() {
    const now = performance.now(); if (now - tipT > 150) { tipT = now; tip = guided() ? pickTip() : null; } if (!guided()) return false;
    let h, hint = null; const F = S.flag, p = S.phase, ring = touch ? '노란 고리를 짧게 누르십시오' : '노란 고리를 클릭하십시오', turn = touch ? '조종간을 밀어' : '방향키로', BT = touch ? '<b>북 치기</b> 버튼을' : K('G') + '를', X = touch ? '<b>포탄 바꾸기</b> 버튼을' : K('X') + '를';
    const danger = !S.fallen && F.st === 'ok' && F.hp < F.max * .3 && S.live('E').some(e => Math.hypot(e.x - F.x, e.z - F.z) < 9), save = boss1(), db = save && Math.hypot(S.boss.x - F.x, S.boss.z - F.z);
    if (p === 'lurk') { const go = S.inNet >= IDEAL; h = go ? `<p class="now">지금입니다!</p><p>${touch ? '<b>기습 신호</b> 버튼을' : K('G') + '를'} 누르십시오.</p>` : `<p class="now">숨을 죽이고 기다리십시오</p><p>포위망 안의 적 ${S.inNet}척. ${IDEAL}척이 넘으면 신호합니다.</p>`; if (go) hint = '#sig'; }
    else if (S.fallen && S.drum < 45) { h = `<p class="now">북소리가 약해집니다</p><p>${BT} 거듭 누르십시오.</p>`; hint = '#beat'; }
    else if (danger) { h = `<p class="now">대장선이 위험합니다</p><p>${sel === 'F' ? '적이 없는 아래쪽으로 물러나 거리를 두십시오.' : `${TKEY('F')} 골라 아래쪽으로 물리십시오.`}</p>`; if (sel !== 'F') hint = '[data-q=F]'; }
    else if (save && db > S.reach - 2) { h = `<p class="now">진린에게 다가가십시오</p><p>${touch ? '조종간을 밀며 <b>전력 노젓기</b>를 누르십시오' : K('Shift') + '를 누른 채 왼쪽으로 가십시오'}. 금색 지붕의 배가 목표입니다.</p>`; hint = '#joy'; }
    else if (sel === 'F' && S.pilot && save && S.ammo === 'fire') { h = `<p class="now">대포로 바꾸십시오</p><p>${X} 누르십시오. 큰 배 한 척에는 대포가 좋습니다.</p>`; hint = '#ammo'; }
    else if (sel === 'F' && tip && !save && p === 'night' && S.ammo === 'ball' && tip.n >= 3) { h = `<p class="now">적이 뭉쳐 있습니다</p><p>${X} 눌러 불화살로 바꾸십시오. 불이 옆 배로 옮겨붙습니다.</p>`; hint = '#ammo'; }
    else if (sel === 'F' && tip && S.ammo === 'fire' && tip.n < 2 && p !== 'seal') { h = `<p class="now">흩어진 적에는 대포</p><p>${X} 눌러 대포로 바꾸십시오.</p>`; hint = '#ammo'; }
    else if (sel === 'F' && S.pilot && tip && !side()) { h = `<p class="now">옆구리를 적에게 돌리십시오</p><p>${turn} 적 앞을 가로지르면 5발을 쏩니다.</p>`; hint = '#joy'; }
    else if (tip && tip.k === sel) h = `<p class="now">${save ? '적의 대장선을 쏘십시오' : sel === 'F' ? '지금 쏘십시오' : NAMES[sel] + ' 집중 포격!'}</p><p>${ring}.</p>`;
    else if (tip) { h = `<p class="now">${NAMES[tip.k]} 포 준비 완료</p><p>${TKEY(tip.k)} 고르고 노란 고리를 쏘십시오.</p>`; hint = `[data-q=${tip.k}]`; }
    else if (S.fallen) { h = `<p class="now">북소리를 이어 가십시오</p><p>${BT} 꾸준히 누르십시오.</p>`; hint = '#beat'; }
    else if (S.can('A') && ['A', 'B'].every(k => S.squads[k].cd > 0)) h = `<p class="now">두 부대가 장전 중입니다</p><p>${sel === 'F' ? '적이 흰 원 안에 들어오면 쏘십시오.' : `그동안 ${TKEY('F')} 골라 직접 쏘아도 좋습니다.`}</p>`;
    else h = `<p class="now">적이 사거리 밖에 있습니다</p><p>${p === 'last' ? '부대가 스스로 나아가고 있습니다. 잠시 기다리십시오.' : p === 'seal' ? '갇힌 적이 곧 되돌아 나옵니다. 어귀를 지키십시오.' : '배를 몰아 적에게 다가가십시오.'}</p>`;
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

  function hud() {
    const p = S.phase, [n, , i] = PH[p], ship = sel === 'F' && p !== 'scout' && !S.fallen, two = p === 'seal' || p === 'last', near = p === 'last' || p === 'seal'; $('ph').textContent = n; $('steps').innerHTML = [0, 1, 2, 3, 4].map(j => `<i class="${j < i ? 'on' : ''}"></i>`).join('');
    $('hud').classList.toggle('rush', near); $('hud').classList.toggle('fleet', near && !ship); $('joy').style.visibility = ship ? '' : 'hidden'; $('ship').hidden = !ship;
    $('squads').innerHTML = two ? KEYS.filter(k => k !== 'F' || !S.fallen).map(k => `<button data-q="${k}" aria-pressed="${sel === k}">${KEYS.indexOf(k) + 1} ${N1(k)}<small></small></button>`).join('') : '';
    $('acts').innerHTML = (ship ? `<button id="run">전력 노젓기</button>${p === 'lurk' ? '' : `<button id="ammo" aria-pressed="${S.ammo === 'fire'}">${S.ammo === 'fire' ? '대포로 바꾸기' : '불화살로 바꾸기'}</button>`}` : '') + (p === 'lurk' ? '<button class="go" id="sig">기습 신호</button>' : '') + (S.fallen ? '<button class="go" id="beat">북 치기</button>' : '') + (!ship && two ? '<button disabled id="foc">집중 포격 장전<i></i></button>' : '');
    $('gauges').innerHTML = p === 'lurk' ? bar('원 안의 적', 1) : p === 'night' ? bar('격파', 1) + num('불붙은 적', 3) + num('잃은 배', 4) + num('지금 점수', 5) : p === 'save' ? bar('진린의 배', 1, 'background:#6fa8ff') + bar('적 대장선', 2, 'background:#ff7a62') : p === 'seal' ? bar('봉쇄선', 1) + bar('동틀 때까지', 2, 'background:#ffb98a') + num('격파', 3) + num('빠져나간 적', 4) + num('지금 점수', 5) : p === 'last' ? (S.fallen ? bar('북소리', 2, 'background:var(--gold)') : '') + bar('격파한 적선', 1) + num('지금 점수', 5) : '';
    $('gauges').hidden = p === 'scout' || !!S.training; keyPanel(); coach();
  }
  const set = (i, t) => { const e = $(i); if (e && e.textContent !== t) e.textContent = t; }, wid = (i, v, k = 'width') => { const e = $(i); if (e) e.style[k] = clamp(v, 0, 100) + '%'; };
  function tick() {
    const p = S.phase, k = S.stats.sunk; let o = PH[p][1];
    if (p === 'lurk') { set('g1', `${S.inNet} / ${IDEAL}척`); wid('b1', S.inNet / IDEAL * 100); }
    if (p === 'night') { const n = k - (S.night0 || 0); set('g1', `${n} / ${Sim.NIGHT}척`); wid('b1', n / Sim.NIGHT * 100); set('g3', S.stats.burned + '척'); set('g4', S.stats.lost + '척'); }
    if (p === 'save') { set('g1', Math.max(0, Math.round(S.an.hp / S.an.max * 100)) + '%'); wid('b1', S.an.hp / S.an.max * 100); set('g2', Math.max(0, Math.round(S.boss.hp / S.boss.max * 100)) + '%'); wid('b2', S.boss.hp / S.boss.max * 100); }
    if (p === 'seal') { o = drawing() ? '바다에 선을 그어 만의 어귀를 막으십시오.' : '날이 밝을 때까지 어귀를 지키며 집중 포격하십시오.'; set('g1', Math.round(S.wall * 100) + '%'); wid('b1', S.wall * 100); set('g2', Math.ceil(S.toDawn()) + '초'); wid('b2', S.pt / DAWN * 100); set('g3', k + '척'); set('g4', S.stats.leak + '척'); }
    if (p === 'last') { set('g1', `${k}척`); wid('b1', k / REAL * 100); if (S.fallen) { o = '북을 쳐 군사들을 이끌며 싸움을 끝내십시오.'; set('g2', Math.round(S.drum)); wid('b2', S.drum); } }
    if (!S.training && $('obj').textContent !== o) $('obj').textContent = o;
    $('squads').querySelectorAll('button').forEach(b => { const k = b.dataset.q, us = S.squads[k].units, a = us.filter(u => u.st === 'ok'), hp = us.length ? a.reduce((s, u) => s + u.hp / u.max, 0) / us.length : 0, t = k === 'F' ? `직접 조종 · ${Math.round(hp * 100)}%` : `${a.length}척 · 전력 ${Math.round(hp * 100)}%`, e = b.lastElementChild; if (e.textContent !== t) e.textContent = t; b.disabled = !a.length; });
    if (!S.training && !guide() && !$('coach').hidden) { $('coach').hidden = true; $('coach').dataset.h = ''; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); }
    if ($('g5')) { const P = Sim.now(S, Object.keys(tries).length, Object.values(tries).filter(v => !v).length); set('g5', `${P.total}점${P.next ? ` (${P.next.grade}까지 ${P.next.need})` : ' (S)'}`); }
    set('s4', S.ammo === 'fire' ? '불화살' : '대포'); $('s4').classList.toggle('dn', S.ammo === 'fire');
    if (S.pilot) { wid('s1', 100 - S.gun / (S.gunMax || 2.2) * 100); wid('s2', S.stamina * 100); $('s2').style.background = S.tired ? 'var(--red)' : 'var(--jade)'; wid('s3', S.pilot.hp / S.pilot.max * 100); }
    const f = $('foc'), q = S.squads[sel]; if (f && q) { const c = (q.cd || 0) / (q.cdMax || 1); f.firstElementChild.style.transform = `scaleX(${c})`; const t = c > 0 ? '집중 포격 장전 중' : '집중 포격 준비됨'; if (f.firstChild.data !== t) f.firstChild.data = t; }
    $('rope').hidden = !S.grap; if (S.grap) wid('r1', S.grap.n / S.grap.need * 100);
  }
  $('squads').onclick = e => { const b = e.target.closest('button'); if (b) { select(b.dataset.q); toSea(); } };
  $('acts').onclick = e => { if (e.target.closest('#sig')) { signal(); toSea(); } else if (e.target.closest('#ammo')) { swap(); toSea(); } };
  $('acts').onpointerdown = e => { if (e.target.closest('#run')) { run = true; e.preventDefault(); } if (e.target.closest('#beat') && !paused) { audio(); S.beat(); e.preventDefault(); } }; for (const n of ['pointerup', 'pointercancel']) on(n, () => run = false); on('blur', drop);
  $('cut').onclick = () => { if (!paused) S.cut(); }; cv.oncontextmenu = e => e.preventDefault();
  { const j = $('joy'), k = j.firstElementChild; let id = null; const mv = e => { if (e.pointerId !== id) return; const r = j.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; k.style.transform = `translate(${x * R * .7}px,${y * R * .7}px)`; };
    j.onpointerdown = e => { audio(); id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = mv; j.onpointerup = j.onpointercancel = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; k.style.transform = ''; }; }
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '계속' : '멈춤'; };
  $('fast').onclick = () => { rate = rate === 1 ? 2 : 1; $('fast').textContent = rate + '배속'; $('fast').setAttribute('aria-pressed', rate === 2); };
  $('follow').onclick = () => { follow = true; V.C.yaw = yaw0(); };
  const sndLabel = () => { $('snd').textContent = ['소리: 꺼짐', '소리: 음악 끔', '소리: 켜짐'][snd.mode]; }; $('snd').onclick = () => { snd.setMode((snd.mode + 2) % 3); sndLabel(); }; sndLabel();

  // ── 조작 안내 ──
  let touch = matchMedia('(pointer:coarse)').matches; const K = (...k) => k.map(x => `<kbd>${x}</kbd>`).join('');
  const K0 = x => x;
  on('pointerdown', e => { const t = e.pointerType !== 'mouse'; if (t !== touch) { touch = t; keyPanel(); coach(); } }, true);
  const HOW = () => touch ? { move: '왼쪽 아래 조종간 끌기', run: '전력 노젓기 버튼 누르고 있기', ammo: '불화살로 바꾸기 버튼', turn: '적 앞을 가로질러 가기', fire: '쏠 곳 누르기', line: '바다에 선 긋기', focus: '적을 짧게 누르기', sig: '기습 신호 버튼', beat: '북 치기 버튼 거듭 누르기', pick: '아래쪽 이름 버튼', cut: '빨간 상자의 버튼 연타', view: '두 손가락으로 끌기', zoom: '두 손가락 벌리기' }
    : { move: K('W', 'A', 'S', 'D') + ' 또는 ' + K('방향키'), run: K('Shift') + ' 누르고 있기', ammo: K('X'), turn: '적 앞을 가로질러 가기', fire: '바다 클릭 또는 ' + K('Space'), line: '왼쪽 버튼으로 바다에 선 긋기', focus: '적을 짧게 클릭', sig: K('G'), beat: K('G') + ' 거듭 누르기', pick: K('1') + ' ~ ' + K('3'), cut: K('Space') + ' 연타', view: '오른쪽 버튼으로 끌기', zoom: '마우스 휠' };
  const LABEL = { move: '배 몰기', run: '전력 노젓기', ammo: '대포와 불화살', turn: '옆구리 돌리기', fire: '조준 포격', line: '부대 이동', focus: '집중 포격', sig: '기습 신호', beat: '북 치기', pick: '배·부대 선택', cut: '밧줄 끊기', view: '시점 이동', zoom: '확대·축소' };
  function rows(l) { const h = HOW(); return l.map(a => `<div><span>${LABEL[a]}</span><span>${h[a]}</span></div>`).join(''); }
  const plan = () => { const Y = '#ffd23c', E = '#ff8a70', ship = (x, y, c, r = 0) => `<path d="M0-7 4 0 3 7H-3L-4 0Z" fill="${c}" transform="translate(${x} ${y}) rotate(${r})"/>`, T = (x, y, t, c = '#fff', s = 13) => `<text x="${x}" y="${y}" fill="${c}" font-size="${s}" font-weight="700" text-anchor="middle">${t}</text>`, line = d => `<path d="${d}" fill="none" stroke="${Y}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/>`;
    return `<svg viewBox="0 0 230 270" role="img" aria-label="관음포 봉쇄 작전도: 육지로 둘러싸인 만의 좁은 어귀를 좌부대와 우부대가 한 줄로 막고, 대장선이 그 뒤에 선다"><rect width="230" height="270" fill="#1b4f63"/><path d="M0 0H230V176H172Q160 172 162 156 178 140 186 104 186 44 115 38 44 44 44 104 52 140 68 156 70 172 58 176H0Z" fill="#857d5c"/>${T(115, 26, '남해도')}${T(115, 66, '관음포')}${[[84, 88], [104, 82], [126, 88], [146, 82], [96, 106], [118, 104], [138, 106]].map((p, i) => ship(...p, E, i % 2 ? 0 : 180)).join('')}${line('M70 166H112')}${line('M120 166H160')}${T(62, 196, '좌부대')}${T(168, 196, '우부대')}${ship(115, 206, Y)}${T(115, 232, '대장선', Y)}<g fill="none" stroke-width="3" stroke="${E}"><path d="M115 118V148M110 141l5 7 5-7"/></g>${T(24, 226, '노량', '#fff', 12)}${T(115, 260, '넓은 바다', '#fff', 12)}</svg>`; };
  let tips = true;
  function keyPanel() { const p = S.phase, v = tips && !S.training && (hard || p === 'lurk' || p === 'night') && (innerWidth > 700 || hard) && active(); $('keys').hidden = !v; if (v) $('keys').innerHTML = rows(S.fallen ? ['beat', 'focus', 'pick'] : sel !== 'F' ? ['line', 'focus', 'pick'] : p === 'lurk' ? ['move', 'sig'] : ['move', 'run', 'fire', 'ammo']); }
  $('tip').onclick = () => { tips = !tips; $('tip').textContent = tips ? '안내판 끔' : '안내판 켬'; $('tip').setAttribute('aria-pressed', tips); keyPanel(); };
  $('help').onclick = () => { if (open()) return; info('조작법', `<div class="how"><div><h3>대장선을 직접 몰 때</h3>${rows(['move', 'run', 'fire', 'ammo', 'turn', 'cut'])}</div><div><h3>함대를 지휘할 때</h3>${rows(['sig', 'pick', 'line', 'focus', 'beat'])}</div><div><h3>화면</h3>${rows(['view', 'zoom'])}<div><span>시점 복귀</span><span>${touch ? '시점 복귀 버튼' : K('F')}</span></div>${touch ? '' : `<div><span>회전</span><span>${K('Q', 'E')}</span></div><div><span>멈춤</span><span>${K('P')}</span></div>`}</div><div><h3>잘 싸우는 요령</h3><ul style="font-size:15px"><li>매복할 때는 포위망 안의 적이 ${IDEAL}척을 넘을 때까지 기다리십시오.</li><li>불화살은 약하지만 불이 옆 배로 옮겨붙습니다. 뭉친 적에게 쏘십시오.</li><li>옆구리를 적에게 돌리면 5발, 앞뒤로는 2발을 쏩니다.</li><li>등불 색으로 구별하십시오. 노랑은 조선, 파랑은 명나라, 빨강은 일본입니다.</li><li>마지막에는 북소리를 끊지 말고, 틈틈이 집중 포격하십시오.</li></ul></div></div><h3 style="font-size:24px;margin-top:22px">관음포 봉쇄</h3><div class="plan">${plan()}<ol><li><b>좌부대</b>로 어귀의 왼쪽 절반을, <b>우부대</b>로 오른쪽 절반을 막습니다.</li><li>선을 그은 뒤에는 적을 짧게 눌러 집중 포격합니다.</li><li>날이 밝으면 만 안으로 나아가 싸움을 끝냅니다.</li></ol></div>`, '돌아가기'); $('card').classList.add('wide'); };

  // ── 조작 훈련 ──
  let step = -1, stepT = 0, doneT = 0, mem = {};
  const near = (dx, dz, o) => { const u = S.pilot || S.flag; return S.target(clamp(u.x + dx, 4, 52), clamp(u.z + dz, 8, 54), o); };
  const LESSON = [
    { t: '배 몰기', how: ['move', 'run'], d: () => '위쪽 노란 원까지 배를 몰고 가십시오. 전력 노젓기를 쓰면 빨라집니다.', hint: '#joy', in: () => { mem.goal = { x: 44, z: 26, s: .3 }; }, ok: () => S.pilot && Math.hypot(S.pilot.x - 44, S.pilot.z - 26) < 5.5 },
    { t: '옆구리로 쏘기', how: ['move', 'fire'], d: () => '배를 왼쪽이나 오른쪽으로 돌린 뒤, 위쪽의 표적선을 쏘십시오. 옆구리로 쏘면 5발이 나갑니다.', hint: '#joy', in: () => { S.flag.x = Math.min(S.flag.x, 30); S.flag.h = 0; near(20, 2); mem.n = S.stats.fired; }, ok: () => { if (S.stats.fired > mem.n) { mem.n = S.stats.fired; if (S.lastGuns === 5) return true; say('방금은 2발만 쏘았습니다. 배를 옆으로 더 돌리십시오.'); } } },
    { t: '움직이는 적 맞히기', how: ['fire'], d: () => `적이 <b>가는 방향 앞쪽</b>을 쏘십시오.${hard ? '' : ' 노란 고리가 맞힐 자리입니다.'}`, in: () => { near(20, 0, { patrol: true }); mem.n = S.stats.hits; }, ok: () => S.stats.hits > mem.n },
    { t: '불화살 쏘기', how: ['ammo', 'fire'], d: () => '적 세 척이 뭉쳐 있습니다. 불화살로 바꾼 뒤 쏘아 불을 붙이십시오. 불은 가까운 배로 옮겨붙습니다.', hint: '#ammo', in: () => { S.setAmmo('ball'); hud(); near(20, 0, { group: true }); mem.n = S.stats.burned; }, ok: () => S.stats.burned > mem.n },
    { t: '선을 그어 어귀 막기', how: ['pick', 'line'], d: () => `좌부대를 고르고 ${touch ? '' : '(' + K('2') + ') '}노란 점을 따라 바다에 <b>선을 그으십시오</b>.`, hint: '[data-q=A]', in: () => { S.setAmmo('ball'); S.target(80, 24); S.squads.A.drawn = false; mem.guide = 1; }, ok: () => S.squads.A.drawn },
    { t: '집중 포격', how: ['focus'], d: () => '좌부대를 고른 채 만 안의 표적선을 짧게 누르십시오. 부대의 배가 모두 함께 쏩니다.', hint: '[data-q=A]', in: () => { if (sel === 'F') select('A'); }, ok: () => ['A', 'B'].some(k => S.squads[k].cd > 0) },
    { t: '밧줄 끊기', how: ['cut'], d: () => '적이 갈고리를 걸면 빨리 밧줄을 끊으십시오.', in: () => { select('F'); S.hook(); mem.n = S.stats.cut; }, ok: () => { if (S.stats.cut > mem.n) return true; if (!S.grap) { select('F'); S.hook(); } } }];
  function train() {
    snd.hush(); snd.music('title'); S = Sim.create({ hard }); window.__S = S; window.__V = V; S.train(); sel = 'F'; aim = path = tip = null; hold = false; follow = true; paused = false; acc = 0; rate = 1; $('fast').textContent = '1배속'; $('pause').textContent = '멈춤'; audio(); if (open()) close();
    $('title').hidden = $('rep').hidden = true; $('hud').hidden = false; mode = 'play'; $('msg').hidden = true; camTo(38, 24, 74 * tall(), -Math.PI / 2); V.snap(); hud(); go(0); toSea();
  }
  function go(i) { step = i; stepT = doneT = 0; mem = {}; if (i >= LESSON.length) return graduate(); LESSON[i].in(); coach(); }
  function coach() {
    const l = S.training && LESSON[step]; if (!l) { guide(); return; } $('coach').hidden = false; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); $('coach').dataset.h = '';
    $('ph').textContent = l.t; $('obj').textContent = `조작 훈련 ${step + 1} / ${LESSON.length}`; $('steps').innerHTML = LESSON.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
    $('coach').innerHTML = doneT ? '<p class="ok">잘했습니다! 다음으로 넘어갑니다.</p>' : `<p>${l.d()}</p><div class="kv">${rows(l.how)}</div><div class="row"><button id="skip1">이 단계 넘기기</button><button id="skipall">훈련 마치기</button></div>`;
    if (!doneT) { $('skip1').onclick = () => { go(step + 1); toSea(); }; $('skipall').onclick = graduate; if (l.hint) document.querySelector(l.hint)?.classList.add('hint'); }
  }
  function lesson(dt) { if (doneT) { if ((doneT -= dt) <= 0) go(step + 1); return; } stepT += dt; if (LESSON[step]?.ok(dt)) { doneT = 1.3; drum(2); coach(); } }
  const trained = () => { try { return localStorage.getItem('noryang-trained'); } catch { return null; } };
  function graduate() { try { localStorage.setItem('noryang-trained', '1'); } catch { } drop(); S.grap = null; $('rope').hidden = true; info(step >= LESSON.length ? '훈련을 마쳤습니다' : '훈련을 끝냅니다', '<p>전투 중에도 화면의 안내판과 <b>조작법</b> 버튼으로 다시 볼 수 있습니다.</p>', '실전 작전 시작', () => begin()); $('card').insertAdjacentHTML('beforeend', ' <button id="retrain">훈련 다시 하기</button>'); $('retrain').onclick = train; }
  $('train').onclick = train;
  function welcome() { if (trained()) return begin(); info('노량에서는 불화살을 씁니다', '<p>대포와 불화살을 바꿔 쏘는 법, 만의 어귀를 막는 법을 먼저 익혀 두면 훨씬 쉽습니다. 1~2분쯤 걸립니다.</p>', '조작 훈련부터 하기', train); $('card').insertAdjacentHTML('beforeend', ' <button id="now">바로 작전 시작</button>'); $('now').onclick = () => { close(); begin(); }; }
  $('start').onclick = () => { audio(); intro(welcome); }; document.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => { const t = b.textContent; b.textContent = '전장 준비 중'; setTimeout(() => { begin(b.dataset.skip); b.textContent = t; }, 40); });
  const NOTE = ['기본: 조준할 곳과 선을 그을 자리를 노란 표시로 알려 줍니다.', '어려움: 도움 표시가 없고, 적이 더 많고 거세며 장전이 느립니다.']; $('diffnote').textContent = NOTE[0];
  for (const [id, h] of [['easy', false], ['hard', true]]) $(id).onclick = () => { hard = h; $('easy').setAttribute('aria-pressed', !h); $('hard').setAttribute('aria-pressed', h); $('diffnote').textContent = NOTE[+h]; };
  const code = e => { const c = e.code || ''; return c === 'Space' ? ' ' : c.startsWith('Shift') ? 'shift' : c.replace(/^(Key|Digit|Numpad)/, '').toLowerCase(); };
  on('keydown', e => {
    if (mode !== 'play' || open() || e.ctrlKey || e.metaKey) return; const k = code(e);
    if (k === ' ') { if (e.target.tagName === 'BUTTON' && !S.grap) return; e.preventDefault(); if (!e.repeat && !paused) { if (S.grap) S.cut(); else if (sel === 'F') hold = want = true; else fire(); } }
    else if (/^[1-3]$/.test(k)) select(KEYS[k - 1]); else if (k === 'q') V.C.yaw += .2; else if (k === 'e') V.C.yaw -= .2; else if (k === 'p') $('pause').click(); else if (k === 'f') $('follow').click(); else if (k === 'g') { if (!e.repeat && !paused) signal(); } else if (k === 'x') { if (!e.repeat && !paused) swap(); } else { if (k.startsWith('arrow')) e.preventDefault(); keys.add(k); }
  });
  on('keyup', e => { keys.delete(code(e)); if (e.code === 'Space') hold = false; });
  const pt = new Map(); let pinch = 0, pan = false; const ready = () => active() && !open() && !paused;
  function shift(dx, dy) { follow = false; const s = V.C.d / cv.clientHeight * .95, c = Math.cos(V.C.yaw), n = Math.sin(V.C.yaw); V.C.x = clamp(V.C.x - (dx * c + dy * n) * s, -95, 115); V.C.z = clamp(V.C.z - (dy * c - dx * n) * s * 1.2, -150, 110); }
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
  const mp = $('map'), mg = mp.getContext('2d'), base = document.createElement('canvas'), mx = x => (x + 100) / 220 * 276, mz = z => (z + 160) / 275 * 360; base.width = 276; base.height = 360;
  { const g = base.getContext('2d'); for (let j = 0; j < 180; j++) for (let i = 0; i < 138; i++) { const d = sd(i / 138 * 220 - 100, j / 180 * 275 - 160); g.fillStyle = d < 0 ? (d > -2.5 ? '#e2cd98' : '#857d5c') : d < 6 ? '#2c7184' : '#16455c'; g.fillRect(i * 2, j * 2, 2, 2); } g.font = '21px "Song Myung",serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('하동', 44, 120); g.fillText('남해도', 226, 170); g.font = '17px "Song Myung",serif'; g.fillText('노량', 176, 118); g.fillText('관음포', 236, 292); g.fillText('순천 쪽', 120, 350); g.fillStyle = '#ffd23c'; g.textAlign = 'left'; g.fillText('← 북', 8, 24); }
  function map() { mg.drawImage(base, 0, 0); for (const u of S.units) { if (u.st !== 'ok' && u.st !== 'wait') continue; const w = u.st === 'wait'; mg.fillStyle = u.side === 'E' ? w ? '#b5614f' : u.burn > 0 ? '#ffae3c' : '#ff5a40' : u.type === 'ming' ? w ? '#4f78b0' : '#7db4ff' : u.squad === sel ? '#fff' : '#ffd23c'; const r = u.flag ? 5 : w ? 2.2 : 3.2; mg.fillRect(mx(u.x) - r, mz(u.z) - r, r * 2, r * 2); } mg.strokeStyle = '#fff'; mg.lineWidth = 2; const w = V.C.d * .9; const bv = bayView(); mg.strokeRect(mx(V.C.x) - w * (bv ? .32 : .5), mz(V.C.z) - w * (bv ? .5 : .32), w * (bv ? .64 : 1), w * (bv ? 1 : .64)); }
  mp.onclick = e => { const r = mp.getBoundingClientRect(); follow = false; V.C.x = (e.clientX - r.left) / r.width * 220 - 100; V.C.z = (e.clientY - r.top) / r.height * 275 - 160; };
  const TAGS = [['노량', 0, 5, -72], ['하동', -34, 20, -66], ['남해도', 48, 20, -52], ['관음포', 84, 6, 30], ['죽도', -58, 10, -4], ['순천 쪽', -8, 5, 84], ['진린', 0, 9, 0]]; $('tags').innerHTML = TAGS.map(t => `<span>${t[0]}</span>`).join(''); const tagEl = [...$('tags').children]; tagEl[6].style.color = '#9cc6ff';
  function tags() { TAGS.forEach((t, i) => { const an = i === 6, p = V.project(an ? S.an.x : t[1], t[2], an ? S.an.z : t[3]), e = tagEl[i], v = (!an || S.phase === 'save' && S.an.st === 'ok') && mode === 'play' && !open() && p.ok && p.x > 10 && p.x < innerWidth - 70 && p.y > 90 && p.y < innerHeight - 130; e.style.display = v ? '' : 'none'; if (v) e.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; }); }

  // ── 작전 보고서 ──
  const QUIZ = [
    ['1598년 일본군이 철수를 시작한 계기는 무엇입니까?', ['명량에서 조선 수군이 져서', '도요토미 히데요시가 죽어서', '조선과 일본이 평화 조약을 맺어서'], 1, '1598년 8월 도요토미 히데요시가 죽자 일본군은 철수를 준비했습니다.'],
    ['이순신이 순천 앞바다에서 노량으로 나아간 까닭은?', ['구원 함대와 갇힌 적이 만나 앞뒤로 공격받는 일을 막으려고', '식량을 구하려고', '부산을 되찾으려고'], 0, '사천 쪽에서 오는 구원 함대를 먼저 막지 못하면 순천의 고니시 군대와 사이에 끼게 됩니다.'],
    ['노량 해전에서 조선 수군과 함께 싸운 군대는?', ['행주산성의 관군', '여진의 기병', '진린이 이끄는 명나라 수군'], 2, '명나라 도독 진린의 수군과 이순신의 조선 수군이 연합 함대를 이루었습니다.'],
    ['전쟁이 끝난 뒤의 일로 알맞은 것은?', ['조선이 일본에 사절을 보내 끌려간 백성을 데려왔다', '조선과 일본은 다시는 교류하지 않았다', '일본이 조선에 다시 쳐들어와 전쟁이 이어졌다'], 0, '1607년에 파견된 회답 겸 쇄환사는 끌려간 백성을 데려오는 임무를 맡았습니다. 1609년에는 기유약조가 맺어졌습니다.', 1],
    ['일어난 순서대로 바르게 늘어놓은 것은?', ['명량 해전 → 한산도 해전 → 노량 해전', '한산도 해전 → 노량 해전 → 칠천량 해전', '한산도 해전 → 칠천량 해전 → 명량 해전 → 노량 해전'], 2, '한산도 1592년 7월, 칠천량 1597년 7월, 명량 1597년 9월, 노량 1598년 11월입니다. 모두 음력입니다.']];
  function record(total) {
    if (S.practice) return '마지막 추격 연습 기록은 최고 점수에 넣지 않습니다.'; const k = 'noryang-best-' + (hard ? 'hard' : 'easy'), n = hard ? '어려움' : '기본'; let old = null; try { const v = localStorage.getItem(k); old = v === null ? null : +v; if (old === null || total > old) localStorage.setItem(k, total); } catch { return ''; }
    return old === null ? `${n} 난이도의 첫 기록입니다.` : total > old ? `${n} 난이도 최고 점수를 새로 세웠습니다. (이전 ${old}점)` : `${n} 난이도 최고 점수는 ${old}점입니다.`;
  }
  function report() { if (!S.result.sample && S.result.ok && !S.practice) { ctx.app.win(3); mode = 'report'; S.phase = 'report'; $('hud').hidden = true; if (open()) close(); snd.music('title'); return film.play('rafter', debrief); } debrief(); }
  function debrief() {
    mode = 'report'; S.phase = 'report'; $('hud').hidden = true; if (open()) close(); const r = S.result, s = S.stats, sample = r.sample, won = !sample && r.ok, QZ = QUIZ.filter(q => won || !q[4]), judged = Object.keys(tries).length, first = Object.values(tries).filter(v => !v).length, P = sample ? null : Sim.score(S, judged, first), best = P && record(P.total), A = P && Sim.review(S, judged, first);
    if (sample) snd.music('title'); else if (r.ok) { snd.music('title'); snd.say('rwin'); } else { snd.music('title'); snd.say('lose'); }
    const cmp = (n, a, b, t, m, f) => `<div class="r"><b>${n}</b>${a === null ? '' : `<div class="l"><i style="width:${Math.min(1, a / m) * 62}%"></i><span>${f || `나 ${a}척`}</span></div>`}<div class="l h"><i style="width:${b / m * 62}%"></i><span>${t}</span></div></div>`;
    const why = sample ? '' : S.flagLost ? '대장선이 침몰해 지휘가 무너졌습니다. 위험할 때는 적이 없는 쪽으로 물러났다가 다시 나오십시오.' : S.leakLost ? '적이 너무 많이 빠져나갔습니다. 관음포 어귀를 해안에서 해안까지 빈틈없이 막아 보십시오.' : S.fewKill ? `날이 밝을 때까지 무찌른 적이 ${r.kill}척에 그쳐, 많은 적이 달아났습니다. ${WIN}척 이상 무찔러야 승리합니다. 두 부대의 집중 포격을 더 자주 쓰십시오.` : !r.ok ? '우리 배를 너무 많이 잃었습니다. 적이 바짝 붙은 부대 앞부터 쏘아 보십시오.' : r.kill >= REAL ? '어둠 속의 기습, 관음포 봉쇄, 끝까지 이어진 북소리가 큰 승리를 만들었습니다. 그러나 이순신은 돌아오지 못했습니다.' : '구원 함대를 막아 냈습니다. 그러나 이순신은 돌아오지 못했습니다. 기습 시점과 불화살을 더 잘 쓰면 더 많은 적을 막을 수 있습니다.';
    $('rep').innerHTML = `${sample || r.ok ? pic('win', '눈 덮인 바닷가에서 흰옷을 입은 백성들이 돌아오는 판옥선을 향해 고개를 숙인 삽화') : '<img class="art" src="assets/lose.webp" alt="돛이 찢긴 판옥선이 빗속에 물러나는 삽화" width="1260" height="540" onerror="this.remove()">'}<div class="in"><h1>${sample ? '작전 보고서' : r.grade}</h1><p style="margin-top:12px;max-width:42em">${sample ? '전투를 건너뛰어 실제 역사 기록만 표시합니다.' : why}</p>
      ${P ? `<div class="mark"><div class="seal" role="img" aria-label="등급 ${P.grade}"><div><b>${P.grade}</b><span>등급</span></div></div><div><div class="pts">${P.total}<small> / 100점</small></div><p style="font-size:18px;margin-top:6px">${P.title}</p><div class="scale" aria-hidden="true"><i style="width:${P.total}%"></i>${Sim.GRADES.filter(g => g[1]).map(g => `<span style="left:${g[1]}%"><em>${g[0]}</em></span>`).join('')}</div>
        <p>${P.next ? `<b>${P.next.grade}등급까지 ${P.next.need}점</b> 남았습니다.` : '가장 높은 등급입니다.'}</p><p style="font-size:15px;color:var(--soft);margin-top:4px">${best}${P.capped ? ' 패배하면 49점을 넘을 수 없습니다.' : ''}${P.scaled ? ' 건너뛴 단계는 빼고 100점으로 환산했습니다.' : ''}</p></div></div>
      <div class="its">${P.items.map(i => `<div><b>${i.name}</b><div class="bar"><i style="width:${i.got / i.max * 100}%"></i></div><b>${i.got} / ${i.max}</b><small>${i.note}</small></div>`).join('')}</div>
      ${A.bad.length ? `<h2>${P.total >= 90 ? '더 다듬을 점' : '다음 판에는 이렇게'}</h2><ol class="adv">${A.bad.map(a => `<li><h3>${a.t}</h3><p>${a.d}</p><p class="do">${a.how}</p></li>`).join('')}</ol>` : ''}${A.good.length ? `<h2>잘한 점</h2><ul>${A.good.map(g => `<li>${g}</li>`).join('')}</ul>` : ''}
      <div class="end" style="margin:24px 0 0"><button class="go" id="again2">관음포 봉쇄부터 다시</button><button id="push2">마지막 추격 연습</button></div><h2>실제 역사와 비교</h2><p style="margin-bottom:12px">게임의 배 한 척은 실제 다섯 척쯤을 나타냅니다. 아래 그래프는 실제 배의 수로 바꾼 값입니다.</p>` : ''}<div class="cmp">${cmp('부서지거나 불탄 일본 배', sample ? null : r.kill * 5, 200, '실제 200여 척', 700, sample ? '' : `나 ${r.kill * 5}척 (${r.kill}×5)`)}${cmp('싸움에 나온 배', null, 80, '조선 80여 척', 700)}${cmp('', null, 200, '명 200여 척 ~ 300여 척', 700)}${cmp('', null, 500, '일본 300여 척 ~ 500여 척', 700)}</div>
      ${sample ? '' : `<p style="margin-top:18px">잃은 조선 배는 ${s.lost}척, 불이 붙은 적선은 ${s.burned}척, 내가 직접 쏘아 잡은 적선은 ${s.mine}척입니다.</p>`}
      ${won ? '<h2>노량 해전, 그 뒤</h2><button id="refilm">이후의 역사 영상 다시 보기</button>' : sample ? '' : '<p style="margin-top:18px">전투에서 승리하면 노량 해전 이후의 역사를 영상으로 볼 수 있습니다.</p>'}
      <h2>확인 문제 <span id="qn" style="font-size:.7em;color:var(--gold)"></span></h2><div id="qz">${QZ.map((q, i) => `<div class="qz"><p>${q[0]}</p><div>${q[1].map((o, j) => `<button data-q="${i}" data-o="${j}">${o}</button>`).join('')}</div><em hidden>${q[3]}</em></div>`).join('')}</div>
      <h2>함께 토론하기</h2><ol><li>전쟁이 끝나 가고 적은 돌아가려 했습니다. 진린처럼 길을 열어 주자는 생각과 이순신처럼 끝까지 막아야 한다는 생각 가운데 어느 쪽에 더 공감합니까?</li><li>이순신은 왜 자신의 죽음을 알리지 말라고 했을까요? 지휘관의 죽음은 싸움에 어떤 영향을 줄까요?</li><li>한산도, 명량, 노량에서 싸움터를 고른 방법을 비교해 봅시다. 세 싸움에서 지형은 각각 어떻게 쓰였습니까?</li></ol>
      <div class="two"><div><h2>역사 기록에 따른 부분</h2><ul><li>날짜와 장소, 순천의 고니시 군대를 구하러 온 일본 함대</li><li>진린에게 뇌물을 주며 길을 열어 달라고 한 일</li><li>조선과 명나라의 연합 함대, 밤부터 다음 날까지 이어진 싸움</li><li>이순신과 진린이 위급할 때 서로 도운 일</li><li>달아나는 적이 관음포 쪽으로 간 일, 이순신의 전사와 마지막 말</li><li>곁의 사람이 북을 치며 나아가 군사들이 죽음을 몰랐다는 일</li></ul></div>
      <div><h2>게임을 위해 바꾼 부분</h2><ul><li><b>배의 수:</b> 화면의 배 한 척이 실제 다섯 척쯤을 나타냅니다. 실제 배의 수도 자료마다 달라, 일본은 300여 척 또는 500여 척, 명나라는 200여 척 또는 300여 척으로 적습니다.</li><li><b>숨어서 기다린 매복과 기습 신호:</b> 밤에 싸운 일과 두 수군이 나뉘어 자리 잡은 일은 전하지만, 신호와 포위망의 모양은 게임을 위한 구성입니다.</li><li><b>관음포를 한 줄로 막는 봉쇄선</b>과 좌부대, 우부대도 게임을 위한 구성입니다.</li><li><b>불화살:</b> 많은 일본 배가 불탔다고 전하지만, 불이 붙고 번지는 방식은 단순하게 만들었습니다.</li><li><b>이순신이 전사한 때:</b> 동틀 무렵 전후로 보는 연구를 따랐습니다. 게임에서는 플레이 결과와 관계없이 일어납니다.</li><li><b>북을 친 사람:</b> 실록에는 이문욱이 한 일로 나옵니다. 다른 사람으로 전하는 이야기도 있어 게임에서는 이름을 정하지 않았습니다.</li><li>지형의 크기와 모양, 배의 속력, 전투 시간은 단순하게 바꾸었습니다.</li><li>삽화, 음악, 효과음, 해설 음성은 AI로 만들었습니다. 배와 갑옷, 깃발의 세부는 상상도입니다.</li></ul></div></div>
      <h2>역사 자료</h2><p class="src">날짜는 음력입니다. 노량 해전이 끝난 음력 11월 19일은 양력으로 1598년 12월 16일입니다. 일본 배는 200여 척이 불타거나 부서지고 100여 척이 붙잡혔다고 전합니다. 게임의 격파 수는 200여 척을 기준으로 했습니다. 지도 위 이동 경로와 배의 수는 이해를 돕기 위해 단순하게 나타냈고, 해안선은 오늘날의 지형(Natural Earth)입니다.</p><p class="src">더 읽기: ${[['노량 해전(한국민족문화대백과사전)', 'https://encykorea.aks.ac.kr/Article/E0012716'], ['남해 관음포 이충무공 유적(한국민족문화대백과사전)', 'https://encykorea.aks.ac.kr/Article/E0004987'], ['노량지전(조선왕조실록 위키)', 'https://dh.aks.ac.kr/sillokwiki/index.php/%EB%85%B8%EB%9F%89%EC%A7%80%EC%A0%84(%E9%9C%B2%E6%A2%81%E4%B9%8B%E6%88%B0)']].map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ')}</p>
      <div class="end"><button class="go" id="again">다시 도전</button><button id="copy">결과 복사</button><button id="home">처음 화면</button><button id="first">한산도 대첩으로</button><button id="second">명량 대첩으로</button></div><p id="cp" role="status"></p></div>`;
    $('rep').hidden = false; $('rep').scrollTop = 0; ctx.app.extras($('rep').querySelector('.in'));
    $('qz').onclick = e => { const b = e.target.closest('button'); if (!b) return; const q = b.dataset.q; quiz[q] = +b.dataset.o === QZ[q][2]; $('qn').textContent = `${Object.values(quiz).filter(Boolean).length} / ${QZ.length} 정답`; const box = b.closest('.qz'); box.querySelectorAll('button').forEach(x => { x.disabled = true; if (+x.dataset.o === QZ[q][2]) x.className = 'yes'; else if (x === b) x.className = 'no'; }); box.querySelector('em').hidden = false; };
    $('again').onclick = () => begin(); $('home').onclick = home; $('first').onclick = () => ctx.app.go(1); $('second').onclick = () => ctx.app.go(2); if (P) { $('again2').onclick = () => begin('seal'); $('push2').onclick = () => begin('last'); } if (won) $('refilm').onclick = () => { snd.hush(); film.play('rafter', () => { }); };
    $('copy').onclick = async () => { const n = Object.keys(quiz).length, t = `노량 해전 작전 보고서\n${sample ? '' : `등급: ${P.grade} (${P.total}점 / 100점, ${hard ? '어려움' : '기본'}${S.practice ? ', 마지막 추격 연습' : ''})\n결과: ${r.grade}\n${P.items.map(i => `- ${i.name} ${i.got}/${i.max}`).join('\n')}\n격파 ${r.kill}척 / 빠져나간 적 ${s.leak}척 / 아군 손실 ${s.lost}척\n직접 포격 명중 ${s.hits}/${s.fired}\n${judged ? `작전 판단 첫 시도 정답 ${first}/${judged}\n` : ''}`}확인 문제 ${Object.values(quiz).filter(Boolean).length}/${QZ.length} (푼 문제 ${n})`; try { await navigator.clipboard.writeText(t); $('cp').textContent = '복사했습니다. 과제 제출란에 붙여 넣으십시오.'; } catch { $('cp').style.whiteSpace = 'pre-line'; $('cp').textContent = '자동 복사가 막혀 있습니다. 아래 내용을 직접 복사하십시오.\n' + t; } };
  }
  function home() { mode = 'title'; snd.hush(); snd.music('title'); titleScene(); $('rep').hidden = $('hud').hidden = true; $('title').hidden = false; }
  function titleScene() { S = Sim.create(); if (!keyArt) { S.demo = true; S.skipTo('demo'); S.ev.length = 0; } camTo(20, -6, 60, .5, .34); V.snap(); }

  // ── 매 프레임 ──
  const later = f => setTimeout(() => { if (!ctx.dead) f(); }, 0);
  function events() {
    for (const e of S.ev) {
      if (e.k === 'msg') { if (mode === 'play') say(e.text, e.tone); } else if (V.fx[e.k]) V.fx[e.k](e); if (mode !== 'play') continue; const near = clamp(1 - Math.hypot(e.x - V.C.x, e.z - V.C.z) / 130, .12, 1);
      if (e.k === 'shot') { snd.cannon(near); V.shake(.05 * near); } else if (e.k === 'hit') snd.hit(near); else if (e.k === 'splash') snd.splash(near); else if (e.k === 'sink') { snd.sink(near); V.shake(.16 * near); } else if (e.k === 'musket') snd.musket(near); else if (e.k === 'drum' || e.k === 'volley') drum(2); else if (e.k === 'grap') { hold = want = false; path = null; drum(2); }
      else if (e.k === 'beat') drum(1); else if (e.k === 'boss') say('적의 대장선을 무너뜨렸습니다! 포위가 풀립니다.', 'alert'); else if (e.k === 'last') later(chase); else if (e.k === 'fall') later(fallen); else if (e.k === 'signal') later(strike); else if (e.k === 'siege') later(siege); else if (e.k === 'saved') later(gather);
    } S.ev.length = 0;
  }
  // 글상자에 가리지 않는 바다 한가운데로 화면 중심을 옮긴다
  let frT = 0; function framing(now) {
    if (now - frT < 250) return; frT = now; const t = $('top').getBoundingClientRect(), s = $('side').getBoundingClientRect(), h = $('hands').getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (W < H) { V.C.ox = 0; V.C.oy = bayView() ? clamp((t.bottom + h.top) / 2 - H / 2, -H * .12, H * .12) : 0; } else { V.C.ox = clamp((t.right + s.left) / 2 - W / 2, 0, W * .16); V.C.oy = 0; }
  }
  // 카메라: 우리 배와 노릴 적이 함께 보이게 한다
  function chaseX() { const q = S.squads[sel], x = Math.min(q.x, 84), e = S.live('E').map(e => e.x - x).filter(d => d > 0 && d < 60).sort((a, b) => a - b).slice(0, 12), gap = e.length ? e.reduce((a, b) => a + b, 0) / e.length : 26; return x + clamp(gap * .62, 13, 23); }
  function look() {
    const lift = innerWidth < innerHeight ? 6 : 0, P = S.pilot;
    if (S.phase === 'lurk') { V.C.x = 12; V.C.z = -16 - lift; }
    else if (bayView()) { if (P && sel === 'F') { V.C.x = P.x + (S.training ? 13 : 17) + lift; V.C.z = S.training ? P.z * .7 + 9 : P.z * .5 + 15; } else { V.C.x = S.training ? 68 : S.phase === 'last' ? chaseX() + lift : 70 + lift; V.C.z = 30; } }
    else if (S.phase === 'save' && P && S.boss.st === 'ok') { const d = Math.hypot(S.boss.x - P.x, S.boss.z - P.z); const low = innerHeight < 520 ? 1 : 0; V.C.x = (P.x + S.boss.x) / 2 - 12 * low; V.C.z = (P.z + S.boss.z) / 2 - 3 - lift - 13 * low; V.C.d = clamp(58 + d * .75, 62, 105) * tall(); }
    else if (P) { V.C.x = P.x * .8 - 3; V.C.z = P.z - 10 - lift; }
  }
  function frame(now) {
    if (ctx.dead) return; const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; const run = (mode === 'title' && !keyArt) || (mode === 'play' && !paused && !open()); let sim = 0;
    if (run) { sim = dt * (mode === 'title' ? .6 : drawing() || path ? .28 : rate * (guided() && sel !== 'F' && tip?.k === sel ? .6 : 1)); if (mode === 'play') { steerInput(); if ((hold || want) && S.gun <= 0) { want = false; fire(); } } acc += sim; while (acc >= 1 / 30) { acc -= 1 / 30; S.step(1 / 30); if (S.ev.some(e => e.k === 'siege' || e.k === 'saved' || e.k === 'fall')) { acc = 0; break; } } }
    events(); if (run && mode === 'play' && S.training) lesson(dt); if (mode === 'title' && !keyArt && (S.result || S.pt > 60)) titleScene();
    if (mode === 'play') {
      if (follow && !open() && S.phase !== 'scout') look(); framing(now);
      if (open() || paused) { if (keys.size || hold || want || path) drop(); }
      if (active() && !S.result && S.can(sel) && !S.squads[sel].units.some(u => u.st === 'ok')) select(S.squads.A.units.some(u => u.st === 'ok') ? 'A' : S.squads.B.units.some(u => u.st === 'ok') ? 'B' : 'F');
      if (S.result && !S.result.sample && !S.result.ok && (S.phase === 'night' || S.phase === 'save')) { const p = S.phase; S.result = null; S.phase = 'scout'; S.training = true; paused = false; hud(); $('gauges').hidden = true; $('rope').hidden = true; info(S.leakLost ? '적이 너무 많이 빠져나갔습니다' : S.flagLost ? '대장선을 잃었습니다' : '우리 배를 너무 많이 잃었습니다', p === 'night' ? '<p>포위망 안에 적이 많이 모였을 때 기습하고, 뭉친 적에게 불화살을 쏘십시오. 선체가 얼마 남지 않으면 아래쪽으로 물러났다가 돌아오십시오.</p>' : '<p>전력 노젓기로 다가가 금색 지붕의 대장선만 노리십시오. 대장선에 바짝 붙은 적이 있으면 그 배부터 쏘십시오.</p>', '이 단계 다시 하기', () => begin(p === 'night' ? 'lurk' : p, true)); }
      else if (S.result) report(); else { tick(); map(); } if (msgT > 0 && run && (msgT -= dt) <= 0) $('msg').hidden = true;
    }
    { const m = $('mark'), a = mode === 'play' && !open() && !paused && tip && tip.k === sel && (sel !== 'F' || S.gun <= .3) && guided() && !path && V.project(tip.at.x, .5, tip.at.z); m.hidden = !(a && a.ok); m.classList.toggle('bare', bayView() && !S.training || (S.stats.fired || 0) + (S.stats.vol.A || 0) + (S.stats.vol.B || 0) > 3); if (!m.hidden) m.style.transform = `translate(${a.x}px,${a.y}px)`; }
    const play = mode === 'play', act = active();
    tags(); if (play || mode === 'title' && !keyArt) V.draw(S, { sel: play ? sel : null, ship: act && sel === 'F', aim: act && aim && !path ? { ...aim, r: sel === 'F' ? 1 : 2, ok: !S.pilot || Math.hypot(aim.x - S.pilot.x, aim.z - S.pilot.z) <= S.reach } : null, lead: act ? leadMark() : null, dots: play ? dots() : null, goal: play && (S.training ? mem.goal : S.phase === 'lurk' && { x: NET.x, z: NET.z, s: NET.r / 18 }), mark: play && S.phase === 'save' && S.boss.st === 'ok' && S.boss, kill: false, slots: false }, dt, sim);
    requestAnimationFrame(frame);
  }
  titleScene(); if (data && data.stage === 3 && data.at) { hard = !!data.hard; $(hard ? 'hard' : 'easy').click(); seen = true; data.at === 'train' ? train() : begin(data.at === 'scout' ? undefined : data.at); }
  ctx.snapshot(() => mode === 'play' ? { at: S.training ? 'train' : S.phase, hard } : mode === 'report' ? { at: 'report', hard } : {}); requestAnimationFrame(frame);
};
