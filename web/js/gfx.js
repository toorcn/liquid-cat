// Drawing. The museum's light was computed in Blender and is read back from images; everything that moves is lit to match.
import * as T from '../lib/three.module.min.js'
export { T }
export const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const G = {   // values shared by every material
  uMir: { value: 1 }, uTime: { value: 0 }, uAlarm: { value: 0 }, uLaser: { value: 1 }, uRes: { value: new T.Vector2(1, 1) }, uEye: { value: V3() }, uPx: { value: 0.001 },
  uRoomW: { value: null }, uRoomE: { value: null }, uRoomEnc: { value: new T.Vector2(80, 30) }, uMoonD: { value: V3(0.74, 1, 0.27).normalize() }, uMoonC: { value: V3(0.42, 0.62, 1).multiplyScalar(1.7) },
  uTorchP: { value: new T.Vector4(0, 0, 0, 0) }, uTorchD: { value: new T.Vector4(1, 0, 0, .95) }, uBall: { value: Array.from({ length: 24 }, () => new T.Vector4(0, -9, 0, 0)) }, uBallC: { value: new T.Vector4(0, -9, 0, 0) }, uShL: { value: [0, 1, 2].map(() => new T.Vector4()) }, uShW: { value: V3() }, uStickA: { value: Array.from({ length: 16 }, () => new T.Vector4(0, -9, 0, 0)) }, uStickB: { value: Array.from({ length: 16 }, () => new T.Vector4(0, -9, 0, 0)) }, uSticks: { value: 0 }, uTailC: { value: new T.Vector4(0, -9, 0, 0) },
  uProp: { value: Array.from({ length: 18 }, () => new T.Vector4(0, -9, 0, 0)) }, uPropL: { value: Array.from({ length: 6 }, () => V3()) }, uPropW: { value: new Float32Array(6) }
}
export const VERT = `precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform float uMir, uTime; uniform vec3 uEye;
vec4 proj(vec3 w) { return projectionMatrix*viewMatrix*vec4(w.x, w.y*uMir, w.z, 1.); }   // uMir = -1 draws the world upside down, for the shine on the floor
`
export const LAMPS = `float moon(vec3 P) {   // is this point in the light from the skylights?
  float t = (4.8-P.y)/uMoonD.y, b = .006+.012*t; vec2 q = P.xz+uMoonD.xz*t, u = q+uMoonD.xz*.45/uMoonD.y; float m = 0.;
  for (int i = 0; i < 2; i++) { vec2 lo = i == 0 ? vec2(-6.9, -1.15) : vec2(3.1, -1.15), hi = i == 0 ? vec2(-2.7, 1.15) : vec2(7.3, 1.15); vec2 a = smoothstep(lo-b, lo+b, q)*smoothstep(hi+b, hi-b, q), c = smoothstep(lo-b, lo+b, u)*smoothstep(hi+b, hi-b, u); vec2 g = abs(fract((q-lo)/vec2(.7, .7667))-.5)*vec2(.7, .7667); vec2 w = smoothstep(vec2(.35, .3833)-.022-b, vec2(.35, .3833)-.022+b*.4, g); m += a.x*a.y*c.x*c.y*(1.-.85*max(w.x, w.y)); }
  return m;
}
uniform vec4 uTorchP, uTorchD;   // the guard's torch: where and how bright, which way and how narrow
vec3 torch(vec3 P, vec3 N) { if (uTorchP.w < .01) return vec3(0.); vec3 d = uTorchP.xyz-P; float r2 = dot(d, d); d /= sqrt(r2); float c = -dot(d, uTorchD.xyz); return vec3(1., .92, .74)*uTorchP.w*smoothstep(uTorchD.w-.004, uTorchD.w+.030, c)*(.45+.55*smoothstep(uTorchD.w+.012, .998, c))*max(dot(N, d), 0.)/(r2+.30); }
vec3 beacon(vec3 P, vec3 N) {   // that, and two red lamps turning over the arch
  vec3 q = torch(P, N); if (uAlarm < .01) return q; vec3 s = vec3(0.);
  for (int i = 0; i < 2; i++) { float k = i == 0 ? -1. : 1.; vec3 d = vec3(k*.34, 3.72, 0.)-P; float r2 = dot(d, d), a = uTime*4.6*k; vec3 l = d/sqrt(r2); float c = dot(normalize(l.xz+1e-5), vec2(cos(a), sin(a))); s += (pow(max(c, 0.), 26.)*34.+pow(max(-c, 0.), 26.)*34.+.9)*max(dot(N, l), 0.)/(r2*.42+1.3)*(k*P.x > -.4 ? 1. : .12); }
  return q+s*vec3(1., .035, .02)*uAlarm;
}
`
export const FRAG = `precision highp float; precision highp int; precision highp sampler2D;
uniform float uMir, uTime, uAlarm, uLaser; uniform vec3 uEye, uMoonD, uMoonC; uniform vec2 uRes, uRoomEnc; uniform sampler2D uRoomW, uRoomE;
out vec4 o;
const float PI = 3.14159265;
float sat(float x) { return clamp(x, 0., 1.); } float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1, 0)), f.x), mix(h21(i+vec2(0, 1)), h21(i+1.), f.x), f.y); }
vec3 dec(vec3 v, vec2 e) { return (exp2(v*log2(1.+e.x*e.y))-1.)/e.y; }
vec4 done(vec3 c, float a) { if (any(isnan(c)) || any(isinf(c))) c = vec3(0.); c = max(c, 0.); return vec4(c/(1.+max(c.r, max(c.g, c.b))), a); }   // squeezed so bright edges antialias; opened again in post
vec3 roomAt(sampler2D s, vec2 uv, float lv) {
  float h = lv < .5 ? 512. : exp2(9.-lv); vec2 z = vec2(2.*h, h)/1024.; float oy = lv < .5 ? 0. : 1.-2.*h/1024.; vec2 e = vec2(.5/1024.), q = clamp(uv*z, e, z-e)+vec2(0., oy); vec3 c = texture(s, q).rgb;
  float k = min(uv.x, 1.-uv.x)*2.*h; if (k < 1.) c = mix(.5*(c+texture(s, vec2(uv.x < .5 ? z.x-e.x : e.x, q.y)).rgb), c, k); return dec(c, uRoomEnc);
}
vec3 roomDir(sampler2D s, vec3 P, vec3 R, vec3 lo, vec3 hi, vec3 c, float lv) {
  P = clamp(P, lo+.02, hi-.02); vec3 t = max((lo-P)/R, (hi-P)/R); vec3 d = normalize(P+R*min(t.x, min(t.y, t.z))-c); vec2 uv = vec2(.5-atan(-d.z, d.x)/(2.*PI), .5+asin(clamp(d.y, -1., 1.))/PI);
  float a = floor(lv); return mix(roomAt(s, uv, a), roomAt(s, uv, min(a+1., 5.)), lv-a);
}
vec3 room(vec3 P, vec3 R, float r) {   // what a surface of roughness r would reflect here
  float lv = r < .12 ? r/.12 : r < .25 ? 1.+(r-.12)/.13 : r < .45 ? 2.+(r-.25)/.2 : r < .7 ? 3.+(r-.45)/.25 : 4.+(r-.7)/.3; R += 1e-4;
  vec3 c = P.x < .3 ? roomDir(uRoomW, P, R, vec3(-9., 0., -4.), vec3(-.25, 4.8, 4.), vec3(-4.4, 1., -.35), lv) : vec3(0.); if (P.x > -.3) c = mix(c, roomDir(uRoomE, P, R, vec3(.25, 0., -4.), vec3(9., 4.8, 4.), vec3(3.55, 1., .35), lv), smoothstep(-.3, .3, P.x)); return c*mix(1., .4, uAlarm);
}
${LAMPS}`
export const LIT = `uniform vec3 uSH[9]; uniform vec4 uLP[5]; uniform vec3 uLC[5];   // three lamps from the ceiling, then a soft key and a cool rim that follow the camera
vec3 ambient(vec3 n) { return max(vec3(.0015), .886227*uSH[0]+1.023328*(uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x)+.858086*(uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[7]*n.x*n.z)+.247708*uSH[6]*(3.*n.z*n.z-1.)+.429043*uSH[8]*(n.x*n.x-n.y*n.y))*mix(1., .42, uAlarm); }
`
const TINT = [[1, 1, 1], [0.04, 0.135, 0.128], [1, 1, 1], [0.62, 0.58, 0.5], [0.8, 0.55, 0.24], [0.72, 0.69, 0.63], [0.2, 0.055, 0.028], [0.26, 0.012, 0.022], [0.03, 0.03, 0.032], [0.78, 0.75, 0.7], [0.46, 0.47, 0.48], [1, 1, 1], [1, 0.8, 0.55], [1, 1, 1], [0.004, 0.004, 0.004], [1, 1, 1], [0.83, 0.58, 0.22], [0.45, 0.02, 0.015]]
const ROUGH = [0.1, 0.6, 0.32, 0.8, 0.26, 0.42, 0.4, 0.9, 0.42, 0.2, 0.36, 0.22, 1, 0.3, 1, 0.16, 0.34, 0.24], METAL = [0, 0, 0, 0, 1, 0, 0, 0, 0.6, 0, 1, 0, 0, 0, 0, 0, 1, 0]

export function decode(json) {
  const out = {}, C = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, u32: Uint32Array, f32: Float32Array }
  for (const [k, a] of Object.entries(json.arrays)) { const s = atob(a.data), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); out[k] = new C[a.type](b.buffer) }
  return out
}
export const raw = (vert, frag, uniforms = {}, more = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT + vert, fragmentShader: FRAG + frag, uniforms: { ...G, ...uniforms }, ...more })
// what a night makes for itself (labels, signs, the insides of a jar) goes when the night goes
const own = []; export const keep = t => { own.push(t); return t }, drawn = c => keep(new T.CanvasTexture(c)), forget = () => { for (const t of own.splice(0)) t.dispose() }
const attr = (a, n, norm) => new T.BufferAttribute(a, n, norm)

export function museum(json, tex, look = {}) {   // look: this night's wallpaper and paint
  const A = decode(json), g = new T.BufferGeometry(); g.setAttribute('position', attr(A.pos, 3, true)); g.setAttribute('normal', attr(A.nrm, 3, true)); g.setAttribute('uv', attr(A.uv, 2)); g.setAttribute('luv', attr(A.luv, 2, true)); g.setAttribute('mat', attr(A.mat, 2)); g.setIndex(attr(A.idx, 1)); g.boundingSphere = new T.Sphere(V3(0, 2, 0), 30)
  const m = raw(`
in vec3 position, normal; in vec2 uv, luv, mat; uniform vec3 uLo, uHi; out vec3 vP, vN; out vec2 vU, vL; flat out ivec2 vM;
void main() { vP = mix(uLo, uHi, position); vN = normal; vU = uv; vL = luv; vM = ivec2(mat+.5); gl_Position = proj(vP); }`, `
in vec3 vP, vN; in vec2 vU, vL; flat in ivec2 vM;
uniform sampler2D uArch, uProps, uMarbA, uMarbB, uWood, uDetail, uPrint, uMirror; uniform vec2 uLightEnc; uniform vec3 uTint[18]; uniform float uRough[18], uMetal[18]; uniform vec3 uPapA, uPapB, uDarkT, uPaleT; uniform float uVein, uShine; vec3 dark(vec3 c) { float l = dot(c, vec3(.2126, .7152, .0722)); return mix(c*uDarkT, l*vec3(1.08, .98, .92), smoothstep(.05, .34, l)*uVein); }
uniform vec4 uBall[24], uBallC, uShL[3], uProp[18], uStickA[16], uStickB[16], uTailC; uniform int uSticks; uniform vec3 uShW, uPropL[6]; uniform float uPropW[6];
vec2 shade(vec4 b, vec3 P, vec3 N, vec3 L, float far) {   // soft shadow and closeness of one ball
  vec3 d = b.xyz-P; float l2 = dot(d, d), l = sqrt(l2), t = dot(d, L), k = .006+.055*max(t, 0.), h = sqrt(max(l2-t*t, 0.)); float s = t > 0. ? 1.-smoothstep(-k, k, h-b.w) : 0.; if (t > far) s = 0.; return vec2(s, sat(dot(N, d)/l*.5+.5)*min(b.w*b.w/l2, 1.));
}
float shadowOf(vec4 b, vec3 P, vec3 L, float far) { vec3 d = b.xyz-P; float t = dot(d, L); if (t <= 0. || t > far) return 0.; float k = .006+.055*t, h = sqrt(max(dot(d, d)-t*t, 0.)); return 1.-smoothstep(-k, k, h-b.w); }
float stick(vec4 a, vec4 u, vec3 P, vec3 L, float far) {   // soft shadow of a tapered limb: from a, along u
  vec3 w = a.xyz-P; float ul = dot(u.xyz, L), wl = dot(w, L), s = sat((wl*ul-dot(w, u.xyz))/max(dot(u.xyz, u.xyz)-ul*ul, 1e-7)), t = wl+ul*s; if (t <= 0. || t > far) return 0.; w += u.xyz*s; float k = .006+.055*t; return 1.-smoothstep(-k, k, sqrt(max(dot(w, w)-t*t, 0.))-a.w-u.w*s);
}
float touching(vec4 b, vec3 P, vec3 N) { vec3 d = b.xyz-P; float l2 = dot(d, d); return sat(dot(N, d)/sqrt(l2)*.5+.5)*min(b.w*b.w/l2, 1.); }
vec3 bump(vec3 N, float h, float k) { vec3 a = dFdx(vP), b = dFdy(vP), r1 = cross(b, N), r2 = cross(N, a); float det = dot(a, r1); vec3 g = sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*N-k*g); }
void main() {
  if (uMir < 0. && vP.y < .003) discard;
  int m = vM.x; vec3 N = normalize(vN), eye = vec3(uEye.x, uEye.y*uMir, uEye.z), V = normalize(eye-vP), alb = uTint[m]; float rough = uRough[m], metal = uMetal[m], dist = length(eye-vP), F0 = .04; vec3 glow = vec3(0.);
  vec3 det = vec3(.5);
  if (m == 0) {
    vec2 q = vU/.75, id = floor(q), f = fract(q); float odd = mod(id.x+id.y, 2.), r = h21(id+7.3), r2 = h21(id+31.7); vec2 c = f-.5; if (r > .5) c = vec2(-c.y, c.x); if (r2 > .5) c = -c; vec2 tu = c*.42+vec2(r, r2)*7.; vec2 gx = dFdx(vU)*.56, gy = dFdy(vU)*.56;
    alb = odd < .5 ? textureGrad(uMarbA, tu, gx, gy).rgb*.86*uPaleT : dark(textureGrad(uMarbB, tu, gx, gy).rgb*1.55+.004); alb *= .92+.16*r; det = textureGrad(uDetail, vU*.31, dFdx(vU)*.31, dFdy(vU)*.31).rgb;
    vec2 e = min(f, 1.-f)*.75; float ed = min(e.x, e.y), px = max(fwidth(vU.x)+fwidth(vU.y), 1e-4)*.5, line = 1.-smoothstep(.0014-px*.4, .0022+px, ed); line *= min(1., .003/px); alb = mix(alb, vec3(.07, .065, .055), line*.8); rough = mix(.045+.12*det.b*det.b, .7, line);
  } else if (m == 1) { det = texture(uDetail, vU*1.55).rgb; float p = smoothstep(.22, .74, det.r); alb = mix(uPapA, uPapB, p)*(.9+.2*noise(vU*3.)); rough = mix(.72, .42, p); N = bump(N, det.r, .0011); }
  else if (m == 2) { det = texture(uWood, vU*vec2(.8, .95)).rgb; alb = det*1.12; float g = lum(det); rough = .24+.22*(1.-g*2.); N = bump(N, g, .0008); }
  else if (m == 3) alb *= .94+.1*noise(vU*5.);
  else if (m == 4 || m == 16) { det = texture(uDetail, vU*1.3).rgb; rough += (det.b-.45)*.30; alb *= .82+.3*det.b; }
  else if (m == 5) { det = texture(uDetail, vU*.9).rgb; alb *= .93+.12*det.b; rough = .36+.2*det.b; }
  else if (m == 6) { det = texture(uDetail, vU*3.1).rgb; alb *= .5+.72*det.g; rough = .30+.28*(1.-det.g)+.1*det.b; N = bump(N, det.g, .0010); }
  else if (m == 9) { det = texture(uMarbA, vU*.8).rgb; alb = det*.92; }
  else if (m == 11) { alb = texture(uPrint, vU).rgb; }
  else if (m == 15) { det = texture(uMarbB, vU*1.1).rgb; alb = det*1.35; }
  else if (m == 13) { vec3 t = texture(uPrint, vU).rgb; glow = (t*t*vec3(1.6, 1.9, 1.7)+t*.25)*mix(1., .6+.4*sin(uTime*9.), uAlarm); alb = vec3(0.); }
  else if (m == 12) { glow = uTint[12]*mix(16., 2., uAlarm); alb = vec3(0.); }
  vec3 E = dec(vM.y == 0 ? texture(uArch, vL).rgb : texture(uProps, vL).rgb, uLightEnc)*mix(1., .40, uAlarm);
  // things that move throw soft shadows and darken what they touch
  float sh = 1., ao = 1.; vec3 bc = uBallC.xyz-vP;
  float bd = dot(bc, bc), R0 = uBallC.w; if (bd < R0*R0*4.+.7) {
    float fa = .82*smoothstep(R0+.46, R0+.06, sqrt(bd)); if (fa > 0.) for (int i = 0; i < 24; i++) if (uBall[i].w > .002) ao *= 1.-touching(uBall[i], vP, N)*fa;
    vec3 s = vec3(1.); for (int j = 0; j < 3; j++) { if (uShW[j] < .01) continue; vec3 L = uShL[j].w < .5 ? uShL[j].xyz : uShL[j].xyz-vP; float f = uShL[j].w < .5 ? 99. : length(L); L = normalize(L); float t = dot(bc, L); if (t < -R0 || bd-t*t > pow(R0+.01+.056*(max(t, 0.)+R0), 2.)) continue;   // his shadow cannot reach here
      vec3 tc = uTailC.xyz-vP; float q = 0., tt = dot(tc, L); int i0 = dot(tc, tc)-tt*tt < pow(uTailC.w+.056*max(tt, 0.), 2.) ? 0 : 5; for (int i = i0; i < uSticks; i++) q = max(q, stick(uStickA[i], uStickB[i], vP, L, f)); s[j] = 1.-q; if (uSticks < 6) for (int i = 0; i < 24; i++) if (uBall[i].w > .002) s[j] *= 1.-shadowOf(uBall[i], vP, L, f); } sh = 1.-dot(1.-s, uShW); }
  for (int g = 0; g < 6; g++) { vec4 c = uProp[g*3]; vec3 d = c.xyz-vP; if (c.w < .002 || dot(d, d) > 2.6) continue; float s = 1.; vec3 L = uPropL[g]-vP; float f = length(L); L /= f; for (int i = 0; i < 3; i++) { vec4 b = uProp[g*3+i]; if (b.w < .002) continue; vec2 r = shade(b, vP, N, L, f); s *= 1.-r.x; ao *= 1.-r.y*.6; } sh *= mix(1., s, uPropW[g]); }
  E *= sh*ao; E += beacon(vP, N)/PI*ao;
  if (uLaser > 0.) { float d = abs(vP.x); E += vec3(1., .02, .03)*uLaser*.05*exp(-d*3.2)*smoothstep(2.6, 1.6, vP.y)*step(abs(vP.z), 1.6)*(.35+.65*abs(N.x+N.y)); }
  float nv = max(dot(N, V), .001), so = clamp(lum(E)*9.+.12, 0., 1.)*ao; vec3 R = reflect(-V, N), f0 = mix(vec3(F0), alb, metal), F = f0+(max(vec3(1.-rough), f0)-f0)*pow(max(1.-nv, 0.), 5.); vec3 spec; if (uShine > 0. && metal > .9) { float u = R.y*.5+.5; E *= mix(1., .10+1.05*u*u*u, uShine); }   // polished metal is all lamps and shadows
  if (m == 0) { vec2 w = (N.xz)*.0+(vec2(det.b, noise(vU*9.))-.5)*.004; vec3 c = textureLod(uMirror, gl_FragCoord.xy/uRes+w, 1.1+rough*7.).rgb; c = c/max(1.-max(c.r, max(c.g, c.b)), .02); spec = c*mix(1., .55, 1.-ao); F *= .5+.9*so; } else spec = room(vP, R, rough)*mix(so, 1., max(.25, uShine*step(.9, metal)));
  if (m == 7) glow += E*vec3(.5, .05, .07)*pow(max(1.-nv, 0.), 2.5);
  o = done(alb*(1.-metal*.35)*E+spec*F+glow, 1.);
}`, { uLo: { value: V3(...json.lo) }, uHi: { value: V3(...json.hi) }, uTint: { value: TINT.map((c, i) => V3(...(look.tint?.[i] || c))) }, uDarkT: { value: V3(...(look.dark || [1, 1, 1])) }, uPaleT: { value: V3(...(look.pale || [1, 1, 1])) }, uVein: { value: look.vein || 0 }, uShine: { value: look.shine || 0 }, uPapA: { value: V3(...(look.paper?.[0] || [.026, .098, .094])) }, uPapB: { value: V3(...(look.paper?.[1] || [.105, .225, .19])) }, uRough: { value: ROUGH }, uMetal: { value: METAL }, uMirror: { value: null }, uLightEnc: { value: new T.Vector2(...tex.enc) }, uArch: { value: tex.arch }, uProps: { value: tex.props }, uMarbA: { value: tex.marbA }, uMarbB: { value: tex.marbB }, uWood: { value: tex.wood }, uDetail: { value: tex.detail }, uPrint: { value: tex.print } })
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; return mesh
}

// ---------------------------------------------------------------- the frame
const TRI = new T.BufferGeometry(); TRI.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
export const fullscreen = (frag, uniforms = {}, more = {}) => { const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float; in vec3 position; out vec2 v; void main() { v = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; precision highp sampler2D; in vec2 v; out vec4 o;\n' + frag, uniforms, depthTest: false, depthWrite: false, ...more }); const q = new T.Mesh(TRI, m); q.frustumCulled = false; const s = new T.Scene(); s.add(q); s.material = m; return s }
const CAM0 = new T.Camera()

export class Frame {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.info.autoReset = false
    this.cam = new T.PerspectiveCamera(50, 1, 0.03, 60); this.scene = new T.Scene(); this.scale = 1; this.samples = 4; this.exposure = 3.15; this.before = []; this.mirrored = []; this.w = this.h = 0
    const rt = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o })
    this.main = rt({ depthBuffer: true, samples: 4 }); this.main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); this.mirror = rt({ depthBuffer: true, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true }); this.bloom = [0, 1, 2, 3, 4, 5].map(() => rt())
    const open = 'vec3 opn(vec3 c) { if (any(isnan(c)) || any(isinf(c))) return vec3(0.); return c/max(1.-max(c.r, max(c.g, c.b)), .012); }\n', D = { value: null }
    this.down = fullscreen(open + `uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(float x, float y) { vec3 c = texture(t, v+vec2(x, y)*px).rgb; if (first > .5) { c = opn(c); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.25, 1.6, l)*min(1., 24./(l+.001)); } return c; }
void main() { vec3 a = s(-1., -1.)+s(1., -1.)+s(-1., 1.)+s(1., 1.), b = s(-2., 0.)+s(2., 0.)+s(0., -2.)+s(0., 2.), c = s(-2., -2.)+s(2., -2.)+s(-2., 2.)+s(2., 2.); o = vec4(a*.125+b*.0625+c*.03125+s(0., 0.)*.125, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } })
    this.up = fullscreen(`uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(t, v+vec2(x, y)*px).rgb*float((2-abs(x))*(2-abs(y))); o = vec4(c/16.*.82, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true })
    this.post = fullscreen(open + `uniform sampler2D t, b, d; uniform mat4 inv; uniform vec3 eye, moonD, moonC; uniform float time, expo, fade, flash, alarm, warp, beams; uniform vec2 res;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float nz(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec2 a = i.xy+i.z*37., c = a+37.; return mix(mix(mix(h(a), h(a+vec2(1, 0)), f.x), mix(h(a+vec2(0, 1)), h(a+1.), f.x), f.y), mix(mix(h(c), h(c+vec2(1, 0)), f.x), mix(h(c+vec2(0, 1)), h(c+1.), f.x), f.y), f.z); }
vec3 shaft(vec3 A, vec3 B) {   // moonlight hanging in the air: how much of this line of sight lies inside the slanted beams
  vec2 sl = moonD.xz/moonD.y; vec3 a = vec3(A.x+sl.x*(4.8-A.y), A.y, A.z+sl.y*(4.8-A.y)), q = vec3(B.x+sl.x*(4.8-B.y), B.y, B.z+sl.y*(4.8-B.y)), r = q-a+1e-5; float len = length(B-A), s = 0.;
  for (int i = 0; i < 2; i++) { vec3 lo = i == 0 ? vec3(-6.9, 0., -1.15) : vec3(3.1, 0., -1.15), hi = i == 0 ? vec3(-2.7, 4.8, 1.15) : vec3(7.3, 4.8, 1.15), t0 = (lo-a)/r, t1 = (hi-a)/r, m = min(t0, t1), M = max(t0, t1); float n = max(max(m.x, m.y), max(m.z, 0.)), f = min(min(M.x, M.y), min(M.z, 1.)); if (f > n) { float g = 0.; for (int k = 0; k < 4; k++) { vec3 p = mix(a, q, mix(n, f, (float(k)+h(gl_FragCoord.xy+float(k)*17.)*.9)/4.)); vec2 u = abs(fract((p.xz-lo.xz)/vec2(.7, .7667))-.5); g += (.45+.9*nz(p*vec3(2.2, .8, 2.2)+vec3(0., time*.05, time*.03)))*smoothstep(.0, 1.2, p.y+.35)*(1.-.35*smoothstep(.40, .48, max(u.x, u.y))); } s += (f-n)*len*g*.25; } }
  return moonC*s;
}
vec3 agx(vec3 c) {
  c = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104)*c; c = clamp((log2(max(c, 1e-10))+12.47393)/(4.026069+12.47393), 0., 1.); vec3 x2 = c*c, x4 = x2*x2; c = 15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
  float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, 0.), vec3(1.30)); c = l*0.+mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.32);
  c = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116)*c; return c;
}
void main() {
  vec2 q = v-.5; float r2 = dot(q, q); vec2 u = v+warp*vec2(sin(v.y*24.+time*9.), cos(v.x*19.+time*8.))*.004; vec2 ca = q*r2*.010; vec3 c = opn(vec3(texture(t, u+ca).r, texture(t, u).g, texture(t, u-ca).b));
  float z = texture(d, u).r; vec4 w = inv*vec4(vec3(u, z)*2.-1., 1.); vec3 P = w.xyz/w.w; if (beams > 0.) c += shaft(eye, P)*.0052*beams*mix(1., .5, alarm);
  c += texture(b, u).rgb*.075; c *= expo*(1.-.62*smoothstep(.12, .72, r2)); c += flash*vec3(1., .06, .05); c = agx(c); c += (h(gl_FragCoord.xy+fract(time)*61.)-.5)*(.022+.012*(1.-c)); o = vec4(mix(vec3(.012, .02, .022), c, fade), 1.);
}`, { t: { value: null }, b: { value: null }, d: { value: null }, inv: { value: new T.Matrix4() }, eye: G.uEye, moonD: G.uMoonD, moonC: G.uMoonC, time: G.uTime, expo: { value: 2 }, fade: { value: 1 }, flash: { value: 0 }, alarm: G.uAlarm, warp: { value: 0 }, beams: { value: 1 }, res: G.uRes })
  }
  size(w, h, px) {
    const k = px * this.scale, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); if (W === this.w && H === this.h) return
    this.w = W; this.h = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.main.setSize(W, H); this.mirror.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1)); this.bloom.forEach((b, i) => b.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); G.uRes.value.set(W, H); this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
  }
  pass(scene, target) { this.r.setRenderTarget(target); this.r.render(scene, CAM0) }
  draw() {
    const { r, cam, scene } = this; r.info.reset(); cam.updateMatrixWorld(); G.uEye.value.copy(cam.position); G.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / this.h
    for (const f of this.before) f(r, cam)
    // the reflection in the polished floor
    G.uMir.value = -1; G.uRes.value.set(this.mirror.width, this.mirror.height); const flip = new Map(); scene.traverse(q => { const m = q.material; if (m && m.side !== T.DoubleSide && !flip.has(m)) { flip.set(m, m.side); m.side = m.side === T.BackSide ? T.FrontSide : T.BackSide } });   // each material once: some are shared
    for (const f of this.mirrored) f(true)
    r.setRenderTarget(this.mirror); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam)
    for (const [m, side] of flip) m.side = side; for (const f of this.mirrored) f(false); G.uMir.value = 1; G.uRes.value.set(this.w, this.h)
    r.setRenderTarget(this.main); r.clear(); r.render(scene, cam)
    let src = this.main, u = this.down.material.uniforms; for (let i = 0; i < 6; i++) { u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.down, this.bloom[i]); src = this.bloom[i] }
    u = this.up.material.uniforms; for (let i = 5; i > 0; i--) { u.t.value = this.bloom[i].texture; u.px.value.set(1 / this.bloom[i].width, 1 / this.bloom[i].height); this.pass(this.up, this.bloom[i - 1]) }
    u = this.post.material.uniforms; u.t.value = this.main.texture; u.b.value = this.bloom[0].texture; u.d.value = this.main.depthTexture; u.inv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); u.expo.value = this.exposure; this.pass(this.post, null)
  }
}

// ---------------------------------------------------------------- light for things that move
export function lightKit(L, P, world) {
  const spots = L.spots.map(s => { const a = V3(s.at[0], s.at[2], -s.at[1]), b = V3(s.to[0], s.to[2], -s.to[1]), h = Math.cos(s.deg * Math.PI / 360); return { at: a, dir: b.sub(a).normalize(), cos: h, I: s.power / (4 * Math.PI), col: V3(...s.color) } }), NX = P.grid?.[0] || 9, X = Array.from({ length: NX }, (_, i) => -8 + 2 * i), Zb = [-2.6, 0, 2.6], Y = [0.4, 1.5]
  const at = (list, v) => { let i = 0; while (i < list.length - 2 && v > list[i + 1]) i++; return [i, Math.max(0, Math.min(1, (v - list[i]) / (list[i + 1] - list[i])))] }
  const make = () => ({ uSH: { value: Array.from({ length: 9 }, () => V3()) }, uLP: { value: [0, 1, 2, 3, 4].map(() => new T.Vector4()) }, uLC: { value: [0, 1, 2, 3, 4].map(() => V3()) } })
  const update = (set, p, k = 1) => {   // k < 1 eases towards the new light instead of jumping
    const [i, u] = at(X, p.x), [j, v] = at(Zb, -p.z), [q, w] = at(Y, p.y), S = set.uSH.value
    for (let n = 0; n < 9; n++) { let r = 0, g = 0, b = 0; for (let c = 0; c < 8; c++) { const t = (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? w : 1 - w), e = P.sh[(q + (c >> 2 & 1)) * 3 * NX + (j + (c >> 1 & 1)) * NX + i + (c & 1)][n]; r += e[0] * t; g += e[1] * t; b += e[2] * t } S[n].lerp(V3(r, g, b), k) }
    const l = []
    for (const s of spots) { const d = V3().subVectors(p, s.at), r = d.length(), c = d.dot(s.dir) / r, t = Math.max(0, Math.min(1, (c - s.cos) / ((1 - s.cos) * 0.55))); if (t <= 0) continue; const f = t * t * (3 - 2 * t) * s.I * (1 - 0.72 * G.uAlarm.value); l.push([f / (r * r) * (world.clear(p.x, p.y, p.z, s.at.x, s.at.y, s.at.z) ? 1 : 0), f, s]) }
    l.sort((a, b) => b[0] - a[0]); set.top = l
    for (let n = 0; n < 3; n++) { const e = l[n], C = set.uLC.value[n], Q = set.uLP.value[n]; if (e && e[0] > 0) { if (C.lengthSq() < 1e-6 || Q.distanceTo?.(e[2].at) > 0.1) C.multiplyScalar(0.0001); Q.set(e[2].at.x, e[2].at.y, e[2].at.z, 1); C.lerp(e[2].col.clone().multiplyScalar(e[1]), k) } else C.multiplyScalar(1 - k) }
    return set
  }
  return { make, update, spots }
}
