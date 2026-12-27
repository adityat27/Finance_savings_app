/* Pearlbox games. Hold the linked hoops for Hoop Toss, or the Together rings for Stack Up and Wobble Tower.
   Games.setup({ ... }) once (more.js does it), then everything looks after itself.
   Drawn on the same 390 x 844 stage as the app. Glass pieces are rendered from the app's own glass (glass.js). */
const Games = (() => {
  'use strict';
  const $ = (id) => document.getElementById(id), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const io = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), out = (k) => 1 - Math.pow(1 - k, 3), back = (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
  const EASE = 'cubic-bezier(.32,.72,0,1)', HOLD = 2000;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  /* ---------- pictures: x and y are where the sprite sits around its own centre, u is pixels for one unit of glass ---------- */
  const ART = { hoopv: [-220, -127, 440, 245], hoopp: [-220, -127, 440, 245], slabv: [-296, -69, 592, 136], slabp: [-296, -69, 592, 136], discv: [-150, -88, 300, 172], discp: [-150, -88, 300, 172], ringv: [-186, -101, 372, 197], ringp: [-186, -101, 372, 197], pebv: [-188, -92, 376, 182], pebp: [-188, -92, 376, 182], tallv: [-113, -118, 226, 234], tallp: [-113, -118, 226, 234] };
  const im = {}, load = (n, src) => { const i = new Image(); i.src = src; im[n] = i; };
  const sprite = (c, n, x, y, k, rot = 0, a = 1) => { const [ox, oy, w, h] = ART[n], i = im[n]; if (!i.complete || !i.naturalWidth) return; c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(i, ox * k, oy * k, w * k, h * k); c.restore(); };
  /* a slab of any width: the two rounded ends stay the same and only the middle stretches */
  const SK = .34, CAP = 46;
  const slab = (c, col, x, y, w, rot = 0, a = 1) => {
    const i = im['slab' + col]; if (!i.complete || !i.naturalWidth) return; const cap = Math.min(CAP * SK, w / 2), h = 136 * SK; c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); const y0 = -69 * SK;
    c.drawImage(i, 0, 0, CAP, 136, -w / 2, y0, cap, h); c.drawImage(i, 592 - CAP, 0, CAP, 136, w / 2 - cap, y0, cap, h); if (w > 2 * cap) c.drawImage(i, 270, 0, 40, 136, -w / 2 + cap - .4, y0, w - 2 * cap + .8, h); c.restore();
  };

  let A = null, root, inn, bg, c1, c2, sv, hud, big, chase, lives, tip, card, G = null, raf = 0, last = 0, crew = null, busy = false, moved = null, fx = [], words = [];
  const other = (p) => (p === 'a' ? 'b' : 'a'), nm = (p) => (p === A.me() ? 'You' : A.names()[p]);

  function build() {
    root = $('play'); root.innerHTML = `<div id="gbg"></div><div class="in"><div id="gcloud"><i></i><i></i><i></i><i></i><i></i><i></i></div><canvas id="g1"></canvas><div id="gsv" aria-hidden="true"></div><canvas id="g2"></canvas>
      <div id="ghud"><div id="glives"></div><div id="gbig" role="status">0</div><div id="gchase"></div></div><div id="gtip"></div><div id="gpick"></div><div id="gcard" class="gl"></div>
      <button class="gs x" id="gx" aria-label="Close game"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3L13 13M13 3L3 13"/></svg></button></div>`;
    inn = root.querySelector('.in'); bg = $('gbg'); sv = $('gsv'); hud = $('ghud'); big = $('gbig'); chase = $('gchase'); lives = $('glives'); tip = $('gtip'); card = $('gcard');
    [c1, c2] = ['g1', 'g2'].map(id => $(id).getContext('2d')); size(2);
    for (const n in ART) load(n, 'img/g-' + n + '.webp'); load('gold', 'img/p-gold.webp');
    $('gx').onclick = close; inn.addEventListener('pointerdown', (e) => { if (e.target.closest('button,#gcard')) return; e.preventDefault(); if (G && G.tap && !busy) G.tap(); });
  }

  /* ---------- the mascots in the games ---------- */
  const NS = 'http://www.w3.org/2000/svg', actor = (who, s) => { const p = new Pals.Pal(who, s), e = document.createElementNS(NS, 'svg'); e.setAttribute('viewBox', '0 0 120 120'); e.setAttribute('class', 'act'); e.append(p.g); sv.append(e); p.box = e; return p; };
  let beat = 0; const draw1 = (p, i) => { const x = p.x, y = p.y; if (!p.seen || (beat + i) % 2 === 0) { p.seen = true; p.x = 60; p.y = 90; p.paint(0); p.x = x; p.y = y; } p.box.style.transform = `translate3d(${(x - 60).toFixed(2)}px,${(y - 90).toFixed(2)}px,0)`; };
  const pose = (p, fn) => { p.job = (function* () { let t = 0; for (;;) { fn(t, p.want); t += yield; } })(); };
  const P = {
    dangle: (p) => pose(p, (t, w) => { const s = Math.sin(t * 3); Object.assign(w, { lx: -20, ly: -114, rx: 20, ry: -114, sq: -.05, flx: -15 - s * 5, frx: 15 - s * 5, fly: 1 + s * 4, fry: 1 - s * 4, up: -.8 }); }),
    fall: (p) => pose(p, (t, w) => Object.assign(w, { lx: -58, ly: -96 + Math.sin(t * 30) * 5, rx: 58, ry: -96 - Math.sin(t * 30) * 5, sq: -.1, laugh: 1, fly: -1, fry: -1 })),
    joy: (p) => pose(p, (t, w) => { const h = Math.abs(Math.sin(t * 6)); Object.assign(w, { lx: -62, ly: -88, rx: 62, ry: -88, bob: h * 12, happy: 1, laugh: 1, rot: Math.sin(t * 6) * 6 }); }),
    ride: (p) => pose(p, (t, w) => Object.assign(w, { lx: -58, ly: -52 + Math.sin(t * 9) * 5, rx: 58, ry: -52 - Math.sin(t * 9) * 5, rot: Math.sin(t * 4) * 4 })),
    stand: (p, d) => pose(p, (t, w) => { w.sq = Math.sin(t * 2.6) * .018; w.turn = d || 0; w.up = .5; }),
    scared: (p, d) => pose(p, (t, w) => Object.assign(w, { rot: Math.sin(t * 46) * 2.6, lx: -40, ly: -20, rx: 40, ry: -20, sq: .08, turn: d || 0, up: .8 })),
    sorry: (p) => pose(p, (t, w) => Object.assign(w, { sq: .14, rot: Math.sin(t * 2.2) * 4, lx: -46, ly: -14, rx: 46, ry: -14, up: -1.4 }))
  };
  const balloon = (c, x, y, sway, z = 1) => { c.save(); c.translate(x, y); c.scale(z, z); c.translate(-x, -y); const bx = x + sway; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sway * .1, y - 20, bx, y - 34); c.stroke(); if (im.gold.complete) c.drawImage(im.gold, bx - 27, y - 84, 54, 54); c.restore(); };

  /* ---------- sparkles and words ---------- */
  const burst = (x, y, n, col, v = 190) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(.25, 1) * v; fx.push({ x, y, u: Math.cos(a) * s, v: Math.sin(a) * s - 40, r: rnd(1.6, 4.6), l: 1, d: rnd(.5, .95), c: col[Math.random() * col.length | 0] }); } };
  const rings = []; const ripple = (x, y, w, col) => rings.push({ x, y, w, t: 0, c: col });
  const say = (text, x, y, size = 26, col = '#fff') => {
    const e = document.createElement('canvas'), c = e.getContext('2d'), lit = root.classList.contains('light'), font = '700 ' + size + "px 'Inter Tight',system-ui,sans-serif"; c.font = font; const w = Math.ceil(c.measureText(text).width) + 40, h = size * 2; e.width = w * 2; e.height = h * 2; c.scale(2, 2); c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = lit ? 'rgba(255,255,255,.95)' : 'rgba(50,30,130,.45)'; c.shadowBlur = 20; c.fillStyle = lit ? (col === '#fff' ? '#5a45d6' : '#d42f7c') : col; c.fillText(text, w / 2, h / 2); words.push({ e, w, h, x: clamp(x, w / 2 - 12, 402 - w / 2), y: y - size * .35, t: 0 });
  };
  const SPARK = ['#fff', '#ffd7f0', '#ffe59a', '#cfc6ff'];
  function effects(dt) {
    const c = c2; fx = fx.filter(p => (p.l -= dt / p.d) > 0); for (const p of fx) { p.v += 420 * dt; p.x += p.u * dt; p.y += p.v * dt; c.globalAlpha = Math.min(1, p.l * 1.6); c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * (.4 + .6 * p.l), 0, TAU); c.fill(); }
    for (let i = rings.length; i--;) { const r = rings[i]; if ((r.t += dt / .6) >= 1) { rings.splice(i, 1); continue; } const e = out(r.t); c.globalAlpha = (1 - r.t) * .9; c.strokeStyle = r.c; c.lineWidth = 3 * (1 - r.t) + .5; c.beginPath(); c.ellipse(r.x, r.y, r.w * (1 + e * .55), r.w * .3 * (1 + e * .9), 0, 0, TAU); c.stroke(); }
    words = words.filter(w => (w.t += dt / 1.05) < 1); for (const w of words) { const k = w.t < .22 ? back(w.t / .22) : 1; c.globalAlpha = 1 - clamp((w.t - .6) / .4); c.drawImage(w.e, w.x - w.w * k / 2, w.y - out(w.t) * 34 - w.h * k / 2, w.w * k, w.h * k); } c.globalAlpha = 1;
  }

  /* ---------- the clock ---------- */
  const wipe = (c) => { c.setTransform(c.k, 0, 0, c.k, 0, 0); c.clearRect(0, 0, 390, 844); };
  const size = (k) => { for (const c of [c1, c2]) { c.canvas.width = 390 * k; c.canvas.height = 844 * k; c.k = k; } };
  let ema = 14, detail = 0; const steady = (ms) => { if (ms > 100) return; ema = ema * .95 + ms * .05; if (ema > 21 && detail < 2) { detail++; ema = 14; size(detail === 1 ? 1.6 : 1.3); } };
  function loop(now) {
    raf = requestAnimationFrame(loop); const dt = Math.min(.034, last ? (now - last) / 1000 : .016); if (last && !busy) steady(now - last); last = now; tick(dt);
  }
  function tick(dt) { wipe(c1); wipe(c2); if (G) G.frame(dt); beat++; if (crew) crew.forEach((p, i) => { p.step(dt); draw1(p, i); }); effects(dt); }
  const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }, halt = () => { cancelAnimationFrame(raf); raf = 0; };
  const tween = (ms, fn, ease = io) => new Promise(done => { const t0 = performance.now(), id = tween.id; const f = () => { if (id !== tween.id) return; const k = clamp((performance.now() - t0) / ms); fn(ease(k), k); k < 1 ? requestAnimationFrame(f) : done(); }; f(); }); tween.id = 0;
  const wait = (ms) => new Promise(r => { const id = tween.id; setTimeout(() => id === tween.id && r(), ms); });

  /* ---------- score, hearts, hints ---------- */
  const show = (e, on) => { e.classList.toggle('on', on); };
  const bump = (n) => { big.textContent = n; big.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); };
  function chasing(game, score) { // the score to beat, always in sight
    const me = A.me(), ot = other(me), goal = A.best(game)[ot], done = score > goal;
    if (!chase.firstChild) { chase.innerHTML = `<img src="img/pal_${ot}.webp" alt=""><span></span><u><i></i></u>`; }
    chase.querySelector('span').textContent = done ? 'You’re ahead!' : goal ? goal - score + 1 + ' to pass ' + A.names()[ot] : 'Set the first score';
    chase.querySelector('i').style.transform = `scaleX(${goal ? clamp(score / (goal + 1)) : 0})`;
    if (done && !chase.classList.contains('won') && goal) { chase.classList.add('won'); A.snd('chime'); burst(195, 150, 34, SPARK, 260); say('In the lead!', 195, 214, 30, '#ffe59a'); }
  }
  const hint = (t) => { tip.textContent = t || ''; show(tip, !!t); };
  const crown = '<svg class="crown" width="22" height="18" viewBox="0 0 22 18" aria-hidden="true"><path d="M2 5.2L6.4 8.6L11 2L15.6 8.6L20 5.2L18.3 15.5H3.7Z" fill="#ffc83d" stroke="#e59a12" stroke-width="1.3"/></svg>';
  function finish(o) {
    G.over = true; hint(''); const b = A.best(o.game), me = A.me(), ot = other(me), lead = b[me] === b[ot] ? null : b[me] > b[ot] ? me : ot;
    card.innerHTML = `<h2></h2><p></p><div class="pair2">${['a', 'b'].map(p => `<div class="${lead === p ? 'lead' : ''}">${lead === p ? crown : ''}<img src="img/pal_${p}.webp" alt=""><b>${b[p]}</b><span></span></div>`).join('')}</div><button class="vi big" id="gagain">${o.again || 'Play again'}</button><button class="gs big" id="gdone">Done</button>`;
    card.querySelector('h2').textContent = o.title; card.querySelector('p').textContent = o.text; card.querySelectorAll('.pair2 span').forEach((s, i) => { s.textContent = nm('ab'[i]) + (o.unit ? ' · ' + o.unit : ''); });
    $('gagain').onclick = () => { show(card, false); A.snd('pop'); const g = G; start(o.game, g); }; $('gdone').onclick = close; show(card, true);
  }

  /* ================= Hoop Toss ================= */
  const TOPY = 304, HU = 62, HK = HU / 187; // one unit of glass on screen
  function hoop() {
    const me = A.me(), p = crew[0], S = { t: 0, score: 0, lives: 3, streak: 0, n: 0, phase: 0, state: 'hang', vy: 0, y: 176, ball: null, ripple: 0, tilt: 0, tv: 0, shrink: 1, bonus: null, hx: 195, hy: 540 };
    p.x = 195; p.y = TOPY; P.dangle(p); hearts(3); bump(0); chase.textContent = ''; chase.className = ''; chasing('hoop', 0);
    const speed = () => Math.min(5.2, 1.55 + S.n * .085), amp = () => Math.min(118, 74 + S.n * 3);
    const next = () => { S.state = 'back'; S.b0 = 0; S.n++; p.x = 195; p.y = -70; p.pivot = 0; P.dangle(p); S.shrink = Math.max(.66, 1 - Math.max(0, S.n - 9) * .012); if (S.n % 5 === 0) S.bonus = { ph: rnd(0, 6), a: 0, hit: false }; else S.bonus = null; };
    const miss = () => { S.lives--; S.streak = 0; hearts(S.lives); A.snd('miss'); if (S.lives <= 0) { S.state = 'end'; p.y = 1100; const old = A.best('hoop')[me]; A.save('hoop', S.score); setTimeout(() => G === S && finish({ game: 'hoop', title: S.score > old && old ? 'New best: ' + S.score : S.score + (S.score === 1 ? ' point' : ' points'), text: verdict('hoop', S.score) }), 420); } else next(); };
    S.tap = () => { if (S.state !== 'hang') return; hint(''); S.state = 'fall'; S.vy = 40; S.done = S.bdone = false; S.ball = { x: p.x, y: p.y - 116 * p.s, v: -60 }; P.fall(p); A.snd('whoosh'); };
    S.frame = (dt) => {
      S.t += dt; if (S.state !== 'end') S.phase += dt * speed(); S.hx = 195 + Math.sin(S.phase) * amp(); S.tv += (-190 * S.tilt - 9 * S.tv) * dt; S.tilt += S.tv * dt; S.ripple = Math.max(0, S.ripple - dt * 2.4);
      const k = HK * S.shrink * S.in, dip = Math.sin(S.ripple * 9) * S.ripple * 7, y = S.hy + dip, body = p.y - 56 * p.s; // where the middle of the mascot is
      const B = S.bonus; if (B) { B.a = Math.min(1, B.a + dt * 3); B.ph += dt * 2.3; B.x = 195 + Math.sin(B.ph) * 108; B.y = 664; }
      if (S.state === 'back') { S.b0 = Math.min(1, S.b0 + dt / .55); p.y = mix(-70, TOPY, out(S.b0)); if (S.b0 === 1) S.state = 'hang'; }
      if (S.state === 'hang' && S.n > 7) p.x = 195 + Math.sin(S.t * 1.3) * Math.min(46, (S.n - 7) * 5);
      if (S.state === 'fall') {
        S.vy += 1750 * dt; const was = body; p.y += S.vy * dt; if (S.push) p.x += S.push * dt; const now = p.y - 56 * p.s;
        if (!S.done && was < S.hy && now >= S.hy) {
          S.done = true; const d = p.x - S.hx, q = Math.abs(d) / S.shrink; S.push = 0;
          if (q < 34) { const clean = q < 13; S.streak = clean ? S.streak + 1 : 0; const pts = clean ? 1 + Math.min(4, S.streak) : 1; S.score += pts; bump(S.score); chasing('hoop', S.score); S.ripple = 1; S.tv += d * .06; ripple(S.hx, S.hy, 60 * S.shrink, clean ? '#ffe59a' : '#fff'); burst(S.hx, S.hy, clean ? 26 : 10, SPARK); say(clean ? (S.streak > 1 ? 'Swish ×' + S.streak : 'Swish!') : 'In!', S.hx, S.hy - 66, clean ? 30 : 24, clean ? '#ffe59a' : '#fff'); A.snd('note', 0, Math.min(7, S.streak)); if (clean) A.snd('note', 90, Math.min(7, S.streak + 2)); S.in_ = true; if (!clean) p.x = S.hx + clamp(d, -20, 20); }
          else if (q < 78) { S.in_ = false; S.vy = -430; S.push = Math.sign(d) * 150; S.tv += Math.sign(d) * 5; S.ripple = .7; A.snd('clink'); say('Clonk!', S.hx + Math.sign(d) * 30, S.hy - 60, 24); }
          else S.in_ = false;
        }
        if (B && !S.bdone && was < B.y && now >= B.y) { S.bdone = true; if (S.in_ && Math.abs(p.x - B.x) < 36) { B.hit = true; S.score += 5; bump(S.score); chasing('hoop', S.score); ripple(B.x, B.y, 60, '#ff9ccb'); burst(B.x, B.y, 36, ['#ff9ccb', '#fff', '#ffe59a'], 240); say('Double! +5', B.x, B.y - 50, 30, '#ffc1e0'); A.snd('chime'); } }
        if (p.y > 800) { S.push = 0; if (S.in_) { burst(p.x, 780, 8, ['#fff'], 120); next(); } else { say('Missed', clamp(p.x, 70, 320), 740, 22); miss(); } }
      }
      if (S.ball) { S.ball.v -= 260 * dt; S.ball.y += S.ball.v * dt; balloon(c1, S.ball.x, S.ball.y, Math.sin(S.t * 3) * 6); if (S.ball.y < -30) S.ball = null; }
      if (S.state === 'hang' || S.state === 'back') { const s = Math.sin(S.t * 2) * 5; balloon(c1, p.x, p.y - 112 * p.s, s); }
      // the far half of a hoop goes behind the mascot and the near half in front, so it really passes through
      const half = (c, n, x, y0, kk, rot, front, a) => { c.save(); c.beginPath(); c.translate(x, y0); c.rotate(rot); c.rect(-90, front ? 0 : -60, 180, 60); c.clip(); c.setTransform(c.k, 0, 0, c.k, 0, 0); sprite(c, n, x, y0, kk, rot, a); c.restore(); };
      const below = S.done && p.y - 56 * p.s > S.hy + 26, rot = S.tilt * .05;
      half(c1, 'hoopv', S.hx, y, k, rot, false, 1); half(S.state === 'fall' && S.done && !S.in_ && !below ? c1 : c2, 'hoopv', S.hx, y, k, rot, true, .97);
      if (B) { half(c1, 'hoopp', B.x, B.y, HK * .94 * back(B.a), 0, false, B.a); half(c2, 'hoopp', B.x, B.y, HK * .94 * back(B.a), 0, true, B.a); }
    };
    S.in = 1; return S;
  }
  const verdict = (g, s) => { const b = A.best(g), me = A.me(), ot = other(me), n = A.names()[ot]; return b[me] > b[ot] ? 'You’re ahead by ' + (b[me] - b[ot]) + '. ' + n + ' will hear about this.' : b[me] === b[ot] ? 'Dead level with ' + n + '. Awkward.' : n + ' is still ahead by ' + (b[ot] - b[me]) + '.'; };
  function hearts(n) { lives.innerHTML = [0, 1, 2].map(i => `<img src="img/p-heart.webp" alt="" class="${i < n ? '' : 'off'}">`).join(''); lives.setAttribute('aria-label', n + ' tries left'); }

  let glowPic = null;
  const glow = (c, x, y, r, a) => { if (!glowPic) { glowPic = document.createElement('canvas'); glowPic.width = glowPic.height = 256; const g = glowPic.getContext('2d'), q = g.createRadialGradient(128, 128, 4, 128, 128, 128); q.addColorStop(0, 'rgba(190,170,255,1)'); q.addColorStop(1, 'rgba(190,170,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); } c.globalAlpha = a; c.drawImage(glowPic, x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };

  /* ================= Stack Up ================= */
  const STEP = 28.4;
  function stack() {
    const me = A.me(), p = crew[0], S = { t: 0, score: 0, run: 0, list: [{ x: 195, w: 168, c: 'v', d: 0 }], cam: 0, bits: [], m: null, jump: null, shake: 0 };
    lives.textContent = ''; bump(0); chase.textContent = ''; chase.className = ''; chasing('stack', 0); const BASE = 690;
    const yOf = (i) => BASE - i * STEP + S.cam, top = () => S.list[S.list.length - 1], stand = (i) => yOf(i) - STEP * .5 - 5;
    const spawn = () => { const n = S.list.length, dir = n % 2 ? 1 : -1; S.m = { x: 195 - dir * 250, v: dir * Math.min(345, 150 + n * 7), w: top().w, c: n % 2 ? 'p' : 'v', drop: 0 }; S.jump = { t: -.12, x: p.x, y: p.y }; };
    p.x = 195; p.y = stand(0); P.stand(p); spawn();
    S.tap = () => {
      const m = S.m; if (!m || m.drop || S.over || S.dead || Math.abs(m.x - 195) > 185) return; hint(''); m.drop = .001; };
    const placed = () => {
      const m = S.m, T = top(), d = m.x - T.x, w = m.w - Math.abs(d), i = S.list.length; S.m = null;
      if (w < 9) { S.dead = true; S.bits.push({ x: m.x, y: yOf(i), w: m.w, c: m.c, u: Math.sign(d) * 50, v: 40, r: 0, s: Math.sign(d) * 1.8 }); S.fell = true; P.fall(p); S.pv = -260; A.snd('thud'); const old = A.best('stack')[me]; A.save('stack', S.score); setTimeout(() => G === S && finish({ game: 'stack', title: S.score > old && old ? 'New best: ' + S.score : S.score + (S.score === 1 ? ' point' : ' points'), text: verdict('stack', S.score) }), 1000); return; }
      if (Math.abs(d) <= 5) { S.run++; const grow = S.run >= 3 ? 10 : 0; S.list.push({ x: T.x, w: Math.min(168, m.w + grow), c: m.c, d: 1 }); S.score += 2; ripple(T.x, yOf(i), m.w / 2, '#ffe59a'); burst(T.x, yOf(i), 18, SPARK); say(S.run > 1 ? 'Perfect ×' + S.run : 'Perfect!', T.x, yOf(i) - 84, 28, '#ffe59a'); A.snd('note', 0, Math.min(7, S.run)); A.snd('note', 80, Math.min(7, S.run + 2)); }
      else { S.run = 0; const x = T.x + d / 2, side = Math.sign(d); S.list.push({ x, w, c: m.c, d: 1 }); S.bits.push({ x: x + side * (w + Math.abs(d)) / 2, y: yOf(i), w: Math.abs(d), c: m.c, u: side * 70, v: -30, r: 0, s: side * 3 }); S.score += 1; A.snd('clink'); }
      bump(S.score); chasing('stack', S.score); spawn();
    };
    S.frame = (dt) => {
      S.t += dt; const want = Math.max(0, (S.list.length - 7) * STEP); S.cam += (want - S.cam) * Math.min(1, dt * 5); const c = c1; stars(c, S.t, S.cam);
      glow(c, top().x, yOf(S.list.length) + 30, 240, .4);
      S.list.forEach((q, i) => { const y = yOf(i); if (y > 890) return; q.d = Math.max(0, q.d - dt * 4); const s = Math.sin(q.d * 9) * q.d * 3; slab(c, q.c, q.x, y + s, q.w); });
      const m = S.m; if (m) {
        const i = S.list.length; if (!m.drop) { m.x += m.v * dt; if ((m.x > 315 && m.v > 0) || (m.x < 75 && m.v < 0)) m.v *= -1; }
        else { m.drop += dt / .09; } const y = yOf(i) - 17 * (1 - Math.min(1, m.drop)); slab(c, m.c, m.x, y, m.w); const sy = y - STEP * .5 - 5;
        const j = S.jump; if (j) { j.t += dt / .42; if (j.t > 0) { const u = clamp(j.t), tx = m.x; if (!j.up) { j.up = true; P.fall(p); } p.x = mix(j.x, tx, u); p.y = mix(j.y, sy, u) - Math.sin(u * Math.PI) * 46; if (u === 1) { S.jump = null; P.ride(p); } } else { j.y = p.y = stand(i - 1); } } else { p.x = m.x; p.y = sy; }
        if (m.drop >= 1) { if (S.jump) { S.jump = null; P.ride(p); } placed(); if (!S.dead) { p.x = clamp(p.x, top().x - top().w / 2 + 6, top().x + top().w / 2 - 6); if (S.jump) S.jump.x = p.x; } }
      }
      if (S.fell) { S.pv += 1500 * dt; p.y += S.pv * dt; }
      S.bits = S.bits.filter(b => b.y < 940); for (const b of S.bits) { b.v += 1500 * dt; b.x += b.u * dt; b.y += b.v * dt; b.r += b.s * dt; slab(c, b.c, b.x, b.y, b.w, b.r); }
    };
    return S;
  }
  const SKY = Array.from({ length: 32 }, () => ({ x: rnd(0, 390), y: rnd(0, 844), r: rnd(.6, 2), f: rnd(0, 6), z: rnd(.08, .3) }));
  const stars = (c, t, cam) => { c.fillStyle = '#fff'; for (const s of SKY) { if (detail && s.r < 1.2) continue; c.globalAlpha = .25 + .45 * Math.abs(Math.sin(t * .9 + s.f)); c.beginPath(); c.arc(s.x, (s.y + cam * s.z) % 844, s.r, 0, TAU); c.fill(); } c.globalAlpha = 1; };

  /* ================= Wobble Tower: one phone, turn by turn ================= */
  const WK = .36, WU = 187 * WK;
  const KIND = { disc: { w: 1.5 * WU, h: .46 * WU }, ring: { w: 1.3 * WU, h: .5 * WU }, tall: { w: 1.08 * WU, h: .94 * WU }, peb: { w: .92 * WU, h: .74 * WU }, slab: { w: 132, h: STEP } };
  const piece = (c, q, x, y, rot, a) => (q.k === 'slab' ? slab(c, q.c, x, y, 140, rot, a) : sprite(c, q.k + q.c, x, y, WK, rot, a));
  function wobble(prev) {
    const first = prev && prev.next ? prev.next : A.me(), S = { t: 0, turn: first, list: [{ k: 'slab', c: 'v', x: 0 }], cam: 0, lean: 0, lv: 0, ph: rnd(0, 6), hold: null, free: [], state: 'wait', bad: 0, n: 0, shake: 0, amp: 1, rate: 0, risk: 0, shown: -1 }, who = { a: crew[0], b: crew[1] }, HOME = { a: [46, 1], b: [344, -1] }, BASE = 700;
    lives.textContent = ''; chase.textContent = ''; chase.className = ''; big.textContent = '';
    /* up: 0 sitting on the cloud, 1 out with the balloon. fear and cheer rise and fall smoothly */
    const M = { a: { up: 0, fear: 0, cheer: 0, sad: 0, hop: 0, land: 0, bob: 0 }, b: { up: 0, fear: 0, cheer: 0, sad: 0, hop: 0, land: 0, bob: 0 } }, LEDGE = 566, near = (v, to, dt, s) => v + (to - v) * (1 - Math.exp(-dt * s));
    for (const w of ['a', 'b']) { const m = M[w], d = HOME[w][1]; pose(who[w], (t, W) => {
      const u = m.up, h = clamp((u - .02) / .2), f = m.fear * (1 - h), j = m.cheer, sd = m.sad * (1 - h), s = Math.sin(t * 2.4), hop = Math.abs(Math.sin(t * 5.2)) * j;
      // hands go from resting, to the string, and to the mouth when it gets scary
      const X = mix(mix(mix(58, 34, f), 47, sd), 60, j), Y = mix(mix(mix(-34, -47, f), -15, sd), -86, j);
      Object.assign(W, { lx: -mix(X, 15, h), rx: mix(X, 15, h), ly: mix(Y, -114, h), ry: mix(Y, -114, h), flx: mix(-19, -15 - s * 3, h), frx: mix(19, 15 - s * 3, h), fly: mix(-7, 1 + s * 2, h), fry: mix(-7, 1 - s * 2, h), bob: hop * 15, sq: mix(Math.sin(t * 2.6) * .018 + m.land * .2 + f * .05 + sd * .12, -.04, h) - hop * .04, rot: mix(Math.sin(t * 15) * 1.6 * f + Math.sin(t * 5.2) * 4 * j + Math.sin(t * 1.8) * 3 * sd, m.tip || 0, h), turn: mix(d * .8, 0, Math.max(h, j)), up: mix(mix(.4, .8, f), S.state === 'carry' ? -.7 : -1.3, h) - sd * 1.6, laugh: j > .5 ? 1 : 0, happy: j > .5 ? 1 : 0 });
    }); }
    const make = () => ({ k: ['disc', 'disc', 'ring', 'slab', 'tall', 'peb'][Math.random() * (S.n < 3 ? 4 : 6) | 0], c: S.turn === 'a' ? 'v' : 'p' });
    const heights = () => { let h = -KIND[S.list[0].k].h / 2; return S.list.map(q => { const y = h + KIND[q.k].h / 2; h += KIND[q.k].h; return y; }).concat(h); };
    /* the tower bends like a reed: the higher a piece is, the further it swings */
    const at = (h, H) => { const u = H > 60 ? h / H : 0; return { dx: S.lean * h * (.35 + .65 * u), r: S.lean * (.35 + 1.1 * u) }; };
    const turn = () => { S.state = 'carry'; S.c0 = 0; S.hold = make(); S.side = S.turn === 'a' ? -1 : 1; S.born = 0; S.amp = 1; S.rate = 0; S.ph = S.side < 0 ? -Math.PI / 2 : Math.PI / 2; chase.innerHTML = ''; chase.className = 'turn ' + S.turn; chase.append(Object.assign(new Image(), { src: 'img/pal_' + S.turn + '.webp', alt: '' }), el('span', '', S.turn === A.me() ? 'Your turn' : A.names()[S.turn] + '’s turn')); chase.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' }); };
    const topY = () => { const h = heights(); return BASE - h[h.length - 1] + S.cam; };
    S.tap = () => { if (S.state !== 'carry' || M[S.turn].up < 1) return; hint(''); S.state = 'drop'; S.hold.y = S.hy; S.hold.v = 60; S.hold.x = S.hx; M[S.turn].kick = 1; A.snd('whoosh'); };
    const topple = (from, dir) => {
      S.state = 'down'; S.shake = 1; A.snd('thud'); A.snd('rattle', 120); const hs = heights(), H = hs[hs.length - 1]; S.list.splice(from).forEach((q, i) => { const h = hs[from + i], b = at(h, H); S.free.push({ ...q, sx: 195 + q.x + b.dx, sy: BASE - h + S.cam, r: b.r, u: dir * (50 + h * .55 + rnd(0, 40)), v: -rnd(20, 90), s: dir * rnd(1.2, 3.4) }); });
      const lose = S.turn, win = other(lose); S.next = lose; A.save('wobble', win); S.win = win; const tall = S.n; burst(HOME[win][0], 520, 24, SPARK);
      setTimeout(() => G === S && finish({ game: 'wobble', title: (win === A.me() ? 'You win' : A.names()[win] + ' wins') + ' this one', text: (lose === A.me() ? 'You' : A.names()[lose]) + ' knocked it over at ' + tall + (tall === 1 ? ' piece.' : ' pieces.') + ' Loser starts.', unit: 'wins', again: 'Rematch' }), 1350);
    };
    const land = () => {
      const q = S.hold, hs = heights(), H = hs[hs.length - 1], b = at(H, H), T = S.list[S.list.length - 1]; q.x = q.x - 195 - b.dx; const d = q.x - T.x, lim = (KIND[T.k].w + KIND[q.k].w) / 2; S.hold = null; S.n++;
      if (Math.abs(d) > lim) { S.free.push({ ...q, sx: 195 + q.x + b.dx, sy: S.py, r: 0, u: Math.sign(d) * 40, v: 260, s: Math.sign(d) * 2 }); S.list.push(q); S.list.pop(); topple(S.list.length, Math.sign(d)); return; }
      S.list.push(q); bump(S.n); S.lv += clamp(d / 60, -1, 1) * .2 + rnd(-.03, .03); A.snd('clink'); if (Math.abs(d) < 6) { say('Steady!', 195, S.py - 70, 28, '#ffe59a'); ripple(195 + q.x + b.dx, S.py, 60, '#ffe59a'); A.snd('note', 0, 5); burst(195 + q.x, S.py, 14, SPARK); S.lv *= .3; S.lean *= .6; }
      S.state = 'settle'; S.st = 0;
    };
    S.frame = (dt) => {
      S.t += dt; const c = c1, hs = heights(), H = hs[hs.length - 1], want = Math.max(0, H - 235); S.cam += (want - S.cam) * Math.min(1, dt * 4); stars(c, S.t, S.cam); S.shake = Math.max(0, S.shake - dt * 2); const sx = Math.sin(S.t * 70) * S.shake * 7; c.save(); c.translate(sx, 0);
      // which joint is closest to giving way?
      let worst = 0, wj = 1; if (S.state !== 'down') { let m = 0, mx = 0; for (let i = S.list.length - 1; i > 0; i--) { const q = S.list[i], b = S.list[i - 1], mass = KIND[q.k].w * KIND[q.k].h; m += mass; mx += mass * (q.x + at(hs[i], H).dx); const lo = Math.max(q.x - KIND[q.k].w / 2, b.x - KIND[b.k].w / 2), hi = Math.min(q.x + KIND[q.k].w / 2, b.x + KIND[b.k].w / 2), off = at(hs[i] - KIND[q.k].h / 2, H).dx, r = (mx / m - off - (lo + hi) / 2) / Math.max(4, (hi - lo) / 2); if (Math.abs(r) > Math.abs(worst)) { worst = r; wj = i; } } }
      const tall = clamp((H - 60) / 300), eq = Math.sign(worst) * Math.min(1.2, worst * worst) * (.03 + .07 * tall), k = 26 - 12 * tall; S.lv += (-(S.lean - eq) * k - S.lv * (1.5 - .5 * tall)) * dt; if (S.state !== 'down') S.lean += S.lv * dt; S.lean = clamp(S.lean, -.3, .3);
      S.bad = Math.abs(worst) > 1 ? S.bad + dt : 0; if (S.bad > .1 && S.state !== 'down') topple(wj, Math.sign(worst));
      S.risk = near(S.risk, S.state === 'down' ? 0 : clamp((Math.abs(worst) - .5) / .5), dt, 4); const shown = Math.round(S.risk * 8) / 8; if (shown !== S.shown) { S.shown = shown; root.style.setProperty('--risk', shown); }
      glow(c, 195, 520, 260, .34);
      S.list.forEach((q, i) => { const b = at(hs[i], H), y = BASE - hs[i] + S.cam; if (y < 900) piece(c, q, 195 + q.x + b.dx, y, b.r); });
      const goal = Math.min(330, topY() - 150); S.goal = S.goal === undefined ? goal : near(S.goal, goal, dt, 3);
      // the swing eases in, and glides to a stop after letting go
      S.rate = near(S.rate, S.state === 'carry' && M[S.turn].up === 1 ? Math.min(2.5, 1.35 + S.n * .06) : 0, dt, S.state === 'carry' ? 5 : 3.2); S.ph += S.rate * dt;
      for (const w of ['a', 'b']) {
        const m = M[w], p = who[w], out1 = w === S.turn && (S.state === 'carry' || S.state === 'drop' || (S.state === 'settle' && S.st < .5)), was = m.up; m.up = clamp(m.up + (out1 ? dt / 1.15 : -dt / 1.1));
        m.fear = near(m.fear, w !== S.turn ? S.risk : 0, dt, 5); m.cheer = near(m.cheer, S.win === w ? 1 : 0, dt, 5); m.sad = near(m.sad, S.win && S.win !== w ? 1 : 0, dt, 4); if (was > 0 && m.up === 0) m.land = 1; m.land = Math.max(0, m.land - dt * 3.2);
        m.v = (m.v || 0) + (-120 * m.bob - 9 * (m.v || 0)) * dt; if (m.kick) { m.v = -150; m.kick = 0; } m.bob += m.v * dt; // a little bounce when the weight leaves
        const cloud = Math.sin(S.t * 1.6 + (w === 'a' ? 0 : 2)) * 2.5, e = m.up * m.up * m.up * (m.up * (m.up * 6 - 15) + 10); if (w === S.turn) m.far = 195 + Math.sin(S.ph) * 104; const fx1 = m.far === undefined ? HOME[w][0] : m.far;
        const nx = mix(HOME[w][0], fx1, e), ny = mix(LEDGE + cloud, S.goal, e) + m.bob * e; m.tip = near(m.tip || 0, clamp((nx - p.x) / Math.max(dt, .001) * -.035, -9, 9), dt, 8); p.x = nx; p.y = ny;
        puff(c, HOME[w][0], LEDGE + 3 + cloud + m.land * 4); const air = clamp((m.up - .02) / .2); if (air > 0) balloon(c, p.x - Math.sin(m.tip * .0175) * -112 * p.s, p.y - 112 * p.s, -m.tip * .9 + Math.sin(S.t * 2) * 3, back(air));
      }
      if (S.state === 'carry') { const p = who[S.turn], m = M[S.turn]; S.born = clamp((m.up - .25) / .45); S.hx = p.x; S.hy = p.y + KIND[S.hold.k].h / 2 + 8; if (S.born > 0) { const z = back(S.born); c2.save(); c2.translate(p.x, S.hy - 14); c2.scale(z, z); piece(c2, S.hold, 0, 14, m.tip * .008, clamp(S.born * 2)); c2.restore(); } const g1 = clamp((m.up - .85) / .15) * .28; if (g1 > 0) { c.globalAlpha = g1; c.fillStyle = '#fff'; for (let yy = S.hy + 34; yy < topY() - 6; yy += 13) { c.beginPath(); c.arc(p.x, yy, 1.5, 0, TAU); c.fill(); } c.globalAlpha = 1; } }
      if (S.state === 'drop') { const q = S.hold; q.v += 1500 * dt; q.y += q.v * dt; const y = topY() - KIND[q.k].h / 2; S.py = y; if (q.y >= y) land(); else piece(c, q, q.x, q.y, 0); }
      if (S.state === 'settle') { S.st += dt; if (S.st > .8 && S.bad === 0) { S.turn = other(S.turn); turn(); } }
      S.free = S.free.filter(q => q.sy < 960); for (const q of S.free) { q.v += 1250 * dt; q.sx += q.u * dt; q.sy += q.v * dt; q.r += q.s * dt; piece(c, q, q.sx, q.sy, q.r); }
      c.restore();
    };
    who.a.x = HOME.a[0]; who.b.x = HOME.b[0]; who.a.y = who.b.y = LEDGE; turn(); return S;
  }
  const puff = (c, x, y) => { c.fillStyle = 'rgba(255,255,255,.92)'; for (const [dx, dy, r] of [[-19, 3, 11], [-4, 0, 15], [13, 2, 12], [24, 6, 8]]) { c.beginPath(); c.arc(x + dx, y + dy, r, 0, TAU); c.fill(); } };

  /* ---------- starting, picking, leaving ---------- */
  const cast = (who, s) => { sv.textContent = ''; crew = who.map(w => actor(w, s)); };
  const HINT = { hoop: 'Tap to let go', stack: 'Tap to drop the slab', wobble: 'Tap to drop. Don’t topple it!' };
  function start(game, prev) {
    fx = []; words = []; rings.length = 0; root.style.setProperty('--risk', 0); root.dataset.game = game; cast(game === 'wobble' ? ['a', 'b'] : [A.me()], game === 'hoop' ? .44 : .36);
    G = game === 'hoop' ? hoop() : game === 'stack' ? stack() : wobble(prev); show(hud, true); hint(HINT[game]);
  }

  /* the shape itself flies into the game: its canvas moves in, turns, and becomes the first piece of glass */
  function take(i, box) {
    const s = A.glass().list[i], cv = s.cv; moved = { s, cv, home: cv.parentNode, before: cv.nextSibling, css: cv.style.cssText }; const [x, y, w, h, z] = box;
    cv.style.cssText = `position:absolute;left:${x - w * z / 2}px;top:${y - h * z / 2}px;right:auto;width:${w * z}px;height:${h * z}px;transform:scale(${1 / z});transform-origin:50% 50%;z-index:2`; inn.append(cv); s.boost = 7; s.q = i ? 1.5 : 1.8; A.glass().only = s; if (A.glass().calm() || s.dead || A.glass().slow) cv.style.opacity = 0; return s;
  }
  function give() { if (!moved) return; const { s, cv, home, before, css } = moved; s.m = 0; s.q = 0; cv.style.cssText = css; cv.style.opacity = ''; home.insertBefore(cv, before); s.b = .7; s.bv = -3; moved = null; }
  const rest = (on) => { const g = A.glass(); g.covered = on; if (!on) g.only = null; for (const n of ['reveal', 'nav']) $(n).style.visibility = on ? 'hidden' : ''; }; // nothing behind the game needs drawing
  const page = (on) => { $('nav').classList.toggle('away', !on); const list = [...document.querySelectorAll('#reveal>h1,#reveal .hero>.sh,#go,#sums>*,#reveal>button,#together' + (A.glass().slow || A.glass().list[0].dead ? ',#still0' : ''))]; list.forEach((e, i) => { e.getAnimations().filter(a => a.id === 'game').forEach(a => a.cancel()); const y = e.tagName === 'H1' || e.parentNode.id === 'reveal' && e.tagName === 'BUTTON' ? -26 : 34, k = on ? [{ opacity: 0, translate: '0 ' + y + 'px' }, { opacity: 1, translate: '0 0' }] : [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 ' + y + 'px' }]; const a = e.animate(k, { duration: on ? 560 : 420, delay: on ? 120 + i * 35 : i * 22, easing: EASE, fill: 'both' }); a.id = 'game'; if (on) a.onfinish = () => a.cancel(); }); };

  async function toHoop() {
    busy = true; root.hidden = false; root.className = 'light'; bg.style.cssText = ''; page(false); A.snd('lift'); G = null; crew = null; run();
    const s = take(0, [195, 246, 310, 200, 1]), z = HU / (100 / (1.24 * 1.035)); root.classList.add('in1');
    // two hoops turn towards each other and become one
    await tween(1150, (e, k) => { s.m = clamp(io(clamp(k / .82))); const m = io(clamp((k - .16) / .84)); s.cv.style.transform = `translate(0,${m * 294}px) scale(${1 + (z - 1) * m + Math.sin(k * Math.PI) * .1})`; }, (k) => k);
    A.snd('chime'); start('hoop'); const S = G, p = crew[0], fr = S.frame; hint(''); show(hud, false); ripple(195, 540, 66, '#fff'); burst(195, 540, 22, SPARK); S.phase = 0;
    p.y = -90; let u = 0; S.state = 'enter'; S.frame = (dt) => { u = Math.min(1, u + dt / .8); p.y = mix(-90, TOPY, out(u)); S.phase = 0; const st = S.state; S.state = 'back'; S.b0 = -9; fr(dt); S.state = st; p.y = mix(-90, TOPY, out(u)); if (u === 1) { S.frame = fr; S.state = 'hang'; } };
    tick(0); s.cv.style.opacity = 0; rest(true); await wait(520); show(hud, true); hint(HINT.hoop); await wait(300); busy = false;
  }

  /* the Together card opens to fill the screen, the rod stands up, and its glass splits into two little towers */
  const PICK = [['stack', 'Stack Up', 356, [['slab', 'v', 0], ['slab', 'p', 0], ['slab', 'v', 0], ['slab', 'p', 0]]], ['wobble', 'Wobble Tower', 662, [['slab', 'v', 0], ['disc', 'p', 6], ['tall', 'v', -5], ['ring', 'p', 7]]]];
  async function toPick() {
    busy = true; root.hidden = false; root.className = 'dark'; delete root.dataset.game; G = null; crew = null; page(false); const t = $('together'); t.getAnimations().filter(a => a.id === 'game').forEach(a => a.cancel()); A.snd('lift'); run();
    const st = inn.offsetTop, H = root.offsetHeight; bg.animate([{ clipPath: `inset(${528 + st}px 20px ${H - 722 - st}px 20px round 32px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 760, easing: EASE, fill: 'both' });
    const s = take(1, [290, 592, 160, 132, 2]), D = { t: 0, a: 0, glow: 0 }; root.classList.add('in1');
    await tween(1060, (e, k) => { s.m = io(clamp((k - .05) / .85)); const m = io(clamp(k / .9)); s.cv.style.transform = `translate(${-95 * m}px,${-200 * m - Math.sin(m * Math.PI) * 26}px) scale(${mix(.5, .98, m)})`; }, (k) => k);
    // gather, then burst into the pieces of both games
    const parts = PICK.flatMap(([id, , base, list], g) => { let h = 0; return list.map(([k, c, dx], i) => { const kh = KIND[k].h, y = base - h - kh / 2; h += kh; return { k, c, id, g, i, x: 195 + dx, y, x0: 195, y0: 392 + rnd(-40, 40), t: -(i * .09 + g * .05), r: rnd(-2.4, 2.4) }; }); }); D.parts = parts;
    D.frame = (dt) => {
      D.t += dt; stars(c1, D.t, 0); D.glow = Math.max(0, D.glow - dt * 2); if (D.glow) { const g = c1.createRadialGradient(195, 392, 4, 195, 392, 190); g.addColorStop(0, `rgba(255,255,255,${D.glow})`); g.addColorStop(.4, `rgba(255,190,232,${D.glow * .5})`); g.addColorStop(1, 'rgba(255,190,232,0)'); c1.fillStyle = g; c1.fillRect(0, 150, 390, 480); }
      for (const q of parts) { q.t += dt / .62; const u = clamp(q.t); if (u <= 0) continue; const e = q.fly ? 0 : out(u), x = mix(q.x0, q.x, e), y = mix(q.y0, q.y, e) - Math.sin(e * Math.PI) * 26, wob = q.g ? Math.sin(D.t * 2.1) * .05 * (q.i + .4) * clamp(D.t - 1) : 0; if (u === 1 && !q.hit) { q.hit = true; A.snd('clink', 0); } c1.save(); c1.translate(x + wob * 60, y); c1.scale(q.gone === undefined ? 1 : q.gone, q.gone === undefined ? 1 : q.gone); piece(c1, q, 0, 0, q.r * (1 - e) + wob, q.gone === undefined ? 1 : q.gone); c1.restore(); }
    };
    D.glow = 1; G = D; burst(195, 392, 40, SPARK, 300); s.cv.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.25 .7' }], { duration: 190, fill: 'both', easing: 'ease-in' }).id = 'game';
    const box = $('gpick'); box.textContent = ''; PICK.forEach(([id, name, base]) => { const b = el('button', 'pick1', name); b.style.top = base - 190 + 'px'; b.onclick = () => !busy && choose(id, D); box.append(b); });
    await wait(260); show(box, true); await wait(620); rest(true); busy = false;
  }
  async function choose(id, D) {
    busy = true; A.snd('pop'); show($('gpick'), false); const go = D.parts.filter(q => q.id === id), no = D.parts.filter(q => q.id !== id);
    const at = go.map(q => [q.x, q.y]); await tween(520, (e) => { no.forEach(q => { q.gone = 1 - e; }); go.forEach((q, i) => { q.x = mix(at[i][0], 195, e); q.y = mix(at[i][1], 690 - i * 6, e) + 0; q.gone = i ? 1 - clamp(e * 1.6 - .6) : 1; }); });
    start(id); const S = G; ripple(195, 690, 84, '#fff'); A.snd('clink'); for (const p of crew) { p.box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); } if (S) await wait(200); busy = false;
  }
  function close() {
    tween.id++; busy = false; G = null; hint(''); [hud, card, $('gpick')].forEach(e => show(e, false)); A.snd('pop'); if (moved) moved.cv.getAnimations().forEach(a => a.id === 'game' && a.cancel()); root.classList.remove('in1');
    rest(false); const o = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease' }); give(); page(true); o.onfinish = () => { root.hidden = true; root.className = ''; bg.getAnimations().forEach(a => a.cancel()); sv.textContent = ''; crew = null; halt(); if (A.closed) A.closed(); };
  }

  /* ---------- hold a shape for two seconds ---------- */
  function arm(i, openIt) {
    const cv = A.glass().list[i].cv; let t0 = 0, f = 0, from = null; const stop = () => { if (!t0) return; t0 = 0; cancelAnimationFrame(f); cv.style.scale = A.glass().list[i].still.style.scale = ''; };
    const step = () => { if (!t0) return; const t = performance.now() - t0, k = clamp((t - 220) / (HOLD - 220)), s = A.glass().list[i]; s.boost = Math.max(s.boost, k * 9); cv.style.scale = s.still.style.scale = String(1 - .06 * Math.sin(Math.min(1, k * 2) * Math.PI / 2) + .13 * k * k); if (t >= HOLD) { stop(); s.held = false; return openIt(); } f = requestAnimationFrame(step); };
    cv.addEventListener('pointerdown', (e) => { if (!root.hidden || busy) return; from = [e.clientX, e.clientY]; t0 = performance.now(); step(); });
    cv.addEventListener('pointermove', (e) => { if (t0 && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 14) stop(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, stop); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ---------- scoreboard ---------- */
  function board() {
    const box = $('board'), me = A.me(), icon = { hoop: 'g-hoopv', stack: 'g-slabp', wobble: 'g-ringp' }, NAME = { hoop: 'Hoop Toss', stack: 'Stack Up', wobble: 'Wobble Tower' }, lead = (b) => (b.a === b.b ? '' : b.a > b.b ? 'a' : 'b');
    box.innerHTML = '<div class="bar"><h2>Scoreboard</h2><button class="gs x" aria-label="Close"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3L13 13M13 3L3 13"/></svg></button></div><p class="wk"></p>'; box.querySelector('.wk').textContent = A.note();
    const who = (p, big1) => `<div class="w1 ${big1 ? 'lead' : ''}">${big1 ? crown : ''}<img src="img/pal_${p}.webp" alt=""></div>`, tot = ['hoop', 'stack', 'wobble'].map(g => lead(A.best(g))), sum = { a: tot.filter(x => x === 'a').length, b: tot.filter(x => x === 'b').length }, L = lead(sum);
    const head = el('div', 'vs'); head.innerHTML = who('a', L === 'a') + '<div class="mid"><b></b><span></span></div>' + who('b', L === 'b'); head.querySelector('b').textContent = sum.a + ' – ' + sum.b; head.querySelector('span').textContent = !L ? 'All square' : L === me ? 'You lead' : A.names()[L] + ' leads'; box.append(head);
    for (const g in NAME) { const b = A.best(g), l = lead(b), r = el('div', 'srow'); r.innerHTML = `<b class="${l === 'a' ? 'win' : ''}">${b.a}</b><div><img src="img/${icon[g]}.webp" alt=""><span></span></div><b class="${l === 'b' ? 'win' : ''}">${b.b}</b>`; r.querySelector('span').textContent = NAME[g] + (g === 'wobble' ? ' wins' : ''); box.append(r); }
    const w = A.weeks(), f = el('div', 'weeks', 'Weeks won: ' + nm('a') + ' ' + w.a + ', ' + nm('b') + ' ' + w.b); box.append(f); box.querySelector('.x').onclick = () => A.sheet(null); A.sheet('board');
  }

  return {
    setup(o) { A = o; build(); arm(0, toHoop); arm(1, toPick); $('scores').onclick = board; },
    board, close, on: () => !!root && !root.hidden, _: { tick, halt, start: (g) => { root.hidden = false; root.className = g === 'hoop' ? 'light in1' : 'dark in1'; start(g); }, toHoop, toPick, get G() { return G; }, get crew() { return crew; }, get busy() { return busy; }, choose: (id) => choose(id, G) }
  };
})();
