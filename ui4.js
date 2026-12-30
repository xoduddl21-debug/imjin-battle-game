// 번외편(4 진주 대첩, 5 행주 대첩)의 화면과 조작. 규칙은 siege.js, 그리기는 land.js
window.UI4 = function (ctx, data) {
  const $ = i => document.getElementById(i), cv = $('sea'), { cfg, W, clamp, NS } = Sim, jin = cfg.id === 'jinju', on = ctx.on, snd = ctx.snd, audio = snd.start, drum = snd.drum, N = jin ? 4 : 5;
  const D = jin ? {
    name: '진주 대첩', date: '1592년 음력 10월, 진주성', pre: 'p', film: ['jintro', 'jafter'], voice: ['jwin', 'lose'], boss: '적장', lead: '적은 군사로 큰 군대를 막아야 합니다. 성벽을 돌며 군사가 많아 보이게 하고, 밤에는 피리 소리로 사람들의 마음을 달래며 진주성을 지켜 내십시오.',
    skips: [['bluff', '깃발 세우기'], ['tower', '산대 부수기'], ['pipe', '달밤의 피리'], ['dawn', '새벽 총공격'], ['last', '이어받은 지휘'], ['report', '보고서와 퀴즈']], order: ['bluff', 'tower', 'pipe', 'dawn', 'last'],
    PH: { council: ['작전 회의', '적은 군사로 성을 지킬 방법을 정합니다.', 0], bluff: ['깃발 세우기', '성벽의 노란 원 여섯 곳으로 달려가 깃발을 세우십시오.', 1], tower: ['산대 부수기', '총통으로 산대를 무너뜨리고 성벽을 지키십시오.', 2], pipe: ['달밤의 피리', '줄어드는 고리가 가운데 원과 겹칠 때 누르십시오.', 3], dawn: ['새벽 총공격', '동문과 북문을 함께 지키십시오.', 4], last: ['이어받은 지휘', '적장을 쏘고 마지막 공격을 막으십시오.', 5], report: ['작전 보고서', '', 5] },
    tags: [['북문', -17, 9, -9], ['동문', 34, 9, 1], ['촉석루', 17, 11, 17], ['남강', -14, 1, 30]], art: { key: 'p_key', win: ['p_win', '싸움이 끝난 뒤 촉석루 옆 성벽에 군사와 백성이 함께 서서 강을 바라보는 삽화'] }
  } : {
    name: '행주 대첩', date: '1593년 음력 2월 12일, 행주산성', pre: 'q', film: ['hintro', 'hafter'], voice: ['kwin', 'lose'], boss: '적장', lead: '앞에는 큰 군대, 등 뒤는 한강입니다. 나무 울타리를 두 겹으로 두르고, 적이 가까이 올 때까지 참았다가 한꺼번에 쏘십시오. 군사와 승병이 함께 언덕을 지킵니다.',
    skips: [['fence', '울타리 치기'], ['hold', '참았다 쏘기'], ['cart', '화차'], ['fire', '울타리 불 끄기'], ['breach', '뚫린 울타리'], ['last', '마지막 공격'], ['report', '보고서와 퀴즈']], order: ['fence', 'hold', 'cart', 'fire', 'breach', 'last'],
    PH: { council: ['작전 회의', '진을 칠 곳을 정합니다.', 0], fence: ['울타리 치기', '노란 점을 따라 선을 그어 울타리를 두 겹으로 두르십시오.', 1], hold: ['참았다 쏘기', '적이 노란 선을 넘어 모이면 사격 신호를 올리십시오.', 2], cart: ['화차', '적이 뭉친 곳에 화차를 쏘십시오.', 3], fire: ['불타는 울타리', '불이 난 곳으로 달려가 물을 부으십시오.', 4], breach: ['뚫린 울타리', '뚫린 곳을 막고, 배가 오면 화살을 나르십시오.', 5], last: ['마지막 공격', '남은 적을 막아 내십시오.', 6], report: ['작전 보고서', '', 6] },
    tags: [['서북쪽 진영', -36, 7, 0], ['본진', 0, 8, 11], ['한강', 24, 1, 32]], art: { key: 'q_key', win: ['q_win', '해 질 녘 부서진 울타리 옆에서 군사와 승병, 백성이 물러가는 적을 바라보는 삽화'] }
  };
  const PH = D.PH, STEPS = D.order.length, Q = Object.keys(cfg.squads), KEYS = ['F', ...Q];
  cv.setAttribute('aria-label', `${D.name} 전장. 대장을 움직이고, 땅을 눌러 활과 총통을 쏩니다.`);
  $('title').innerHTML = `<div><p class="date">번외편 · ${D.date}</p><h1>${D.name}</h1><p class="lead">${D.lead}</p>
    <div class="row"><button class="go" id="start">작전 시작</button><button id="train">조작 훈련</button><div class="seg" role="group" aria-label="난이도"><button id="easy" aria-pressed="true">기본</button><button id="hard" aria-pressed="false">어려움</button></div></div>
    <p id="diffnote" style="margin-top:8px;font-size:15px;color:var(--soft)"></p>
    <details><summary>수업용: 원하는 단계부터 시작</summary><div class="row" style="margin-top:4px">${D.skips.map(([k, n]) => `<button data-skip="${k}">${n}</button>`).join('')}</div></details></div>`;
  $('ship').innerHTML = [['장전', 's1', ''], ['체력', 's2', 'background:var(--jade)'], ['대장 상태', 's3', 'background:#fff']].map(([n, i, s]) => `<div><b>${n}</b><div class="bar"><i id="${i}" style="${s}"></i></div></div>`).join('') + '<div><b>무기</b><span class="an" id="s4">활</span></div>';
  $('mid').insertAdjacentHTML('beforebegin', '<div id="pipe" hidden aria-hidden="true"><i class="t"></i><i class="r"></i><b></b></div>'); $('joy').setAttribute('aria-label', '조종간. 끌어서 대장을 움직입니다. 키보드는 W A S D 또는 화살표 키');
  let S = Sim.create(), hard = false, mode = 'title', paused = false, rate = 1, sel = 'F', aim = null, hold = false, want = false, path = null, follow = true, msgT = 0, tries = {}, quiz = {}, last = 0, acc = 0, seen = false, jumped = false, endT = 0, noteT = 0;
  let V; try { V = makeLand(cv); ctx.scene(V); } catch (e) { $('start').textContent = '이 기기에서는 3D를 표시할 수 없습니다'; $('start').disabled = true; throw e; }
  const pic = (n, alt) => `<img class="art" src="assets/${D.pre}_${n}.webp" alt="${alt}" width="1260" height="540" onerror="this.remove()">`, film = makeFilm(snd), touch0 = matchMedia('(pointer:coarse)').matches;
  let keyArt = false; { const k = new Image(); k.onload = () => { keyArt = true; }; k.src = `assets/${D.art.key}.webp`; }
  for (const n of jin ? ['scout', 'tower', 'pipe', 'dawn', 'fall'] : ['scout', 'hold', 'cart', 'breach']) setTimeout(() => { new Image().src = `assets/${D.pre}_${n}.webp`; }, 2000);
  snd.music('title'); on('pointerdown', () => audio(), { once: true }); on('keydown', () => audio(), { once: true });
  const who = () => jin ? S.second ? '이광악' : '김시민' : '권율', stop3 = '뒤로 물러나 쉬면 부대의 전력은 단계가 바뀔 때 조금씩 돌아옵니다.';

  // ── 대화 상자 ──
  let back = null;
  function dialog(html) { $('card').classList.remove('wide'); if ($('dlg').hidden) back = document.activeElement; $('card').innerHTML = html; $('dlg').hidden = false; $('card').scrollTop = 0; $('card').focus({ preventScroll: true }); }
  const close = () => { $('dlg').hidden = true; snd.hush(); (back && back.isConnected && back !== document.body ? back : cv).focus({ preventScroll: true }); }, open = () => !$('dlg').hidden, toField = () => cv.focus({ preventScroll: true });
  function info(title, body, btn, cb, art = '', v) { if (v) snd.say(v); dialog(`${art}<h2>${title}</h2>${body}<button class="go" id="ok">${btn}</button>`); $('ok').onclick = () => { close(); cb && cb(); }; }
  function decide(key, title, body, opts, btn, cb, art = '', v) {
    tries[key] ??= 0; if (v) snd.say(v); dialog(`${art}<h2>${title}</h2>${body}<div class="opts">${opts.map((o, i) => `<button data-i="${i}">${o.t}</button>`).join('')}</div><div id="why" role="status"></div>`);
    $('card').querySelectorAll('.opts button').forEach(b => b.onclick = () => {
      const o = opts[b.dataset.i]; b.className = o.ok ? 'yes' : 'no'; $('why').innerHTML = `<p>${o.w}</p>`; if (!o.ok) { tries[key]++; b.disabled = true; return; }
      $('card').querySelectorAll('.opts button').forEach(x => x.disabled = true); $('why').innerHTML += `<button class="go" id="ok">${btn}</button>`; $('ok').onclick = () => { close(); cb(); }; $('ok').focus(); $('ok').scrollIntoView({ block: 'end' });
    });
  }
  function say(t, tone) { const m = $('msg'); m.textContent = t; m.className = tone || ''; m.hidden = false; msgT = tone ? 7 : 5; }

  // ── 진행 ──
  const tall = () => innerWidth < innerHeight ? 1.32 : 1, camTo = (x, z, d, yaw = 0, pitch = .78) => Object.assign(V.C, { x, z, d, yaw, pitch, ox: 0, oy: 0 }), intro = next => { seen = true; snd.music('title'); film.play(D.film[0], next); };
  function begin(at, keep) {
    if (!at && !seen) { audio(); return intro(() => begin()); } const old = tries;
    S = Sim.create({ hard }); window.__S = S; window.__V = V; window.__F = film; if (!keep) jumped = !!at; tries = keep ? old : {}; quiz = {}; aim = path = null; hold = false; sel = 'F'; follow = true; paused = false; acc = endT = 0; tip = null; $('pause').textContent = '멈춤'; audio();
    $('title').hidden = $('rep').hidden = true; $('hud').hidden = false; mode = 'play'; $('msg').hidden = true; snd.music('chase');
    if (at === 'report') { S.result = { sample: 1 }; return report(); }
    camTo(0, -10, 66 * tall()); if (at) enter(at, true); else { hud(); jin ? council4() : council5(); } V.snap();
  }
  function council4() {
    decide('place', '적의 대군이 다가옵니다. 군사가 적은 우리는 어떻게 해야 할까요?', '<p>진주성 동쪽의 마현 고개에 적의 선봉이 나타났습니다. 적은 2만여 명, 성안의 군사는 3,800여 명입니다.</p>', [
      { t: '성문을 열고 나가 벌판에서 먼저 친다', w: '벌판에서는 적은 군사가 쉽게 에워싸입니다. 성벽이 주는 이점도 잃게 됩니다.' },
      { t: '적이 보이는 대로 활과 화약을 모두 쏟아붓는다', w: '화살과 화약은 한정되어 있습니다. 김시민은 싸움에 앞서 화살을 헛되이 쓰지 말라고 했다고 전합니다.' },
      { t: '깃발을 세우고 백성에게 군복을 입혀, 군사가 많아 보이게 한다', ok: 1, w: '그렇습니다. 김시민은 노약자와 부녀자에게도 남자 옷을 입혀 군사가 많아 보이게 했다고 전합니다. 적이 망설이면 막을 시간을 벌 수 있습니다.' }], '성벽으로 달려간다', () => step('bluff'), pic('scout', '성벽 위에 깃발과 허수아비를 세우고, 군복을 입은 백성들이 줄지어 선 삽화'), 'jplace');
  }
  function council5() {
    decide('place', '우리가 한양을 되찾으려면, 어디에 진을 쳐야 할까요?', '<p>평양을 되찾은 명나라 군대는 벽제관에서 져 물러났습니다. 한양에는 많은 일본군이 모여 있습니다. 권율의 군사는 그보다 훨씬 적습니다.</p>', [
      { t: '한양 가까운 넓은 벌판', w: '넓은 벌판에서는 수가 많은 적이 사방에서 에워쌀 수 있습니다.' },
      { t: '한양에서 멀리 떨어진 남쪽의 성', w: '안전하지만 한양의 적을 압박하기 어렵습니다. 권율은 한양을 되찾으려고 일부러 한강을 건넜습니다.' },
      { t: '한양에서 가깝고, 한강을 등진 높은 언덕 행주산성', ok: 1, w: '그렇습니다. 높은 곳에서 내려다보며 싸울 수 있고, 뒤쪽의 한강이 적을 막아 줍니다. 대신 물러설 곳도 없습니다. 그래서 울타리가 꼭 필요합니다.' }], '울타리를 친다', () => step('fence'), pic('scout', '겨울 언덕에서 군사와 승병이 나무 울타리를 세우는 삽화'), 'kplace');
  }
  const BEFORE = {
    dawn: go => decide('feint', '적이 막사를 태우고 물러갑니다. 어떻게 하겠습니까?', '<p>10월 10일 새벽, 적의 진영에 불길이 오르고 군사들이 떠나는 모습이 보입니다.</p>', [
      { t: '성문을 열고 뒤쫓는다', w: '정말 물러가는지 알 수 없습니다. 매복이 있다면 성까지 잃을 수 있습니다.' },
      { t: '승리를 알리고 군사들을 쉬게 한다', w: '적은 바로 그 틈을 노릴 수 있습니다. 확인하기 전에는 경계를 풀면 안 됩니다.' },
      { t: '자리를 지키며 동문과 북문을 더 굳게 막는다', ok: 1, w: '그렇습니다. 물러가는 척한 속임수였습니다. 적은 어둠 속에서 되돌아와 동문과 북문을 한꺼번에 공격했습니다.' }], '맞서 싸운다', go, '', 'jfeint'),
    breach: go => decide('breach', '화살이 바닥났고 서북쪽 울타리가 뚫렸습니다. 어떻게 하겠습니까?', '<p>서북쪽은 승병이 지키는 곳입니다. 적이 바깥 울타리를 넘어 들어오고 있습니다.</p>', [
      { t: '언덕을 버리고 강가로 물러난다', w: '등 뒤는 한강입니다. 한곳이 무너지면 모두가 강으로 밀려납니다.' },
      { t: '본진만 지키고 승병은 스스로 버티게 한다', w: '승병이 무너지면 바깥 울타리 전체가 뒤에서 공격받습니다.' },
      { t: '승병을 도와 뚫린 곳을 막고, 돌을 던지며 버틴다', ok: 1, w: '그렇습니다. 권율이 직접 칼을 들고 나서 군사들을 이끌었고, 화살이 떨어지자 돌을 던지며 싸웠다고 전합니다.' }], '승병을 도우러 간다', go, pic('breach', '뚫린 울타리 앞에서 칼을 든 장수와 승병들이 적을 막는 삽화'), 'kbreach')
  };
  const step = p => { drop(); BEFORE[p] ? BEFORE[p](() => enter(p)) : enter(p); };
  function enter(p, jump) {
    if (p === 'breach') S.boat = 0; if (p === 'last' && jin) { S.second = true; S.P.hp = 100; }
    if (p === 'fence') S.startFence(); else jump && p !== D.order[0] ? S.skipTo(p) : S.start(p); sel = 'F'; aim = path = null; follow = true; look(); hud(); if (p === 'pipe' && rate > 1) $('fast').click(); snd.music(p === 'pipe' ? 'title' : ['bluff', 'fence', 'hold'].includes(p) ? 'chase' : 'battle'); if (jump) V.snap(); PLAY[p]();
  }
  const G1 = () => touch ? '' : K('G') + ' 키나 ', alert1 = t => () => { drum(3); say(t, 'alert'); };
  const PLAY = {
    bluff: () => info('성벽을 돌며 깃발을 세우십시오', `<ol><li>${touch ? '왼쪽 아래 <b>조종간</b>으로' : K('W', 'A', 'S', 'D') + '로'} 김시민을 움직여 <b>노란 원 여섯 곳</b>에 잠깐씩 서 있으십시오.</li><li>${touch ? '<b>전력 질주</b> 버튼을' : K('Shift') + '를'} 누르고 있으면 빨리 달립니다.</li><li>많이 세울수록 첫 공격에 몰려오는 적이 줄어듭니다. 45초 안에 끝내야 합니다.</li></ol>`, '달려간다', null, '', 'jbluff'),
    tower: () => info('적이 높은 산대를 세웠습니다', `<ol><li><b>산대</b>는 나무로 쌓은 높은 대입니다. 그 위에서 성안으로 조총을 쏩니다. <b>총통</b>으로 무너뜨리십시오. ${touch ? '<b>총통으로 바꾸기</b> 버튼을 누릅니다' : K('X') + '로 활과 총통을 바꿉니다'}.</li><li>사다리를 든 적은 <b>활</b>로 빠르게 쏘는 편이 좋습니다.</li><li>${touch ? '아래쪽 이름 버튼으로' : K('2', '3', '4') + '로'} 부대를 골라 적이 뭉친 곳을 짧게 누르면 <b>집중 사격</b>을 합니다. 성벽을 따라 선을 그으면 부대가 그곳으로 옮겨 갑니다.</li><li>${G1()}<b>진천뢰</b> 버튼을 누르면 가까이 몰린 적에게 폭탄을 던집니다.</li></ol>`, '총통을 준비한다', alert1('산대부터 총통으로 무너뜨리십시오!'), pic('tower', '성벽 위의 총통이 나무로 쌓은 산대를 쏘아 무너뜨리는 삽화'), 'jtower'),
    pipe: () => info('달밤에 피리를 붑니다', `<p>밤이 되자 적은 불빛과 함성으로 성안을 흔듭니다. 김시민은 피리를 불게 하여 사람들의 마음을 달랬다고 전합니다.</p><ol style="margin-top:12px"><li>큰 고리가 줄어들어 <b>가운데 원과 겹치는 순간</b> ${touch ? '화면을 누르십시오' : K('G') + '나 ' + K('Space') + '를 누르십시오'}.</li><li>박자가 맞을수록 성안의 사기가 오릅니다. 모두 ${cfg.notes}번입니다.</li><li>성 밖 산 위에서는 의병들이 횃불을 들어 적을 흔듭니다.</li></ol>`, '피리를 분다', null, pic('pipe', '달 밝은 밤, 누각에서 흰옷을 입은 악공이 피리를 불고 군사들이 귀 기울이는 삽화'), 'jpipe'),
    dawn: () => info('적이 되돌아왔습니다', `<ol><li><b>동문</b>(오른쪽)과 <b>북문</b>(왼쪽)으로 적이 함께 몰려옵니다.</li><li>한쪽만 보지 말고 부대를 번갈아 골라 <b>집중 사격</b>하십시오.</li><li>뚫린 곳이 생기면 적을 물리친 뒤 가까이 서서 다시 막으십시오.</li></ol>`, '성벽을 지킨다', alert1('동문과 북문을 함께 지키십시오!'), pic('dawn', '새벽어둠 속에서 횃불을 든 적이 사다리를 들고 성벽으로 몰려오는 삽화'), 'jdawn'),
    last: () => jin ? info('김시민이 총탄에 맞았습니다', `<p>동문 북쪽을 지키던 김시민이 이마에 총탄을 맞고 쓰러졌습니다. 곤양 군수 <b>이광악</b>이 지휘를 이어받아 싸움을 계속했습니다.</p><p>이제 여러분은 이광악이 되어 성을 지킵니다. 금빛 장식의 <b>적장</b>을 총통으로 쏘고, 마지막 공격을 막아 내십시오.</p>`, '지휘를 이어받는다', alert1('노란 고리가 뜨는 적장을 총통으로 쏘십시오!'), pic('fall', '새벽 성벽에서 장수가 손을 들어 군사들을 이끌고, 앞에 투구와 활이 놓인 삽화'), 'jfall') : info('마지막 공격이 옵니다', '<p>적이 남은 힘을 모아 다시 몰려옵니다. 화살을 받은 부대로 집중 사격하고, 적장이 울타리에 닿기 전에 총통으로 쏘십시오.</p>', '끝까지 지킨다', alert1('마지막입니다. 울타리를 지키십시오!')),
    fence: () => info('울타리를 두 겹으로 두르십시오', `<ol><li><b>바깥쪽 노란 점</b>을 따라 언덕에 선을 그으십시오. ${touch ? '손가락으로 끌면 됩니다' : '마우스 왼쪽 버튼을 누른 채 끌면 됩니다'}.</li><li>이어서 <b>안쪽 노란 점</b>을 따라 한 번 더 긋습니다.</li><li>선이 끊겨도 괜찮습니다. 빈 곳만 다시 그으면 됩니다.</li></ol>`, '선을 긋는다', null, '', 'kfence'),
    hold: () => info('아직 쏘지 마십시오', `<p>멀리서 쏘면 화살만 줄어듭니다. 행주에서는 적이 아주 가까이 올 때까지 쏘지 않고 기다렸다고 전합니다.</p><ol style="margin-top:12px"><li>적이 <b>노란 선</b>을 넘어 다가올 때까지 기다립니다.</li><li>가까이 온 적이 <b>8무리</b>를 넘으면 ${touch ? '<b>사격 신호</b> 버튼을 누릅니다' : K('G') + '로 <b>사격 신호</b>를 올립니다'}.</li><li>너무 늦으면 적이 울타리에 닿아 싸움이 저절로 시작됩니다.</li></ol>`, '숨을 죽인다', null, pic('hold', '눈 덮인 언덕에서 울타리 뒤의 군사들이 다가오는 적을 향해 활을 당긴 채 기다리는 삽화'), 'khold'),
    cart: () => info('화차를 쏘십시오', `<ol><li>${G1()}<b>화차</b> 버튼을 누르면 언덕 위의 화차가 <b>적이 가장 많이 뭉친 곳</b>으로 한꺼번에 쏩니다.</li><li>다시 쏘려면 시간이 걸립니다. 준비되면 아끼지 말고 쓰십시오.</li><li>높은 <b>산대</b>가 다가오면 ${touch ? '<b>총통으로 바꾸기</b>를 눌러' : K('X') + '를 눌러 총통으로 바꾸고'} 무너뜨리십시오.</li></ol>`, '화차를 준비한다', alert1('적이 뭉치면 화차를 쏘십시오!'), pic('cart', '눈 덮인 언덕에서 화차가 불을 뿜으며 적진으로 쏘는 삽화'), 'kcart'),
    fire: () => info('울타리에 불이 붙습니다', `<ol><li>횃불을 든 적이 울타리에 불을 지릅니다. <b>먼저 쏘아 막는 것</b>이 가장 좋습니다.</li><li>불이 붙으면 <b>불난 곳으로 달려가 서 있으십시오</b>. 모두 함께 물을 부어 끕니다.</li><li>그대로 두면 울타리가 타서 무너집니다.</li></ol>`, '물을 준비한다', alert1('횃불을 든 적부터 쏘십시오!'), '', 'kfire'),
    breach: () => { say('왼쪽 울타리가 뚫렸습니다! 달려가 승병을 도우십시오. 지금은 돌밖에 없습니다.', 'alert'); drum(5); }
  };

  // ── 조작 ──
  const keys = new Set(), joy = { x: 0, y: 0 }; let run = false;
  const active = () => mode === 'play' && !['council', 'report'].includes(S.phase), fight = () => active() && !['bluff', 'fence', 'pipe'].includes(S.phase), quiet = () => S.phase === 'fence';
  function fire() {
    audio(); if (S.phase === 'pipe') return void S.note(); if (!aim || !active() || quiet() || S.phase === 'bluff') return; if (sel === 'F') { const f = S.fireAt(aim.x, aim.z); if (f === 'far') { hold = false; say('사거리 밖입니다. 흰 원 안쪽을 겨누거나 적이 다가올 때까지 기다리십시오.'); } else if (f === 'hush') { hold = false; say('아직 쏘면 안 됩니다. 적이 모이면 사격 신호를 올리십시오.'); } }
    else { const f = S.focus(sel, aim.x, aim.z); if (f === 'far') say('이 부대의 사거리 밖입니다. 노란 고리나 더 가까운 적을 누르십시오.'); else if (f && guided()) { tip = pickTip(); if (tip && tip.k !== sel) select(tip.k); } }
  }
  function special() {
    audio(); if (!active()) return; if (S.phase === 'pipe') return void S.note(); if (S.wait) { if (!S.signal()) say('적이 아직 멀리 있습니다. 조금만 더 기다리십시오.'); return; } if (!S.training && !cfg.big.in.includes(S.phase)) return;
    const f = S.fireBig(); if (f === 'far') say(jin ? '가까이에 적이 없습니다. 적이 몰린 성벽으로 다가가십시오.' : '화차가 닿는 곳에 적이 없습니다.'); else if (f === 'load') say(`${cfg.big.name}를 준비하고 있습니다.`);
  }
  function swap() { if (sel !== 'F' || !active() || S.dry && S.ammo === 'arrow' && !S.training) { if (S.dry && sel === 'F' && active()) { S.setAmmo('gun'); hud(); } return; } S.setAmmo(S.ammo === 'gun' ? 'arrow' : 'gun'); hud(); say(S.ammo === 'gun' ? '총통으로 바꿨습니다. 산대와 뭉친 적에게 좋습니다.' : S.dry ? '화살이 없어 돌을 던집니다. 가까운 적만 맞힐 수 있습니다.' : '활로 바꿨습니다. 빠르게 쏠 수 있습니다.'); }
  function select(k) { if (k !== 'F' && !S.can(k)) return; sel = k; aim = path = null; hold = want = false; follow = true; hud(); }
  function drawn() {
    let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    if (quiet()) { if (len > 2) for (const l of [0, 1]) { const p = path.filter(q => { const a = W[0].near(q.x, q.z).a, b = W[1].near(q.x, q.z).a; return l ? b < a : a <= b; }); if (p.length > 1) S.build(l, p); } path = null; return; }
    if (len < 6) { aim = path[path.length - 1]; path = null; fire(); return; } const ok = S.line(sel, path); path = null; if (ok) { if (!S.training) say(`${S.squads[sel].name}가 새 자리로 옮겨 갑니다.`); } else say(`${cfg.wallName} 가까이에 선을 그으십시오.`);
  }
  function dots() {
    const o = []; if (quiet()) S.sec.forEach((w, l) => w.forEach((b, i) => { if (!b.built) for (const k of [.2, .7]) { const p = W[l].P((i + k) / NS); o.push({ ...p, c: '#ffd23c' }); } })); if (S.training && mem.guide && !S.squads.B.drawn) for (let i = 0; i < 7; i++) o.push({ ...W[0].P(.52 + i * .03, -.5), c: '#ffd23c' });
    if (path) for (const p of path) o.push({ ...p, c: '#ffffff' }); return o;
  }

  // ── 길잡이(기본 난이도) ──
  let tip = null, tipT = 0; const guided = () => !hard && !S.training && fight() && !S.result && !S.wait;
  const big1 = () => S.live().find(u => (u.type === 'tower' || u.type === 'boss') && Math.hypot(u.x - S.P.x, u.z - S.P.z) < 40), lead = e => { const T = S.flight(Math.hypot(e.x - S.P.x, e.z - S.P.z)), v = S.vel(e); return { x: e.x + v.x * T, z: e.z + v.z * T }; };
  function leaderTip() { let b = null, m = -1e9; for (const e of S.live()) { const p = lead(e), d = Math.hypot(p.x - S.P.x, p.z - S.P.z); if (d > S.reach - 1) continue; const g = S.ammo === 'gun', v = -W[0].near(e.x, e.z).d * .5 - d * .3 + (e.type === 'tower' || e.type === 'boss' ? g ? 40 : -20 : 0) + (e.type === 'torch' ? 14 : 0) + (g ? S.live().filter(u => Math.hypot(u.x - e.x, u.z - e.z) < 4).length * 5 : 0); if (v > m) { m = v; b = p; } } return b && { k: 'F', at: b }; }
  function pickTip() { const c = Q.filter(k => S.can(k) && !(S.squads[k].cd > 0)).map(k => ({ k, at: S.best(k) })).filter(o => o.at && o.at.n >= 2); return c.find(o => o.k === sel) || c.find(o => tip && o.k === tip.k) || (c.length ? c.reduce((a, o) => o.at.n > a.at.n ? o : a) : sel === 'F' ? leaderTip() : null); }
  function trouble() { let b = null, m = 1e9; S.sec.forEach((w, l) => w.forEach((s, i) => { if (!(s.burn > 0 || s.br)) return; const p = W[l].P((i + .5) / NS, -3), d = Math.hypot(p.x - S.P.x, p.z - S.P.z) + (l ? 0 : 0); if (d < m) { m = d; b = { ...p, d, burn: s.burn > 0 }; } })); return b; }
  const N1 = k => k === 'F' ? '대장' : S.squads[k].name, TKEY = k => touch ? `<b>${N1(k)}</b> 버튼을` : `${K(KEYS.indexOf(k) + 1)} (${N1(k)})을`, BIGK = () => touch ? `<b>${cfg.big.name}</b> 버튼을` : K('G') + '를';
  function guide() {
    const now = performance.now(); if (now - tipT > 150) { tipT = now; tip = guided() ? pickTip() : null; } let h = '', hint = null; const p = S.phase, P = S.P, ring = touch ? '노란 고리를 짧게 누르십시오' : '노란 고리를 클릭하십시오', X = touch ? '<b>무기 바꾸기</b> 버튼을' : K('X') + '를', move = touch ? '조종간으로' : K('W', 'A', 'S', 'D') + '로';
    if (!active() || S.training || S.result) return false;
    if (p === 'bluff') { h = `<p class="now">노란 원으로 달려가십시오</p><p>깃발 ${S.stats.flags} / ${S.flags.length}. 원 안에 잠깐 서 있으면 깃발이 올라갑니다.</p>`; if (S.pt < 6) hint = '#joy'; }
    else if (p === 'fence') h = `<p class="now">${S.built[0] < .99 ? '바깥 울타리를 두르십시오' : '이제 안쪽 울타리입니다'}</p><p>노란 점을 따라 선을 그으십시오.</p>`;
    else if (p === 'pipe') h = `<p class="now">${S.pipe.n >= cfg.notes ? '피리 소리가 성안에 퍼집니다' : '고리가 겹칠 때 누르십시오'}</p><p>${touch ? '화면 아무 곳이나 눌러도 됩니다.' : K('G') + '나 ' + K('Space') + '를 누르십시오.'}</p>`;
    else if (S.wait) { const go = S.near >= 8; h = go ? `<p class="now">지금입니다!</p><p>${touch ? '<b>사격 신호</b> 버튼을' : K('G') + '를'} 누르십시오.</p>` : `<p class="now">쏘지 말고 기다리십시오</p><p>가까이 온 적 ${S.near}무리. 8무리가 넘으면 신호합니다.</p>`; if (go) hint = '#sig'; }
    else if (hard) return false;
    else {
      const t = trouble(), b = big1(), c = S.bigReady() && S.bigAt(), goal = S.goals()[0];
      if (P.hp < 30 && S.live().some(u => Math.hypot(u.x - P.x, u.z - P.z) < 9)) { h = `<p class="now">대장이 위험합니다</p><p>${move} 아래쪽으로 물러나십시오.</p>`; hint = '#joy'; }
      else if (goal) { h = '<p class="now">강가로 달려가십시오</p><p>노란 원에 닿으면 화살을 받습니다. 전력 질주를 쓰십시오.</p>'; hint = '#run'; }
      else if (c && c.n >= 3) { h = `<p class="now">${cfg.big.name}를 쏘십시오</p><p>적이 뭉쳐 있습니다. ${BIGK()} 누르십시오.</p>`; hint = '#big'; }
      else if (t && t.burn && t.d > 5) { h = `<p class="now">불난 곳으로 달려가십시오</p><p>${move} 노란 원까지 가서 서 있으면 불이 꺼집니다.</p>`; hint = '#joy'; }
      else if (b && sel === 'F' && S.ammo !== 'gun') { h = `<p class="now">${b.type === 'boss' ? '적장이 나타났습니다' : '산대가 보입니다'}</p><p>${X} 눌러 총통으로 바꾸십시오.</p>`; hint = '#ammo'; }
      else if (tip && tip.k === sel) h = `<p class="now">${sel === 'F' ? b ? '총통으로 무너뜨리십시오' : '지금 쏘십시오' : N1(sel) + ' 집중 사격!'}</p><p>${ring}.</p>`;
      else if (tip) { h = `<p class="now">${N1(tip.k)} 준비 완료</p><p>${TKEY(tip.k)} 고르고 노란 고리를 누르십시오.</p>`; hint = `[data-q=${tip.k}]`; }
      else if (t && t.d > 5) { h = `<p class="now">무너진 곳을 막으십시오</p><p>${move} 노란 원으로 가십시오. 적을 물리친 뒤 서 있으면 다시 막힙니다.</p>`; hint = '#joy'; }
      else if (sel !== 'F') { h = `<p class="now">부대가 준비 중입니다</p><p>그동안 ${TKEY('F')} 골라 직접 쏘십시오.</p>`; hint = '[data-q=F]'; }
      else h = `<p class="now">${S.live().length ? '적이 아직 멀리 있습니다' : '다음 공격을 기다리십시오'}</p><p>${S.live().length ? `적이 오는 쪽 ${cfg.wallName}으로 다가가십시오.`.replace('울타리으로', '울타리로') : '약해진 곳 가까이에 서 있으면 빨리 고쳐집니다.'}</p>`;
    }
    $('coach').hidden = false; if ($('coach').dataset.h !== h) { $('coach').dataset.h = h; $('coach').innerHTML = h; } const el = hint && document.querySelector(hint); document.querySelectorAll('.hint').forEach(e => e !== el && e.classList.remove('hint')); if (el && !el.matches('[aria-pressed=true][data-q]')) el.classList.add('hint'); return true;
  }
  function leadMark() { if (tip && tip.k === sel && guided()) return tip.at; if (hard || !aim || sel !== 'F' || S.wait || !S.training && !fight()) return null; let b = null, d = 9; for (const e of S.live()) { const q = Math.hypot(e.x - aim.x, e.z - aim.z); if (q < d) { d = q; b = e; } } return b && lead(b); }
  function steer() { const has = (...k) => k.some(x => keys.has(x)); let r = joy.x + (has('d', 'arrowright') ? 1 : 0) - (has('a', 'arrowleft') ? 1 : 0), d = joy.y + (has('s', 'arrowdown') ? 1 : 0) - (has('w', 'arrowup') ? 1 : 0); const l = Math.hypot(r, d); if (l > 1) { r /= l; d /= l; } if (l > .1) { follow = true; if (sel !== 'F' && fight()) select('F'); } const c = Math.cos(V.C.yaw), s = Math.sin(V.C.yaw); S.input = quiet() || S.phase === 'pipe' ? { x: 0, z: 0, run: false } : { x: r * c + d * s, z: d * c - r * s, run: run || has('shift') }; }
  function drop() { keys.clear(); run = hold = want = false; path = null; joy.x = joy.y = 0; $('joy').firstElementChild.style.transform = ''; }

  // ── 화면 글 ──
  const bar = (n, i, st = '') => `<div class="g"><div>${n}<b id="g${i}"></b></div><div class="bar"><i id="b${i}" style="${st}"></i></div></div>`, num = (n, i) => `<div class="g"><div>${n}<b id="g${i}"></b></div></div>`;
  function hud() {
    const p = S.phase, tr = S.training, [n, , i] = PH[p] || ['', '', 0], f = tr || fight(), ship = f && sel === 'F'; $('ph').textContent = n; $('steps').innerHTML = Array.from({ length: STEPS }, (_, j) => `<i class="${j < i ? 'on' : ''}"></i>`).join('');
    $('hud').classList.toggle('rush', !tr && f && !S.wait); $('hud').classList.toggle('fleet', !tr && f && !ship); $('joy').style.visibility = tr || p !== 'fence' && p !== 'pipe' && p !== 'council' ? '' : 'hidden'; $('ship').hidden = !(ship || p === 'bluff'); $('pipe').hidden = p !== 'pipe';
    $('squads').innerHTML = f && !S.wait ? KEYS.map(k => `<button data-q="${k}" aria-pressed="${sel === k}">${KEYS.indexOf(k) + 1} ${k === 'F' ? who() : N1(k)}<small></small></button>`).join('') : '';
    const bigOn = tr || cfg.big.in.includes(p); $('acts').innerHTML = (sel === 'F' && (f || p === 'bluff') ? '<button id="run">전력 질주</button>' : '') + (ship && !S.wait ? `<button id="ammo" aria-pressed="${S.ammo === 'gun'}">${S.ammo === 'gun' ? S.dry ? '돌 던지기로' : '활로 바꾸기' : '총통으로 바꾸기'}</button>` : '') + (S.wait ? '<button class="go" id="sig">사격 신호</button>' : '') + (bigOn ? `<button class="go" id="big">${cfg.big.name}<i></i></button>` : '') + (p === 'pipe' ? '<button class="go" id="blow">피리 불기</button>' : '') + (p === 'fence' ? '<button id="doneF">이대로 마치기</button>' : '') + (f && !ship ? '<button disabled id="foc">집중 사격 준비<i></i></button>' : '');
    $('gauges').innerHTML = p === 'bluff' ? bar('세운 깃발', 1) + bar('남은 시간', 2, 'background:#ff7a62') : p === 'fence' ? bar('바깥 울타리', 1) + bar('안쪽 울타리', 2) : p === 'pipe' ? bar('연주', 1) + bar('성안의 사기', 2, 'background:var(--jade)') : S.wait ? bar('가까이 온 적', 1) : p === 'council' ? '' : bar('남은 적', 1, 'background:#ff7a62') + bar(jin ? '성안의 사기' : '산성의 사기', 2, 'background:var(--jade)') + num('뚫린 곳', 3) + num('지금 점수', 5); $('gauges').hidden = p === 'council' || !!tr; keyPanel(); coach();
  }
  const set = (i, t) => { const e = $(i); if (e && e.textContent !== t) e.textContent = t; }, wid = (i, v, k = 'width') => { const e = $(i); if (e) e.style[k] = clamp(v, 0, 100) + '%'; };
  function tick() {
    const p = S.phase, live = S.live().length; if (!S.training) set('obj', PH[p][1]);
    if (p === 'bluff') { set('g1', `${S.stats.flags} / ${S.flags.length}곳`); wid('b1', S.stats.flags / S.flags.length * 100); const T = cfg.phases.bluff.time; set('g2', Math.max(0, Math.ceil(T - S.pt)) + '초'); wid('b2', 100 - S.pt / T * 100); }
    else if (p === 'fence') { for (const l of [0, 1]) { set('g' + (l + 1), Math.round(S.built[l] * 100) + '%'); wid('b' + (l + 1), S.built[l] * 100); } if (S.built.every(v => v > .99) && !path) fenced(); }
    else if (p === 'pipe') { set('g1', `${Math.min(S.pipe.n, cfg.notes)} / ${cfg.notes}`); wid('b1', S.pipe.n / cfg.notes * 100); set('g2', Math.round(S.hold) + ''); wid('b2', S.hold); const d = S.pipe.next - S.pt, r = $('pipe').children[1], on = S.pipe.n < cfg.notes && d < 1.7; r.style.transform = `scale(${1 + Math.max(0, d) * 1.5})`; r.style.opacity = on ? d < 0 ? 1 + d / .6 : 1 : 0; }
    else if (S.wait) { set('g1', `${S.near} / 8무리`); wid('b1', S.near / 8 * 100); }
    else { const n = live + S.toCome(); left0 = Math.max(left0, n); set('g1', n + '무리'); wid('b1', n / left0 * 100); set('g2', Math.max(0, Math.round(S.hold)) + ''); wid('b2', S.hold); set('g3', S.sec.flat().filter(b => b.br).length + '곳'); if ($('g5')) { const P = Sim.now(S, Object.keys(tries).length, Object.values(tries).filter(v => !v).length); set('g5', `${P.total}점`); } }
    $('squads').querySelectorAll('button').forEach(b => { const k = b.dataset.q, t = k === 'F' ? `직접 조종 · ${Math.max(0, Math.round(S.P.hp))}%` : `전력 ${Math.round(S.squads[k].hp)}%`, e = b.lastElementChild; if (e.textContent !== t) e.textContent = t; b.disabled = k !== 'F' && S.squads[k].hp <= 0; });
    if (!S.training && !guide() && !$('coach').hidden) { $('coach').hidden = true; $('coach').dataset.h = ''; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); }
    set('s4', S.ammo === 'gun' ? '총통' : S.dry ? '돌' : '활'); $('s4').classList.toggle('dn', S.ammo === 'gun'); wid('s1', 100 - S.gun / (S.gunMax || 1) * 100); wid('s2', S.stamina * 100); $('s2').style.background = S.tired ? 'var(--red)' : 'var(--jade)'; wid('s3', S.P.hp);
    const f = $('foc'), q = S.squads[sel]; if (f && q) { const c = q.cd / (q.cdMax || 1); f.firstElementChild.style.transform = `scaleX(${c})`; const t = c > 0 ? '집중 사격 준비 중' : '집중 사격 준비됨'; if (f.firstChild.data !== t) f.firstChild.data = t; } const g = $('big'); if (g) g.firstElementChild.style.transform = `scaleX(${S.big / S.bigMax})`;
  }
  let left0 = 1; function fenced() { S.endFence(); drum(4); say('울타리를 둘렀습니다.', 'alert'); left0 = 1; step('hold'); }
  $('squads').onclick = e => { const b = e.target.closest('button'); if (b) { select(b.dataset.q); toField(); } };
  $('acts').onclick = e => { const b = e.target.closest('button'); if (!b || paused) return; if (b.id === 'sig' || b.id === 'big') { special(); toField(); } else if (b.id === 'ammo') { swap(); toField(); } else if (b.id === 'doneF') { if (S.built[0] + S.built[1] < .6) say('아직 울타리가 거의 없습니다. 노란 점을 따라 선을 그으십시오.'); else fenced(); } };
  $('acts').onpointerdown = e => { if (e.target.closest('#run')) { run = true; e.preventDefault(); } if (e.target.closest('#blow') && !paused) { audio(); S.note(); e.preventDefault(); } }; for (const n of ['pointerup', 'pointercancel']) on(n, () => run = false); on('blur', drop); cv.oncontextmenu = e => e.preventDefault();
  { const j = $('joy'), k = j.firstElementChild; let id = null; const mv = e => { if (e.pointerId !== id) return; const r = j.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; k.style.transform = `translate(${x * R * .7}px,${y * R * .7}px)`; }; j.onpointerdown = e => { audio(); id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = mv; j.onpointerup = j.onpointercancel = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; k.style.transform = ''; }; }
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '계속' : '멈춤'; }; $('fast').onclick = () => { if (S.phase === 'pipe' && rate === 1 && mode === 'play') return say('피리를 부는 동안에는 빠르기를 바꿀 수 없습니다.'); rate = rate === 1 ? 2 : 1; $('fast').textContent = rate + '배속'; $('fast').setAttribute('aria-pressed', rate === 2); }; $('follow').onclick = () => { follow = true; V.C.yaw = 0; };
  const sndLabel = () => { $('snd').textContent = ['소리: 꺼짐', '소리: 음악 끔', '소리: 켜짐'][snd.mode]; }; $('snd').onclick = () => { snd.setMode((snd.mode + 2) % 3); sndLabel(); }; sndLabel();

  // ── 조작 안내 ──
  let touch = touch0; const K = (...k) => k.map(x => `<kbd>${x}</kbd>`).join(''); on('pointerdown', e => { const t = e.pointerType !== 'mouse'; if (t !== touch) { touch = t; keyPanel(); coach(); } }, true);
  const HOW = () => touch ? { move: '왼쪽 아래 조종간 끌기', run: '전력 질주 버튼 누르고 있기', fire: '쏠 곳 누르기', ammo: '무기 바꾸기 버튼', big: `${cfg.big.name} 버튼`, pick: '아래쪽 이름 버튼', line: `${cfg.wallName}을 따라 선 긋기`.replace('울타리을', '울타리를'), focus: '적을 짧게 누르기', sig: '사격 신호 버튼', pipe: '박자에 맞춰 화면 누르기', view: '두 손가락으로 끌기', zoom: '두 손가락 벌리기' }
    : { move: K('W', 'A', 'S', 'D') + ' 또는 ' + K('방향키'), run: K('Shift') + ' 누르고 있기', fire: '땅 클릭 또는 ' + K('Space'), ammo: K('X'), big: K('G'), pick: K('1') + ' ~ ' + K('4'), line: `왼쪽 버튼으로 ${cfg.wallName}을 따라 선 긋기`.replace('울타리을', '울타리를'), focus: '적을 짧게 클릭', sig: K('G'), pipe: K('G') + ' 또는 ' + K('Space'), view: '오른쪽 버튼으로 끌기', zoom: '마우스 휠' };
  const LABEL = { move: '대장 움직이기', run: '전력 질주', fire: '조준 사격', ammo: '활과 총통', big: cfg.big.name, pick: '대장·부대 선택', line: '부대 옮기기', focus: '집중 사격', sig: '사격 신호', pipe: '피리 불기', view: '시점 이동', zoom: '확대·축소' }, rows = l => { const h = HOW(); return l.map(a => `<div><span>${LABEL[a]}</span><span>${h[a]}</span></div>`).join(''); };
  let tips = true; function keyPanel() { const v = tips && !S.training && hard && innerWidth > 700 && fight(); $('keys').hidden = !v; if (v) $('keys').innerHTML = rows(sel !== 'F' ? ['line', 'focus', 'pick'] : S.wait ? ['move', 'sig'] : ['move', 'fire', 'ammo', 'big']); }
  $('tip').onclick = () => { tips = !tips; $('tip').textContent = tips ? '안내판 끔' : '안내판 켬'; $('tip').setAttribute('aria-pressed', tips); keyPanel(); };
  $('help').onclick = () => { if (open()) return; info('조작법', `<div class="how"><div><h3>대장을 직접 움직일 때</h3>${rows(['move', 'run', 'fire', 'ammo', 'big'])}</div><div><h3>부대를 지휘할 때</h3>${rows(['pick', 'focus', 'line', jin ? 'pipe' : 'sig'])}</div><div><h3>화면</h3>${rows(['view', 'zoom'])}<div><span>시점 복귀</span><span>${touch ? '시점 복귀 버튼' : K('F')}</span></div>${touch ? '' : `<div><span>회전</span><span>${K('Q', 'E')}</span></div><div><span>멈춤</span><span>${K('P')}</span></div>`}</div><div><h3>잘 지키는 요령</h3><ul style="font-size:15px"><li>산대와 적장은 총통, 사다리를 든 적은 활이 좋습니다.</li><li>세 부대의 집중 사격과 ${cfg.big.name}를 준비되는 대로 번갈아 쓰십시오.</li><li>대장이 가까이 서 있으면 ${jin ? '무너진 성벽이 빨리 고쳐집니다' : '울타리의 불이 꺼지고, 무너진 곳이 빨리 고쳐집니다'}.</li><li>사기가 0이 되거나 대장이 쓰러지면 집니다. 위험하면 아래쪽으로 물러나십시오.</li></ul></div></div>`, '돌아가기'); $('card').classList.add('wide'); };

  // ── 조작 훈련 ──
  let stepN = -1, doneT = 0, mem = {};
  const LESSON = [
    { t: '대장 움직이기', how: ['move', 'run'], d: () => '노란 원까지 대장을 움직이십시오. 전력 질주를 쓰면 빨라집니다.', hint: '#joy', in: () => { mem.goal = { x: 14, z: -2 }; }, ok: () => Math.hypot(S.P.x - 14, S.P.z + 2) < 3.4 },
    { t: '활 쏘기', how: ['fire'], d: () => `${cfg.wallName} 밖의 표적을 ${touch ? '누르십시오' : '클릭하십시오'}.`, in: () => { S.setAmmo('arrow'); S.target('foot', .56, 13); mem.n = S.stats.hits; }, ok: () => S.stats.hits > mem.n },
    { t: '움직이는 적 맞히기', how: ['fire'], d: () => `적이 <b>가는 방향 앞쪽</b>을 쏘십시오.${hard ? '' : ' 노란 고리가 맞힐 자리입니다.'}`, in: () => { S.target('foot', .56, 14, { move: true }); mem.n = S.stats.hits; }, ok: () => S.stats.hits > mem.n },
    { t: '총통으로 산대 부수기', how: ['ammo', 'fire'], d: () => '총통으로 바꾼 뒤 높은 산대를 쏘십시오.', hint: '#ammo', in: () => { S.target('tower', .56, 15); mem.n = S.stats.hits; }, ok: () => S.ammo === 'gun' && S.stats.hits > mem.n },
    { t: '부대 옮기기', how: ['pick', 'line'], d: () => `${N1('B')}를 고르고 ${touch ? '' : '(' + K('3') + ') '}노란 점을 따라 <b>선을 그으십시오</b>.`, hint: '[data-q=B]', in: () => { S.units.length = 0; S.squads.B.drawn = false; mem.guide = 1; }, ok: () => S.squads.B.drawn },
    { t: '집중 사격', how: ['pick', 'focus'], d: () => '부대를 고른 채 적이 뭉친 곳을 짧게 누르십시오.', hint: '[data-q=B]', in: () => { S.target('foot', .6, 11, { group: 4 }); if (sel === 'F') select('B'); }, ok: () => Q.some(k => S.squads[k].cd > 0) },
    { t: cfg.big.name + ' 쓰기', how: ['big'], d: () => `${cfg.big.name}는 가까이 뭉친 적에게 저절로 날아갑니다. 지금 써 보십시오.`, hint: '#big', in: () => { select('F'); S.P.x = 16; S.P.z = -3; S.target('foot', .58, 7, { group: 4 }); S.big = 0; mem.n = S.stats.big; }, ok: () => S.stats.big > mem.n }];
  function train() {
    snd.hush(); snd.music('title'); S = Sim.create({ hard }); window.__S = S; window.__V = V; S.train(); sel = 'F'; aim = path = tip = null; hold = false; follow = true; paused = false; acc = 0; rate = 1; $('fast').textContent = '1배속'; $('pause').textContent = '멈춤'; audio(); if (open()) close(); $('title').hidden = $('rep').hidden = true; $('hud').hidden = false; mode = 'play'; $('msg').hidden = true; camTo(0, -8, 62 * tall()); V.snap(); hud(); goL(0); toField();
  }
  function goL(i) { stepN = i; doneT = 0; mem = {}; if (i >= LESSON.length) return graduate(); LESSON[i].in(); hud(); }
  function coach() {
    const l = S.training && LESSON[stepN]; if (!l) { guide(); return; } $('coach').hidden = false; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); $('coach').dataset.h = ''; $('ph').textContent = l.t; $('obj').textContent = `조작 훈련 ${stepN + 1} / ${LESSON.length}`; $('steps').innerHTML = LESSON.map((_, i) => `<i class="${i <= stepN ? 'on' : ''}"></i>`).join('');
    $('coach').innerHTML = doneT ? '<p class="ok">잘했습니다! 다음으로 넘어갑니다.</p>' : `<p>${l.d()}</p><div class="kv">${rows(l.how)}</div><div class="row"><button id="skip1">이 단계 넘기기</button><button id="skipall">훈련 마치기</button></div>`; if (!doneT) { $('skip1').onclick = () => { goL(stepN + 1); toField(); }; $('skipall').onclick = graduate; if (l.hint) document.querySelector(l.hint)?.classList.add('hint'); }
  }
  function lesson(dt) { if (doneT) { if ((doneT -= dt) <= 0) goL(stepN + 1); return; } if (LESSON[stepN]?.ok(dt)) { doneT = 1.3; drum(2); coach(); } }
  const store = (k, v) => { try { return v === undefined ? localStorage.getItem(cfg.id + k) : localStorage.setItem(cfg.id + k, v); } catch { return null; } };
  function graduate() { store('-trained', '1'); drop(); info(stepN >= LESSON.length ? '훈련을 마쳤습니다' : '훈련을 끝냅니다', '<p>전투 중에도 <b>조작법</b> 버튼으로 다시 볼 수 있습니다.</p>', '실전 작전 시작', () => begin()); $('card').insertAdjacentHTML('beforeend', ' <button id="retrain">훈련 다시 하기</button>'); $('retrain').onclick = train; }
  function welcome() { if (store('-trained') || store('-seen')) return begin(); store('-seen', '1'); info('이번에는 육지에서 싸웁니다', '<p>배 대신 대장을 직접 움직이고, 활과 총통을 바꿔 가며 성을 지킵니다. 조작을 먼저 익혀 두면 훨씬 쉽습니다. 1~2분쯤 걸립니다.</p>', '조작 훈련부터 하기', train); $('card').insertAdjacentHTML('beforeend', ' <button id="now">바로 작전 시작</button>'); $('now').onclick = () => { close(); begin(); }; }
  $('train').onclick = train; $('start').onclick = () => { audio(); intro(welcome); }; document.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => { const t = b.textContent; b.textContent = '전장 준비 중'; setTimeout(() => { begin(b.dataset.skip); b.textContent = t; }, 40); });
  const NOTE = ['기본: 쏠 곳과 달려갈 곳을 노란 표시로 알려 줍니다.', '어려움: 도움 표시가 없고, 적이 더 많고 거셉니다.']; $('diffnote').textContent = NOTE[0]; for (const [id, h] of [['easy', false], ['hard', true]]) $(id).onclick = () => { hard = h; $('easy').setAttribute('aria-pressed', !h); $('hard').setAttribute('aria-pressed', h); $('diffnote').textContent = NOTE[+h]; };
  const code = e => { const c = e.code || ''; return c === 'Space' ? ' ' : c.startsWith('Shift') ? 'shift' : c.replace(/^(Key|Digit|Numpad)/, '').toLowerCase(); };
  on('keydown', e => {
    if (mode !== 'play' || open() || e.ctrlKey || e.metaKey) return; const k = code(e); if (k === ' ') { if (e.target.tagName === 'BUTTON' && S.phase !== 'pipe') return; e.preventDefault(); if (!e.repeat && !paused) { if (S.phase === 'pipe') S.note(); else if (sel === 'F') hold = want = true; else fire(); } }
    else if (/^[1-4]$/.test(k)) { if (KEYS[k - 1] && (S.training || fight() && !S.wait)) select(KEYS[k - 1]); } else if (k === 'q') V.C.yaw += .2; else if (k === 'e') V.C.yaw -= .2; else if (k === 'p') $('pause').click(); else if (k === 'f') $('follow').click(); else if (k === 'g') { if (!e.repeat && !paused) special(); } else if (k === 'x') { if (!e.repeat && !paused) swap(); } else { if (k.startsWith('arrow')) e.preventDefault(); keys.add(k); }
  }); on('keyup', e => { keys.delete(code(e)); if (e.code === 'Space') hold = false; });
  const pt = new Map(); let pinch = 0, pan = false; const ready = () => active() && !open() && !paused;
  function shift(dx, dy) { follow = false; const s = V.C.d / cv.clientHeight * .95, c = Math.cos(V.C.yaw), n = Math.sin(V.C.yaw); V.C.x = clamp(V.C.x - (dx * c + dy * n) * s, -60, 60); V.C.z = clamp(V.C.z - (dy * c - dx * n) * s * 1.2, -80, 30); }
  cv.onpointerdown = e => { if (mode !== 'play' || open()) return; audio(); cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size > 1) { hold = false; path = null; pinch = 0; return; } pan = e.button > 0; if (pan || !ready()) return; if (S.phase === 'pipe') return void S.note(); const w = V.pick(e.clientX, e.clientY); if (!w) return; if (quiet() || sel !== 'F') path = [w]; else { aim = w; hold = want = true; } };
  cv.onpointermove = e => {
    const p = pt.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && ready()) aim = V.pick(e.clientX, e.clientY); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) V.C.d = clamp(V.C.d * pinch / d, 26, 130); pinch = d; shift(dx / 2, dy / 2); return; }
    if (pan) return shift(dx, dy); const w = V.pick(e.clientX, e.clientY); if (!w) return; aim = w; if (path) { const l = path[path.length - 1]; if (path.length < 140 && Math.hypot(w.x - l.x, w.z - l.z) > 1.4) path.push(w); }
  };
  cv.onpointerup = e => { if (!pt.delete(e.pointerId)) return; hold = false; if (path) ready() ? drawn() : path = null; }; cv.onpointercancel = e => { pt.delete(e.pointerId); hold = false; path = null; }; cv.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'play') V.C.d = clamp(V.C.d * Math.exp(e.deltaY * .001), 26, 130); }, { passive: false });

  // ── 지도와 이름 ──
  const mp = $('map'), mg = mp.getContext('2d'), base = document.createElement('canvas'), mx = x => (x + 60) / 120 * 276, mz = z => (z + 108) / 156 * 360; base.width = 276; base.height = 360;
  { const g = base.getContext('2d'); for (let j = 0; j < 180; j++) for (let i = 0; i < 138; i++) { const x = i / 138 * 120 - 60, z = j / 180 * 156 - 108, h = Sim.height(x, z), d = W[0].near(x, z).d; g.fillStyle = h < -.9 ? '#2c7184' : d < 0 && z < 23 ? '#c9b182' : h > 6 ? '#6f6a4c' : '#8b8457'; g.fillRect(i * 2, j * 2, 2, 2); } g.lineWidth = 5; g.strokeStyle = jin ? '#ece6d6' : '#5b3a1e'; for (const w of W) { g.beginPath(); w.pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](mx(x), mz(z))); g.stroke(); } g.font = '21px "Song Myung",serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(jin ? '남강' : '한강', 138, 322); }
  function map() { mg.drawImage(base, 0, 0); S.sec.forEach((w, l) => w.forEach((b, i) => { if (b.br || b.burn > 0) { const p = W[l].P((i + .5) / NS); mg.fillStyle = b.br ? '#d23c2a' : '#ffae3c'; mg.beginPath(); mg.arc(mx(p.x), mz(p.z), 8, 0, 7); mg.fill(); } })); for (const u of S.live()) { mg.fillStyle = '#ff5a40'; const r = u.type === 'tower' || u.type === 'boss' ? 6 : 3.4; mg.fillRect(mx(u.x) - r, mz(u.z) - r, r * 2, r * 2); } for (const k of Q) { const q = S.squads[k]; if (q.hp > 0) for (const m of q.men) { mg.fillStyle = k === sel ? '#fff' : '#3f7fc4'; mg.fillRect(mx(m.x) - 2.5, mz(m.z) - 2.5, 5, 5); } } mg.fillStyle = '#ffd23c'; mg.beginPath(); mg.arc(mx(S.P.x), mz(S.P.z), 7, 0, 7); mg.fill(); mg.strokeStyle = '#fff'; mg.lineWidth = 2; const w = V.C.d * 1.5; mg.strokeRect(mx(V.C.x) - w * .8, mz(V.C.z) - w * .5, w * 1.6, w); }
  mp.onclick = e => { const r = mp.getBoundingClientRect(); follow = false; V.C.x = (e.clientX - r.left) / r.width * 120 - 60; V.C.z = (e.clientY - r.top) / r.height * 156 - 108; };
  $('tags').innerHTML = D.tags.map(t => `<span>${t[0]}</span>`).join('') + '<span style="color:var(--gold)">적장</span>'; const tagEl = [...$('tags').children];
  function tags() { const b = S.live().find(u => u.type === 'boss'); [...D.tags, b ? ['', b.x, 6, b.z] : null].forEach((t, i) => { const e = tagEl[i], p = t && V.project(t[1], t[2], t[3]), v = p && mode === 'play' && !open() && p.ok && p.x > 10 && p.x < innerWidth - 70 && p.y > 80 && p.y < innerHeight - 120; e.style.display = v ? '' : 'none'; if (v) e.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; }); }

  // ── 작전 보고서 ──
  const REP = jin ? {
    quiz: [['일본군이 진주성을 차지하려 한 까닭으로 알맞은 것은?', ['전라도로 들어가는 길목이어서', '한양과 가장 가까운 성이어서', '명나라와 맞닿은 곳이어서'], 0, '바닷길이 막히자 일본군은 육지로 전라도에 들어가려 했습니다. 진주는 그 길목이었습니다.'], ['김시민이 군사가 많아 보이게 하려고 쓴 방법은?', ['적의 군복을 빼앗아 입혔다', '노약자와 부녀자에게도 남자 옷을 입혔다', '성 밖에 가짜 성을 지었다'], 1, '성안의 백성까지 함께 나서 군세를 크게 보이게 했다고 전합니다.'], ['성 밖에서 횃불과 호각으로 적을 흔든 사람들은?', ['명나라의 기병', '조선 수군', '곽재우 등이 보낸 의병'], 2, '곽재우 휘하의 심대승을 비롯한 의병들이 성 밖에서 도왔습니다.'], ['1593년 6월 진주에서 일어난 일은?', ['일본군이 다시 공격해 성이 함락되었다', '조선과 일본이 평화 조약을 맺었다', '권율이 도원수에 올랐다'], 0, '훨씬 큰 일본군이 다시 쳐들어와 진주성은 함락되고 많은 군사와 백성이 목숨을 잃었습니다.', 1], ['임진왜란 3대 대첩을 바르게 묶은 것은?', ['한산도 대첩, 명량 대첩, 노량 해전', '한산도 대첩, 진주 대첩, 행주 대첩', '진주 대첩, 평양성 전투, 노량 해전'], 1, '한산도, 진주, 행주에서 거둔 승리를 임진왜란 3대 대첩이라고 부릅니다. 한산도, 명량, 노량은 흔히 이순신의 3대 대첩으로 꼽습니다.']],
    cmp: [['진주성의 군사', 3800, '3,800여 명'], ['쳐들어온 일본군', 20000, '2만여 명']], cmpMax: 26000, talk: ['김시민은 군사와 백성 모두에게 어떤 역할을 맡겼습니까? 성안 사람들의 마음을 모으는 일은 왜 중요했을까요?', '성안의 군사만으로 이길 수 있었을까요? 성 밖 의병의 도움이 어떤 효과를 냈는지 이야기해 봅시다.', '이듬해 진주성은 끝내 함락되었습니다. 첫 번째 싸움과 두 번째 싸움의 결과가 달라진 까닭을 조사해 봅시다.'],
    fact: ['1592년 음력 10월 초, 엿새쯤 이어진 싸움', '김시민이 화약과 총통을 미리 마련하고, 백성에게 남자 옷을 입힌 일', '적이 높은 산대를 세우고, 현자총통이 이를 맞힌 일', '밤에 악공에게 피리를 불게 한 일, 의병의 횃불과 호각', '적이 물러가는 척하다 동문과 북문을 공격한 일', '김시민이 총탄에 맞고 이광악이 지휘를 이어받은 일'],
    game: ['<b>군사의 수:</b> 일본군은 2만여 명 또는 3만여 명, 조선군은 3,700여 명 또는 3,800여 명으로 자료마다 다릅니다. 게임에서는 여러 명을 한 무리로 줄여 나타냈습니다.', '<b>깃발 여섯 곳</b>과 피리의 박자, 진천뢰를 던지는 방식은 게임을 위한 구성입니다.', '<b>지휘관의 부상:</b> 플레이 결과와 관계없이 일어납니다. 김시민이 세상을 떠난 날은 자료마다 다르게 전합니다.', '<b>적장:</b> 이광악 쪽의 총에 적장이 쓰러졌다고 전하지만, 게임의 모습과 위치는 꾸민 것입니다.', '성의 모양, 문의 위치, 싸운 시간은 단순하게 바꾸었습니다. 오늘날의 촉석루는 뒤에 다시 지은 건물입니다.'],
    src: '날짜는 음력입니다. 싸움이 끝난 날을 10일로 적은 자료와 11일로 적은 자료가 있습니다. 논개 이야기는 뒷날의 기록과 전설로 전해집니다.', links: [['진주전투(한국민족문화대백과사전)', 'https://encykorea.aks.ac.kr/Article/E0054918'], ['김시민(한국민족문화대백과사전)', 'https://encykorea.aks.ac.kr/Article/E0009658'], ['진주 대첩(우리역사넷)', 'https://contents.history.go.kr/mobile/hm/view.do?levelId=hm_079_0050']], again: 'dawn', againT: '새벽 총공격부터 다시', win: '진주성을 지켜 냈습니다. 위장과 총통, 성안 사람들의 마음, 성 밖 의병의 도움이 함께 만든 승리입니다. 그러나 김시민은 끝내 일어나지 못했습니다.'
  } : {
    quiz: [['권율이 행주산성에 진을 친 까닭은?', ['부산의 일본군을 막으려고', '한양을 되찾으려고', '명나라로 피란하려고'], 1, '권율은 한양을 되찾으려고 한강을 건너 행주산성에 들어갔습니다.'], ['행주산성의 지형에 대한 설명으로 알맞은 것은?', ['뒤쪽에 한강을 둔 높은 언덕이다', '사방이 넓은 벌판이다', '바다로 둘러싸인 섬이다'], 0, '높은 곳에서 싸울 수 있고 뒤를 강이 막아 주지만, 물러설 곳도 없는 자리였습니다.'], ['행주에서 승병을 이끈 사람은?', ['곽재우', '이광악', '처영'], 2, '승려 처영이 이끄는 승병이 함께 싸웠습니다.'], ['‘행주치마’라는 말에 대한 설명으로 알맞은 것은?', ['행주 대첩 때 처음 생긴 말이라는 기록이 있다', '행주 대첩보다 앞선 시기의 책에 이미 나온다', '명나라에서 들어온 말이다'], 1, '1517년의 『사성통해』, 1527년의 『훈몽자회』 같은 책에 이미 나오는 말입니다. 행주 대첩에서 유래했다는 이야기는 뒤에 붙은 것으로 봅니다.', 1], ['일어난 순서대로 바르게 늘어놓은 것은?', ['행주 대첩 → 진주 대첩 → 한산도 대첩', '진주 대첩 → 한산도 대첩 → 행주 대첩', '한산도 대첩 → 진주 대첩 → 행주 대첩'], 2, '한산도 1592년 7월, 진주 1592년 10월, 행주 1593년 2월입니다. 모두 음력입니다.']],
    cmp: [['권율이 거느린 군사', 2300, '2,300여 명 (승병 등을 더하면 더 많음)'], ['쳐들어온 일본군', 30000, '3만여 명']], cmpMax: 38000, talk: ['강을 등지고 진을 치면 어떤 점이 좋고 어떤 점이 위험할까요? 명량에서 이순신이 고른 자리와 비교해 봅시다.', '관군, 승병, 백성은 각각 어떤 역할을 했습니까? 왜 스님들까지 싸움에 나섰을까요?', '행주치마 이야기처럼 사실과 다르게 알려진 역사 이야기가 널리 퍼지는 까닭은 무엇일까요?'],
    fact: ['1593년 음력 2월 12일 새벽부터 이어진 싸움, 3만여 명의 일본군', '나무 울타리를 두 겹으로 두른 일', '적이 가까이 올 때까지 쏘지 않고 기다린 일', '화차를 쓴 일, 울타리에 붙은 불을 물로 끈 일', '승병이 지키던 서북쪽이 위험해지자 권율이 직접 나선 일', '화살이 떨어졌을 때 배로 화살이 도착한 일, 돌을 던지며 싸운 일'],
    game: ['<b>군사의 수:</b> 권율의 군사는 2,300여 명, 4,000여 명, 승병 등을 합쳐 1만 명 가까이로 자료마다 다릅니다.', '<b>화차의 수:</b> 40대에서 300대까지 자료마다 달라, 게임에서는 세 대로 나타냈습니다.', '<b>화살을 가져온 사람</b>도 이빈 또는 정걸로 다르게 전합니다. 그래서 이름을 적지 않았습니다.', '<b>일곱 번의 공격</b>은 다섯 단계로 줄였습니다. 적이 물러난 순서와 시간도 단순하게 바꾸었습니다.', '사격 신호와 노란 선, 불을 끄는 방식, 언덕과 울타리의 모양은 게임을 위한 구성입니다.', '백성과 여성들이 앞치마로 돌을 날랐다는 이야기는 널리 알려져 있지만, 당시 기록으로 확인되는 내용인지는 분명하지 않아 게임에서는 다루지 않았습니다.'],
    src: '날짜는 음력입니다. 적의 피해와 우리 군사의 수는 자료마다 차이가 큽니다. 게임의 점수는 실제 전과를 그대로 나타낸 것이 아닙니다.', links: [['행주대첩(한국민족문화대백과사전)', 'https://encykorea.aks.ac.kr/Article/E0062859'], ['행주치마(한국민족문화대백과사전)', 'https://encykorea.aks.ac.kr/Article/E0062862'], ['행주 대첩(우리역사넷)', 'https://contents.history.go.kr/mobile/hm/view.do?levelId=hm_079_0060']], again: 'breach', againT: '뚫린 울타리부터 다시', win: '행주산성을 지켜 냈습니다. 두 겹의 울타리와 화차, 끝까지 버틴 군사와 승병이 만든 승리입니다. 한양을 되찾을 길이 열렸습니다.'
  };
  REP.game.push('삽화, 음악, 효과음, 해설 음성은 AI로 만들었습니다. 갑옷과 무기, 깃발의 세부는 상상도입니다.');
  function record(total) { if (S.skipped) return '중간 단계부터 시작한 기록은 최고 점수에 넣지 않습니다.'; const k = '-best-' + (hard ? 'hard' : 'easy'), n = hard ? '어려움' : '기본', v = store(k), old = v === null || v === undefined ? null : +v; if (old === null || total > old) store(k, total); return old === null ? `${n} 난이도의 첫 기록입니다.` : total > old ? `${n} 난이도 최고 점수를 새로 세웠습니다. (이전 ${old}점)` : `${n} 난이도 최고 점수는 ${old}점입니다.`; }
  function report() { if (!S.result.sample && S.result.ok && !jumped) { mode = 'report'; $('hud').hidden = true; $('pipe').hidden = true; if (open()) close(); snd.music('title'); return film.play(D.film[1], debrief); } debrief(); }
  function debrief() {
    mode = 'report'; S.phase = 'report'; $('hud').hidden = true; if (open()) close(); const r = S.result, s = S.stats, sample = r.sample, won = !sample && r.ok, QZ = REP.quiz.filter(q => won || !q[4]), judged = Object.keys(tries).length, first = Object.values(tries).filter(v => !v).length, P = sample ? null : Sim.score(S, judged, first), best = P && record(P.total), A = P && Sim.review(S, judged, first);
    snd.music('title'); if (!sample) snd.say(D.voice[+!r.ok]); const why = r.ok ? REP.win : WHY(), cmp = (n, a, t) => `<div class="r"><b>${n}</b><div class="l h"><i style="width:${a / REP.cmpMax * 62}%"></i><span>${t}</span></div></div>`;
    $('rep').innerHTML = `${sample || r.ok ? `<img class="art" src="assets/${D.art.win[0]}.webp" alt="${D.art.win[1]}" width="1260" height="540" onerror="this.remove()">` : ''}<div class="in"><h1>${sample ? '작전 보고서' : r.ok ? P.total >= 90 ? '빛나는 승리' : '승리' : '패배'}</h1><p style="margin-top:12px;max-width:42em">${sample ? '전투를 건너뛰어 실제 역사 기록만 표시합니다.' : why}</p>
      ${P ? `<div class="mark"><div class="seal" role="img" aria-label="등급 ${P.grade}"><div><b>${P.grade}</b><span>등급</span></div></div><div><div class="pts">${P.total}<small> / 100점</small></div><p style="font-size:18px;margin-top:6px">${P.title}</p><div class="scale" aria-hidden="true"><i style="width:${P.total}%"></i>${Sim.GRADES.filter(g => g[1]).map(g => `<span style="left:${g[1]}%"><em>${g[0]}</em></span>`).join('')}</div>
        <p>${P.next ? `<b>${P.next.grade}등급까지 ${P.next.need}점</b> 남았습니다.` : '가장 높은 등급입니다.'}</p><p style="font-size:15px;color:var(--soft);margin-top:4px">${best}${P.capped ? ' 패배하면 49점을 넘을 수 없습니다.' : ''}${P.scaled ? ' 건너뛴 단계는 빼고 100점으로 환산했습니다.' : ''}</p></div></div>
      <div class="its">${P.items.map(i => `<div><b>${i.name}</b><div class="bar"><i style="width:${i.got / i.max * 100}%"></i></div><b>${i.got} / ${i.max}</b><small>${i.note}</small></div>`).join('')}</div>
      ${A.bad.length ? `<h2>${P.total >= 90 ? '더 다듬을 점' : '다음 판에는 이렇게'}</h2><ol class="adv">${A.bad.map(a => `<li><h3>${a.t}</h3><p>${a.d}</p><p class="do">${a.how}</p></li>`).join('')}</ol>` : ''}${A.good.length ? `<h2>잘한 점</h2><ul>${A.good.map(g => `<li>${g}</li>`).join('')}</ul>` : ''}
      <div class="end" style="margin:24px 0 0"><button class="go" id="again2">${REP.againT}</button></div>` : ''}<h2>실제 싸움의 군사 수</h2><div class="cmp">${REP.cmp.map(c => cmp(...c)).join('')}</div>
      ${won ? `<h2>${D.name}, 그 뒤</h2><button id="refilm">이후의 역사 영상 다시 보기</button>` : sample ? '' : `<p style="margin-top:18px">싸움에서 이기면 ${D.name} 이후의 역사를 영상으로 볼 수 있습니다.</p>`}
      <h2>확인 문제 <span id="qn" style="font-size:.7em;color:var(--gold)"></span></h2><div id="qz">${QZ.map((q, i) => `<div class="qz"><p>${q[0]}</p><div>${q[1].map((o, j) => `<button data-q="${i}" data-o="${j}">${o}</button>`).join('')}</div><em hidden>${q[3]}</em></div>`).join('')}</div><h2>함께 토론하기</h2><ol>${REP.talk.map(t => `<li>${t}</li>`).join('')}</ol>
      <div class="two"><div><h2>역사 기록에 따른 부분</h2><ul>${REP.fact.map(t => `<li>${t}</li>`).join('')}</ul></div><div><h2>게임을 위해 바꾼 부분</h2><ul>${REP.game.map(t => `<li>${t}</li>`).join('')}</ul></div></div>
      <h2>역사 자료</h2><p class="src">${REP.src}</p><p class="src">더 읽기: ${REP.links.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ')}</p><div class="end"><button class="go" id="again">다시 도전</button><button id="copy">결과 복사</button><button id="home">처음 화면</button></div><p id="cp" role="status"></p></div>`;
    $('rep').hidden = false; $('rep').scrollTop = 0; ctx.app.extras($('rep').querySelector('.in'));
    $('qz').onclick = e => { const b = e.target.closest('button'); if (!b) return; const q = b.dataset.q; quiz[q] = +b.dataset.o === QZ[q][2]; $('qn').textContent = `${Object.values(quiz).filter(Boolean).length} / ${QZ.length} 정답`; const box = b.closest('.qz'); box.querySelectorAll('button').forEach(x => { x.disabled = true; if (+x.dataset.o === QZ[q][2]) x.className = 'yes'; else if (x === b) x.className = 'no'; }); box.querySelector('em').hidden = false; };
    $('again').onclick = () => begin(); $('home').onclick = home; if (P) $('again2').onclick = () => begin(REP.again); if (won) $('refilm').onclick = () => { snd.hush(); film.play(D.film[1], () => { }); };
    $('copy').onclick = async () => { const t = `${D.name} 작전 보고서\n${sample ? '' : `등급: ${P.grade} (${P.total}점 / 100점, ${hard ? '어려움' : '기본'}${S.skipped ? ', 중간 단계부터 시작' : ''})\n결과: ${r.ok ? '승리' : '패배'}\n${P.items.map(i => `- ${i.name} ${i.got}/${i.max}`).join('\n')}\n${judged ? `작전 판단 첫 시도 정답 ${first}/${judged}\n` : ''}`}확인 문제 ${Object.values(quiz).filter(Boolean).length}/${QZ.length} (푼 문제 ${Object.keys(quiz).length})`; try { await navigator.clipboard.writeText(t); $('cp').textContent = '복사했습니다. 과제 제출란에 붙여 넣으십시오.'; } catch { $('cp').style.whiteSpace = 'pre-line'; $('cp').textContent = '자동 복사가 막혀 있습니다. 아래 내용을 직접 복사하십시오.\n' + t; } };
  }
  const WHY = () => S.why === 'leader' ? `${who()}이 쓰러져 지휘가 무너졌습니다. 적이 바짝 다가오면 아래쪽으로 물러나 거리를 두십시오.` : S.why === 'men' ? `세 부대가 모두 물러났습니다. 멀리서 총을 쏘는 적과 산대를 총통으로 먼저 무너뜨리십시오.` : `적이 본진까지 들어와 사기가 바닥났습니다. ${cfg.wallName}이 뚫리기 전에 약해진 곳으로 부대를 옮기고, 집중 사격과 ${cfg.big.name}를 자주 쓰십시오.`.replace('울타리이', '울타리가');
  function home() { mode = 'title'; snd.hush(); snd.music('title'); titleScene(); $('rep').hidden = $('hud').hidden = true; $('title').hidden = false; }
  function titleScene() { S = Sim.create(); camTo(6, -4, 58, .35, .45); V.snap(); }

  // ── 매 프레임 ──
  const later = f => setTimeout(() => { if (!ctx.dead) f(); }, 0);
  function events() {
    for (const e of S.ev) {
      if (e.k === 'msg') { if (mode === 'play') say(e.text, e.tone); } else if (V.fx[e.k]) V.fx[e.k](e); if (mode !== 'play') continue; const near = e.x === undefined ? 1 : clamp(1 - Math.hypot(e.x - V.C.x, e.z - V.C.z) / 120, .15, 1);
      if (e.k === 'shot') { snd.cannon(near); V.shake(.08 * near); } else if (e.k === 'bow') snd.bow(near); else if (e.k === 'big') { drum(1); if (!jin) { snd.cannon(1); V.shake(.2); } } else if (e.k === 'volley') { snd.bow(near); drum(1); } else if (e.k === 'burst') { snd.cannon(near); V.shake(.2 * near); } else if (e.k === 'hit' && !e.small) snd.hit(near); else if (e.k === 'crash') { snd.sink(near); V.shake(.25 * near); say('산대를 무너뜨렸습니다!'); } else if (e.k === 'musket') snd.musket(near); else if (e.k === 'drum') drum(2);
      else if (e.k === 'breach') { snd.sink(near); drum(3); say(`${cfg.wallName}이 뚫렸습니다! 달려가 막으십시오.`.replace('울타리이', '울타리가'), 'alert'); } else if (e.k === 'fixed') { drum(1); say('무너진 곳을 다시 막았습니다.'); } else if (e.k === 'lit') say('울타리에 불이 붙었습니다! 노란 원으로 달려가십시오.', 'alert'); else if (e.k === 'doused') { snd.splash(1); say('불을 껐습니다.'); } else if (e.k === 'flag') { drum(1); say(`깃발을 세웠습니다. (${e.n} / 6)`); }
      else if (e.k === 'note') { if (e.ok) snd.flute(e.i); const b = $('pipe').lastElementChild; b.textContent = e.ok ? '좋습니다' : '조금 빗나갔습니다'; b.className = e.ok ? 'y' : ''; noteT = .8; } else if (e.k === 'sprung') { drum(5); snd.music('battle'); hud(); say(e.auto ? '적이 울타리에 닿았습니다! 싸움이 시작됩니다.' : `한꺼번에 쏘았습니다! 가까이 온 적이 크게 흔들립니다.`, 'alert'); }
      else if (e.k === 'boss') say('적장을 쓰러뜨렸습니다! 적이 흔들립니다.', 'alert'); else if (e.k === 'boat') { drum(3); snd.say('kboat'); say('화살을 실은 배가 닿았습니다! 강가의 노란 원으로 달려가십시오.', 'alert'); } else if (e.k === 'arrows') { drum(4); hud(); say('화살을 받았습니다! 모든 부대가 다시 활을 쏩니다.', 'alert'); } else if (e.k === 'next') { const i = D.order.indexOf(e.from); left0 = 1; later(() => step(D.order[i + 1])); }
    } S.ev.length = 0;
  }
  let frT = 0; function framing(now) { if (now - frT < 250) return; frT = now; const t = $('top').getBoundingClientRect(), s = $('side').getBoundingClientRect(), h = $('hands').getBoundingClientRect(), w = innerWidth, H = innerHeight; if (w < H) { V.C.ox = 0; V.C.oy = clamp((t.bottom + h.top) / 2 - H / 2, -H * .12, H * .12); } else { V.C.ox = clamp((t.right + s.left) / 2 - w / 2, 0, w * .13); V.C.oy = 0; } }
  function look() { // 우리 편과 다가오는 적이 함께 보이게 한다
    const P = S.P, p = S.phase, k = tall(); if (p === 'fence') Object.assign(V.C, { x: 0, z: 1, d: Math.max(80, 74 * innerHeight / innerWidth), pitch: innerWidth < innerHeight ? 1.15 : .95 }); else if (p === 'pipe') Object.assign(V.C, { x: 10, z: -14, d: 82 * k, pitch: .5 }); else if (p === 'bluff') Object.assign(V.C, { x: P.x * .85, z: P.z - 9, d: 62 * k, pitch: .74 });
    else if (S.goals().length) Object.assign(V.C, { x: P.x * .8, z: P.z - 1, d: 60 * k }); else if (sel === 'F') Object.assign(V.C, { x: P.x * .85, z: P.z - 16, d: 68 * k, pitch: .74 }); else { const q = S.squads[sel], c = W[q.l].P((q.s0 + q.s1) / 2, 9); Object.assign(V.C, { x: c.x * .9, z: c.z, d: 66 * k, pitch: .85 }); }
  }
  function frame(now) {
    if (ctx.dead) return; const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; const run = mode === 'title' && !keyArt || mode === 'play' && !paused && !open(); let sim = 0;
    if (run && mode === 'play') { sim = dt * (path && !quiet() ? .3 : rate * (guided() && sel !== 'F' && tip?.k === sel ? .65 : 1)); steer(); if ((hold || want) && S.gun <= 0) { want = false; fire(); } acc += sim; while (acc >= 1 / 30) { acc -= 1 / 30; S.step(1 / 30); if (S.ev.some(e => e.k === 'next')) { acc = 0; break; } } }
    events(); if (run && mode === 'play' && S.training) lesson(dt); if (noteT > 0 && (noteT -= dt) <= 0) $('pipe').lastElementChild.textContent = '';
    if (mode === 'play') {
      if (follow && !open() && S.phase !== 'council') look(); framing(now); if (open() || paused) { if (keys.size || hold || want || path) drop(); } if (sel !== 'F' && S.squads[sel].hp <= 0) select('F');
      if (S.result && !S.result.sample) { if (!endT) { drop(); say(S.result.ok ? '적이 물러갑니다! 끝까지 지켜 냈습니다.' : '더 버틸 수 없습니다.', 'alert'); drum(S.result.ok ? 6 : 2); } endT += dt; if (endT > 2.2 && !open()) { if (S.result.ok || jumped && S.phase === 'x') report(); else { const p = S.phase; snd.music('title'); info(p === 'last' ? '마지막 고비를 넘지 못했습니다' : `‘${PH[p][0]}’에서 멈췄습니다`, `<p>${WHY()}</p>`, '이 단계 다시 하기', () => begin(p, true)); $('card').insertAdjacentHTML('beforeend', ' <button id="torep">작전 보고서 보기</button>'); $('torep').onclick = () => { close(); report(); }; endT = -1e9; } } } else if (S.result) report();
      if (mode === 'play' && S.phase !== 'council') { tick(); map(); } if (msgT > 0 && run && (msgT -= dt) <= 0) $('msg').hidden = true;
    }
    const play = mode === 'play', act = active(); { const m = $('mark'), a = play && !open() && !paused && tip && tip.k === sel && (sel !== 'F' || S.gun <= .3) && guided() && !path && V.project(tip.at.x, .8, tip.at.z); m.hidden = !(a && a.ok); m.classList.toggle('bare', S.stats.fired + S.stats.vol > 3); if (!m.hidden) m.style.transform = `translate(${a.x}px,${a.y}px)`; }
    tags(); if (play || mode === 'title' && !keyArt) { const f = act && !quiet() && S.phase !== 'pipe' && S.phase !== 'bluff', t = f && !S.training && !S.wait && trouble(), goals = play ? S.training ? mem.goal && !doneT ? [mem.goal] : [] : [...S.goals(), ...(t && !hard ? [t] : [])] : []; V.draw(S, { play, sel: play ? sel : null, goals, line: S.wait, reach: f && sel === 'F' && !S.wait ? { x: S.P.x, z: S.P.z, r: S.reach } : null, aim: f && !S.wait && aim && !path ? { ...aim, r: sel === 'F' ? S.gun1().r * .6 : 3.6, ok: sel !== 'F' || Math.hypot(aim.x - S.P.x, aim.z - S.P.z) <= S.reach } : null, lead: act ? leadMark() : null, dots: play ? dots() : [] }, dt, sim); }
    requestAnimationFrame(frame);
  }
  titleScene(); if (data && data.stage === N && data.at) { hard = !!data.hard; $(hard ? 'hard' : 'easy').click(); seen = true; data.at === 'train' ? train() : begin(data.at === 'council' ? undefined : data.at); }
  ctx.snapshot(() => mode === 'play' ? { at: S.training ? 'train' : S.phase, hard } : mode === 'report' ? { at: 'report', hard } : {}); requestAnimationFrame(frame);
};
