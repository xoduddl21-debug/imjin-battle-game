// 한산도 대첩 – 전투 규칙(화면과 무관). 좌표: x 동(+)/서(-), z 남(+)/북(-)
(function (root) {
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ang = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

  // ── 지형 ──
  const ISLANDS = [
    { name: '한산도', x: 106, z: 74, r: 42 }, { name: '미륵도', x: -108, z: 52, r: 42 },
    { name: '화도', x: -44, z: -8, r: 8 }, { x: 46, z: -14, r: 6 }, { x: 74, z: 142, r: 10 }, { x: -70, z: 150, r: 13 }];
  const REEFS = [{ x: -7, z: -84, r: 1.7 }, { x: 6, z: -97, r: 1.6 }, { x: 7, z: -68, r: 1.8 }, { x: -9, z: -110, r: 1.5 }, { x: -11, z: -58, r: 1.8 }];
  const mid = z => 5 * Math.sin(z * .03) * smooth(-40, -80, z);
  const width = z => 15 + 85 * smooth(-66, -18, z) + 90 * smooth(110, 160, z);
  // 해안까지의 거리(물 +, 땅 -)
  function sd(x, z) {
    const n = Math.sin(x * .13 + z * .09) * 1.6 + Math.sin(z * .21) * 1.1;
    let d = width(z) - Math.abs(x - mid(z)) + n;
    for (const i of ISLANDS) d = Math.min(d, Math.hypot(x - i.x, z - i.z) - i.r + n * i.r / 24);
    return d;
  }

  const KILL = { x: 0, z: 46, r: 40 };              // 포위 해역
  const SLOT = { L: { x: -45, z: 40 }, C: { x: 0, z: 88 }, R: { x: 45, z: 40 } };
  const NAMES = { D: '유인대', L: '좌익', C: '중군', R: '우익', T: '거북선' };
  const TYPES = {
    panok: { hp: 100, sp: 3.3, turn: 1.5, r: 2.3 }, turtle: { hp: 260, sp: 4, turn: 1.6, r: 2.3 },
    large: { hp: 66, sp: 2.9, turn: .75, r: 2.4 }, mid: { hp: 44, sp: 3.2, turn: .9, r: 1.9 }, small: { hp: 26, sp: 3.6, turn: 1.1, r: 1.4 }
  };
  const RANGE = 33;

  function create(opt = {}) {
    const S = {
      hard: !!opt.hard, phase: 'scout', t: 0, pt: 0, units: [], shots: [], ev: [], squads: {}, awake: false, anger: 45, gap: 99,
      cover: 0, inside: 0, signaled: false, signalInside: 0, pilot: null, input: { x: 0, z: 0, run: false }, stamina: 1, gun: 0, grap: null, grapT: 0, grapCd: 5, rout: false, morale: 100,
      stats: { sunk: 0, captured: 0, escaped: 0, lost: 0, fired: 0, hits: 0, mine: 0, cut: 0, coverSum: 0, coverN: 0, auto: false, vol: {}, ready: 0, close: {}, lostBy: {} }, result: null, fail: null
    };
    const add = (side, type, squad, x, z, h) => {
      const T = TYPES[type], u = { id: S.units.length, side, type, squad, x, z, h, v: 0, hp: T.hp, max: T.hp, r: T.r, rl: rnd(5), st: 'ok', dt: 0, ph: rnd(TAU), lane: 0, slow: 0 };
      S.units.push(u); return u;
    };
    const squad = (k, x, z, n, type) => {
      S.squads[k] = { k, name: NAMES[k], x, z, dx: x, dz: z, f: Math.PI, units: [] };
      for (let i = 0; i < n; i++) S.squads[k].units.push(add('J', type, k, x, z, Math.PI));
      slots(S.squads[k]).forEach((p, i) => { const u = S.squads[k].units[i]; u.x = p.x; u.z = p.z; });
    };
    function along(L, t) { // 꺾은선 위의 t(0~1) 지점
      let d = 0; const seg = []; for (let i = 1; i < L.length; i++) { const l = Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); seg.push(l); d += l; }
      d *= t; for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, d / seg[i]) : 0; return { x: L[i].x + (L[i + 1].x - L[i].x) * k, z: L[i].z + (L[i + 1].z - L[i].z) * k }; } d -= seg[i]; }
      return L[0];
    }
    function slots(q) {
      const live = q.units.filter(u => u.st === 'ok' && u !== S.pilot), n = live.length;
      if (q.k === 'D' && S.pilot && S.pilot.squad === 'D') { // 유인대는 선두선 곁을 따라온다
        const a = S.pilot, s = Math.sin(a.h), c = Math.cos(a.h), O = [[-5.6, 1], [5.6, 1], [0, 6.5], [-5.6, 7], [5.6, 7]];
        return live.map((u, i) => ({ x: a.x + c * O[i][0] + s * O[i][1], z: a.z - s * O[i][0] + c * O[i][1], u }));
      }
      if (q.k === 'T' && S.pilot && S.pilot.squad === 'T') return live.map(u => ({ x: S.pilot.x + Math.cos(S.pilot.h) * 6, z: S.pilot.z - Math.sin(S.pilot.h) * 6, u }));
      if (q.line) {
        const rows = clamp(Math.ceil((n - 1) * 4.7 / q.len), 1, 4), per = Math.ceil(n / rows);
        return live.map((u, i) => { const row = i % rows, c = Math.floor(i / rows), p = along(q.line, per > 1 ? c / (per - 1) : .5), a = Math.atan2(KILL.x - p.x, KILL.z - p.z); return { x: p.x - Math.sin(a) * row * 6, z: p.z - Math.cos(a) * row * 6, u, f: a }; });
      }
      const cols = q.k === 'D' ? 3 : q.k === 'T' ? 2 : Math.ceil(n / 2), sp = q.k === 'D' ? 5 : 5.6;
      const fx = Math.sin(q.f), fz = Math.cos(q.f), rx = fz, rz = -fx;
      return live.map((u, i) => {
        const c = i % cols, row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
        const a = (c - (inRow - 1) / 2) * sp + (row % 2 ? sp * .4 : 0);
        const bend = q.k === 'D' ? 0 : a * a / 90;      // 진형을 살짝 휘어 날개 모양으로
        return { x: q.dx + rx * a + fx * (bend - row * 6), z: q.dz + rz * a + fz * (bend - row * 6), u };
      });
    }
    squad('D', 0, -14, 6, 'panok'); squad('L', -48, 88, 16, 'panok'); squad('C', 0, 112, 16, 'panok'); squad('R', 46, 100, 16, 'panok'); squad('T', 0, 100, 2, 'turtle');
    S.flag = S.squads.C.units[3]; S.flag.flag = true; S.flag.hp = S.flag.max = 240;
    const list = []; for (let i = 0; i < 36; i++) list.push('large'); for (let i = 0; i < 24; i++) list.push('mid'); for (let i = 0; i < 13; i++) list.push('small');
    // 빠른 배를 앞쪽에 섞어 종대로 배치
    const order = list.map((t, i) => ({ t, k: (t === 'small' ? 0 : t === 'mid' ? .25 : .45) + ((i * 37) % 73) / 73 })).sort((a, b) => a.k - b.k);
    order.forEach((o, i) => {
      const z = -92 - Math.floor(i / 5) * 5.6, lane = (i % 5 - 2) * 4.4, u = add('E', o.t, 'E', mid(z) + lane, z + (i % 2) * 1.5, 0); u.lane = lane; u.row = Math.floor(i / 5);
    });
    S.boss = S.units.filter(u => u.side === 'E' && u.type === 'large')[12]; S.boss.boss = true; S.boss.hp = S.boss.max = 170;

    const live = side => S.units.filter(u => u.side === side && u.st === 'ok');
    const msg = (text, tone) => S.ev.push({ k: 'msg', text, tone });
    S.live = live;

    // ── 명령 ──
    S.order = (k, x, z) => {
      const q = S.squads[k]; if (!q || !S.can(k)) return false;
      const p = offshore(x, z); q.line = null; q.dx = p.x; q.dz = p.z; return true;
    };
    function offshore(x, z) { let g = 0; while (sd(x, z) < 5 && g++ < 60) { const c = z < -45 ? mid(z) : 0; x += (c - x) * .08; if (z > -45) z += (KILL.z - z) * .04; } return { x: clamp(x, -120, 120), z: clamp(z, -165, 135) }; }
    // 바다에 그은 선을 따라 부대를 늘어세운다
    S.line = (k, pts) => {
      const q = S.squads[k]; if (!q || !S.can(k) || k === 'T' || pts.length < 2) return false;
      let L = pts.map(p => offshore(p.x, p.z)), len = 0; for (let i = 1; i < L.length; i++) len += Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z);
      if (len < 8) return false; const a = q.units.find(u => u.st === 'ok'), e = L[L.length - 1]; if (a && Math.hypot(a.x - e.x, a.z - e.z) < Math.hypot(a.x - L[0].x, a.z - L[0].z)) L = L.reverse();
      q.line = L; q.len = len; const m = along(L, .5); q.dx = m.x; q.dz = m.z; if (k === 'C' && !S.rout && m.z > q.z + 5) S.stats.pull = (S.stats.pull || 0) + 1; q.drawn = true; q.rush = 9; if (S.rout) { if (!q.block) q.blockT = S.t - S.routT; q.block = true; } return true;
    };
    // 직접 조종할 배를 바꾼다
    S.board = k => { const u = k === 'F' ? S.flag : S.squads[k].units.find(u => u.st === 'ok'); if (!u || u.st !== 'ok') return false; if (S.pilot !== u) { S.pilot = u; S.grap = null; S.gun = Math.max(S.gun, .5); } return true; };
    S.unboard = () => { if (S.pilot && S.pilot.squad === 'T') { const q = S.squads.T; q.dx = S.pilot.x; q.dz = S.pilot.z; } S.pilot = null; S.grap = null; };
    S.flight = d => .35 + d / 34;
    const shell = (u, x, z, spread, dmg, aoe, me) => { const a = rnd(TAU), r = Math.sqrt(Math.random()) * spread, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; S.shots.push({ x: u.x, z: u.z, tx, tz, t: 0, T: S.flight(Math.hypot(x - u.x, z - u.z)), aoe, dmg, me }); S.ev.push({ k: 'shot', x: u.x, z: u.z, tx, tz }); };
    // 조종 중인 배의 포격. 옆구리를 적에게 돌리면 더 많은 포를 쏜다
    S.broadside = (x, z) => { const u = S.pilot; if (!u) return false; return u.type === 'turtle' || Math.abs(Math.cos(ang(Math.atan2(x - u.x, z - u.z) - u.h))) < .72; };
    S.fireAt = (x, z) => {
      const u = S.pilot; if (!u || u.st !== 'ok' || S.gun > 0 || S.grap || S.phase === 'scout') return false; if (Math.hypot(x - u.x, z - u.z) > S.reach) return 'far';
      const n = S.broadside(x, z) ? 5 : 2; for (let i = 0; i < n; i++) shell(u, x, z, 1.7, 13, 2.5, true); S.stats.fired++; S.lastGuns = n; S.volleyId = (S.volleyId || 0) + 1; S.shots.slice(-n).forEach(s => s.id = S.volleyId);
      S.gun = S.gunMax = S.hard ? 3 : 2.3; return true;
    };
    S.reach = 38;
    // 부대 집중 포격
    S.focus = (k, x, z) => {
      const q = S.squads[k]; if (S.phase !== 'battle' || !q || k === 'T' || q.cd > 0) return false; let n = 0;
      for (const u of q.units) if (u.st === 'ok' && u !== S.pilot && Math.hypot(x - u.x, z - u.z) < S.reach + 2) { shell(u, x, z, 5, (S.hard ? 8 : 10) * (.5 + .75 * S.cover ** 2), 2.4); n++; }
      if (!n) return 'far'; S.stats.vol[k] = (S.stats.vol[k] || 0) + 1; q.cd = q.cdMax = S.hard ? 9 : 7.5; S.ev.push({ k: 'volley' }); return true;
    };
    // 추천 표적: 부대의 사거리 안에서 적이 가장 많이 뭉친 곳(날아가는 시간만큼 앞을 겨눈다)
    S.best = k => {
      const q = S.squads[k], us = q.units.filter(u => u.st === 'ok' && u !== S.pilot), E = live('E'); if (!us.length) return null; let b = null, m = 0;
      for (const e of E) { const d = Math.hypot(e.x - q.x, e.z - q.z); if (d > 44) continue; const T = S.flight(d), x = e.x + Math.sin(e.h) * e.v * T, z = e.z + Math.cos(e.h) * e.v * T, g = us.filter(u => Math.hypot(x - u.x, z - u.z) < S.reach).length; if (g < us.length * .3) continue;
        let n = 0; for (const f of E) { const c = Math.hypot(f.x - e.x, f.z - e.z); if (c < 7) n += 1 - c / 10; } n *= g * (n && near(e, us).d < 12 ? 1.25 : 1); if (n > m) { m = n; b = { x, z, n }; } }
      return b;
    };
    S.cut = () => { const g = S.grap; if (!g) return false; if (++g.n >= g.need) { hurt(g.e, 14); const u = S.pilot, a = Math.atan2(g.e.x - u.x, g.e.z - u.z); g.e.x += Math.sin(a) * 3; g.e.z += Math.cos(a) * 3; g.e.slow = 5; S.grap = null; S.grapCd = 7; S.stats.cut++; msg('밧줄을 끊어 냈습니다! 거리를 벌리십시오.'); } return true; };
    S.can = k => S.phase === 'lure' ? k === 'D' : S.phase === 'deploy' ? (S.signaled ? k !== 'D' : false) : S.phase === 'battle' ? k !== 'D' : false;
    S.start = p => { S.phase = p; S.pt = 0; if (p === 'lure') S.board('D'); };
    function wake() { S.awake = true; S.anger = 55; msg('적 함대가 추격을 시작했습니다! 남쪽 한산도 앞바다로 물러나십시오.', 'alert'); S.ev.push({ k: 'drum' }); }
    S.signal = (auto) => {
      if (S.phase !== 'deploy' || S.signaled) return false;
      S.signaled = true; S.signalInside = S.inside; S.stats.auto = !!auto; S.ev.push({ k: 'signal' });
      const c = S.squads.C; for (const u of S.squads.D.units) if (u.st === 'ok') { u.squad = 'C'; c.units.push(u); }
      S.squads.D.units = []; S.unboard();
      if (auto) for (const u of live('J')) { u.rl = rnd(26, 18); if (u.squad === 'C') { u.hp *= .45; u.slow = 8; } } // 늦은 신호: 전열이 흐트러진다
      c.dx = SLOT.C.x; c.dz = SLOT.C.z; S.squads.T.dx = 0; S.squads.T.dz = 78;
      S.start('battle'); return true;
    };
    function near(u, arr) { let b = null, d = 1e9; for (const e of arr) { const q = (e.x - u.x) ** 2 + (e.z - u.z) ** 2; if (q < d) { d = q; b = e; } } return b && { u: b, d: Math.sqrt(d) }; }
    function shoot(u, e, acc, dmg) {
      const d = Math.hypot(e.x - u.x, e.z - u.z), T = .35 + d / 34, hit = Math.random() < clamp(acc + .55 * (1 - d / (RANGE + 6)), .1, .95), m = hit ? 0 : 3.2;
      S.shots.push({ x: u.x, z: u.z, tx: e.x + Math.sin(e.h) * e.v * T + rnd(m, -m), tz: e.z + Math.cos(e.h) * e.v * T + rnd(m, -m), t: 0, T, e, dmg: hit ? dmg : 0 });
      S.ev.push({ k: 'shot', x: u.x, z: u.z, tx: e.x, tz: e.z });
    }
    function hurt(u, d) {
      if (u.st !== 'ok') return; u.hp -= d; if (u.hp > 0) return;
      u.hp = 0; u.dt = 0;
      if (u.side === 'E') {
        if (!u.boss && Math.random() < .2) { u.st = 'captured'; S.stats.captured++; } else { u.st = 'sinking'; S.stats.sunk++; }
        if (u.boss) { S.morale -= 15; msg('와키자카의 대장선이 무너졌습니다! 적의 기세가 꺾입니다.', 'alert'); }
      } else { u.st = 'sinking'; S.stats.lost++; S.stats.lostBy[u.squad] = (S.stats.lostBy[u.squad] || 0) + 1; if (u === S.pilot) lostPilot(u); }
      S.ev.push({ k: 'sink', x: u.x, z: u.z, side: u.side, cap: u.st === 'captured' });
    }
    function lostPilot(u) {
      S.grap = null; S.pilot = null; const q = S.squads[u.squad];
      if (u.flag) { msg('대장선이 침몰했습니다.', 'alert'); S.flagLost = true; } else if (q.units.some(v => v.st === 'ok')) { S.board(u.squad); msg('타고 있던 배가 가라앉아 옆 배로 옮겨 탔습니다.', 'alert'); }
      S.ev.push({ k: 'pilot' });
    }
    function steer(u, tx, tz, sp, dt, face) {
      const T = TYPES[u.type], dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz); let want, v;
      if (d < 1.4) { want = face ?? u.h; v = 0; } else { want = Math.atan2(dx, dz); const off = Math.abs(ang(want - u.h)); v = sp * Math.min(1, d / 5 + .15) * (u.side === 'J' ? (off > 1 ? .1 : 1) : Math.max(.35, Math.cos(off))); }
      if (u.slow > 0) { u.slow -= dt; v *= .55; }
      const da = ang(want - u.h); u.h += clamp(da, -T.turn * dt, T.turn * dt);
      u.v += (v - u.v) * Math.min(1, dt * 1.6); u.x += Math.sin(u.h) * u.v * dt; u.z += Math.cos(u.h) * u.v * dt;
    }

    S.step = dt => {
      if (S.result || S.fail) return;
      S.t += dt; S.pt += dt; S.gun = Math.max(0, S.gun - dt); S.grapCd = Math.max(0, S.grapCd - dt); for (const k in S.squads) { const q = S.squads[k]; q.cd = Math.max(0, (q.cd || 0) - dt); q.rush = Math.max(0, (q.rush || 0) - dt); }
      if (S.pilot) { // 직접 조종
        const u = S.pilot, I = S.input, m = Math.min(1, Math.hypot(I.x, I.z)), run = I.run && m > .1 && S.stamina > 0 && !S.tired;
        S.stamina = clamp(S.stamina + (run ? -.17 : .1) * dt, 0, 1); if (S.stamina <= 0) S.tired = true; if (S.stamina > .3) S.tired = false; S.running = run;
        let sp = (u.type === 'turtle' ? 4 : 3.3) * m * (run ? 1.6 : 1); if (S.grap) sp *= .12;
        if (m > .1) { const a = Math.atan2(I.x, I.z), off = Math.abs(ang(a - u.h)); u.h += clamp(ang(a - u.h), -2 * dt, 2 * dt); u.v += (sp * (off > 1.4 ? .15 : 1) - u.v) * Math.min(1, dt * 2.2); } else u.v *= 1 - Math.min(1, dt * 1.2);
        u.x += Math.sin(u.h) * u.v * dt; u.z = clamp(u.z + Math.cos(u.h) * u.v * dt, -170, 130); u.x = clamp(u.x, -120, 120);
      }
      const J = live('J'), E = live('E');
      // 적 중심
      // 전투 중에는 넓은 바다에 있는 적만 센다
      const open = S.phase === 'battle' ? E.filter(e => e.z > -12) : E, O = open.length ? open : E;
      let ex = 0, ez = 0; for (const e of O) { ex += e.x; ez += e.z; } ex /= O.length || 1; ez /= O.length || 1; S.ec = { x: ex, z: ez };
      S.inside = E.filter(e => e.z > -8).length;

      // 조선 수군 이동
      for (const k in S.squads) {
        const q = S.squads[k], us = q.units.filter(u => u.st === 'ok'); if (!us.length) continue;
        q.x = us.reduce((a, u) => a + u.x, 0) / us.length; q.z = us.reduce((a, u) => a + u.z, 0) / us.length;
        const travel = Math.hypot(q.dx - q.x, q.dz - q.z);
        if (k !== 'D') { const f = S.phase === 'battle' ? Math.atan2(clamp(ex, -30, 30) - q.dx, Math.max(ez, 20) - q.dz) : Math.PI; q.f += clamp(ang(f - q.f), -.25 * dt, .25 * dt) * (S.signaled ? 3 : 1); }
        const sp = k === 'D' ? (S.running ? 5.6 : 3.8) : k === 'T' && S.pilot && S.pilot.squad === 'T' ? 5.5 : S.phase === 'battle' ? (S.pt < 25 || q.rush > 0 ? 5 : TYPES[us[0].type].sp) /* 새 선을 그으면 잠시 힘껏 노를 젓는다 */ : 3;
        for (const p of slots(q)) steer(p.u, p.x, p.z, sp, dt, p.f ?? q.f);
      }

      // 유인 단계의 추격 심리
      if (S.phase === 'lure' || (S.phase === 'deploy' && !S.signaled)) {
        const q = S.pilot || S.squads.D, ds = E.map(e => Math.hypot(e.x - q.x, e.z - q.z)).sort((a, b) => a - b); S.gap = (ds[0] + ds[1] + ds[2]) / 3;
        if (S.phase === 'lure') {
          if (!S.awake && S.gap < 12) wake();
          if (S.awake) {
            const g = S.gap, h = S.hard ? 1.35 : 1;
            S.anger = clamp(S.anger + (g < 26 ? 4 : g < 34 ? 0 : -6 * h) * dt, 0, 100);
            if (S.anger <= 0) S.fail = { why: '적이 추격을 포기하고 견내량으로 돌아갔습니다.', tip: '간격이 34보다 벌어지면 적의 추격 의지가 빠르게 떨어집니다. 잠시 멈춰 기다리거나 적 가까이에 포탄을 떨어뜨려 다시 자극하십시오.' };
          }
          if (S.squads.D.units.filter(u => u.st === 'ok').length <= 2) S.fail = { why: '유인대가 적에게 따라잡혀 무너졌습니다.', tip: '간격이 10 아래로 내려가면 조총과 등선 공격을 받습니다. 전력 노젓기로 거리를 벌리십시오. 격군이 지치지 않게 나누어 쓰십시오.' };
          if (S.awake && q.z > 40) { S.phase = 'deploy'; S.pt = 0; S.ev.push({ k: 'arrive' }); }
        } else {
          const head = Math.max(...E.map(e => e.z));
          if (head > 72 || S.pt > 55 || !S.pilot) { msg('신호가 늦었습니다! 적 선봉이 중군 코앞까지 왔습니다.', 'alert'); S.signal(true); }
        }
      }

      // 왜군 이동·공격
      if (S.phase === 'battle') {
        const lost = 1 - E.length / 73; S.moraleNow = clamp(S.morale - lost * 104, 0, 100);
        // 너무 일찍 신호하면 바다로 나오지 않은 후미가 달아난다
        if (!S.training && !S.rout && S.moraleNow <= 36) { S.rout = true; S.routT = S.t; S.ev.push({ k: 'rout' }); }
      }
      for (const e of E) {
        const sp = TYPES[e.type].sp;
        if (S.training) { const p = e.patrol; if (p) { if ((e.x - p.x) * p.s > 15) p.s *= -1; steer(e, p.x + p.s * 24, p.z, 2.4, dt); } else e.v = 0; continue; }
        if (S.phase === 'scout' || !S.awake) { e.v *= .95; continue; }
        if (S.phase === 'lure' || S.phase === 'deploy') {
          const q = S.squads.D, v = S.phase === 'deploy' ? 3 : 2.3 + S.anger / 100 * 1.15 + .45 * Math.sin(S.t * .3);
          const delay = e.row * .35; if (S.phase === 'lure' && S.pt < delay) continue;
          const ahead = e.z + 12, open = smooth(-50, 0, e.z), tz = Math.min(ahead, q.z), tx = e.z < -45 ? mid(ahead) + e.lane : q.x * (1 - open * .3) + e.lane * (1 + open * 1.6);
          steer(e, tx, Math.max(tz, e.z + 1), v * (.9 + .1 * sp / 3), dt);
        } else {
          const flee = S.rout || (e.z < -12 && !e.fight);
          if (!flee) e.fight = 1;
          if (flee) { e.flee = 1; const t = e.z > -48 ? { x: clamp(e.x, -9, 9), z: -56 } : { x: mid(e.z - 10) + e.lane * .8, z: e.z - 10 }; steer(e, t.x, t.z, sp * 1.0, dt); }
          else { let n = near(e, J); const c = S.squads.C; if (n && n.d > 9 && S.pt < 16 && e.z < 74) n = { d: 99, u: { x: c.x * .5 + e.lane * 2, z: c.z } }; /* 처음에는 유인대를 쫓던 기세로 중군에 달려든다 */ if (n) { const d = n.d, stop = d < 3.6; steer(e, stop ? e.x : n.u.x, stop ? e.z : n.u.z, sp * .95, dt); } }
          if (e.z < -128) { e.st = 'escaped'; S.stats.escaped++; continue; }
        }
        const n = near(e, J);
        if (n && n.d < 10) {
          const w = e.type === "large" ? .62 : e.type === "mid" ? .46 : .32, h = S.hard ? 4.6 : 1.7;
          hurt(n.u, dt * w * h * (e.flee ? .3 : 1.4 - .9 * S.cover ** 2) * (n.u !== S.pilot && S.squads[n.u.squad].rush > 0 ? .3 : 1) * (n.u.type === 'turtle' ? .25 : n.d < 4.6 ? 3.6 : 1.1)); if (Math.random() < dt * .5) S.ev.push({ k: 'musket', x: e.x, z: e.z });
        }
      }

      // 포위 완성도와 조선 포격
      if (S.phase === 'battle') {
        const bins = new Set(); for (const u of J) if (u.type !== 'turtle') { const d = Math.hypot(u.x - ex, u.z - ez); if (d < 62) bins.add(Math.floor((Math.atan2(u.x - ex, u.z - ez) + Math.PI) / TAU * 16)); }
        const c = clamp(bins.size / 13, 0, 1); S.cover += (c - S.cover) * Math.min(1, dt * 2);
        if (!S.rout && S.pt > 12) { S.stats.coverSum += S.cover; S.stats.coverN++; }
        for (const k of 'LCR') { const q = S.squads[k]; if (!(q.cd > 0) && E.some(e => Math.hypot(e.x - q.x, e.z - q.z) < 34)) S.stats.ready += dt; } // 쏠 수 있는데 쏘지 않은 시간
        const mult = .4 + .95 * S.cover ** 2; // 여러 방향에서 감쌀수록 포격이 세지고 적의 반격은 약해진다
        for (const u of J) {
          if (S.training) { u.hp = u.max; u.rl = 9; } u.rl -= dt; if (u.type === 'turtle') for (const e of E) if (Math.hypot(e.x - u.x, e.z - u.z) < 4) hurt(e, (u === S.pilot ? S.running ? 60 : 30 : 12) * dt);
          if (u.rl > 0) continue; const n = near(u, E);
          if (n && n.d < RANGE) { u.rl = S.demo ? rnd(8, 5.5) : rnd(27, 18); shoot(u, n.u, .12, (u.type === 'turtle' ? 15 : 12.5) * mult * (S.hard ? .88 : 1)); } else u.rl = .4; if (u === S.pilot) u.rl = 3;
        }
        if (!S.training && (!E.length || S.pt > 330)) return end(true);
        if (S.stats.lost > 27 || S.flagLost) return end(false);
      }

      // 갈고리: 적선이 붙으면 배에 줄을 걸고 올라타려 한다
      if (S.pilot && S.pilot.type !== 'turtle' && S.awake) {
        const u = S.pilot; if (S.training) S.grapCd = 9;
        if (S.grap) { if (S.grap.e.st !== 'ok') S.grap = null; else hurt(u, (S.hard ? 6 : 4) * dt); }
        else if (S.grapCd <= 0) { const n = near(u, E.filter(e => e.st === 'ok')); if (n && n.d < 4.7) { S.grapT += dt; if (S.grapT > .7) { S.grapT = 0; S.grap = { e: n.u, n: 0, need: S.hard ? 10 : 7 }; S.ev.push({ k: 'grap' }); } } else S.grapT = 0; }
      }

      // 충돌: 배끼리·암초·해안
      const A = S.units.filter(u => u.st === 'ok' || u.st === 'captured');
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
        const a = A[i], b = A[j], dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * .85; if (Math.abs(dx) > m || Math.abs(dz) > m) continue;
        const d = Math.hypot(dx, dz) || .01; if (d < m) { const p = (m - d) * .5 * Math.min(1, dt * 6); a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p; }
      }
      for (const u of A) {
        for (const r of REEFS) { const dx = u.x - r.x, dz = u.z - r.z, d = Math.hypot(dx, dz) || .01, m = r.r + 1.5; if (d < m) { u.x += dx / d * (m - d); u.z += dz / d * (m - d); if (u.side === 'J') { hurt(u, 9 * dt); if (!S.reefT || S.t - S.reefT > 6) { S.reefT = S.t; msg('암초에 부딪혔습니다! 물길 한가운데를 따라가십시오.', 'alert'); } } } }
        const d = sd(u.x, u.z); if (d < 2) { const gx = sd(u.x + .5, u.z) - sd(u.x - .5, u.z), gz = sd(u.x, u.z + .5) - sd(u.x, u.z - .5), l = Math.hypot(gx, gz) || 1; u.x += gx / l * (2 - d) * .5; u.z += gz / l * (2 - d) * .5; }
      }
      for (const u of S.units) if (u.st === 'sinking') { u.dt += dt; if (u.dt > 7) u.st = 'sunk'; } else if (u.st === 'captured') u.dt += dt;
      for (const s of S.shots) { s.t += dt; if (s.t >= s.T) {
        if (s.aoe) {
          let n = 0, close = 1e9; for (const e of E) if (e.st === 'ok') { const d = Math.hypot(e.x - s.tx, e.z - s.tz); close = Math.min(close, d); if (d < s.aoe + e.r * .4) { hurt(e, s.dmg); n++; if (s.me && e.st !== 'ok') S.stats.mine++; } }
          S.ev.push({ k: n ? 'hit' : 'splash', x: s.tx, z: s.tz, me: s.me }); if (s.me && n && S.hitId !== s.id) { S.hitId = s.id; S.stats.hits++; }
          if (s.me && S.phase === 'lure' && close < 9) { if (!S.awake) wake(); else S.anger = Math.min(100, S.anger + (n ? 4 : 1.5)); } continue;
        } if (s.dmg && s.e.st === 'ok') { hurt(s.e, s.dmg); S.ev.push({ k: 'hit', x: s.tx, z: s.tz }); } else S.ev.push({ k: 'splash', x: s.tx, z: s.tz }); } }
      S.shots = S.shots.filter(s => s.t < s.T);
    };
    function end(ok) {
      const s = S.stats, kill = s.sunk + s.captured; s.escaped = 73 - kill;
      S.result = { ok, kill, cover: s.coverN ? s.coverSum / s.coverN : 0, grade: !ok ? '패배' : kill >= 59 ? '역사적 대승' : kill >= 46 ? '승리' : '미완의 승리' };
    }
    // 조작 훈련: 반격하지 않는 표적만 두고 자유롭게 연습한다
    S.train = () => {
      S.training = true; S.awake = true; S.signaled = true; S.phase = 'battle'; S.units = S.units.filter(u => u.side === 'J' && u.squad !== 'D'); S.squads.D.units = [];
      S.flag.x = 0; S.flag.z = 62; S.flag.h = Math.PI; S.squads.T.dx = 26; S.squads.T.dz = 84; S.board('F');
    };
    S.target = (x, z, o = {}) => { S.units = S.units.filter(u => u.side === 'J'); S.grap = null; const p = offshore(x, z), u = add('E', 'large', 'E', p.x, p.z, o.patrol ? Math.PI / 2 : 0); u.id = 900; u.hp = u.max = o.hp || 1e6; u.patrol = o.patrol && { x: p.x, z: p.z, s: 1 }; return u; };
    S.hook = () => { const u = S.pilot; if (!u) return; const e = S.target(u.x + 3.8, u.z); e.x = u.x + 3.8; e.z = u.z; S.grap = { e, n: 0, need: 7 }; S.ev.push({ k: 'grap' }); };
    // 특정 단계부터 시작(수업용 건너뛰기)
    S.skipTo = p => {
      if (p === 'deploy' || p === 'battle') {
        S.awake = true; S.anger = 80; S.board('D'); const u = S.pilot; u.x = 0; u.z = 42; u.h = 0; slots(S.squads.D).forEach(o => { o.u.x = o.x; o.u.z = o.z; o.u.h = 0; });
        for (const e of live('E')) { e.z += 112; const o = smooth(-50, 0, e.z); e.x = (e.z < -45 ? mid(e.z) : 0) + e.lane * (1 + o * 1.6); }
        S.phase = 'deploy'; S.pt = 0; S.step(1 / 30);
      }
      if (p === 'chase') { // 포위전을 빠르게 치러 적이 달아나기 시작하는 순간으로 간다
        S.skipTo('deploy'); for (let i = 0; i < 700 && S.inside < 60; i++) { S.input = { x: 0, z: S.gap < 14 ? 1 : 0, run: false }; S.step(1 / 30); S.ev.length = 0; }
        S.input = { x: 0, z: 0, run: false }; S.signal(); for (const [k, s] of [['L', -1], ['R', 1]]) S.line(k, [[20, 74], [38, 62], [46, 44], [44, 24], [34, 8]].map(([x, z]) => ({ x: x * s, z })));
        S.demo = true; for (let i = 0; i < 4000 && !S.rout; i++) { S.step(1 / 30); S.ev.length = 0; } S.demo = false; S.rout = true; S.routT = S.t; S.practice = true; for (const u of live('J')) u.hp = Math.max(u.hp, u.max * .8); S.board('F');
      }
    };
    return S;
  }
  // ── 작전 점수(100점) ── 해보지 않은 항목은 빼고 100점으로 환산한다
  const GRADES = [['S', 90, '빈틈없는 지휘'], ['A', 80, '뛰어난 지휘'], ['B', 65, '안정된 지휘'], ['C', 50, '보완이 필요한 지휘'], ['D', 0, '다시 도전이 필요한 지휘']];
  function score(S, judged = 0, first = 0, r = S.result) {
    const s = S.stats, items = [];
    const add = (name, max, v, note, tip) => items.push({ name, max, got: Math.round(max * clamp(v, 0, 1)), note, tip });
    add('전과', 50, (r.kill - 20) / 39, `격파·나포 ${r.kill}척 (실제 역사인 59척이면 만점, 20척 이하는 0점)`, '적이 달아날 때 좌익과 우익으로 북쪽 입구를 먼저 막으십시오.');
    add('함대 보존', 20, 1 - s.lost / 10, `잃은 배 ${s.lost}척 (한 척에 2점씩 감점)`, '적이 달라붙은 부대 앞을 집중 포격으로 먼저 비우십시오. 중군을 물리면 포위가 풀립니다.');
    if (!S.practice) add('유인과 포위', 15, .5 * clamp(r.cover / .9, 0, 1) + .5 * (s.auto ? .4 : clamp((S.signalInside - 25) / 35, 0, 1)), `신호 때 들어온 적 ${S.signalInside}척${s.auto ? ', 신호 늦음' : ''}, 평균 포위 ${Math.round(r.cover * 100)}%`, s.auto ? '적 선봉이 중군에 닿기 전에 깃발 신호를 올리십시오.' : S.signalInside < 60 ? '적이 60척 이상 들어왔을 때 깃발 신호를 올리십시오.' : '좌익과 우익을 적의 양옆에 붙잡아 두십시오.');
    add('직접 포격', 10, .5 * clamp(s.hits / Math.max(s.fired, 1) / .75, 0, 1) + .5 * clamp(s.hits / 15, 0, 1), `${s.fired}번 쏘아 ${s.hits}번 명중 (15번 이상 맞히고 명중률 75%면 만점)`, '움직이는 적의 앞쪽을 겨누고, 배를 직접 몰며 더 자주 쏘십시오.');
    if (judged) add('작전 판단', 5, first / judged, `${judged}문항 중 첫 시도 정답 ${first}문항`, '싸울 장소와 진형을 고르기 전에 지형과 적의 특징을 따져 보십시오.');
    const max = items.reduce((a, i) => a + i.max, 0), raw = Math.round(items.reduce((a, i) => a + i.got, 0) / max * 100), total = r.ok ? raw : Math.min(raw, 49), g = GRADES.findIndex(x => total >= x[1]);
    return { total, capped: total < raw, scaled: max < 100, grade: GRADES[g][0], title: GRADES[g][2], next: g ? { grade: GRADES[g - 1][0], need: GRADES[g - 1][1] - total } : null, items, weak: items.reduce((a, i) => i.max - i.got > a.max - a.got ? i : a) };
  }
  // 지금 전투가 끝난다면 받을 점수
  const now = (S, judged, first) => score(S, judged, first, { ok: true, kill: S.stats.sunk + S.stats.captured, cover: S.stats.coverN ? S.stats.coverSum / S.stats.coverN : S.cover });
  // ── 전투 되짚기 ── 실제로 한 행동에서 잘한 점과 다음 판에 바꿀 점을 고른다. w: 점수에 미치는 크기
  function review(S, judged = 0, first = 0) {
    const s = S.stats, r = S.result, good = [], bad = [], L = S.squads.L, R = S.squads.R, vol = (s.vol.L || 0) + (s.vol.C || 0) + (s.vol.R || 0), miss = Math.round(s.ready / (S.hard ? 9 : 7.5)), acc = s.fired ? s.hits / s.fired : 0;
    if (miss >= 5) { const low = ['L', 'C', 'R'].reduce((a, k) => (s.vol[k] || 0) < (s.vol[a] || 0) ? k : a); bad.push({ id: 'focus', w: Math.min(30, miss), t: '부대 집중 포격을 더 자주 쓰십시오', d: `${vol ? `이번에는 ${vol}번 쏘았고, 쏠 수 있었는데 놓친 기회가 약 ${miss}번입니다. ${NAMES[low]}${s.vol[low] ? `은 ${s.vol[low]}번으로 가장 적었습니다.` : '은 한 번도 쏘지 않았습니다.'}` : `이번에는 한 번도 쓰지 않았습니다. 쏠 수 있었던 기회가 약 ${miss}번입니다.`}`, how: '좌익, 중군, 우익을 차례로 고르고 적이 뭉친 곳을 한 번씩 누르십시오. 한 바퀴 돌면 처음 부대가 다시 장전됩니다.' }); }
    else if (vol >= 15) good.push(`집중 포격을 ${vol}번 쓰며 화력을 쉬지 않고 이어 갔습니다.`);
    if (!S.practice) {
      if (s.auto) bad.push({ id: 'signal', w: 12, t: '깃발 신호를 더 일찍 올리십시오', d: '적 선봉이 중군 코앞까지 와서 전열이 흐트러진 채 싸움을 시작했습니다.', how: '화면 위의 ‘넓은 바다로 나온 적’이 60척을 넘으면 바로 신호하십시오.' });
      else if (S.signalInside < 55) bad.push({ id: 'signal', w: 5 + (55 - S.signalInside) / 2, t: '깃발 신호를 조금 더 기다리십시오', d: `적이 ${S.signalInside}척만 나왔을 때 신호해, 남은 ${73 - S.signalInside}척은 포위망 밖에 있었습니다.`, how: '적 앞에서 천천히 물러나며 60척이 넘을 때까지 끌어들이십시오.' });
      else good.push(`적 ${S.signalInside}척이 들어올 때까지 기다렸다가 신호했습니다.`);
      if (!L.drawn || !R.drawn || r.cover < .8) bad.push({ id: 'wing', w: 12, t: '양쪽 날개를 끝까지 펼치십시오', d: !L.drawn || !R.drawn ? `${!L.drawn && !R.drawn ? '좌익과 우익' : !L.drawn ? '좌익' : '우익'}의 선을 긋지 않아 적을 다 감싸지 못했습니다. 평균 포위 완성도는 ${Math.round(r.cover * 100)}%입니다.` : `평균 포위 완성도가 ${Math.round(r.cover * 100)}%였습니다. 많이 감쌀수록 포격이 세지고 적의 반격은 약해집니다.`, how: '신호 직후 노란 점을 따라 적의 양옆에 선을 하나씩 긋고, 전투 중에는 그 자리를 지키게 하십시오.' });
      else good.push(`평균 포위 완성도 ${Math.round(r.cover * 100)}%로 적을 잘 감쌌습니다.`);
    }
    if (s.pull) bad.push({ id: 'pull', w: 8, t: '포위 중에는 중군을 뒤로 물리지 마십시오', d: `중군을 ${s.pull}번 남쪽으로 물려, 적을 붙잡아 두던 앞쪽이 비었습니다.`, how: '물러나는 대신 중군 바로 앞의 적을 집중 포격하십시오.' });
    if (S.rout) { const t = Math.max(L.block ? L.blockT : 99, R.block ? R.blockT : 99); if (t > 20) bad.push({ id: 'block', w: Math.min(15, 4 + s.escaped / 3), t: '적이 달아나면 북쪽 입구부터 막으십시오', d: t === 99 ? `좌익과 우익이 입구를 막지 않아 적 ${s.escaped}척이 빠져나갔습니다.` : `입구를 막기까지 ${Math.round(t)}초가 걸려 적 ${s.escaped}척이 빠져나갔습니다.`, how: '안내가 뜨면 바로 좌익은 북서쪽, 우익은 북동쪽에 선을 긋고, 지나가는 적을 두 부대로 집중 포격하십시오.' }); else good.push(`적이 달아난 뒤 ${Math.round(t)}초 만에 입구를 막았습니다.`); }
    if (s.lost >= 4) { const k = Object.keys(s.lostBy).reduce((a, b) => s.lostBy[b] > s.lostBy[a] ? b : a); bad.push({ id: 'loss', w: s.lost, t: `${NAMES[k]}을 지키십시오`, d: `잃은 배 ${s.lost}척 가운데 ${s.lostBy[k]}척이 ${NAMES[k]}에서 나왔습니다.`, how: '적이 바짝 붙은 부대부터 그 앞을 집중 포격하십시오. 가까이 붙은 적의 공격이 가장 아픕니다.' }); } else good.push(s.lost ? `배를 ${s.lost}척만 잃었습니다.` : '배를 한 척도 잃지 않았습니다.');
    if (s.fired < 12) bad.push({ id: 'aim', w: 5, t: '집중 포격을 장전하는 동안 직접 쏘십시오', d: `직접 포격은 ${s.fired}번이었습니다. 15번 이상 맞히면 만점입니다.`, how: '세 부대가 모두 장전 중일 때 대장선으로 돌아가 쏘십시오.' }); else if (acc < .55) bad.push({ id: 'aim', w: 5, t: '움직이는 적의 앞쪽을 겨누십시오', d: `${s.fired}번 가운데 ${s.hits}번 맞혔습니다.`, how: S.hard ? '포탄이 날아가는 동안 적이 나아갈 자리를 어림해 쏘십시오.' : '적 근처에 뜨는 노란 고리를 그대로 누르십시오.' }); else good.push(`직접 포격 ${s.fired}번 가운데 ${s.hits}번을 맞혔습니다.`);
    if (judged && first < judged) bad.push({ id: 'judge', w: 2, t: '판단 문제는 지형부터 살피십시오', d: `${judged}문항 가운데 ${first}문항을 한 번에 맞혔습니다.`, how: '우리 판옥선은 넓은 바다에서 거리를 두고 포를 쏠 때 강합니다.' });
    return { good, bad: bad.sort((a, b) => b.w - a.w).slice(0, 3) };
  }
  root.Sim = { create, score, now, review, GRADES, sd, mid, width, ISLANDS, REEFS, KILL, SLOT, NAMES, RANGE, clamp, smooth, ang };
})(typeof window === 'undefined' ? globalThis : window);
