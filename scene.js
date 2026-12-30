// 3D 화면: 바다·섬·배·포연. 규칙은 sim.js가 맡고 여기서는 그리기만 한다.
window.makeScene = function (canvas) {
  const T3 = THREE, { sd, REEFS, KILL, SLOT, ISLANDS, clamp } = Sim, PI = Math.PI, two = !!Sim.two, three = !!Sim.three; // two: 명량(가을 산, 물살, 피난선), three: 노량(겨울 산, 밤에서 새벽으로, 명나라 배, 등불과 불길)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = new T3.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.toneMapping = T3.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
  const scene = new T3.Scene(), HAZE = new T3.Color('#bfe0dc'); scene.fog = new T3.Fog(HAZE, 130, 420); scene.background = HAZE;
  const cam = new T3.PerspectiveCamera(42, 1, 1, 900), sunDir = new T3.Vector3(-.55, .62, -.35).normalize();
  const hemi = new T3.HemisphereLight('#d9f3ff', '#4d6a4c', 1.5); scene.add(hemi);
  const sun = new T3.DirectionalLight('#ffe9c4', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 20, far: 330 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .15; scene.add(sun, sun.target);

  // 하늘
  const NK = { value: 0 }, SKY = { lo: { value: new T3.Color(.75, .88, .86) }, hi: { value: new T3.Color(.16, .48, .66) }, nk: NK };
  scene.add(new T3.Mesh(new T3.SphereGeometry(600, 24, 16), new T3.ShaderMaterial({ uniforms: SKY, side: T3.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 lo,hi;uniform float nk;void main(){vec3 q=normalize(p);float h=clamp(q.y,0.,1.);vec3 c=mix(lo,hi,pow(h,.55));vec2 g=vec2(atan(q.z,q.x)*90.,q.y*120.),i=floor(g),f=fract(g)-.5;float r=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5);c+=nk*step(.975,r)*smoothstep(.3,.05,length(f))*step(.04,q.y);gl_FragColor=vec4(c,1.);}' })));

  // ── 땅 ──
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5; return s - Math.floor(s); };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const height = (x, z) => { const d = sd(x, z); if (d > 0) return -Math.min(3, d * .6); const k = Math.min(1, -d / 26); return Math.min(-d * .5, 1.2) + k * (6 + 17 * noise(x * .045, z * .045) + 5 * noise(x * .14, z * .14)); };
  {
    const g = new T3.PlaneGeometry(340, 440, 170, 220).rotateX(-PI / 2).translate(0, 0, -20), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    const f = g.toNonIndexed(); f.computeVertexNormals(); const q = f.attributes.position, n = f.attributes.normal, col = new Float32Array(q.count * 3), c = new T3.Color();
    const sand = new T3.Color('#d9c08a'), rock = new T3.Color('#8b8474'), g1 = new T3.Color(two ? '#7d8443' : three ? '#857d5c' : '#4f8a45'), g2 = new T3.Color(two ? '#50663a' : three ? '#5b5f47' : '#2d6438');
    for (let i = 0; i < q.count; i += 3) {
      const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, r = hash(q.getX(i), q.getZ(i));
      if (y < 1) c.copy(sand); else if (n.getY(i) < .68) c.copy(rock); else c.copy(g1).lerp(g2, clamp(y / 20 + r * .3, 0, 1)); c.multiplyScalar(.92 + r * .14);
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
    }
    f.setAttribute('color', new T3.BufferAttribute(col, 3));
    const m = new T3.Mesh(f, new T3.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.receiveShadow = true; scene.add(m);
  }

  // ── 간단한 조형 도구: 색을 입힌 도형들을 하나로 합친다 ──
  function build(parts) {
    let P = [], N = [], C = []; const c = new T3.Color();
    for (const [geo, color, pos = [0, 0, 0], rot = [0, 0, 0]] of parts) {
      let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new T3.Matrix4().makeRotationFromEuler(new T3.Euler(...rot))); g.translate(...pos); g.computeVertexNormals(); c.set(color);
      for (const v of g.attributes.position.array) P.push(v); for (const v of g.attributes.normal.array) N.push(v); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b);
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); return g;
  }
  const box = (x, y, z) => new T3.BoxGeometry(x, y, z), cyl = (a, b, h, n = 6) => new T3.CylinderGeometry(a, b, h, n), cone = (r, h, n = 6) => new T3.ConeGeometry(r, h, n);
  // 선체: 길이를 따라 단면을 이어 붙임. st = [z, 아래폭, 위폭, 바닥높이, 윗높이]
  function hull(st) {
    const v = [], quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d), s = st.map(([z, b, t, y0, y1]) => [[-b, y0, z], [-t, y1, z], [t, y1, z], [b, y0, z]]);
    for (let i = 0; i < s.length - 1; i++) { const a = s[i], b = s[i + 1]; quad(a[0], b[0], b[1], a[1]); quad(a[1], b[1], b[2], a[2]); quad(a[2], b[2], b[3], a[3]); quad(a[3], b[3], b[0], a[0]); }
    const f = s[0], l = s[s.length - 1]; quad(f[0], f[1], f[2], f[3]); quad(l[3], l[2], l[1], l[0]);
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(v, 3)); return g;
  }
  const oars = (n, x, y, len, col) => { const o = []; for (let i = 0; i < n; i++) for (const s of [-1, 1]) o.push([box(len, .05, .1), col, [s * (x + len * .4), y - .28, -1.5 + i * 3 / (n - 1)], [0, 0, -s * .5]]); return o; };
  const roof = (w, d, h, col) => new T3.ConeGeometry(w, h, 4).rotateY(PI / 4).scale(1, 1, d / w);
  const batten = (w, h, z, y, col, line) => { const o = [[box(w, h, .06), col, [0, y, z]]]; for (let i = 0; i < 5; i++) o.push([box(w + .1, .06, .12), line, [0, y - h / 2 + i * h / 4, z]]); return o; };

  const joseonHull = [[-2.7, .55, .85, .25, 1.05], [-1.6, .8, 1.05, -.3, .8], [1.4, .8, 1.05, -.3, .8], [2.4, .65, .9, .15, .95]];
  const sails = [...batten(1.9, 2.1, .98, 3.75, '#e3bd7a', '#8a5a2c'), ...batten(1.6, 1.7, -1.67, 3.4, '#e3bd7a', '#8a5a2c')];
  const panok = (flag) => build([
    [hull(joseonHull), '#7a4a26'], [box(2.5, .14, 4.7), '#5b3519', [0, .92, -.1]], ...oars(6, 1.1, .75, 1.2, '#c79a5c'),
    [box(2.4, .62, 4.5), '#8f5a2e', [0, 1.25, -.1]], [box(2.62, .34, 4.7), '#1f7f6c', [0, 1.68, -.1]], [box(2.66, .09, 4.74), '#d23c2a', [0, 1.9, -.1]], [box(2.3, .1, 4.4), '#c99a62', [0, 1.92, -.1]],
    ...[-1.5, -.5, .5, 1.5].flatMap(z => [-1, 1].map(s => [cyl(.1, .13, .6), '#2b2b2b', [s * 1.4, 1.35, z], [0, 0, PI / 2]])),
    [box(1.05, .55, 1.05), '#b03325', [0, 2.2, -.5]], [roof(1.05, 1.05, .5), '#2c3f49', [0, 2.72, -.5]],
    [cyl(.06, .09, 3.6), '#5b3519', [0, 3.3, .9]], [cyl(.06, .09, 3), '#5b3519', [0, 3, -1.75]],
    ...(flag && two ? [] : sails),
    [box(.04, .5, .95), flag ? '#ffd23c' : '#d23c2a', [0, 5.1, .45]],
    ...(flag ? [[cyl(.05, .05, 5), '#5b3519', [0, 4.4, -.5]], [box(.05, 1.5, 1.5), '#ffd23c', [0, 6.1, -1.3]], [box(.07, .8, .8), '#d23c2a', [0, 6.1, -1.3]]] : [])]);
  const dome = new T3.CylinderGeometry(1, 1, 4.5, 12, 1, false, -PI / 2, PI).rotateX(-PI / 2).scale(1.35, 1, 1);
  const spikes = []; for (let z = -1.9; z <= 1.9; z += .54) for (const a of [-.95, -.45, .45, .95]) spikes.push([cone(.07, .34, 4), '#e9e4d0', [Math.sin(a) * 1.38, 1.2 + Math.cos(a) * 1.04, z], [0, 0, -a]]);
  const turtle = build([[hull(joseonHull), '#6d4122'], ...oars(7, 1.1, .75, 1.3, '#c79a5c'), [box(2.66, .3, 4.6), '#1f7f6c', [0, 1.08, 0]], [dome, '#31524a', [0, 1.2, 0]], [box(.3, .1, 4.3), '#d23c2a', [0, 2.2, 0]], ...spikes,
    ...[-1.5, -.75, 0, .75, 1.5].flatMap(z => [-1, 1].map(s => [cyl(.1, .13, .6), '#222', [s * 1.45, 1.3, z], [0, 0, PI / 2]])),
    [box(.42, .5, 1), '#1f7f6c', [0, 1.75, 2.6], [-.5, 0, 0]], [box(.62, .52, .85), '#2b9b82', [0, 2.15, 3.1]], [box(.5, .16, .5), '#d23c2a', [0, 1.98, 3.45]], [cone(.08, .5, 4), '#ffd23c', [.2, 2.6, 2.85], [-.5, 0, 0]], [cone(.08, .5, 4), '#ffd23c', [-.2, 2.6, 2.85], [-.5, 0, 0]], [box(.12, .12, .1), '#fff', [.24, 2.3, 3.52]], [box(.12, .12, .1), '#fff', [-.24, 2.3, 3.52]],
    [cyl(.05, .07, 2.6), '#5b3519', [0, 3.3, -1.4]], [box(.05, .7, 1.1), '#d23c2a', [0, 4.2, -1.95]]]);
  const wa = [[-2.5, .4, .8, .3, 1.15], [-1.5, .55, .95, -.3, .8], [1, .5, .9, -.3, .8], [2.2, .2, .5, .15, .95], [3.1, .03, .06, .75, 1.3]];
  const crest = z => [[box(1.15, .28, .09), '#1c1c22', [0, 4.35, z]], [box(1.15, .28, .09), '#1c1c22', [0, 3.75, z]]];
  const large = (boss) => build([[hull(wa.map(a => [a[0] * 1.12, a[1] * 1.15, a[2] * 1.15, a[3], a[4]])), '#33241f'], ...oars(7, 1.05, .7, 1.1, '#7d6a58'), [box(2.3, .95, 3.9), '#4a3630', [0, 1.4, -.35]], [box(2.36, .22, 3.96), '#e9e4d8', [0, 1.62, -.35]], [box(2.4, .1, 4), '#1f1715', [0, 1.92, -.35]],
    [box(1.35, .8, 1.35), '#e9e4d8', [0, 2.3, -1.2]], [roof(1.45, 1.45, .7), boss ? '#a8862c' : '#23262e', [0, 3, -1.2]], [cyl(.06, .09, 4), '#33241f', [0, 3.4, .5]], [box(2.1, 2.2, .06), boss ? '#8e1f3a' : '#f4f1e8', [0, 4, .6]], ...crest(.62),
    ...[-2, -.6].flatMap(z => [-1, 1].map(s => [box(.04, 1.3, .36), boss ? '#e8c04a' : '#8e1f3a', [s * 1.1, 2.7, z]]))]);
  const midG = build([[hull(wa.map(a => [a[0] * .95, a[1] * .85, a[2] * .85, a[3], a[4]])), '#3d2c25'], ...oars(6, .8, .7, 1, '#7d6a58'), [box(1.6, .45, 3.2), '#5a443a', [0, 1.1, -.35]], [box(1.64, .12, 3.24), '#e9e4d8', [0, 1.32, -.35]], [cyl(.05, .08, 3.2), '#33241f', [0, 2.7, .2]], [box(1.6, 1.7, .06), '#f4f1e8', [0, 3.2, .3]], [box(.9, .24, .09), '#1c1c22', [0, 3.45, .32]], [box(.04, 1.1, .32), '#8e1f3a', [0, 2, -1.8]]]);
  const smallG = build([[hull(wa.map(a => [a[0] * .75, a[1] * .65, a[2] * .65, a[3] * .8, a[4] * .8])), '#4a362d'], ...oars(5, .6, .55, .85, '#7d6a58'), [box(1.1, .25, 2), '#6a5347', [0, .75, -.3]], [box(.04, 1.5, .4), '#8e1f3a', [0, 1.6, -1.4]]]);

  const shipMat = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T3.DoubleSide });
  const junkHull = [[-3, .5, .95, .55, 1.75], [-1.7, .75, 1.05, -.3, 1], [1.4, .7, 1, -.3, .85], [2.9, .3, .6, .35, 1.35]];
  const junk = lead => build([[hull(junkHull), '#7c3a26'], ...oars(5, 1, .75, 1, '#c79a5c'), [box(2.1, .12, 4.4), '#4f2a1a', [0, .98, -.1]], [box(2.16, .1, 4.5), '#d9b25a', [0, 1.1, -.1]], [box(1.6, .75, 1.3), '#93492f', [0, 1.75, -1.9]], [box(1.75, .12, 1.45), '#4f2a1a', [0, 2.16, -1.9]],
    [cyl(.06, .09, 4.4), '#4f2a1a', [0, 3, .7]], [cyl(.06, .08, 3.4), '#4f2a1a', [0, 3, -1.1]], ...batten(2, 2.5, .8, 3.7, '#b5593a', '#5f2b1a'), ...batten(1.5, 1.8, -1, 3.5, '#b5593a', '#5f2b1a'), [box(.05, lead ? 1.1 : .5, lead ? 1.7 : .95), '#3f6fc4', [0, lead ? 5.6 : 5.3, .2]], ...(lead ? [[box(.07, .5, .7), '#ffffff', [0, 5.6, .2]]] : [])]);
  const KIND = { panok: panok(), flag: panok(1), turtle, large: large(), boss: large(1), mid: midG, small: smallG, ...(three ? { ming: junk(), mflag: junk(1) } : {}) }, inst = {};
  for (const k in KIND) { const m = new T3.InstancedMesh(KIND[k], shipMat, k === 'flag' || k === 'boss' || k === 'mflag' ? 1 : two || three ? 110 : 64); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; inst[k] = m; scene.add(m); }

  // 나무와 암초, 해안 마을
  {
    const tg = build([[cyl(.12, .2, 1), '#6a4427', [0, .5, 0]], [cone(1.1, 1.7, 6), two ? '#8a6a2e' : three ? '#3b5a41' : '#2f6b3c', [0, 1.6, 0]], [cone(.85, 1.5, 6), two ? '#b0752f' : three ? '#4d6d50' : '#3c7d45', [0, 2.5, 0]]]), list = []; let g = 0;
    while (list.length < 1500 && g++ < 30000) { const x = (hash(g, 1) - .5) * 330, z = (hash(g, 2) - .5) * 400 - 20, d = sd(x, z); if (d < -4 && d > -60 && noise(x * .06, z * .06) > .38) list.push([x, z]); }
    const m = new T3.InstancedMesh(tg, shipMat, list.length), M = new T3.Matrix4(), q = new T3.Quaternion(), up = new T3.Vector3(0, 1, 0);
    list.forEach(([x, z], i) => { const s = .9 + hash(i, 5) * .9; M.compose(new T3.Vector3(x, height(x, z) - .3, z), q.setFromAxisAngle(up, i), new T3.Vector3(s, s, s)); m.setMatrixAt(i, M); }); m.castShadow = true; scene.add(m);
    const rk = new T3.MeshStandardMaterial({ color: '#5d5a55', roughness: 1, flatShading: true });
    for (const r of REEFS) for (let i = 0; i < 4; i++) { const b = new T3.Mesh(new T3.DodecahedronGeometry(r.r * (.45 + hash(i, r.x) * .4), 0), rk); b.position.set(r.x + (hash(i, 7) - .5) * r.r * 1.6, .1, r.z + (hash(i, 9) - .5) * r.r * 1.6); b.rotation.set(i, i * 2, 0); b.castShadow = true; scene.add(b); }
  }

  // ── 바다 ──
  const W = 256, sdTex = new Uint8Array(W * W * 4); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const d = sd((i / W - .5) * 340, (j / W - .5) * 440 - 20), k = (j * W + i) * 4; sdTex[k] = clamp(d * 8 + 40, 0, 255); sdTex[k + 3] = 255; }
  const tex = new T3.DataTexture(sdTex, W, W); tex.magFilter = tex.minFilter = T3.LinearFilter; tex.needsUpdate = true;
  const U = { t: { value: 0 }, map: { value: tex }, sun: { value: sunDir }, haze: { value: HAZE }, nk: NK };
  const sea = new T3.Mesh(new T3.PlaneGeometry(1400, 1400).rotateX(-PI / 2), new T3.ShaderMaterial({
    uniforms: U, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float t;uniform sampler2D map;uniform vec3 sun,haze;uniform float nk;varying vec3 w;
    vec2 g(vec2 p,vec2 d,float f,float s,float a){return d*cos(dot(p,d)*f+t*s)*a;}
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=w.xz;float dist=length(cameraPosition-w),fade=1./(1.+dist*.006);
      vec2 q=p+3.*vec2(n(p*.08+t*.1),n(p*.08-t*.08));
      vec2 s=g(q,vec2(.8,.6),.55,1.1,.09)+g(q,vec2(-.5,.86),.9,1.5,.08)+g(q,vec2(.95,-.3),1.7,2.1,.07)+(vec2(n(p*1.3+t*.7),n(p*1.3-t*.6+9.))-.5)*.32;
      vec3 N=normalize(vec3(-s.x*fade,1.,-s.y*fade)),V=normalize(cameraPosition-w),H=normalize(sun+V);
      float d=(texture2D(map,vec2(p.x/340.+.5,(p.y+20.)/440.+.5)).r*255.-40.)/8.;
      vec3 deep=vec3(.012,.17,.23),mid=vec3(.03,.34,.38),shal=vec3(.16,.60,.54);
      vec3 c=mix(shal,mid,smoothstep(0.,9.,d));c=mix(c,deep,smoothstep(7.,24.,d+n(p*.05)*8.));
      float F=.04+.96*pow(1.-max(dot(N,V),0.),5.);c=mix(c,vec3(.55,.78,.82),clamp(F*.9,0.,.75));
      c+=vec3(1.,.9,.7)*(pow(max(dot(N,H),0.),180.)*1.3+pow(max(dot(N,H),0.),28.)*.10);
      float foam=smoothstep(.45,.75,sin(d*2.2-t*1.1+n(p*.3)*5.)*.5+.5)*smoothstep(4.,.3,d)*step(-3.,d);c=mix(c,vec3(.95,1.,.98),foam*.65);
      c+=smoothstep(.62,.95,n(p*1.7+t*.4)*n(p*.4-t*.1)*1.5)*.10;
      c*=mix(vec3(1.),vec3(.105,.175,.29),nk);c=mix(c,haze,smoothstep(130.,420.,dist));gl_FragColor=vec4(pow(c,vec3(1./2.2))*.0+c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); scene.add(sea);

  // ── 항적·표식 ──
  const flat = (g, mat, n) => { const m = new T3.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; };
  const wc = document.createElement('canvas'); wc.width = 64; wc.height = 128; { const g = wc.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, 'rgba(255,255,255,.75)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(24, 0); g.lineTo(40, 0); g.lineTo(64, 128); g.lineTo(46, 128); g.lineTo(32, 34); g.lineTo(18, 128); g.lineTo(0, 128); g.fill(); }
  const wake = flat(new T3.PlaneGeometry(3.4, 9).rotateX(-PI / 2).rotateY(PI).translate(0, .06, -4.6), new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(wc), transparent: true, depthWrite: false, opacity: .8 }), 140);
  const sel = flat(new T3.RingGeometry(2.9, 3.25, 28).rotateX(-PI / 2), new T3.MeshBasicMaterial({ color: '#fff4b8', transparent: true, opacity: .85, depthWrite: false }), 40);
  const mk = (a, b, c, o) => { const m = new T3.Mesh(new T3.RingGeometry(a, b, 64).rotateX(-PI / 2), new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.position.y = .14; m.visible = false; m.renderOrder = 2; scene.add(m); return m; };
  const dots = flat(new T3.CircleGeometry(.8, 14).rotateX(-PI / 2), new T3.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .95, depthWrite: false }), 160), DC = new T3.Color();
  const rope = new T3.Line(new T3.BufferGeometry().setAttribute('position', new T3.BufferAttribute(new Float32Array(12), 3)), new T3.LineBasicMaterial({ color: '#fff1b0' })); rope.frustumCulled = false; rope.visible = false; scene.add(rope);
  const mark = new T3.Mesh(new T3.ConeGeometry(.8, 1.7, 4).rotateX(PI), new T3.MeshBasicMaterial({ color: '#ffd23c' })); mark.visible = false; scene.add(mark);
  const goal = mk(17, 18, '#ffd23c', .8), dest = mk(2, 2.6, '#ffffff', .95), lead = mk(1.5, 2.1, '#ffd23c', .95), reach = mk(37.7, 38, '#ffffff', .4), kill = mk(36, 36.7, '#ff6a4d', .6), slotM = [mk(7, 7.8, '#ffd23c', .8), mk(7, 7.8, '#ffd23c', .8), mk(7, 7.8, '#ffd23c', .8)];
  kill.position.set(KILL.x, .14, KILL.z); goal.position.set(0, .14, 52); ['L', 'C', 'R'].forEach((k, i) => slotM[i].position.set(SLOT[k].x, .14, SLOT[k].z));
  // ── 명량의 물살: 흐름을 따라 떠가는 물거품 줄기와 소용돌이 ──
  const FN = 420, foam = [], foamM = two && flat(new T3.PlaneGeometry(.42, 5.4).rotateX(-PI / 2), new T3.MeshBasicMaterial({ color: '#f2fffb', transparent: true, opacity: .5, depthWrite: false }), FN), eddies = [];
  if (two) {
    const seed = f => { do { f.z = -100 + Math.random() * 178; f.x = Sim.mid(f.z) + (Math.random() - .5) * 2 * Sim.width(f.z); } while (sd(f.x, f.z) < 1.5); f.l = 1 + Math.random() * 4; f.m = f.l; return f; }; foam.seed = seed; for (let i = 0; i < FN; i++) foam.push(seed({}));
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); g.lineCap = 'round'; for (let a = 0; a < 5; a++) for (let i = 0; i < 46; i++) { const t = i / 46, r = 8 + t * 112, w = a * PI * .4 + t * 4.2; g.strokeStyle = `rgba(240,255,251,${(1 - t) * .85})`; g.lineWidth = 9 - t * 6; g.beginPath(); g.arc(0, 0, r, w, w + .16); g.stroke(); }
    for (const [x, z, r] of [[-5, -26, 6], [9, -41, 7], [-6, -55, 6.5], [6, -70, 6], [14, -14, 5]]) { const m = new T3.Mesh(new T3.PlaneGeometry(r * 2, r * 2).rotateX(-PI / 2), new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(c), transparent: true, depthWrite: false })); m.position.set(x, .08, z); m.renderOrder = 1; scene.add(m); eddies.push(m); }
    const boat = build([[hull([[-1.7, .3, .5, .15, .6], [0, .5, .7, -.15, .5], [1.7, .25, .4, .2, .7]]), '#80603c'], [cyl(.04, .06, 2.3), '#5b3519', [0, 1.5, 0]], ...batten(1.2, 1.3, .08, 1.8, '#d8c49a', '#8a5a2c'), [box(.3, .4, .3), '#f1ece0', [.1, .75, -.7]], [box(.3, .4, .3), '#e4dccb', [-.15, .75, -1.1]]]), m = new T3.InstancedMesh(boat, shipMat, 34), M = new T3.Matrix4(), q = new T3.Quaternion(), up = new T3.Vector3(0, 1, 0); let n = 0;
    for (let i = 0; n < 34 && i < 400; i++) { const x = (hash(i, 31) - .5) * 150, z = 98 + hash(i, 32) * 46; if (sd(x, z) > 5) { M.compose(new T3.Vector3(x, .05, z), q.setFromAxisAngle(up, PI + (hash(i, 33) - .5) * 1.2), new T3.Vector3(1.1, 1.1, 1.1)); m.setMatrixAt(n++, M); } } m.count = n; m.castShadow = true; m.frustumCulled = false; scene.add(m);
  }
  function currents(S, dt, t) {
    const k = Math.abs(S.tide); for (const f of foam) { const v = S.flow(f.x, f.z) * 4.2; f.z += v * dt; f.x += (Sim.mid(f.z + 1) - Sim.mid(f.z)) * v * dt; f.l -= dt; if (f.l <= 0 || sd(f.x, f.z) < .8) foam.seed(f); const a = clamp(Math.abs(v) / 6.5, 0, 1) * Math.min(1, f.l * 2, (f.m - f.l) * 2); if (a > .06) { M.compose(P3.set(f.x, .1, f.z), Q.setFromEuler(E3.set(0, Math.sin(f.z * .2 + f.x) * .12, 0)), S3.set(.6 + a * .6, 1, .4 + a)); foamM.setMatrixAt(foamM.count++, M); } } foamM.instanceMatrix.needsUpdate = true;
    eddies.forEach((m, i) => { m.rotation.y = t * (i % 2 ? 1.1 : -1.3); m.material.opacity = (.15 + .6 * k) * (calm ? .7 : .85 + .15 * Math.sin(t + i)); });
  }
  // ── 노량의 밤과 새벽: 하늘빛, 배의 등불, 불붙은 배의 불빛 ──
  const sky3 = three && (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(.25, 'rgba(255,255,255,.55)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); const map = new T3.CanvasTexture(c);
    const pts = (size, n) => { const G = new T3.BufferGeometry(); G.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3), 3)); G.setAttribute('color', new T3.BufferAttribute(new Float32Array(n * 3), 3)); const m = new T3.Points(G, new T3.PointsMaterial({ size, map, vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, fog: false })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; };
    const lamp = pts(5.6, 200), fire = pts(17, 80), warm = [new T3.Color('#ffc65a'), new T3.Color('#6fb4ff'), new T3.Color('#ff3a22'), new T3.Color('#ff7a1e')], day = new T3.Color('#c3d8da'), nightC = new T3.Color('#14263a'), dawn = new T3.Color('#e3ab8c'), T = new T3.Color(), sD = new T3.Color('#ffe9c4'), sN = new T3.Color('#a9c4ff'), hD = new T3.Color('#d9f3ff'), hN = new T3.Color('#86a8e0'), hiD = new T3.Color(.16, .42, .6), hiN = new T3.Color(.012, .03, .08);
    const put = (m, i, x, y, z, col, a) => { m.geometry.attributes.position.setXYZ(i, x, y, z); m.geometry.attributes.color.setXYZ(i, col.r * a, col.g * a, col.b * a); };
    return (S, t) => {
      const d = S.dark ?? 1, w = clamp(1 - Math.abs(d - .33) / .36, 0, 1); NK.value = d; HAZE.copy(day).lerp(nightC, Math.min(1, d * 1.15)).lerp(dawn, w * .62); SKY.lo.value.copy(HAZE); SKY.hi.value.copy(hiD).lerp(hiN, d); hemi.intensity = 1.5 - .45 * d; hemi.color.copy(hD).lerp(hN, d); sun.intensity = 3 - 1.7 * d; sun.color.copy(sD).lerp(sN, d).lerp(dawn, w * .5);
      let i = 0, f = 0; for (const u of S.units) { if (u.st !== 'ok' && u.st !== 'wait') continue; const E = u.side === 'E', a = (E ? 1 : S.phase === 'lurk' ? 0 : .8) * clamp(d * 1.4, 0, 1); if (a > .03 && i < 200) put(lamp, i++, u.x + Math.sin(u.h) * -1.6, 2.9, u.z + Math.cos(u.h) * -1.6, warm[E ? 2 : u.type === 'ming' ? 1 : 0], a); if (u.burn > 0 && f < 80) put(fire, f++, u.x, 1.6, u.z, warm[3], (.45 + .4 * d) * (calm ? .9 : .8 + .2 * Math.sin(t * 13 + u.ph))); }
      for (const [m, n] of [[lamp, i], [fire, f]]) { m.geometry.setDrawRange(0, n); m.geometry.attributes.position.needsUpdate = m.geometry.attributes.color.needsUpdate = true; }
    };
  })();
  const darts = three && flat(new T3.SphereGeometry(.34, 6, 5), new T3.MeshBasicMaterial({ color: '#ffb03a' }), 80);
  const balls = flat(new T3.SphereGeometry(.24, 6, 5), new T3.MeshBasicMaterial({ color: '#1a1512' }), 200);

  // ── 대장선의 돛과 닻(명량): 닻을 내리면 돛을 접고, 뱃머리에서 물속으로 닻줄이 뻗는다 ──
  const rig = two && (() => {
    const g = new T3.Group(), add = (geo, mat) => { const m = new T3.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
    const sail = add(build(sails).translate(0, -2.6, 0), shipMat); sail.matrixAutoUpdate = false;
    const hook = add(build([[box(.3, 2.1, .3), '#4a2f1a', [0, 0, 0]], [box(.24, 1.3, .24), '#4a2f1a', [.42, -.62, 0], [0, 0, -.75]], [box(.24, 1.3, .24), '#4a2f1a', [-.42, -.62, 0], [0, 0, .75]], [box(1.5, .34, .4), '#a9a493', [0, .62, 0]]]), shipMat);
    const line = add(cyl(.2, .2, 1, 6), new T3.MeshStandardMaterial({ color: '#f3dda0', roughness: 1 })), ring = [0, 1].map(() => { const m = new T3.Mesh(new T3.RingGeometry(.82, 1, 40).rotateX(-PI / 2), new T3.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); m.renderOrder = 2; scene.add(m); return m; });
    const ic = document.createElement('canvas'); ic.width = ic.height = 128; const x = ic.getContext('2d'); for (const [c, w] of [['#06282d', 24], ['#ffd23c', 12]]) { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.arc(64, 26, 11, 0, 7); x.moveTo(64, 38); x.lineTo(64, 106); x.moveTo(40, 52); x.lineTo(88, 52); x.moveTo(24, 74); x.quadraticCurveTo(30, 104, 64, 107); x.quadraticCurveTo(98, 104, 104, 74); x.stroke(); }
    const icon = new T3.Sprite(new T3.SpriteMaterial({ map: new T3.CanvasTexture(ic), depthTest: false, transparent: true })); icon.renderOrder = 6; scene.add(icon); // 배 위에 뜨는 닻 표시
    const A = new T3.Vector3(), B = new T3.Vector3(), D = new T3.Vector3(), L = new T3.Matrix4(), UP = new T3.Vector3(0, 1, 0); let k = 0, px = 0, pz = 0, was = false;
    return (S, m, dt, t) => { // m: 배의 자세
      const u = S.flag, on = !!m && u.st === 'ok'; sail.visible = !!m; hook.visible = on; if (!m) { line.visible = icon.visible = ring[0].visible = ring[1].visible = false; return; }
      if (S.anchor && !was) { const s = (S.tide ?? 1) >= 0 ? -1 : 1; px = u.x + 3.6; pz = u.z + s * 6.2; } was = S.anchor; const k0 = k; k = clamp(k + (S.anchor ? dt : -dt) / (calm ? .05 : .75), 0, 1); const e = k * k * (3 - 2 * k);
      sail.matrix.copy(m).multiply(L.makeTranslation(0, 2.6, 0)).multiply(L.makeScale(1, 1 - .84 * e, 1)); A.set(.75, 1.5, 2.5).applyMatrix4(m); // 뱃머리
      B.set(px, 0, pz); hook.position.lerpVectors(A, B, e); hook.position.y = A.y - .4 + Math.sin(e * PI) * 1.8 - e * 3.4; hook.rotation.y = u.h; if (k0 < .85 && k >= .85) for (let i = 0; i < 3; i++) fx.splash({ x: px, z: pz });
      line.visible = on && k > .06; if (line.visible) { if (k < .85) B.copy(hook.position); else B.y = -.3; D.subVectors(B, A); const n = D.length(); line.position.addVectors(A, B).multiplyScalar(.5); line.scale.set(1, n, 1); line.quaternion.setFromUnitVectors(UP, D.divideScalar(n || 1)); }
      ring.forEach((r, i) => { r.visible = on && k >= .85; const f = calm ? .5 + i * .3 : (t * .45 + i * .5) % 1; r.position.set(px, .16, pz); r.scale.setScalar(.6 + f * 2.6); r.material.opacity = .95 * (1 - f); }); icon.visible = on && k > .3; icon.position.set(u.x, 8.4, u.z); icon.scale.setScalar(4.4 * e); mark.visible = mark.visible && !icon.visible;
    };
  })();

  // ── 입자(포연·불꽃·물기둥) ──
  const PN = 1400, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 4), ps = new Float32Array(PN), pd = Array.from({ length: PN }, () => ({ l: 0 })); let pi = 0;
  const pg = new T3.BufferGeometry(); pg.setAttribute('position', new T3.BufferAttribute(pp, 3)); pg.setAttribute('col', new T3.BufferAttribute(pc, 4)); pg.setAttribute('size', new T3.BufferAttribute(ps, 1));
  const pm = new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 500 } }, vertexShader: 'attribute vec4 col;attribute float size;uniform float k;varying vec4 c;void main(){c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*k/-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec4 c;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;gl_FragColor=vec4(c.rgb*(1.08-q.y*.5),c.a*smoothstep(.5,.18,r));}' });
  const pts = new T3.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  const J = (a = 1) => (Math.random() - .5) * 2 * a;
  function puff(x, y, z, o) { pd[pi] = { x, y, z, vx: 0, vy: .6, vz: 0, l: 2, m: 2, s: 1, gr: 1, g: 0, c: [.93, .93, .9], a: .7, ...o }; pd[pi].m = pd[pi].l; pi = (pi + 1) % PN; }
  const fx = {
    shot(e) { const d = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, dx = (e.tx - e.x) / d, dz = (e.tz - e.z) / d; puff(e.x + dx * 1.8, 1.5, e.z + dz * 1.8, { l: .16, s: 2.2, gr: 4, c: [1, .75, .3], a: 1 }); for (let i = 0; i < 4; i++) puff(e.x + dx * (1.8 + i * .5), 1.5, e.z + dz * (1.8 + i * .5), { vx: dx * (3 - i * .4) + J(.5), vz: dz * (3 - i * .4) + J(.5), vy: .5, l: 1.6 + Math.random() * 1.6, s: 1, gr: 1.5, a: .62 }); },
    arrow(e) { const d = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, dx = (e.tx - e.x) / d, dz = (e.tz - e.z) / d; for (let i = 0; i < 2; i++) puff(e.x + dx * 1.8, 1.8, e.z + dz * 1.8, { vx: dx * 4 + J(.6), vz: dz * 4 + J(.6), vy: 1.5, l: .5, s: .8, gr: .6, c: [1, .62, .2], a: .9 }); },
    fire(e) { for (let i = 0; i < 6; i++) puff(e.x + J(.9), 1.4, e.z + J(.9), { vx: J(.8), vz: J(.8), vy: 2 + Math.random() * 2, l: .8, s: 1.1, gr: .6, c: [1, .55, .15], a: .9 }); },
    splash(e) { for (let i = 0; i < 6; i++) puff(e.x + J(.4), .2, e.z + J(.4), { vx: J(.8), vz: J(.8), vy: 4 + Math.random() * 4, g: 11, l: .9, s: .7, gr: .5, c: [.93, 1, 1], a: .85 }); },
    hit(e) { puff(e.x, 1.6, e.z, { l: .22, s: 2.6, gr: 6, c: [1, .62, .2], a: 1 }); for (let i = 0; i < 5; i++) puff(e.x + J(.6), 1.6, e.z + J(.6), { vx: J(3), vz: J(3), vy: 2 + Math.random() * 4, g: 9, l: .8, s: .35, gr: 0, c: [.35, .22, .12], a: 1 }); },
    sink(e) { for (let i = 0; i < 12; i++) puff(e.x + J(1.4), 1 + Math.random(), e.z + J(1.4), { vx: J(1), vz: J(1), vy: 1 + Math.random() * 2, l: 2 + Math.random() * 2, s: 1.4, gr: 1.3, c: i % 3 ? [.2, .19, .18] : [1, .5, .14], a: .75 }); },
    musket(e) { puff(e.x + J(1), 1.7, e.z + J(1), { l: .8, s: .5, gr: .8, a: .6 }); }
  };

  // ── 카메라 ──
  const C = { x: 0, z: 20, d: 90, yaw: 0, pitch: .72 }, goalC = { ...C }, ray = new T3.Raycaster(), plane = new T3.Plane(new T3.Vector3(0, 1, 0), 0), v3 = new T3.Vector3(); let shake = 0, vw = 1, vh = 1, off = ''; C.ox = C.oy = goalC.ox = goalC.oy = 0;
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (w === vw && h === vh || !w) return; vw = w; vh = h; R.setPixelRatio(Math.min(devicePixelRatio, 1.75)); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 58 : 42; off = ''; cam.updateProjectionMatrix(); pm.uniforms.k.value = h * R.getPixelRatio() / (2 * Math.tan(cam.fov * PI / 360)); }
  const M = new T3.Matrix4(), Q = new T3.Quaternion(), E3 = new T3.Euler(), P3 = new T3.Vector3(), S1 = new T3.Vector3(1, 1, 1), S3 = new T3.Vector3(), put = (m, x, y, z, rx, ry, rz) => { M.compose(P3.set(x, y, z), Q.setFromEuler(E3.set(rx, ry, rz, 'YXZ')), S1); m.setMatrixAt(m.count++, M); };
  let smokeT = 0; const FM = new T3.Matrix4();

  return {
    C: goalC, fx, scene, cam, snap() { Object.assign(C, goalC); }, shake(v) { if (!calm) shake = Math.min(.9, shake + v); },
    pick(px, py) { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new T3.Vector2((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2), cam); return ray.ray.intersectPlane(plane, v3) ? { x: v3.x, z: v3.z } : null; },
    project(x, y, z) { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2 * vw, y: (1 - v3.y) / 2 * vh, ok: v3.z < 1 }; },
    draw(S, ui, dt, simDt) {
      resize(); U.t.value += calm ? dt * .3 : dt;
      const k = 1 - Math.exp(-dt * 6); for (const a of ['x', 'z', 'd', 'yaw', 'pitch', 'ox', 'oy']) C[a] += ((goalC[a] || 0) - C[a]) * k; { const x = Math.round(C.ox), y = Math.round(C.oy), key = x + ',' + y; if (key !== off) { off = key; if (x || y) cam.setViewOffset(vw, vh, -x, -y, vw, vh); else cam.clearViewOffset(); } } shake *= Math.exp(-dt * 5);
      const cp = Math.cos(C.pitch) * C.d; cam.position.set(C.x + Math.sin(C.yaw) * cp + J(shake), Math.sin(C.pitch) * C.d + J(shake), C.z + Math.cos(C.yaw) * cp); cam.lookAt(C.x, 0, C.z);
      sun.target.position.set(C.x, 0, C.z); sun.position.copy(sun.target.position).addScaledVector(sunDir, 170); sea.position.set(C.x, 0, C.z);
      for (const n in inst) inst[n].count = 0; wake.count = sel.count = balls.count = dots.count = 0; const t = U.t.value; if (two) { foamM.count = 0; currents(S, simDt, t); } if (three) { sky3(S, t); darts.count = 0; } smokeT += simDt; const smoke = smokeT > .16; if (smoke) smokeT = 0;
      let flagM = null; for (const u of S.units) {
        if (u.st === 'sunk' || u.st === 'escaped' || u.st === 'through') continue; const kind = u.flag ? 'flag' : u.boss ? 'boss' : u.lead && three ? 'mflag' : u.type, a = calm ? .3 : 1;
        let y = Math.sin(t * 1.3 + u.ph) * .12 * a, rx = Math.sin(t * 1.1 + u.ph * 2) * .03 * a, rz = Math.sin(t * .9 + u.ph) * .045 * a;
        if (u.st === 'sinking') { const f = u.dt / 7; y -= f * f * 6; rz += f * 1.1 * (u.ph > PI ? 1 : -1); rx -= f * .5; if (smoke && f < .7) fx.sinkSmoke(u); } else if (u.st === 'captured') rz += .16;
        put(inst[kind], u.x, y, u.z, rx, u.h, rz); if (rig && u.flag) flagM = FM.copy(M);
        if (u.st === 'ok') { if (u.burn > 0 && smoke) { puff(u.x + J(1), 1.7, u.z + J(1), { vy: 2.4, l: .7, s: 1.5, gr: .3, c: [1, .52, .13], a: .85 }); if (Math.random() < .5) puff(u.x + J(.8), 2.6, u.z + J(.8), { vy: 2.4, l: 2.4, s: 1, gr: 1.5, c: [.16, .15, .15], a: .55 }); } if (u.v > .7) put(wake, u.x, 0, u.z, 0, u.h, 0); if (ui.sel && u.side === 'J' && u.squad === ui.sel && u !== S.pilot && sel.count < 40) put(sel, u.x, .16, u.z, 0, 0, 0); if (smoke && u.hp < u.max * .5 && Math.random() < .4) puff(u.x + J(.6), 2, u.z + J(.6), { vy: 1.5, l: 2, s: .7, gr: .9, c: [.22, .21, .2], a: .5 }); }
      }
      for (const s of S.shots) if (balls.count < 200) { const f = s.t / s.T; put(s.fire && darts && darts.count < 80 ? darts : balls, s.x + (s.tx - s.x) * f, 1.4 + Math.sin(f * PI) * 4.4 * s.T / 1.3, s.z + (s.tz - s.z) * f, 0, 0, 0); }
      for (const p of ui.dots || []) if (dots.count < 160) { dots.setColorAt(dots.count, DC.set(p.c)); put(dots, p.x, .2, p.z, 0, 0, 0); } if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
      for (const m of [...Object.values(inst), wake, sel, balls, dots, ...(darts ? [darts] : [])]) m.instanceMatrix.needsUpdate = true;
      const pulse = 1 + (calm ? 0 : Math.sin(t * 3) * .025); goal.visible = !!ui.goal; const go = ui.goal || {}; goal.scale.setScalar(pulse * (go.s || 1)); goal.position.set(go.x || 0, .14, go.z ?? 52); kill.visible = ui.kill; slotM.forEach((m, i) => { m.visible = ui.slots; m.scale.setScalar(pulse); }); if (ui.mark) { slotM[0].visible = true; slotM[0].position.set(ui.mark.x, .16, ui.mark.z); }
      const a = ui.aim, pl = ui.ship && S.pilot; dest.visible = !!a; if (a) { dest.position.set(a.x, .2, a.z); dest.scale.setScalar(a.r); dest.material.color.set(a.ok ? '#ffffff' : '#ff5a40'); }
      lead.visible = !!ui.lead; if (ui.lead) { lead.position.set(ui.lead.x, .22, ui.lead.z); lead.scale.setScalar(pulse); }
      reach.visible = mark.visible = !!pl; if (pl) { reach.position.set(pl.x, .13, pl.z); mark.position.set(pl.x, 8.6 + (calm ? 0 : Math.sin(t * 4) * .3), pl.z); mark.rotation.y = t; }
      if (rig) rig(S, flagM, simDt, t);
      rope.visible = !!(pl && S.grap); if (rope.visible) { const e = S.grap.e, q = rope.geometry.attributes.position; [[-.6, 0], [.3, .8], [.3, -.8], [-.6, .4]].forEach(([o, w], i) => { const s = i === 0 || i === 3 ? pl : e; q.setXYZ(i, s.x + o, 1.9, s.z + w); }); q.needsUpdate = true; }
      for (let i = 0; i < PN; i++) { const p = pd[i]; if (p.l > 0) { p.l -= simDt; p.vy -= p.g * simDt; p.x += p.vx * simDt; p.y += p.vy * simDt; p.z += p.vz * simDt; if (!p.g) { p.vx *= 1 - simDt; p.vz *= 1 - simDt; p.vy *= 1 - simDt * .5; } p.s += p.gr * simDt; pp[i * 3] = p.x; pp[i * 3 + 1] = p.y; pp[i * 3 + 2] = p.z; pc.set(p.c, i * 4); pc[i * 4 + 3] = p.a * clamp(p.l / p.m * 1.4, 0, 1); ps[i] = p.s; } else ps[i] = pc[i * 4 + 3] = 0; }
      for (const n of ['position', 'col', 'size']) pg.attributes[n].needsUpdate = true;
      R.render(scene, cam);
    },
    dispose() { R.dispose(); R.forceContextLoss(); }, // 다른 전투로 넘어갈 때
    init() { fx.sinkSmoke = u => { puff(u.x + J(1), 1.2, u.z + J(1), { vy: 2, l: 2.6, s: 1, gr: 1.4, c: [.17, .16, .15], a: .7 }); if (Math.random() < .6) puff(u.x + J(.9), 1, u.z + J(.9), { vy: 1.6, l: .5, s: 1.1, gr: .4, c: [1, .5, .12], a: .9 }); }; }
  };
};
