// 명량 대첩 – 전투 규칙(화면과 무관). 좌표: x 해남(-)/진도(+), z 우수영 쪽(+)/적이 오는 쪽(-). 화면 위쪽이 남동쪽이다.
(function (root) {
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ang = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

  // ── 지형: 가운데가 잘록한 물길 ──
  const ISLANDS = [{ name: '양도', x: -34, z: 92, r: 11 }, { x: 62, z: 118, r: 9 }, { x: -58, z: -150, r: 12 }, { x: 66, z: -172, r: 14 }];
  const REEFS = [{ x: -15, z: -34, r: 1.6 }, { x: 14, z: -52, r: 1.7 }, { x: -11, z: -62, r: 1.5 }];
  const mid = z => 4 * Math.sin((z + 45) * .05) * smooth(10, -20, z) * smooth(-110, -80, z);
  const width = z => 15 + 24 * smooth(-30, 6, z) + 60 * smooth(12, 70, z) + 80 * smooth(-66, -120, z);
  function sd(x, z) { // 해안까지의 거리(물 +, 땅 -)
    const n = Math.sin(x * .13 + z * .09) * 1.4 + Math.sin(z * .23) * 1;
    let d = width(z) - Math.abs(x - mid(z)) + n; for (const i of ISLANDS) d = Math.min(d, Math.hypot(x - i.x, z - i.z) - i.r + n * i.r / 24); return d;
  }
  const HOLD = { x: 0, z: 6, r: 15 }, KILL = { x: 0, z: 6, r: 15 }, SLOT = { L: { x: 0, z: 0 }, C: { x: 0, z: 0 }, R: { x: 0, z: 0 } };
  const NAMES = { F: '대장선', A: '안위 부대', B: '김응함 부대' }, REAL = 31, TOTAL = 133;
  const TYPES = { panok: { hp: 100, sp: 3.4, turn: 1.6, r: 2.3 }, large: { hp: 105, sp: 2.4, turn: .8, r: 2.4 }, mid: { hp: 72, sp: 2.7, turn: 1, r: 1.9 }, small: { hp: 44, sp: 3, turn: 1.2, r: 1.4 } };
  const RANGE = 33, TIDE = 1.55, SLACK = 48; // SLACK: 일자진을 친 뒤 물살이 멎을 때까지의 시간

  function create(opt = {}) {
    const S = {
      hard: !!opt.hard, phase: 'scout', t: 0, pt: 0, units: [], shots: [], ev: [], squads: {}, tide: 1, courage: 0, wall: 0, active: 0,
      pilot: null, input: { x: 0, z: 0, run: false }, anchor: false, stamina: 1, gun: 0, grap: null, grapT: 0, grapCd: 6, spawnT: 0, morale: 100,
      stats: { sunk: 0, captured: 0, lost: 0, leak: 0, fired: 0, hits: 0, broad: 0, mine: 0, cut: 0, vol: {}, ready: 0, holdT: 0, holdIn: 0, wallSum: 0, wallN: 0, lostBy: {}, saved: null }, result: null, fail: null
    };
    const add = (side, type, squad, x, z, h) => { const T = TYPES[type], u = { id: S.units.length, side, type, squad, x, z, h, v: 0, hp: T.hp, max: T.hp, r: T.r, rl: rnd(5), st: 'ok', dt: 0, ph: rnd(TAU), lane: 0, slow: 0 }; S.units.push(u); return u; };
    S.flag = add('J', 'panok', 'F', 0, 10, Math.PI); S.flag.flag = true; S.flag.hp = S.flag.max = 420;
    for (const [k, x] of [['A', -22], ['B', 22]]) { const q = S.squads[k] = { k, name: NAMES[k], x, z: 84, dx: x, dz: 84, f: Math.PI, units: [], cd: 0 }; for (let i = 0; i < 6; i++) q.units.push(add('J', 'panok', k, x + (i % 3 - 1) * 6, 84 + (i / 3 | 0) * 7, Math.PI)); }
    S.an = S.squads.A.units[1]; S.an.lead = true; S.an.hp = S.an.max = 190; S.squads.F = { k: 'F', units: [S.flag], cd: 0 };
    // 적 함대 133척: 물길 밖에서 차례를 기다린다
    const slot = i => ({ x: (i % 9 - 4) * 6.4 + (i / 9 | 0) % 2 * 3, z: -98 - (i / 9 | 0) * 7 });
    let queue = []; for (let i = 0; i < TOTAL; i++) { const r = (i * 37 % 100) / 100, u = add('E', i === 12 ? 'large' : r < .1 ? 'large' : r < .65 ? 'mid' : 'small', 'E', 0, 0, 0), p = slot(i); u.x = p.x; u.z = p.z; u.st = 'wait'; u.lane = rnd(1, -1); queue.push(u); }
    S.boss = queue.splice(12, 1)[0]; S.boss.boss = true; S.boss.hp = S.boss.max = 170; queue.push(S.boss); // 적장의 배는 뒤에 있다가 안위를 덮친다
    const live = side => S.units.filter(u => u.side === side && u.st === 'ok'), msg = (text, tone) => S.ev.push({ k: 'msg', text, tone }); S.live = live;
    const release = (z, x) => { const i = queue.findIndex(u => !u.boss); if (i < 0) return null; const u = queue.splice(i, 1)[0]; u.st = 'ok'; if (z !== undefined) { u.z = z; u.x = x ?? mid(z) + u.lane * 9; } return u; };
    S.waiting = () => queue.length;

    // 물살: +는 적이 밀려오는 방향, -는 적 쪽으로 되돌아가는 방향. 좁을수록 빠르다
    S.flow = (x, z) => S.tide * TIDE * (.28 + .72 * smooth(48, 15, width(z))) * smooth(86, 50, z) * smooth(-150, -110, z) * smooth(-1, 5, sd(x, z) + 1);

    // ── 명령 ──
    const offshore = (x, z) => { let g = 0; while (sd(x, z) < 4 && g++ < 60) x += (mid(z) - x) * .08; return { x: clamp(x, -90, 90), z: clamp(z, -110, 80) }; };
    function along(L, t) { let d = 0; const seg = []; for (let i = 1; i < L.length; i++) { const l = Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); seg.push(l); d += l; } d *= t; for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, d / seg[i]) : 0; return { x: L[i].x + (L[i + 1].x - L[i].x) * k, z: L[i].z + (L[i + 1].z - L[i].z) * k }; } d -= seg[i]; } return L[0]; }
    function slots(q) {
      const us = q.units.filter(u => u.st === 'ok' && !(S.phase === 'save' && u === S.an)), n = us.length;
      if (q.line) { const rows = clamp(Math.ceil((n - 1) * 4.4 / q.len), 1, 3), per = Math.ceil(n / rows); return us.map((u, i) => { const row = i % rows, c = Math.floor(i / rows), p = along(q.line, per > 1 ? c / (per - 1) : .5); return { x: p.x, z: p.z + row * 6, u }; }); }
      return us.map((u, i) => ({ x: q.dx + (i % 3 - 1) * 6.2, z: q.dz + (i / 3 | 0) * 7, u }));
    }
    S.can = k => k !== 'F' && (S.phase === 'line' || S.phase === 'push');
    S.line = (k, pts) => {
      const q = S.squads[k]; if (!q || !S.can(k) || pts.length < 2) return false; let L = pts.map(p => offshore(p.x, p.z)), len = 0; for (let i = 1; i < L.length; i++) len += Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z);
      if (len < 8) return false; if (L[0].x > L[L.length - 1].x) L = L.reverse(); q.line = L; q.len = len; q.drawn = true; q.rush = 8; return true;
    };
    S.board = () => { if (S.flag.st !== 'ok') return false; S.pilot = S.flag; return true; };
    S.unboard = () => { if (S.grap) return; S.pilot = null; S.keep = { x: S.flag.x, z: S.flag.z }; };
    S.setAnchor = v => { S.anchor = !!v; if (v) S.stats.anchored = 1; };
    S.flight = d => .35 + d / 34; S.reach = 38;
    const shell = (u, x, z, spread, dmg, aoe, me) => { const a = rnd(TAU), r = Math.sqrt(Math.random()) * spread, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; S.shots.push({ x: u.x, z: u.z, tx, tz, t: 0, T: S.flight(Math.hypot(x - u.x, z - u.z)), aoe, dmg, me }); S.ev.push({ k: 'shot', x: u.x, z: u.z, tx, tz }); };
    S.broadside = (x, z) => { const u = S.pilot; return !!u && Math.abs(Math.cos(ang(Math.atan2(x - u.x, z - u.z) - u.h))) < .72; };
    S.fireAt = (x, z) => {
      const u = S.pilot; if (!u || u.st !== 'ok' || S.gun > 0 || S.grap || S.phase === 'scout') return false; if (Math.hypot(x - u.x, z - u.z) > S.reach) return 'far';
      const b = S.broadside(x, z), n = b ? 5 : 2; for (let i = 0; i < n; i++) shell(u, x, z, 1.7, 14, 2.5, true); S.stats.fired++; if (b) S.stats.broad++; S.lastGuns = n; S.volleyId = (S.volleyId || 0) + 1; S.shots.slice(-n).forEach(s => s.id = S.volleyId); S.gun = S.gunMax = S.hard ? 2.8 : 2.2; return true;
    };
    const power = () => (S.hard ? .85 : 1) * (.65 + .55 * S.wall) * (S.phase === 'push' ? S.tide < 0 ? 1.45 : 1 : 1);
    S.focus = (k, x, z) => {
      const q = S.squads[k]; if (!S.can(k) || q.cd > 0) return false; let n = 0; for (const u of q.units) if (u.st === 'ok' && Math.hypot(x - u.x, z - u.z) < S.reach + 2) { for (let i = 0; i < 2; i++) shell(u, x, z, 4.6, 10 * power(), 2.5); n++; }
      if (!n) return 'far'; S.stats.vol[k] = (S.stats.vol[k] || 0) + 1; q.cd = q.cdMax = S.hard ? 8 : 6.5; S.ev.push({ k: 'volley' }); return true;
    };
    S.best = k => { // 추천 표적: 사거리 안에서 적이 가장 뭉친 곳
      const q = S.squads[k], us = q.units.filter(u => u.st === 'ok'), E = live('E'); if (!us.length) return null; let b = null, m = 0;
      for (const e of E) { const d = Math.hypot(e.x - q.x, e.z - q.z); if (d > 42) continue; const T = S.flight(d), v = vel(e), x = e.x + v.x * T, z = e.z + v.z * T, g = us.filter(u => Math.hypot(x - u.x, z - u.z) < S.reach).length; if (g < us.length * .4) continue; let n = 0; for (const f of E) { const c = Math.hypot(f.x - e.x, f.z - e.z); if (c < 7) n += 1 - c / 10; } n *= g; if (n > m) { m = n; b = { x, z, n }; } } return b;
    };
    const vel = e => ({ x: Math.sin(e.h) * e.v, z: Math.cos(e.h) * e.v + (e.stick || S.training ? 0 : S.flow(e.x, e.z)) }); S.vel = vel;
    S.cut = () => { const g = S.grap; if (!g) return false; if (++g.n >= g.need) { hurt(g.e, 16); const u = S.pilot, a = Math.atan2(g.e.x - u.x, g.e.z - u.z); g.e.x += Math.sin(a) * 3; g.e.z += Math.cos(a) * 3; g.e.slow = 5; S.grap = null; S.grapCd = S.hard ? 7 : 10; S.stats.cut++; msg('밧줄을 끊어 냈습니다! 거리를 벌리십시오.'); } return true; };

    // ── 단계 ──
    S.start = p => { S.phase = p; S.pt = 0; if (p !== 'scout') S.board(); if (p === 'hold') for (let i = 0; i < 5; i++) release(-58 - i * 6); };
    S.call = () => { // 초요기: 안위의 배가 먼저 나와 적에게 에워싸인다
      S.phase = 'save'; S.pt = 0; S.ev.push({ k: 'drum' }); S.squads.A.dx = -20; S.squads.B.dx = 20; S.squads.A.dz = S.squads.B.dz = 30; S.squads.A.rush = S.squads.B.rush = 99; const a = S.an; a.x = 13; a.z = 40; S.flag.hp = Math.min(S.flag.max, S.flag.hp + 90);
      queue.splice(queue.indexOf(S.boss), 1); S.boss.st = 'ok'; S.boss.z = -50; S.boss.x = mid(-50); S.trio = [S.boss, release(-44, mid(-44) - 5), release(-46, mid(-46) + 5)]; S.trio.forEach((e, i) => { e.stick = 1; e.hold = [[0, -3.9, 0], [-3.9, .6, 1.4], [3.9, .6, -1.4]][i]; e.hp = e.max = Math.max(e.max, 60); });
      for (const e of live('E')) if (!e.stick && e.z > -30 && e.z < 60) { const d = Math.hypot(e.x - a.x, e.z + 14); if (d < 16) e.slow = 6; }
    };
    S.form = () => { S.phase = 'line'; S.pt = 0; S.squads.A.rush = S.squads.B.rush = 0; for (const e of S.trio || []) { e.stick = 0; e.hold = null; } S.trio = null; S.squads.A.dx = -18; S.squads.B.dx = 18; S.squads.A.dz = S.squads.B.dz = 22; };
    S.signal = auto => {
      if (S.phase !== 'line' || S.pt < 3) return false; S.phase = 'push'; S.signalAt = S.pt - SLACK; S.pt = 0; S.stats.auto = !!auto; S.ev.push({ k: 'signal' });
      const N = S.hard ? 24 : 21; for (let i = 0; i < N; i++) release(-52 - (i / 4 | 0) * 6.5, mid(-52 - (i / 4 | 0) * 6.5) + (i % 4 - 1.5) * 5.4); return true; // 좁은 물길에 뒤엉킨 후속 함대
    };
    S.toSlack = () => S.phase === 'line' ? SLACK - S.pt : S.tide > 0 ? 9 : 0;

    function near(u, arr) { let b = null, d = 1e9; for (const e of arr) { const q = (e.x - u.x) ** 2 + (e.z - u.z) ** 2; if (q < d) { d = q; b = e; } } return b && { u: b, d: Math.sqrt(d) }; }
    function shoot(u, e, dmg) { const d = Math.hypot(e.x - u.x, e.z - u.z), T = S.flight(d), hit = Math.random() < clamp(.15 + .55 * (1 - d / (RANGE + 6)), .1, .9), m = hit ? 0 : 3.2, v = vel(e); S.shots.push({ x: u.x, z: u.z, tx: e.x + v.x * T + rnd(m, -m), tz: e.z + v.z * T + rnd(m, -m), t: 0, T, e, dmg: hit ? dmg : 0 }); S.ev.push({ k: 'shot', x: u.x, z: u.z, tx: e.x, tz: e.z }); }
    function hurt(u, d) {
      if (u.st !== 'ok') return; u.hp -= d; if (u.hp > 0) return; u.hp = 0; u.dt = 0; u.st = 'sinking';
      if (u.side === 'E') { S.stats.sunk++; if (S.phase === 'hold') S.courage = Math.min(100, S.courage + 5); if (u.boss) { S.bossDown = true; S.ev.push({ k: 'boss' }); } }
      else { S.stats.lost++; S.stats.lostBy[u.squad] = (S.stats.lostBy[u.squad] || 0) + 1; if (u.flag) { S.flagLost = true; S.pilot = null; S.grap = null; msg('대장선이 침몰했습니다.', 'alert'); } else if (u === S.an) msg('안위의 배가 가라앉았습니다.', 'alert'); }
      S.ev.push({ k: 'sink', x: u.x, z: u.z, side: u.side });
    }
    function steer(u, tx, tz, sp, dt, face) {
      const T = TYPES[u.type], dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz); let want, v; if (d < 1.4) { want = face ?? u.h; v = 0; } else { want = Math.atan2(dx, dz); const off = Math.abs(ang(want - u.h)); v = sp * Math.min(1, d / 5 + .15) * (u.side === 'J' ? (off > 1 ? .15 : 1) : Math.max(.3, Math.cos(off))); }
      if (u.slow > 0) { u.slow -= dt; v *= .5; } const da = ang(want - u.h); u.h += clamp(da, -T.turn * dt, T.turn * dt); u.v += (v - u.v) * Math.min(1, dt * 1.6); u.x += Math.sin(u.h) * u.v * dt; u.z += Math.cos(u.h) * u.v * dt;
    }

    S.step = dt => {
      if (S.result || S.fail) return; S.t += dt; S.pt += dt; S.gun = Math.max(0, S.gun - dt); S.grapCd = Math.max(0, S.grapCd - dt); for (const k of 'AB') { const q = S.squads[k]; q.cd = Math.max(0, q.cd - dt); q.rush = Math.max(0, (q.rush || 0) - dt); }
      // 물때
      if (S.phase === 'line' || S.phase === 'push') { const s = S.phase === 'line' ? S.pt : S.pt + S.signalAt + SLACK, w = 1 - 2 * smooth(SLACK - 9, SLACK + 7, s); S.tide = w; if (!S.slackSaid && s > SLACK - 11) { S.slackSaid = 1; S.ev.push({ k: 'slack' }); } if (!S.turned && s > SLACK) { S.turned = 1; S.ev.push({ k: 'turn' }); } }
      const run = S.input.run && Math.hypot(S.input.x, S.input.z) > .1 && S.stamina > 0 && !S.tired && !S.anchor && !!S.pilot; S.stamina = clamp(S.stamina + (run ? -.15 : .1) * dt, 0, 1); if (S.stamina <= 0) S.tired = true; if (S.stamina > .3) S.tired = false; S.running = run;
      const F = S.flag;
      if (S.pilot && F.st === 'ok') { // 직접 조종. 닻을 내리면 제자리에서 방향만 바꾼다
        const I = S.input, m = Math.min(1, Math.hypot(I.x, I.z)); let sp = 3.6 * m * (run ? 1.55 : 1); if (S.grap) sp *= .15; if (S.anchor) sp = 0;
        if (m > .1) { const a = Math.atan2(I.x, I.z), off = Math.abs(ang(a - F.h)); F.h += clamp(ang(a - F.h), -2 * dt, 2 * dt); F.v += (sp * (off > 1.4 ? .15 : 1) - F.v) * Math.min(1, dt * 2.4); } else F.v *= 1 - Math.min(1, dt * 1.4);
        F.x += Math.sin(F.h) * F.v * dt; F.z += Math.cos(F.h) * F.v * dt; if (!S.anchor) F.z += S.flow(F.x, F.z) * (S.grap ? .4 : 1) * dt; F.x = clamp(F.x, -90, 90); F.z = clamp(F.z, -112, 96);
      } else if (F.st === 'ok') { F.v *= 1 - dt; const k = S.keep; if (k) { F.x += (k.x - F.x) * dt; F.z += (k.z - F.z) * dt; } }
      const J = live('J'), E = live('E'); S.active = E.length;

      // 적의 보충과 대기 줄
      const cap = S.training ? 0 : S.phase === 'hold' ? (S.hard ? 11 : 8) : S.phase === 'save' ? (S.hard ? 9 : 6) : S.phase === 'line' ? S.tide < .1 ? 0 : (S.hard ? 14 : 9) : 0;
      if (E.length < cap && (S.spawnT -= dt) <= 0) { S.spawnT = S.phase === 'line' ? 2 : S.hard ? 2.2 : 2.9; release(-74 + rnd(4)); }
      queue.forEach((u, i) => { const p = slot(i); u.x += clamp(p.x - u.x, -2 * dt, 2 * dt); u.z += clamp(p.z - u.z, -2 * dt, 2 * dt); });

      // 조선 부대 이동
      const front = E.length ? E.map(e => e.z).sort((a, b) => b - a)[Math.min(3, E.length - 1)] : -60; S.front = front;
      for (const k of 'AB') {
        const q = S.squads[k], us = q.units.filter(u => u.st === 'ok'); if (!us.length) continue; q.x = us.reduce((a, u) => a + u.x, 0) / us.length; q.z = us.reduce((a, u) => a + u.z, 0) / us.length;
        if (S.phase === 'push') { if (!q.line) { q.line = [[-20, 0], [-4, -2]].map(([x, z]) => ({ x: k === 'A' ? x : -x, z })).sort((a, b) => a.x - b.x); q.len = 16; } if (!(q.rush > 0) && q.z > front + 11) { const m = Math.min(...q.line.map(p => p.z)); if (m > -78) { for (const p of q.line) { p.z -= 3 * dt; const w = width(p.z) - 5, c = mid(p.z); p.x = clamp(p.x, c - w, c + w); } q.len = Math.max(8, Math.hypot(q.line[0].x - q.line[q.line.length - 1].x, q.line[0].z - q.line[q.line.length - 1].z)); } } }
        const sp = S.phase === 'push' ? 5 : q.rush > 0 ? 5.4 : 3.4;
        for (const p of slots(q)) { const d = Math.hypot(p.x - p.u.x, p.z - p.u.z); steer(p.u, p.x, p.z, sp, dt, Math.PI); if (d > 3) p.u.z += S.flow(p.u.x, p.u.z) * .5 * dt; } // 자리를 잡은 배는 닻을 내린 것으로 본다
      }
      if (S.phase === 'save' && S.an.st === 'ok') { const a = S.an; steer(a, 13, -13, 6, dt, Math.PI); hurt(a, S.trio.filter(e => e.st === 'ok' && Math.hypot(e.x - a.x, e.z - a.z) < 6).length * (S.hard ? 1.5 : .8) * dt); }

      // 왜군 이동·공격
      const wallX = J.filter(u => u.z > -45 && u.z < 50 && !(u.v > 4)).map(u => u.x).sort((a, b) => a - b);
      for (const e of E) {
        const T = TYPES[e.type]; let sp = T.sp;
        if (S.training) { const p = e.patrol; if (p) { if ((e.x - p.x) * p.s > 13) p.s *= -1; steer(e, p.x + p.s * 22, p.z, 2.4, dt); } else e.v = 0; continue; }
        if (e.stick && S.an.st === 'ok') { const a = S.an, h = e.hold; steer(e, a.x + h[0], a.z + h[1] , 5.5, dt, h[2]); continue; }
        if (S.phase === 'push') { // 물살이 돌아서면 뱃머리를 돌리지 못하고 서로 부딪힌다
          const jam = S.tide < 0 && S.pt < 16; e.flee ??= Math.random() < .5 || e.z < -40; if (S.pt > 9) e.flee = true;
          if (e.flee) steer(e, e.z > -70 ? mid(e.z - 12) + e.lane * 8 : e.x + e.lane * 6, e.z - 12, sp * (jam ? .3 : 1), dt); else { const n = near(e, J); if (n) steer(e, n.u.x, n.u.z, sp * .8, dt); }
          e.z += S.flow(e.x, e.z) * (jam ? .55 : 1) * dt; if (S.tide < 0 && Math.random() < dt * 2) { const n = near(e, E.filter(o => o !== e)); if (n && n.d < (e.r + n.u.r) * .95) { hurt(e, 1.6); if (Math.random() < .2) S.ev.push({ k: 'hit', x: e.x, z: e.z }); } }
          if (e.z < -116) { e.st = 'escaped'; continue; }
        } else {
          e.z += S.flow(e.x, e.z) * .8 * dt; const n = near(e, J);
          if (e.z < -34) steer(e, mid(e.z + 12) + e.lane * 7, e.z + 12, sp, dt);
          else { // 넷 중 하나는 빈틈을 찾아 뚫고 지나가려 한다
            e.runner ??= Math.random() < (S.phase === 'line' ? .5 : S.phase === 'hold' ? .3 : .15);
            if (e.runner && !(n && n.d < 5.2)) { let gx = e.x, g = 0; const xs = [-width(e.z) + 2, ...wallX, width(e.z) - 2]; for (let i = 1; i < xs.length; i++) { const w = xs[i] - xs[i - 1], c = (xs[i] + xs[i - 1]) / 2, s = w - Math.abs(c - e.x) * .5; if (w > 9 && s > g) { g = s; gx = c; } } if (S.phase === 'hold' && g <= 0) gx = e.x; steer(e, e.z > 24 ? e.x * .9 : gx, e.z + 14, sp, dt); }
            else if (n) { const stop = n.d < 3.8; steer(e, stop ? e.x : n.u.x, stop ? e.z : n.u.z, sp, dt); }
          }
          if (e.z > 60) { e.st = 'through'; S.stats.leak++; if (S.phase === 'hold') S.courage = Math.max(0, S.courage - 6); msg(`적선 ${S.stats.leak}척이 방어선을 지나갔습니다.`, S.stats.leak > 5 ? 'alert' : ''); continue; }
        }
        const n = near(e, J); if (n && n.d < 10) { const w = e.type === 'large' ? .62 : e.type === 'mid' ? .46 : .32, h = S.hard ? 1.5 : .72, crowd = n.u.flag && S.phase === 'hold' ? .75 : 1; hurt(n.u, dt * w * h * crowd * (e.flee ? .3 : 1) * (n.d < 4.8 ? 3 : 1)); if (Math.random() < dt * .5) S.ev.push({ k: 'musket', x: e.x, z: e.z }); }
      }

      // 단계별 판정
      if (S.phase === 'hold' && !S.training) { const inn = Math.hypot(F.x - HOLD.x, F.z - HOLD.z) < HOLD.r; S.inZone = inn; if (S.pt > 5) { S.stats.holdT += dt; if (inn) S.stats.holdIn += dt; } S.courage = clamp(S.courage + (inn ? 1.15 : -1.4) * dt, 0, 100); if (S.courage >= 100 && !S.called) { S.called = 1; S.ev.push({ k: 'waver' }); } }
      if (S.phase === 'save') { const left = S.trio.filter(e => e.st === 'ok'); if (S.an.st !== 'ok' || !left.length) { if (S.stats.saved === null) { S.stats.saved = S.an.st === 'ok'; S.ev.push({ k: 'saved' }); } } }
      if (S.phase === 'line' || S.phase === 'push') { // 일자진 완성도: 물길 폭을 얼마나 막았는가
        const z = J.length ? J.map(u => u.z).sort((a, b) => a - b)[J.length >> 1] : 0, w = Math.min(width(z), 38), bins = new Set(); for (const u of J) if (Math.abs(u.z - z) < 14) for (const o of [-2.6, 0, 2.6]) bins.add(Math.floor((u.x + o - mid(z) + w) / (2 * w) * 10)); let c = 0; for (let i = 0; i < 10; i++) if (bins.has(i)) c++; S.wall += (c / 10 - S.wall) * Math.min(1, dt * 2); if (S.phase === 'line' && S.pt > 14) { S.stats.wallSum += S.wall; S.stats.wallN++; }
        for (const k of 'AB') { const q = S.squads[k]; if (!(q.cd > 0) && E.some(e => Math.hypot(e.x - q.x, e.z - q.z) < 34)) S.stats.ready += dt; }
      }
      if (S.phase === 'line' && S.pt > SLACK + 40) S.signal(true);
      // 포격
      for (const u of J) { if (S.training) { u.hp = u.max; u.rl = 9; } u.rl -= dt; if (u.rl > 0 || S.phase === 'scout') continue; const n = near(u, E.filter(e => !e.patrol)); if (n && n.d < (u.flag ? 26 : RANGE)) { u.rl = S.demo ? rnd(8, 5) : u.flag ? 3.4 : rnd(22, 14); shoot(u, n.u, 12 * (u.flag ? 1 : power())); } else u.rl = .4; }
      if (S.pilot && !S.training) { const u = S.pilot; if (S.grap) { if (S.grap.e.st !== 'ok') S.grap = null; else hurt(u, (S.hard ? 6 : 3.5) * dt); } else if (S.grapCd <= 0) { const n = near(u, E.filter(e => e.st === 'ok' && !e.stick)); if (n && n.d < 4.7) { S.grapT += dt; if (S.grapT > .8) { S.grapT = 0; S.grap = { e: n.u, n: 0, need: S.hard ? 10 : 7 }; S.ev.push({ k: 'grap' }); } } else S.grapT = 0; } }

      // 충돌
      const A = S.units.filter(u => u.st === 'ok');
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * .85; if (Math.abs(dx) > m || Math.abs(dz) > m) continue; const d = Math.hypot(dx, dz) || .01; if (d < m) { const p = (m - d) * Math.min(1, dt * 6), wa = a.flag && S.anchor ? 0 : b.flag && S.anchor ? 1 : .5; a.x -= dx / d * p * wa; a.z -= dz / d * p * wa; b.x += dx / d * p * (1 - wa); b.z += dz / d * p * (1 - wa); } }
      for (const u of A) {
        for (const r of REEFS) { const dx = u.x - r.x, dz = u.z - r.z, d = Math.hypot(dx, dz) || .01, m = r.r + 1.5; if (d < m) { u.x += dx / d * (m - d); u.z += dz / d * (m - d); if (u.flag) { hurt(u, 8 * dt); if (!S.reefT || S.t - S.reefT > 6) { S.reefT = S.t; msg('암초에 부딪혔습니다! 물길 가운데로 가십시오.', 'alert'); } } } }
        const d = sd(u.x, u.z); if (d < 2) { const gx = sd(u.x + .5, u.z) - sd(u.x - .5, u.z), gz = sd(u.x, u.z + .5) - sd(u.x, u.z - .5), l = Math.hypot(gx, gz) || 1; u.x += gx / l * (2 - d) * .5; u.z += gz / l * (2 - d) * .5; }
      }
      for (const u of S.units) if (u.st === 'sinking') { u.dt += dt; u.z += S.flow(u.x, u.z) * .5 * dt; if (u.dt > 7) u.st = 'sunk'; }
      for (const s of S.shots) { s.t += dt; if (s.t < s.T) continue;
        if (s.aoe) { let n = 0; for (const e of E) if (e.st === 'ok' && Math.hypot(e.x - s.tx, e.z - s.tz) < s.aoe + e.r * .4) { hurt(e, s.dmg); n++; if (s.me && e.st !== 'ok') S.stats.mine++; } S.ev.push({ k: n ? 'hit' : 'splash', x: s.tx, z: s.tz, me: s.me }); if (s.me && n && S.hitId !== s.id) { S.hitId = s.id; S.stats.hits++; } continue; }
        if (s.dmg && s.e.st === 'ok') { hurt(s.e, s.dmg); S.ev.push({ k: 'hit', x: s.tx, z: s.tz }); } else S.ev.push({ k: 'splash', x: s.tx, z: s.tz }); }
      S.shots = S.shots.filter(s => s.t < s.T);

      if (S.training) return;
      if (S.flagLost || S.stats.lost > 6) return end(false);
      if (S.stats.leak >= (S.hard ? 12 : 16)) { S.leakLost = true; return end(false); }
      if (S.phase === 'push') { S.moraleNow = clamp(100 - S.stats.sunk / REAL * 90 - S.pt * .4, 0, 100); if (S.pt > 6 && (!live('E').length || S.pt > 75)) end(true); }
    };
    function end(ok) { const s = S.stats, kill = s.sunk; S.result = { ok, kill, wall: s.wallN ? s.wallSum / s.wallN : 0, grade: !ok ? '패배' : kill >= REAL ? '기적 같은 승리' : kill >= 20 ? '승리' : '힘겨운 승리' }; }

    // ── 훈련과 건너뛰기 ──
    S.train = () => { S.training = true; S.phase = 'line'; S.units = S.units.filter(u => u.side === 'J'); queue = []; for (const [k, x] of [['A', -24], ['B', 24]]) { const q = S.squads[k]; q.dx = x; q.dz = 34; for (const o of slots(q)) { o.u.x = o.x; o.u.z = o.z; } } S.flag.x = 0; S.flag.z = 26; S.board(); };
    const step0 = S.step; S.step = dt => { if (S.training) { S.pt = 1; } step0(dt); if (S.training) S.tide = S.trainTide ?? .8; };
    S.target = (x, z, o = {}) => { S.units = S.units.filter(u => u.side === 'J'); S.grap = null; const p = offshore(x, z), u = add('E', 'large', 'E', p.x, p.z, o.patrol ? Math.PI / 2 : 0); u.id = 900; u.hp = u.max = o.hp || 1e6; u.patrol = o.patrol && { x: p.x, z: p.z, s: 1 }; return u; };
    S.hook = () => { const u = S.pilot; if (!u) return; const e = S.target(u.x + 3.8, u.z); e.x = u.x + 3.8; e.z = u.z; S.grap = { e, n: 0, need: 7 }; S.ev.push({ k: 'grap' }); };
    S.skipTo = p => {
      S.skipped = p; S.start('hold'); const adv = n => { for (let i = 0; i < n; i++) { S.flag.hp = S.flag.max; S.grap = null; step0(1 / 30); } S.stats.leak = 0; S.ev.length = 0; }; S.anchor = true; F0(); adv(420); S.courage = 100; S.called = 1; S.stats.holdT = S.stats.holdIn = 0; S.flag.hp = S.flag.max; if (p === 'waver') { S.anchor = false; return; }
      S.call(); if (p === 'save') { S.anchor = false; return; } for (const e of S.trio) hurt(e, 999); adv(150); S.stats.saved = true; S.form(); S.anchor = false; S.flag.hp = S.flag.max;
      if (p === 'push') { S.practice = true; S.line('A', [{ x: -29, z: -2 }, { x: -3, z: -5 }]); S.line('B', [{ x: 3, z: -5 }, { x: 29, z: -2 }]); S.anchor = true; adv(30 * (SLACK - 4)); S.anchor = false; for (const u of live('J')) u.hp = Math.max(u.hp, u.max * .8); }
    };
    const F0 = () => { S.flag.x = 0; S.flag.z = 4; S.flag.h = Math.PI / 2; };
    return S;
  }

  // ── 작전 점수(100점) ──
  const GRADES = [['S', 90, '빈틈없는 지휘'], ['A', 80, '뛰어난 지휘'], ['B', 65, '안정된 지휘'], ['C', 50, '보완이 필요한 지휘'], ['D', 0, '다시 도전이 필요한 지휘']];
  const timing = a => a === undefined ? 0 : a < -2 ? clamp(1 + (a + 2) / 25, .1, 1) : a <= 14 ? 1 : clamp(1 - (a - 14) / 30, .2, 1);
  function score(S, judged = 0, first = 0, r = S.result) {
    const s = S.stats, items = [], add = (name, max, v, note) => items.push({ name, max, got: Math.round(max * clamp(v, 0, 1)), note }), hold = s.holdT > 3 ? s.holdIn / s.holdT : null;
    add('전과', 40, (r.kill - 5) / (REAL - 5), `격파 ${r.kill}척 (실제 역사인 31척이면 만점, 5척 이하는 0점)`);
    add('함대 보존', 20, 1 - s.lost / 5, `잃은 배 ${s.lost}척 (한 척에 4점씩 감점)`);
    if (!S.practice) add('물길 지키기', 15, (hold === null ? 0 : .5 * clamp((hold - .3) / .6, 0, 1)) + (hold === null ? 1 : .5) * (1 - s.leak / 10), `${hold === null ? '' : `자리를 지킨 시간 ${Math.round(hold * 100)}%, `}지나간 적 ${s.leak}척`);
    if (!S.practice) add('물살 이용', 10, timing(S.signalAt), S.signalAt === undefined ? '총공격 신호를 올리지 못함' : s.auto ? '물살이 바뀐 뒤 신호가 너무 늦음' : S.signalAt < -2 ? `물살이 바뀌기 ${Math.round(-S.signalAt)}초 전에 신호` : `물살이 바뀌고 ${Math.max(0, Math.round(S.signalAt))}초 뒤 신호`);
    add('직접 포격', 10, .5 * clamp(s.hits / Math.max(s.fired, 1) / .7, 0, 1) + .5 * clamp(s.hits / 18, 0, 1), `${s.fired}번 쏘아 ${s.hits}번 명중 (18번 이상 맞히고 명중률 70%면 만점)`);
    if (judged) add('작전 판단', 5, first / judged, `${judged}문항 중 첫 시도 정답 ${first}문항`);
    const max = items.reduce((a, i) => a + i.max, 0), raw = Math.round(items.reduce((a, i) => a + i.got, 0) / max * 100), total = r.ok ? raw : Math.min(raw, 49), g = GRADES.findIndex(x => total >= x[1]);
    return { total, capped: total < raw, scaled: max < 100, grade: GRADES[g][0], title: GRADES[g][2], next: g ? { grade: GRADES[g - 1][0], need: GRADES[g - 1][1] - total } : null, items };
  }
  function review(S, judged = 0, first = 0) { // 잘한 점과 다음 판에 바꿀 점
    const s = S.stats, r = S.result, good = [], bad = [], hold = s.holdT > 3 ? s.holdIn / s.holdT : null, vol = (s.vol.A || 0) + (s.vol.B || 0), miss = Math.round(s.ready / (S.hard ? 8 : 6.5)), acc = s.fired ? s.hits / s.fired : 0;
    if (hold !== null) hold < .75 ? bad.push({ w: 9, t: '물길 어귀의 노란 원을 지키십시오', d: `자리를 지킨 시간이 ${Math.round(hold * 100)}%였습니다. 물살에 밀려나면 부하 장수들의 용기가 떨어집니다.`, how: '노란 원에 들어가 닻을 내리면 밀려나지 않습니다. 위험할 때만 닻을 올려 물러나십시오.' }) : good.push(`홀로 싸우는 동안 자리를 ${Math.round(hold * 100)}% 지켰습니다.`);
    if (s.fired > 5 && s.broad / s.fired < .5) bad.push({ w: 10, t: '옆구리로 쏘십시오', d: `${s.fired}번 가운데 ${s.broad}번만 옆구리로 쏘았습니다. 옆구리로는 5발, 앞뒤로는 2발이 나갑니다.`, how: '닻을 내린 채 왼쪽이나 오른쪽으로 방향을 돌리면, 제자리에서 옆구리를 적에게 보일 수 있습니다.' }); else if (s.fired > 5) good.push(`포격의 ${Math.round(s.broad / s.fired * 100)}%를 옆구리로 쏘았습니다.`);
    if (s.saved === false) bad.push({ w: 7, t: '안위의 배부터 구하십시오', d: '안위의 배가 적선 셋에 에워싸인 채 가라앉았습니다.', how: '초요기를 올린 뒤에는 안위의 배에 달라붙은 적만 골라 쏘십시오. 우리 배는 맞지 않습니다.' }); else if (s.saved && S.skipped !== 'line' && S.skipped !== 'push') good.push('에워싸인 안위의 배를 구했습니다.');
    if (!S.practice && S.signalAt !== undefined) { const v = timing(S.signalAt); if (v < .9) bad.push({ w: 12 * (1 - v) + 3, t: S.signalAt < 0 ? '물살이 바뀔 때까지 기다리십시오' : '물살이 바뀌면 바로 공격하십시오', d: S.signalAt < 0 ? `물살이 바뀌기 ${Math.round(-S.signalAt)}초 전에 공격해 거센 물살을 거슬러야 했습니다.` : `물살이 바뀌고 ${Math.round(S.signalAt)}초가 지나서야 공격했습니다.`, how: '화면 위의 물살 표시가 가운데를 지나 반대로 넘어가는 순간에 신호하십시오.' }); else good.push('물살이 바뀌는 때를 맞춰 총공격했습니다.'); }
    if (miss >= 4) bad.push({ w: Math.min(16, miss * 1.4), t: '두 부대의 집중 포격을 더 자주 쓰십시오', d: vol ? `${vol}번 쏘았고, 쏠 수 있었는데 놓친 기회가 약 ${miss}번입니다.` : `한 번도 쓰지 않았습니다. 쏠 수 있었던 기회가 약 ${miss}번입니다.`, how: '안위 부대와 김응함 부대를 번갈아 고르고, 적이 뭉친 곳을 한 번씩 누르십시오.' }); else if (vol > 6) good.push(`집중 포격을 ${vol}번 쓰며 화력을 이어 갔습니다.`);
    if (s.leak > 3) bad.push({ w: s.leak, t: '일자진의 빈틈을 없애십시오', d: `적선 ${s.leak}척이 옆으로 빠져나갔습니다. 평균 일자진 완성도는 ${Math.round(r.wall * 100)}%입니다.`, how: '한쪽 해안에서 가운데까지는 안위 부대, 가운데에서 반대쪽 해안까지는 김응함 부대로 이어 막으십시오.' });
    if (s.lost > 1) bad.push({ w: s.lost * 2, t: '배를 아끼십시오', d: `열세 척 가운데 ${s.lost}척을 잃었습니다.`, how: '적이 바짝 붙은 부대 앞을 먼저 쏘십시오. 가까이 붙은 적의 공격이 가장 아픕니다.' }); else good.push(s.lost ? '배를 한 척만 잃었습니다.' : '배를 한 척도 잃지 않았습니다.');
    if (s.fired >= 8 && acc < .5) bad.push({ w: 5, t: '물살까지 계산해 앞쪽을 겨누십시오', d: `${s.fired}번 가운데 ${s.hits}번 맞혔습니다.`, how: S.hard ? '물살이 셀수록 적이 더 많이 떠밀려 옵니다.' : '적 근처에 뜨는 노란 고리를 그대로 누르십시오.' }); else if (acc >= .6) good.push(`직접 포격 ${s.fired}번 가운데 ${s.hits}번을 맞혔습니다.`);
    if (judged && first < judged) bad.push({ w: 2, t: '판단 문제는 배의 수와 지형을 함께 보십시오', d: `${judged}문항 가운데 ${first}문항을 한 번에 맞혔습니다.`, how: '적이 한꺼번에 덤비지 못하는 곳에서 싸워야 적은 수로 버틸 수 있습니다.' });
    return { good, bad: bad.sort((a, b) => b.w - a.w).slice(0, 3) };
  }
  const now = (S, j, f) => score(S, j, f, { ok: true, kill: S.stats.sunk, wall: S.wall });
  root.Sims = { 1: root.Sim }; root.Sim = root.Sims[2] = { create, score, now, review, GRADES, sd, mid, width, ISLANDS, REEFS, KILL, SLOT, HOLD, NAMES, RANGE, REAL, TOTAL, SLACK, clamp, smooth, ang, two: true };
})(typeof window === 'undefined' ? globalThis : window);
