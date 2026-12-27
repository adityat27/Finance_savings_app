/* Pearlbox mascots: two jointed characters that sit on the box, sit on and hang from the day count, dance, roll and rest.
   Units: the feet stand at 0,0 and the body is about 104 units wide. more.js puts them on the page. */
const Pals = (() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
  const COL = {
    a: { body: ['#d9d1ff', '#aa99ff', '#836df8', '#5f49d8'], rim: '#e0b4ff', limb: '#6f58e8', lite: '#9d8bff', foot: ['#a08dff', '#6a54e2'], eye: ['#231a45', '#6a50d0'], glow: '#b6a4ff' },
    b: { body: ['#ffe9f4', '#ffbadb', '#ff93c5', '#e867a7'], rim: '#ffe0c8', limb: '#f078b1', lite: '#ffa9d1', foot: ['#ffb0d5', '#ec6cab'], eye: ['#3a1838', '#a83a86'], glow: '#ff9fd4' }
  };

  /* ---------- outfits. back = behind the body, front = over it, held = in the outer hand ---------- */
  // cut from the original artwork: x, y, width, height in body units
  const CUT = {"nap": [-45.9, -150.86, 114.24, 77.52], "santa": [-52.53, -152.9, 113.22, 78.03], "scarfr": [-55.12, -34.13, 114.24, 20.91], "tailr": [30.56, -21.38, 18.36, 36.21], "scarfg": [-57.12, -33.11, 114.24, 20.4], "tailg": [-2.04, -19.85, 17.85, 35.7], "antler": [-48.45, -142.21, 97.41, 42.33], "muff": [-53.2, -75.38, 13.26, 24.48], "nose": [-5.1, -56.09, 10.71, 10.71], "bowr": [-17.75, -120.5, 58.0, 31.5], "tie": [-21.0, -29.0, 43.0, 12.5], "rose": [-18.0, -53.0, 34.0, 32.0], "topi": [-43.86, -116.75, 86.7, 30.6], "tilak": [-4.0, -76.5, 8.0, 12.0], "fo": [-7.2, -7.8, 15.0, 15.6], "fw": [-6.6, -6.6, 13.8, 13.8], "turban": [-50.49, -138.15, 100.47, 61.71], "beads": [-43.12, -32.24, 85.68, 20.16], "tikka": [-5.5, -90.5, 9.0, 18.0], "bangle": [-5.52, -8.74, 11.96, 17.02], "veil": [-62.48, -123.73, 131.25, 125.48]};
  const piece = (n, tf) => { const [x, y, w, h] = CUT[n]; return `<image href="img/w-${n}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"${tf ? ` transform="${tf}"` : ''}/>`; };
  const shade = (cy, rx, ry, o = .3) => `<ellipse cy="${cy}" rx="${rx}" ry="${ry}" fill="#2a1560" opacity="${(o * 1.7).toFixed(2)}" style="fill:url(#palsoft)"/>`; // the soft shadow a hat or scarf drops on the body
  const garland = Array.from({ length: 11 }, (_, i) => { const t = (198 + i * 14.4) * Math.PI / 180; return piece(i % 2 ? 'fw' : 'fo', `translate(${(51 * Math.cos(t)).toFixed(1)} ${(-54 + 49 * Math.sin(t)).toFixed(1)})`); }).join('');
  const sparkler = '<path d="M0 8L0 -27" stroke="#5d4c72" stroke-width="3.4"/><path d="M-.8 6L-.8 -26" stroke="#a896bd" stroke-width="1"/><g transform="translate(0 -28)"><circle r="26" fill="url(#palspark)"/><g data-spark stroke="#fff6cf" stroke-width="2"></g><circle r="4.5" fill="#fff"/></g>';
  const bow = (a, b, k, at) => `<g transform="${at} scale(${k})"><path d="M0 0C-9 -16 -30 -17 -29 -1C-28 14 -9 11 0 0Z" fill="${b}"/><path d="M0 0C9 -16 30 -17 29 -1C28 14 9 11 0 0Z" fill="${b}"/><path d="M-22 -6Q-16 -11 -11 -7M12 -8Q17 -11 22 -7" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/><circle r="6.6" fill="${a}"/><circle cx="-2" cy="-2.2" r="2" fill="#fff" opacity=".8"/></g>`;
  const WEAR = {
    none: { a: { tuft: 1 }, b: { bow: ['#8d79f7', '#7d68ee'] } },
    nap: { a: { shade: shade(-79, 44, 7), front: piece('nap'), sleep: 1 }, b: { bow: ['#8d79f7', '#7d68ee'], sleep: 1 } },
    valentine: { a: { tuft: 1, shade: shade(-19, 22, 5, .22), front: piece('tie'), held: '<path d="M0 12L-1 -26" stroke="#23774c" stroke-width="4.4"/><path d="M-.9 11L-1.9 -26" stroke="#62bd8b" stroke-width="1.4"/>' + piece('rose') }, b: { front: piece('bowr'), glad: 1 } },
    ganesh: { a: { shade: shade(-84, 44, 5), front: piece('topi') + piece('tilak', 'translate(0 -70) scale(1.3) translate(0 70)'), pray: 1, glad: 1 }, b: { front: garland + '<circle cy="-70" r="3.4" fill="#c4163f"/><circle cy="-70.5" r="2.6" fill="#ea3a5c"/><circle cx="-1" cy="-71.4" r=".9" fill="#ffc4cf"/>' + '<circle cx="8" cy="-43" r="3" stroke="#c97c10" stroke-width="2.2" fill="none"/><path d="M5.4 -44.4A3 3 0 0 1 9.4 -45.6" stroke="#ffe08a" stroke-width="1" fill="none"/>', pray: 1, glad: 1, bangle: 1 } },
    diwali: { a: { shade: shade(-76, 45, 6), front: piece('turban') + piece('beads'), held: sparkler }, b: { back: '<ellipse cx="2" cy="-56" rx="57" ry="56" fill="#b5307c"/>', front: piece('veil') + piece('tikka', 'translate(0 -112) scale(1.25) rotate(-22) translate(-3 90)') + '<circle cy="-70" r="3.4" fill="#c4163f"/><circle cy="-70.5" r="2.6" fill="#ea3a5c"/><circle cx="-1" cy="-71.4" r=".9" fill="#ffc4cf"/>', held: sparkler, glad: 1, bangle: 1, wide: 1 } },
    christmas: { a: { shade: shade(-74, 44, 6) + shade(-13, 44, 6, .25), front: piece('scarfr') + piece('santa'), tail: piece('tailr') }, b: { back: '<path d="M-50 -58C-55 -121 55 -121 50 -58" stroke="#23744a" stroke-width="6.4" fill="none"/><path d="M-51 -64C-52 -121 52 -121 49 -70" stroke="#5fbd8c" stroke-width="2" fill="none"/>', shade: shade(-13, 44, 6, .25), front: piece('antler') + piece('muff') + piece('muff', 'scale(-1 1)') + piece('scarfg'), nose: piece('nose'), tail: piece('tailg'), glad: 1 } }
  };

  let uid = 0;

  let shared = false;
  function defs() { // gradients both of them share
    if (shared) return; shared = true; const s = document.createElementNS(NS, 'svg'); s.setAttribute('aria-hidden', 'true'); s.style.cssText = 'position:absolute;width:0;height:0';
    s.innerHTML = '<defs><radialGradient id="palspark"><stop offset="0" stop-color="#fff3b8"/><stop offset=".45" stop-color="#ffc64f" stop-opacity=".55"/><stop offset="1" stop-color="#ffc64f" stop-opacity="0"/></radialGradient><radialGradient id="palsoft"><stop offset="0" stop-color="#2a1560"/><stop offset=".45" stop-color="#2a1560" stop-opacity=".7"/><stop offset="1" stop-color="#2a1560" stop-opacity="0"/></radialGradient></defs>'; document.body.append(s);
  }
  function draw(who) {
    defs();
    const c = COL[who], id = 'm' + (++uid), g = document.createElementNS(NS, 'g');
      const eye = s => `<g data-e="${s}"><g data-o="open" transform="translate(${s * -2} -4)"><g data-o="lid"><ellipse rx="5.9" ry="8.6" fill="#29223a"/><circle cx="-.6" cy="-3.6" r="2.7" fill="#fff"/><circle cx="-3.6" cy="-4.6" r="1" fill="#fff"/><circle cx="2.6" cy="4" r="1.4" fill="#fff"/></g></g><path data-o="shut" d="M-8.5 2.5Q0 -9 8.5 2.5" stroke="${c.eye[0]}" stroke-width="3.6" fill="none"/><path data-o="doze" d="M-7.5 -3Q0 5.5 7.5 -3" stroke="${c.eye[0]}" stroke-width="3.4" fill="none"/></g>`;
    g.innerHTML = `<defs>
<radialGradient id="${id}b" cx=".5" cy=".5" r=".56" fx=".34" fy=".22"><stop offset="0" stop-color="${c.body[0]}"/><stop offset=".38" stop-color="${c.body[1]}"/><stop offset=".76" stop-color="${c.body[2]}"/><stop offset="1" stop-color="${c.body[3]}"/></radialGradient>
<radialGradient id="${id}r" cx=".42" cy=".34" r=".68"><stop offset=".8" stop-color="${c.rim}" stop-opacity="0"/><stop offset=".98" stop-color="${c.rim}" stop-opacity=".5"/></radialGradient>
<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.foot[0]}"/><stop offset="1" stop-color="${c.foot[1]}"/></linearGradient>
<linearGradient id="${id}e" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="${c.eye[0]}"/><stop offset="1" stop-color="${c.eye[1]}"/></linearGradient>
<radialGradient id="${id}c"><stop offset="0" stop-color="#ff5c98" stop-opacity=".85"/><stop offset="1" stop-color="#ff5c98" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b3a4ff"/><stop offset="1" stop-color="#6a54e2"/></linearGradient>
<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient><radialGradient id="${id}s"><stop offset="0" stop-color="${c.eye[1]}" stop-opacity=".42"/><stop offset="1" stop-color="${c.eye[1]}" stop-opacity="0"/></radialGradient>
<clipPath id="${id}k"><ellipse cy="-56" rx="52" ry="48.5"/></clipPath></defs>
<circle cy="-54" r="66" fill="transparent" stroke="none"/><g data-p="all" stroke-linecap="round" stroke-linejoin="round" stroke="none">
<g data-p="held"></g><g data-p="arms" fill="none"><path data-p="al" stroke="${c.limb}" stroke-width="17"/><path data-p="hl" stroke="${c.lite}" stroke-width="7"/><path data-p="gl" stroke="#fff" stroke-width="4.4" opacity=".75"/><path data-p="ar" stroke="${c.limb}" stroke-width="17"/><path data-p="hr" stroke="${c.lite}" stroke-width="7"/><path data-p="gr" stroke="#fff" stroke-width="4.4" opacity=".75"/></g>
<g data-p="body">
<path data-p="tuft" d="M1 -102C-3 -114 6 -123 13 -117C18 -112 12 -106 8 -110" fill="none" stroke="${c.body[2]}" stroke-width="6"/><g data-p="back"></g>
<ellipse cy="-56" rx="52" ry="48.5" fill="url(#${id}b)"/><ellipse cy="-56" rx="52" ry="48.5" fill="url(#${id}r)"/>
<g clip-path="url(#${id}k)"><ellipse cy="-9" rx="36" ry="12" fill="url(#${id}s)"/></g><ellipse cx="-17" cy="-89" rx="21" ry="10" transform="rotate(-24 -17 -89)" fill="url(#${id}g)"/><circle cx="-41" cy="-71" r="2.8" fill="#fff" opacity=".85"/>
<g clip-path="url(#${id}k)" data-p="shade"></g><g clip-path="url(#${id}k)"><g data-p="face">
<ellipse cx="-35" cy="-37" rx="13" ry="9" fill="url(#${id}c)"/><ellipse cx="35" cy="-37" rx="13" ry="9" fill="url(#${id}c)"/>
<g transform="translate(-22 -51)">${eye(-1)}</g><g transform="translate(22 -51)">${eye(1)}</g>
<path data-p="smile" d="M-7.5 -42.5Q0 -32.5 7.5 -42.5" fill="none" stroke="${c.eye[0]}" stroke-width="3"/>
<ellipse data-p="oh" cy="-37" rx="3" ry="3.6" fill="${c.eye[0]}"/><g data-p="nose"></g><g data-p="laugh"><path d="M-6.5 -40Q0 -41 6.5 -40Q7 -29.5 0 -29.5Q-7 -29.5 -6.5 -40Z" fill="#7d1f4c" stroke="#7d1f4c" stroke-width="3"/><path d="M-5 -31.6Q0 -36.5 5 -31.6Q3 -28.5 0 -28.5Q-3 -28.5 -5 -31.6Z" fill="#ff7ca8"/></g>
</g></g>
<g data-p="bow"></g><g data-p="front"></g>
</g>
<g data-p="over" fill="none"></g><g data-p="bang" stroke="#f0ad24" stroke-width="4.4" fill="none"><image data-p="b1"/><image data-p="b2"/></g><g data-p="zz" font-family="Inter Tight,sans-serif" font-weight="800" font-size="24" fill="${c.body[3]}"><text>z</text><text>z</text></g>
<g data-p="fl"><ellipse rx="14" ry="8.6" fill="url(#${id}f)"/><ellipse cx="-4" cy="-3.4" rx="5" ry="2" fill="#fff" opacity=".6"/></g>
<g data-p="fr"><ellipse rx="14" ry="8.6" fill="url(#${id}f)"/><ellipse cx="-4" cy="-3.4" rx="5" ry="2" fill="#fff" opacity=".6"/></g><g data-p="tail"></g></g>`;
    const q = {}; g.querySelectorAll('[data-p]').forEach(e => q[e.dataset.p] = e);
    q.eyes = [...g.querySelectorAll('[data-e]')]; q.open = g.querySelectorAll('[data-o=open]'); q.shut = g.querySelectorAll('[data-o=shut]'); q.lid = g.querySelectorAll('[data-o=lid]'); q.doze = g.querySelectorAll('[data-o=doze]'); q.z = q.zz.querySelectorAll('text');
    return { g, q };
  }

  /* hands: left x,y, right x,y. feet: left x,y, right x,y */
  const REST = { lx: -58, ly: -34, rx: 58, ry: -34, flx: -19, fly: -7, frx: 19, fry: -7, rot: 0, sq: 0, turn: 0, up: 0, happy: 0, laugh: 0, bob: 0 };

  class Pal {
    constructor(who, scale) {
      Object.assign(this, { who, s: scale, x: 0, y: 0, float: 1, t: rnd(0, 9), blink: rnd(1, 4), shut: 0, pivot: 0, job: null, state: 'stand' });
      this.p = { ...REST }; this.want = {}; Object.assign(this, draw(who)); this.wear('none');
    }
    wear(name) {
      const o = this.fit = WEAR[name][this.who], q = this.q; this.outfit = name; this.pivot = 0;
      for (const n of ['back', 'shade', 'front', 'nose', 'held']) q[n].innerHTML = o[n] || '';
      q.bow.innerHTML = o.bow ? bow(...o.bow, 1, 'translate(15 -105) rotate(13)') : ''; q.tuft.style.display = o.tuft ? '' : 'none'; q.bang.style.display = o.bangle ? '' : 'none'; q.zz.style.display = o.sleep ? '' : 'none';
      const top = o.pray || o.wide; for (const e of [q.held, q.arms]) (top ? q.over : q.all).insertBefore(e, top ? null : q.body); for (const e of [q.b1, q.b2]) { const [, , w, h] = CUT.bangle; for (const [k, v] of Object.entries({ href: 'img/w-bangle.webp', x: -w / 2, y: -h / 2, width: w, height: h })) e.setAttribute(k, v); } q.gl.style.display = q.gr.style.display = o.pray ? 'none' : ''; top ? q.over.after(q.bang) : q.all.insertBefore(q.bang, q.body); q.tail.innerHTML = o.tail || ''; q.spark = q.held.querySelector('[data-spark]');
    }
    step(dt) {
      this.t += dt; this.want = {}; 
      if (this.job && this.job.next(dt).done) this.job = null;
      const k = 1 - Math.exp(-dt * 16), W = { ...REST, ...this.want };
      const o = this.fit, a = this.who === 'a';
      if (!this.job) W.sq = Math.sin(this.t * 2.6) * .018;
      if (o.glad && this.t % 11 < 7.5) W.happy = 1; // their usual festival smile, eyes closed, with a look around now and then
      if (this.glee > 0) { this.glee -= dt; W.happy = W.laugh = 1; }
      if (o.held && (a ? W.ly : W.ry) > -46) { if (a) { W.lx = -62; W.ly = -46; } else { W.rx = 62; W.ry = -46; } }
      if (o.pray) { W.lx = -5; W.rx = 5; W.ly = W.ry = -21; W.rot = Math.sin(this.t * 1.3) * 2.5; W.up = -.4 + Math.sin(this.t * 1.3) * .3; }
      for (const n in W) this.p[n] = mix(this.p[n], W[n], this.hard ? 1 : k);
      this.hard = false;
      if ((this.blink -= dt) < 0) { this.shut = .13; this.blink = rnd(1.8, 4.6); } this.shut = Math.max(0, this.shut - dt);
    }
    paint(lift) {
      const p = this.p, q = this.q, s = this.s; let arm = (sx, sy, hx, hy, b) => `M${sx} ${sy}Q${((sx + hx) / 2 + b).toFixed(1)} ${((sy + hy) / 2 + 5).toFixed(1)} ${hx.toFixed(1)} ${hy.toFixed(1)}`;
      this.g.setAttribute('transform', `translate(${this.x.toFixed(2)} ${(this.y + lift).toFixed(2)}) scale(${s})`);
      q.all.setAttribute('transform', `rotate(${p.rot.toFixed(2)} 0 ${this.pivot})`);
      q.body.setAttribute('transform', `translate(0 ${(-7 - p.bob).toFixed(2)}) scale(${(1 + p.sq * .8).toFixed(3)} ${(1 - p.sq).toFixed(3)}) translate(0 7)`);
      let L = arm(-36, -52 - p.bob, p.lx, p.ly - p.bob, -4), R = arm(36, -52 - p.bob, p.rx, p.ry - p.bob, 4), o = this.fit;
      if (o.wide) { L = arm(-47, -50 - p.bob, p.lx - 4, p.ly - p.bob, -2); R = arm(47, -50 - p.bob, p.rx + 4, p.ry - p.bob, 2); }
      if (o.pray) { L = `M-47 -42Q-40 -5 ${p.lx} ${p.ly}`; R = `M47 -42Q40 -5 ${p.rx} ${p.ry}`; }
      if (o.held) { const l = this.who === 'a'; q.held.setAttribute('transform', `translate(${(l ? p.lx : p.rx).toFixed(1)} ${((l ? p.ly : p.ry) - p.bob).toFixed(1)}) rotate(${l ? -10 : 10})`); }
      if (q.spark && Math.random() < .5) q.spark.innerHTML = Array.from({ length: 11 }, (_, i) => { const t = i / 11 * TAU + rnd(0, .5), r = rnd(11, 25); return `<path d="M${(Math.cos(t) * 5).toFixed(1)} ${(Math.sin(t) * 5).toFixed(1)}L${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}"/>`; }).join('');
      if (o.bangle) [[q.b1, p.lx, p.ly, -36], [q.b2, p.rx, p.ry, 36]].forEach(([e, x, y, sx]) => { const pr = o.pray, fx = pr ? sx * 1.1 : sx, fy = pr ? -5 : -52, d = Math.hypot(x - fx, y - fy) || 1, ux = (x - fx) / d, uy = (y - fy) / d, g = pr ? 17 : 12, cx = x - ux * g, cy = y - uy * g - (pr ? 0 : p.bob); e.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(Math.atan2(uy, ux) * 57.3).toFixed(1)})`); });
      if (o.sleep) q.z.forEach((e, i) => { const u = (this.t / 3.2 + i * .5) % 1; e.setAttribute('transform', `translate(${(this.who === 'a' ? -52 : 40) + u * 16} ${-112 - u * 34}) scale(${.6 + u * .6})`); e.setAttribute('opacity', Math.sin(u * Math.PI).toFixed(2)); });
      q.al.setAttribute('d', L); q.ar.setAttribute('d', R); 
      q.hl.setAttribute('d', L); q.hr.setAttribute('d', R); q.hl.setAttribute('transform', 'translate(-1.6 -2.2)'); q.hr.setAttribute('transform', 'translate(-1.6 -2.2)');
      q.gl.setAttribute('d', `M${p.lx - 2.4} ${p.ly - p.bob - 3.4}l.1 0`); q.gr.setAttribute('d', `M${p.rx - 2.4} ${p.ry - p.bob - 3.4}l.1 0`);
      q.fl.setAttribute('transform', `translate(${p.flx.toFixed(1)} ${p.fly.toFixed(1)})`); q.fr.setAttribute('transform', `translate(${p.frx.toFixed(1)} ${p.fry.toFixed(1)})`);
      q.face.setAttribute('transform', `translate(${(p.turn * 10).toFixed(2)} ${(p.up * -6).toFixed(2)})`);
      const nap = !!o.sleep, shut = !nap && p.happy > .5; q.doze.forEach(e => e.style.display = nap ? '' : 'none'); q.oh.style.display = nap ? '' : 'none'; q.lid.forEach(e => e.setAttribute('transform', this.shut > 0 ? 'scale(1.1 .12)' : '')); q.open.forEach(e => e.style.display = shut || nap ? 'none' : ''); q.shut.forEach(e => e.style.display = shut ? '' : 'none');
      q.laugh.style.display = p.laugh > .5 ? '' : 'none'; q.smile.style.display = p.laugh > .5 || nap ? 'none' : '';
    }
    head() { return this.y - (this.state === 'hang' ? 70 : 118) * this.s; }
  }

  const pivot = (a, to) => { const r = a.p.rot * Math.PI / 180, d = v => [v * Math.sin(r), v - v * Math.cos(r)], o = d(a.pivot), n = d(to); a.x += (o[0] - n[0]) * a.s; a.y += (o[1] - n[1]) * a.s; a.pivot = to; };
  /* ---------- moves. Each is a generator that is handed the time step once a frame ---------- */
  function* hold(a, secs, fn) { for (let t = 0; t < secs;) { fn && fn(t, a.want, t / secs); t += yield; } }
  const stride = (w, f, dir) => { const s = Math.sin(f), c = Math.cos(f); Object.assign(w, { flx: -17 + s * 11, fly: -7 - Math.max(0, c) * 11, frx: 17 - s * 11, fry: -7 - Math.max(0, -c) * 11, bob: Math.abs(s) * -2 + 3, rot: dir * 4 + s * 3.5, turn: dir, lx: -56 + s * 9, ly: -36 - s * 9, rx: 56 + s * 9, ry: -36 + s * 9 }); };
  function* walk(a, x, v = 34) { a.state = 'walk'; let f = 0; while (Math.abs(x - a.x) > .8) { const d = Math.sign(x - a.x); stride(a.want, f, d); const dt = yield; f += dt * v * .3; a.x += d * Math.min(Math.abs(x - a.x), v * dt); } a.state = 'stand'; }
  function* leap(a, x, y, float, high = 26) {
    a.state = 'jump'; const x0 = a.x, y0 = a.y, f0 = a.float, d = Math.sign(x - x0), top = Math.min(y0, y) - high, T = .46 + Math.sqrt(Math.abs(y - y0) + high) * .03;
    yield* hold(a, .2, (t, w) => Object.assign(w, { sq: .2, ly: -20, ry: -20, turn: d * .6, up: y < y0 ? .8 : 0 }));
    const up = Math.sqrt(y0 - top), dn = Math.sqrt(y - top), cut = up / (up + dn);
    for (let t = 0; t < 1;) { const u = Math.min(1, t); a.x = mix(x0, x, u); a.y = u < cut ? top + (y0 - top) * (1 - u / cut) ** 2 : top + (y - top) * ((u - cut) / (1 - cut)) ** 2; a.float = mix(f0, float, u);
      Object.assign(a.want, { sq: -.1, lx: -60, ly: -84, rx: 60, ry: -84, fly: -2, fry: -2, flx: -14, frx: 14, turn: d * .6, laugh: 1, rot: d * 7 * (1 - u) }); t += (yield) / T; }
    a.x = x; a.y = y; a.float = float;
  }
  function* land(a) { a.state = 'stand'; yield* hold(a, .16, (t, w) => { w.sq = .2; w.ly = w.ry = -26; }); }
  function* wave(a, secs = 1.7) { yield* hold(a, secs, (t, w) => Object.assign(w, a.who === 'a' ? { lx: -64 + Math.sin(t * 13) * 8, ly: -88 } : { rx: 64 + Math.sin(t * 13) * 8, ry: -88 }, { happy: 1, laugh: 1, rot: Math.sin(t * 6.5) * 3 })); }
  function* look(a, secs = 1.6) { const d = Math.random() < .5 ? -1 : 1; yield* hold(a, secs, (t, w, u) => { w.turn = u < .5 ? d : -d; }); }
  function* peek(a, secs = 2.4) { yield* hold(a, secs, (t, w) => Object.assign(w, { sq: .12, up: -1.6, turn: Math.sin(t * 2.4) * .7, rot: Math.sin(t * 2.4) * 6, lx: -46, ly: -16, rx: 46, ry: -16 })); }
  function* dance(a, secs = 4.2) { yield* hold(a, secs, (t, w) => { const b = t * 7.4, s = Math.sin(b / 2), h = Math.abs(Math.sin(b / 2)); Object.assign(w, { rot: s * 11, bob: h * 9, fly: -7 - Math.max(0, s) * 9, fry: -7 - Math.max(0, -s) * 9, lx: -60, ly: -54 + s * 34, rx: 60, ry: -54 - s * 34, happy: 1, laugh: 1, turn: s * .4 }); }); }
  function* roll(a, x) { const x0 = a.x, d = Math.sign(x - x0), T = Math.abs(x - x0) / 62, turns = Math.max(1, Math.round(Math.abs(x - x0) / 95)); a.pivot = -56; a.state = 'roll';
    yield* hold(a, .22, (t, w) => { w.sq = .14; w.turn = d; });
    for (let t = 0; t < 1;) { const e = ease(t); a.x = mix(x0, x, e); a.hard = true; Object.assign(a.want, { rot: d * 360 * turns * e, lx: -44, ly: -40, rx: 44, ry: -40, flx: -16, frx: 16, fly: -11, fry: -11, happy: 1 }); t += (yield) / T; }
    a.x = x; a.p.rot = 0; a.hard = false; a.pivot = 0; a.state = 'stand';
    yield* hold(a, 1, (t, w) => { w.rot = Math.sin(t * 9) * 8 * (1 - t); w.turn = Math.sin(t * 9) * .6; }); }
  const sitPose = (a, t, w) => { const o = a.who === 'a' ? 0 : 1.3, s = Math.sin(t * 3.4 + o); Object.assign(w, { flx: -18 + s * 2.5, fly: -1.5 - s * 3.5, frx: 18 + s * 2.5, fry: -1.5 + s * 3.5, lx: -52, ly: -15, rx: 52, ry: -15, rot: Math.sin(t * 1.7 + o) * 3 }); };
  function* sit(a, seat, secs) { yield* leap(a, seat.x, seat.y + 8 * a.s, 0); a.state = 'sit'; yield* hold(a, .15, (t, w) => { sitPose(a, t, w); w.sq = .18; });
    yield* hold(a, secs, (t, w, u) => { sitPose(a, t, w); w.turn = a.who === 'a' ? .7 : -.7; if (u > .3 && u < .55) { w.happy = 1; w.laugh = 1; } if (u > .62 && u < .86) { w.turn = 0; const h = Math.sin(t * 12) * 7; if (a.who === 'a') { w.lx = -64 + h; w.ly = -86; } else { w.rx = 64 + h; w.ry = -86; } w.laugh = 1; } }); }
  function* perch(a, x, y, secs) { yield* walk(a, x, 46); yield* leap(a, x, y + 11 * a.s, 1, 9); a.state = 'sit'; const o = a.who === 'a' ? 1 : -1; yield* hold(a, .15, (t, w) => { sitPose(a, t, w); w.sq = .18; });
    yield* hold(a, secs, (t, w, u) => { sitPose(a, t, w); w.turn = o * .6; if (u > .25 && u < .5) { w.happy = 1; w.laugh = 1; w.turn = o; } if (u > .6 && u < .92) { w.rot = o * 7; w.turn = 0; w.happy = u > .72 ? 1 : 0; } }); }
  const REACH = 116;
  function* hang(a, hook, secs) { const y = hook.y + REACH * a.s; yield* leap(a, hook.x, y, 0, 6); a.state = 'hang'; a.pivot = -REACH;
    yield* hold(a, secs, (t, w, u) => { const s = Math.sin(t * 3.1), k = 15 * Math.exp(-t * .1); Object.assign(w, { rot: s * k, lx: -24, ly: -REACH, rx: 24, ry: -REACH, sq: -.05, flx: -15 - s * 5, frx: 15 - s * 5, fly: 1 + s * 5, fry: 1 - s * 5, up: .4, laugh: u < .7 ? 1 : 0, happy: u > .2 && u < .6 ? 1 : 0, turn: -s * .4 }); }); }
  function* home(a, x, y) { pivot(a, 0); yield* leap(a, x, y, 1, 12); yield* land(a); }
  function* five(a, x, side) { yield* walk(a, x, 46); const h = side > 0 ? { rx: 64, ry: -74 } : { lx: -64, ly: -74 };
    yield* hold(a, .35, (t, w) => { w.turn = side; w.sq = .12; });
    yield* hold(a, .5, (t, w) => Object.assign(w, h, { bob: Math.sin(Math.min(1, t / .5) * Math.PI) * 16, fly: -7 - Math.sin(t / .5 * Math.PI) * 14, fry: -7 - Math.sin(t / .5 * Math.PI) * 14, turn: side, happy: 1, laugh: 1 }));
    yield* hold(a, 1.1, (t, w) => { w.happy = w.laugh = 1; w.turn = side * .6; w.rot = Math.sin(t * 9) * 4; }); }
  function* seq(...g) { for (const x of g) yield* x; }

  /* ---------- what they get up to ----------
     Every move sits in a bag that is shuffled, played through, then shuffled again: the order is always random,
     nothing comes twice in a row, and nothing (walking least of all) can take over. Between moves they just stand about. */
  const BAG = {
    none: ['box', 'box', 'box', 'idle', 'idle', 'idle', 'sit', 'sit', 'five', 'hang', 'dance', 'roll', 'walk'],
    valentine: ['box', 'box', 'close', 'close', 'idle', 'sit'], christmas: ['box', 'box', 'close', 'close', 'idle'], // calm
    diwali: ['dance', 'dance', 'box', 'box', 'idle', 'five', 'close'], nap: ['sleep'], ganesh: []
  };
  function play(a, b, spots) {
    let n = 0, rest = 2, bag = [], last = '', mode = 'none';
    const G = () => spots.ground, down = (p, x) => (p.float < 1 ? home(p, x, G()) : walk(p, x));
    const acts = {
      idle() { const p = Math.random() < .5 ? a : b, f = [() => look(p, 2), () => wave(p, 1.6), () => peek(p), () => seq(leap(p, p.x, p.y, 1, 12), land(p))][Math.random() * 4 | 0]; p.job = f(); },
      walk() { const l = rnd(78, 130); a.job = seq(walk(a, l, 28), look(a, 2), hold(a, rnd(2, 4)), wave(a, 1.2), walk(a, 246, 28)); b.job = seq(hold(b, 2.5), look(b, 2)); },
      sit() { const s = spots.seats(); if (!s) return acts.box(); const t = rnd(9, 14); a.job = seq(sit(a, s[0], t), home(a, 246, G())); b.job = seq(hold(b, .5), sit(b, s[1], t - 1), home(b, 300, G())); },
      box() { const t = rnd(9, 16); a.job = seq(down(a, 254), perch(a, 254, G(), t), home(a, 250, G())); b.job = seq(hold(b, .4), down(b, 300), perch(b, 300, G(), t - .7), home(b, 302, G())); },
      close() { const lean = (p, o) => seq(down(p, o > 0 ? 256 : 298), hold(p, rnd(5, 8), (t, w) => { w.turn = o * .6; w.rot = o * (4 + Math.sin(t * 1.6) * 2); w.sq = Math.sin(t * 2) * .015; if (t > 1.5) w.happy = 1; })); a.job = lean(a, 1); b.job = lean(b, -1); },
      hang() { const h = spots.hook(); if (!h) return acts.box(); const [p, o] = n % 2 ? [b, a] : [a, b]; p.job = seq(down(p, clamp(h.x - 10, 70, 320)), hang(p, h, rnd(6, 9)), home(p, clamp(h.x - 8, 70, 320), G())); o.job = seq(down(o, clamp(h.x + 50, 62, 326)), hold(o, 5, (t, w) => { w.up = 1; w.turn = -.8; if (t > 2) { w.laugh = 1; w.happy = 1; } })); },
      five() { a.job = seq(down(a, 250), five(a, 252, 1)); b.job = seq(down(b, 304), five(b, 302, -1)); },
      dance() { a.job = seq(down(a, 248), dance(a, 5)); b.job = seq(down(b, 306), dance(b, 5)); },
      roll() { a.job = seq(down(a, 246), roll(a, 92), hold(a, 1.5), roll(a, 246)); b.job = seq(down(b, 304), look(b, 3)); },
      sleep() { for (const [p, x, o] of [[a, 258, 1], [b, 302, -1]]) { p.x = x; p.y = G() + 11 * p.s; p.float = 1; p.state = 'sit'; p.job = hold(p, 1e9, (t, w) => Object.assign(w, { flx: -18, frx: 18, fly: 0, fry: 0, lx: -48, ly: -18, rx: 48, ry: -18, rot: o * (8 + Math.sin(t * 1.3)), sq: .03 + Math.sin(t * 1.3 + (o > 0 ? 0 : .8)) * .035, turn: o * .5, up: -.5 })); } }
    };
    const draw1 = () => { if (!bag.length) { bag = [...BAG[mode]]; for (let i = bag.length; i > 1;) { const j = Math.random() * i-- | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } } const k = Math.max(0, bag.findIndex(x => x !== last)); return bag.splice(k, 1)[0]; };
    return {
      season(name) { mode = name; bag = []; last = ''; rest = 1.5; [a, b].forEach((p, i) => { p.wear(name); p.job = null; p.x = i ? 302 : 250; p.y = G(); p.float = 1; p.state = 'stand'; p.p = { ...REST }; }); if (name === 'nap') this.run('sleep'); },
      run(name) { for (const p of [a, b]) { pivot(p, 0); p.p.rot %= 360; if (p.float === 1) p.y = G(); } acts[name](); last = name; n++; rest = mode === 'none' || mode === 'diwali' ? rnd(2.5, 7) : rnd(4, 9); return name; },
      tick(dt) { if (!a.job && !b.job && BAG[mode].length && (rest -= dt) < 0) return this.run(draw1()); },
      hello(p) { if (mode === 'nap') return; if (p.job) p.glee = 1.4; else p.job = seq(leap(p, p.x, p.y, 1, 14), land(p), wave(p, 1.3)); },
      cheer(p) { if (mode === 'nap') return; if (p.job) p.glee = 1.6; else p.job = seq(leap(p, p.x, p.y, 1, 16), land(p), hold(p, .8, (t, w) => { w.happy = w.laugh = 1; })); },
      moving() { return [a, b].some(p => p.state !== 'stand' && p.state !== 'sit') || mode === 'diwali'; }
    };
  }
  /* one of them on their own, for the festival pages. It looks after itself and stops once it is off the page */
  function figure(who, outfit, s, calm) {
    const e = document.createElementNS(NS, 'svg'), p = new Pal(who, s); e.setAttribute('aria-hidden', 'true'); e.setAttribute('class', 'fig'); p.wear(outfit); e.append(p.g); p.step(0); p.paint(0);
    let last = 0; const tick = (now) => { if (!e.isConnected || !e.getClientRects().length) return; if (now - last >= 30) { p.step(Math.min(.05, (now - last) / 1000)); p.paint(0); last = now; } requestAnimationFrame(tick); };
    if (!calm) requestAnimationFrame(() => requestAnimationFrame(tick)); return e;
  }
  return { Pal, figure, play, wave, dance, seq, hold };
})();
