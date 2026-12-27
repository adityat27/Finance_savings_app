/* The 365 grid. Give it every rupee save in order (in paise) and it works out which numbers are crossed.
   Nothing is stored, so it can never disagree with the savings themselves. The same code runs on the phone and in the Google Sheet. */
function grid365(saves) {
  var N = 365, free = [], left = N * (N + 1) / 2, pot = 0, count = 0, steps = [], i;
  for (i = 0; i <= N; i++) free[i] = i > 0;
  // the most that the free numbers can make without going over p; by[s] remembers one way to make s
  function reach(p) {
    var by = new Int16Array(p + 1), top = 0, n, s; by[0] = -1;
    for (n = 1; n <= N && n <= p; n++) { if (!free[n]) continue; for (s = Math.min(top, p - n); s >= 0; s--) if (by[s] && !by[s + n]) { by[s + n] = n; if (s + n > top) top = s + n; } if (by[p]) break; }
    return { top: top, by: by };
  }
  // k numbers around the middle that add up to p exactly
  function around(p, k) {
    var list = [], a, b, j, d, e, sum = 0, set = {}, best = null; for (a = 1; a <= N; a++) if (free[a]) list.push(a); if (list.length < k) return null;
    for (a = 0, j = 0; j < k; j++) sum += list[j]; while (a + k < list.length && sum + list[a + k] - list[a] <= p) { sum += list[a + k] - list[a]; a++; }
    var pick = list.slice(a, a + k); d = p - sum; if (d < 0) return null; if (!d) return pick; pick.forEach(function (x) { set[x] = 1; });
    for (j = 0; j < k; j++) { e = pick[j] + d; if (e <= N && free[e] && !set[e] && (!best || e - pick[0] < best[1])) best = [j, e - pick[0], e]; }
    if (best) { pick[best[0]] = best[2]; return pick; }
    if (k < 13 && d < 60) for (j = 0; j < k; j++) for (b = 0; b < k; b++) if (b !== j) for (a = 1; a < d; a++) { var x = pick[j] + a, y = pick[b] + d - a; if (x !== y && x <= N && y <= N && free[x] && free[y] && !set[x] && !set[y]) { pick[j] = x; pick[b] = y; return pick; } }
    return null;
  }
  function choose(p) {
    var hi, lo, k, r, out, s;
    if (p >= left) { out = []; for (k = 1; k <= N; k++) if (free[k]) out.push(k); return out; }
    if (p <= N && free[p]) return [p]; // the number itself always comes first
    for (hi = Math.floor(p / 2) + 1, lo = p - hi; lo > 0 && hi <= N; hi++, lo--) if (free[hi] && free[lo]) return [hi, lo]; // the middle first, then outwards
    for (lo = Math.max(3, Math.ceil(p / N)), k = lo; k < lo + 14 && k <= N; k++) { r = around(p, k); if (r) return r; }
    r = reach(p); if (!r.top) return []; if (r.top < p) return choose(r.top);
    for (out = [], s = p; s > 0; s -= r.by[s]) out.push(r.by[s]); return out;
  }
  saves.forEach(function (paise) {
    pot += paise; var c = [], own = Math.floor(paise / 100), cross = function (n) { free[n] = false; left -= n; pot -= n * 100; count++; c.push(n); };
    if (own > 0 && own <= N && free[own]) cross(own); // save 76 and 76 is what gets crossed, whatever else is waiting
    var p = Math.floor(pot / 100); if (p > 0 && left) choose(p).sort(function (a, b) { return b - a; }).forEach(cross);
    steps.push({ paise: paise, crossed: c, waiting: pot });
  });
  return { free: free, count: count, waiting: pot, steps: steps, done: count === N };
}

/* The round chart on Home. Every rupee save crosses numbers off by itself; this file only shows it. */
const Grid = (() => {
  const TAU = Math.PI * 2, GA = 2.39996323, COLS = 15, N = 365, $ = (i) => document.getElementById(i), cl = (x) => Math.max(0, Math.min(1, x)), mix = (a, b, k) => a + (b - a) * k, io = (x) => x * x * (3 - 2 * x), out = (x) => 1 - (1 - x) ** 3, wait = (ms) => new Promise(r => setTimeout(r, ms));
  const INK = { a: '#6a55e3', b: '#e8609f' }, rs = (p) => '₹' + (p / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  let A = null, key = '', now = null, shown = 0, pulse = 0, raf = 0, cv, c, open_ = false, busy = false, pick = 0, nums = null;
  const work = () => { const m = A.S.mine; if (!m) return null; const k = A.me() + A.S.mode + m.join(); if (k !== key) { key = k; now = grid365(m); } return now; };
  const sun = (i, R) => { const r = R * Math.sqrt((i + .5) / N), a = i * GA; return [r * Math.cos(a), r * Math.sin(a)]; };
  const cell = (i) => { const row = i / COLS | 0, n = row === 24 ? 5 : COLS, col = i - row * COLS; return [195 + (col - (n - 1) / 2) * 23.8, 202 + row * 24.1]; };

  /* the button: all 365 as a little sunflower, always plain. The colours only show once it is open */
  function disc() {
    const b = $('disc-c'), x = b.getContext('2d'), g = work(); if (!g) return; if (b.width !== 168) b.width = b.height = 168; x.setTransform(3, 0, 0, 3, 0, 0); x.clearRect(0, 0, 56, 56); x.translate(28, 28);
    x.fillStyle = 'rgba(88,72,176,.55)'; for (let i = 0; i < N; i++) { const [u, v] = sun(i, 22.5); x.beginPath(); x.arc(u, v, .9, 0, TAU); x.fill(); }
  }
  function paint() {
    const g = work(), b = $('disc'); b.hidden = !g; if (!g) return; b.setAttribute('aria-label', '365 challenge. ' + g.count + ' of 365 numbers crossed'); if (!busy) disc(); if (open_) { head(); draw(1); }
  }

  /* the chart itself, on one canvas */
  const sprites = () => {
    const s = 3, mk = (w, h, f) => { const e = document.createElement('canvas'); e.width = w * s; e.height = h * s; const x = e.getContext('2d'); x.scale(s, s); f(x); return e; }, me = INK[A.me()];
    nums = { who: A.me(), free: mk(24, 24, (x) => { const g = x.createLinearGradient(0, 2, 0, 22); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,.62)'); x.fillStyle = g; x.beginPath(); x.arc(12, 12, 10.6, 0, TAU); x.fill(); }), on: mk(24, 24, (x) => { x.fillStyle = me; x.beginPath(); x.arc(12, 12, 10.6, 0, TAU); x.fill(); const g = x.createRadialGradient(8, 6, 0, 8, 6, 12); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fill(); }) };
    for (const [n, col] of [['ink', '#2b2650'], ['pale', 'rgba(255,255,255,.92)']]) nums[n] = mk(24 * 19, 24 * 20, (x) => { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = "600 11.5px 'Inter Tight',system-ui,sans-serif"; for (let i = 0; i < N; i++) x.fillText(i + 1, i % 19 * 24 + 12, (i / 19 | 0) * 24 + 12.6); });
  };
  /* k: 0 = inside the button, 1 = the open chart. cut: how far each fresh slash has been drawn */
  function draw(k, cut) {
    const g = work(); if (!g) return; if (!nums || nums.who !== A.me()) sprites(); if (cv.width !== 1170) { cv.width = 1170; cv.height = 2532; } c.setTransform(3, 0, 0, 3, 0, 0); c.clearRect(0, 0, 390, 844);
    const grow = io(cl(k / .52)), bx = mix(344, 195, grow), by = mix(80, 480, grow), R = mix(22.5, 158, grow), spin = (1 - io(cl(k / .8))) * -2.6, cs = Math.cos(spin), sn = Math.sin(spin); c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = 1.7;
    for (let i = 0; i < N; i++) {
      const n = i + 1, fresh = cut && cut.has(n) ? cut.get(n) : null, on = !g.free[n], [u, v] = sun(i, R), e = io(cl((k - .40 - i / N * .22) / .38)), [gx, gy] = cell(i), x = mix(bx + u * cs - v * sn, gx, e), y = mix(by + u * sn + v * cs, gy, e) - Math.sin(e * Math.PI) * 10, r = mix(mix(1.3, 5.4, grow), 10.6, e) * (fresh !== null ? 1 + .35 * Math.sin(Math.PI * cl(fresh)) : 1), s = r / 10.6 * 24, sx = i % 19 * 72, sy = (i / 19 | 0) * 72, fill = on ? (fresh === null ? io(cl((k - .22) / .3)) : cl(fresh * 2)) : 0;
      if (fill < 1) c.drawImage(nums.free, x - s / 2, y - s / 2, s, s); if (fill > 0) { c.globalAlpha = fill; c.drawImage(nums.on, x - s / 2, y - s / 2, s, s); c.globalAlpha = 1; }
      if (e > .05) { c.globalAlpha = e; c.drawImage(fill > .5 ? nums.pale : nums.ink, sx, sy, 72, 72, x - s / 2, y - s / 2, s, s); if (fill > 0) { const q = fresh === null ? 1 : cl(fresh * 1.6 - .6), l = 7.6 * s / 24; if (q > 0) { c.beginPath(); c.moveTo(x - l, y + l); c.lineTo(x - l + 2 * l * q, y + l - 2 * l * q); c.stroke(); } } c.globalAlpha = 1; }
    }
    if (pick) bubble(pick, g);
  }
  function bubble(n, g) {
    const [x, y] = cell(n - 1), from = g.steps.find(s => s.crossed.includes(n)), t = from ? 'from your ' + rs(from.paise) : 'still free'; c.font = "600 15px 'Inter Tight',system-ui,sans-serif"; const w = Math.max(74, c.measureText(t).width + 30), X = Math.max(w / 2 + 10, Math.min(380 - w / 2, x)), Y = y - 72;
    c.save(); c.shadowColor = 'rgba(50,36,130,.32)'; c.shadowBlur = 40; c.shadowOffsetY = 18; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(X - w / 2, Y, w, 56, 20); c.fill(); c.restore(); c.fillStyle = from ? INK[A.me()] : '#14141f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = "600 21px 'Inter Tight',system-ui,sans-serif"; c.fillText(n, X, Y + 19); c.fillStyle = '#56536f'; c.font = "500 14px 'Inter Tight',system-ui,sans-serif"; c.fillText(t, X, Y + 40);
  }
  const head = (count) => {
    const g = work(), n = count === undefined ? g.count : count, o = A.other(), theirs = A.S.tiles ? A.S.tiles[o] : 0; $('g-n').textContent = n; const last = g.steps[g.steps.length - 1];
    $('g-l').textContent = g.done ? 'Every number crossed. You did it.' : !last ? 'Save any amount and numbers cross themselves off' : last.crossed.length ? rs(last.paise) + ' crossed ' + (last.crossed.length > 4 ? last.crossed.length + ' numbers' : last.crossed.join(' + ')) : rs(last.paise) + ' is waiting for your next save';
    $('g-w').textContent = g.waiting && !g.done ? rs(g.waiting) + ' waiting' : ''; $('g-p').textContent = A.nameOf(o) + ' ' + theirs;
  };
  const run = (ms, f) => new Promise(done => { cancelAnimationFrame(raf); let t0 = 0; const go = (t) => { t0 = t0 || t; const k = cl((t - t0) / ms); f(k); if (k < 1) raf = requestAnimationFrame(go); else done(); }; raf = requestAnimationFrame(go); });
  async function show() {
    const g = work(); if (!g || open_ || busy) return; busy = true; pick = 0; const root = $('g365'), was = A.store.get('grid.' + A.me() + A.S.mode) || 0, fresh = []; let left = g.count - was;
    for (let i = g.steps.length - 1; i >= 0 && left > 0; i--) { fresh.unshift(...g.steps[i].crossed); left -= g.steps[i].crossed.length; }
    A.store.set('grid.' + A.me() + A.S.mode, g.count); const late = fresh.length <= 24 ? fresh : [], cut = new Map(late.map(n => [n, 0]));
    root.hidden = false; open_ = true; head(g.count - late.length); $('stage').classList.add('still'); cv.setAttribute('aria-label', g.count + ' of 365 numbers crossed');
    if (A.calm()) { head(); draw(1); busy = false; return; }
    const at = '344px ' + (80 + root.querySelector('.in').offsetTop) + 'px'; root.style.pointerEvents = 'auto';
    root.animate([{ clipPath: 'circle(27px at ' + at + ')' }, { clipPath: 'circle(960px at ' + at + ')' }], { duration: 760, easing: 'cubic-bezier(.6,0,.2,1)' });
    root.querySelectorAll('.t').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 620 + i * 70, fill: 'backwards', easing: 'cubic-bezier(.2,.9,.3,1)' }));
    await run(1250, (k) => draw(k, cut)); if (late.length) { const gap = Math.min(170, 1400 / late.length); await run(520 + gap * late.length, (k) => { const ms = k * (520 + gap * late.length); late.forEach((n, i) => cut.set(n, (ms - i * gap) / 520)); draw(1, cut); head(g.count - late.length + late.filter((_, i) => ms > i * gap + 200).length); }); }
    head(); draw(1); busy = false;
  }
  async function hide() {
    if (!open_ || busy) return; busy = true; pick = 0; const root = $('g365'); if (!A.calm()) {
      const at = '344px ' + (80 + root.querySelector('.in').offsetTop) + 'px', o = root.animate([{ clipPath: 'circle(960px at ' + at + ')' }, { offset: .25, clipPath: 'circle(960px at ' + at + ')' }, { clipPath: 'circle(27px at ' + at + ')' }], { duration: 720, easing: 'cubic-bezier(.5,0,.25,1)', fill: 'forwards' });
      root.querySelectorAll('.t').forEach(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' })); await run(700, (k) => draw(1 - k)); root.hidden = true; o.cancel(); root.querySelectorAll('.t').forEach(e => e.getAnimations().forEach(a => a.cancel())); beat();
    } else root.hidden = true;
    open_ = false; busy = false; $('stage').classList.remove('still'); cv.width = cv.height = 0; disc();
  }
  const beat = () => $('disc').animate([{ transform: 'none' }, { offset: .35, transform: 'scale(1.16)' }, { offset: .7, transform: 'scale(.97)' }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });

  /* right after a save: the numbers rise out of the box, get crossed, and fly into the chart */
  async function saved(before) {
    const g = work(), b = before ? grid365(before) : null; if (!g || !b || g.steps.length !== b.steps.length + 1) return paint(); const last = g.steps[g.steps.length - 1], list = last.crossed; if (A.calm()) return paint();
    await wait(2050); if (A.S.tab !== 'home' || open_) return paint();
    const few = list.length ? list.slice(0, list.length > 5 ? 4 : 5) : [rs(last.paise) + ' waiting'], row = $('chips'); if (list.length > 5) few.push('+' + (list.length - 4)); row.textContent = '';
    const els = few.map((n) => { const e = document.createElement('span'); e.textContent = n; e.className = list.length ? 'n ' + A.me() : ''; if (list.length) e.append(document.createElement('i')); row.append(e); return e; });
    els.forEach((e, i) => { e.animate([{ opacity: 0, transform: 'translateY(46px) scale(.5)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: i * 80, fill: 'backwards', easing: 'cubic-bezier(.2,1.3,.4,1)' }); if (list.length) { e.lastChild.animate([{ transform: 'rotate(-45deg) scaleX(0)' }, { transform: 'rotate(-45deg) scaleX(1)' }], { duration: 230, delay: 560 + i * 130, fill: 'both', easing: 'cubic-bezier(.5,0,.2,1)' }); A.snd('note' + (2 + i), 580 + i * 130, .5); } });
    await wait(1120 + els.length * 130); const d = $('disc').getBoundingClientRect(), z = A.scale();
    els.forEach((e, i) => { const r = e.getBoundingClientRect(), x = (d.left + d.width / 2 - r.left - r.width / 2) / z, y = (d.top + d.height / 2 - r.top - r.height / 2) / z; e.animate([{ transform: 'none', opacity: 1 }, { offset: .55, transform: `translate(${x * .5}px,${y * .62 - 34}px) scale(.8)`, opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(.16)`, opacity: .2 }], { duration: 560, delay: i * 80, fill: 'both', easing: 'cubic-bezier(.45,0,.3,1)' }); });
    await wait(520 + (els.length - 1) * 80); beat(); await wait(140); row.textContent = '';
  }
  function attach(o) {
    A = o; cv = $('g-c'); c = cv.getContext('2d'); $('disc').onclick = show; $('g-x').onclick = hide;
    cv.onpointerdown = (e) => { if (!open_ || busy) return; const r = cv.getBoundingClientRect(), z = 390 / r.width, x = (e.clientX - r.left) * z, y = (e.clientY - r.top) * z; let best = 0, d0 = 260; for (let i = 0; i < N; i++) { const [u, v] = cell(i), d = (u - x) ** 2 + (v - y) ** 2; if (d < d0) { d0 = d; best = i + 1; } } pick = best === pick ? 0 : best; draw(1); };
  }
  return { attach, paint, saved, get open() { return open_; } };
})();
