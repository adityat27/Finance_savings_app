/* Pearlbox extras: seasons, the mascots' place in them (they are drawn in pals.js), sounds, daily ticks, special days, notes and opening it together.
   Loaded before app.js, which hands over what it needs through X.attach(). */
const X = (() => {
  'use strict';
  let PB = null, D = null;
  const $ = (id) => document.getElementById(id), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), pad = (n) => String(n).padStart(2, '0');
  const pic = (n, w) => { const i = new Image(); i.src = 'img/' + n + '.webp'; i.alt = ''; i.draggable = false; if (w) i.style.width = w + 'px'; return i; };
  const SKIN = { valentine: 'heart', ganesh: 'modak', diwali: 'diya', christmas: 'snow' };
  const FIXED = [['Valentine’s week', '7 to 14 February', 'heart'], ['Ganesh Chaturthi', '4 to 14 September', 'modak'], ['Diwali', '27 to 31 October', 'diya'], ['Christmas', '20 to 26 December', 'snow']];
  const NAMES = { gold: 'Gold', heart: 'Heart', star: 'Star', moon: 'Moon' };
  const self = { skins: ['gold', 'heart', 'star', 'moon', 'modak', 'diya', 'snow'], season: null, force: null, sound: false };
  self.attach = (o) => { PB = o; self.sound = PB.store.get('sfx') === true; $('pals').onclick = palsTap; $('pals').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); palsTap(e); } }; $('idol').onclick = () => self.darshan(); $('notes-b').onclick = openNotes; $('note-in').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); }; };
  const btn = (text, cls, fn) => { const b = PB.el('button', { className: cls, textContent: text }); b.onclick = fn; return b; };
  const flip = (text, on, fn) => { const r = PB.el('button', { className: 'row' }, PB.el('span', { textContent: text }), PB.el('span', { className: 'sw' })); r.setAttribute('role', 'switch'); r.setAttribute('aria-checked', String(on)); r.onclick = () => r.setAttribute('aria-checked', String(fn())); return r; };

  /* ---------- days. The box runs on India time, like the Sheet ---------- */
  const today = () => new Date(PB.nowIsh() + 198e5).toISOString().slice(0, 10), monthLen = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const nth = (d) => d + (d > 3 && d < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][d % 10] || 'th'), when = (x) => (x.monthly ? 'Every month on the ' + nth(x.d) : x.d + ' ' + MONTH[x.m]);
  /* festival dates move every year: these are for India in 2027 */
  const seasonOf = (day) => { const md = day.slice(5), is = (a, b) => day >= a && day <= b; return md >= '02-07' && md <= '02-14' ? 'valentine' : is('2027-09-04', '2027-09-14') ? 'ganesh' : is('2027-10-27', '2027-10-31') ? 'diwali' : md >= '12-20' && md <= '12-26' ? 'christmas' : 'none'; };
  const trying = () => PB.S.mode === 'test' && self.force;
  const seasonNow = () => { if (trying()) return self.force; const s = seasonOf(today()); return s === 'ganesh' && PB.store.get('gone') === today() ? 'none' : s; };
  const skinOfDay = (day) => { const [y, m, d] = day.split('-').map(Number), len = monthLen(y, m - 1), hit = PB.S.days.find(x => !x.monthly && x.m === m - 1 && x.d === d) || PB.S.days.find(x => x.monthly && Math.min(x.d, len) === d); return hit ? hit.skin : SKIN[seasonOf(day)] || null; };
  self.skinOf = (entry, i) => (trying() && SKIN[self.force] && i % 3 === 1 ? SKIN[self.force] : skinOfDay(entry.slice(1)));
  self.todaySkin = () => (trying() ? SKIN[self.force] || null : skinOfDay(today()));
  const has = (p, day) => !!PB.S.entries && PB.S.entries.includes(p + day);

  /* ---------- sounds: made for Pearlbox, fetched only when Sounds is on ---------- */
  let ac;
  const bufs = {}, playing = {}, SOUNDS = ['clink', 'kiss', 'open', 'whoosh', 'perfect', 'pearl_a', 'pearl_b', 'hello_a1', 'hello_a2', 'hello_a3', 'hello_b1', 'hello_b2', 'hello_b3', 'miss', 'topple', 'festive', 'win', 'lock', 'bell', 'shake', ...[0, 1, 2, 3].map(i => 'slab' + i), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => 'note' + i)];
  const ONE = { shake: 1, win: 1, festive: 1, lock: 1, open: 1, perfect: 1 };                       // these never pile up on themselves
  const load = (n) => bufs[n] = bufs[n] || fetch('snd/' + n + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(b => (bufs[n].ready = b)).catch(() => { delete bufs[n]; });
  const wake = () => { if (!self.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); SOUNDS.forEach(load); } catch (_) {} };
  addEventListener('pointerdown', wake, true); addEventListener('pointerup', wake, true);
  const LEVEL = .21, SOFT = { win: .75, festive: .75, topple: .8, shake: .8, bell: .8, lock: .85, hello: .8, open: .85 }; // gentle; the long ones softer still
  let mellow; // everything passes through here: it takes off the sharp top that phone speakers push forward
  const warm = () => { if (!mellow) { const a = ac.createBiquadFilter(), b = ac.createBiquadFilter(); a.type = 'highshelf'; a.frequency.value = 1900; a.gain.value = -8; b.type = 'lowpass'; b.frequency.value = 3600; b.Q.value = .5; a.connect(b).connect(ac.destination); mellow = a; } return mellow; };
  const start = (n, at, vol) => {
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = bufs[n].ready; g.gain.value = vol * LEVEL * (SOFT[n.split('_')[0]] || 1); s.connect(g).connect(warm()); s.start(Math.max(at, ac.currentTime));
    if (ONE[n]) { const o = playing[n]; if (o) { try { o.g.gain.setTargetAtTime(0, at, .04); o.s.stop(at + .3); } catch (_) {} } playing[n] = { s, g }; }
  };
  self.snd = (n, ms, vol) => {
    if (!self.sound || !ac) return; const at = ac.currentTime + (ms || 0) / 1000 + .01, b = load(n);
    if (b.ready) { if (ac.state === 'running') start(n, at, vol || 1); }
    else b.then(() => { if (bufs[n] && self.sound && ac.currentTime < at + .5) start(n, at, vol || 1); });   // first time only: skip it rather than play it late
  };
  let turn = 0;
  self.hello = (who) => self.snd('hello_' + who + (turn++ % 3 + 1));

  /* ---------- decorations ---------- */
  const swag = (root, x0, x1, y, dip, n, draw) => { for (let i = 0; i <= n; i++) { const t = i / n; draw(x0 + (x1 - x0) * t, y + dip * 4 * t * (1 - t), i, root); } };
  const flower = (sz) => (x, y, i, root) => { if (i % 3 === 1) { const l = pic('leaf', sz * .52); l.className = 'bead'; l.style.cssText += `;left:${x - sz * .26}px;top:${y + sz * .2}px`; root.prepend(l); } const f = pic(i % 2 ? 'mari-y' : 'mari-o', sz); f.className = 'bead'; f.style.cssText += `;left:${x - sz / 2}px;top:${y - sz / 2}px;transform:rotate(${i * 47}deg)`; root.append(f); };
  const string = (root, x, y, n, sz) => { const h = document.createElement('div'); h.className = 'hang'; h.style.cssText = `left:${x}px;top:${y}px;width:0;height:${n * sz}px;animation-delay:${-x / 60}s`; for (let i = 0; i < n; i++) { const f = pic(i === n - 1 ? 'leaf' : i % 2 ? 'mari-o' : 'mari-y', i === n - 1 ? sz * .6 : sz); f.style.cssText += `;left:${i === n - 1 ? -sz * .3 : -sz / 2}px;top:${i * sz * .82}px`; h.append(f); } root.append(h); };
  const diya = (root, x, y, w, d) => { const e = document.createElement('div'); e.className = 'diya'; e.style.cssText = `left:${x - w / 2}px;top:${y}px;width:${w}px`; const u = document.createElement('u'); u.style.animationDelay = -(d || 0) + 's'; e.append(pic('diya'), u); root.append(e); return e; };
  const put = (root, n, x, y, w, extra) => { const i = pic(n, w); i.className = 'bead'; i.style.cssText += `;left:${x}px;top:${y}px;${extra || ''}`; root.append(i); return i; };
  /* a rangoli drawn from rings of petals */
  const rangoli = () => {
    const rg = (n, r, w, h, c, o) => Array.from({ length: n }, (_, i) => `<path transform="rotate(${(i + (o || 0)) * 360 / n}) translate(0 ${-r})" d="M0 ${-h}Q${w} ${-h * .3} 0 ${h * .5}Q${-w} ${-h * .3} 0 ${-h}Z" fill="${c}"/>`).join(''), dt = (n, r, s, c, o) => Array.from({ length: n }, (_, i) => { const a = (i + (o || 0)) * TAU / n; return `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r).toFixed(1)}" r="${s}" fill="${c}"/>`; }).join('');
    const e = document.createElement('div'); e.className = 'rangoli'; e.innerHTML = '<svg viewBox="-150 -150 300 300"><circle r="146" fill="rgba(255,255,255,.16)"/>' + rg(16, 104, 20, 42, '#ff4f8f') + rg(16, 104, 11, 28, '#ffd257') + rg(16, 86, 16, 32, '#7f6cf4', .5) + dt(32, 118, 2.6, '#fff', .5) + '<circle r="80" fill="#fff4d8"/>' + rg(12, 56, 18, 32, '#ff8a2a') + rg(12, 56, 9, 20, '#fff') + rg(12, 40, 11, 22, '#2fb98a', .5) + dt(24, 74, 2.2, '#e0304e') + '<circle r="33" fill="#c2267f"/>' + rg(8, 19, 9, 18, '#ffd257') + '<circle r="8" fill="#fff"/>' + dt(8, 27, 2, '#fff', .5) + '</svg>'; return e;
  };
  /* the two of you, dressed for the season */
  const LOOK = { none: ['day_a', 293, 231, 'day_b', 281, 257], nap: ['nap_a', 239, 311, 'nap_b', 212, 259], valentine: ['val_a', 317, 231, 'val_b', 293, 257], diwali: ['diw_a', 278, 288, 'diw_b', 283, 250], christmas: ['xm_a', 282, 323, 'xm_b', 282, 308], ganesh: ['gan_a', 212, 248, 'gan_b', 226, 243] };
  const pair = (s, k, gap) => { const [a, aw, ah, b, bw, bh] = LOOK[s], H = Math.max(ah, bh) * k, w = document.createElement('div'); w.className = 'pair'; w.style.cssText = `width:${aw * k + bw * k - gap}px;height:${H}px`; [[a, aw, ah, 0], [b, bw, bh, aw * k - gap]].forEach(([n, iw, ih, x], i) => { const e = document.createElement('div'); e.className = 'pal p' + i; e.style.cssText = `left:${x}px;top:${H - ih * k}px;width:${iw * k}px;height:${ih * k}px`; e.append(Pals.figure(i ? 'b' : 'a', s, k * 2, PB.calm())); w.append(e); }); return w; };
  const sleepy = () => { const h = new Date().getHours(); return h >= 23 || h < 6; };
  let worn = '';
  function dress(s) {
    const L = $('lidx'), F = $('floor'), P = $('pals'), look = s === 'none' && sleepy() ? 'nap' : s; worn = look; L.textContent = F.textContent = $('under').textContent = ''; document.querySelectorAll('#idolwrap .lamp').forEach(e => e.remove()); $('idol').hidden = s !== 'ganesh'; P.style.display = s === 'ganesh' ? 'none' : '';
    settle(look);
    if (s === 'ganesh') { swag(L, 50, 195, 274, 20, 11, flower(18)); swag(L, 195, 340, 274, 20, 11, flower(18)); string(L, 46, 276, 7, 18); string(L, 344, 276, 7, 18); }
    if (s === 'valentine') swag(L, 50, 340, 276, 26, 10, (x, y, i, r) => put(r, 'p-heart', x - 8, y - 8, 16, `transform:rotate(${(i - 5) * -5}deg)`));
    if (s === 'diwali') {
      const r = rangoli(); r.id = 'fr'; $('under').append(r); for (const [x, y, w, h] of [[323, 106, 42, 0], [262, 98, 33, 1]]) { const h0 = document.createElement('div'); h0.className = 'hang lamp'; h0.style.cssText = `left:${x}px;top:${y}px;width:${w}px;animation-delay:${-h * 1.3}s`; h0.append(pic('kandil', w)); $('idolwrap').append(h0); }
      [[36, 545, 50], [104, 573, 58], [286, 573, 58], [354, 545, 50]].forEach(([x, y, w], i) => diya(F, x, y, w, i * .23)); put(F, 'sweets', 160, 560, 70); diya(L, 78, 238, 42, .3); diya(L, 124, 240, 42, .6);
    }
    if (s === 'christmas') put(L, 'snowcap', 30, 233, 330);
  }
  let daysKey = null;
  self.update = () => {
    const s = seasonNow(), key = JSON.stringify(PB.S.days), B = PB.box;
    if (s !== self.season) {
      self.season = s; document.documentElement.dataset.season = s; cancelAnimationFrame(raf); raf = 0; bursts = []; jets = []; last = 0; ['back', 'front'].forEach(ctx); dress(s);
      ps = Array.from({ length: { ganesh: 24, christmas: 36, valentine: 7, diwali: 16 }[s] || 0 }, () => born(true));
      bank.h = null; if (ps.length && !PB.calm()) raf = requestAnimationFrame(air); else if (s === 'christmas') { lay(true); drift(ctx('back'), ctx('front'), 0); }
    } else if (s === 'none' && (worn === 'nap') !== sleepy()) dress(s);
    if (daysKey !== null && key !== daysKey && PB.S.ready && !B.land && PB.S.entries && B.balls.length === PB.S.entries.length) setTimeout(reskin, 60);
    daysKey = key;
  };
  const reskin = () => { PB.box.clear(); PB.box.fill(PB.S.counts.a, PB.S.counts.b); };

  /* ---------- petals, hearts, snow, sparks ---------- */
  const im = { 'p-heart': pic('p-heart') };
  let ps = [], bursts = [], raf = 0, last = 0, nextB = 0;
  const petal = (c, p) => { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1, .35 + .65 * Math.abs(Math.sin(p.f))); c.fillStyle = p.c; c.beginPath(); c.ellipse(0, 0, p.r, p.r * .62, 0, 0, TAU); c.fill(); c.restore(); };
  function born(any) {
    const s = self.season, y = any ? rnd(0, 844) : -20, o = { x: rnd(-10, 400), y, a: rnd(0, 6), f: rnd(0, 6), z: Math.random() < .3 };
    if (s === 'ganesh') return { ...o, r: rnd(4, 7), v: rnd(34, 62), c: ['#ff8a1f', '#ffc12e', '#ff6f91', '#ffa53a'][Math.random() * 4 | 0] };
    if (s === 'christmas') return { ...o, r: rnd(1.2, 3.2), v: rnd(18, 40) };
    if (s === 'valentine') return { ...o, y: any ? y : 860, r: rnd(5, 10), v: -rnd(16, 34) };
    if (s === 'diwali') return { ...o, y: any ? rnd(300, 844) : 850, r: rnd(1, 2.4), v: -rnd(26, 60) };
  }
  const ctx = (id) => { const c = $(id), k = 2; if (c.width !== 780) { c.width = 780; c.height = 1688; } const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, 390, 844); return x; };
  const drawP = (c, p) => { const s = self.season; if (s === 'ganesh' || p.k) petal(c, p); else if (s === 'christmas') { c.globalAlpha = .95; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } else if (s === 'valentine') { c.globalAlpha = p.z ? .85 : .5; c.save(); c.translate(p.x, p.y); c.rotate(Math.sin(p.f) * .3); c.drawImage(im['p-heart'], -p.r, -p.r, 2 * p.r, 2 * p.r); c.restore(); } else { c.globalAlpha = .5 + .5 * Math.sin(p.f * 3); c.fillStyle = '#ffb52e'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } c.globalAlpha = 1; };
  function burst(c, dt, now) {
    if (now > nextB) { nextB = now + rnd(600, 1300); const col = ['#ff9d2e', '#ff5d9e', '#7a5cff', '#ffcf3d'], a = col[Math.random() * 4 | 0], b = col[Math.random() * 4 | 0]; bursts.push({ x: rnd(210, 360), y: rnd(120, 225), t: 0, R: rnd(44, 78), a, b, n: 22 }); }
    bursts = bursts.filter(b => (b.t += dt / 1.5) < 1);
    bursts.forEach(b => fire(c, b));
  }
  function fire(c, b) { const e = 1 - Math.pow(1 - b.t, 3); c.lineCap = 'round'; for (let i = 0; i < b.n; i++) for (const q of [1, .58]) { const a = i / b.n * TAU + (q < 1 ? .14 : 0), r = b.R * e * q, r0 = r * (.55 + .4 * b.t); c.globalAlpha = (1 - b.t) ** 1.2; c.strokeStyle = q < 1 ? b.b : b.a; c.lineWidth = 3 * (1 - b.t) + .6; c.beginPath(); c.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0 + b.t * b.t * 16); c.lineTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r + b.t * b.t * 18); c.stroke(); } c.globalAlpha = 1; }
  let jets = [];
  function anar(c, dt) { for (const x of [16, 374]) for (let i = 0; i < 2; i++) jets.push({ x, y: 606, u: rnd(-30, 30), v: rnd(-235, -130), l: 1 }); jets = jets.filter(p => (p.l -= dt / 1.05) > 0); for (const p of jets) { p.v += 230 * dt; p.x += p.u * dt; p.y += p.v * dt; c.globalAlpha = Math.min(1, p.l * 1.5); c.fillStyle = p.l > .6 ? '#fff3b8' : '#ffae2e'; c.beginPath(); c.arc(p.x, p.y, .8 + p.l * 1.5, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  /* the bank of snow the box stands in. Flakes land on it and it grows; every day of Christmas week it is deeper */
  const GR = 578, NS = 131, bank = { h: null, goal: null, cv: null, back: null, age: 0, moved: 0 };
  const depth = () => { const d = new Date(PB.nowIsh()), x = d.getMonth() === 11 ? d.getDate() - 20 + d.getHours() / 24 : 5; return .5 + .5 * Math.max(0, Math.min(1, x / 5)); };
  const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  function lay(full) {
    const k = depth(); bank.goal = Array.from({ length: NS }, (_, i) => { const x = i * 3; return k * (33 + 36 * bump(x, 22, 46) + 42 * bump(x, 372, 48) + 13 * bump(x, 112, 34) + 8 * bump(x, 250, 40) + 2.5 * Math.sin(x / 17)); });
    bank.h = bank.goal.map(v => v * (full ? 1 : .30)); bank.moved = 9; bank.age = 0;
    if (!bank.cv) for (const n of ['cv', 'back']) { bank[n] = document.createElement('canvas'); bank[n].width = 780; bank[n].height = 520; }
  }
  const top = (x) => GR - bank.h[Math.max(0, Math.min(NS - 1, Math.round(x / 3)))];
  const land = (p) => { const c = p.x / 3; for (let i = Math.max(0, c - 8 | 0); i < Math.min(NS, c + 9); i++) if (bank.h[i] < bank.goal[i]) bank.h[i] += p.r * 1.25 * Math.exp(-((i - c) ** 2) / 12); bank.moved++; };
  /* drawn only when it has changed, then reused */
  function plough() {
    const h = bank.h, s = h.slice(); for (let i = 0; i < NS; i++) h[i] += .16 * ((s[Math.max(0, i - 1)] + s[Math.min(NS - 1, i + 1)]) / 2 - h[i]);
    const crest = (c, f) => { c.beginPath(); c.moveTo(-9, 250); c.lineTo(-9, f(0) - 450); for (let i = 0; i < NS - 1; i++) { const y0 = f(i) - 450, y1 = f(i + 1) - 450; c.quadraticCurveTo(i * 3, y0, i * 3 + 1.5, (y0 + y1) / 2); } c.lineTo(400, f(NS - 1) - 450); c.lineTo(400, 250); c.closePath(); };
    const sheet = (cv, layers) => { const c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 390, 260); for (const [f, a, b, sh] of layers) { const g = c.createLinearGradient(0, 60, 0, 240); g.addColorStop(0, a); g.addColorStop(.42, b); g.addColorStop(1, 'rgba(226,221,255,0)'); c.save(); c.shadowColor = sh; c.shadowBlur = 22; c.shadowOffsetY = -5; c.fillStyle = g; crest(c, f); c.fill(); c.restore(); } };
    sheet(bank.back, [[(i) => GR - 12 - h[i] * .86 - 6 * Math.sin(i / 11 + 2), '#f7f5ff', '#e6e1fe', 'rgba(104,88,206,.22)']]);
    sheet(bank.cv, [[(i) => GR - h[i], '#ffffff', '#f6f3ff', 'rgba(84,66,196,.40)'], [(i) => GR + 22 - h[NS - 1 - i] * .34 - 3 * Math.sin(i / 8), '#ffffff', '#f3f0ff', 'rgba(104,88,206,.20)']]);
    const c = bank.cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.fillStyle = '#fff'; bank.moved = 0;
  }
  const drift = (B, F, dt) => {
    if (!bank.h) lay(false); bank.age += dt; let short = 0; for (let i = 0; i < NS; i++) if (bank.h[i] < bank.goal[i]) { bank.h[i] += bank.goal[i] * dt * .012; short++; }
    if (bank.moved > 8 || (short && bank.age > .22)) { bank.age = 0; plough(); }
    B.drawImage(bank.back, 0, 450, 390, 260); F.drawImage(bank.cv, 0, 450, 390, 260);
  };
  function air(now) {
    raf = 0; if (self.season === 'none' || $('home').hidden || document.hidden) { last = 0; if (self.season !== 'none') raf = requestAnimationFrame(air); return; }
    const dt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now; const B = ctx('back'), F = ctx('front'), xmas = self.season === 'christmas'; if (xmas) drift(B, F, dt);
    ps = ps.map(p => { p.y += p.v * dt; p.f += dt * 1.6; p.a += dt * .9; p.x += Math.sin(p.f) * 14 * dt; if (xmas && p.y > top(p.x) + 2) { land(p); return born(); } return p.y > 864 || p.y < -24 ? born() : p; });
    if (self.season === 'diwali') { burst(B, dt, now); anar(F, dt); } for (const p of ps) drawP(p.z ? F : B, p);
    raf = requestAnimationFrame(air);
  }

  /* ---------- the mascots ---------- */
  /* where every letter of the day count really is, so they can sit on any number and hang from it */
  const letters = () => {
    const b = $('days'), n = b.firstChild; if (!n) return []; const cs = getComputedStyle(b), c = document.createElement('canvas').getContext('2d'), base = $('home').getBoundingClientRect(), k = PB.scale(), r = document.createRange(); c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    return [...n.data].map((ch, i) => { r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getBoundingClientRect(), m = c.measureText(ch), line = (q.top - base.top) / k + m.fontBoundingBoxAscent; return { ch, x: (q.left - base.left) / k + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, top: line - m.actualBoundingBoxAscent, bottom: line + m.actualBoundingBoxDescent }; }).filter(o => /[\p{L}\d]/u.test(o.ch));
  };
  const spots = {
    ground: 259,
    seats() { const g = letters(), d = g.filter(o => /\d/.test(o.ch)), one = d.length ? d[Math.max(0, d.length - 2)] : g[0]; if (!one) return null; const two = g.find(o => o.ch === 'a' && o.x - one.x > 44) || g.find(o => o.x - one.x > 44); return two ? [{ x: one.x, y: one.top + 1 }, { x: two.x, y: two.top + 1 }] : null; },
    hook() { const s = letters().pop(); if (!s) return null; const r = document.createRange(); r.selectNodeContents($('until')); const end = (r.getBoundingClientRect().right - $('home').getBoundingClientRect().left) / PB.scale(); return s.x - 22 > end && s.x < 330 ? { x: s.x, y: s.bottom - 3 } : null; }
  };
  let crew = null, seen = 0;
  const shift = (id) => { const t = getComputedStyle($(id)).transform; return t && t !== 'none' ? new DOMMatrixReadOnly(t).m42 : 0; };
  const show = () => { const { a, b } = crew, up = a.float < 1 || b.float < 1 ? shift('float') + shift('palwrap') : 0; a.paint(-up * (1 - a.float)); b.paint(-up * (1 - b.float)); if (talker && !$('bubble').hidden) place(talker); };
  const away = () => $('home').hidden || document.hidden || !$('darshan').hidden || !$('duo').hidden || !$('g365').hidden || !$('show').hidden || $('stage').classList.contains('still') || self.season === 'ganesh';
  function live(now) { // rests while anything else is on screen, and runs at half speed when they are only sitting about
    if (away()) { seen = 0; return void setTimeout(() => requestAnimationFrame(live), 300); }
    const gap = seen ? now - seen : 28; if (gap >= 28 || crew.play.moving()) { const dt = Math.min(.05, gap / 1000); seen = now; crew.play.tick(dt); crew.a.step(dt); crew.b.step(dt); show(); }
    requestAnimationFrame(live);
  }
  function settle(look) {
    const first = !crew; if (first) { const a = new Pals.Pal('a', .35), b = new Pals.Pal('b', .35); $('pals').append(a.g, b.g); crew = { a, b, play: Pals.play(a, b, spots) }; }
    spots.ground = look === 'christmas' ? 252 : 259; crew.play.season(look); $('bubble').hidden = true; for (let i = 0; i < (look === 'nap' ? 40 : 1); i++) { crew.a.step(.03); crew.b.step(.03); } show();
    if (first && !PB.calm()) requestAnimationFrame(live);
  }
  self.seat = () => { if (crew) crew.play.season(worn); }; // both back in their places on the lid
  self.cheer = (p) => { if (crew && !PB.calm()) crew.play.cheer(crew[p]); };
  let bub = 0, line = 0, talker = null;
  const place = (p) => { const b = $('bubble'), w = b.offsetWidth, x = Math.max(16, Math.min(374 - w, p.x - w / 2)); b.style.left = x + 'px'; b.style.top = Math.max(8, p.head() - 50) + 'px'; b.style.setProperty('--ax', Math.max(18, Math.min(w - 18, p.x - x)) + 'px'); };
  const bubble = (text) => { const b = $('bubble'); clearTimeout(bub); b.hidden = true; b.textContent = text; void b.offsetWidth; b.hidden = false; if (talker) place(talker); bub = setTimeout(() => { b.hidden = true; }, 2600); };
  function palsTap(e) {
    if (SKIN[self.season]) return self.scene(self.season);
    talker = crew.b.g.contains(e.target) ? crew.b : crew.a; if (!PB.calm()) crew.play.hello(talker); self.hello(talker === crew.b ? 'b' : 'a');
    const S = PB.S, d = PB.daysTo(S.phase === 'before' ? S.startAt : S.openAt), me = PB.me(), L = worn === 'nap' ? ['Shh, we’re sleeping.', 'Five more minutes…', 'Dreaming of pearls.'] : ['Hello, you two!', 'We’re guarding the box.', 'No peeking!', d > 1 ? d + ' days to go!' : 'Nearly there!', 'Every pearl counts.', 'High five!'];
    if (worn !== 'nap' && S.phase === 'saving' && S.v > 1 && line === 0 && !has(me, today())) L[0] = 'Saved anything today?';
    bubble(L[line++ % L.length]);
  }

  /* ---------- daily tick ---------- */
  const check = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 14 14'); s.innerHTML = '<path d="M2 7.5L5.5 11L12 3.5"/>'; return s; };
  self.tick = (p) => { const on = has(p, today()), t = PB.el('span', { className: 'tk ' + p + (on ? '' : ' no') }); if (on) t.append(check()); t.setAttribute('aria-label', on ? 'saved today' : 'not saved yet today'); t.setAttribute('role', 'img'); return t; };
  self.saved = (p, note) => {
    if (note) setTimeout(() => PB.toast('Your note is sealed too.'), 1500);
    setTimeout(() => { const t = document.querySelector('.tk.' + p); if (t) t.classList.add('pop'); self.snd('note2', 0, .8); self.snd('note4', 110, .8); if (has('a', today()) && has('b', today())) self.snd('note7', 240, .8); if (has('a', today()) && has('b', today())) setTimeout(() => { PB.toast('You both saved today!'); self.cheer('a'); self.cheer('b'); }, note ? 4300 : 700); }, 1900);
  };
  const more = (title, ...kids) => { $('more').replaceChildren(PB.bar(title, () => PB.sheet(null)), ...kids); PB.sheet('more'); };
  self.days = (at) => {
    const el = PB.el, now = today(), live = PB.S.mode === 'live', ix = (s) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1, lo = 2027 * 12, hi = lo + 11, i0 = at === undefined ? ix(now) : at, n = live ? Math.max(lo, Math.min(hi, i0)) : i0, y = Math.floor(n / 12), m = n % 12, len = monthLen(y, m), first = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, cal = el('div', { className: 'cal' });
    for (const d of ['M', 'T', 'W', 'T', 'F', 'S', 'S']) cal.append(el('span', { textContent: d }));
    for (let i = 0; i < first; i++) cal.append(el('span'));
    for (let d = 1; d <= len; d++) {
      const day = y + '-' + pad(m + 1) + '-' + pad(d), a = has('a', day), b = has('b', day), c = el('div', { className: day === now ? 'now' : '' }, el('i', { className: (a ? 'a ' : '') + (b ? 'b' : '') }), el('span', { textContent: d })), s = skinOfDay(day);
      if (s) c.append(pic('p-' + s)); c.setAttribute('aria-label', d + ' ' + MONTH[m] + (a || b ? ', saved by ' + [a && PB.nameOf('a'), b && PB.nameOf('b')].filter(Boolean).join(' and ') : '')); cal.append(c);
    }
    const arrow = (t, to, label) => { const b = btn(t, 'gs x', () => self.days(to)); b.setAttribute('aria-label', label); b.style.visibility = live && (to < lo || to > hi) ? 'hidden' : ''; return b; };
    more(MONTH[m] + (y === 2027 ? '' : ' ' + y), cal, el('div', { className: 'key' }, arrow('‹', n - 1, 'Month before'), el('span', { textContent: PB.nameOf('a') }), el('span', { textContent: PB.nameOf('b') }), arrow('›', n + 1, 'Month after')), btn('Special days', 'vi big', special));
  };

  /* ---------- special days ---------- */
  function special() {
    const el = PB.el, list = el('div', { className: 'list' }), row = (n, w, s, id) => { const r = el('div', { className: 'day' }, pic('p-' + s), el('div', {}, n, el('small', { textContent: w }))); if (id) { const x = btn('×', '', async () => { if (x.textContent === '×') { x.textContent = 'Remove'; x.className = 'sure'; return; } x.disabled = true; const q = await PB.api('dayDel', { id }); if (!q.ok) { x.disabled = false; return PB.toast(PB.say(q.error)); } special(); }); x.setAttribute('aria-label', 'Remove ' + n); r.append(x); } return r; };
    [...PB.S.days].sort((a, b) => a.m - b.m || a.d - b.d).forEach(x => list.append(row(x.name, when(x), x.skin, x.id))); FIXED.forEach(f => list.append(row(...f)));
    more('Special days', list, btn('Add a day', 'vi big', addDay));
  }
  function addDay() {
    const el = PB.el, id = PB.uid(), KIND = { Birthday: 'gold', Anniversary: 'heart', Trip: 'star', Other: 'moon' }; let kind = 'Birthday', skin = 'gold', monthly = false, busy = false;
    const name = el('input', { className: 'field', id: 'd-name', placeholder: 'Occasion', maxLength: 24, value: 'Birthday', autocomplete: 'off', enterKeyHint: 'done' }), date = el('input', { className: 'field', id: 'd-date', type: 'date', min: '2027-01-01', max: '2027-12-31' }), day = el('select', { className: 'field', id: 'd-day' }), dl = el('label', { className: 'label' }), chips = el('div', { className: 'chips' }), rep = el('div', { className: 'chips two2' }), pick = el('div', { className: 'pick' });
    name.setAttribute('aria-label', 'Occasion'); name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); }; for (let i = 1; i <= 31; i++) day.append(el('option', { value: i, textContent: 'The ' + nth(i) + (i > 28 ? ' (or last day)' : '') }));
    const paint = () => { const on = (box, f) => [...box.children].forEach(b => b.setAttribute('aria-pressed', String(f(b)))); on(rep, b => b.dataset.v === String(monthly)); on(chips, b => b.textContent === kind); on(pick, b => b.dataset.s === skin); date.hidden = monthly; day.hidden = !monthly; dl.textContent = monthly ? 'Which day of the month?' : 'Date'; dl.htmlFor = monthly ? 'd-day' : 'd-date'; };
    for (const [t, v] of [['Once a year', false], ['Every month', true]]) { const b = btn(t, '', () => { monthly = v; paint(); }); b.dataset.v = v; rep.append(b); }
    for (const k in KIND) chips.append(btn(k, '', () => { if (!name.value || name.value in KIND) name.value = k === 'Other' ? '' : k; kind = k; skin = KIND[k]; paint(); }));
    for (const s in NAMES) { const b = el('button', {}, pic('p-' + s), NAMES[s]); b.dataset.s = s; b.onclick = () => { skin = s; paint(); self.snd('clink'); }; pick.append(b); }
    paint();
    const add = btn('Add', 'vi big', async () => {
      const v = date.value.split('-').map(Number); if (busy) return; if (!name.value.trim()) return PB.toast('Name the occasion first.'); if (!monthly && (v.length !== 3 || !v[2])) return PB.toast('Pick a date first.');
      busy = true; add.textContent = 'Adding…'; const r = await PB.api('dayAdd', { day: { id, name: name.value.trim(), monthly, m: monthly ? -1 : v[1] - 1, d: monthly ? Number(day.value) : v[2], skin } }); busy = false; add.textContent = 'Add';
      if (!r.ok) return PB.toast(PB.say(r.error)); self.snd('perfect'); special(); PB.toast(monthly ? 'Added. You’ll get this pearl every month.' : 'Added. Pearls saved that day will look like this.');
    });
    more('Add a special day', chips, name, rep, dl, date, day, el('span', { className: 'label', textContent: 'Pearl for that day' }), pick, add);
  }

  /* ---------- notes, only after the reveal ---------- */
  function openNotes() { const l = PB.el('div', { className: 'list' }); PB.S.notes.forEach(([p, d, t]) => l.append(PB.el('div', { className: 'note2' }, PB.el('b', {}, PB.el('span', { className: 'orb ' + (p === 'b' ? 'b' : 'a') }), PB.nameOf(p) + ', ' + Number(d.slice(8)) + ' ' + MONTH[Number(d.slice(5, 7)) - 1]), t))); more('Our notes', l); }

  /* ---------- settings ---------- */
  self.rows = () => [PB.S.v > 1 ? btn('Special days', 'row', special) : null, btn('Notifications', 'row', alerts), flip('Sounds', self.sound, () => { self.sound = !self.sound; PB.store.set('sfx', self.sound); if (self.sound) { wake(); self.snd('clink'); } else Object.values(playing).forEach(o => { try { o.s.stop(); } catch (_) {} }); return self.sound; })].filter(Boolean);
  self.trySeasons = () => {
    if (PB.S.mode !== 'test') return []; const c = PB.el('div', { className: 'chips try' });
    for (const [k, t] of [['none', 'Everyday'], ['valentine', 'Valentine’s'], ['ganesh', 'Ganesh'], ['diwali', 'Diwali'], ['christmas', 'Christmas']]) { const b = btn(t, '', () => { self.force = k; PB.sheet(null); PB.go('home'); self.update(); reskin(); self.snd({ ganesh: 'bell', diwali: 'note5', christmas: 'note4', valentine: 'note2' }[k] || 'clink'); }); b.setAttribute('aria-pressed', String(k === self.season)); c.append(b); }
    return [PB.el('span', { className: 'label', textContent: 'Try a season' }), c];
  };
  let told = false; self.old = () => { if (!told) { told = true; PB.toast('New features switch on after the Google update.'); } };
  self.quit = async () => { closeAll(); try { const r = await navigator.serviceWorker.getRegistration(), s = r && await r.pushManager.getSubscription(); if (s) { await PB.api('push', { person: PB.me() }); await s.unsubscribe(); } } catch (_) {} };

  /* ---------- game scores. Kept on the phone until the Sheet has them, so nothing is lost offline ---------- */
  const NAMEOF = { hoop: 'Hoop Toss', stack: 'Stack Up', wobble: 'Wobble Tower' };
  const week = () => { const d = new Date(PB.nowIsh() + 198e5); return new Date(d - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); };
  const waiting = () => (PB.store.get('games') || []).filter(x => x.wk === week()), keep = (q) => PB.store.set('games', q);
  const best = (g) => { const s = PB.S.games && PB.S.games.wk === week() ? PB.S.games[g] : { a: 0, b: 0 }, o = { a: s.a, b: s.b }; for (const x of waiting()) if (x.game === g) { if (g === 'wobble') o[x.value]++; else o[x.person] = Math.max(o[x.person], x.value); } return o; };
  let sending = false;
  const deliver = async () => { if (sending || PB.S.v < 3) return; sending = true; try { for (let x; (x = waiting()[0]);) { const r = await PB.api('score', x); if (!r.ok && r.error !== 'bad_request') break; keep(waiting().filter(y => y.id !== x.id)); } } finally { sending = false; } mark(); };
  const mark = () => { const ot = PB.other(), now = ['hoop', 'stack', 'wobble'].map(g => best(g)[ot]).join('-'); $('newscore').hidden = now === '0-0-0' || PB.store.get('board') === week() + now; return week() + now; };
  self.scores = () => { // called whenever fresh news comes from the Sheet
    deliver(); mark(); self.checkPush(); const me = PB.me(), ot = PB.other(); if (Games.on() || !PB.S.games) return;
    for (const g of ['hoop', 'stack']) { const b = best(g), key = week() + g + b[ot]; if (b[me] && b[ot] > b[me] && PB.store.get('passed.' + g) !== key) { PB.store.set('passed.' + g, key); PB.toast(PB.nameOf(ot) + ' is ahead by ' + (b[ot] - b[me]) + ' in ' + NAMEOF[g] + '.'); break; } }
  };
  self.arcade = (glass) => Games.setup({
    glass, me: PB.me, names: () => ({ a: PB.nameOf('a'), b: PB.nameOf('b') }), snd: self.snd, best, sheet: (id) => { if (id === 'board') { PB.store.set('board', mark()); mark(); } PB.sheet(id); },
    weeks: () => { const g = PB.S.games; if (!g) return { a: 0, b: 0 }; if (g.wk === week()) return g.won; const n = { a: 0, b: 0 }; for (const k in NAMEOF) if (g[k].a !== g[k].b) n[g[k].a > g[k].b ? 'a' : 'b']++; return { a: g.won.a + (n.a > n.b), b: g.won.b + (n.b > n.a) }; },
    note: () => (PB.S.v < 3 ? 'You’ll see each other’s scores after the Google update.' : 'This week. Fresh start every Monday.'),
    save: (game, value) => { if (game !== 'wobble' && value <= best(game)[PB.me()]) return; const x = { id: PB.uid(), wk: week(), game, value, person: PB.me() }; keep(waiting().filter(y => game === 'wobble' || y.game !== game).concat(x)); deliver(); },
    closed: () => { mark(); }
  });

  /* ---------- notifications ---------- */
  const KINDS = [['games', 'Games and scores'], ['saves', 'New pearls and notes'], ['nudge', 'Evening nudge if you haven’t saved']];
  const wants = () => ({ on: false, games: true, saves: true, nudge: false, ...PB.store.get('push') });
  const bytes = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const tellSheet = (s, w) => { const j = s.toJSON(); return PB.api('push', { person: PB.me(), sub: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, on: { games: w.games, saves: w.saves, nudge: w.nudge } }); };
  const subscribe = async (w) => {
    const reg = await navigator.serviceWorker.ready, key = bytes(PB.S.pushKey); let s = await reg.pushManager.getSubscription();
    if (s && s.options.applicationServerKey && String(new Uint8Array(s.options.applicationServerKey)) !== String(key)) { await s.unsubscribe(); s = null; }
    s = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); const r = await tellSheet(s, w); if (!r.ok) throw r; return s.endpoint;
  };
  function alerts() {
    const el = PB.el, box = $('more'), can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; let w = wants(), busy = false;
    const say = el('p', { textContent: PB.S.v < 3 ? 'These switch on after the Google update.' : !can ? 'Open Pearlbox from its Home Screen icon to turn these on.' : 'At most two a day. They never show an amount or what a note says.' }); say.style.margin = '0 4px 4px';
    const list = el('div');
    const draw = () => {
      const main = flip('Notifications', w.on, () => w.on); main.disabled = busy || PB.S.v < 3 || !can; main.onclick = toggle; list.replaceChildren(main);
      if (w.on) for (const [k, t] of KINDS) { const r = flip(t, w[k], () => w[k]); r.disabled = busy; r.onclick = () => change({ ...w, [k]: !w[k] }); list.append(r); }
    };
    const change = async (next) => { const old = w; w = next; busy = true; draw(); try { w.end = await subscribe(w); PB.store.set('push', w); } catch (e) { w = old; PB.toast(e && e.error ? PB.say(e.error) : 'That didn’t work. Please try again.'); } busy = false; draw(); };
    const toggle = async () => {
      if (busy) return; if (w.on) { busy = true; w = { ...w, on: false }; draw(); try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); await PB.api('push', { person: PB.me() }); if (s) await s.unsubscribe(); } catch (_) {} PB.store.set('push', w); busy = false; return draw(); }
      const ok = await Notification.requestPermission(); if (ok !== 'granted') return PB.toast('Notifications are blocked. Allow them for Pearlbox in your phone’s Settings.'); change({ ...w, on: true });
    };
    draw(); box.replaceChildren(PB.bar('Notifications', () => PB.sheet(null)), say, list); PB.sheet('more');
  }
  /* a phone can quietly change its address, so check now and then that the Sheet still has the right one */
  self.checkPush = async () => { const w = wants(); if (!w.on || PB.S.v < 3 || !PB.S.pushKey || self.checked) return; self.checked = true; try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (Notification.permission === 'granted' && (!s || s.endpoint !== w.end)) { w.end = await subscribe(w); PB.store.set('push', w); } } catch (_) {} };

  /* ---------- darshan, aarti and visarjan ---------- */
  self.darshan = () => {
    const last = PB.S.mode === 'test' || today() === '2027-09-14';
    const root = $('darshan'), el = PB.el; root.hidden = false; root.textContent = ''; root.className = '';
    const inn = el('div', { className: 'in' }), m = pic('ganesh'); m.id = 'murti'; const cv = el('canvas', { id: 'dcv' }), th = diya(inn, 195, 560, 92); th.id = 'thali'; th.style.cssText = '';
    const h = el('h2', {}, 'Ganpati Bappa Morya', el('small', { textContent: 'Tap Bappa to ring the bell' })), acts = el('div', { className: 'acts' }, btn('Do aarti', '', () => D && D.aarti())); if (last) acts.append(btn('Visarjan', '', () => D && D.bye())); else acts.classList.add('one');
    const x = PB.bar('', () => closeAll()).lastElementChild; const top = el('div'); top.style.cssText = 'position:absolute;left:0;top:14px;width:390px;height:0';
    swag(top, -14, 130, 0, 44, 11, flower(27)); swag(top, 130, 260, 0, 44, 10, flower(27)); swag(top, 260, 404, 0, 44, 11, flower(27)); string(top, 130, 6, 5, 24); string(top, 260, 6, 5, 24);
    const both = pair('ganesh', .34, 0); both.id = 'devotees'; both.lastChild.style.left = 'auto'; both.lastChild.style.right = '0'; both.style.width = '366px';
    inn.prepend(el('div', { id: 'rays' }), m); inn.append(both); inn.append(top, cv, h, acts, x); root.append(inn); $('nav').classList.add('away');
    const st = D = { t: 0, last: 0, water: 0, petals: Array.from({ length: 34 }, () => ({ x: rnd(0, 390), y: rnd(-500, 700), a: rnd(0, 6), f: rnd(0, 6), r: rnd(5, 9), v: rnd(50, 105), c: ['#ff8a1f', '#ffc12e', '#ff5f8c'][Math.random() * 3 | 0] })), gold: [], ang: null, sink: null };
    cv.width = 780; cv.height = 1688; const c = cv.getContext('2d');
    if (!PB.calm()) m.animate([{ opacity: 0, transform: 'translateY(60px) scale(.7)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,1.2,.35,1)' });
    self.snd('bell', 150); self.snd('bell', 950, .7);
    m.onclick = () => { self.snd('bell'); m.animate([{ transform: 'none' }, { transform: 'rotate(-2.5deg) scale(1.02)' }, { transform: 'rotate(2.5deg) scale(1.02)' }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' }); st.petals.forEach(p => { if (Math.random() < .6) { p.x = rnd(0, 390); p.y = rnd(-160, 0); } }); };
    st.aarti = () => { if (st.sink !== null) return; st.ang = 0; h.lastChild.textContent = 'Sukhkarta dukhharta'; for (let i = 0; i < 8; i++) self.snd('bell', i * 760, .7); };
    st.bye = () => { if (st.sink !== null) return; st.ang = null; st.sink = 0; self.snd('bell'); acts.style.visibility = 'hidden'; h.lastChild.textContent = 'Pudhchya varshi lavkar ya'; };
    const wave = (y, amp, sp, k, fill) => { c.beginPath(); c.moveTo(-5, 860); for (let x = -5; x <= 395; x += 6) c.lineTo(x, y + Math.sin(x * k + st.t * sp) * amp + Math.sin(x * k * 2.3 - st.t * sp * .7) * amp * .35); c.lineTo(395, 860); c.closePath(); c.fillStyle = fill; c.fill(); };
    const tick = (now) => {
      if (D !== st) return; const gap = st.last ? (now - st.last) / 1000 : 0, dt = Math.min(.05, gap); st.last = now; st.t += dt; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 390, 844);
      if (st.ang !== null) { st.ang += dt * 2.1; const a = Math.PI / 2 + st.ang, k = Math.min(1, st.ang / 1.2) * Math.min(1, Math.max(0, (12.9 - st.ang) / 1)); th.style.transform = `translate(${Math.cos(a) * 146 * k}px,${(Math.sin(a) - 1) * 205 * k}px)`; if (st.ang > 12.9) { st.ang = null; h.lastChild.textContent = 'Tap Bappa to ring the bell'; } }
      if (st.sink !== null) {
        st.sink += Math.min(.5, gap); const s = st.sink, e = (a, d) => { const t = Math.max(0, Math.min(1, (s - a) / d)); return t * t * (3 - 2 * t); }, up = e(0, 2.6), dn = e(2.2, 5.2), wy = 860 - 400 * up;
        m.style.transform = `translateY(${dn * 330}px) rotate(${Math.sin(s * 1.5) * 2.2 * (1 - dn)}deg)`; m.style.opacity = 1 - e(5, 2.4); th.style.opacity = both.style.opacity = 1 - up;
        const g = c.createLinearGradient(0, wy, 0, 844); g.addColorStop(0, 'rgba(120,196,255,.62)'); g.addColorStop(.5, 'rgba(98,110,240,.82)'); g.addColorStop(1, 'rgba(84,60,214,.95)'); wave(wy - 12, 8, 1.3, .021, 'rgba(190,228,255,.5)'); wave(wy, 9, -1.7, .017, g);
        c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const r = ((s * .45 + i / 3) % 1); if (s > 3) { c.globalAlpha = (1 - r) * .7; c.beginPath(); c.ellipse(195, wy + 4, 90 + r * 130, 9 + r * 17, 0, 0, TAU); c.stroke(); } } c.globalAlpha = 1;
        if (s > 4 && s < 9 && st.gold.length < 130) for (let i = 0; i < 2; i++) st.gold.push({ x: rnd(90, 300), y: wy + rnd(0, 90), v: rnd(50, 120), r: rnd(1.2, 3.4), f: rnd(0, 6), l: 1 });
        h.style.color = up > .5 ? '#fff' : ''; h.lastChild.style.color = up > .5 ? '#fff' : ''; if (s > 11.5) { if (PB.S.mode === 'live') { PB.store.set('gone', today()); self.update(); } closeAll(); PB.toast('See you next year, Bappa.'); return; }
      }
      st.gold = st.gold.filter(p => (p.l -= dt / 3.4) > 0); for (const p of st.gold) { p.y -= p.v * dt; p.f += dt * 2; p.x += Math.sin(p.f) * 16 * dt; c.globalAlpha = Math.min(1, p.l * 1.6); c.fillStyle = '#ffe28a'; c.shadowColor = '#ffc53d'; c.shadowBlur = 14; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } c.shadowBlur = 0; c.globalAlpha = 1;
      for (const p of st.petals) { p.y += p.v * dt; p.f += dt * 1.9; p.a += dt; p.x += Math.sin(p.f) * 20 * dt; if (p.y > 860) { p.y = -20; p.x = rnd(0, 390); } petal(c, p); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  /* ---------- step inside a season ---------- */
  self.scene = (kind) => {
    if (kind === 'ganesh') return self.darshan(); if (!SKIN[kind]) return;
    const root = $('darshan'), el = PB.el, inn = el('div', { className: 'in' }), cv = el('canvas', { id: 'dcv' }), h = el('h2'), acts = el('div', { className: 'acts' }), x = PB.bar('', () => closeAll()).lastElementChild, calm = PB.calm(); root.hidden = false; root.textContent = ''; root.className = 'sc-' + kind; $('nav').classList.add('away');
    const st = D = { t: 0, last: 0, snow: 0, bits: [], fw: [], air: [] }, say = (a, b) => h.replaceChildren(a, el('small', { textContent: b }));
    cv.width = 780; cv.height = 1688; const c = cv.getContext('2d'), later = (ms, f) => setTimeout(() => D === st && f(), ms), hop = (e, d) => !calm && e.animate([{ transform: 'none' }, { transform: 'translateY(-26px) scale(.97,1.04)' }, { transform: 'none' }, { transform: 'scale(1.05,.95)' }, { transform: 'none' }], { duration: 620, delay: d || 0, easing: 'ease-out' });
    const pop = (px, py, n, make) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(60, 250); st.bits.push({ x: px, y: py, u: Math.cos(a) * v, v: Math.sin(a) * v - 60, a: rnd(0, 6), f: rnd(0, 6), l: 1, ...make() }); } };
    const tapPals = (w) => [...w.children].forEach((e, i) => { e.onclick = () => { hop(e); self.hello(i ? 'b' : 'a'); const r = e.getBoundingClientRect(), q = $('darshan').getBoundingClientRect(), z = PB.scale(); pop((r.left + r.width / 2 - q.left) / z, (r.top - q.top) / z, 9, () => ({ r: rnd(8, 15), h: 1 })); }; });
    let w, b1, b2, name, hint;
    if (kind === 'valentine') {
      name = 'Happy Valentine’s Day'; hint = 'Tap either of you to say hello';
      const big = el('div', { id: 'bigheart' }); big.innerHTML = '<svg viewBox="0 0 320 300"><defs><linearGradient id="hg" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#ffc2dc"/><stop offset="1" stop-color="#ff7fae"/></linearGradient></defs><path fill="url(#hg)" d="M160 290C60 216 14 160 14 96C14 46 52 14 94 14C124 14 148 32 160 58C172 32 196 14 226 14C268 14 306 46 306 96C306 160 260 216 160 290Z"/></svg>';
      const cloud = el('div', { id: 'cloud' }); cloud.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>'; w = pair(kind, .56, 24); w.id = 'heroes';
      inn.append(big, w, cloud);
      const arrow = pic('arrow', 210); arrow.id = 'arrow'; inn.append(arrow);
      b1 = btn('Kiss', '', () => { const [a, b] = w.children; if (!calm) { a.animate([{ transform: 'none' }, { transform: 'translateX(20px) rotate(7deg)', offset: .4 }, { transform: 'translateX(20px) rotate(7deg)', offset: .7 }, { transform: 'none' }], { duration: 1700, easing: 'ease-in-out' }); b.animate([{ transform: 'none' }, { transform: 'translateX(-20px) rotate(-7deg)', offset: .4 }, { transform: 'translateX(-20px) rotate(-7deg)', offset: .7 }, { transform: 'none' }], { duration: 1700, easing: 'ease-in-out' }); } self.snd('kiss', 680); later(680, () => { pop(195, 420, 12, () => ({ r: rnd(8, 20), h: 1 })); say(name, 'Mwah!'); }); });
      b2 = btn('Cupid’s arrow', '', () => { self.snd('whoosh'); arrow.animate([{ opacity: 1, transform: 'translate(-260px,150px) rotate(-22deg)' }, { opacity: 1, transform: 'translate(90px,0) rotate(-22deg)', offset: .36, easing: 'ease-out' }, { opacity: 1, transform: 'translate(90px,0) rotate(-20deg)', offset: .8 }, { opacity: 0, transform: 'translate(90px,0) rotate(-22deg)' }], { duration: 2400, easing: 'cubic-bezier(.5,0,.8,.5)' }); later(860, () => { big.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.13)' }, { transform: 'scale(.97)' }, { transform: 'scale(1)' }], { duration: 700 }); pop(195, 270, 26, () => ({ r: rnd(5, 10), c: ['#f0355f', '#ff7fa8', '#fff'][Math.random() * 3 | 0] })); [...w.children].forEach((e, i) => hop(e, 120 * i)); say(name, 'Right through the heart'); }); });
      st.air = Array.from({ length: 9 }, () => ({ x: rnd(0, 390), y: rnd(0, 844), a: rnd(0, 6), f: rnd(0, 6), r: rnd(4, 8), v: rnd(28, 60), c: ['#f0355f', '#ff7fa8', '#ffd0df'][Math.random() * 3 | 0] }));
    }
    if (kind === 'christmas') {
      name = 'Merry Christmas'; hint = 'The tree is waiting for you'; const sky = el('div', { id: 'xsky' }); for (let i = 0; i < 12; i++) { const q = el('u'); q.style.cssText = `left:${rnd(0, 386)}px;top:${rnd(70, 380)}px;animation-delay:${-rnd(0, 3)}s;transform:scale(${rnd(.4, 1)})`; sky.append(q); }
      const hill = el('div', { id: 'hills' }); hill.innerHTML = '<svg viewBox="0 0 390 420" preserveAspectRatio="none"><path fill="#cfdcff" d="M0 110Q90 20 210 84Q310 132 390 60V420H0Z"/><path fill="#e6edff" d="M0 170Q120 96 240 150Q330 188 390 140V420H0Z"/><path fill="#fff" d="M0 236Q110 184 220 214Q320 240 390 200V420H0Z"/></svg>';
      const tr = el('div', { id: 'xtree' }, pic('tree', 262)); const LT = [[50, 28], [39, 30], [61, 31], [32, 42], [46, 43], [60, 42], [72, 40], [25, 53], [40, 56], [56, 55], [70, 53], [80, 52], [12, 68], [30, 71], [47, 70], [64, 70], [82, 68]], col = ['#ff5d8f', '#ffd257', '#8f7bff', '#59d4ff', '#7dffb0'];
      LT.forEach(([lx, ly], i) => { const u = el('u'); u.style.cssText = `left:${lx}%;top:${ly}%;--c:${col[i % 5]};transition-delay:${i * .17}s;animation-delay:${-i * .3}s`; tr.append(u); }); tr.append(el('b'));
      w = pair(kind, .4, 0); w.id = 'heroes'; w.style.width = '372px'; w.lastChild.style.left = 'auto'; w.lastChild.style.right = '0';
      inn.append(sky, hill, tr); put(inn, 'gifts', 141, 566, 108); inn.append(w);
      b1 = btn('Light the tree', '', () => { const on = tr.classList.toggle('on'); b1.textContent = on ? 'Lights off' : 'Light the tree'; if (on) { [0, 2, 4, 7].forEach((n, i) => self.snd('note' + n, i * 300, .7)); [...w.children].forEach((e, i) => [0, 1000, 2000].forEach(d => hop(e, d + i * 250))); say(name, 'Jingle all the way'); later(2900, () => pop(195, 176, 34, () => ({ r: rnd(1.5, 3.4), g: 1 }))); } else say(name, hint); });
      b2 = btn('Make it snow', '', () => { st.snow = 5; say(name, 'Bundle up, you two'); });
      st.air = Array.from({ length: 170 }, (_, i) => ({ x: rnd(0, 390), y: rnd(0, 844), f: rnd(0, 6), r: rnd(1.2, 4.6), v: rnd(26, 70), s: 1, i }));
    }
    if (kind === 'diwali') {
      name = 'Shubh Deepavali'; hint = 'Light a diya for each other'; const r = rangoli(); r.id = 'bigr'; inn.append(r); const ds = [];
      for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * TAU / 8, d = diya(inn, 195 + Math.cos(a) * 150, 318 + Math.sin(a) * 150, 56, i * .17); d.classList.add('off'); ds.push(d); }
      for (const [lx, lw, k] of [[14, 42, 0], [334, 42, 1]]) { const g = el('div', { className: 'hang lamp' }); g.style.cssText = `left:${lx}px;top:${k ? 112 : 84}px;width:${lw}px;animation-delay:${-k * 1.6}s`; g.append(pic('kandil', lw)); inn.append(g); }
      w = pair(kind, .44, 0); w.id = 'heroes'; w.style.width = '300px'; w.lastChild.style.left = 'auto'; w.lastChild.style.right = '0'; inn.append(w); put(inn, 'sweets', 156, 566, 78);
      b1 = btn('Light the diyas', '', () => { const off = ds.filter(d => d.classList.contains('off')); if (!off.length) { ds.forEach(d => d.classList.add('off')); root.classList.remove('lit'); b1.textContent = 'Light the diyas'; return say(name, hint); } off.forEach((d, i) => later(i * 260, () => { d.classList.remove('off'); self.snd('note' + i % 8); })); later(off.length * 260 + 100, () => { root.classList.add('lit'); b1.textContent = 'Start again'; self.snd('festive'); say(name, 'May it be bright for both of you'); [...w.children].forEach((e, i) => hop(e, i * 160)); }); });
      b2 = btn('Fireworks', '', () => { const col = ['#ff9d2e', '#ff5d9e', '#9a84ff', '#ffe06a', '#6ff0c0']; for (let i = 0; i < 9; i++) later(i * 300, () => { st.fw.push({ x: rnd(50, 340), y: rnd(100, 330), t: 0, R: rnd(66, 118), a: col[Math.random() * 5 | 0], b: col[Math.random() * 5 | 0], n: 26 }); self.snd('note' + (Math.random() * 8 | 0), 0, .55); }); });
    }
    say(name, hint); acts.append(b1, b2); tapPals(w); inn.append(cv, h, acts, x); root.append(inn); if (!calm) w.animate([{ opacity: 0, transform: 'translateY(40px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 800, easing: 'cubic-bezier(.2,1.3,.35,1)', fill: 'backwards' }); self.snd({ valentine: 'kiss', christmas: 'note4', diwali: 'note2' }[kind], 200);
    const tick = (now) => {
      if (D !== st) return; const dt = Math.min(.05, st.last ? (now - st.last) / 1000 : 0); st.last = now; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 390, 844); st.snow = Math.max(0, st.snow - dt); const gust = Math.min(1, st.snow);
      if (!calm) for (const p of st.air) { if (p.s && p.i > 28 && !gust) continue; p.f += dt * 1.6; p.a += dt; p.y += p.v * dt * (1 + gust * 3); p.x += Math.sin(p.f) * 16 * dt + gust * 150 * dt; if (p.y > 864) { p.y = -20; p.x = rnd(-120, 390); } if (p.x > 400) p.x = -10; if (p.s) { c.globalAlpha = .92; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); c.globalAlpha = 1; } else petal(c, p); }
      st.fw = st.fw.filter(b => (b.t += dt / 1.6) < 1); st.fw.forEach(b => fire(c, b));
      st.bits = st.bits.filter(p => (p.l -= dt / 1.9) > 0); for (const p of st.bits) { p.v += (p.h ? 40 : 170) * dt; p.u *= 1 - 1.4 * dt; p.v *= 1 - .9 * dt; p.x += p.u * dt; p.y += p.v * dt; p.f += dt * 3; p.a += dt * 2; c.globalAlpha = Math.min(1, p.l * 2); if (p.h) c.drawImage(im['p-heart'], p.x - p.r, p.y - p.r, 2 * p.r, 2 * p.r); else if (p.g) { c.fillStyle = '#ffe58a'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } else petal(c, p); } c.globalAlpha = 1;
      requestAnimationFrame(tick);
    }; requestAnimationFrame(tick);
  };

  /* ---------- open it together: each phone holds only its own pearl ---------- */
  let U = null; self.duoOn = () => !!U || Games.on();
  self.duo = () => {
    if (U) return; PB.sheet(null); const root = $('duo'), el = PB.el, me = PB.me(), ot = PB.other(), test = PB.S.mode === 'test', on = PB.nameOf(ot); root.hidden = false; root.textContent = ''; $('nav').classList.add('away');
    const st = U = { on: false, here: false, holding: false, go: false, bad: '', v: 0, last: 0, poke: null }, side = {}, say = el('p'), glow = el('div', { id: 'beamx' }), fl = el('div', { id: 'flashx' });
    for (const [p, x] of [['a', 30], ['b', 220]]) { const s = el(p === me ? 'button' : 'div', { className: 'side' }); s.innerHTML = '<svg viewBox="0 0 130 130"><circle cx="65" cy="65" r="60" stroke="rgba(255,255,255,.18)"/><circle cx="65" cy="65" r="60" stroke="' + (p === 'a' ? '#a99bff' : '#ff9ccb') + '" stroke-dasharray="377" stroke-dashoffset="377"/></svg>'; s.append(pic('pal_' + p), el('span', { textContent: PB.nameOf(p) }), el('small', { textContent: p === me ? 'You' : 'Not here yet' })); s.style.left = x + 'px'; side[p] = s; }
    const mine = side[me], their = side[ot], acts = el('div', { className: 'duoacts' }, btn('Not yet', 'duoback', () => closeAll())); if (test) acts.append(btn('Practise alone', 'duoback', () => { closeAll(); PB.go('reveal'); PB.openBox(); }));
    root.append(el('div', { className: 'in' }, el('h2', { textContent: 'Open it together' }), glow, side.a, side.b, say, acts), fl);
    const words = () => { their.lastChild.textContent = st.holding ? 'Holding' : st.here ? 'Here' : 'Not here yet'; their.classList.toggle('far', !st.here); say.textContent = st.go ? 'Together now…' : st.bad || (st.on ? (st.here ? 'Waiting for ' + on + ' to hold too…' : 'Waiting for ' + on + ' to join…') : st.here ? (st.holding ? on + ' is holding. Your turn!' : 'You’re both here. Press and hold your pearl.') : 'Ask ' + on + ' to open this on their own phone.'); };
    const set = (v) => { if (st.go || st.on === v) return; st.on = v; if (v) self.snd('note2', 0, .8); words(); if (st.poke) st.poke(); };
    mine.onpointerdown = (e) => { e.preventDefault(); try { mine.setPointerCapture(e.pointerId); } catch (_) {} set(true); }; mine.onpointerup = mine.onpointercancel = () => set(false); mine.oncontextmenu = (e) => e.preventDefault();
    mine.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') set(true); }; mine.onkeyup = () => set(false);
    their.onpointerdown = () => { if (st.go) return; say.textContent = 'That’s ' + on + '’s pearl. Only their phone can hold it.'; self.snd('lock'); if (!PB.calm()) their.querySelector('img').animate([0, -7, 7, -5, 5, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 420 }); };
    const hidden = () => { if (document.hidden) set(false); }; document.addEventListener('visibilitychange', hidden);
    (async () => { // tell the Sheet about this pearl and ask about the other one
      while (U === st && !st.go) {
        const sent = st.on, r = document.hidden ? null : await PB.send({ action: 'hold', mode: PB.S.mode, pass: PB.S.auth.pass, device: PB.S.auth.device, person: me, on: sent }); if (U !== st) break;
        if (r && r.ok) { st.bad = ''; if (r.partner.holding && !st.holding) self.snd('note4', 0, .8); st.here = r.partner.here; st.holding = r.partner.holding; if (r.together) { st.go = true; st.on = true; st.here = st.holding = true; self.snd('open'); } words(); } else if (r) { st.bad = PB.say(r.error) + (r.error === 'offline' || r.error === 'slow' ? ' Trying again…' : ''); words(); }
        if (!st.go && st.on === sent) await Promise.race([PB.wait(r && !r.ok ? 2500 : st.on ? 350 : 1100), new Promise(f => { st.poke = f; })]); st.poke = null;
      }
      document.removeEventListener('visibilitychange', hidden);
    })();
    const ring = (s, v) => s.querySelector('circle+circle').setAttribute('stroke-dashoffset', 377 * (1 - v));
    const tick = (now) => {
      if (U !== st) return; const dt = Math.min(.05, st.last ? (now - st.last) / 1000 : 0); st.last = now; st.v = st.go ? Math.min(1, st.v + dt / 2) : 0; const v = st.v, e = v * v, j = PB.calm() ? 0 : Math.sin(now / 24) * 2.4 * v, w = .12 + .05 * Math.sin(now / 260);
      ring(side.a, st.go ? v : (me === 'a' ? st.on : st.holding) ? w : 0); ring(side.b, st.go ? v : (me === 'b' ? st.on : st.holding) ? w : 0); const z = (p) => ((p === me ? st.on : st.holding) ? 1.06 : 1);
      side.a.style.transform = `translate(${e * 60 + j}px,0) scale(${z('a')})`; side.b.style.transform = `translate(${-e * 60 - j}px,0) scale(${z('b')})`; glow.style.opacity = e; glow.style.transform = `scale(${.5 + e * 1.3})`;
      if (v >= 1) { const f = fl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, fill: 'forwards' }); f.onfinish = async () => { PB.S.opened = true; $('nav').classList.remove('away'); PB.go('reveal'); const ok = await PB.openBox(); await PB.wait(ok ? 700 : 0); const o = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450 }); o.onfinish = () => { root.hidden = true; if (U === st) U = null; }; }; return; }
      requestAnimationFrame(tick);
    }; words(); requestAnimationFrame(tick);
  };
  const closeAll = () => { D = null; U = null; $('darshan').hidden = $('duo').hidden = true; PB.sheet(null); };
  return self;
})();
