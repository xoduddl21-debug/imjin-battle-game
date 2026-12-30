// 노량 해전 – 전투 규칙(화면과 무관). 좌표: x 하동(-)/남해도(+), z 사천 쪽(-)/순천 쪽(+). 화면 위쪽이 동쪽이다.
// 배 한 척은 실제의 다섯 척쯤을 나타낸다: 일본 80척(300~500여 척), 조선 16척(80여 척), 명 40척(200여 척).
(function (root) {
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ang = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

  // ── 지형: 위쪽의 좁은 노량 물길, 아래쪽의 넓은 바다, 오른쪽의 관음포 ──
  const ISLANDS = [{ name: '죽도', x: -58, z: -4, r: 6 }, { x: -46, z: 74, r: 11 }], REEFS = [{ x: 27, z: -44, r: 1.6 }, { x: -30, z: -47, r: 1.7 }];
  const mid = z => 3 * Math.sin((z + 60) * .05) * smooth(-40, -64, z);
  const wide = z => smooth(-66, -22, z), right = z => 17 + 41 * wide(z) + 26 * smooth(66, 120, z) + 60 * smooth(-150, -200, z), left = z => 17 + 60 * wide(z) + 60 * smooth(-150, -200, z), width = z => (right(z) + left(z)) / 2;
  const MOUTH = { x: 58, z: 30, r: 15 }, BAY = { x: 88, z: 30 };
  function sd(x, z) { // 해안까지의 거리(물 +, 땅 -)
    const n = Math.sin(x * .13 + z * .09) * 1.4 + Math.sin(z * .23) * 1, u = x - mid(z); let d = Math.min(right(z) - u, left(z) + u) + n;
    const t = clamp((x - 48) / 48, 0, 1); d = Math.max(d, 15 + 8 * smooth(.25, 1, t) - Math.hypot(x - 48 - t * 48, z - 30) + n * .7);
    for (const i of ISLANDS) d = Math.min(d, Math.hypot(x - i.x, z - i.z) - i.r + n * i.r / 24); return d;
  }
  const NET = { x: 0, z: -14, r: 24 }, NONE = { x: 0, z: 0, r: 1 }, SLOT = { L: { x: 0, z: 0 }, C: { x: 0, z: 0 }, R: { x: 0, z: 0 } };
  const NAMES = { F: '대장선', A: '좌부대', B: '우부대' }, REAL = 40, TOTAL = 80, NIGHT = 16, DAWN = 52, WIN = 26;
  const TYPES = { panok: { hp: 100, sp: 3.4, turn: 1.6, r: 2.3 }, ming: { hp: 90, sp: 3, turn: 1.4, r: 2.2 }, large: { hp: 105, sp: 2.6, turn: .9, r: 2.4 }, mid: { hp: 72, sp: 3, turn: 1.1, r: 1.9 }, small: { hp: 44, sp: 3.3, turn: 1.3, r: 1.4 } };
  const RANGE = 33;

  function create(opt = {}) {
    const S = {
      hard: !!opt.hard, phase: 'scout', t: 0, pt: 0, units: [], shots: [], ev: [], squads: {}, tide: 0, wall: 0, active: 0, dark: 1, drum: 60, inNet: 0,
      pilot: null, input: { x: 0, z: 0, run: false }, ammo: 'ball', stamina: 1, gun: 0, grap: null, grapT: 0, grapCd: 6, spawnT: 0,
      stats: { sunk: 0, lost: 0, lostM: 0, leak: 0, fired: 0, hits: 0, broad: 0, mine: 0, cut: 0, fires: 0, burned: 0, vol: {}, ready: 0, wallSum: 0, wallN: 0, lostBy: {}, saved: null, beats: 0, drumSum: 0, drumN: 0 }, result: null, fail: null
    };
    const add = (side, type, squad, x, z, h) => { const T = TYPES[type], u = { id: S.units.length, side, type, squad, x, z, h, v: 0, hp: T.hp, max: T.hp, r: T.r, rl: rnd(5), st: 'ok', dt: 0, ph: rnd(TAU), lane: 0, slow: 0, burn: 0 }; S.units.push(u); return u; };
    S.flag = add('J', 'panok', 'F', 34, -4, -Math.PI / 2); S.flag.flag = true; S.flag.hp = S.flag.max = 420;
    const squad = (k, name, type, n, cols, x, z, h) => { const q = S.squads[k] = { k, name, x, z, dx: x, dz: z, f: h, units: [], cd: 0, cols }; for (let i = 0; i < n; i++) q.units.push(add('J', type, k, x + (i % cols - (cols - 1) / 2) * 6.2, z + (i / cols | 0) * 7, h)); return q; };
    squad('A', NAMES.A, 'panok', 7, 2, 44, -24, -Math.PI / 2); squad('B', NAMES.B, 'panok', 8, 2, 45, 12, -Math.PI / 2); squad('C', '명나라 수군', 'ming', 16, 3, -44, -24, Math.PI / 2); S.squads.F = { k: 'F', units: [S.flag], cd: 0 };
    S.an = S.squads.C.units[7]; S.an.lead = true; S.an.hp = S.an.max = 230; // 진린의 배
    for (let i = 0; i < 24; i++) { const u = add('J', 'ming', 'M', -66 + (i % 6) * 6.6, 28 + (i / 6 | 0) * 8, Math.PI * .8); u.st = 'wait'; }
    // 구원 함대: 좁은 노량 물길을 줄지어 지나온다
    const slot = i => ({ x: (i % 4 - 1.5) * 6.2 + (i / 4 | 0) % 2 * 2.4, z: -86 - (i / 4 | 0) * 6.2 });
    let queue = []; for (let i = 0; i < TOTAL; i++) { const r = (i * 37 % 100) / 100, u = add('E', i === 10 ? 'large' : r < .14 ? 'large' : r < .68 ? 'mid' : 'small', 'E', 0, 0, 0), p = slot(i); u.x = p.x; u.z = p.z; u.st = 'wait'; u.lane = rnd(1, -1); queue.push(u); }
    S.boss = queue.splice(10, 1)[0]; S.boss.boss = true; S.boss.hp = S.boss.max = 190; queue.push(S.boss); // 적의 대장선
    const live = side => S.units.filter(u => u.side === side && u.st === 'ok'), msg = (text, tone) => S.ev.push({ k: 'msg', text, tone }); S.live = live;
    const release = (x, z) => { const i = queue.findIndex(u => !u.boss); if (i < 0) return null; const u = queue.splice(i, 1)[0]; u.st = 'ok'; if (z !== undefined) { u.x = x; u.z = z; } return u; };
    S.waiting = () => queue.length; S.flow = () => 0;

    // ── 명령 ──
    const offshore = (x, z) => { let g = 0; while (sd(x, z) < 3 && g++ < 60) { x += ((z > 8 && z < 52 ? MOUTH.x : 0) - x) * .06; z += ((x > 40 ? MOUTH.z : z) - z) * .06; } return { x: clamp(x, -90, 112), z: clamp(z, -110, 90) }; };
    function along(L, t) { let d = 0; const seg = []; for (let i = 1; i < L.length; i++) { const l = Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); seg.push(l); d += l; } d *= t; for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, d / seg[i]) : 0; return { x: L[i].x + (L[i + 1].x - L[i].x) * k, z: L[i].z + (L[i + 1].z - L[i].z) * k }; } d -= seg[i]; } return L[0]; }
    function slots(q) {
      const us = q.units.filter(u => u.st === 'ok' && !(S.phase === 'save' && u === S.an)), n = us.length;
      if (q.line) { const rows = clamp(Math.ceil((n - 1) * 4 / q.len), 1, 3), per = Math.ceil(n / rows); return us.map((u, i) => { const row = i % rows, c = Math.floor(i / rows), p = along(q.line, per > 1 ? c / (per - 1) : .5); return { x: p.x - row * 6, z: p.z, u }; }); }
      return us.map((u, i) => ({ x: q.dx + (i % q.cols - (q.cols - 1) / 2) * 6.2, z: q.dz + (i / q.cols | 0) * 7, u }));
    }
    S.can = k => (k === 'A' || k === 'B') && (S.phase === 'seal' || S.phase === 'last');
    S.line = (k, pts) => {
      const q = S.squads[k]; if (!q || !S.can(k) || pts.length < 2) return false; let L = pts.map(p => offshore(p.x, p.z)), len = 0; for (let i = 1; i < L.length; i++) len += Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z);
      if (len < 6) return false; if (L[0].z > L[L.length - 1].z) L = L.reverse(); q.line = L; q.len = len; q.drawn = true; q.rush = 9; return true;
    };
    S.board = () => { if (S.flag.st !== 'ok' || S.fallen) return false; S.pilot = S.flag; return true; };
    S.unboard = () => { if (S.grap) return; S.pilot = null; S.keep = { x: S.flag.x, z: S.flag.z }; };
    S.setAmmo = v => { S.ammo = v; };
    S.flight = d => .35 + d / 34; S.reach = 38;
    const shell = (u, x, z, spread, dmg, aoe, me, fire) => { const a = rnd(TAU), r = Math.sqrt(Math.random()) * spread, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; S.shots.push({ x: u.x, z: u.z, tx, tz, t: 0, T: S.flight(Math.hypot(x - u.x, z - u.z)), aoe, dmg, me, fire }); S.ev.push({ k: fire ? 'arrow' : 'shot', x: u.x, z: u.z, tx, tz }); };
    S.broadside = (x, z) => { const u = S.pilot; return !!u && Math.abs(Math.cos(ang(Math.atan2(x - u.x, z - u.z) - u.h))) < .72; };
    S.fireAt = (x, z) => {
      const u = S.pilot; if (!u || u.st !== 'ok' || S.gun > 0 || S.grap || S.phase === 'scout') return false; if (S.phase === 'lurk') return 'hush'; if (Math.hypot(x - u.x, z - u.z) > S.reach) return 'far';
      const f = S.ammo === 'fire', b = S.broadside(x, z), n = b ? 5 : 2; for (let i = 0; i < n; i++) shell(u, x, z, f ? 2.6 : 1.7, f ? 3 : 14, f ? 3 : 2.5, true, f); S.stats.fired++; if (f) S.stats.fires++; if (b) S.stats.broad++; S.lastGuns = n; S.volleyId = (S.volleyId || 0) + 1; S.shots.slice(-n).forEach(s => s.id = S.volleyId); S.gun = S.gunMax = S.hard ? 2.8 : 2.2; return true;
    };
    const beat = () => S.fallen ? .6 + .75 * S.drum / 100 : 1, power = () => (S.hard ? .85 : 1) * (S.phase === 'seal' ? .65 + .55 * S.wall : 1.15) * beat();
    S.focus = (k, x, z) => {
      const q = S.squads[k]; if (!S.can(k) || q.cd > 0) return false; let n = 0; for (const u of q.units) if (u.st === 'ok' && Math.hypot(x - u.x, z - u.z) < S.reach + 2) { for (let i = 0; i < 2; i++) shell(u, x, z, 4.6, 10 * power(), 2.5); n++; }
      if (!n) return 'far'; S.stats.vol[k] = (S.stats.vol[k] || 0) + 1; q.cd = q.cdMax = S.hard ? 8 : 6.5; S.ev.push({ k: 'volley' }); return true;
    };
    S.best = k => { // 추천 표적: 사거리 안에서 적이 가장 뭉친 곳
      const q = S.squads[k], us = q.units.filter(u => u.st === 'ok'), E = live('E'); if (!us.length) return null; let b = null, m = 0;
      for (const e of E) { const d = Math.hypot(e.x - q.x, e.z - q.z); if (d > 42) continue; const T = S.flight(d), v = vel(e), x = e.x + v.x * T, z = e.z + v.z * T, g = us.filter(u => Math.hypot(x - u.x, z - u.z) < S.reach).length; if (g < us.length * .4) continue; let n = 0; for (const f of E) { const c = Math.hypot(f.x - e.x, f.z - e.z); if (c < 7) n += 1 - c / 10; } n *= g; if (n > m) { m = n; b = { x, z, n }; } } return b;
    };
    const vel = e => ({ x: Math.sin(e.h) * e.v, z: Math.cos(e.h) * e.v }); S.vel = vel;
    S.cut = () => { const g = S.grap; if (!g) return false; if (++g.n >= g.need) { hurt(g.e, 16); const u = S.pilot, a = Math.atan2(g.e.x - u.x, g.e.z - u.z); g.e.x += Math.sin(a) * 3; g.e.z += Math.cos(a) * 3; g.e.slow = 5; S.grap = null; S.grapCd = S.hard ? 7 : 10; S.stats.cut++; msg('밧줄을 끊어 냈습니다! 거리를 벌리십시오.'); } return true; };
    S.beatCd = 0; S.beat = () => { if (!S.fallen || S.beatCd > 0) return false; S.beatCd = .28; S.drum = Math.min(100, S.drum + 11); S.stats.beats++; S.ev.push({ k: 'beat' }); return true; };

    // ── 단계 ──
    S.start = p => { S.phase = p; S.pt = 0; if (p !== 'scout') S.board(); if (p === 'lurk') for (let i = 0; i < 16; i++) release(); };
    S.signal = auto => { // 기습: 포위망 안에 모인 적이 많을수록 효과가 크다
      if (S.phase !== 'lurk' || S.pt < 2) return false; S.phase = 'night'; S.pt = 0; S.stats.sprung = S.inNet; S.stats.auto = !!auto; S.stun = auto ? 2 : 9; S.ev.push({ k: 'signal' });
      for (const e of live('E')) e.slow = S.stun + rnd(2); for (const u of live('J')) u.rl = rnd(12, 5); const L = live('E'); for (const u of live('J')) { const T = L.filter(e => Math.hypot(e.x - u.x, e.z - u.z) < 44); if (!T.length) continue; const e = T[Math.random() * T.length | 0]; for (let i = 0; i < 2; i++) shell(u, e.x, e.z, 3, auto ? 11 : 17, 2.7); } S.night0 = S.stats.sunk; return true;
    };
    S.call = () => { // 진린의 배가 깊숙이 나아갔다가 에워싸인다
      S.phase = 'save'; S.pt = 0; S.ev.push({ k: 'drum' }); const a = S.an; if (a.st !== 'ok') { a.st = 'ok'; a.hp = a.max; } a.hp = a.max; a.x = -14; a.z = -20; S.flag.hp = Math.min(S.flag.max, S.flag.hp + 110);
      queue.splice(queue.indexOf(S.boss), 1); S.boss.st = 'ok'; S.boss.x = -6; S.boss.z = -44; S.trio = [S.boss, release(-16, -42), release(-24, -40), release(2, -40)].filter(Boolean); S.trio.forEach((e, i) => { e.stick = 1; e.hold = [[5, 0, 0], [0, -4.6, Math.PI / 2], [-4.6, 0, Math.PI], [0, 4.6, -Math.PI / 2]][i]; if (i) e.hp = e.max = Math.max(e.max, 60); });
      for (const e of live('E')) if (!e.stick) { const d = Math.hypot(e.x - a.x, e.z - a.z); if (d < 12) { e.slow = 4; const w = Math.atan2(e.x - a.x, e.z - a.z); e.x += Math.sin(w) * (12 - d); e.z += Math.cos(w) * (12 - d); } }
    };
    S.form = () => { // 적이 관음포로 달아난다
      S.phase = 'seal'; S.pt = 0; for (const e of S.trio || []) { e.stick = 0; e.hold = null; } S.trio = null; S.squads.A.dx = 40; S.squads.A.dz = 8; S.squads.B.dx = 40; S.squads.B.dz = 36; S.squads.C.dx = -20; S.squads.C.dz = -20;
      if (S.flag.x < 26 || S.flag.z < 0) S.haul = { x: 34, z: 28 }; const E = live('E'); for (const e of E) { e.runner = false; if (e.x < 20) { e.x = rnd(64, 50); e.z = 30 + rnd(10, -10); } }
      for (let i = E.length; i < (S.hard ? 32 : 26); i++) release(56 + rnd(34), 30 + rnd(12, -12)); let i = 0; for (const e of live('E')) { e.bay = { x: 82 + rnd(18), z: 30 + rnd(15, -15) }; e.out = 13 + (i++) * (S.hard ? 1.35 : 1.75); }
      for (const u of queue) u.st = 'escaped'; queue = [];
    };
    S.last = () => { if (S.phase !== 'seal') return false; S.phase = 'last'; S.pt = 0; S.ev.push({ k: 'last' }); for (const e of live('E')) e.slow = 0; return true; };
    S.toDawn = () => S.phase === 'seal' ? Math.max(0, DAWN - S.pt) : 0;
    const fall = () => { S.fallen = true; S.fallAt = S.pt; S.pilot = null; S.grap = null; S.drum = 60; const F = S.flag; S.keep = { x: F.x, z: F.z }; const E = live('E'); for (let i = E.length; i < (S.hard ? 14 : 10); i++) { const p = { x: 100 + rnd(6, -8), z: 30 + rnd(14, -14) }, u = add('E', i % 3 ? 'mid' : 'small', 'E', p.x, p.z, -Math.PI / 2); u.lane = rnd(1, -1); u.fight = true; } S.ev.push({ k: 'fall' }); };

    function near(u, arr) { let b = null, d = 1e9; for (const e of arr) { const q = (e.x - u.x) ** 2 + (e.z - u.z) ** 2; if (q < d) { d = q; b = e; } } return b && { u: b, d: Math.sqrt(d) }; }
    function shoot(u, e, dmg) { const d = Math.hypot(e.x - u.x, e.z - u.z), T = S.flight(d), hit = Math.random() < clamp(.15 + .55 * (1 - d / (RANGE + 6)), .1, .9), m = hit ? 0 : 3.2, v = vel(e); S.shots.push({ x: u.x, z: u.z, tx: e.x + v.x * T + rnd(m, -m), tz: e.z + v.z * T + rnd(m, -m), t: 0, T, e, dmg: hit ? dmg : 0 }); S.ev.push({ k: 'shot', x: u.x, z: u.z, tx: e.x, tz: e.z }); }
    function ignite(e) { if (e.burn > 0 || e.side !== 'E' || e.st !== 'ok') return; e.burn = 9; S.stats.burned++; S.ev.push({ k: 'fire', x: e.x, z: e.z }); }
    function hurt(u, d) {
      if (u.st !== 'ok' || u.immortal) return; u.hp -= d; if (u.hp > 0) return; u.hp = 0; u.dt = 0; u.st = 'sinking';
      if (u.side === 'E') { S.stats.sunk++; if (u.boss) { S.bossDown = true; S.ev.push({ k: 'boss' }); } }
      else if (u.type === 'ming') { S.stats.lostM++; if (u === S.an) msg('진린의 배가 크게 부서져 물러납니다.', 'alert'); }
      else { S.stats.lost++; S.stats.lostBy[u.squad] = (S.stats.lostBy[u.squad] || 0) + 1; if (u.flag) { S.flagLost = true; S.pilot = null; S.grap = null; msg('대장선이 침몰했습니다.', 'alert'); } }
      S.ev.push({ k: 'sink', x: u.x, z: u.z, side: u.side });
    }
    function steer(u, tx, tz, sp, dt, face) {
      const T = TYPES[u.type], dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz); let want, v; if (d < 1.4) { want = face ?? u.h; v = 0; } else { want = Math.atan2(dx, dz); const off = Math.abs(ang(want - u.h)); v = sp * Math.min(1, d / 5 + .15) * (u.side === 'J' ? (off > 1 ? .15 : 1) : Math.max(.3, Math.cos(off))); }
      if (u.slow > 0) { u.slow -= dt; v *= .35; } const da = ang(want - u.h); u.h += clamp(da, -T.turn * dt, T.turn * dt); u.v += (v - u.v) * Math.min(1, dt * 1.6); u.x += Math.sin(u.h) * u.v * dt; u.z += Math.cos(u.h) * u.v * dt;
    }
    // 만 안팎을 오갈 때는 어귀를 거쳐 간다
    const via = (u, x, z, sp, dt) => { const inn = u.x > 60, to = x > 60; if (inn !== to && Math.abs(u.z - 30) > 9 && Math.abs(u.x - 58) > 4) steer(u, 57, 30 + clamp(u.lane, -1, 1) * 8, sp, dt); else steer(u, x, z, sp, dt); };

    S.step = dt => {
      if (S.result || S.fail) return; S.t += dt; S.pt += dt; S.gun = Math.max(0, S.gun - dt); S.grapCd = Math.max(0, S.grapCd - dt); S.beatCd = Math.max(0, S.beatCd - dt); S.stun = Math.max(0, (S.stun || 0) - dt); for (const k of 'AB') { const q = S.squads[k]; q.cd = Math.max(0, q.cd - dt * beat()); q.rush = Math.max(0, (q.rush || 0) - dt); }
      if (S.fallen) { S.drum = Math.max(0, S.drum - (S.hard ? 10 : 7.5) * dt); S.stats.drumSum += S.drum; S.stats.drumN++; }
      { const w = S.phase === 'seal' ? 1 - .72 * smooth(8, DAWN, S.pt) : S.phase === 'last' ? .28 * (1 - smooth(0, 30, S.pt)) : 1; S.dark += (w - S.dark) * Math.min(1, dt * 2); }
      const run = S.input.run && Math.hypot(S.input.x, S.input.z) > .1 && S.stamina > 0 && !S.tired && !!S.pilot; S.stamina = clamp(S.stamina + (run ? -.15 : .1) * dt, 0, 1); if (S.stamina <= 0) S.tired = true; if (S.stamina > .3) S.tired = false; S.running = run;
      const F = S.flag;
      if (S.haul) { const h = S.haul; F.x += (h.x - F.x) * Math.min(1, dt * 1.5); F.z += (h.z - F.z) * Math.min(1, dt * 1.5); F.h += ang(Math.PI / 2 - F.h) * Math.min(1, dt * 2); if (S.keep) S.keep = { ...h }; if (Math.hypot(h.x - F.x, h.z - F.z) < 1) S.haul = null; }
      else if (S.pilot && F.st === 'ok') {
        const I = S.input, m = Math.min(1, Math.hypot(I.x, I.z)); let sp = 4.2 * m * (run ? 1.6 : 1); if (S.grap) sp *= .15;
        if (m > .1) { const a = Math.atan2(I.x, I.z), off = Math.abs(ang(a - F.h)); F.h += clamp(ang(a - F.h), -2 * dt, 2 * dt); F.v += (sp * (off > 1.4 ? .15 : 1) - F.v) * Math.min(1, dt * 2.4); } else F.v *= 1 - Math.min(1, dt * 1.4);
        F.x += Math.sin(F.h) * F.v * dt; F.z += Math.cos(F.h) * F.v * dt; F.x = clamp(F.x, -90, 112); F.z = clamp(F.z, -100, 90);
      } else if (F.st === 'ok') { F.v *= 1 - dt; const k = S.keep; if (k) { if (S.fallen) k.x = Math.max(k.x, Math.min(76, (S.squads.A.x + S.squads.B.x) / 2 - 7)); F.x += clamp(k.x - F.x, -3 * dt, 3 * dt); F.z += clamp(k.z - F.z, -3 * dt, 3 * dt); if (S.fallen) F.h += ang(Math.PI / 2 - F.h) * Math.min(1, dt); } }
      const J = live('J'), E = live('E'); S.active = E.length;

      // 적의 보충과 대기 줄
      const cap = S.training ? 0 : S.phase === 'lurk' ? 40 : S.phase === 'night' ? (S.hard ? 20 : 14) : S.phase === 'save' ? (S.hard ? 14 : 9) : 0;
      if (E.length < cap && (S.spawnT -= dt) <= 0) { S.spawnT = S.phase === 'lurk' ? .55 : S.hard ? 1.6 : 2.2; release(); }
      queue.forEach((u, i) => { const p = slot(i); u.x += clamp(p.x - u.x, -3 * dt, 3 * dt); u.z += clamp(p.z - u.z, -3 * dt, 3 * dt); });

      // 우리 부대 이동
      for (const k of 'ABC') {
        const q = S.squads[k], us = q.units.filter(u => u.st === 'ok'); if (!us.length) continue; q.x = us.reduce((a, u) => a + u.x, 0) / us.length; q.z = us.reduce((a, u) => a + u.z, 0) / us.length;
        if (S.phase === 'night' || S.phase === 'save') { q.dx = { A: 30, B: 30, C: -34 }[k]; q.dz = { A: -30, B: -2, C: -26 }[k]; }
        if (S.phase === 'last' && k !== 'C') { // 만 안으로 나아간다
          if (!q.line) { q.line = k === 'A' ? [{ x: 57, z: 17 }, { x: 57, z: 29 }] : [{ x: 57, z: 31 }, { x: 57, z: 43 }]; q.len = 12; } const front = E.length ? E.map(e => e.x).sort((a, b) => a - b)[Math.min(3, E.length - 1)] : 100;
          if (!(q.rush > 0) && q.x < front - 13) { const m = Math.max(...q.line.map(p => p.x)); if (m < 84) for (const p of q.line) p.x += 2.4 * dt * beat(); }
        }
        const sp = q.rush > 0 ? 6 : S.phase === 'last' ? 4.4 : 3.6, face = S.phase === 'seal' || S.phase === 'last' ? k === 'C' ? 0 : Math.PI / 2 : k === 'C' ? Math.PI / 2 : -Math.PI / 2;
        if (S.phase !== 'lurk' && S.phase !== 'scout') for (const p of slots(q)) steer(p.u, p.x, p.z, sp, dt, face);
      }
      if (S.phase === 'save' && S.an.st === 'ok') { const a = S.an; steer(a, -14, -20, 4, dt, 0); a.hp -= S.trio.filter(e => e.st === 'ok' && Math.hypot(e.x - a.x, e.z - a.z) < 7).length * (S.hard ? 1.7 : .85) * dt; if (a.hp <= 0) { a.hp = .01; hurt(a, 1); } }

      // 왜군 이동·공격
      if (S.phase === 'lurk') { S.inNet = E.filter(e => Math.hypot(e.x - NET.x, e.z - NET.z) < NET.r).length; S.stats.peak = Math.max(S.stats.peak || 0, S.inNet); }
      for (const e of E) {
        const T = TYPES[e.type]; let sp = T.sp;
        if (e.burn > 0) { // 불은 옆 배로 옮겨붙는다
          e.burn -= dt; hurt(e, (e.boss ? 4 : 7) * dt); if (e.st !== 'ok') { if (e.lit) S.stats.mine++; continue; } if (Math.random() < dt * .16) { const n = near(e, E.filter(o => o !== e && !(o.burn > 0) && o.st === 'ok' && !o.patrol)); if (n && n.d < 6.5) { ignite(n.u); n.u.lit = e.lit; } }
        }
        if (S.training) { const p = e.patrol; if (p) { if ((e.z - p.z) * p.s > 13) p.s *= -1; steer(e, p.x, p.z + p.s * 22, 2.4, dt); } else e.v = 0; continue; }
        if (e.stick && S.an.st === 'ok') { const a = S.an, h = e.hold; steer(e, a.x + h[0], a.z + h[1], 5.5, dt, h[2]); continue; }
        if (S.phase === 'lurk') { steer(e, mid(e.z + 12) + e.lane * (4 + 12 * wide(e.z)), e.z + 12, 3.5, dt); continue; }
        const n = near(e, J);
        if (S.phase === 'seal' || S.phase === 'last') {
          e.bay ??= { x: 92 + rnd(8, -8), z: 30 + rnd(14, -14) }; const go = S.phase === 'seal' ? S.pt > e.out : e.fight || (e.fight = Math.random() < dt * .05);
          if (!go) via(e, e.bay.x, e.bay.z, 5, dt);
          else if (S.phase === 'seal') { // 어귀의 빈틈을 찾아 뚫고 나가려 한다
            e.runner ??= Math.random() < .5; e.pick ??= Math.random() < .5; if (e.pick && n && n.d < 16 && e.x > 50) { const stop = n.d < 3.8; steer(e, stop ? e.x : n.u.x, stop ? e.z : n.u.z, sp, dt); }
            else { let gz = 30; if (e.x > 58) { let g = 0; const zs = [15.5, ...J.filter(u => u.type !== 'ming' && u.x > 40 && u.x < 76 && u.z > 12 && u.z < 48).map(u => u.z).sort((a, b) => a - b), 44.5]; for (let i = 1; i < zs.length; i++) { const w = zs[i] - zs[i - 1], c = (zs[i] + zs[i - 1]) / 2, s = w - Math.abs(c - e.z) * .3; if (w > 7.5 && s > g) { g = s; gz = c; } } if (!g) gz = e.z; } else gz = e.z; steer(e, e.x - 14, gz, sp, dt); }
            if (e.x < 34) { e.st = 'through'; S.stats.leak++; msg(`적선 ${S.stats.leak}척이 관음포를 빠져나갔습니다.`, S.stats.leak > 5 ? 'alert' : ''); continue; }
          } else if (n) { const stop = n.d < 3.8; steer(e, stop ? e.x : n.u.x, stop ? e.z : n.u.z, sp, dt); if (e.x < 34) { e.st = 'through'; S.stats.leak++; continue; } }
        } else {
          e.runner ??= Math.random() < (S.hard ? .2 : .12);
          if (S.stun > 0) steer(e, e.x + e.lane * 6, e.z + 8, sp, dt); else if (e.z < -52) steer(e, mid(e.z + 12) + e.lane * 7, e.z + 12, sp, dt); else if (e.runner && !(n && n.d < 5)) steer(e, clamp(e.x * .9 - 4, -28, 24), e.z + 14, sp, dt); else if (n && n.d < 40) { const stop = n.d < 3.8; steer(e, stop ? e.x : n.u.x, stop ? e.z : n.u.z, sp, dt); } else steer(e, e.x * .9, e.z + 12, sp, dt);
          if (e.z > 74) { e.st = 'through'; S.stats.leak++; msg('적선 한 척이 순천 쪽으로 빠져나갔습니다.'); continue; }
        }
        if (n && n.d < 10 && !(S.stun > 0)) { const w = e.type === 'large' ? .62 : e.type === 'mid' ? .46 : .32, h = S.hard ? 1.5 : .72; hurt(n.u, dt * w * h * (n.d < 4.8 ? 3 : 1) * (S.phase === 'last' ? .6 : 1) * (n.u.type === 'ming' ? .7 : 1)); if (Math.random() < dt * .5) S.ev.push({ k: 'musket', x: e.x, z: e.z }); }
      }

      // 단계별 판정
      if (S.phase === 'lurk' && !S.training && S.pt > 2) { const n = near(F, E), far = Math.max(-99, ...E.map(e => e.z)); S.front = far; if (n && n.d < 17 || far > 13) { S.seen = n && n.d < 17 ? 'near' : 'late'; S.ev.push({ k: 'seen' }); S.signal(true); } }
      if (S.phase === 'night' && !S.called && (S.stats.sunk - S.night0 >= NIGHT || S.pt > 75)) { S.called = 1; S.ev.push({ k: 'siege' }); }
      if (S.phase === 'save') { if (S.stats.saved === null && (S.an.st !== 'ok' || S.boss.st !== 'ok')) { S.stats.saved = S.an.st === 'ok'; S.stats.saveT = S.pt; S.ev.push({ k: 'saved' }); } }
      if (S.phase === 'seal') { // 봉쇄선 완성도: 어귀를 얼마나 막았는가
        const bins = new Set(); for (const u of J) if (u.type !== 'ming' && Math.abs(u.x - 56) < 15) for (const o of [-2.4, 0, 2.4]) bins.add(Math.floor((u.z + o - 15) / 3)); let c = 0; for (let i = 0; i < 10; i++) if (bins.has(i)) c++; S.wall += (c / 10 - S.wall) * Math.min(1, dt * 2); if (S.pt > 14) { S.stats.wallSum += S.wall; S.stats.wallN++; }
        if (!S.training && (S.pt > DAWN || S.pt > 20 && E.length < 9)) S.last();
      }
      if (S.phase === 'seal' || S.phase === 'last') for (const k of 'AB') { const q = S.squads[k]; if (!(q.cd > 0) && E.some(e => Math.hypot(e.x - q.x, e.z - q.z) < 34)) S.stats.ready += dt; }
      // 포격
      if (S.phase !== 'lurk') for (const u of J) { if (S.training) { u.hp = u.max; u.rl = 9; } u.rl -= dt * (u.squad === 'A' || u.squad === 'B' ? beat() : 1); if (u.rl > 0 || S.phase === 'scout') continue; const n = near(u, E.filter(e => e.st === 'ok' && !e.patrol)); if (n && n.d < (u.flag ? 26 : RANGE)) { u.rl = S.demo ? rnd(8, 5) : u.flag ? 3.4 : u.type === 'ming' ? rnd(28, 17) : S.phase === 'night' || S.phase === 'save' ? rnd(19, 11) : rnd(22, 14); shoot(u, n.u, u.flag ? 12 : 9.5 * power()); } else u.rl = .4; }
      if (S.pilot && !S.training && S.phase !== 'lurk') { const u = S.pilot; if (S.grap) { if (S.grap.e.st !== 'ok') S.grap = null; else hurt(u, (S.hard ? 6 : 3.5) * dt); } else if (S.grapCd <= 0) { const n = near(u, E.filter(e => e.st === 'ok' && !e.stick)); if (n && n.d < 4.7) { S.grapT += dt; if (S.grapT > .8) { S.grapT = 0; S.grap = { e: n.u, n: 0, need: S.hard ? 10 : 7 }; S.ev.push({ k: 'grap' }); } } else S.grapT = 0; } }

      // 충돌
      const A = S.units.filter(u => u.st === 'ok');
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * .85; if (Math.abs(dx) > m || Math.abs(dz) > m) continue; const d = Math.hypot(dx, dz) || .01; if (d < m) { const p = (m - d) * Math.min(1, dt * 6) * .5; a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p; } }
      for (const u of A) {
        for (const r of REEFS) { const dx = u.x - r.x, dz = u.z - r.z, d = Math.hypot(dx, dz) || .01, m = r.r + 1.5; if (d < m) { u.x += dx / d * (m - d); u.z += dz / d * (m - d); if (u.flag) { hurt(u, 8 * dt); if (!S.reefT || S.t - S.reefT > 6) { S.reefT = S.t; msg('암초에 부딪혔습니다! 넓은 바다로 나오십시오.', 'alert'); } } } }
        const d = sd(u.x, u.z); if (d < 2) { const gx = sd(u.x + .5, u.z) - sd(u.x - .5, u.z), gz = sd(u.x, u.z + .5) - sd(u.x, u.z - .5), l = Math.hypot(gx, gz) || 1; u.x += gx / l * (2 - d) * .5; u.z += gz / l * (2 - d) * .5; }
      }
      for (const u of S.units) if (u.st === 'sinking') { u.dt += dt; if (u.dt > 7) u.st = 'sunk'; }
      for (const s of S.shots) { s.t += dt; if (s.t < s.T) continue;
        if (s.aoe) { let n = 0; for (const e of E) if (e.st === 'ok' && Math.hypot(e.x - s.tx, e.z - s.tz) < s.aoe + e.r * .4) { hurt(e, s.dmg); n++; if (s.fire) { ignite(e); if (s.me) e.lit = 1; } if (s.me && e.st !== 'ok') S.stats.mine++; } S.ev.push({ k: n ? 'hit' : 'splash', x: s.tx, z: s.tz, me: s.me }); if (s.me && n && S.hitId !== s.id) { S.hitId = s.id; S.stats.hits++; } continue; }
        if (s.dmg && s.e.st === 'ok') { hurt(s.e, s.dmg); S.ev.push({ k: 'hit', x: s.tx, z: s.tz }); } else S.ev.push({ k: 'splash', x: s.tx, z: s.tz }); }
      S.shots = S.shots.filter(s => s.t < s.T);

      if (S.training) return;
      if (S.flagLost || S.stats.lost > 8) return end(false);
      if (S.stats.leak >= (S.hard ? 14 : 16)) { S.leakLost = true; return end(false); }
      if (S.phase === 'last') { const L = live('E').length; if (!S.fallen && (S.pt > 20 || S.pt > 6 && L < 6)) fall(); else if (S.fallen && (!L && S.pt > S.fallAt + 4 || S.pt > S.fallAt + 42)) { S.fewKill = S.stats.sunk < WIN && !S.practice; end(!S.fewKill); }; }
    };
    function end(ok) { const s = S.stats, kill = s.sunk; S.result = { ok, kill, wall: s.wallN ? s.wallSum / s.wallN : 0, drum: s.drumN ? s.drumSum / s.drumN : 0, grade: !ok ? '패배' : kill >= REAL ? '크게 이긴 싸움' : kill >= 28 ? '승리' : '힘겨운 승리' }; }

    // ── 훈련과 건너뛰기 ──
    const step0 = S.step, clear = () => { S.units = S.units.filter(u => u.side === 'J'); queue = []; };
    S.train = () => { S.training = true; S.phase = 'seal'; clear(); S.flag.x = 26; S.flag.z = 20; S.flag.h = -Math.PI / 2; S.squads.A.dx = 38; S.squads.A.dz = 4; S.squads.B.dx = 38; S.squads.B.dz = 34; for (const k of 'AB') for (const o of slots(S.squads[k])) { o.u.x = o.x; o.u.z = o.z; } S.board(); };
    S.step = dt => { if (S.training) S.pt = 1; step0(dt); if (S.training) S.dark = .45; };
    S.target = (x, z, o = {}) => { clear(); S.grap = null; const p = offshore(x, z), list = (o.group ? [[0, 0], [4.4, 1], [-4.2, 2]] : [[0, 0]]).map(([a, b], i) => { const u = add('E', i ? 'mid' : 'large', 'E', p.x + a, p.z + b, 0); u.id = 900 + i; u.hp = u.max = o.hp || 1e6; u.patrol = o.patrol && { x: p.x, z: p.z, s: 1 }; return u; }); return list[0]; };
    S.hook = () => { const u = S.pilot; if (!u) return; const e = S.target(u.x - 3.8, u.z); e.x = u.x - 3.8; e.z = u.z; S.grap = { e, n: 0, need: 7 }; S.ev.push({ k: 'grap' }); };
    S.skipTo = p => {
      S.skipped = p; const J0 = () => S.units.filter(u => u.side === 'J' && u.st !== 'wait'), adv = n => { for (let i = 0; i < n; i++) { for (const u of J0()) { u.hp = u.max; u.st = 'ok'; } S.stats.lost = S.stats.lostM = 0; S.stats.lostBy = {}; S.grap = null; step0(1 / 30); } S.stats.leak = 0; S.ev.length = 0; };
      S.start('lurk'); adv(30 * (p === 'demo' ? 14 : 17)); S.signal(); S.ev.length = 0; if (p === 'night') return; adv(30 * 22); S.called = 1; if (p === 'demo') return;
      S.call(); if (p === 'save') return; S.stats.saved = true; hurt(S.boss, 999); adv(60); S.form(); S.flag.x = 34; S.flag.z = 28; S.flag.h = Math.PI / 2; S.haul = null; for (const k of 'AB') for (const o of slots(S.squads[k])) { o.u.x = o.x; o.u.z = o.z; } S.ev.length = 0;
      if (p === 'last') { S.practice = true; S.line('A', [{ x: 56, z: 16 }, { x: 57, z: 29 }]); S.line('B', [{ x: 57, z: 31 }, { x: 56, z: 44 }]); adv(30 * 22); S.pt = DAWN; S.dark = .3; for (const u of J0()) u.hp = Math.max(u.hp, u.max * .8); S.last(); S.ev.length = 0; }
    };
    return S;
  }

  // ── 작전 점수(100점) ──
  const GRADES = [['S', 90, '빈틈없는 지휘'], ['A', 80, '뛰어난 지휘'], ['B', 65, '안정된 지휘'], ['C', 50, '보완이 필요한 지휘'], ['D', 0, '다시 도전이 필요한 지휘']];
  const IDEAL = 16;
  function score(S, judged = 0, first = 0, r = S.result) {
    const s = S.stats, items = [], add = (name, max, v, note) => items.push({ name, max, got: Math.round(max * clamp(v, 0, 1)), note });
    add('전과', 40, (r.kill - 8) / (REAL - 8), `격파 ${r.kill}척 (배 한 척이 실제 다섯 척쯤. 실제 200여 척에 해당하는 40척이면 만점)`);
    add('함대 보존', 15, 1 - s.lost / 7, `잃은 조선 배 ${s.lost}척`);
    if (!S.skipped) add('야간 기습', 15, s.sprung === undefined ? 0 : (s.sprung / IDEAL) * (s.auto ? .6 : 1), s.sprung === undefined ? '기습 신호를 올리지 못함' : `포위망 안에 적 ${s.sprung}척이 모였을 때 ${s.auto ? '들켜서 싸움이 시작됨' : '기습'} (${IDEAL}척 이상이면 만점)`);
    if (!S.practice) add('관음포 봉쇄', 10, s.wallN ? .4 * clamp((r.wall - .3) / .5, 0, 1) + .6 * (1 - s.leak / 10) : 1 - s.leak / 10, `빠져나간 적 ${s.leak}척`);
    add('직접 포격', 10, .5 * clamp(s.hits / Math.max(s.fired, 1) / .7, 0, 1) + .5 * clamp(s.hits / 18, 0, 1), `${s.fired}번 쏘아 ${s.hits}번 명중 (18번 이상 맞히고 명중률 70%면 만점)`);
    add('북으로 독전', 5, s.drumN ? s.drumSum / s.drumN / 65 : 0, s.drumN ? `북소리 평균 ${Math.round(s.drumSum / s.drumN)} (65 이상이면 만점)` : '아직 북을 치지 않음');
    if (judged) add('작전 판단', 5, first / judged, `${judged}문항 중 첫 시도 정답 ${first}문항`);
    const max = items.reduce((a, i) => a + i.max, 0), raw = Math.round(items.reduce((a, i) => a + i.got, 0) / max * 100), total = r.ok ? raw : Math.min(raw, 49), g = GRADES.findIndex(x => total >= x[1]);
    return { total, capped: total < raw, scaled: max < 95, grade: GRADES[g][0], title: GRADES[g][2], next: g ? { grade: GRADES[g - 1][0], need: GRADES[g - 1][1] - total } : null, items };
  }
  function review(S, judged = 0, first = 0) { // 잘한 점과 다음 판에 바꿀 점
    const s = S.stats, r = S.result, good = [], bad = [], vol = (s.vol.A || 0) + (s.vol.B || 0), miss = Math.round(s.ready / (S.hard ? 8 : 6.5)), acc = s.fired ? s.hits / s.fired : 0, dm = s.drumN ? s.drumSum / s.drumN : 0;
    if (!S.skipped && s.sprung !== undefined) { if (s.auto) bad.push({ w: 9, t: S.seen === 'near' ? '기습 전에는 적에게 다가가지 마십시오' : '기습 신호를 조금 더 일찍 올리십시오', d: S.seen === 'near' ? '대장선이 적에게 너무 가까이 가서 들켰습니다.' : '적의 앞장선 배가 포위망을 지나쳐 우리를 발견했습니다.', how: `노란 원 안의 적이 ${IDEAL}척을 넘으면 바로 신호하십시오.` }); else if (s.sprung < IDEAL - 3) bad.push({ w: 8, t: '적이 더 모일 때까지 기다리십시오', d: `포위망 안에 적이 ${s.sprung}척뿐일 때 기습했습니다.`, how: `화면 위의 '포위망 안의 적'이 ${IDEAL}척을 넘을 때까지 참으십시오.` }); else good.push(`적 ${s.sprung}척이 포위망에 모였을 때 기습했습니다.`); }
    if (!S.practice && S.skipped !== 'seal' && s.burned < 8) bad.push({ w: 7, t: '뭉친 적에게는 불화살을 쏘십시오', d: `불붙은 적선이 ${s.burned}척이었습니다. 불은 가까운 배로 옮겨붙습니다.`, how: '적이 세 척 넘게 뭉쳐 있으면 불화살로, 홀로 떨어진 큰 배는 대포로 쏘십시오.' }); else if (s.burned >= 8) good.push(`적선 ${s.burned}척에 불이 붙었습니다.`);
    if (s.fired > 5 && s.broad / s.fired < .5) bad.push({ w: 9, t: '옆구리로 쏘십시오', d: `${s.fired}번 가운데 ${s.broad}번만 옆구리로 쏘았습니다. 옆구리로는 5발, 앞뒤로는 2발이 나갑니다.`, how: '적을 향해 곧장 가지 말고, 적 앞을 가로질러 지나가며 쏘십시오.' }); else if (s.fired > 5) good.push(`포격의 ${Math.round(s.broad / s.fired * 100)}%를 옆구리로 쏘았습니다.`);
    if (s.saved === false) bad.push({ w: 7, t: '적의 대장선부터 노리십시오', d: '진린의 배가 포위를 벗어나지 못하고 크게 부서졌습니다.', how: '금색 지붕의 대장선이 무너지면 포위가 바로 풀립니다. 전력 노젓기로 빨리 다가가십시오.' }); else if (s.saved && (!S.skipped || S.skipped === 'night' || S.skipped === 'save')) good.push('에워싸인 진린의 배를 구했습니다.');
    if (miss >= 5) bad.push({ w: Math.min(14, miss * 1.2), t: '두 부대의 집중 포격을 더 자주 쓰십시오', d: vol ? `${vol}번 쏘았고, 쏠 수 있었는데 놓친 기회가 약 ${miss}번입니다.` : `한 번도 쓰지 않았습니다. 쏠 수 있었던 기회가 약 ${miss}번입니다.`, how: '좌부대와 우부대를 번갈아 고르고, 적이 뭉친 곳을 한 번씩 누르십시오.' }); else if (vol > 6) good.push(`집중 포격을 ${vol}번 쓰며 화력을 이어 갔습니다.`);
    if (s.leak > 3) bad.push({ w: s.leak, t: '관음포 어귀의 빈틈을 없애십시오', d: `적선 ${s.leak}척이 빠져나갔습니다.`, how: '왼쪽 해안에서 가운데까지는 좌부대, 가운데에서 오른쪽 해안까지는 우부대로 이어 막으십시오.' });
    if (s.drumN && dm < 45) bad.push({ w: 6, t: '북소리를 이어 가십시오', d: `북소리 평균이 ${Math.round(dm)}이었습니다. 북이 약해지면 부대의 포격과 장전도 느려집니다.`, how: '1초에 한 번쯤 꾸준히 북을 치면서, 틈틈이 두 부대로 집중 포격하십시오.' }); else if (s.drumN && dm >= 60) good.push('끝까지 북을 쳐 군사들을 이끌었습니다.');
    if (s.lost > 2) bad.push({ w: s.lost * 1.6, t: '배를 아끼십시오', d: `조선 배 ${s.lost}척을 잃었습니다.`, how: '적이 바짝 붙은 부대 앞을 먼저 쏘십시오. 가까이 붙은 적의 공격이 가장 아픕니다.' }); else good.push(s.lost ? `잃은 배가 ${s.lost}척에 그쳤습니다.` : '조선 배를 한 척도 잃지 않았습니다.');
    if (s.fired >= 8 && acc < .5) bad.push({ w: 5, t: '적이 가는 방향 앞쪽을 겨누십시오', d: `${s.fired}번 가운데 ${s.hits}번 맞혔습니다.`, how: S.hard ? '멀리 있는 적일수록 더 앞을 겨누십시오.' : '적 근처에 뜨는 노란 고리를 그대로 누르십시오.' }); else if (acc >= .6) good.push(`직접 포격 ${s.fired}번 가운데 ${s.hits}번을 맞혔습니다.`);
    if (judged && first < judged) bad.push({ w: 2, t: '판단 문제는 전체 흐름을 함께 보십시오', d: `${judged}문항 가운데 ${first}문항을 한 번에 맞혔습니다.`, how: '적의 구원군과 갇힌 적이 만나면 우리가 앞뒤로 에워싸인다는 점을 떠올려 보십시오.' });
    return { good, bad: bad.sort((a, b) => b.w - a.w).slice(0, 3) };
  }
  const now = (S, j, f) => score(S, j, f, { ok: true, kill: S.stats.sunk, wall: S.wall });
  root.Sims[3] = { create, score, now, review, GRADES, sd, mid, width, ISLANDS, REEFS, KILL: NONE, SLOT, NET, MOUTH, NAMES, RANGE, REAL, TOTAL, DAWN, NIGHT, WIN, IDEAL, clamp, smooth, ang, three: true };
})(typeof window === 'undefined' ? globalThis : window);
