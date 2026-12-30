// 번외편(4 진주 대첩, 5 행주 대첩)의 규칙: 성벽을 지키는 싸움. 화면과 상관없는 계산만 한다.
(root => {
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, hyp = Math.hypot, NS = 12; // NS: 성벽 한 겹을 나눈 칸 수
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5; return s - Math.floor(s); };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };

  // ── 성벽 선: 왼쪽 끝에서 오른쪽 끝까지, s는 0~1. 바깥쪽 법선은 (nx, nz) ──
  function wall(pts) {
    const seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], l = hyp(c - a, d - b); seg.push({ a, b, dx: (c - a) / l, dz: (d - b) / l, l, at: L }); L += l; }
    const P = (s, off = 0) => { const d = clamp(s) * L; let i = 0; while (i < seg.length - 1 && seg[i].at + seg[i].l < d) i++; const g = seg[i], t = d - g.at; let nx = g.dz, nz = -g.dx; const e = Math.min(t, g.l - t), o = t < g.l / 2 ? seg[i - 1] : seg[i + 1]; if (o && e < 6) { const k = .5 - e / 12; nx += (o.dz - nx) * k; nz += (-o.dx - nz) * k; const n = hyp(nx, nz); nx /= n; nz /= n; } return { x: g.a + g.dx * t + nx * off, z: g.b + g.dz * t + nz * off, nx, nz }; };
    const near = (x, z) => { let b = null; for (const g of seg) { const t = clamp((x - g.a) * g.dx + (z - g.b) * g.dz, 0, g.l), px = g.a + g.dx * t, pz = g.b + g.dz * t, d = hyp(x - px, z - pz); if (!b || d < b.a) b = { a: d, s: (g.at + t) / L, d: (x - px) * g.dz - (z - pz) * g.dx >= 0 ? d : -d, x: px, z: pz }; } return b; }; // d: 바깥이면 +, 안이면 -
    return { pts, L, P, near };
  }
  const KIND = { // hp, 속력, 멈춰 서는 거리, 사람 수
    foot: { hp: 6, v: 3.1, off: 1.7, n: 5 }, gun: { hp: 4.5, v: 2.8, off: 12, n: 4 }, torch: { hp: 4, v: 4.2, off: 1.7, n: 3 }, tower: { hp: 30, v: 1.7, off: 11, n: 1 }, boss: { hp: 42, v: 2.3, off: 1.7, n: 5 } };
  const GRADES = [['S', 90, '빈틈없는 지휘'], ['A', 80, '뛰어난 지휘'], ['B', 65, '안정된 지휘'], ['C', 50, '보완이 필요한 지휘'], ['D', 0, '다시 도전이 필요한 지휘']];

  function make(cfg) {
    const W = cfg.walls.map(wall), out = W[0], keep = cfg.keep;
    const height = cfg.height(out, noise);
    function create({ hard = false } = {}) {
      const toll = hard ? cfg.toll[1] : cfg.toll[0];
      const S = { hard, phase: 'council', pt: 0, t: 0, dark: cfg.dark ?? 0, ev: [], units: [], shots: [], hold: 100, result: null, ammo: 'arrow', gun: 0, gunMax: 1, big: 0, bigMax: cfg.big.cd, stamina: 1, tired: false, input: { x: 0, z: 0, run: false }, played: new Set(), dry: false, near: 0, wait: false, second: false,
        P: { x: keep.x, z: keep.z - 4, h: Math.PI, hp: 100, max: 100, v: 0 },
        sec: W.map(() => Array.from({ length: NS }, () => ({ hp: 100, burn: 0, br: false, t: 0 }))), squads: {},
        stats: { fired: 0, hits: 0, down: 0, spawned: 0, breach: 0, hurt: 0, vol: 0, miss: 0, big: 0, bigHit: 0, bigWait: 0, flags: 0, notes: 0, good: 0, doused: 0, burnt: 0, lit: 0, repaired: 0 } };
      let id = 1, queue = [];
      for (const [k, q] of Object.entries(cfg.squads)) { S.squads[k] = { k, name: q.name, l: q.l, s0: q.s[0], s1: q.s[1], hp: 100, max: 100, cd: 0, cdMax: 1, fire: Math.random(), drawn: false, monk: q.monk, men: Array.from({ length: 8 }, (_, i) => { const p = W[q.l].P(q.s[0] + (q.s[1] - q.s[0]) * (i + .5) / 8, -1.4); return { x: p.x, z: p.z, h: Math.atan2(p.nx, p.nz) }; }) }; }
      const say = (text, tone) => S.ev.push({ k: 'msg', text, tone }), rnd = (a, b) => a + Math.random() * (b - a);
      S.live = () => S.units.filter(u => u.hp > 0); S.vel = e => ({ x: e.vx || 0, z: e.vz || 0 });
      S.gun1 = () => S.ammo === 'gun' ? { dmg: 5.2, r: 4.6, reach: 42, v: 34, cd: hard ? 3.1 : 2.6 } : S.dry ? { dmg: 1.7, r: 2.4, reach: 15, v: 20, cd: .7 } : { dmg: 2.5, r: 2.5, reach: 31, v: 42, cd: .55 };
      Object.defineProperty(S, 'reach', { get: () => S.gun1().reach }); S.flight = d => Math.max(.18, d / S.gun1().v);
      S.goals = () => S.phase === 'bluff' ? S.flags.filter(f => !f.up) : S.boat === 1 ? [cfg.dock] : []; // 달려갈 곳
      S.can = k => k === 'F' || !!S.squads[k] && S.squads[k].hp > 0 && (S.training || !['council', 'bluff', 'pipe', 'fence'].includes(S.phase)) && !(S.phase === 'hold' && S.wait);
      S.inside = (x, z) => out.near(x, z).d < 0;

      // ── 적 ──
      function spawn(type, s, back = 0) { const K = KIND[type], p = out.P(s), a = cfg.away, h = hard ? 1.25 : 1, x = p.x + p.nx * (a + back) + rnd(-2, 2), z = Math.max(-104, p.z + (p.nz * .8 - .2) * (a + back) + rnd(-2, 2)); const u = { id: id++, type, s: clamp(s + rnd(-.012, .012), .03, .97), l: 0, x, z, h: 0, hp: K.hp * h, max: K.hp * h, n: K.n, ph: Math.random() * 6.3, cd: rnd(1, 3), vx: 0, vz: 0, dt: 0 }; S.units.push(u); S.stats.spawned++; return u; }
      function wave(list) { queue = []; for (const [t, type, n, a, b, gap = 1.2] of list) for (let i = 0; i < n; i++) queue.push({ t: t + i * gap, type, s: n > 1 ? a + (b - a) * ((i * .618) % 1) : (a + b) / 2 }); queue.sort((a, b) => a.t - b.t); S.left = queue.length; }
      S.toCome = () => queue.length;
      S.start = (p, o = {}) => {
        S.phase = p; S.pt = 0; S.wait = false; S.played.add(p); S.nextSent = false; queue = []; const c = cfg.phases[p] || {}; if (c.dark !== undefined) S.darkTo = c.dark; if (o.jump && c.dark !== undefined) S.dark = c.dark;
        for (const q of Object.values(S.squads)) if (q.hp > 0) q.hp = Math.min(100, q.hp + 30); S.P.hp = Math.min(100, S.P.hp + 40); S.hold = Math.min(100, S.hold + (cfg.lift || 12));
        if (p === 'bluff') S.flags = cfg.flags.map(s => ({ ...out.P(s, -2.2), s, k: 0, up: false }));
        if (c.wave) { let l = c.wave; if (S.flags) { const n = S.stats.flags / S.flags.length; if (n < 1) l = l.map(([t, y, k, ...r]) => [t, y, y === 'foot' ? Math.round(k * (1.35 - .35 * n)) : k, ...r]); } if (hard) l = l.map(([t, y, k, ...r]) => [t, y, y === 'boss' ? k : Math.ceil(k * 1.25), ...r]); wave(l); }
        if (c.wait) S.wait = true; if (c.dry) S.dry = true; if (c.broken) for (const [l, i] of c.broken) { const b = S.sec[l][i]; b.hp = 0; b.br = true; } if (p === 'pipe') { S.pipe = { n: 0, next: 2.6, open: true }; }
      };
      // 앞 단계를 건너뛰고 시작할 때
      S.skipTo = p => { S.skipped = p; S.units.length = 0; S.start(p, { jump: true }); };

      // ── 대장의 행동 ──
      S.setAmmo = a => { S.ammo = a; S.gun = Math.min(S.gun, .5); };
      S.fireAt = (x, z) => {
        if (S.gun > 0) return 'load'; if (S.wait) return 'hush'; const g = S.gun1(), d = hyp(x - S.P.x, z - S.P.z); if (d > g.reach) return 'far'; S.gun = S.gunMax = g.cd; S.stats.fired++; S.P.h = Math.atan2(x - S.P.x, z - S.P.z);
        S.shots.push({ kind: S.ammo === 'gun' ? 'ball' : S.dry ? 'stone' : 'arrow', x: S.P.x, z: S.P.z, tx: x, tz: z, t: 0, T: S.flight(d), dmg: g.dmg, r: g.r, mine: true }); S.ev.push({ k: S.ammo === 'gun' ? 'shot' : 'bow', x: S.P.x, z: S.P.z, tx: x, tz: z }); return true;
      };
      const from = () => cfg.big.at || S.P;
      S.cluster = (o, range, r) => { let b = null; for (const e of S.live()) { if (hyp(e.x - o.x, e.z - o.z) > range) continue; let n = 0, x = 0, z = 0; for (const u of S.live()) if (hyp(u.x - e.x, u.z - e.z) < r) { n += u.type === 'tower' ? .6 : 1; x += u.x; z += u.z; } const m = S.units.filter(u => u.hp > 0 && hyp(u.x - e.x, u.z - e.z) < r).length; if (!b || n > b.n) b = { x: x / m, z: z / m, n }; } return b; };
      S.bigReady = () => S.big <= 0 && !S.wait && (S.training || cfg.big.in.includes(S.phase)) && !S.fallen; S.bigAt = () => S.cluster(from(), cfg.big.reach, cfg.big.r);
      S.fireBig = () => { if (!S.bigReady()) return 'load'; const c = S.bigAt(); if (!c) return 'far'; S.big = S.bigMax = cfg.big.cd * (hard ? 1.2 : 1); S.stats.big++; const o = from(); for (let i = 0; i < cfg.big.n; i++) { const a = i * 2.4, q = i ? cfg.big.r * .45 : 0; S.shots.push({ kind: cfg.big.kind, x: o.x + (i % 3 - 1) * 1.6, z: o.z, tx: c.x + Math.cos(a) * q, tz: c.z + Math.sin(a) * q, t: -i * .09, T: Math.max(.5, hyp(c.x - o.x, c.z - o.z) / cfg.big.v), dmg: cfg.big.dmg, r: cfg.big.r, big: i === 0 }); } S.ev.push({ k: 'big', x: o.x, z: o.z, tx: c.x, tz: c.z }); return true; };
      S.signal = () => { if (!S.wait) return false; if (S.near < 3) return false; spring(false); return true; };
      function spring(auto) { S.wait = false; S.stats.sprung = S.near; S.stats.auto = auto; if (!auto) for (const u of S.live()) if (out.near(u.x, u.z).d < cfg.line + 1) { hurt(u, 3.4, false); u.stun = 3; } S.ev.push({ k: 'sprung', auto }); }
      S.note = () => { const p = S.pipe; if (!p || S.phase !== 'pipe' || !p.open) return null; const d = Math.abs(p.next - S.pt); if (d > .6) return null; p.open = false; const ok = d < .36; if (ok) { S.stats.good++; S.hold = Math.min(100, S.hold + 3); } S.ev.push({ k: 'note', ok, i: p.n }); return ok; };

      // ── 부대 ──
      const spot = q => W[q.l].P((q.s0 + q.s1) / 2, -1);
      S.line = (k, path) => { // 그은 선에 가장 가까운 성벽 구간으로 부대를 옮긴다
        const q = S.squads[k]; let l = 0, m = 1e9; W.forEach((w, i) => { const a = path.reduce((n, p) => n + w.near(p.x, p.z).a, 0) / path.length; if (a < m) { m = a; l = i; } }); if (m > 9) return false; let a = 1, b = 0; for (const p of path) { const s = W[l].near(p.x, p.z).s; a = Math.min(a, s); b = Math.max(b, s); }
        const c = (a + b) / 2, w = clamp(b - a, 9 / W[l].L, 34 / W[l].L); q.l = l; q.s0 = clamp(c - w / 2, .01, .99 - w); q.s1 = q.s0 + w; q.drawn = true; S.ev.push({ k: 'drum' }); return true;
      };
      const VR = 5.6, VD = 27; S.best = k => { const q = S.squads[k]; return q && q.hp > 0 ? S.cluster(spot(q), VD - 1, VR) : null; };
      S.focus = (k, x, z) => { const q = S.squads[k]; if (!q || q.hp <= 0 || q.cd > 0 || !S.can(k)) return false; const c = spot(q); if (hyp(x - c.x, z - c.z) > VD) return 'far'; q.cd = q.cdMax = hard ? 9 : 7.5; S.stats.vol++; q.men.forEach((m, i) => S.shots.push({ kind: S.dry ? 'stone' : 'arrow', x: m.x, z: m.z, tx: x + rnd(-3, 3), tz: z + rnd(-3, 3), t: -i * .03, T: .7, dmg: 0, r: 0 })); S.shots.push({ kind: 'none', x, z, tx: x, tz: z, t: 0, T: .75, dmg: 3.6 * (S.dry ? .6 : 1) * (.5 + q.hp / 200), r: VR }); S.ev.push({ k: 'volley', x: c.x, z: c.z }); return true; };

      // ── 울타리 쌓기(행주) ──
      S.build = (l, path) => { const w = W[l], hit = new Set(); for (let i = 1; i < path.length; i++) for (let j = 0; j <= 6; j++) { const x = path[i - 1].x + (path[i].x - path[i - 1].x) * j / 6, z = path[i - 1].z + (path[i].z - path[i - 1].z) * j / 6, n = w.near(x, z); if (n.a < 7) hit.add(Math.min(NS - 1, Math.floor(n.s * NS))); } S.sec[l].forEach((b, i) => { if (hit.has(i)) b.built = true; }); if (S.sec[l].filter(b => b.built).length >= NS - 2) S.sec[l].forEach(b => b.built = true); S.built[l] = S.sec[l].filter(b => b.built).length / NS; S.ev.push({ k: 'drum' }); return S.built[l]; };
      S.startFence = () => { S.built = W.map(() => 0); S.sec.forEach(w => w.forEach(b => { b.built = false; b.hp = 0; })); S.start('fence'); };
      S.endFence = () => { S.sec.forEach(w => w.forEach(b => { b.hp = b.built ? 100 : 55; b.built = true; })); };

      // ── 피해 ──
      function hurt(u, d, mine) { if (u.hp <= 0) return; u.hp -= d; u.hitT = .25; if (u.hp <= 0) { u.dt = 0; S.stats.down++; if (mine) S.stats.mine = (S.stats.mine || 0) + 1; S.hold = Math.min(100, S.hold + .35); S.ev.push({ k: u.type === 'tower' ? 'crash' : 'down', x: u.x, z: u.z, type: u.type }); if (u.type === 'boss') S.ev.push({ k: 'boss' }); } }
      function land(s) { let n = 0; for (const u of S.live()) { const d = hyp(u.x - s.tx, u.z - s.tz); if (d < s.r + (u.type === 'tower' ? 1.2 : .6)) { const k = u.type === 'tower' ? (s.kind === 'ball' ? 2.1 : s.kind === 'bomb' ? .9 : s.kind === 'hwa' ? .5 : .12) : u.type === 'boss' ? .8 : 1; hurt(u, s.dmg * k * (1 - .45 * d / (s.r + 1)), s.mine); n++; } } if (s.mine && n) S.stats.hits++; if (s.big) S.stats.bigHit += n; if (s.r) S.ev.push({ k: s.kind === 'bomb' ? 'burst' : n ? 'hit' : 'dust', x: s.tx, z: s.tz, small: s.kind === 'arrow' || s.kind === 'none' || s.kind === 'stone' }); }
      const hurtP = d => { if (S.training) return; d *= toll; S.P.hp -= d; S.stats.hurt += d; };
      const hurtQ = (q, d) => { if (S.training || q.hp <= 0) return; d *= toll; q.hp -= d; S.stats.lossQ = (S.stats.lossQ || 0) + d; if (q.hp <= 0) { q.hp = 0; S.hold -= 12; say(`${q.name}가 더 버티지 못하고 물러났습니다!`, 'alert'); } };

      function enemy(u, dt) {
        if (u.stun > 0) { u.stun -= dt; u.vx = u.vz = 0; return; } const K = KIND[u.type], last = u.l >= W.length; let tx, tz, w = W[u.l], bi = Math.min(NS - 1, Math.floor(u.s * NS)), b = !last && S.sec[u.l][bi];
        if (last) { tx = keep.x + Math.cos(u.ph) * 2.5; tz = keep.z + Math.sin(u.ph) * 2.5; } else { let off = K.off; if (u.type === 'boss' && S.pt < 6) off = 16; if (b.br && u.type !== 'tower' && u.type !== 'gun') off = -1.5; const p = w.P(u.s, off); tx = p.x; tz = p.z; }
        let dx = tx - u.x, dz = tz - u.z, d = hyp(dx, dz); const arrive = d < .7; let sx = 0, sz = 0; for (const o of S.units) if (o !== u && o.hp > 0) { const a = u.x - o.x, c = u.z - o.z, q = hyp(a, c), m = u.type === 'tower' || o.type === 'tower' ? 4 : 2.3; if (q < m && q > .01) { sx += a / q * (m - q); sz += c / q * (m - q); } }
        let v = arrive ? 0 : K.v * (S.wait ? 1 : hard ? 1.12 : 1) * (S.phase === 'dawn' || S.phase === 'last' ? 1.15 : 1); const vx = (d ? dx / d : 0) * v + sx * 1.1, vz = (d ? dz / d : 0) * v + sz * 1.1; u.vx = vx; u.vz = vz; u.x += vx * dt; u.z += vz * dt; if (d > 1) u.h = Math.atan2(dx, dz); else if (!last) { const p = w.P(u.s); u.h = Math.atan2(-p.nx, -p.nz); }
        if (last) { if (d < 4 && !S.training) S.hold -= 1.3 * toll * dt; melee(u, dt); return; }
        if (u.type === 'gun' || u.type === 'tower') { if ((u.cd -= dt) <= 0 && d < 9) { u.cd = (u.type === 'tower' ? 2.1 : 2.8) * rnd(.8, 1.2); const R = u.type === 'tower' ? 30 : 21; let t = null, m = R; for (const q of Object.values(S.squads)) if (q.hp > 0) for (const a of [q.men[1], q.men[4], q.men[6]]) { const e = hyp(a.x - u.x, a.z - u.z); if (e < m) { m = e; t = q; } } const e = hyp(S.P.x - u.x, S.P.z - u.z); if (e < m + 2 && e < R) t = S.P; if (t) { const g = u.type === 'tower' ? 2.7 : 2.2; t === S.P ? hurtP(g * .8) : hurtQ(t, g * .75); S.ev.push({ k: 'musket', x: u.x, z: u.z, y: u.type === 'tower' ? 6 : 1.4 }); } } return; }
        if (b.br && w.near(u.x, u.z).d < -.6) { u.l++; return; } // 뚫린 곳으로 들어간다
        if (d < 1.4 && !b.br) {
          if (u.type === 'torch') { if (cfg.fire && b.burn <= 0) { b.burn = 100; S.stats.lit++; S.ev.push({ k: 'lit', x: u.x, z: u.z }); } u.type = 'foot'; return; }
          b.t = .5; let g = 0; for (const q of Object.values(S.squads)) if (q.hp > 0 && q.l === u.l && u.s > q.s0 - .04 && u.s < q.s1 + .04) g = Math.max(g, q.hp / 100); if (hyp(S.P.x - u.x, S.P.z - u.z) < 7) g = Math.max(g, .6);
          b.hp -= (u.type === 'boss' ? 6 : 3.1) * (1 - .55 * g) * (hard ? 1.2 : 1) * dt; u.climb = clamp(1 - b.hp / 100); melee(u, dt);
        } else { u.climb = 0; melee(u, dt); }
      }
      function melee(u, dt) { const g = (u.type === 'boss' ? 2.4 : 1) * dt; if (hyp(S.P.x - u.x, S.P.z - u.z) < 3.4) hurtP(g * 2.4); for (const q of Object.values(S.squads)) if (q.hp > 0) for (const m of q.men) if (hyp(m.x - u.x, m.z - u.z) < 3.2) { hurtQ(q, g * (q.monk ? .6 : 1)); hurt(u, g * (q.monk ? 1.3 : .55), false); break; } }

      // ── 한 걸음(1/30초) ──
      S.step = dt => {
        S.t += dt; S.pt += dt; const P = S.P, I = S.input; if (S.darkTo !== undefined) S.dark += clamp(S.darkTo - S.dark, -dt * .05, dt * .05);
        { let l = hyp(I.x, I.z), run = I.run && !S.tired && l > .1; S.stamina = clamp(S.stamina + (run ? -dt / 6 : dt / 5)); if (S.stamina <= 0) S.tired = true; if (S.tired && S.stamina > .35) S.tired = false; const v = (run ? 13.5 : 8.5) * Math.min(1, l); P.v = v; if (l > .1) { P.x += I.x / l * v * dt; P.z += I.z / l * v * dt; P.h = Math.atan2(I.x, I.z); } const n = out.near(P.x, P.z); if (n.d > -1.5) { const p = out.P(n.s, -1.5); P.x = p.x; P.z = p.z; } P.z = Math.min(P.z, cfg.south); P.x = clamp(P.x, -44, 44); }
        S.gun = Math.max(0, S.gun - dt); S.big = Math.max(0, S.big - dt); if (S.bigReady() && !S.training) { const c = S.bigAt(); if (c && c.n >= 3) S.stats.bigWait += dt; }
        while (queue.length && queue[0].t <= S.pt) { const q = queue.shift(); spawn(q.type, q.s); }
        S.near = 0; for (const u of S.units) { if (u.hitT > 0) u.hitT -= dt; if (u.hp > 0) { if (S.training) { if (u.move) { u.x = u.x0 + Math.sin(S.t * .7) * 7; u.vx = Math.cos(S.t * .7) * 4.9; } } else enemy(u, dt); if (out.near(u.x, u.z).d < cfg.line) S.near++; } else u.dt += dt; } S.units = S.units.filter(u => u.hp > 0 || u.dt < 5);
        for (const s of S.shots) { s.t += dt; if (s.t >= s.T) land(s); } S.shots = S.shots.filter(s => s.t < s.T);
        // 부대: 자리로 이동하고 스스로 쏜다
        for (const q of Object.values(S.squads)) {
          q.cd = Math.max(0, q.cd - dt); if (q.hp <= 0) continue; if (q.cd <= 0 && S.can(q.k) && !S.training) { const c = S.best(q.k); if (c && c.n >= 2) S.stats.miss += dt; }
          q.men.forEach((m, i) => { const p = W[q.l].P(q.s0 + (q.s1 - q.s0) * (i + .5) / 8, -1.4), dx = p.x - m.x, dz = p.z - m.z, d = hyp(dx, dz); if (d > .15) { const v = Math.min(d, 10 * dt); m.x += dx / d * v; m.z += dz / d * v; m.h = Math.atan2(dx, dz); m.go = true; } else { m.go = false; m.h = Math.atan2(p.nx, p.nz); } });
          if (S.wait || S.training) continue; if ((q.fire -= dt) <= 0) { q.fire = hard ? 1.25 : 1.05; const m = q.men[Math.floor(Math.random() * 8)]; let b = null, n = S.dry ? 10 : 19; for (const u of S.live()) { const d = hyp(u.x - m.x, u.z - m.z) + (u.type === 'tower' ? 8 : 0); if (d < n) { n = d; b = u; } } if (b) { S.shots.push({ kind: S.dry ? 'stone' : 'arrow', x: m.x, z: m.z, tx: b.x, tz: b.z, t: 0, T: .45, dmg: 0, r: 0 }); hurt(b, (b.type === 'tower' ? .12 : 1.05) * (S.dry ? .6 : 1) * (.4 + q.hp / 166), false); } }
        }
        // 성벽: 불, 수리, 무너짐(적이 드나드는 동안에는 다시 막지 못한다)
        const live0 = S.live();
        S.sec.forEach((w, l) => w.forEach((b, i) => {
          b.t = Math.max(0, b.t - dt); const c = W[l].P((i + .5) / NS), me = hyp(P.x - c.x, P.z - c.z) < 7;
          if (b.burn > 0) { b.hp -= 4.5 * dt; if (me) { b.burn -= 48 * dt; b.wet = .3; if (b.burn <= 0) { b.burn = 0; S.stats.doused++; S.ev.push({ k: 'doused', x: c.x, z: c.z }); } } else { let g = false; for (const q of Object.values(S.squads)) if (q.hp > 0 && q.l === l && (i + .5) / NS > q.s0 && (i + .5) / NS < q.s1) g = true; if (g) b.burn = Math.max(0, b.burn - 5 * dt); } if (b.hp <= 0) b.burn = 0; }
          if (S.phase === 'fence' || S.training) return; if (b.hp <= 0 && !b.br) { b.hp = 0; b.br = true; S.stats.breach++; S.hold -= 5; S.ev.push({ k: 'breach', x: c.x, z: c.z, l }); }
          if (b.br && live0.some(u => hyp(u.x - c.x, u.z - c.z) < 7)) { } else if (b.t <= 0 && b.burn <= 0) { b.hp = Math.min(100, b.hp + (me ? 20 : b.br ? 1.5 : 2.2) * dt); } else if (me) b.hp = Math.min(100, b.hp + 4 * dt); if (b.br && b.hp > 45) { b.br = false; S.stats.repaired++; S.ev.push({ k: 'fixed', x: c.x, z: c.z }); }
        }));
        if (S.training || S.result) return;
        // 단계별 진행
        const c = cfg.phases[S.phase] || {}, live = S.live();
        if (S.phase === 'bluff') { for (const f of S.flags) if (!f.up && hyp(P.x - f.x, P.z - f.z) < 4) { f.k += dt; if (f.k > .7) { f.up = true; S.stats.flags++; S.ev.push({ k: 'flag', x: f.x, z: f.z, n: S.stats.flags }); } } if (!S.nextSent && (S.stats.flags === S.flags.length || S.pt > c.time)) { S.nextSent = true; S.ev.push({ k: 'next', from: 'bluff' }); } }
        if (S.phase === 'pipe') { const p = S.pipe; if (S.pt > p.next + .6) { p.n++; S.stats.notes = p.n; p.open = true; p.next += 1.7; } if (!S.nextSent && p.n >= cfg.notes) { S.nextSent = true; S.ev.push({ k: 'next', from: 'pipe' }); } }
        if (S.wait) { if (live.some(u => out.near(u.x, u.z).d < 2.6)) spring(true); }
        if (S.boat === 0 && S.pt > cfg.boatT) { S.boat = 1; S.ev.push({ k: 'boat' }); } if (S.boat === 1) { S.boatT = (S.boatT || 0) + dt; if (hyp(P.x - cfg.dock.x, P.z - cfg.dock.z) < 4.5) { S.boat = 2; S.dry = false; S.stats.boatT = S.boatT; S.hold = Math.min(100, S.hold + 15); for (const q of Object.values(S.squads)) if (q.hp > 0) q.hp = Math.min(100, q.hp + 20); S.ev.push({ k: 'arrows' }); } }
        if (c.wave && !S.wait && !S.nextSent) {
          if (c.fall && S.pt > c.fall && !S.second) { S.nextSent = true; S.ev.push({ k: 'next', from: S.phase }); }
          else if (!c.fall && !queue.length && (live.length <= (c.left ?? 1) || S.pt > c.time) && S.boat !== 0 && S.boat !== 1) { S.nextSent = true; if (c.end) { for (const u of live) hurt(u, 99, false); finish(true); } else S.ev.push({ k: 'next', from: S.phase }); }
        }
        if (P.hp <= 0) { S.why = 'leader'; finish(false); } else if (S.hold <= 0) { S.why = 'hold'; finish(false); } else if (Object.values(S.squads).every(q => q.hp <= 0)) { S.why = 'men'; finish(false); }
      };
      function finish(ok) { if (S.result) return; S.P.hp = Math.max(0, S.P.hp); S.hold = clamp(S.hold, 0, 100); S.result = { ok, down: S.stats.down }; }
      // ── 훈련 ──
      S.train = () => { S.training = true; S.phase = 'train'; S.units.length = 0; S.dark = 0; };
      S.target = (type, s, off, o = {}) => { S.units = []; const n = o.group || 1, r = []; for (let i = 0; i < n; i++) { const u = spawn(type, s), p = out.P(s + i * .022, off + (i % 2) * 2.4); u.s = s; u.x = u.x0 = p.x; u.z = p.z; u.h = Math.atan2(-p.nx, -p.nz); u.move = o.move; r.push(u); } return r; };
      return S;
    }
    // ── 점수와 되돌아보기 ──
    function score(S, judged = 0, first = 0, r = S.result) {
      const s = S.stats, items = [], add = (name, max, v, note) => items.push({ name, max, got: Math.round(max * clamp(v)), note }), pl = p => S.played.has(p);
      add('막아 낸 적', 25, s.down / Math.max(1, S.skipped ? s.spawned : cfg.goal), `적 ${s.down}무리를 물리침${S.skipped ? '' : ` (${cfg.goal}무리 이상이면 만점)`}`);
      add(cfg.wallName + ' 지키기', 15, 1 - s.breach / 7, `뚫린 곳 ${s.breach}번, 다시 막은 곳 ${s.repaired}번`);
      add('군사 보존', 15, 1 - (s.lossQ || 0) / 220, `세 부대가 받은 피해 합계 ${Math.round(s.lossQ || 0)} (적을수록 높은 점수, 220이면 0점)`);
      cfg.score(S, add, pl, clamp);
      add('직접 사격', 10, .5 * clamp(s.hits / Math.max(1, s.fired) / .65) + .5 * clamp(s.hits / 40), `${s.fired}번 쏘아 ${s.hits}번 명중 (40번 이상 맞히고 명중률 65%면 만점)`);
      if (s.big || s.bigWait > 4) add(cfg.big.name, 10, .5 * clamp(s.bigHit / Math.max(1, s.big) / 3) + .5 * clamp(s.big / 6), `${s.big}번 쏘아 한 번에 평균 ${(s.bigHit / Math.max(1, s.big)).toFixed(1)}무리 (6번 이상, 평균 3무리면 만점)`);
      if (judged) add('작전 판단', 5, first / judged, `${judged}문항 중 첫 시도 정답 ${first}문항`);
      const max = items.reduce((a, i) => a + i.max, 0), raw = Math.round(items.reduce((a, i) => a + i.got, 0) / max * 100), total = r.ok ? raw : Math.min(raw, 49), g = GRADES.findIndex(x => total >= x[1]);
      return { total, capped: total < raw, scaled: max < 95, grade: GRADES[g][0], title: GRADES[g][2], next: g ? { grade: GRADES[g - 1][0], need: GRADES[g - 1][1] - total } : null, items };
    }
    function review(S, judged = 0, first = 0) {
      const s = S.stats, good = [], bad = [], B = (w, t, d, how) => bad.push({ w, t, d, how }), acc = s.fired ? s.hits / s.fired : 0, miss = Math.round(s.miss / 8);
      cfg.review(S, B, good);
      if (s.breach > 2) B(6 + s.breach, `${cfg.wallName}이 약해진 곳으로 먼저 달려가십시오`.replace('울타리이', '울타리가'), `${s.breach}번 뚫렸습니다.`, '대장이 가까이 있으면 무너진 곳을 빨리 다시 막습니다. 길잡이의 노란 원을 따라 달려가십시오.'); else good.push(s.breach ? `뚫린 곳이 ${s.breach}번에 그쳤습니다.` : `${cfg.wallName}을 한 번도 뚫리지 않았습니다.`.replace('울타리을', '울타리를'));
      if (miss >= 5) B(Math.min(13, miss), '부대의 집중 사격을 더 자주 쓰십시오', `${s.vol}번 썼고, 쓸 수 있었는데 놓친 기회가 약 ${miss}번입니다.`, '부대를 번갈아 고르고, 적이 뭉친 곳의 노란 고리를 한 번씩 누르십시오.'); else if (s.vol > 8) good.push(`집중 사격을 ${s.vol}번 쓰며 화력을 이어 갔습니다.`);
      if (s.bigWait > 25) B(9, `${cfg.big.name}를 아끼지 마십시오`, `적이 뭉쳐 있는데 쓰지 않은 시간이 약 ${Math.round(s.bigWait)}초입니다.`, '준비되면 바로 쓰십시오. 적이 가장 많이 몰린 곳으로 저절로 날아갑니다.'); else if (s.big > 4) good.push(`${cfg.big.name}를 ${s.big}번 알맞게 썼습니다.`);
      if (s.fired > 12 && acc < .45) B(5, '적이 가는 방향 앞쪽을 겨누십시오', `${s.fired}번 가운데 ${s.hits}번 맞혔습니다.`, S.hard ? '멀리 있는 적일수록 더 앞을 겨누십시오.' : '적 가까이에 뜨는 노란 고리를 그대로 누르십시오.'); else if (acc > .6 && s.fired > 12) good.push(`직접 쏜 ${s.fired}번 가운데 ${s.hits}번을 맞혔습니다.`);
      if ((s.lossQ || 0) > 110) B(7, '총을 쏘는 적부터 노리십시오', '부대가 총탄에 큰 피해를 입었습니다.', '멀찍이 서서 쏘는 조총병과 높은 산대는 총통으로 먼저 무너뜨리십시오.');
      if (judged && first < judged) B(2, '판단 문제는 전체 흐름을 함께 보십시오', `${judged}문항 가운데 ${first}문항을 한 번에 맞혔습니다.`, cfg.think);
      return { good, bad: bad.sort((a, b) => b.w - a.w).slice(0, 3) };
    }
    const now = (S, j, f) => score(S, j, f, { ok: true });
    return { create, score, now, review, GRADES, W, NS, KIND, cfg, clamp, smooth, noise, hash, height, land: true };
  }

  // ── 진주: 남쪽은 남강 절벽, 북쪽과 동쪽으로 적이 온다 ──
  const JIN = {
    id: 'jinju', lift: 22, toll: [.52, .66], wallName: '성벽', keep: { x: 0, z: 11 }, south: 21, away: 62, line: 10, dark: 0, goal: 78, notes: 10, think: '군사가 적을 때 무엇을 먼저 아껴야 하는지, 적이 바라는 것이 무엇인지 떠올려 보십시오.',
    walls: [[[-46, 20], [-43, 5], [-30, -5], [-12, -9.5], [8, -9.5], [26, -5], [38, 4], [43, 20]]], flags: [.12, .28, .42, .57, .73, .88],
    squads: { A: { name: '북문 부대', l: 0, s: [.27, .45] }, B: { name: '가운데 부대', l: 0, s: [.47, .63] }, C: { name: '동문 부대', l: 0, s: [.66, .84] } },
    big: { name: '진천뢰', kind: 'bomb', cd: 9, reach: 27, r: 6.6, dmg: 6.5, n: 1, v: 22, in: ['tower', 'dawn', 'last'] },
    phases: { bluff: { time: 45, dark: 0 }, tower: { dark: .05, time: 95, left: 1, wave: [[0, 'foot', 6, .3, .5, 1.6], [3, 'tower', 1, .36, .36], [9, 'tower', 1, .56, .56], [12, 'gun', 3, .4, .7, 2], [16, 'foot', 8, .5, .82, 1.5], [22, 'tower', 1, .72, .72], [32, 'foot', 7, .3, .75, 1.3]] }, pipe: { dark: .95 },
      dawn: { dark: .55, fall: 48, wave: [[0, 'foot', 10, .72, .86, .7], [2, 'gun', 3, .68, .84, 1.4], [9, 'foot', 9, .28, .42, .8], [12, 'gun', 2, .3, .42, 2], [22, 'foot', 8, .7, .88, .9], [30, 'foot', 7, .26, .44, 1]] }, last: { dark: 0, time: 95, left: 0, end: true, wave: [[1, 'boss', 1, .76, .76], [0, 'foot', 7, .68, .86, 1], [8, 'foot', 6, .3, .44, 1.2], [14, 'gun', 3, .4, .75, 2]] } },
    score(S, add, pl, clamp) { const s = S.stats; if (pl('bluff')) add('위장', 10, s.flags / 6, `깃발 ${s.flags} / 6곳`); if (pl('pipe')) add('사기 북돋우기', 10, s.good / 9, `피리 ${s.good} / ${JIN.notes}번 박자 맞춤`); },
    review(S, B, good) { const s = S.stats; if (S.played.has('bluff')) s.flags < 6 ? B(7, '깃발을 모두 세우십시오', `여섯 곳 가운데 ${s.flags}곳에만 세웠습니다. 군사가 적어 보이면 적이 더 많이 몰려옵니다.`, '전력 질주를 쓰면 여섯 곳을 모두 돌 수 있습니다.') : good.push('성벽 여섯 곳에 깃발을 모두 세워 적을 망설이게 했습니다.'); if (S.played.has('pipe')) s.good < 6 ? B(4, '고리가 겹치는 순간에 누르십시오', `피리 박자를 ${s.good}번 맞혔습니다.`, '줄어드는 고리가 가운데 원과 겹칠 때 누르면 성안의 사기가 오릅니다.') : good.push(`피리 박자를 ${s.good}번 맞혀 사기를 높였습니다.`); },
    height: (w, noise) => (x, z) => { if (z > 21.5) return 2.2 - smooth(21.5, 25, z) * 5.2 + smooth(48, 66, z) * (4 + 9 * noise(x * .05, z * .05)); const n = w.near(x, z), d = n.d; if (d < 0) return 2.2; const r = Math.max(Math.abs(x) - 58, -z - 42, 0); return smooth(0, 1.2, 1.2 - d) * 2.2 * (d < 1.2 ? 1 : 0) + .25 * noise(x * .2, z * .2) + smooth(8, 60, r) * (5 + 16 * noise(x * .045 + 9, z * .045)); }
  };
  // ── 행주: 언덕 위의 두 겹 울타리, 뒤는 한강 ──
  const HAE = {
    id: 'haengju', toll: [1.35, 1.35], wallName: '울타리', keep: { x: 0, z: 11 }, south: 22, away: 58, line: 9.5, dark: .25, goal: 98, boatT: 20, dock: { x: 6, z: 20.5 }, fire: true, think: '한양과 가까운 곳, 물을 등진 높은 땅이 주는 좋은 점과 위험을 함께 떠올려 보십시오.',
    walls: [[[-41, 20], [-37, 1], [-23, -12], [0, -17], [23, -12], [37, 1], [41, 20]], [[-27, 20], [-24, 5], [-14, -3], [0, -6], [14, -3], [24, 5], [27, 20]]],
    squads: { A: { name: '왼쪽 부대', l: 0, s: [.36, .5] }, B: { name: '오른쪽 부대', l: 0, s: [.52, .68] }, C: { name: '승병 부대', l: 0, s: [.17, .32], monk: true } },
    big: { name: '화차', kind: 'hwa', cd: 10, reach: 41, r: 7.4, dmg: 1.45, n: 7, v: 40, at: { x: 0, z: 1 }, in: ['cart', 'fire', 'breach', 'last'] },
    phases: { hold: { dark: .15, wait: true, time: 80, left: 1, wave: [[0, 'foot', 11, .36, .64, .35], [20, 'foot', 7, .2, .75, 1.3], [24, 'gun', 3, .35, .65, 1.5]] }, cart: { dark: 0, time: 90, left: 1, wave: [[0, 'foot', 8, .4, .5, .4], [4, 'tower', 1, .52, .52], [12, 'foot', 8, .58, .68, .4], [16, 'gun', 3, .4, .6, 2], [26, 'foot', 7, .28, .38, .4]] }, fire: { time: 85, left: 1, wave: [[0, 'torch', 3, .38, .62, 1.6], [5, 'foot', 7, .35, .65, 1], [14, 'torch', 3, .2, .75, 2], [18, 'gun', 3, .4, .7, 1.5], [22, 'foot', 7, .25, .7, 1]] },
      breach: { time: 100, left: 1, dry: true, broken: [[0, 2], [0, 3]], wave: [[0, 'foot', 8, .18, .3, .5], [10, 'foot', 8, .18, .32, .9], [16, 'gun', 3, .4, .6, 2], [30, 'foot', 8, .3, .7, 1]] }, last: { dark: .1, time: 90, left: 0, end: true, wave: [[0, 'boss', 1, .27, .27], [0, 'foot', 7, .2, .36, .7], [9, 'foot', 7, .5, .75, .9]] } },
    score(S, add, pl, clamp) { const s = S.stats; if (pl('hold')) add('끌어들이기', 10, s.sprung === undefined ? 0 : s.sprung / 8 * (s.auto ? .5 : 1), s.sprung === undefined ? '사격 신호를 올리지 못함' : `적 ${s.sprung}무리가 다가왔을 때 ${s.auto ? '싸움이 저절로 시작됨' : '사격 신호'} (8무리 이상이면 만점)`); if (pl('breach')) add('화살 나르기', 10, s.boatT === undefined ? 0 : 1 - (s.boatT - 7) / 25, s.boatT === undefined ? '화살을 나르지 못함' : `배가 닿은 뒤 ${Math.round(s.boatT)}초 만에 나름`); },
    review(S, B, good) { const s = S.stats; if (S.played.has('hold') && s.sprung !== undefined) s.auto ? B(8, '신호를 조금 더 일찍 올리십시오', '적이 울타리에 닿아 싸움이 저절로 시작되었습니다.', '노란 선을 넘은 적이 8무리를 넘으면 바로 신호하십시오.') : s.sprung < 6 ? B(7, '적이 더 가까이 올 때까지 기다리십시오', `적 ${s.sprung}무리가 다가왔을 때 쏘았습니다.`, '화면 위의 ‘가까이 온 적’이 8무리를 넘을 때까지 참으십시오.') : good.push(`적 ${s.sprung}무리를 가까이 끌어들인 뒤 한꺼번에 쏘았습니다.`); if (s.lit > 1 && s.doused < s.lit / 2) B(7, '불붙은 울타리로 먼저 달려가십시오', `불이 ${s.lit}번 났고 ${s.doused}번 껐습니다.`, '대장이 불 가까이에 서 있으면 모두 함께 물을 붓습니다.'); else if (s.doused) good.push(`불붙은 울타리를 ${s.doused}번 껐습니다.`); if (s.boatT > 20) B(5, '배가 닿으면 바로 강가로 가십시오', `화살을 나르는 데 ${Math.round(s.boatT)}초가 걸렸습니다.`, '화살이 없으면 모든 부대의 힘이 약해집니다. 전력 질주로 달려가십시오.'); },
    height: (w, noise) => (x, z) => { const r = Math.hypot(x / 1.15, (z - 8)) , h = 8.5 * (1 - smooth(8, 46, r)); if (z > 21.5) return h - smooth(21.5, 26, z) * (h + 3) + smooth(74, 92, z) * (3 + 5 * noise(x * .05, z * .05)); const f = Math.max(Math.abs(x) - 62, -z - 48, 0); return h + .3 * noise(x * .2, z * .2) + smooth(10, 55, f) * (3 + 14 * noise(x * .045 + 3, z * .045)); }
  };
  root.Sims = root.Sims || []; root.Sims[4] = make(JIN); root.Sims[5] = make(HAE);
})(typeof window === 'undefined' ? globalThis : window);
