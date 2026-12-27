/* The opening: a stack of glass notes unfolds into the box, and its pearl becomes the two of you. */
window.Cash = (() => {
/* Pearlbox opening: a stack of glass notes that builds the box. One small shader traces six glass notes and two pearls. */
class Cash {
  constructor(cv, alpha = true) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl', { alpha, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }); if (!gl || !Cash.note || !Cash.note.naturalWidth) { this.dead = true; return; }
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(), f = mk(gl.FRAGMENT_SHADER, Cash.FS);
    gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { this.dead = true; this.why = gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p); return; }
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex(Cash.note); this.u = {}; for (const n of ['R', 'Z', 'J', 'ro', 'cam', 'C', 'M', 'H', 'E', 'S', 'Q', 'page', 'gy', 'sh', 'fl', 'far']) this.u[n] = gl.getUniformLocation(p, n);
  }
  tex(im) { // the engraving; sharp from close up, calm from far away
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  /* s: { cam:{yaw,el,dist,at,fov}, notes:[{c,m,h,r,e,s}], pearls:[{c,r,k}] , page:[r,g,b], ground, shadow } */
  draw(s, jx = 0, jy = 0) {
    const gl = this.gl, u = this.u, w = this.cv.width, h = this.cv.height, k = s.cam, ce = Math.cos(k.el), se = Math.sin(k.el), cy = Math.cos(k.yaw), sy = Math.sin(k.yaw);
    const F = [-sy * ce, -se, -cy * ce], X = [cy, 0, -sy], Y = [-sy * se, ce, -cy * se]; // looking down -F
    gl.viewport(0, 0, w, h); gl.uniform2f(u.R, w, h); gl.uniform1f(u.Z, k.zoom); gl.uniform2f(u.J, jx - (k.px || 0) * w, jy - (k.py || 0) * w);
    gl.uniform3f(u.ro, k.at[0] - F[0] * k.dist, k.at[1] - F[1] * k.dist, k.at[2] - F[2] * k.dist); gl.uniformMatrix3fv(u.cam, false, [...X, ...Y, ...F]);
    const C = [], M = [], H = [], E = []; for (const n of s.notes) { C.push(...n.c); M.push(...n.m); H.push(...n.h, n.r); E.push(n.e, n.s === undefined ? -9 : n.s, n.o === undefined ? 1 : n.o); }
    gl.uniform3fv(u.C, C); gl.uniformMatrix3fv(u.M, false, M); gl.uniform4fv(u.H, H); gl.uniform3fv(u.E, E);
    const S = [], Q = []; for (const p of s.pearls) { S.push(...p.c, p.r); Q.push(p.k, p.clip === undefined ? -99 : p.clip, 0); } gl.uniform4fv(u.S, S); gl.uniform3fv(u.Q, Q);
    gl.uniform3fv(u.page, s.page); gl.uniform1f(u.gy, s.ground); gl.uniform1f(u.sh, s.shadow); gl.uniform1f(u.far, k.dist);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
Cash.FS = `precision highp float;
uniform vec2 R,J; uniform sampler2D art; uniform float Z,gy,sh,far; uniform vec3 ro,page; uniform mat3 cam;
uniform vec3 C[6]; uniform mat3 M[6]; uniform vec4 H[6]; uniform vec3 E[6]; uniform vec4 S[2]; uniform vec3 Q[2]; // Q: 0 white, -1 violet, 1 pink
const float N=1.46;
float sq(float x){return x*x;}
// where a straight line passes through a rounded slab (thin along y)
vec2 span(vec3 o,vec3 d,vec4 h){
  vec3 id=1./(abs(d)+1e-6)*(step(0.,d)*2.-1.), m=-o*id; float ky=abs(h.y*id.y), y0=m.y-ky, y1=m.y+ky, a=1e5, b=-1e5, u, v;
  vec2 k=abs(vec2(h.x,h.z-h.w)*id.xz); u=max(m.x-k.x,m.z-k.y); v=min(m.x+k.x,m.z+k.y); if(u<v){a=u;b=v;}
  k=abs(vec2(h.x-h.w,h.z)*id.xz); u=max(m.x-k.x,m.z-k.y); v=min(m.x+k.x,m.z+k.y); if(u<v){a=min(a,u);b=max(b,v);}
  float A=dot(d.xz,d.xz)+1e-6; vec2 q=h.xz-h.w;
  for(int i=0;i<4;i++){ vec2 c=o.xz-vec2(i<2?q.x:-q.x,(i==0||i==2)?q.y:-q.y); float B=dot(c,d.xz), D=B*B-A*(dot(c,c)-h.w*h.w); if(D>0.){D=sqrt(D);a=min(a,(-B-D)/A);b=max(b,(-B+D)/A);} }
  return vec2(max(a,y0),min(b,y1));
}
float edge(vec2 p,vec4 h,out vec2 g){ vec2 s=vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.), q=abs(p)-(h.xz-h.w), m=max(q,0.); float l=length(m); g=l>1e-5?m/l*s:(q.x>q.y?vec2(s.x,0.):vec2(0.,s.y)); return l+min(max(q.x,q.y),0.)-h.w; }
vec3 nrm(vec3 p,vec4 h){ vec2 g; float e=edge(p.xz,h,g), b=min(h.y*1.25,.09), y=abs(p.y)-h.y, sy=p.y<0.?-1.:1.;
  if(y>e){ float u=clamp(1.+e/b,0.,1.); u*=u*.72; return normalize(vec3(g.x*u,sy*sqrt(1.-u*u),g.y*u)); }
  float v=clamp(1.+y/h.y,0.,1.); v=v*v*.7; float c=sqrt(1.-v*v); return normalize(vec3(g.x*c,sy*v,g.y*c)); }
float box(vec2 p,vec2 c,vec2 r,float s){ p=abs(p-c)-r; return (1.-smoothstep(-s,s,p.x))*(1.-smoothstep(-s,s,p.y)); }
// the room the glass reflects: two soft lamps, a strip, a blue side and a pink side. d is in camera space
vec3 room(vec3 d){
  vec3 c=mix(vec3(.55,.47,.93),vec3(.95,.93,1.),smoothstep(-.7,.6,d.y)); c=mix(c,vec3(.62,.74,1.),smoothstep(.2,.95,-d.x)*.75); c=mix(c,vec3(1.,.70,.87),smoothstep(.25,.95,d.x)*.8);
  float f=max(d.y,.05); vec2 q=d.xz/f; c+=1.5*step(.05,d.y)*(box(q,vec2(-.55,.35),vec2(.5,.3),.1)+.8*box(q,vec2(.95,-.2),vec2(.14,.7),.06)); c+=.9*box(d.xy,vec2(-.86,.12),vec2(.05,.42),.03); return c;
}
// what bent light picks up: clear when it goes straight on, blue, violet and pink as it bends away
vec3 tint(vec3 v,float k){ vec3 c=mix(vec3(.45,.36,.92),vec3(.45,.60,1.),smoothstep(-.05,.55,-v.x)); c=mix(c,vec3(.98,.60,.85),smoothstep(.0,.5,v.x)); c=mix(c,vec3(.36,.27,.80),smoothstep(.1,.7,-v.y)*.7); c=mix(c,vec3(.80,.77,1.),smoothstep(.12,.6,v.y)*.55); return mix(vec3(1.),c,k); }
float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
// the engraving, kept true to size: when a note changes shape only the plain part between the frame and the seal gives way
vec2 leaf(vec2 p,vec4 h){ float x=p.x*1.06/h.x, a=abs(p.y), s=p.y<0.?-1.:1., g=h.z-.52; if(g<=0.) return vec2(x/2.12+.5,p.y*.52/h.z/1.04+.5);
  float w=abs(x), k=w<.36?.331:w<.852?.222:.17, y=a<k?a:a>k+g?a-g:-1.; if(y<0.){ if(w<.852) return vec2(.5); y=.17+mod(a-.17,.095); } // the plain gap stays clear, the braid runs on
  return vec2(x/2.12+.5,s*y/1.04+.5); }
vec3 pearl(vec3 n,vec3 d,float k){ // n and d in camera space
  vec3 a=k<0.?mix(vec3(.96,.94,1.),vec3(.52,.44,.95),-k):mix(vec3(.985,.97,1.),vec3(1.,.66,.83),k), b=k<0.?mix(vec3(.72,.66,.95),vec3(.27,.18,.72),-k):mix(vec3(.72,.66,.95),vec3(.82,.33,.60),k);
  float l=dot(n,normalize(vec3(-.45,.75,.55)))*.5+.5; vec3 c=mix(b,a,smoothstep(.12,.86,l)); float f=pow(1.-max(dot(n,-d),0.),3.);
  c+=vec3(1.,.72,.88)*f*.55*smoothstep(-.1,.8,n.x-n.y*.6); c+=vec3(.75,.85,1.)*f*.3*smoothstep(0.,.8,-n.x); vec3 r=reflect(d,n); float q=max(r.y,.05);
  c+=.95*step(.05,r.y)*box(r.xz/q,vec2(-.5,.45),vec2(.36,.24),.16); return c+.10*room(r)*.6; }
void main(){
  vec2 px=(gl_FragCoord.xy+J-.5*R)/R.x; vec3 rd=normalize(cam*vec3(px*Z,1.)), o=ro, d=rd; mat3 V=mat3(cam[0],cam[1],-cam[2]); float aa=.62*Z/R.x*far;
  vec3 col=vec3(0.), T=vec3(1.); float solid=0.; int last=-1;
  for(int s=0;s<7;s++){
    float t=1e4, tb=0.; int id=-1; vec3 lo,ld; vec4 hh; vec3 ee; mat3 mm; vec3 cc;
    for(int i=0;i<6;i++){ if(i==last||E[i].z<.01) continue; vec3 a=o-C[i]; float b=dot(a,d); if(b*b-dot(a,a)+dot(H[i].xz,H[i].xz)<0.) continue; vec3 p=a*M[i], q=d*M[i]; vec2 h=span(p,q,H[i]); if(h.x<h.y&&h.x>-.02&&h.x<t){t=h.x;tb=h.y;id=i;lo=p;ld=q;hh=H[i];ee=E[i];mm=M[i];} }
    for(int i=0;i<2;i++){ vec3 a=o-S[i].xyz; float b=dot(a,d), D=b*b-dot(a,a)+S[i].w*S[i].w; if(S[i].w>.001&&D>0.){ float h=-b-sqrt(D); if(h>1e-3&&h<t+(id>=0&&id<6?.004:0.)&&o.y+d.y*h>Q[i].y){t=h;id=10+i;} } }
    if(id<0) break;
    if(id>9){ vec4 q=id==10?S[0]:S[1]; vec3 n=normalize(o+d*t-q.xyz); float e=1.; col+=T*pearl(n*V,d*V,id==10?Q[0].x:Q[1].x); T*=0.; break; }
    last=id; vec3 p=lo+ld*t, n=nrm(p,hh); float c=max(dot(n,-ld),0.), F=.035+.80*pow(1.-c,5.);
    // a pearl set inside this note
    vec3 inn=refract(ld,n,1./N); vec2 sp=span(p+inn*.001,inn,hh); float L=max(sp.y,0.); vec3 p1=p+inn*(L+.001), n1=nrm(p1,hh), out_=refract(inn,-n1,N); float tir=0.; if(dot(out_,out_)<.1){out_=reflect(inn,-n1);tir=1.;}
    vec3 wd=mm*out_, dv=(wd-d)*V; float bend=smoothstep(.05,.75,length(dv)+tir*.12), op=ee.z;
    vec3 re=mm*reflect(ld,n)*V; col+=T*F*room(re)*op;
    vec3 ri=mm*reflect(inn,-n1)*V; float c1=max(dot(n1,inn),0.); col+=T*(.03+.30*pow(1.-c1,3.))*room(ri)*.30*op*(1.-bend*.5);
    vec3 A=tint(dv,bend*.86)*exp(-L*vec3(.16,.185,.035)); 
    // frosted engraving, half way into the glass
    float tm=abs(ld.y)>.08?-lo.y/ld.y:-1.; vec3 pm=lo+ld*tm; vec2 g; float ie=edge(pm.xz,hh,g);
    if(tm>0.&&ie<-.03){ float wd2=aa/max(abs(ld.y),.3), v=0., gl0=0.; vec3 ink=mix(vec3(.27,.18,.84),vec3(.70,.22,.74),smoothstep(-.9,1.1,pm.x));
      if(ee.x>.01){ vec2 u=leaf(pm.xz,hh); vec4 a0=texture2D(art,u); float a1=texture2D(art,u+vec2(-.0016,-.0034)).r; v=a0.r*ee.x; gl0=clamp(a1-a0.r,0.,1.)*ee.x; col+=T*gl0*.55*op; A*=1.-gl0*.45; // a lit lip beside every cut line
        float hs=a0.g*ee.x, ph=pm.z*5.+(mm*ld).x*7.+C0(id).x*2.; float w1=.5+.5*sin(ph*2.2), w2=.5+.5*sin(ph*3.7+1.3); vec3 foil=mix(mix(vec3(.62,.56,1.),vec3(.70,.90,1.),w1),vec3(1.,.72,.90),w2*.75); col+=T*hs*.80*foil*op; A*=1.-hs*.80; }
      col+=T*v*.84*ink*op; A*=1.-v*.84; A*=mix(vec3(1.),vec3(.93,.91,1.),smoothstep(-.115,-.125,ie)*mix(.12,1.,ee.x));
      float sw=exp(-sq((pm.x+pm.z*.5-ee.y)*5.)); col+=T*sw*.55*op; A*=1.-sw*.30; }
    // light caught on the edge of the glass
    vec2 g0; float ed=edge(p.xz,hh,g0), rim=exp(-sq((ed+.02)/max(.012,aa*1.7)))*min(1.,.012/(aa*1.7))*smoothstep(hh.y-aa*1.5,hh.y,abs(p.y)+.0005); vec3 nc=mm*n*V; col+=T*rim*(.3+.7*smoothstep(-.1,.7,nc.y))*.6*op; T*=1.-.42*min(1.,.006/(aa*1.5)+.25)*exp(-sq((ed+.001)/max(.006,aa*1.5)))*op*vec3(1.,1.12,.25)*step(-.012,ed)*exp(-sq((hh.y-abs(p.y))/max(.011,aa*1.8))); 
    T*=mix(vec3(1.),A*(1.-F),op); o=mm*p1+C0(id); d=normalize(mix(d,wd,.55)); o+=d*.0005;
  }
  // soft violet shadow on the page
  vec3 g=vec3(0.); float s=0.;
  if(sh>0.&&rd.y<-.01&&max(T.r,max(T.g,T.b))>.01){ vec3 q=ro+rd*((gy-ro.y)/rd.y); for(int i=0;i<6;i++){ if(E[i].z<.01) continue; vec3 a=M[i][0]*H[i].x, b=M[i][1]*H[i].y, e=M[i][2]*H[i].z; float up=max(C[i].y-gy,0.), k=.030+up*up*.10+up*.03; vec2 c=C[i].xz+vec2(.10,.10)*up;
      float xx=a.x*a.x+b.x*b.x+e.x*e.x, zz=a.z*a.z+b.z*b.z+e.z*e.z, xz=a.x*a.z+b.x*b.z+e.x*e.z; xx=xx*.42+k; zz=zz*.42+k; xz*=.42; float D=xx*zz-xz*xz; vec2 r=q.xz-c; float m=(zz*r.x*r.x-2.*xz*r.x*r.y+xx*r.y*r.y)/D; s=1.-(1.-s)*(1.-.30*E[i].z*exp(-.5*m*m*.5-.25*m)/(1.+up*1.7)); }
    s*=sh; T*=mix(vec3(1.),vec3(.55,.46,.88),clamp(s,0.,1.)); }
  float mt=min(T.r,min(T.g,T.b)); col+=(T-mt)*page; float al=1.-mt; col=min(col,vec3(1.)); gl_FragColor=vec4(min(col,vec3(1.)),clamp(max(al,max(col.r,max(col.g,col.b))*0.),0.,1.));
}`.replace(/C0\(id\)/g, 'cc').replace('mm=M[i];}', 'mm=M[i];cc=C[i];}');
const RY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; }; // columns x,y,z
const STEP = .100, iconPose = () => {
  const tw = [.0, -.012, .008, -.008, .012, .07], sx = [.012, -.016, .01, -.012, .008, 0], notes = tw.map((a, i) => ({ c: [sx[i], i * STEP, sx[5 - i] * .8], m: RY(a), h: [1.06, .036, .52], r: .085, e: i === 5 ? 1 : 0 })), top = 5 * STEP;
  return { cam: { yaw: -.50, el: .92, dist: 9, at: [0, .20, 0], zoom: .318 }, notes, pearls: [{ c: [0, top + .03, 0], r: .205, k: .85, clip: top - .03 }, { c: [0, 0, 0], r: 0, k: 0 }], page: [1, 1, 1], ground: -.10, shadow: 1 };
};
/* the move. t in seconds; the box is shut at END */
const END = 2.62, PI = Math.PI, cl = (x) => Math.max(0, Math.min(1, x)), at = (t, a, b) => cl((t - a) / (b - a)), mx = (a, b, k) => a + (b - a) * k,
  io = (x) => x * x * x * (x * (x * 6 - 15) + 10), out3 = (x) => 1 - Math.pow(1 - x, 3), in2 = (x) => x * x, back = (x, s = 1.5) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2),
  mul = (A, B) => { const r = []; for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) r.push(A[k] * B[c * 3] + A[3 + k] * B[c * 3 + 1] + A[6 + k] * B[c * 3 + 2]); return r; }, RX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; }, RZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; },
  drop = (x, b = .16) => (x < .62 ? 1 - in2(x / .62) : b * 4 * ((x - .62) / .38) * (1 - (x - .62) / .38)); // falls, then one small bounce
const BOX = { w: .985, d: .56, y: .78 }, S0 = 145, AT = -.09, HOVER = 34 / S0; // S0: pixels to one unit on the finished Home screen
const world = (x, y) => [(x - 195) / S0, (422 - y) / S0 / .985 + AT, 0];
const T0 = 1.90; // the glass box is whole and the real one takes over
/* t in seconds. L: when the lid comes down. pals: where the two sit on the lid, or null */
function pose(t, L = 2.55, pals = { a: [250, 238], b: [302, 238] }) {
  const s = iconPose(), n = s.notes, B = BOX, I = iconPose().notes, squash = Math.sin(PI * at(t, .02, .26)), floor = -B.y;
  const spin = -PI * 2 * io(at(t, .20, 1.86)), sink = io(at(t, .24, .92)), TW = [0, -.012, .008, -.008, .012, .07];
  const TO = [0, 0, -PI / 2, PI / 2, PI, 0], ORD = [0, 2, 1, 1, 0]; // they glide out together; the back one folds first, the front one last
  const etch = out3(at(t, .24, .62)) * (1 - io(at(t, 1.60, 1.95))), solid = 1 - io(at(t, T0 + .02, T0 + .34));
  const ride = t < L - .04 ? 1 : t < L + .21 ? 1 - in2(at(t, L - .04, L + .21)) : 0; // the lid and whoever sits on it
  n.forEach((q, i) => {
    const y0 = I[i].c[1] * (1 - squash * .24); q.e = i === 5 ? 1 - io(at(t, L - .5, L - .12)) : etch; q.o = i === 5 ? (1 - at(t, L - .02, L + .12)) * mx(1, .72, io(at(t, L - .4, L - .1))) : solid;
    if (i > 0 && i < 5) {
      const d = .055 * ORD[i], out = io(at(t, .46, 1.10)), fold = io(at(t, 1.12 + d * 1.1, 1.70 + d * 1.1)), over = Math.sin(PI * at(t, 1.60 + d * 1.1, 1.86 + d * 1.1)) * .05, side = i === 2 || i === 3, sw = io(at(t, .20, .86)), hinge = side ? B.w - .03 : B.d - .03;
      const phi = spin + (side ? TO[i] : TO[i] * sw) + TW[i] * (1 - out), al = PI / 2 * fold - over, grow = io(at(t, .5, 1.1)), hw = side ? mx(1.06, B.y, grow) : mx(.52, B.y, grow), rad = (hinge + Math.cos(al) * hw) * out + .02 * fold;
      const arc = Math.sin(PI * at(t, .20, 1.10)) * (.10 + .07 * i);
      q.c = [Math.sin(phi) * rad, mx(y0, floor, out) + arc + Math.sin(al) * hw * out, Math.cos(phi) * rad]; q.m = side ? mul(mul(RY(spin + TW[i] * (1 - out)), RZ(i === 2 ? -al : al)), RY(0)) : mul(RY(phi), RX(al)); q.h = side ? [hw, mx(.036, .05, grow), mx(.52, B.d - .09, grow)] : [mx(1.06, B.w, grow), mx(.036, .05, grow), hw]; q.r = mx(.085, .16, grow);
    } else if (i === 0) {
      const k = io(at(t, .5, 1.1)); q.c = [q.c[0] * (1 - sink), mx(y0, floor, sink), q.c[2] * (1 - sink)]; q.m = RY(spin); q.h = [mx(1.06, B.w - .02, k), mx(.036, .05, k), mx(.52, B.d - .02, k)]; q.r = mx(.085, .2, k);
    } else { // the top note swings up behind, turns over once, waits there, then slides across as the lid
      const go = io(at(t, .16, .86)), over = io(at(t, L - .50, L - .08)), lift = io(at(t, 1.25, 1.95)), k = io(at(t, L - .5, L - .1));
      q.c = [0, mx(mx(y0, 1.18, go) + Math.sin(PI * go) * .55 + lift * .30 + Math.sin(t * 3) * .02 * go, .95 + HOVER * ride, over), mx(-1.75 * go, 0, over)];
      q.m = mul(RY(TW[5] * (1 - go) + .22 * Math.sin(PI * at(t, .3, 1.9))), RX((-PI * 2 + .55 + .35 * lift) * go * (1 - over) - PI * 2 * over)); q.h = [mx(1.06, 1.06, k), mx(.036, .070, k), mx(.52, B.d + .02, k)]; q.r = mx(.085, .30, k);
    }
    q.s = i === 5 ? -9 : mx(-2.6, 2.8, at(t, .92 + [.10, .20, .0, .20, .05][i], 1.44 + [.10, .20, .0, .20, .05][i]));
  });
  // the pearl is tossed up, becomes two, and they circle on the base while the box folds shut around them
  const top = 5 * STEP + .03, apex = 1.55, by = floor + .05 + .2, part = io(at(t, .50, 1.0)), fall = at(t, .62, 1.24);
  const y = t < .62 ? mx(top - squash * .11, apex, out3(at(t, .17, .62))) : mx(by, apex, drop(fall, .16)), turn = at(t, .55, 2.0), an = PI * -.1 + PI * 2.1 * (1 - Math.pow(1 - turn, 2)), rad = .36 * part - .13 * io(at(t, 1.4, 2.0));
  s.pearls = [1, -1].map((g, i) => {
    const c = [Math.cos(an) * rad * g, y + (i ? .05 * Math.sin(PI * fall) : 0), Math.sin(an) * rad * g]; let r = i ? .2 * out3(at(t, .50, .78)) : mx(.205, .2, part);
    if (pals) { const p = world(...pals[i ? 'a' : 'b']), a = L - (i ? .54 : .46), h = at(t, a, a + .46), dip = Math.sin(PI * at(t, a + .46, a + .62)) * .03; if (h > 0) { const e = h, pk = 2.02; c[0] = mx(c[0], p[0], e); c[2] = mx(c[2], 0, e); const u = .56, g1 = p[1] + HOVER * ride - dip; c[1] = h < u ? mx(c[1], pk, 1 - Math.pow(1 - h / u, 2)) : mx(pk, g1, Math.pow((h - u) / (1 - u), 2)); r = mx(r, 19 / S0, io(h)); } if (t > L + .16) r = 0; }
    else r *= 1 - io(at(t, T0, T0 + .3));
    return { c, r, k: i ? -1 : .85, clip: t < .18 ? top - squash * .11 - .06 : -99 };
  });
  const wide = io(at(t, .18, .98)) * (1 - io(at(t, 1.20, 1.96))), low = io(at(t, 1.0, 1.96)); s.cam = { yaw: -.50 * (1 - io(at(t, .2, 1.7))), el: mx(mx(.92, .98, io(at(t, .2, .9))), .17, low), dist: 9, at: [0, mx(mx(.20, -.10, wide), AT, low), 0], zoom: mx(mx(.415, 390 / 9 / S0, low), .62, wide) };
  s.ground = mx(-.10, floor - .08, sink); s.shadow = 1 - io(at(t, T0 - .1, T0 + .2)); s.end = L + .24; return s;
}
const note = new Image(); note.src = 'img/note.webp';
return Object.assign(Cash, { pose, T0, note });
})();
