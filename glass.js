/* The turning glass shapes on the Reveal page: one small shader, drawn live.
   If a phone cannot keep up, frames are thinned first, then pixels, and finally the still artwork is used. */
class Glass {
  constructor(calm) { this.calm = calm; this.list = []; this.open = false; this.covered = false; this.q = Math.max(2, Math.min(3, window.devicePixelRatio || 2)); this.nth = 1; }

  add(canvas, still, mini) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    const s = { cv: canvas, still, mini, gl, ph: mini ? .3 : .9, ax: 0, ay: 0, vx: 0, vy: 0, boost: 0, b: 0, bv: 0, m: 0 };
    this.list.push(s);
    if (!gl || !this.build(s)) { s.dead = true; canvas.style.opacity = 0; }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); s.dead = true; canvas.style.opacity = 0; still.style.opacity = 1; });
    canvas.addEventListener('webglcontextrestored', () => { if (this.build(s)) { s.dead = false; s.w = 0; canvas.style.opacity = 1; } });
    let last = null, far = 0;
    canvas.onpointerdown = (e) => { last = [e.clientX, e.clientY]; far = 0; s.held = true; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} };
    canvas.onpointermove = (e) => {
      if (!last) return;
      const k = 310 / (canvas.getBoundingClientRect().width || 310) * (mini ? .5 : 1) * .011, dx = (e.clientX - last[0]) * k, dy = (e.clientY - last[1]) * k;
      far += Math.abs(dx) + Math.abs(dy); last = [e.clientX, e.clientY]; s.ay += dx; s.ax += dy; s.vy = dx * 60; s.vx = dy * 60;
    };
    canvas.onpointerup = canvas.onpointercancel = () => { if (last && far < .08) this.poke(this.list.indexOf(s), 1); last = null; s.held = false; };
  }

  build(s) {
    const gl = s.gl, mk = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const prog = (src) => {
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, src));
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
    };
    s.A = prog(Glass.FS); s.Z = prog(Glass.POST); if (!s.A || !s.Z) return false;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    s.u = {}; for (const n of ['R', 'T', 'K', 'B', 'U', 'M']) s.u[n] = gl.getUniformLocation(s.A, n);
    s.zR = gl.getUniformLocation(s.Z, 'R'); s.tex = gl.createTexture(); s.fb = gl.createFramebuffer();
    return true;
  }

  /* tap: a spin and a spring */
  poke(i, k) {
    const s = this.list[i]; if (!s || this.calm()) return;
    if (this.slow || s.dead) { if (s.still.animate) s.still.animate([{ transform: 'none' }, { offset: .3, transform: 'scale(1.09) rotate(7deg)' }, { offset: .65, transform: 'scale(.98) rotate(-3deg)' }, { transform: 'none' }], { duration: 800, easing: 'ease-out' }); return; }
    s.bv += 7.5 * k; s.boost = Math.min(9, s.boost + 6 * k);
  }

  start() { if (this.raf) return; this.last = 0; const f = (t) => { this.raf = requestAnimationFrame(f); this.frame(t); }; this.raf = requestAnimationFrame(f); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  stills() { this.stop(); for (const s of this.list) { s.cv.style.opacity = 0; s.still.style.opacity = 1; s.still.style.animation = 'float 3.2s ease-in-out infinite alternate'; } }

  frame(now) {
    if (this.slow) return this.stills();
    const calm = this.calm(), raw = this.last ? now - this.last : 16, dt = Math.min(.05, raw / 1000);
    this.last = now; this.n = (this.n || 0) + 1;
    if (this.covered) return;
    for (const s of this.list) {
      if (s.dead || (this.only && this.only !== s)) continue; // a game borrows one shape at a time
      const kind = s.mini ? 2 : this.open && !s.m && this.only !== s ? 1 : 0, gl = s.gl;
      s.ph = (s.ph + (calm ? 0 : dt * (1 + s.boost) * 6.28318 / [14, 9, 12][kind])) % 6.28318; s.boost *= Math.exp(-dt * 1.5);
      s.bv += (-70 * s.b - 5.5 * s.bv) * dt; s.b = Math.max(-1, Math.min(1, s.b + s.bv * dt));
      if (!s.held) { s.vx += (-7 * s.ax - 2.6 * s.vx) * dt; s.vy += (-7 * s.ay - 2.6 * s.vy) * dt; s.ax += s.vx * dt; s.ay += s.vy * dt; }
      if (this.n % this.nth) continue;
      const w = Math.round(s.cv.clientWidth * (s.q || this.q)), h = Math.round(s.cv.clientHeight * (s.q || this.q)); if (!w) continue;
      if (s.w !== w) {
        s.w = w; s.cv.width = w; s.cv.height = h; gl.viewport(0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.tex, 0);
      }
      const cx = Math.cos(s.ax), sx = Math.sin(s.ax), cy = Math.cos(s.ay), sy = Math.sin(s.ay);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.useProgram(s.A);
      gl.uniform2f(s.u.R, w, h); gl.uniform1f(s.u.K, kind); gl.uniform1f(s.u.T, s.ph); gl.uniform1f(s.u.B, s.b); gl.uniform1f(s.u.M, s.m || 0);
      gl.uniformMatrix3fv(s.u.U, false, [cy, sx * sy, cx * sy, 0, cx, -sx, -sy, sx * cy, cx * cy]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(s.Z); gl.uniform2f(s.zR, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (this.slow === undefined) { // one timing test at the start
        const t0 = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); this.warm = (this.warm || 0) + 1;
        if (this.warm > 2 && performance.now() - t0 > 90) { this.slow = true; return this.stills(); }
        if (this.warm > 4) this.slow = false;
      }
      s.still.style.opacity = 0;
    }
    if (raw < 1000) { this.ema = (this.ema || 14) * .96 + raw * .04; if (this.ema > 22) { this.ema = 14; if (this.nth < 2) this.nth = 2; else if (this.q > 2) this.q = Math.max(2, this.q - .5); } }
    if (calm) this.stop();
  }
}
Glass.FS = `precision highp float;
uniform vec2 R; uniform float T; uniform float K; uniform float B; uniform float M; uniform mat3 U; // M: 0 = the floating shape, 1 = ready to play
mat3 M1, M2; vec3 P1;
float h(float a,float b,float x){return smoothstep(a,b,x);}
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
float tor(vec3 p,float a,float b){return length(vec2(length(p.xz)-a,p.y))-b;}
float wash(vec3 p,float mid,float hw,float hh,float r){vec2 q=abs(vec2(length(p.xz)-mid,p.y))-vec2(hw,hh)+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec2 mn(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 map(vec3 p){
  if(K<.5){float o=(.56+.11*B)*(1.-M);vec2 a=vec2(tor(M1*(p+vec3(o,0.,0.)),.92,.25),1.);return mn(a,vec2(tor(M2*(p-vec3(o,0.,0.)),.92,.25-.2*M*M),2.));}
  if(K<1.5){vec3 q=M1*p;float e=length(q.xz)-1.06;q.y=abs(q.y)+.42*e*e;vec2 a=vec2(wash(q,1.06,.46,.25,.2)*.86,1.);return mn(a,vec2(length(p-P1)-.5,2.));}
  vec3 q=M1*p;float s=(.1*sin(T*2.)+.2*B)*(1.-M)-.5*M;
    vec2 a=vec2(wash(q-vec3(0.,.98+s,0.),.5,.24,.15,.12),1.);
  a=mn(a,vec2(wash(q+vec3(0.,.98+s,0.),.5,.24,.15,.12),1.));
  a=mn(a,vec2(wash(q,.72,.32,.15,.12),2.));
  vec2 c=abs(vec2(length(q.xz),q.y))-vec2(.09,1.5);
  return mn(a,vec2(length(max(c,0.))+min(max(c.x,c.y),0.)-.04,3.));
}
vec3 nrm(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float soft(vec3 d,vec3 l,float a,float b){return h(a,b,dot(d,normalize(l)));}
vec3 env(vec3 d,float lights){d=d*U;
  float y=d.y*.5+.5,x=d.x*.5+.5;
  vec3 a=mix(vec3(.40,.34,.90),vec3(.58,.56,1.),h(0.,.3,y));a=mix(a,vec3(.77,.77,1.),h(.3,.5,y));a=mix(a,vec3(.95,.94,1.),h(.5,.64,y));a=mix(a,vec3(.68,.73,1.),h(.64,.8,y));a=mix(a,vec3(1.),h(.8,1.,y));
  vec3 b=mix(vec3(.52,.71,1.),vec3(.79,.80,1.),h(0.,.35,x));b=mix(b,vec3(.86,.77,1.),h(.35,.62,x));b=mix(b,vec3(1.,.64,.87),h(.62,.88,x));b=mix(b,vec3(1.,.83,.92),h(.88,1.,x));
  vec3 c=mix(a,b,.48);
  c+=lights*(1.5*vec3(1.)*soft(d,vec3(-3.,5.,4.),.942,.974)+1.2*vec3(1.,.62,.86)*soft(d,vec3(5.,1.,2.),.937,.971)+1.*vec3(.45,.62,1.)*soft(d,vec3(-5.,-2.,1.),.925,.968)+.8*vec3(.95,.92,1.)*soft(d,vec3(1.,4.,-4.),.915,.968));
  return c;
}
vec3 film(float c){return .5+.5*cos(6.2832*(vec3(1.,1.18,1.4)*(1.15*c+.2)+vec3(.0,.12,.3)));}
void main(){
  vec2 u=(2.*gl_FragCoord.xy-R)/R.y;
  float sc=1.32;
  if(K<.5){sc=1.24;}
  else if(K<1.5){M1=rx(-.75)*ry(0.)*rz(.34*sin(T))*rx(.2*cos(T));P1=vec3(0.,.07*sin(T*2.),.02)+vec3(0.,.62,.62)*B;sc=1.36;}
  else{M1=rz((.95+.12*sin(T))*(1.-M))*ry(T)*rx(-.42*M);sc=1.42;}
  vec3 ro=vec3(u*sc*.72,7.),rd=normalize(vec3(u*sc*.045,-1.));
  if(K<.5){float tt=T>3.1416?T-6.2832:T;mat3 S=ry(.22*sin(T)*(1.-M))*rx(.25+.2*M);vec3 z=vec3(.56,0.,0.);ro=S*ro;rd=S*rd;M1=rx(tt*(1.-M));M2=rx((tt+1.5708+.3*sin(tt*2.))*(1.-M));}
  ro=U*ro;rd=U*rd;
  float t=4.6,near=1e3,side=1.,px=sc*1.5/R.y;vec3 col=vec3(0.),th=vec3(1.);bool any=false;vec3 p=ro+rd*t;float id=0.,seg=0.;
  float b=dot(ro,rd),c2=dot(ro,ro)-3.4;if(b*b-c2<0.){gl_FragColor=vec4(0.);return;}
  t=max(0.,-b-sqrt(b*b-c2));p=ro+rd*t;
  for(int k=0;k<7;k++){
    float s=0.;bool hit=false;vec2 m;
    for(int i=0;i<46;i++){m=map(p+rd*s);float d=m.x*side;if(!any)near=min(near,d);if(d<.0012){hit=true;break;}s+=max(d,.0012);if(s>5.5)break;}
    p+=rd*s;
    if(side<0.){vec3 tint=id<1.5?vec3(.42,.36,.02):(id<2.5?vec3(.03,.34,.12):vec3(.5,.45,.03));th*=exp(-tint*s*.8);}
    if(!hit)break;
    any=true;id=m.y;vec3 n=nrm(p)*side;float ci=clamp(-dot(n,rd),0.,1.);
    float F=.045+.955*pow(1.-ci,5.);vec3 rf=reflect(rd,n);
    vec3 ir=film(ci);
    if(side>0.){col+=th*(F*env(rf,1.)*1.05+(env(rf,1.)-env(rf,0.))*.42+ir*vec3(.13,.06,.17)*pow(1.-ci,1.6));th*=1.-F;
      vec3 q=refract(rd,n,1./1.36);rd=q;side=-1.;p-=n*.004;}
    else{vec3 q=refract(rd,n,1.36);
      if(dot(q,q)<.01){rd=rf;p+=n*.004;}
      else{col+=th*F*env(rf,1.)*.6;th*=1.-F;rd=q;side=1.;p-=n*.004;}}
  }
  col+=th*env(rd,.55);
  float a=any?1.:0.;
  if(!any){a=1.-h(0.,px,near);col=vec3(.86,.84,1.);}
  col=clamp(col,0.,1.);col=mix(col,col*col*(3.-2.*col),.25);
  gl_FragColor=vec4(min(col,1.)*a,a);
}`;
Glass.POST = `precision mediump float;uniform sampler2D S;uniform vec2 R;
float l(vec4 c){return dot(c.rgb,vec3(.3,.55,.15))+c.a*.5;}
void main(){vec2 p=1./R,u=gl_FragCoord.xy*p;vec4 m=texture2D(S,u);
float a=l(texture2D(S,u+vec2(-1.,-1.)*p)),b=l(texture2D(S,u+vec2(1.,-1.)*p)),c=l(texture2D(S,u+vec2(-1.,1.)*p)),d=l(texture2D(S,u+vec2(1.,1.)*p)),e=l(m);
float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));
vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-8.,8.)*p;
vec4 x=.5*(texture2D(S,u+g*(1./3.-.5))+texture2D(S,u+g*(2./3.-.5)));
vec4 y=x*.5+.25*(texture2D(S,u-g*.5)+texture2D(S,u+g*.5));float q=l(y);
gl_FragColor=(q<lo||q>hi)?x:y;}`;
