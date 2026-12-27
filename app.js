/* Pearlbox app. No libraries. Amounts are never kept on the phone once an entry is saved. */
(() => {
'use strict';
// During an update a phone can briefly mix old and new files. Load once more, and it settles.
if (typeof X === 'undefined' || typeof Pals === 'undefined' || typeof Games === 'undefined' || !document.getElementById('play')) { try { if (!sessionStorage.getItem('pb.again')) { sessionStorage.setItem('pb.again', '1'); location.reload(); } } catch (_) {} return; }
const CFG = window.PEARLBOX || {}, $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('pb.' + k)); } catch (_) { return null; } },
  set(k, v) { try { v === null || v === undefined ? localStorage.removeItem('pb.' + k) : localStorage.setItem('pb.' + k, JSON.stringify(v)); } catch (_) {} }
};
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''));
const START_AT = Date.UTC(2026, 11, 31, 18, 30), OPEN_AT = Date.UTC(2027, 11, 30, 18, 30); // used for display only; the Sheet decides

const S = {
  auth: store.get('auth') || {}, mode: store.get('mode') === 'test' ? 'test' : 'live', cur: store.get('cur') === 'USD' ? 'USD' : 'INR',
  tab: 'home', phase: null, counts: { a: 0, b: 0 }, names: { a: '', b: '' }, skew: 0, startAt: START_AT, openAt: OPEN_AT,
  amt: '', step: 'type', busy: false, draft: store.get('draft'), open: false, totals: null, rcur: null, ready: false,
  v: 1, entries: null, days: [], opened: false, aloneAt: Date.UTC(2028, 0, 2, 18, 30), notes: []
};
const me = () => S.auth.person || 'a', other = () => (me() === 'a' ? 'b' : 'a');
const nameOf = (p) => S.names[p] || (p === me() ? 'You' : 'Partner');
const nowIsh = () => Date.now() + S.skew;

/* ---------- screen fit: a 390-wide stage scaled to any iPhone ---------- */
let scale = 1, st = 0;
function fit() {
  const w = innerWidth, h = innerHeight;
  if (document.activeElement && /^(INPUT|SELECT)$/.test(document.activeElement.tagName) && w === fit.w) return; // keyboard
  if (fit.h && w === fit.w && h < fit.h * .8) return; // the keyboard is still sliding away, so this height is not the real one
  fit.w = w; fit.h = h;
  const probe = el('div'); probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px)'; document.body.append(probe);
  const safe = parseFloat(getComputedStyle(probe).paddingTop) || 0; probe.remove();
  // With the standard iPhone status bar the app starts below it, so the 48px left for it in the design is not needed
  const under = navigator.standalone === true && !safe;
  scale = Math.min(w / 390, h / (under ? 780 : 824));
  st = under ? -44 : Math.max(0, Math.round(safe / scale - 48));
  const s = $('stage').style; s.height = h / scale + 'px'; s.transform = 'translateX(' + (w - 390 * scale) / 2 + 'px) scale(' + scale + ')';
  document.documentElement.style.setProperty('--st', st + 'px');
}
/* iPhone sometimes reports the wrong height for a moment, or never says that it changed. Look again, and never leave the bottom bar off the screen */
function settle() {
  if (document.hidden) return; if (innerWidth !== fit.w || innerHeight !== fit.h) fit();
  const n = $('nav'); if (n.classList.contains('away') && !document.querySelector('.sheet.on') && $('darshan').hidden && $('duo').hidden && !Games.on()) n.classList.remove('away');
}
const settleSoon = () => [60, 350, 900, 1800].forEach(ms => setTimeout(settle, ms));

/* ---------- talking to the Google Sheet ---------- */
const SAY = {
  offline: 'No internet connection.', slow: 'The connection is too slow right now.', server: 'Google Sheets had a problem.', busy: 'Google Sheets is busy.',
  setup: 'The Google link is not set up correctly yet. Check config.js and the web app access setting.', no_passcode: 'No passcode has been set in the Google Sheet yet.',
  passcode: 'That passcode is not right.', wait: 'Too many wrong tries. Please wait 15 minutes.', not_started: 'Saving starts on 1 January 2027.', closed: 'This year’s box is already open, so nothing can be changed.',
  sealed: 'Still sealed until 31 December.', together: 'This opens when you both hold your pearls.', too_many: 'That is the most special days it can keep.', amount: 'Please check the amount.', nothing: 'You have no entries to undo.', cancelled: 'That entry was discarded. Please enter it again.', name: 'Please enter a name.', bad_request: 'Something was not right. Please try again.'
};
const UNSURE = ['offline', 'slow', 'server', 'busy', 'setup']; // we cannot know whether the Sheet got it
let reqNo = 0, applied = 0;
async function send(body) {
  if (window.PEARLBOX_API) return window.PEARLBOX_API(body);
  if (!/^https:\/\/script\.google\.com\/(a\/)?(macros\/)([\w.-]+\/)?s\/[\w-]+\/exec$/.test(CFG.API_URL || '')) return { ok: false, error: 'setup' };
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
  try {
    // text/plain keeps this a simple request, which is what Apps Script web apps accept
    const r = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: stop.signal, redirect: 'follow', credentials: 'omit' });
    const text = await r.text();
    try { return JSON.parse(text); } catch (_) { return { ok: false, error: r.status >= 500 || r.status === 429 ? 'server' : 'setup' }; }
  } catch (_) { return { ok: false, error: stop.signal.aborted ? 'slow' : 'offline' }; } finally { clearTimeout(timer); }
}
async function api(action, data) {
  const n = ++reqNo, mode = S.mode, body = { action, mode, pass: S.auth.pass, device: S.auth.device, person: S.auth.person, ...data };
  let r = await send(body);
  if (!r.ok && (r.error === 'busy' || r.error === 'server')) { await wait(1200); r = await send(body); } // safe: every change carries its own id
  if (r.ok && n > applied && mode === S.mode) { applied = n; take(r); }
  return r;
}
function take(r) {
  if (r.device && r.device !== S.auth.device) { S.auth.device = r.device; if (S.auth.pass) store.set('auth', S.auth); }
  S.phase = r.phase; S.counts = r.counts; S.names = r.names; S.skew = r.now - Date.now(); S.startAt = r.startAt; S.openAt = r.openAt;
  S.v = r.v || 1; S.entries = r.entries || null; S.days = r.days || []; S.opened = !!r.opened; S.games = r.games || null; S.mine = r.mine || null; S.tiles = r.tiles || null; S.pushKey = r.pushKey || ''; if (r.aloneAt) S.aloneAt = r.aloneAt;
  store.set('cache.' + S.mode, { phase: S.phase, counts: S.counts, names: S.names, v: S.v, entries: S.entries, days: S.days, games: S.games, mine: S.mine, tiles: S.tiles });
  if (r.pendingSaved && S.draft) { dropDraft(); toast('Your last entry was saved after all.'); }
  paintHome(); paintReveal();
}
function fromCache() { const c = store.get('cache.' + S.mode); S.counts = c ? c.counts : { a: 0, b: 0 }; S.entries = c && c.entries || null; S.days = c && c.days || []; if (c) { S.phase = c.phase; S.names = c.names; S.v = c.v || 1; S.games = c.games || null; } S.mine = c && c.mine || null; S.tiles = c && c.tiles || null; }
async function refresh(quietly) {
  if (!S.auth.person || S.busy) return;
  const r = await api('state', S.draft && S.draft.mode === S.mode ? { pendingId: S.draft.id } : {});
  if (!r.ok) {
    if (r.error === 'passcode' || r.error === 'no_passcode') { S.auth = {}; store.set('auth', null); hello('pass', 'The passcode has changed. Please enter the new one.'); return; }
    if (!quietly) toast(SAY[r.error] + (UNSURE.includes(r.error) ? ' Showing what was last saved on this phone.' : ''));
    return;
  }
  S.undoOp = null; box.sync(); X.scores();
  if (S.mode === 'live' && S.phase === 'open') openingDay();
  if (S.v < 2) X.old();
}

/* ---------- small helpers ---------- */
let toastT;
function toast(text) { const t = $('toast'); clearTimeout(toastT); t.hidden = true; t.textContent = text; void t.offsetWidth; t.hidden = false; toastT = setTimeout(() => { t.hidden = true; }, 2600 + text.length * 28); }
const quiet = (t) => { $('quiet').textContent = t; };
const sheets = ['add', 'set', 'ask', 'more', 'board'];
function sheet(id) {
  sheets.forEach(s => { const on = s === id; $(s).classList.toggle('on', on); $(s).inert = !on; });
  $('dim').classList.toggle('on', !!id); $('nav').classList.toggle('away', !!id); $('stage').classList.toggle('still', !!id);
  if (!id) document.activeElement && document.activeElement.blur && document.activeElement.blur();
}
const SIGN = { INR: '₹', USD: '$' }, LOC = { INR: 'en-IN', USD: 'en-US' };
const money = (minor, c) => SIGN[c] + (minor / 100).toLocaleString(LOC[c], minor % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
const daysTo = (t) => Math.max(0, Math.ceil((t - nowIsh()) / 864e5));
const svg = (d, s, v) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('width', s); e.setAttribute('height', s); e.setAttribute('viewBox', '0 0 ' + v + ' ' + v); e.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); e.append(p); return e; };
const I = { lock: 'M4 8.5H14V15.5H4ZM6 8.5V5.5A3 3 0 0 1 12 5.5V8.5', again: 'M15 9A6 6 0 1 1 12.8 4.4M13 1.5V4.8H9.7', swap: 'M5 3L2 6L5 9M2 6H13M13 9L16 12L13 15M16 12H5' };
function dots(kind, size, gap) {
  const d = el('div', { className: 'dots' }); d.dataset.dots = kind; d.style.gap = gap + 'px'; d.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 4; i++) {
    const c = kind === 't' ? (i % 2 ? 'b' : 'a') : kind, u = el('u', { className: 'orb ' + c }), w = el('i', {}, u);
    w.style.width = w.style.height = size + 'px'; u.style.animationDelay = (-3.6 + i * .16 + (kind === 'b' ? .7 : kind === 't' ? 1.4 : 0)).toFixed(2) + 's'; d.append(w);
  }
  return d;
}
/* tap a name: its sealed pearls swap places and settle */
function tease(root) {
  const d = root.querySelector('.dots'); if (!d || calm()) return;
  const e = [...d.children], w = e[1].offsetLeft - e[0].offsetLeft, to = [2, 3, 1, 0], up = [-1, 1, -1, 1];
  e.forEach((x, i) => { const n = (to[i] - i) * w, h = up[i] * w * .8, T = (a, b) => 'translate(' + a + 'px,' + b + 'px)'; x.animate([{ transform: 'none' }, { transform: T(n / 2, h), easing: 'ease-in-out' }, { transform: T(n, 0), easing: 'ease-in-out' }, { transform: T(n / 2, -h) }, { transform: 'none' }], { duration: 820, easing: 'cubic-bezier(.4,0,.3,1)' }); });
}

/* ---------- the box ---------- */
const box = {
  L: 64, R: 327, B: 520, C: 50, TOP: 120, balls: [], anims: [], sprites: {},
  rad(n) { n = n === undefined ? this.balls.length : n; return n <= 20 ? 23 : Math.max(3.2, 23 * Math.sqrt(20 / n)); },
  count(k) { let n = 0; for (const b of this.balls) if (b.k === k) n++; return n; },
  order(a, b) { const out = [], n = a + b; let x = 0; for (let i = 0; i < n; i++) { const want = (i + 1) * a / n; if (x < a && (x < want - .35 || i - x >= b)) { out.push('a'); x++; } else out.push('b'); } return out; },
  fill(a, b, pour) {
    const known = S.entries && S.entries.length === a + b, kinds = known ? S.entries.map(e => e[0]) : this.order(a, b), n = kinds.length, r = this.rad(n), wide = this.R - this.L - 2 * r, cols = Math.max(1, Math.floor(wide / (2.05 * r)) + 1), gap = cols > 1 ? wide / (cols - 1) : 0;
    this.balls = kinds.map((k, i) => {
      const row = Math.floor(i / cols), x = this.L + r + (i % cols) * gap * .985 + (row % 2 ? r * .3 : 0) + ((i * 37) % 7) * .2;
      const y = pour ? 236 - row * 2.7 * r - (i % cols) * r * .9 : this.B - r - row * 1.9 * r;
      return { k, x: Math.min(this.R - r, x), y, px: Math.min(this.R - r, x), py: pour ? y - 1.4 : y, in: !pour };
    });
    this.balls.forEach((o, i) => { o.skin = known ? X.skinOf(S.entries[i], i) : null; });
    if (!pour) for (let i = 0; i < (n > 150 ? 160 : 700); i++) this.step();
    this.paint();
  },
  pairs(r) {
    const b = this.balls, out = []; const reach = 2.25 * r;
    if (b.length < 40) { for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) out.push(i, j); return out; }
    const grid = new Map(), key = (x, y) => x * 4096 + y;
    b.forEach((o, i) => { const k = key(Math.floor(o.x / reach), Math.floor(o.y / reach) + 2000), c = grid.get(k); c ? c.push(i) : grid.set(k, [i]); });
    for (const [k, c] of grid) {
      const gx = Math.floor(k / 4096), gy = k % 4096;
      for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) out.push(c[i], c[j]);
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const d = grid.get(key(gx + dx, gy + dy)); if (d) for (const i of c) for (const j of d) out.push(i, j); }
    }
    return out;
  },
  step() {
    const b = this.balls, r = this.rad(), cr = this.C - r, d2 = 4 * r * r;
    for (const o of b) { const vx = (o.x - o.px) * .988, vy = (o.y - o.py) * .988; o.px = o.x; o.py = o.y; o.x += vx; o.y += vy + .15; }
    const P = this.pairs(r), its = b.length > 150 ? 4 : 6;
    for (let n = 0; n < its; n++) {
      for (let q = 0; q < P.length; q += 2) {
        const A = b[P[q]], Z = b[P[q + 1]], dx = Z.x - A.x, dy = Z.y - A.y, s = dx * dx + dy * dy;
        if (s < d2) { const d = Math.sqrt(s) || .01, k = (2 * r - d) / d / 2; A.x -= dx * k; A.y -= dy * k; Z.x += dx * k; Z.y += dy * k; }
      }
      for (const o of b) {
        o.x = Math.max(this.L + r, Math.min(this.R - r, o.x)); o.y = Math.min(this.B - r, o.y);
        if (o.in) o.y = Math.max(316 + r, o.y); else if (o.y > 318 + r) o.in = true;
        const ex = o.x < this.L + this.C ? this.L + this.C : o.x > this.R - this.C ? this.R - this.C : 0, ey = this.B - this.C;
        if (ex && o.y > ey) { const dx = o.x - ex, dy = o.y - ey, d = Math.hypot(dx, dy); if (d > cr) { o.x = ex + dx / d * cr; o.y = ey + dy / d * cr; } }
      }
    }
  },
  /* fixed steps, so it moves the same at 60 and 120 frames a second */
  run() {
    cancelAnimationFrame(this.raf);
    if (calm()) { for (let i = 0; i < 500; i++) this.step(); return this.paint(); }
    let last = 0, acc = 0, still = 0; const H = 1000 / 180;
    const tick = (now) => {
      acc += Math.min(34, last ? now - last : 0); last = now;
      while (acc >= H) { this.step(); acc -= H; let v = 0; for (const o of this.balls) v = Math.max(v, Math.abs(o.x - o.px) + Math.abs(o.y - o.py)); still = v < .05 ? still + 1 : 0; }
      this.paint(acc / H);
      if (still < 45) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  async load() {
    for (const [k, src] of [['a', 'img/orbv.webp'], ['b', 'img/orbp.webp'], ...X.skins.map(n => [n, 'img/p-' + n + '.webp'])]) {
      const im = new Image(); im.src = src; try { await im.decode(); } catch (_) { continue; }
      const c = el('canvas'); c.width = c.height = 192; const x = c.getContext('2d'), g = x.createRadialGradient(96, 112, 30, 96, 112, 80);
      g.addColorStop(0, 'rgba(58,40,160,.42)'); g.addColorStop(1, 'rgba(58,40,160,0)'); x.fillStyle = g; x.fillRect(0, 0, 192, 192); x.drawImage(im, 24, 24, 144, 144); this.sprites[k] = c;
    }
    this.paint();
  },
  paint(f) {
    const c = $('pile'), k = Math.min(3, Math.max(2, (devicePixelRatio || 2) * scale)), W = Math.round(390 * k), H = Math.round(440 * k);
    if (c.width !== W) { c.width = W; c.height = H; }
    const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, -this.TOP * k); x.clearRect(0, this.TOP, 390, 440);
    const s = this.rad() * 2 * 192 / 144, a = f === undefined ? 1 : f;
    for (const o of this.balls) { const p = this.sprites[o.skin] || this.sprites[o.k]; if (!p) continue; const y = o.py + (o.y - o.py) * a; if (y < 150) continue; x.globalAlpha = y < 215 ? (y - 150) / 65 : 1; x.drawImage(p, o.px + (o.x - o.px) * a - s / 2, y - s / 2, s, s); }
    x.globalAlpha = 1;
  },
  part(n) { return document.querySelector('#home [data-h="' + n + '"]'); },
  track(name, total, keys, prop) { const e = this.part(name); if (e) this.anims.push(e.animate(keys.map(([ms, v, ez]) => ({ offset: Math.max(0, Math.min(1, ms / total)), [prop || 'transform']: v, easing: ez || 'linear' })), { duration: total, fill: 'both' })); },
  clear() { this.gen = (this.gen || 0) + 1; this.anims.forEach(a => { a.onfinish = null; a.cancel(); }); this.anims = []; clearTimeout(this.tm); if (this.land) this.land(); },
  end(ms) { this.tm = setTimeout(() => this.clear(), ms); },
  /* unlock, lift the lid, close, click. Transform and opacity only */
  cycle(open, close, total, startOpen) {
    const O = 'cubic-bezier(.2,1.2,.4,1)', IN = 'cubic-bezier(.5,0,.8,.45)', E = 'cubic-bezier(.2,.8,.3,1)', M = 'cubic-bezier(.3,0,.2,1)', up = 'translateY(-34px)', N = 'none';
    const s = startOpen, z = [total, N];
    this.track('shack', total, [...(s ? [[0, 'translateY(-16px)']] : [[0, N], [open, N, O], [open + 170, 'translateY(-16px)']]), [close + 240, 'translateY(-16px)', IN], [close + 330, N], z]);
    this.track('lid', total, [...(s ? [[0, up]] : [[0, N], [open + 90, N, M], [open + 390, up]]), [close - 40, up, IN], [close + 210, N, E], [close + 280, 'translateY(-2px)', IN], [close + 340, N], z]);
    this.track('lid', total, [...(s ? [[0, 0]] : [[0, 1], [open + 120, 1], [open + 350, 0]]), [close - 40, 0], [close + 110, 1], [total, 1]], 'opacity');
    for (const n of ['lidx', 'idol', 'pals']) this.track(n, total, [...(s ? [[0, up]] : [[0, N], [open + 90, N, M], [open + 390, up]]), [close - 40, up, IN], [close + 210, N, E], [close + 280, 'translateY(-2px)', IN], [close + 340, N], z]);
    this.track('lidx', total, [...(s ? [[0, 0]] : [[0, 1], [open + 120, 1], [open + 350, 0]]), [close - 40, 0], [close + 110, 1], [total, 1]], 'opacity');
    this.track('body', total, [[0, N], [close + 200, N, E], [close + 270, 'scale(1.006,.988)', E], [close + 460, N], z]);
    this.track('locks', total, [...(s ? [[0, 'translateY(8px)']] : [[0, N], [open + 90, N, M], [open + 330, 'translateY(8px)']]), [close + 60, 'translateY(8px)', M], [close + 210, N], [close + 320, N, E], [close + 400, 'translateY(3px) scale(1.12,.94)', E], [close + 510, 'scale(.97,1.04)', E], [close + 660, N], z]);
    this.track('halo', total, [[0, 'scale(.4)'], [close + 330, 'scale(.4)', E], [close + 800, 'scale(1.5)'], [total, 'scale(1.5)']]);
    this.track('halo', total, [[0, 0], [close + 320, 0], [close + 360, .95, E], [close + 800, 0], [total, 0]], 'opacity');
    this.track('sweep', total, [[0, 'translateX(-130px) skewX(-18deg)'], [close + 350, 'translateX(-130px) skewX(-18deg)', 'cubic-bezier(.4,0,.3,1)'], [close + 940, 'translateX(360px) skewX(-18deg)'], [total, 'translateX(360px) skewX(-18deg)']]);
  },
  fly(keys, opt) { for (const [id, k] of Object.entries(keys)) { const a = $(id).animate(k, { fill: 'none', ...opt }); this.anims.push(a); if (id === 'fy') this.flight = a; } },
  /* from the button, one clean toss into the box */
  toss(kind, top) {
    this.clear(); const skin = X.todaySkin(); X.snd('whoosh'); if (!calm()) X.snd('lock', 1230);
    this.land = () => { this.land = null; this.balls.push({ k: kind, skin, x: 262, y: 286, px: 261.6, py: 281.4, in: false }); this.run(); X.snd('pearl_' + kind, 120); X.cheer(kind); $('fo').style.backgroundImage = ''; };
    if (calm()) { this.land(); return; }
    $('fo').className = 'ly orb ' + kind; if (skin) $('fo').style.backgroundImage = 'url(img/p-' + skin + '.webp)';
    const T = 70, UP = 470, DN = 185, ALL = T + UP + DN, at = (ms) => ms / ALL, y = top - st;
    this.fly({
      fo: [{ offset: 0, opacity: 1, transform: 'scale(1.26)', easing: 'ease-out' }, { offset: at(T), opacity: 1, transform: 'scale(1.32,1.16)', easing: 'cubic-bezier(.3,0,.3,1)' }, { offset: at(T + 80), opacity: 1, transform: 'scale(1.16,1.34)', easing: 'cubic-bezier(.2,.6,.4,1)' }, { offset: at(T + UP), opacity: 1, transform: 'scale(1)' }, { offset: 1, opacity: 1, transform: 'scale(.98,1.03)' }],
      fx: [{ offset: 0, transform: 'translateX(195px)' }, { offset: at(T), transform: 'translateX(195px)' }, { offset: 1, transform: 'translateX(262px)' }],
      fy: [{ offset: 0, transform: 'translateY(' + y + 'px)' }, { offset: at(T), transform: 'translateY(' + y + 'px)', easing: 'cubic-bezier(.17,.67,.5,1)' }, { offset: at(T + UP), transform: 'translateY(208px)', easing: 'cubic-bezier(.5,0,.83,.67)' }, { offset: 1, transform: 'translateY(286px)' }]
    }, { duration: ALL });
    this.flight.onfinish = () => this.land && this.land();
    this.cycle(70, 900, 1920); this.end(1930);
  },
  /* the other phone saved something: its pearl drops in from above */
  drop(kind, n) {
    this.clear(); const mine = (S.entries || []).filter(e => e[0] === kind).slice(-n);
    if (calm()) { const { a, b } = S.counts; return this.fill(a, b); }
    this.cycle(0, 700 + n * 110, 1750 + n * 110);
    const gen = this.gen; for (let i = 0; i < n; i++) setTimeout(() => { if (gen !== this.gen) return; const x = 150 + ((i * 61) % 100); this.balls.push({ k: kind, skin: mine[i] ? X.skinOf(mine[i], i) : null, x, y: 170, px: x - .3, py: 167, in: false }); if (i === 0) { this.run(); X.cheer(kind); } X.snd('pearl_' + kind, 380, .7); }, 330 + i * 110);
    this.end(1760 + n * 110);
  },
  takeOut(kind) {
    this.clear();
    const i = this.balls.map(o => o.k).lastIndexOf(kind); if (i < 0) return;
    const o = this.balls[i]; let gone = false; const out = () => { if (gone) return; gone = true; this.balls.splice(this.balls.indexOf(o), 1); this.run(); };
    if (calm()) return out();
    $('fo').className = 'ly orb ' + kind; $('fo').style.backgroundImage = o.skin ? 'url(img/p-' + o.skin + '.webp)' : ''; setTimeout(out, 370); setTimeout(() => { $('fo').style.backgroundImage = ''; }, 1040);
    const k = this.rad() / 23, opt = { duration: 640, delay: 370 }, X = (v) => ({ transform: 'translateX(' + v.toFixed(1) + 'px)' }), Y = (v) => ({ transform: 'translateY(' + v.toFixed(1) + 'px)' });
    this.fly({ fx: [X(o.x), X(262 + (o.x - 262) * .3)] }, { ...opt, easing: 'ease-out' }); this.fly({ fy: [Y(o.y), Y(206)] }, { ...opt, easing: 'cubic-bezier(.3,.1,.3,1)' });
    this.fly({ fo: [{ offset: 0, opacity: 1, transform: 'scale(' + k + ')' }, { offset: .66, opacity: 1, transform: 'scale(1.06)' }, { offset: 1, opacity: 0, transform: 'scale(.2)' }] }, opt);
    this.cycle(0, 960, 1950); this.end(1960);
  },
  shake(e) {
    X.snd('shake');
    const r = $('stage').getBoundingClientRect(), x = e && e.clientX ? (e.clientX - r.left) / scale : 195;
    for (const o of this.balls) { if (!o.in) continue; const f = Math.max(.25, 1 - Math.abs(o.x - x) / 190); o.py = o.y + 5.4 * f; o.px = o.x - (o.x - x) * .012 * f; }
    this.run();
    if (!calm()) this.part('rattle').animate([0, -9, 8, -6, 4, -2, 0].map(d => ({ transform: 'rotate(' + d + 'deg)' })), { duration: 520, easing: 'ease-out' });
  },
  /* make the picture match the Sheet's count */
  sync(still) {
    if (!S.ready) return;
    const da = S.counts.a - this.count('a'), db = S.counts.b - this.count('b');
    if (!da && !db) return;
    if (this.land || this.hold) return void setTimeout(() => this.sync(), 1500);
    const n = da || db;
    if (!still && S.tab === 'home' && (!da || !db) && n > 0 && n <= 4) return this.drop(da ? 'a' : 'b', n);
    this.clear(); this.fill(S.counts.a, S.counts.b);
  },
  pour() {
    this.clear(); const n = S.counts.a + S.counts.b;
    if (calm()) return this.fill(S.counts.a, S.counts.b);
    if (!n || n > 90) this.fill(S.counts.a, S.counts.b); else { this.fill(S.counts.a, S.counts.b, true); this.run(); }
    const t = this.pourTime(n); this.cycle(0, t, t + 1000, true); this.end(t + 1010);
  },
  pourTime(n) { return !n || n > 90 ? 600 : Math.min(1500, 600 + Math.ceil(n / 5) * 85); }
};

/* ---------- Home ---------- */
function paintHome() {
  const test = S.mode === 'test', phase = test ? 'saving' : S.phase || (nowIsh() < S.startAt ? 'before' : nowIsh() < S.openAt ? 'saving' : 'open');
  $('chip').hidden = !test; X.update();
  const d = daysTo(phase === 'before' ? S.startAt : S.openAt), word = d + (d === 1 ? ' day' : ' days');
  $('days').textContent = phase === 'open' ? 'It’s open' : word;
  $('until').textContent = phase === 'before' ? 'until we start saving' : phase === 'open' ? 'see what we saved on Reveal' : 'until we open it together';
  $('undo').hidden = phase !== 'saving';
  const cards = $('cards'); cards.textContent = '';
  for (const p of ['a', 'b']) {
    const c = el('button', { className: 'card' }, el('div', { className: 'orb ' + p }), el('div', {}, el('div', { className: 'nm', textContent: nameOf(p) }), dots(p, 13, 6)));
    c.firstChild.style.cssText = 'width:44px;height:44px;flex:none'; c.lastChild.style.minWidth = 0; c.lastChild.lastChild.style.cssText += ';margin-top:8px;height:14px';
    c.setAttribute('aria-label', nameOf(p) + (phase === 'open' ? '' : ', total hidden until 31 December')); if (S.v > 1) c.firstChild.append(X.tick(p)); c.onclick = () => { tease(c); if (S.v > 1) X.days(); }; cards.append(c);
  }
  $('unsure').hidden = !(S.draft && S.draft.mode === S.mode); Grid.paint();
}
function go(tab) {
  if (tab === 'add') return openAdd();
  if (tab === S.tab) return;
  if (S.tab === 'reveal') show.stop();
  S.tab = tab; $('home').hidden = tab !== 'home'; $('reveal').hidden = tab !== 'reveal'; tabs(tab);
  if (tab === 'reveal') { glass.start(); paintReveal(); } else { glass.stop(); box.paint(); box.sync(); }
}
let hop = 0;
function tabs(tab) {
  document.querySelectorAll('#nav [data-tab]').forEach(b => { b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  $('drop').style.transform = 'translateX(' + { home: 0, add: 100, reveal: 200 }[tab] + '%)'; $('drop').firstElementChild.style.animation = (++hop % 2 ? 'sqA' : 'sqB') + ' .5s ease-out';
}

/* ---------- Add savings ---------- */
const plain = () => { const [w, d] = S.amt.split('.'); return (String(Number(w || 0)) + (d ? '.' + d : '')); };
const typed = () => { const [w, d] = S.amt.split('.'); return SIGN[S.cur] + Number(w || 0).toLocaleString(LOC[S.cur]) + (d !== undefined ? '.' + d : ''); };
function openAdd() {
  if (S.mode === 'live' && (S.phase === 'before' || S.phase === 'open')) return toast(S.phase === 'before' ? 'Saving starts on 1 January. To practise, tap Our savings and turn on test mode.' : SAY.closed);
  if (S.tab !== 'home') go('home');
  if (S.draft && S.draft.mode === S.mode) { S.amt = S.draft.amount; S.cur = S.draft.currency; $('note-in').value = S.draft.note || ''; S.step = 'check'; paintAdd(); trouble('This entry isn’t confirmed yet. Try again: it can’t be added twice.'); }
  else { S.step = 'type'; S.amt = ''; $('note-in').value = ''; paintAdd(); }
  tabs('add'); sheet('add');
}
function closeAdd() { if (S.busy) return; sheet(null); tabs('home'); paintHome(); }
function paintAdd() {
  const c = S.step === 'check';
  $('add-title').textContent = c ? 'Ready to seal?' : 'Add savings'; $('amount').textContent = typed();
  $('amount').style.fontSize = Math.min(64, 640 / Math.max(10, typed().length)) + 'px';
  $('type').hidden = c; $('check').hidden = !c; $('cur').hidden = c; $('menu').hidden = true; $('cur').setAttribute('aria-expanded', 'false');
  $('cur').replaceChildren(S.cur === 'INR' ? '₹ INR' : '$ USD', svg('M2.5 4.5L6 8L9.5 4.5', 12, 12));
  if (c) { $('note').classList.remove('bad'); $('note-t').textContent = 'Check the amount'; $('note-p').textContent = 'Once it’s saved, neither of you will see it again until 31 December 2027.'; $('seal').textContent = 'Seal it'; $('discard').hidden = !S.draft; $('note-in').hidden = S.v < 2; }
}
function trouble(text) { $('note-t').textContent = 'Not saved yet'; $('note-p').textContent = text; $('note').classList.remove('bad'); void $('note').offsetWidth; $('note').classList.add('bad'); $('seal').textContent = 'Try again'; $('discard').hidden = !S.draft; }
function key(k) {
  let a = S.amt;
  if (k === 'del') a = a.slice(0, -1);
  else if (k === '.') a = a.includes('.') ? a : (a || '0') + '.';
  else if (a.includes('.') ? a.split('.')[1].length < 2 : a.length < 8) a = a === '0' ? k : a + k;
  S.amt = a; paintAdd();
}
function dropDraft() { S.draft = null; store.set('draft', null); }
const holdAt = () => { const r = $('seal').getBoundingClientRect(), b = $('stage').getBoundingClientRect(); return (r.top - b.top) / scale; };
/* the button closes into a circle and waits as a pearl until the Sheet has answered */
function hold(on, top) {
  const p = $('pill'), h = $('held'), cy = top + 29; h.style.top = cy + 'px'; p.style.top = top + 'px'; h.firstElementChild.className = 'orb ' + me();
  $('seal').style.opacity = on ? 0 : 1;
  if (calm()) { h.style.opacity = on ? 1 : 0; return; }
  (hold.a || []).forEach(a => a.cancel());
  const k = [{ offset: 0, opacity: 1, clipPath: 'inset(0px 0px round 29px)', easing: 'cubic-bezier(.5,0,.15,1)' }, { offset: .74, opacity: 1, clipPath: 'inset(0px 146px round 29px)' }, { offset: 1, opacity: 0, clipPath: 'inset(0px 146px round 29px)' }];
  hold.a = on ? [p.animate(k, { duration: 390 }), p.firstElementChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: 'forwards' }), h.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 230, fill: 'both' })]
    : [h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'both' }), p.animate([...k].reverse().map((f, i) => ({ ...f, offset: [0, .26, 1][i] })), { duration: 330 })];
}
async function seal() {
  if (S.busy) return;
  const amount = plain(); if (!(Number(amount) > 0)) { S.step = 'type'; return paintAdd(); }
  S.busy = true; $('note-in').blur(); const lock = (b) => { ['change', 'add-x', 'discard', 'note-in'].forEach(i => { $(i).disabled = b; }); };
  lock(true);
  const old = S.draft && S.draft.mode === S.mode ? S.draft : null, note = S.v > 1 ? $('note-in').value.trim().slice(0, 80) : '', same = old && old.amount === amount && old.currency === S.cur && (old.note || '') === note;
  S.draft = { id: old ? old.id : uid(), rev: old ? old.rev + (same ? 0 : 1) : 1, mode: S.mode, person: old ? old.person : me(), amount, currency: S.cur, note };
  store.set('draft', S.draft); // kept only until the Sheet confirms, so nothing is lost if the app closes
  const top = holdAt(); hold(true, top);
  const { id, rev, person, currency } = S.draft, before = S.mine, [r] = await Promise.all([api('add', { id, rev, person, currency, amount, note }), wait(calm() ? 0 : 430)]);
  S.busy = false; lock(false);
  if (r.ok) {
    dropDraft(); S.amt = ''; $('note-in').value = '';
    (hold.a || []).forEach(a => a.cancel()); $('held').style.opacity = 0;
    sheet(null); tabs('home'); paintHome(); box.toss(person, top + 29); quiet('Saved and sealed until 31 December'); X.saved(person, !!note); if (currency === 'INR' && person === me()) Grid.saved(before);
    setTimeout(() => { $('seal').style.opacity = 1; $('amount').textContent = ''; S.step = 'type'; }, 650); setTimeout(() => box.sync(), 2300);
    return;
  }
  hold(false, top);
  if (UNSURE.includes(r.error)) trouble(SAY[r.error] + ' Your entry is still here. Trying again can’t add it twice.');
  else { dropDraft(); trouble(SAY[r.error] || SAY.bad_request); if (r.error === 'cancelled') $('seal').textContent = 'Seal it'; }
}
async function discard() {
  if (S.busy || !S.draft) return; S.busy = true; $('discard').disabled = true;
  const r = await api('cancel', { id: S.draft.id }); S.busy = false; $('discard').disabled = false;
  if (!r.ok) return trouble(SAY[r.error] + ' It couldn’t be discarded yet.');
  dropDraft(); closeAdd(); toast('Entry discarded.'); box.sync();
}

/* ---------- Undo ---------- */
function askUndo() {
  if (!S.counts[me()]) return toast(SAY.nothing);
  const yes = el('button', { className: 'vi big', textContent: 'Remove it' }), no = el('button', { className: 'gs big', textContent: 'Keep it' }), p = el('p', { textContent: 'Your most recent entry will be taken out of the box. Its amount stays hidden.' });
  const note = el('div', { className: 'note' }, p); p.style.margin = 0; note.style.margin = '14px 0 18px'; no.style.marginTop = '12px';
  $('ask').replaceChildren(bar('Remove your last entry?', () => { if (!S.busy) sheet(null); }), note, yes, no);
  no.onclick = () => { if (!S.busy) sheet(null); };
  yes.onclick = async () => {
    if (S.busy) return; S.busy = true; yes.disabled = no.disabled = true; yes.textContent = 'Removing…';
    S.undoOp = S.undoOp || uid(); const who = me(), r = await api('undo', { opId: S.undoOp, person: who });
    S.busy = false; yes.disabled = no.disabled = false; yes.textContent = 'Try again';
    if (!r.ok) { p.textContent = SAY[r.error] + (UNSURE.includes(r.error) ? ' Trying again will only remove one entry.' : ''); if (!UNSURE.includes(r.error)) S.undoOp = null; return; }
    S.undoOp = null; sheet(null); box.takeOut(who); quiet('Your last entry is removed'); setTimeout(() => box.sync(), 2300);
  };
  sheet('ask');
}
function bar(title, close) { const x = el('button', { className: 'gs x' }, svg('M3 3L13 13M13 3L3 13', 16, 16)); x.setAttribute('aria-label', 'Close'); x.onclick = close; return el('div', { className: 'bar' }, el('h2', { textContent: title }), x); }

/* ---------- Settings ---------- */
function settings() {
  const input = el('input', { className: 'field', id: 'set-name', value: S.names[me()] || '', maxLength: 14, autocomplete: 'off', enterKeyHint: 'done' });
  const label = el('label', { className: 'label', textContent: 'Your name', htmlFor: 'set-name' });
  const saveName = async () => { const name = input.value.trim(); if (!name || name === S.names[me()]) return; const r = await api('name', { person: me(), name }); toast(r.ok ? 'Name saved.' : SAY[r.error]); };
  input.onkeydown = (e) => { if (e.key === 'Enter') input.blur(); }; input.onchange = saveName;
  const sw = el('button', { className: 'row' }, el('span', {}, 'Test mode', el('small', { textContent: 'Practise saving and the reveal. Kept apart from your real savings.' })), el('span', { className: 'sw' }));
  sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(S.mode === 'test')); sw.onclick = () => { sw.setAttribute('aria-checked', String(S.mode !== 'test')); setTimeout(() => setMode(S.mode === 'test' ? 'live' : 'test'), 260); };
  const wipe = S.mode === 'test' ? el('button', { className: 'row', textContent: 'Delete all test entries' }) : null;
  if (wipe) wipe.onclick = async () => { wipe.disabled = true; const r = await api('clearTest', {}); wipe.disabled = false; if (!r.ok) return toast(SAY[r.error]); if (S.draft && S.draft.mode === 'test') dropDraft(); S.open = false; S.totals = null; sheet(null); paintHome(); paintReveal(); box.sync(true); toast('Test entries deleted.'); };
  const out = el('button', { className: 'row', textContent: 'Sign out of this phone' }); out.onclick = async () => {
    if (S.draft) return toast('Finish or discard your unsaved entry first.');
    out.disabled = true; await Promise.race([X.quit(), wait(1500)]); ['auth', 'cache.live', 'cache.test', 'mode', 'totals', 'notes', 'seen', 'games', 'push'].forEach(k => store.set(k, null)); location.reload();
  };
  $('set').replaceChildren(...[bar('Settings', () => sheet(null)), label, input, ...X.rows(), sw, ...X.trySeasons(), wipe, out].filter(Boolean)); sheet('set');
}
function setMode(mode) {
  S.mode = mode; store.set('mode', mode); S.open = false; S.totals = null; S.phase = null; X.force = null; applied = reqNo; glass.open = false; fromCache(); sheet(null); paintHome(); paintReveal();
  if (S.tab === 'home') box.pour(); refresh(); toast(mode === 'test' ? 'Test mode is on. Nothing here is real.' : 'Test mode is off. This is your real box.');
}

/* ---------- Reveal ---------- */
let glass;
const strip = Array.from({ length: 30 }, (_, i) => i % 10).join('\n');
function reels(minor, cur, id, max, room) {
  const text = money(minor, cur), W = (c) => (c >= '0' && c <= '9' ? .61 : c === ',' || c === '.' ? .27 : .64), em = [...text].reduce((s, c) => s + W(c), 0);
  const box_ = el('div', { className: 'reels' }); box_.style.fontSize = Math.min(max, room / em).toFixed(1) + 'px'; box_.setAttribute('aria-hidden', 'true');
  for (const c of text) { const d = c >= '0' && c <= '9', inner = el('div', { textContent: d ? strip : c }); inner.dataset.reel = id; if (d) inner.style.transform = 'translateY(' + (-(20 + +c) * 1.2).toFixed(1) + 'em)'; const w = el('div', {}, inner); w.style.width = W(c) + 'em'; box_.append(w); }
  return box_;
}
function paintReveal() {
  const T = S.totals, on = S.open && !!T, any = (c) => T && (T.a[c] + T.b[c] > 0), sums = $('sums'); glass.open = on; $('reveal').classList.toggle('opened', on);
  if (on && !S.rcur) S.rcur = any('USD') && !any('INR') ? 'USD' : 'INR';
  $('rtitle').textContent = on ? 'What we saved\nin 2027' : 'Opens on\n31 December'; $('links').hidden = on; $('halo').hidden = !on;
  $('cur2').hidden = !(on && any('USD') && any('INR')); $('cur2').replaceChildren(S.rcur === 'USD' ? '$ USD' : '₹ INR', svg(I.swap, 16, 18)); $('cur2').setAttribute('aria-label', 'Show ' + (S.rcur === 'USD' ? 'rupees' : 'dollars'));
  const test = S.mode === 'test', live = S.phase === 'open';
  $('go').replaceChildren(svg(on ? I.again : I.lock, 17, 18), on ? 'Replay' : test ? 'Try the reveal' : live ? (S.opened || S.v < 2 ? 'Open the box' : 'Open it together') : 'Sealed'); $('notes-b').hidden = !on || !S.notes.length;
  sums.textContent = '';
  for (const p of ['a', 'b']) {
    const orb = el('div', { className: 'orb ' + p }); orb.style.cssText = 'width:32px;height:32px;flex:none';
    const head = el('div', {}, orb, el('div', { className: 'nm', textContent: nameOf(p) })); head.style.cssText = 'display:flex;align-items:center;gap:10px'; head.lastChild.style.minWidth = 0;
    const num = el('div', { className: 'num' }); num.style.cssText = 'margin-top:14px;height:33px'; num.setAttribute('role', 'img'); num.setAttribute('aria-label', on ? money(T[p][S.rcur], S.rcur) : 'Hidden until 31 December');
    fillNum(num, p, on, 27, 133, 15, 7, 9);
    const c = el('div', { className: 'card' }, head, num); c.style.minWidth = 0; c.onclick = () => { if (!S.open) tease(c); }; sums.append(c);
  }
  const t = $('total'); t.textContent = ''; t.setAttribute('role', 'img'); t.setAttribute('aria-label', on ? money(T.a[S.rcur] + T.b[S.rcur], S.rcur) : 'Hidden until 31 December'); fillNum(t, 't', on, 51, 300, 24, 11, 22);
  if (S.tab === 'reveal' && S.ready) glass.start();
}
function fillNum(root, id, on, max, room, size, gap, top) {
  const T = S.totals, d = el('div', {}, dots(id, size, gap)); d.dataset.pl = id; d.style.cssText = 'position:absolute;left:0;top:' + top + 'px;opacity:' + (on ? 0 : 1);
  if (on) { const r = reels(id === 't' ? T.a[S.rcur] + T.b[S.rcur] : T[id][S.rcur], S.rcur, id, max, room); if (id === 't') r.style.cssText += ';position:absolute;left:0;bottom:0'; root.append(r); }
  root.append(d);
}
async function pressGo() {
  if (S.open) { X.snd('win', 1500); return show.play(); }
  const live = S.mode !== 'test';
  if (live && S.phase !== 'open') { glass.poke(0, .7); const d = daysTo(S.openAt); return toast('Still sealed. It opens in ' + d + (d === 1 ? ' day.' : ' days.')); }
  if (S.v > 1 && !(live && S.opened)) return X.duo();
  openBox();
}
async function openBox() {
  if (S.busy) return; S.busy = true; $('go').disabled = true;
  const r = await api('reveal', {}); S.busy = false; $('go').disabled = false;
  if (!r.ok) { toast(SAY[r.error] || SAY.bad_request); return false; }
  S.totals = r.totals; S.notes = r.notes || []; S.rcur = null; if (S.mode === 'live') { store.set('totals', r.totals); store.set('notes', S.notes); store.set('seen', true); }
  box.sync(true); X.snd('win', 1500); show.play(); return true;
}
/* On 31 December each phone goes to the opening by itself. Once opened, it shows the result straight away */
async function openingDay() {
  if (S.open || S.busy || X.duoOn()) return;
  if (store.get('seen')) { const t = store.get('totals'); if (t) { S.totals = t; S.notes = store.get('notes') || []; S.open = true; paintReveal(); } const r = await api('reveal', {}); if (r.ok) { S.totals = r.totals; S.notes = r.notes || []; store.set('totals', r.totals); store.set('notes', S.notes); S.open = true; paintReveal(); } return; }
  if (openingDay.asked) return; openingDay.asked = true;
  if ($('add').classList.contains('on')) sheet(null);
  await wait(900); go('reveal'); await wait(700); pressGo();
}
function flipCur() {
  S.rcur = S.rcur === 'USD' ? 'INR' : 'USD'; show.stop(); paintReveal(); glass.poke(1, .6);
  if (!calm()) document.querySelectorAll('#reveal [data-reel]').forEach((e, i) => { const end = getComputedStyle(e).transform; if (e.textContent.length > 2) e.animate([{ transform: 'translateY(-12em)' }, { transform: end }], { duration: 620 + (i % 8) * 50, easing: 'cubic-bezier(.12,.75,.16,1.015)' }); });
}

/* ---------- 31 December: the box opens ---------- */
const show = {
  raf: 0, ent: [], later: [], dot_: {},
  stop() { cancelAnimationFrame(this.raf); this.ent.forEach(a => a.cancel()); this.ent = []; this.later.forEach(clearTimeout); this.later = []; $('show').hidden = true; glass.covered = false; },
  play() {
    this.stop();
    if (calm() || !box.balls.length) { S.open = true; paintReveal(); return; }
    this.P = Object.fromEntries(['night', 'beam', 'box', 'box2', 'cv', 'lid', 'shack', 'lock', 'wave', 'skip'].map(n => [n, document.querySelector('#show [data-c="' + n + '"]')]));
    $('show').style.opacity = 1; $('show').hidden = false; let t0 = 0, turned = false; this.frame(0);
    const tick = (now) => {
      t0 = t0 || now; const t = (now - t0) / 1000;
      if (t > 6.15) { $('show').hidden = true; glass.covered = false; return; }
      this.frame(t);
      if (t > 5.35 && !turned) { turned = true; S.open = true; paintReveal(); this.enter(); }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  skip() { this.stop(); S.open = true; paintReveal(); },
  frame(t) {
    const cl = (v) => Math.max(0, Math.min(1, v)), E = (a, d) => cl((t - a) / d), out = (k) => 1 - Math.pow(1 - k, 3), io = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    const P = this.P, set = (n, tr, op) => { const s = P[n].style; if (tr !== null) s.transform = tr; if (op !== undefined) s.opacity = op; };
    glass.covered = t > .6 && t < 5.4;
    set('night', null, out(E(0, .55)));
    const bk = out(E(.15, .7)), gone = E(3, .55), shake = t > 1 && t < 1.42 ? Math.sin(t * 74) * 3.2 * Math.sin((t - 1) / .42 * Math.PI) : 0;
    const by = 90 + (1 - bk) * 90 + gone * gone * 60, bt = 'translate(' + shake.toFixed(2) + 'px,' + by.toFixed(2) + 'px) scale(' + (.92 + .08 * bk - .1 * gone).toFixed(4) + ')';
    set('box', bt, bk * (1 - gone)); set('box2', bt, bk * (1 - gone));
    const fl = E(1.62, .62), fall = 'translateY(' + (fl * fl * 330).toFixed(1) + 'px) rotate(' + (fl * 34).toFixed(1) + 'deg)', fade = 1 - cl(fl * 1.6 - .6);
    set('shack', fall + ' translateY(' + (-17 * out(E(1.42, .14))).toFixed(1) + 'px)', fade); set('lock', fall, fade);
    const li = out(E(1.72, .75)); set('lid', 'translate(' + (-46 * li).toFixed(1) + 'px,' + (-128 * li).toFixed(1) + 'px) rotate(' + (-26 * li).toFixed(1) + 'deg)', 1 - cl(li * 1.7 - .7));
    set('beam', 'scale(' + (.5 + .7 * out(E(1.72, 1))).toFixed(3) + ')', out(E(1.72, .5)) * (1 - E(3, .8)) * .85);
    const wv = E(5.12, .62); set('wave', 'scale(' + (wv * wv * (3 - 2 * wv) * 4.6).toFixed(3) + ')'); set('skip', null, 1 - E(4.8, .3)); $('show').style.opacity = 1 - E(5.8, .34);

    /* the pearls: out of the box, into two linked rings of light, then one pearl */
    const cv = P.cv, k = Math.min(2.5, Math.max(2, (devicePixelRatio || 2) * scale)); if (cv.width !== Math.round(390 * k)) { cv.width = Math.round(390 * k); cv.height = Math.round(844 * k); }
    const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, 390, 844);
    if (t < .15 || t > 5.75) return;
    const X0 = 195, Y0 = 246, b = box.balls, N = b.length, nn = { a: 0, b: 0 }, tot = { a: box.count('a'), b: box.count('b') };
    const m = 1 - Math.pow(E(4.35, .8), 2.4), R = 96 * m, c = 57 * m, th = .55 + t * .62, sp = 1.5 * t + 2.6 * Math.pow(Math.max(0, t - 3.7), 2);
    const slot = (w, ph) => { const q = th + (w === 'a' ? 0 : 1.5708), s = Math.sin(ph) * R, z = s * Math.cos(q), y = s * Math.sin(q), f = 1 / (1 - z / 620); return [X0 + ((w === 'a' ? -c : c) + Math.cos(ph) * R) * f, Y0 + y * f, z, f]; };
    const gap = Math.min(.08, 1 / N), tail = out(E(2.9, .8)) * (1 - E(5, .2)), r = box.rad(), slim = Math.min(15, Math.max(5, 300 / Math.max(tot.a, tot.b, 1))), gn = Math.max(1, Math.min(11, Math.round(170 / N))), draw = [];
    x.globalCompositeOperation = 'lighter';
    b.forEach((o, i) => {
      const j = nn[o.k]++, ph = j / tot[o.k] * 6.28318 + sp, e = io(E(1.85 + i * gap, 1.15)), Q = slot(o.k, ph), sx = o.x + shake, sy = o.y + by, mx = X0 + (sx - X0) * .35, u = 1 - e;
      const px = u * u * sx + 2 * e * u * mx + e * e * Q[0], py = u * u * sy + 2 * e * u * 330 + e * e * Q[1], rr = (r + (slim - r) * e) * (1 + (Q[3] - 1) * e) * (.55 + .45 * m); draw.push([o.skin && box.sprites[o.skin] ? o.skin : o.k, px, py, Q[2] * e, rr]);
      if (tail > .01) { const g = this.dot(o.k), step = Math.min(.12, 6.28318 / tot[o.k] / gn); for (let n = 1; n <= gn; n++) { const q = slot(o.k, ph - n * step), s = Math.max(9, rr) * (1.5 - n * .085); x.globalAlpha = tail * .5 * (1 - n / (gn + 1.5)); x.drawImage(g, q[0] - s, q[1] - s, 2 * s, 2 * s); } }
    });
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = bk * (1 - E(5.1, .16));
    draw.sort((p, q) => p[3] - q[3]).forEach(([w, px, py, , rr]) => { const s = box.sprites[w], d = rr * 2 * 192 / 144; if (s) x.drawImage(s, px - d / 2, py - d / 2, d, d); });
    const fk = E(4.75, .42); if (fk > 0) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = 1; const s = 20 + 120 * fk * fk; x.drawImage(this.dot('w'), X0 - s, Y0 - s, 2 * s, 2 * s); x.globalCompositeOperation = 'source-over'; }
  },
  dot(w) {
    if (this.dot_[w]) return this.dot_[w];
    const c = el('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), g = x.createRadialGradient(48, 48, 0, 48, 48, 48), k = { a: '150,132,255', b: '255,140,200', w: '255,240,252' }[w];
    g.addColorStop(0, 'rgba(' + k + ',1)'); g.addColorStop(.35, 'rgba(' + k + ',.5)'); g.addColorStop(1, 'rgba(' + k + ',0)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); return (this.dot_[w] = c);
  },
  /* the numbers: pearls give way to rolling digits, then both savings fall into one total */
  enter() {
    const q = (s) => document.querySelector('#reveal ' + s), all = (s) => [...document.querySelectorAll('#reveal ' + s)], B = 'cubic-bezier(.2,1.15,.35,1)';
    const add = (e, k, o) => { if (e) this.ent.push(e.animate(k, { fill: 'backwards', ...o })); };
    [420, 330, 560, 700].forEach((delay, i) => add(q('[data-r="' + i + '"]'), i === 1 ? [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 0, transform: 'translateY(34px)' }, { opacity: 1, transform: 'none' }], { duration: 760, delay, easing: B }));
    add($('cur2'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 7300 });
    const START = [1300, 1750, 4250], LEN = [1250, 1250, 1650], GAP = [80, 80, 150];
    ['a', 'b', 't'].forEach((id, i) => {
      add(q('[data-pl="' + id + '"]'), [{ offset: 0, opacity: 1, transform: 'none' }, { offset: .9, opacity: 1, transform: 'none' }, { offset: 1, opacity: 0, transform: 'scale(.7)' }], { duration: START[i] + 60 });
      all('[data-reel="' + id + '"]').forEach((e, j) => {
        const end = getComputedStyle(e).transform, digit = e.textContent.length > 2, delay = START[i] + j * GAP[i];
        add(e, digit ? [{ transform: 'translateY(0)' }, { transform: end }] : [{ transform: 'translateY(1.2em)' }, { transform: 'none' }], { duration: digit ? LEN[i] + j * GAP[i] * .4 : 520, delay, easing: digit ? 'cubic-bezier(.12,.75,.16,1.015)' : B });
        add(e.parentElement, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay });
      });
    });
    const arc = (w, x, y) => { const k = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; k.push({ opacity: i > 23 ? 0 : 1, transform: 'translate(' + (3 * u * t * t * x * .9 + t * t * t * x).toFixed(1) + 'px,' + (3 * u * u * t * -70 + 3 * u * t * t * y * .35 + t * t * t * y).toFixed(1) + 'px) scale(' + (1 + .25 * Math.sin(t * Math.PI)).toFixed(3) + ')' }); } add(q('[data-mg="' + w + '"]'), k, { duration: 720, delay: 3560, fill: 'none', easing: 'cubic-bezier(.5,0,.6,1)' }); };
    arc('a', 96, 254); arc('b', -85, 254);
    add(q('[data-mg="flash"]'), [{ opacity: 0, transform: 'scale(.15)' }, { offset: .25, opacity: 1, transform: 'scale(.7)' }, { opacity: 0, transform: 'scale(1.7)' }], { duration: 800, delay: 4220, easing: 'ease-out' });
    add(q('[data-r="3"]'), [{ transform: 'none' }, { offset: .3, transform: 'scale(1.03,.97)' }, { offset: .65, transform: 'scale(.995,1.01)' }, { transform: 'none' }], { duration: 520, delay: 4250, fill: 'none' });
    add(q('[data-mg="sheen"]'), [{ transform: 'translateX(-160px) skewX(-18deg)' }, { transform: 'translateX(420px) skewX(-18deg)' }], { duration: 1000, delay: 7150, easing: 'cubic-bezier(.4,0,.3,1)' });
    add(q('[data-r="4"]'), [{ transform: 'none' }, { offset: .35, transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 620, delay: 7100, fill: 'none', easing: 'ease-out' });
    this.later = [[1300, 0, .6], [4250, 1, 1], [7100, 1, 1], [7100, 0, 1]].map(([ms, i, f]) => setTimeout(() => glass.poke(i, f), ms));
  }
};

/* ---------- first launch ---------- */
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isPhone = /iPhone|iPod/.test(navigator.userAgent);
function hello(step, message) {
  const h = $('hello'); show.stop(); glass.stop(); sheet(null); $('home').hidden = $('reveal').hidden = $('nav').hidden = true; h.hidden = false; S.ready = false; h.textContent = ''; logo(true);
  const err = el('p', { className: 'err', textContent: message || '' }); err.setAttribute('role', 'alert');
  if (step === 'install') {
    const li = (d, t) => el('li', {}, svg(d, 26, 22), el('span', { textContent: t })), skip = el('button', { className: 'link', textContent: 'Continue in the browser instead' }); skip.onclick = () => hello('pass');
    h.append(el('h1', { textContent: 'Put Pearlbox on your Home Screen' }), el('ul', { className: 'steps' }, li('M11 3V14M7 6.5L11 2.5L15 6.5M6 10H4.5V19H17.5V10H16', 'Tap Share in Safari'), li('M4 4H18V18H4ZM11 8V14M8 11H14', 'Choose Add to Home Screen, then Add'), li('M11 3A8 8 0 1 0 11.01 3M8 11L10.5 13.5L14.5 8.5', 'Open Pearlbox from its new icon')), skip);
  } else if (step === 'pass') {
    const i = el('input', { className: 'field secret', type: 'text', id: 'pass', placeholder: 'Passcode', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'go' }), b = el('button', { className: 'vi big', textContent: 'Continue', type: 'submit' }), f = el('form', {}, i, b); b.style.marginTop = '14px'; i.setAttribute('aria-label', 'Passcode'); i.setAttribute('autocorrect', 'off');
    f.onsubmit = async (e) => {
      e.preventDefault(); const pass = i.value.trim(); if (!pass || b.disabled) return; b.disabled = true; b.textContent = 'Checking…'; err.textContent = '';
      S.auth = { pass, device: S.auth.device }; const r = await api('state', {}); b.disabled = false; b.textContent = 'Continue';
      if (!r.ok) { err.textContent = SAY[r.error]; i.animate && !calm() && f.animate([{ transform: 'none' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 260 }); return; }
      i.blur(); hello('who');
    };
    h.append(el('h1', { textContent: 'Welcome to Pearlbox' }), el('p', { textContent: 'Enter the passcode you two share.' }), f, err);
  } else {
    let who = null; const pick = {}, i = el('input', { className: 'field', id: 'who-name', placeholder: 'Your name', maxLength: 14, autocomplete: 'off', enterKeyHint: 'done' }), b = el('button', { className: 'vi big', textContent: 'Open my box', type: 'submit' }), f = el('form', {}, i, b), row = el('div', { className: 'who' });
    i.setAttribute('aria-label', 'Your name'); b.style.marginTop = '14px'; b.disabled = true;
    for (const p of ['a', 'b']) { const c = el('button', { type: 'button' }, el('img', { src: 'img/pal_' + p + '.webp', alt: '' }), el('span', { textContent: S.names[p] || (p === 'a' ? 'Violet pearl' : 'Pink pearl') })); c.setAttribute('aria-pressed', 'false'); c.onclick = () => { who = p; for (const k in pick) pick[k].setAttribute('aria-pressed', String(k === p)); i.value = S.names[p] || ''; b.disabled = false; }; pick[p] = c; row.append(c); }
    f.onsubmit = async (e) => {
      e.preventDefault(); if (!who) { err.textContent = 'Choose your pearl first.'; return; } const name = i.value.trim(); if (!name) { err.textContent = SAY.name; return; }
      b.disabled = true; if (name !== S.names[who]) { const r = await api('name', { person: who, name }); if (!r.ok) { b.disabled = false; err.textContent = SAY[r.error]; return; } }
      S.auth.person = who; store.set('auth', S.auth); i.blur(); fit(); enterHome();
    };
    h.append(el('h1', { textContent: 'Which one is you?' }), el('p', { textContent: 'Your partner takes the other on their phone.' }), row, f, err);
  }
}

/* ---------- opening animation ---------- */
const white = (on) => $('white').classList.toggle('off', !on); // the strip behind the clock stays lavender always: iPhone keeps whichever colour it sees first
function logo() { // the stack, resting above the first-launch screens
  $('splash').hidden = false; $('splash').style.pointerEvents = 'none'; $('mark').style.cssText = 'transform:translateY(-218px) scale(.62)'; white(false);
}
async function opening(ready) {
  if (!calm() && !(S.auth.pass && S.auth.person)) await wait(700);
  ready();
}
function enterHome() {
  const S0 = $('splash'), fromHello = !$('hello').hidden, home = S.tab === 'home'; $('hello').hidden = true; $('nav').hidden = false; tabs(S.tab); S.ready = true; paintHome(); paintReveal(); refresh(true);
  const g = calm() || !home ? null : new Cash($('cash'));
  if (!g || g.dead) { $('home').hidden = !home; white(false); S0.hidden = true; return box.pour(); }
  // the notes play first; Home waits behind them, already painted
  const nav = $('nav'), pals = $('pals'), sat = pals.style.display !== 'none', seat = X.season === 'christmas' ? 232 : 238, n = S.counts.a + S.counts.b, L = Cash.T0 + box.pourTime(n) / 1000, page = fromHello ? [.80, .78, .99] : [1, 1, 1];
  $('home').hidden = nav.hidden = true; box.hold = true; box.balls = []; box.paint(); S0.hidden = false; S0.style.pointerEvents = 'auto';
  let t = 0, last = 0, fast = 1, met = 0, woke = false, q = Math.min(2, Math.max(1.5, devicePixelRatio || 2)) * scale, ema = 14, lag = 0; const cv = $('cash');
  const size = () => { cv.width = Math.round(390 * q); cv.height = Math.round(844 * q); };
  const meet = (now) => { // the glass box is whole: the real one, with everything around it, takes its place
    met = now; S0.style.pointerEvents = 'none'; $('home').hidden = S.tab !== 'home'; nav.hidden = false; white(false); if (sat) pals.style.opacity = 0;
    const fl = $('float'); fl.style.animation = 'none'; void fl.offsetWidth; setTimeout(() => { fl.style.animation = ''; }, L * 1000 - Cash.T0 * 1000 + 500);
    document.querySelectorAll('#home .head,#home .count,#cards,#shadow').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: (e.id ? 60 : Math.max(0, (L - Cash.T0) * 1000 - 260)) + i * 60, fill: 'backwards', easing: 'cubic-bezier(.2,.9,.3,1)' }));
    box.part('body').parentElement.querySelectorAll('[data-h="body"]').forEach(e => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }));
    box.part('rattle').animate([{ opacity: 0, transform: 'translateY(-26px) scale(.7)' }, { offset: .7, opacity: 1, transform: 'translateY(2px) scale(1.04)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: Math.max(0, (L - Cash.T0) * 1000 - 330), fill: 'backwards', easing: 'cubic-bezier(.3,0,.3,1)' });
    nav.animate([{ transform: 'translateY(130px)' }, { transform: 'none' }], { duration: 620, delay: 120, fill: 'backwards', easing: 'cubic-bezier(.3,1.1,.4,1)' });
    box.hold = false; box.pour();
  };
  const done = () => { S0.hidden = true; pals.style.opacity = ''; const x = g.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.replaceWith(el('canvas', { id: 'cash' })); $('mark').getAnimations().forEach(a => a.cancel()); $('mark').style.opacity = 0; };
  const frame = (now) => {
    const raw = last ? now - last : 16, dt = Math.min(.034, raw / 1000); last = now;
    t = met ? Math.max(t, Cash.T0 + (now - met) / 1000) : t + dt * fast;
    if (raw < 200 && ++lag > 4) { ema = ema * .85 + raw * .15; if (ema > 21 && q > 1.1 * scale) { q *= .8; ema = 15; lag = 0; size(); } } // a slower phone gets fewer pixels, never fewer frames
    if (!met && t >= Cash.T0) { t = Cash.T0; meet(now); }
    if (sat && !woke && t > L + .01) { woke = true; X.seat(); pals.style.opacity = ''; pals.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130 }); }
    const s = Cash.pose(t, L, sat ? { a: [250, seat], b: [302, seat] } : null), k = fromHello ? 1 : Math.min(1, Math.max(0, (t - Cash.T0) / .5)); s.page = page.map((v, i) => v + ([.80, .78, .99][i] - v) * k); g.draw(s);
    if (t < s.end && S.tab === 'home') requestAnimationFrame(frame); else done();
  };
  S0.onpointerdown = () => { fast = 2.6; }; size(); g.draw({ ...Cash.pose(0, L), page });
  const go = () => { $('mark').style.opacity = 0; requestAnimationFrame(frame); };
  if (!fromHello) return void setTimeout(go, 120);
  cv.style.opacity = 0; $('mark').animate([{ transform: 'translateY(-218px) scale(.62)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = () => { cv.style.opacity = 1; go(); };
}

/* ---------- start ---------- */
function wire() {
  document.querySelectorAll('#nav [data-tab]').forEach(b => { b.onclick = () => go(b.dataset.tab); });
  $('open-settings').onclick = settings; $('undo').onclick = askUndo; $('shake').onpointerdown = (e) => box.shake(e); $('unsure').onclick = openAdd;
  $('dim').onclick = () => { if (!S.busy) ($('add').classList.contains('on') ? closeAdd() : sheet(null)); };
  $('add-x').onclick = closeAdd; $('cur').onclick = () => { const m = $('menu'); m.hidden = !m.hidden; $('cur').setAttribute('aria-expanded', String(!m.hidden)); if (!m.hidden) menu(); };
  $('save').onclick = () => { if (Number(S.amt) > 0) { S.step = 'check'; paintAdd(); } else toast('Enter an amount first.'); };
  $('change').onclick = () => { S.step = 'type'; paintAdd(); }; $('seal').onclick = seal; $('discard').onclick = discard; $('go').onclick = pressGo; $('cur2').onclick = flipCur; $('skip').onclick = () => show.skip();
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del']) { const b = el('button', { textContent: k === 'del' ? '⌫' : k }); if (k === 'del') b.setAttribute('aria-label', 'Delete'); if (k === '.') b.setAttribute('aria-label', 'Decimal point'); b.onclick = () => key(k); $('keys').append(b); }
  // focusing a field must never leave the page shifted
  const typing = () => !!document.activeElement && document.activeElement.tagName === 'INPUT';
  // iPhone slides the page by itself to show a field, so move only as far as is still needed
  const room = () => {
    if (!typing()) return; const v = window.visualViewport, f = document.activeElement; if (!v) return;
    const at = (n) => { let y = 0; for (; n && n !== $('stage'); n = n.offsetParent) y += n.offsetTop; return y * scale; }, box_ = f.form || f;
    const need = Math.max(0, Math.min(at(f) - 16, at(box_) + box_.offsetHeight * scale + 16 - v.height));
    $('stage').style.setProperty('--kb', -need / scale + 'px'); document.documentElement.style.setProperty('--pan', v.offsetTop + 'px');
  };
  if (window.visualViewport) ['resize', 'scroll'].forEach(n => visualViewport.addEventListener(n, room));
  document.addEventListener('focusin', () => { if (typing()) { room(); ['stage', 'bg'].forEach(n => $(n).classList.add('typing')); } }); document.addEventListener('focusout', () => setTimeout(() => ['stage', 'bg'].forEach(n => $(n).classList.toggle('typing', typing())), 280));
  const still = () => { if (typing()) return; for (const n of [document.scrollingElement, document.body, $('stage')]) if (n && (n.scrollTop || n.scrollLeft)) { n.scrollTop = 0; n.scrollLeft = 0; } if (scrollX || scrollY) scrollTo(0, 0); };
  document.addEventListener('scroll', still, true); document.addEventListener('focusout', () => setTimeout(still, 60));
  addEventListener('resize', () => { fit(); settleSoon(); }); addEventListener('orientationchange', () => { fit.h = 0; settleSoon(); }); addEventListener('pageshow', settleSoon); addEventListener('focusout', settleSoon); document.addEventListener('visibilitychange', () => { if (!document.hidden) { fit(); settleSoon(); } });
  if (window.visualViewport) visualViewport.addEventListener('resize', settleSoon); setInterval(settle, 1500);
  let away = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { away = Date.now(); glass.stop(); } else { if (S.tab === 'reveal' && S.ready) glass.start(); paintHomeIfReady(); if (Date.now() - away > 15000) refresh(true); } });
  setInterval(() => { if (document.hidden || !S.ready || S.busy) return; paintHomeIfReady(); if (S.mode === 'live' && ((S.phase === 'saving' && nowIsh() >= S.openAt) || (S.phase === 'before' && nowIsh() >= S.startAt))) refresh(true); }, 30000);
  setInterval(() => { if (!document.hidden && S.ready && !$('dim').classList.contains('on')) refresh(true); }, 120000);
  document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault());
}
let lastDays = ''; function paintHomeIfReady() { if (!S.ready) return; const d = String(daysTo(S.phase === 'before' ? S.startAt : S.openAt)); if (d !== lastDays) { lastDays = d; paintHome(); } }
function menu() {
  $('menu').replaceChildren(...[['INR', 'Rupees'], ['USD', 'Dollars']].map(([c, n]) => { const b = el('button', {}, el('span', { textContent: n }), el('span', { textContent: SIGN[c] })); b.setAttribute('aria-pressed', String(c === S.cur)); b.onclick = () => { S.cur = c; store.set('cur', c); paintAdd(); }; return b; }));
}
async function start() {
  fit(); glass = new Glass(calm); glass.add($('shape0'), $('still0'), false); glass.add($('shape1'), $('still1'), true);
  X.arcade(() => glass);
  wire(); sheet(null); fromCache(); box.load();
  if ('serviceWorker' in navigator && !CFG.DEMO && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  await Promise.race([Promise.all(['img/cash.webp', 'img/box.webp', 'img/box_t.webp', 'img/lid.webp', 'img/lock.webp', 'img/shack.webp', 'img/orbv.webp', 'img/orbp.webp'].map(s => { const i = new Image(); i.src = s; return i.decode().catch(() => {}); }).concat(Cash.note.decode().catch(() => {}), document.fonts ? document.fonts.load('600 42px "Inter Tight"').catch(() => {}) : [])), wait(1500)]);
  opening(() => {
    if (S.auth.pass && S.auth.person) return enterHome();
    const next = isPhone && !standalone() && !CFG.DEMO ? 'install' : 'pass', m = $('mark');
    hello(next); if (calm()) return;
    m.animate([{ transform: 'none' }, { transform: m.style.transform }], { duration: 520, easing: 'cubic-bezier(.4,0,.2,1)' }); $('hello').animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 340, fill: 'backwards', easing: 'cubic-bezier(.2,.9,.3,1)' });
  });
}
Grid.attach({ S, store, me, other, nameOf, calm, scale: () => scale, snd: (...a) => X.snd(...a) });
X.attach({ S, box, show, store, el, bar, sheet, go, toast, api, send, refresh, uid, wait, paintHome, openBox, nameOf, me, other, calm, nowIsh, daysTo, scale: () => scale, say: (e) => SAY[e] || SAY.bad_request });
if (CFG.TESTING) window.PB = { S, box, show, get glass() { return glass; } };
start();
})();
