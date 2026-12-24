// What he looks like as a liquid: one smooth skin and not a single hair.
// The droplets are added up in a block of space, together with a finer crowd of points in the shape of a cat while he changes and the shape of his head.
// Each pixel then follows its line of sight into the block until it meets the surface, so his body, his face and the puddle are always one piece.
import { T, V3, G, LIT, raw, FRAG } from './gfx.js'

export const SKIN = `uniform vec4 uB[87]; uniform vec3 uLo, uHi;
mat4 skin(vec4 b, vec4 w) { vec4 r0 = vec4(0.), r1 = vec4(0.), r2 = vec4(0.); w /= w.x+w.y+w.z+w.w; for (int i = 0; i < 4; i++) { int k = int(b[i]+.5)*3; r0 += uB[k]*w[i]; r1 += uB[k+1]*w[i]; r2 += uB[k+2]*w[i]; } return mat4(r0, r1, r2, vec4(0., 0., 0., 1.)); }
`
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const SX = 2048, SY = 1024, HC = .036, HF = .0185, KC = 15, KF = 9, SPAN = .029   // atlas size, reach of a droplet and of a fine point, how many layers each can touch, and how far the skin can lie from a droplet
const cum = t => { const z = clamp(t / HC, -1, 1), q = z * z; return .5 + 1.23047 * z * (1 + q * (-1.33333 + q * (1.2 + q * (-.571429 + q * .111111)))) }   // the share of a droplet that lies below a plane at this height
const amount = (s, h) => s ** 3 / (.6383 * h ** 3)                    // so that a full crowd adds up to 1. The skin lies where the sum is a half

const SPLAT = `uniform vec3 uVlo, uVn; uniform float uVh, uVcol, uH, uA; out vec2 vQ; flat out vec4 vA; flat out float vD;
void splat(vec2 corner, vec3 p, vec3 a, float amp, int l) {   // one layer's slice through a round blob
  vec3 q = (p-uVlo)/uVh; float k = floor(q.y)+float(l), dy = (k+.5-q.y)*uVh, R2 = uH*uH-dy*dy; if (amp < .003 || R2 <= 0. || k < 0. || k >= uVn.y) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 c = clamp(q.xz+corner*sqrt(R2)/uVh, vec2(0.), uVn.xz); vQ = (c-q.xz)*uVh/uH; vD = dy*dy/(uH*uH); vA = vec4(a, amp*uA); gl_Position = vec4((vec2(mod(k, uVcol), floor(k/uVcol))*uVn.xz+c)/vec2(${SX / 2}., ${SY / 2}.)-1., 0., 1.);
}
`
const ADD = `in vec2 vQ; flat in vec4 vA; flat in float vD; void main() { float w = 1.-dot(vQ, vQ)-vD; if (w <= 0.) discard; w = w*w*w*vA.w; o = vec4(vA.rgb*w, w); }`

const LOOK = `
in vec2 v; uniform highp sampler3D uHs; uniform sampler2D uVol, uSpan, uHm; uniform mat4 pInv, vInv, projectionMatrix; uniform vec3 uVlo, uVn, uHlo, uHn, uHc; uniform float uVh, uVcol, uHh, uHk, uPx, uNw, uCalm; uniform vec4 uHI[3], uNa, uNb, uJar, uHead; uniform vec2 uJarB; uniform int uNs; uniform float uWetS; uniform vec4 uSa[6], uSb[6];
#ifdef VESSEL
uniform highp sampler3D uVs; uniform vec4 uVb, uWob; uniform vec3 uVk; uniform vec3 uVw; uniform float uVin;   // corner and grain of the block, its size, then the thickness of the glass, the height where it ends, and whether he is shut in
vec4 ves(vec3 p) { vec3 q = (p-uVb.xyz)/uVb.w, c = clamp(q, vec3(0.), uVk-1.); vec4 t = textureLod(uVs, (c+.5)/uVk, 0.); return vec4(t.xyz, t.w+length(q-c)*uVb.w); }   // which way is out, and how far
vec3 calm(vec3 p) { vec3 c = vec3(uVb.x+.5*(uVk.x-1.)*uVb.w, uWob.w, uVb.z+.5*(uVk.z-1.)*uVb.w); p -= c; p.xz -= uWob.xy*p.y; return c+p/vec3(1.-.5*uWob.z, 1.+uWob.z, 1.-.5*uWob.z); }   // jelly: how he leans in x and z, how far he is stretched, and the height of his foot. This undoes it
#endif
vec4 vol(vec3 p) {
  vec3 q = (p-uVlo)/uVh; if (any(lessThan(q, vec3(.5))) || any(greaterThan(q, uVn-.5))) return vec4(0.); float y = q.y-.5, k = floor(y); vec2 a = vec2(mod(k, uVcol), floor(k/uVcol)), b = vec2(mod(k+1., uVcol), floor((k+1.)/uVcol));
  return mix(textureLod(uVol, (a*uVn.xz+q.xz)/vec2(${SX}., ${SY}.), 0.), textureLod(uVol, (b*uVn.xz+q.xz)/vec2(${SX}., ${SY}.), 0.), y-k);
}
vec3 rest(vec3 p) { vec4 h = vec4(p, 1.); vec3 r = vec3(dot(uHI[0], h), dot(uHI[1], h), dot(uHI[2], h)); return vec3(r.x, -r.z, r.y); }   // into his head's own space
float soft(float d, float w) { float s = clamp(.5-d/(2.*w), 0., 1.); return s*s*(3.-2.*s); }
float headF(vec3 p) { vec3 q = (rest(p)-uHlo)/uHh+.5, c = clamp(q, vec3(.5), uHn-.5); float off = length(q-c)*uHh; return off > .012 ? 0. : soft(textureLod(uHs, c/uHn, 0.).r+off, .011); }
float neckF(vec3 p) { vec3 b = uNb.xyz-uNa.xyz, w = p-uNa.xyz; float h = sat(dot(w, b)/max(dot(b, b), 1e-7)); return soft(length(w-b*h)-mix(uNa.w, uNb.w, h*h), uNw); }
float cum(float t) { float z = clamp(t/${HC}, -1., 1.), q = z*z; return .5+1.23047*z*(1.+q*(-1.33333+q*(1.2+q*(-.571429+q*.111111)))); }
float open(vec3 p) {   // how much of a droplet's reach from here is not taken up by solid things. w > 0: an upright cylinder, or else a box
  float k = 1.; for (int i = 0; i < uNs; i++) { vec4 a = uSa[i], b = uSb[i]; vec2 s; if (a.w > 0.) { float d = length(p.xz-a.xz); s = vec2(cum(a.w-d)-cum(-a.w-d), b.w); } else s = vec2(cum(b.x-p.x)-cum(a.x-p.x), cum(b.z-p.z)-cum(a.z-p.z)); k *= 1.-s.x*s.y*(cum(b.y-p.y)-cum(a.y-p.y))*smoothstep(b.y+.002, b.y-.010, p.y); }
  return k;
}
float body(vec3 p) { float f = vol(p).a; if (uNs > 0 && f > .03) { float k = mix(1., open(p), uWetS); f *= (1.5-.5*k)/max(k, .25); } return f; }   // he meets whatever he touches squarely and creeps up it a little, the way water does
float F(vec3 p) {
  float hk = uHk;
#ifdef VESSEL
  if (uVw.z > .5) { bool out1 = false; for (int i = 0; i < 3; i++) { vec4 w = ves(p); if (i == 0 && w.w > 0.) { out1 = true; if (w.w < .0065) p += normalize(w.xyz)*(.0065-w.w); break; } if (w.w < -.0125) break; p -= normalize(w.xyz)*(w.w+.0125); } if (out1) return uVin > .5 || dot(p-uHead.xyz, p-uHead.xyz) > uHead.w*uHead.w ? 0. : uHk*headF(p); }   // shut in a mould: he fills it to the last corner, and only his ears and nose get out
  else if (p.y < uVw.y) { vec4 w = ves(p); if (w.w > 0. && w.w < uVw.x) return 0.; if (w.w > 0. && uVin > .5) hk = 0.;   // with his face pressed to the inside, none of it shows on the outside
 if (w.w <= 0. && w.w > -.012) p -= normalize(w.xyz)*(w.w+.012); else if (w.w >= uVw.x && w.w < uVw.x+.013) p += normalize(w.xyz)*(uVw.x+.013-w.w); }
#else
  if (uJar.z < 5. && p.y > uJarB.y-.04 && p.y < uJar.w) { vec2 q = p.xz-uJar.xy; float r = length(q); if (p.y <= uJarB.y) { if (r < uJarB.x+.012) return 0.; } else { if (r > uJar.z && r < uJarB.x) return 0.; if (r <= uJar.z) p.y = max(p.y, uJarB.y+.013); if (r <= uJar.z && r > uJar.z-.012) p.xz = uJar.xy+q*(uJar.z-.012)/r; else if (r >= uJarB.x && r < uJarB.x+.013) p.xz = uJar.xy+q*(uJarB.x+.013)/r; } }   // nothing soaks into the glass or leaks out under it, and inside he presses right up against it
#endif
  float f = body(p); if (hk > 0. && dot(p-uHead.xyz, p-uHead.xyz) < uHead.w*uHead.w) f += hk*(headF(p)+neckF(p)); return f;
}
vec3 dye(vec3 a) {   // his tabby bands, drawn from where in him each drop came from: running phase, paleness, strength
  float w = fwidth(a.x), n = noise(vec2(a.x*2.3, a.y*9.+3.)), b = .5+.5*cos(6.28318*(a.x+.10*n)); float dark = smoothstep(.40, .86, b)*a.z*smoothstep(.55, .18, w), fine = smoothstep(.80, 1., .5+.5*cos(6.28318*(a.x*3.+.4*n)))*(1.-smoothstep(.10, .30, w))*a.z;
  vec3 c = mix(vec3(.66, .225, .038), vec3(.72, .315, .080), .55*n); c = mix(c, vec3(.36, .090, .012), fine*.35); c = mix(c, vec3(.235, .050, .0065), dark*.92)*(1.-.93*clamp(a.z-1., 0., 1.)); return mix(c, vec3(.86, .66, .45), smoothstep(.22, .70, a.y));
}
@SHADE
void main() {
  vec2 e = 1./vec2(textureSize(uSpan, 0)), sp = vec2(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) sp = max(sp, textureLod(uSpan, v+vec2(i, j)*e, 0.).rg); if (sp.x <= 0.) discard;
  vec4 q4 = pInv*vec4(v*2.-1., 0., 1.); vec3 ray = q4.xyz/q4.w; ray /= -ray.z; vec3 O = uEye, D = mat3(vInv)*ray; O.y *= uMir; D.y *= uMir;
#ifdef VESSEL
  { vec3 o1 = calm(O); D = calm(O+D)-o1; O = o1; }
#endif
  float t = max(8.-sp.x, .05), tp, fm = 0., tm, cov = 1.; bool hit = false; if (uMir < 0.) t = max(t, -O.y/max(D.y, 1e-4)+1e-3); tp = tm = t;
  float tin = -1., wall = 0.;
#ifdef VESSEL
  { vec3 a = (uVb.xyz-O)/D, b = (uVb.xyz+(uVk-1.)*uVb.w-O)/D, n = min(a, b), m = max(a, b); float s = max(max(n.x, n.y), max(n.z, 0.)), e = min(m.x, min(m.y, m.z)), l = 1./length(D);
    if (e > s) { if (O.y+D.y*s > uVw.y) s = D.y < 0. ? max(s, (uVw.y-O.y)/D.y+1e-4) : 1e3; float w = ves(O+D*s).w; if (w > 0.) for (int i = 0; i < 40 && s < e; i++) { w = ves(O+D*s).w+.0004; if (w < .0002) { tin = s; break; } s += max(w*.96, .0004)*l; } }
    if (tin > 0. && t > tin) t = tp = tm = tin-.001; }
#else
  if (uJar.z < 5.) { vec2 q = O.xz-uJar.xy; float R = uJar.z-.0002, A = dot(D.xz, D.xz), B = dot(q, D.xz), C = dot(q, q)-R*R, H = B*B-A*C; if (H > 0. && C > 0.) { tin = (-B-sqrt(H))/A; float y = O.y+D.y*tin; if (y < uJarB.y || y > uJar.w) tin = -1.; } if (tin > 0. && t > tin) t = tp = tm = tin-.001; }   // where this line of sight comes through the glass
#endif
  for (int i = 0; i < 80; i++) { float f = F(O+D*t); if (f >= .5) { hit = true; break; } if (f > fm) { fm = f; tm = t; } tp = t; float st = mix(.0100, .0034, smoothstep(.02, .36, f));
#ifdef VESSEL
    { vec3 q = O+D*t-uHead.xyz; if (uVin < .5 && dot(q, q) < uHead.w*uHead.w) st = min(st, .0036); }   // his ears are thin when his face is pressed flat
#endif
    t += st; if (tp < tin && t > tin) t = tin; if (t > sp.y) break; }
  if (hit && tin > 0. && abs(t-tin) < .001) { wall = 1.; t = tin; } else if (hit) for (int i = 0; i < 6; i++) { float m = .5*(tp+t); if (F(O+D*m) >= .5) t = m; else tp = m; } else { if (fm < .22) discard; t = tm; }
  vec3 P = O+D*t; float h = max(.0082, uVh*1.4); vec3 g = vec3(body(P+vec3(h, 0., 0.))-body(P-vec3(h, 0., 0.)), body(P+vec3(0., h, 0.))-body(P-vec3(0., h, 0.)), body(P+vec3(0., 0., h))-body(P-vec3(0., 0., h)))/(2.*h); float hb = uHk > 0. ? length(P-uHead.xyz) : 9.;
  if (hb < uHead.w) { h = .0042; g += uHk*vec3(headF(P+vec3(h, 0., 0.))+neckF(P+vec3(h, 0., 0.))-headF(P-vec3(h, 0., 0.))-neckF(P-vec3(h, 0., 0.)), headF(P+vec3(0., h, 0.))+neckF(P+vec3(0., h, 0.))-headF(P-vec3(0., h, 0.))-neckF(P-vec3(0., h, 0.)), headF(P+vec3(0., 0., h))+neckF(P+vec3(0., 0., h))-headF(P-vec3(0., 0., h))-neckF(P-vec3(0., 0., h)))/(2.*h); } float gl = length(g);
  if (!hit) { cov = 1.-(.5-fm)/max(gl*uPx*t*1.4, 1e-5); if (cov < .08) discard; }   // a soft edge, one pixel wide
  vec3 N = -g/max(gl, 1e-5), V = normalize(O-P); vec4 cl = projectionMatrix*vec4(ray*t, 1.); gl_FragDepth = cl.z/cl.w*.5+.5;
#ifdef VESSEL
  if (wall > .5) N = normalize(ves(P).xyz);
#else
  if (wall > .5) N = vec3(normalize(P.xz-uJar.xy), 0.).xzy;   // seen through the side of the jar
#endif
  vec4 a = vol(P-N*mix(.0045, .012, wall)); vec3 m = a.rgb/max(a.a, 1e-3); m.z *= 1.-.8*uCalm; vec3 alb = dye(m), nx = uNb.xyz-uNa.xyz, ring = dye(vec3(dot(P-uNa.xyz, nx)/max(length(nx), 1e-4)*30.+.35, .10, .9)); if (uHk > 0.) alb = mix(ring, alb, smoothstep(.03, .35, a.a)); float hw = uHk > 0. ? headF(P-N*.002) : 0.; if (hw > .05) { vec3 r = normalize(rest(P)-uHc), c = textureLod(uHm, vec2(atan(r.y, r.x)/(2.*PI)+.5, asin(clamp(r.z, -1., 1.))/PI+.5), 0.).rgb; c = pow(c*c, vec3(1., 1.10, 1.22))*1.04; alb = mix(alb, c, smoothstep(.10, mix(.42, .55, smoothstep(.0, .1, a.a)), hw)); }
  float ao = .52+.48*smoothstep(-.9, .5, N.y); if (uMir > 0. && wall < .5) ao *= exp(-1.7*(max(F(P+N*.014)-.16, 0.)*1.3+max(F(P+N*.030)-.02, 0.)*1.1+F(P+N*.055)*.7)); if (uNs > 0) ao *= mix(1., open(P+N*.012), .6*uWetS);   // and it is darker where he touches something
  o = done(shade(P, N, V, alb, ao, 1.-.6*wall), cov);
}`
const DYE = LOOK.slice(LOOK.indexOf('vec3 dye('), LOOK.indexOf('@SHADE'))
export const SHADE = `#define THRU
vec3 shade(vec3 P, vec3 N, vec3 V, vec3 alb, float ao, float thin) {
  vec3 E = ambient(N)*ao+ambient(vec3(0., 1., 0.))*(.5-.5*N.y)*.25, sp = vec3(0.), th = vec3(0.); float nv = max(dot(N, V), 0.);
  for (int i = 0; i < 5; i++) { vec3 L = uLP[i].xyz-P; float d2 = dot(L, L); L /= sqrt(d2); vec3 I = uLC[i]/d2; float nl = dot(N, L); E += I*max((nl+.18)/1.18, 0.)*ao; vec3 H = normalize(L+V); float nh = max(dot(N, H), 0.); sp += I*step(0., nl+.05)*(pow(nh, 900.)*16.+pow(nh, 120.)*.55); if (i == 0 || i > 2) th += I*thru(P, L); }
  E += uMoonC*moon(P)*max((dot(N, uMoonD)+.1)/1.1, 0.)*ao+beacon(P, N); E += vec3(1., .02, .03)*uLaser*.06*exp(-abs(P.x)*3.2)*smoothstep(2.6, 1.6, P.y)*step(abs(P.z), 1.6);
  float fr = .042+.958*pow(1.-nv, 5.); vec3 R = reflect(-V, N), c = alb*E/PI*(1.+.35*pow(1.-nv, 2.)); c += pow(alb, vec3(.72))*th*.30/PI*ao*thin;   // light that comes through the thin parts
  return mix(c, room(P, R, .03)*mix(.55, 1.15, ao), fr*mix(.45, 1., ao))+sp*mix(.045, .8, fr)*ao;
}
`
// a loose drop, thrown clear of the rest: a small round bead
const BEAD = `in vec2 vQ; flat in vec4 vE; flat in vec3 vM; uniform mat4 vInv, projectionMatrix;
` + DYE + `float thru(vec3 P, vec3 L) { return .35; }
` + SHADE.slice(13) + `void main() {
  float r = length(vQ), cov = clamp((1.-r)/max(fwidth(r), 1e-5)+.5, 0., 1.); if (cov < .05) discard; vec3 n = vec3(vQ, sqrt(max(1.-r*r, 0.))), e = vE.xyz+n*vE.w; vec4 cl = projectionMatrix*vec4(e, 1.); gl_FragDepth = cl.z/cl.w*.5+.5;
  vec3 P = (vInv*vec4(e, 1.)).xyz, N = normalize(mat3(vInv)*n), V = normalize(uEye-P); P.y *= uMir; N.y *= uMir; V.y *= uMir; if (uMir < 0. && P.y < 0.) discard; o = done(shade(P, N, V, dye(vM), .6+.4*smoothstep(-.9, .5, N.y), 1.4), cov);
}`

export class Surface {
  constructor(cat, frame, C) {
    const A = cat.A, n = this.n = cat.drops, rt = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false, ...o }); this.cat = cat; this.frame = frame; this.on = false; this.seen = [false, false]
    this.data = new Float32Array(64 * 96 * 4); this.tex = new T.DataTexture(this.data, 64, 96, T.RGBAFormat, T.FloatType); this.tex.minFilter = this.tex.magFilter = T.NearestFilter; this.tex.needsUpdate = true
    this.vol = rt(SX, SY, { minFilter: T.LinearFilter, magFilter: T.LinearFilter }); this.span = [rt(4, 4), rt(4, 4)]; this.rect = [new T.Vector4(), new T.Vector4()]
    const mat = this.mat0 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { mat[i * 3] = A.dmat[i * 3] / 65535 * 32 - 16; mat[i * 3 + 1] = A.dmat[i * 3 + 1] / 65535; mat[i * 3 + 2] = A.dmat[i * 3 + 2] / 65535 } this.mat = mat.slice(); this.posed = new Float32Array(n * 3); this.move = new Float32Array(n * 3); this.move2 = new Float32Array(n * 3); this.link(A)
    // his head: a block of distances to its surface, and a map of its markings
    const H = C.head, hs = new Uint16Array(A.hsdf.length); for (let i = 0; i < hs.length; i++) hs[i] = T.DataUtils.toHalfFloat(A.hsdf[i] / 65535 * .04 - .02); const h3 = new T.Data3DTexture(hs, ...H.n); h3.format = T.RedFormat; h3.type = T.HalfFloatType; h3.minFilter = h3.magFilter = T.LinearFilter; h3.unpackAlignment = 2; h3.needsUpdate = true
    const hm = new Uint8Array(128 * 64 * 4); for (let i = 0; i < 128 * 64; i++) { hm.set(A.hmap.subarray(i * 3, i * 3 + 3), i * 4); hm[i * 4 + 3] = 255 } const hmap = new T.DataTexture(hm, 128, 64, T.RGBAFormat, T.UnsignedByteType); hmap.wrapS = T.RepeatWrapping; hmap.minFilter = hmap.magFilter = T.LinearFilter; hmap.needsUpdate = true
    const u = this.u = { ...cat.uni, uDrop: { value: this.tex }, uVlo: { value: V3() }, uVn: { value: V3(1, 1, 1) }, uVh: { value: .006 }, uVcol: { value: 1 }, uVol: { value: this.vol.texture }, uSpan: { value: null }, uRect: { value: this.rect[0] }, uHs: { value: h3 }, uHm: { value: hmap }, uHlo: { value: V3(...H.lo) }, uHn: { value: V3(...H.n) }, uHh: { value: H.h }, uHc: { value: V3(...H.c) }, uHk: { value: 0 }, uHI: { value: [0, 1, 2].map(() => new T.Vector4()) }, uHead: { value: new T.Vector4(0, -9, 0, .1) }, uNa: { value: new T.Vector4() }, uNb: { value: new T.Vector4() }, uJar: { value: new T.Vector4(0, 0, 9, -9) }, uJarB: { value: new T.Vector2() }, uVs: { value: null }, uVb: { value: new T.Vector4() }, uVk: { value: V3(1, 1, 1) }, uVw: { value: V3() }, uVin: { value: 0 }, uWob: { value: new T.Vector4() }, uNs: { value: 0 }, uWetS: { value: 1 }, uSa: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4()) }, uSb: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4()) }, uNw: { value: .017 }, uCalm: { value: 0 }, pInv: { value: new T.Matrix4() }, vInv: { value: new T.Matrix4() } }
    const quad = new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3), geo = c => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', quad); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = c; return g }, sum = eq => ({ side: T.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: eq, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquationAlpha: eq, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor }), scene = m => { m.frustumCulled = false; const s = new T.Scene(); s.add(m); return s }
    this.uC = { value: 0 }; this.uF = { value: 0 }
    // each droplet, and a second one just below it where it rests on something, so that he meets the floor square and does not bead up like mercury
    this.coarse = scene(new T.Mesh(geo(n * 2 * KC), raw(`in vec3 position; uniform sampler2D uDrop; uniform float uAmp; ` + SPLAT + `void main() { int id = gl_InstanceID/${2 * KC}, two = (gl_InstanceID/${KC})%2; ivec2 e = ivec2(id%64, id/64); vec4 d = texelFetch(uDrop, e, 0), a = texelFetch(uDrop, e+ivec2(0, 32), 0); if (two == 1) { d.y -= .0165; d.w *= a.w; } d.w = max(d.w, 0.); splat(position.xy, d.xyz, a.xyz, d.w*uAmp, gl_InstanceID%${KC}-${KC >> 1}); }`, ADD, { ...u, uH: { value: HC }, uA: { value: amount(.0166, HC) }, uAmp: this.uC }, sum(T.AddEquation))))
    const m = A.fpos.length / 3, fg = geo(m * KF), at = (k, a, s, nr) => fg.setAttribute(k, new T.InstancedBufferAttribute(a, s, nr, KF)), B = this.bind(A, C), fm = new Float32Array(m * 3); for (let i = 0; i < m; i++) { fm[i * 3] = A.fmat[i * 3] / 65535 * 32 - 16; fm[i * 3 + 1] = A.fmat[i * 3 + 1] / 65535; fm[i * 3 + 2] = A.fmat[i * 3 + 2] / 65535 } at('fpos', A.fpos, 3, true); at('fbone', A.fbone, 4); at('fwgt', A.fwgt, 4, true); at('fmat', fm, 3); at('fown', B.own, 4); at('fow', B.w, 4)
    this.uMv = { value: 0 }; this.fine = scene(new T.Mesh(fg, raw(`in vec3 position, fpos, fmat; in vec4 fbone, fwgt, fown, fow; uniform sampler2D uDrop; uniform float uAmp, uMv; ` + SKIN + SPLAT + `void main() { mat4 M = skin(fbone, fwgt); vec3 p = (vec4(mix(uLo, uHi, fpos).xzy*vec3(1., 1., -1.), 1.)*M).xyz; if (uMv > 0.) for (int i = 0; i < 4; i++) { int k = int(fown[i]+.5); p += texelFetch(uDrop, ivec2(k%64, k/64+64), 0).xyz*fow[i]; } splat(position.xy, p, fmat, uAmp, gl_InstanceID%${KF}-${KF >> 1}); }`, ADD, { ...u, uH: { value: HF }, uA: { value: amount(C.fine, HF) }, uAmp: this.uF, uMv: this.uMv }, sum(T.AddEquation))))
    // where along each line of sight he could begin and end
    this.reach = scene(new T.Mesh(geo(n + 2), raw(`in vec3 position; uniform sampler2D uDrop; out vec2 vQ; flat out vec2 vZ; void main() { ivec2 e = ivec2(gl_InstanceID%64, gl_InstanceID/64); vec3 p = texelFetch(uDrop, e, 0).xyz; float R = texelFetch(uDrop, e+ivec2(0, 64), 0).w; if (R <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 E = (viewMatrix*vec4(p.x, p.y*uMir, p.z, 1.)).xyz; vQ = position.xy*1.12; vZ = vec2(-E.z, R); gl_Position = projectionMatrix*vec4(E+vec3(vQ*R, 0.), 1.); }`, `in vec2 vQ; flat in vec2 vZ; void main() { float r = dot(vQ, vQ); if (r > 1.25) discard; float c = sqrt(max(1.-r, .03))*vZ.y; o = vec4(8.-vZ.x+c, vZ.x+c, 0., 1.); }`, u, sum(T.MaxEquation))))
    const look = d => new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, alphaToCoverage: true, uniforms: { ...G, ...u }, vertexShader: 'precision highp float; in vec3 position; uniform vec4 uRect; out vec2 v; void main() { v = mix(uRect.xy, uRect.zw, position.xy); gl_Position = vec4(v*2.-1., 0., 1.); }', fragmentShader: d + FRAG + LIT + LOOK.replace('@SHADE', 'float thru(vec3 P, vec3 L) { return exp(-2.6*(vol(P+L*.012).a+vol(P+L*.030).a)); }\n' + SHADE.slice(13)) }); this.looks = { jar: look(''), get glass() { return this.g ||= look('#define VESSEL\n') } }
    this.quad = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3)).setIndex([0, 1, 2, 2, 1, 3]), this.looks.jar); this.quad.frustumCulled = false; this.quad.renderOrder = 1; this.quad.visible = false; cat.group.add(this.quad)
    this.beads = new T.Mesh(geo(n), new T.RawShaderMaterial({ glslVersion: T.GLSL3, alphaToCoverage: true, uniforms: { ...G, ...u }, side: T.DoubleSide, vertexShader: `precision highp float; precision highp int; in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D uDrop; uniform float uMir; out vec2 vQ; flat out vec4 vE; flat out vec3 vM; void main() { ivec2 e = ivec2(gl_InstanceID%64, gl_InstanceID/64); vec4 d = texelFetch(uDrop, e, 0); if (d.w >= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } vM = texelFetch(uDrop, e+ivec2(0, 32), 0).xyz; vE = vec4((viewMatrix*vec4(d.x, d.y*uMir, d.z, 1.)).xyz, -d.w); vQ = position.xy*1.15; gl_Position = projectionMatrix*vec4(vE.xyz+vec3(vQ*vE.w, 0.), 1.); }`, fragmentShader: FRAG + LIT + BEAD })); this.beads.frustumCulled = false; this.beads.renderOrder = 1; this.beads.visible = false; cat.group.add(this.beads)
    frame.mirrored.push(m => { const k = m ? 1 : 0; this.beads.visible = this.on && this.loose > 0; this.quad.visible = this.on && this.seen[k]; u.uSpan.value = this.span[k].texture; u.uRect.value = this.rect[k] })
    frame.before.push((r, cam) => this.draw(r, cam))
  }
  wobble(x, z, s, y) { this.u.uWob.value.set(x, z, s, y); const b = this.u.uVb.value, k = this.u.uVk.value, X = b.x + .5 * (k.x - 1) * b.w, Z = b.z + .5 * (k.z - 1) * b.w, a = 1 - .5 * s, h = 1 + s; this.cat.warp = [a, x * h, 0, X - a * X - x * h * y, 0, h, 0, y - h * y, 0, z * h, a, Z - a * Z - z * h * y] }   // a jelly in a mould: it leans, stretches and swings back, eyes and all
  vessel(v) { const u = this.u; u.uWob.value.set(0, 0, 0, 0); this.cat.warp = null; this.quad.material = v ? this.looks.glass : this.looks.jar; if (v) { u.uVs.value = v.tex; u.uVb.value.set(v.lo[0] + v.at[0], v.lo[1] + v.at[1], v.lo[2] + v.at[2], v.h); u.uVk.value.set(...v.n); u.uVw.value.set(v.wall, v.top, v.sealed ? 1 : 0) } }   // the glass he is in, or near
  link(A) {   // who sits next to whom in the cat, so that neighbours can move together
    const n = this.n, p = A.dpos, L = this.links = new Int16Array(n * 10).fill(-1), R2 = .0285 ** 2; for (let i = 0; i < n; i++) { let k = 0; for (let j = 0; j < n && k < 10; j++) { if (j === i) continue; const d = (p[i * 3] - p[j * 3]) ** 2 + (p[i * 3 + 1] - p[j * 3 + 1]) ** 2 + (p[i * 3 + 2] - p[j * 3 + 2]) ** 2; if (d < R2) L[i * 10 + k++] = j } }
  }
  bind(A, C) {   // each fine point follows the four droplets nearest to it
    const n = this.n, m = A.fpos.length / 3, d = A.dpos, own = new Float32Array(m * 4), w = new Float32Array(m * 4), ord = Array.from({ length: n }, (_, i) => i).sort((a, b) => d[a * 3] - d[b * 3]), xs = ord.map(i => d[i * 3]), R = .032
    for (let i = 0; i < m; i++) {
      const q = [0, 1, 2].map(c => C.lo[c] + A.fpos[i * 3 + c] / 65535 * (C.hi[c] - C.lo[c])), D = [9, 9, 9, 9], K = [0, 0, 0, 0]; let a = 0, b = n; while (a < b) { const c = a + b >> 1; if (xs[c] < q[0] - R) a = c + 1; else b = c }
      for (; a < n && xs[a] < q[0] + R; a++) { const j = ord[a], e = (d[j * 3] - q[0]) ** 2 + (d[j * 3 + 1] - q[1]) ** 2 + (d[j * 3 + 2] - q[2]) ** 2; if (e >= D[3]) continue; let k = 3; while (k > 0 && D[k - 1] > e) { D[k] = D[k - 1]; K[k] = K[k - 1]; k-- } D[k] = e; K[k] = j }
      let s = 0; for (let k = 0; k < 4; k++) { const e = D[k] < 9 ? 1 / (D[k] + 6e-5) : 0; own[i * 4 + k] = K[k]; w[i * 4 + k] = e; s += e } for (let k = 0; k < 4; k++) w[i * 4 + k] /= s || 1
    } return { own, w }
  }
  swirl(dt) {   // neighbours trade colour as he flows, then slowly settle into rings of their own, like the marks on his sides
    const { mat: M, mat0: Z, n } = this, g = this.cat.goo; if (this.cat.setting) { const k = 1 - Math.exp(-dt * 10); for (let i = 0; i < n * 3; i++) M[i] += (Z[i] - M[i]) * k; return }
    const P = g.pairs, X = g.x, ih = 1 / g.h, k = Math.min(.20, dt * 5), F = g.focus, back0 = 1 - Math.exp(-dt * .55)
    for (let q = 0; q < g.np; q += 2) { const a = P[q] * 3, b = P[q + 1] * 3, w = 1 - Math.sqrt((X[a] - X[b]) ** 2 + (X[a + 1] - X[b + 1]) ** 2 + (X[a + 2] - X[b + 2]) ** 2) * ih; if (w <= 0) continue; for (let c = 0; c < 3; c++) { const d = clamp((M[b + c] - M[a + c]) * w * k, -.3, .3); M[a + c] += d; M[b + c] -= d } }
    for (let i = 0; i < n; i++) { const a = i * 3, x = X[a] - F.x, z = X[a + 2] - F.z, r = Math.hypot(x, z), t = Math.atan2(z, x), jar = g.inJar[i], art = jar && this.cat.paint?.(X[a], X[a + 1], X[a + 2]), u = art ? art[0] : jar ? (X[a + 1] - F.y) * 26 + .55 * Math.sin(t + X[a + 1] * 9) + .25 * Math.sin(t * 3 - X[a + 1] * 31) : r * 27 + .85 * Math.sin(t * 3 + r * 11) + .5 * Math.sin(t * 5 - r * 23), pale = art ? art[1] : .85 * smooth(.80, .97, .5 + .5 * Math.sin(t * 2 + r * 19 + 1.3)) * smooth(.05, .12, r), back = art ? art[3] * dt : back0; M[a] += clamp(u - M[a], -2.5, 2.5) * back; M[a + 1] += (pale - M[a + 1]) * back; M[a + 2] += ((art ? art[2] : 1) - M[a + 2]) * back }
  }
  // work out this frame's droplets, the block around them, and where his head is
  fill(dt) {
    const { cat, data: D, n, u } = this, g = cat.goo, L = cat.liquid, set = cat.setting, wet = cat.wet, x = g.x; this.on = wet > .12 || L > 0; if (!this.on) return
    const born = smooth(.12, .70, wet), ac = L <= 0 ? 0 : set ? smooth(.22, .80, L) : smooth(.30, .95, L), af = this.uF.value = born * (1 - ac); this.uC.value = ac; this.uMv.value = L > 0 ? 1 : 0; const Q = this.posed, M = this.move, M2 = this.move2, K = this.links; if (L <= 0) { cat.shape(x); g.state.fill(0) }
    if (L > 0 && af > .002) { cat.shape(Q); for (let i = 0; i < n * 3; i++) M[i] = x[i] - Q[i]; for (let r = 0; r < (set ? 6 : 3); r++) { for (let i = 0; i < n; i++) { let a = M[i * 3] * 2, b = M[i * 3 + 1] * 2, c = M[i * 3 + 2] * 2, k = 2; for (let j = i * 10; j < i * 10 + 10; j++) { const q = K[j] * 3; if (q < 0) break; a += M[q]; b += M[q + 1]; c += M[q + 2]; k++ } M2[i * 3] = a / k; M2[i * 3 + 1] = b / k; M2[i * 3 + 2] = c / k } M.set(M2) } } else M.fill(0)
    if (L > 0) this.swirl(dt); else this.mat.set(this.mat0)
    const lo = [9, 9, 9], hi = [-9, -9, -9], F = L > 0 ? g.focus : { x: cat.root[0], y: cat.root[1] + .2, z: cat.root[2] }, f = [F.x, F.y, F.z], alone = L > .9 && !set, C = this.mat, O = this.order || (this.order = [0, 1, 2].map(() => new Float32Array(n))), bead = i => -.0088 * (.5 + .75 * ((i * .618034) % 1) ** 2); let any = 0; this.loose = 0
    for (let i = 0; i < n; i++) { const a = i * 3, b = i * 4, off = L > 0 && g.state[i]; D[b] = x[a]; D[b + 1] = x[a + 1]; D[b + 2] = x[a + 2]; const cr = Math.max(0, 1 - g.crowd[i] / .45); D[b + 3] = off ? 0 : L > 0 ? 1 + 3.2 * cr * cr : 1; let c = b + 8192; D[c] = C[a]; D[c + 1] = C[a + 1]; D[c + 2] = C[a + 2]; D[c + 3] = g.ground[i] && L > 0 && !g.inJar[i] ? 1.15 - .8 * cr : 0; c += 8192; D[c] = M[a]; D[c + 1] = M[a + 1]; D[c + 2] = M[a + 2]; D[c + 3] = off ? 0 : SPAN; if (off) continue; if (alone && g.crowd[i] < .05) { D[b + 3] = bead(i); D[c + 3] = 0; this.loose++; continue } for (let k = 0; k < 3; k++) O[k][any] = x[a + k]; any++ }
    // the block should be fine enough to draw him smoothly. If a splash makes it too big, the outermost droplets become loose beads instead
    let h = .0058, N, col; const E = HC + .004, fit = () => { N = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k] + 2 * E) / h) + 2); col = Math.floor(SX / N[0]); return N[0] <= SX && N[2] <= SY && N[1] <= col * Math.floor(SY / N[2]) }
    if (!any) for (let k = 0; k < 3; k++) { lo[k] = f[k] - .02; hi[k] = f[k] + .02 } else { const q = O.map(o => o.subarray(0, any).sort()); for (const [s, w] of [[0, .0058], [.001, .0060], [.003, .0064], [.005, .0070], [.008, .0077], [.012, .0085], [.02, .0095], [.03, .0105]]) { const j = Math.floor(s * any); h = w; for (let k = 0; k < 3; k++) { lo[k] = q[k][j]; hi[k] = q[k][any - 1 - j] } if (fit()) break } for (let i = 0; i < n; i++) { const a = i * 3, b = i * 4; if (!(D[b + 3] > 0) || x[a] >= lo[0] && x[a] <= hi[0] && x[a + 1] >= lo[1] && x[a + 1] <= hi[1] && x[a + 2] >= lo[2] && x[a + 2] <= hi[2]) continue; D[b + 3] = bead(i); D[b + 16387] = 0; this.loose++ } }
    while (!fit() && h < 1) h *= 1.04; for (let k = 0; k < 3; k++) { lo[k] -= E; hi[k] += E } this.cells = N; u.uVlo.value.set(Math.floor(lo[0] / h) * h, Math.floor(lo[1] / h) * h, Math.floor(lo[2] / h) * h); u.uVn.value.set(...N); u.uVh.value = h; u.uVcol.value = col
    // his head and the neck of liquid that holds it up
    const W = cat.headS, I = cat.inverse(W), hk = u.uHk.value = born * (cat.headOn ?? 1); for (let r = 0; r < 3; r++) u.uHI.value[r].set(I[r * 4], I[r * 4 + 1], I[r * 4 + 2], I[r * 4 + 3]); const na = cat.neckA, nb = cat.neckB; u.uNa.value.set(...na); u.uNb.value.set(...nb); u.uNw.value = cat.neckW; u.uVin.value = cat.headAt?.press && !cat.headAt.out ? 1 : 0; u.uCalm.value = set ? 4 * ac * (1 - ac) : 0
    const hc = cat.at(W, [u.uHc.value.x, u.uHc.value.z, -u.uHc.value.y]), put = (k, p, r) => { const b = (n + k) * 4; D[b] = p[0]; D[b + 1] = p[1]; D[b + 2] = p[2]; D[b + 3] = 0; D[b + 16384 + 3] = r }; const wide = Math.max(1, ...(cat.headAt?.press || [1])) ** 1.6; u.uHead.value.set(hc[0], hc[1], hc[2], .1 * wide + Math.max(Math.hypot(nb[0] - hc[0], nb[1] - hc[1], nb[2] - hc[2]) + nb[3] + cat.neckW - .1 * wide, 0)); put(0, hc, hk > .01 ? .092 * wide : 0); put(1, [0, 1, 2].map(k => (na[k] + nb[k]) / 2), hk > .01 ? Math.hypot(na[0] - nb[0], na[1] - nb[1], na[2] - nb[2]) / 2 + Math.max(na[3], nb[3]) + .02 : 0); this.tex.needsUpdate = true
    // the things he is touching
    let ns = 0; if (L > 0) { const far = b => b.thin ? Math.hypot(b.x - f[0], b.z - f[2]) - b.thin : Math.hypot(Math.max(b.x0 - f[0], 0, f[0] - b.x1), Math.max(b.z0 - f[2], 0, f[2] - b.z1)), Q = g.solids.length > 6 ? [...g.solids].sort((p, q) => far(p) - far(q)) : g.solids; for (const b of Q) { if (ns === 6) break; const A = u.uSa.value[ns], B = u.uSb.value[ns++], y0 = b.y0 < .002 ? -1 : b.y0; if (b.thin) { A.set(b.x, y0, b.z, b.thin); B.set(0, b.y1, 0, 2 * cum(.886 * b.thin) - 1) } else { A.set(b.x0, y0, b.z0, 0); B.set(b.x1, b.y1, b.z1, 0) } } } u.uNs.value = ns; u.uWetS.value = ac * (1 - smooth(.02, .25, g.jarCount / n))   // in the jar the glass sees to it
    const J = cat.jar; if (!J) u.uJar.value.set(0, 0, 9, -9); else { u.uJar.value.set(J.x, J.z, J.r - J.wall - .0004, J.y0 + J.h); u.uJarB.value.set(J.r + .0004, J.y0) }
  }
  bounds(cam, mir, out) {   // the part of the screen he can cover
    const D = this.data, M = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, kx = cam.projectionMatrix.elements[0] * 1.15, ky = cam.projectionMatrix.elements[5] * 1.15; let a = 9, b = 9, c = -9, d = -9
    for (let i = 0; i < this.n + 2; i++) { const R = D[i * 4 + 16387]; if (!(R > 0)) continue; const X = D[i * 4], Y = D[i * 4 + 1] * mir, Z = D[i * 4 + 2], w = M[3] * X + M[7] * Y + M[11] * Z + M[15]; if (w < .06) { if (w > -.1) { a = b = -1; c = d = 1 } continue } const u = (M[0] * X + M[4] * Y + M[8] * Z + M[12]) / w, v = (M[1] * X + M[5] * Y + M[9] * Z + M[13]) / w, ru = kx * R / w, rv = ky * R / w; if (u - ru < a) a = u - ru; if (u + ru > c) c = u + ru; if (v - rv < b) b = v - rv; if (v + rv > d) d = v + rv }
    out.set(Math.max(0, a * .5 + .5), Math.max(0, b * .5 + .5), Math.min(1, c * .5 + .5), Math.min(1, d * .5 + .5)); return out.z > out.x && out.w > out.y
  }
  draw(r, cam) {
    if (!this.on) return; const { frame, u } = this; u.pInv.value.copy(cam.projectionMatrixInverse); u.vInv.value.copy(cam.matrixWorld)
    r.setClearColor(0x000000, 0); r.setRenderTarget(this.vol); r.clear(); if (this.uC.value > .003) r.render(this.coarse, cam); if (this.uF.value > .003) r.render(this.fine, cam)
    for (const k of [0, 1]) { const t = this.span[k], w = Math.max(2, Math.ceil((k ? frame.mirror.width / 2 : frame.w / 4))), h = Math.max(2, Math.ceil((k ? frame.mirror.height / 2 : frame.h / 4))); if (t.width !== w || t.height !== h) t.setSize(w, h); G.uMir.value = k ? -1 : 1; if (!(this.seen[k] = this.bounds(cam, k ? -1 : 1, this.rect[k]))) continue; r.setRenderTarget(t); r.clear(); r.render(this.reach, cam) } G.uMir.value = 1; r.setClearColor(0x000000, 1)
  }
}
