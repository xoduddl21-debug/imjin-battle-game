// 다섯 전투(1 한산도, 2 명량, 3 노량, 번외편 4 진주, 5 행주)를 한 페이지 안에서 바꿔 끼운다. 페이지를 이동하지 않으므로 어디서나 똑같이 동작한다.
{
  const root = document.getElementById('app'), HTML = root.innerHTML, snd = makeSound(), get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const NAME = [, 'hansando', 'myeongnyang', 'noryang'], beaten = n => !!get(NAME[n] + '-won') || ['easy', 'hard'].some(k => +get(`${NAME[n]}-best-${k}`) >= 50); // 패배 점수는 49점이 상한이라 50점 이상이면 이긴 기록이다
  let cur = null; const won = [, beaten(1), beaten(2), beaten(3)], can = n => n === 1 || n > 3 || !!won[n - 1]; // 본편은 앞 전투에서 이기면 열리고, 번외편은 처음부터 열려 있다
  // 제목 화면의 본편 순서판: 연도 순서로 늘어놓고, 앞 전투에서 이겨야 다음 칸이 열린다
  const MAIN = [[1, '1592년', '한산도 대첩', 'scout'], [2, '1597년', '명량 대첩', 'n_scout'], [3, '1598년', '노량 해전', 'o_scout']], AFTER = [, , '한산도에서', '명량에서'];
  function stages() {
    const box = document.querySelector('#title .stages'); if (!box) return;
    box.innerHTML = MAIN.map(([n, y, t, a]) => { const here = n === app.stage, open = can(n); return `<li><button data-go="${n}" style="--art:url(assets/${a}.webp)"${here ? ' aria-current="true"' : ''}${open ? '' : ' disabled'}><i>${n}</i><span>${y}</span><b>${t}</b><small>${!open ? `잠김 · ${AFTER[n]} 이기면 열림` : (won[n] ? '승리' : '도전 가능') + (here ? ' · 지금 화면' : '')}</small></button></li>`; }).join('');
  }
  function track() {
    const d = document.createElement('div'); d.className = 'track'; d.innerHTML = '<p>이순신의 바다 싸움: 이기면 다음 전투가 열립니다</p><ol class="stages"></ol>'; document.querySelector('#title details').before(d); stages();
    d.onclick = e => { const b = e.target.closest('[data-go]'); if (!b) return; +b.dataset.go === app.stage ? document.getElementById('start').focus() : app.go(+b.dataset.go); };
  }
  // 번외편으로 가는 단추. 제목 화면과 작전 보고서에 함께 쓴다
  const LINK = [[4, '진주 대첩', '김시민 · 1592년 10월', 'p_scout'], [5, '행주 대첩', '권율 · 1593년 2월', 'q_scout'], [1, '한산도 대첩', '이순신 · 1592년 7월', 'scout']];
  function extras(el, title) {
    if (!el) return; const main = app.stage < 4, l = LINK.filter(([n]) => n !== app.stage && (n > 3 || !main && !title)), d = document.createElement('div'); d.className = title ? 'extra' : 'extra big'; d.innerHTML = `<p>${main ? '번외편: 임진왜란 3대 대첩의 육지 싸움' : title ? '다른 번외편' : '다른 대첩'}</p><div class="row">${l.map(([n, t, s, a]) => `<button data-go="${n}" style="--art:url(assets/${a}.webp)"><b>${t}</b><small>${s}</small></button>`).join('')}</div>`;
    d.onclick = e => { const b = e.target.closest('[data-go]'); if (b) app.go(+b.dataset.go); }; title ? el.before(d) : el.append(d);
  }
  const app = window.App = {
    snd, extras, stage: 0, can, win(n) { won[n] = true; stages(); try { localStorage.setItem(NAME[n] + '-won', '1'); } catch { } }, // 저장이 막힌 기기에서도 이 화면이 열려 있는 동안은 유지된다
    go(n, data) {
      if (!can(n)) n = 1; if (cur) { cur.stop.abort(); cur.V?.dispose(); snd.hush(); }
      window.Sim = Sims[n]; root.innerHTML = HTML; document.body.className = ['', '', 's2', 's2 s3', 's2 s4', 's2 s4 s5'][n]; app.stage = n; const stop = new AbortController(), me = cur = { stop, V: null, snap: () => ({}) };
      const ctx = { snd, app, on: (t, f, o) => window.addEventListener(t, f, { ...(typeof o === 'object' ? o : { capture: !!o }), signal: stop.signal }), get dead() { return cur !== me; }, scene(V) { me.V = V; }, snapshot(f) { me.snap = f; } };
      [, UI1, UI2, UI3, UI4, UI4][n](ctx, data); track(); extras(document.querySelector('#title details'), 1); if (n > 1) document.getElementById('start').focus({ preventScroll: true });
    }
  };
  const start = d => { if (d?.won) [].concat(d.won).forEach((v, i) => { if (v) won[i + 1] = true; }); app.go(d?.stage || 1, d); }, hot = window.claude?.hot; // won: 이전 판은 참 하나, 지금은 [한산도, 명량, 노량]
  hot?.snapshot(() => ({ ...cur?.snap(), stage: app.stage, won: [won[1], won[2], won[3]] })); hot?.ready ? hot.ready(start) : start(hot?.data);
}
