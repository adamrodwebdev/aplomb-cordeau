/*! © 2026 AdamRodWebTech. All rights reserved. */
import*as t from"three";import{NOISE as f}from"./glsl.js";const h=`
uniform float uU;
uniform float uSeconds;
uniform float uFade;
uniform float uRingShare;
uniform mat4 uAimViewProj;
uniform vec3 uLensCentre;
uniform vec3 uLensRight;
uniform vec3 uLensUp;
uniform float uFocus;
uniform float uAperture;
attribute vec3 aOrigin;
attribute vec3 aVelocity;
attribute vec4 aData;
attribute float aSeed;
varying vec2 vUv;
varying float vAlpha;
varying float vKind;
varying float vSeed;
varying float vSoft;
varying float vStretch;
const vec3 G = vec3(0.0, -9.81, 0.0);
const float RING = 0.3;
const float EXPOSURE = 0.025;
void hide() {
gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
vAlpha = 0.0;
}
void main() {
float t = (uU - aData.x) * uSeconds;
float life = aData.y;
float radius = aData.z;
float kind = aData.w;
vUv = uv;
vSeed = aSeed;
vKind = kind;
vSoft = 0.0;
vStretch = 1.0;
if (t <= 0.0) { hide(); return; }
bool mist = kind > 0.5 && kind < 1.5;
bool sheet = kind > 2.5;
vec3 pos;
vec3 vel;
if (sheet) {
vec4 clip = uAimViewProj * vec4(aOrigin, 1.0);
vec2 from = clamp(clip.xy / max(clip.w, 0.05), vec2(-1.3), vec2(1.3));
vec2 aim = clamp(from + aVelocity.xy, vec2(-1.1), vec2(1.1));
vec3 target = uLensCentre + uLensRight * aim.x + uLensUp * aim.y;
vec3 launch = (target - aOrigin) / life - 0.5 * G * life;
pos = aOrigin + launch * t + 0.5 * G * t * t;
vel = launch + G * t;
} else if (mist) {
float drag = 2.6;
pos = aOrigin + aVelocity * (1.0 - exp(-drag * t)) / drag + vec3(0.0, 0.12 * t, 0.0);
vel = aVelocity * exp(-drag * t);
} else {
pos = aOrigin + aVelocity * t + 0.5 * G * t * t;
vel = aVelocity + G * t;
if (pos.y < 0.0) {
float vy = aVelocity.y;
float landed = (vy + sqrt(vy * vy + 2.0 * 9.81 * aOrigin.y)) / 9.81;
float age = t - landed;
if (aSeed > uRingShare || age >= RING || landed >= life) { hide(); return; }
vec3 at = aOrigin + aVelocity * landed;
float spread = mix(0.02, 0.16, sqrt(age / RING)) * clamp(radius / 0.01, 0.7, 1.3);
vec3 world = vec3(at.x, 0.006, at.z) + vec3(uv.x - 0.5, 0.0, 0.5 - uv.y) * spread * 2.0;
gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
vKind = 2.0;
vAlpha = uFade * (1.0 - age / RING);
return;
}
}
if (t >= life) { hide(); return; }
vec4 view = modelViewMatrix * vec4(pos, 1.0);
vec3 v = (modelViewMatrix * vec4(vel, 0.0)).xyz;
float k = t / life;
float size = mist ? radius * (0.6 + 0.9 * k) : radius;
float depth = max(-view.z, 0.05);
float blur = 0.5 * uAperture * abs(depth - uFocus) / uFocus;
float spread = mist ? size : sqrt(size * size + blur * blur);
float sharp = size / spread;
vSoft = 1.0 - sharp;
float speed = length(v.xy);
vec2 dir = speed > 1e-4 ? v.xy / speed : vec2(0.0, 1.0);
vec2 side = vec2(dir.y, -dir.x);
float across = 2.0 * spread;
float along = mist ? across : across + speed * EXPOSURE;
vStretch = along / across;
vec2 corner = uv - 0.5;
view.xy += dir * corner.y * along + side * corner.x * across;
gl_Position = projectionMatrix * view;
float shown = mist
? smoothstep(0.0, 0.15, k) * (1.0 - smoothstep(0.25, 1.0, k))
: smoothstep(0.0, 0.04, k) * (sheet ? 1.0 : 1.0 - smoothstep(0.8, 1.0, k));
vAlpha = uFade * shown * max(sharp * sharp, 0.05) * clamp(1.6 / vStretch, 0.15, 1.0);
}
`,m=`
uniform vec3 uGlint;
uniform vec3 uBody;
uniform vec3 uMist;
varying vec2 vUv;
varying float vAlpha;
varying float vKind;
varying float vSeed;
varying float vSoft;
varying float vStretch;
${f}
void main() {
if (vAlpha <= 0.0) discard;
vec2 q = (vUv - 0.5) * 2.0;
float r = length(q);
if (vKind < 0.5 || vKind > 2.5) {
vec2 s = vec2(q.x, q.y * vStretch);
float d = length(vec2(s.x, max(abs(s.y) - (vStretch - 1.0), 0.0)));
float shape = 1.0 - smoothstep(mix(0.4, 0.75, vSoft), 1.0, d);
float rim = vSoft * smoothstep(0.55, 0.95, d) * shape;
float lit = step(0.7, fract(vSeed * 7.13));
float head = smoothstep(-vStretch, vStretch, s.y);
vec3 tint = mix(uBody, uGlint, clamp(0.15 + 0.6 * head * lit + 0.5 * rim, 0.0, 1.0));
float a = shape * vAlpha * (0.3 + 0.5 * lit) * mix(0.55, 1.0, head);
if (a < 0.006) discard;
gl_FragColor = vec4(tint, a);
} else if (vKind < 1.5) {
float n = fbm(vUv * 4.2 + vSeed * 13.0);
float shape = 1.0 - smoothstep(0.15, 1.0, r + (n - 0.5) * 0.9);
float a = shape * vAlpha * 0.07;
if (a < 0.003) discard;
gl_FragColor = vec4(uMist, a);
} else {
float broken = 0.45 + 0.55 * noise(q / max(r, 1e-3) * 2.5 + vSeed * 9.0);
float crest = exp(-pow((r - 0.8) / 0.07, 2.0)) * broken;
float a = crest * vAlpha * 0.3;
if (a < 0.004) discard;
gl_FragColor = vec4(mix(uMist, uGlint * 0.8, 0.4), a);
}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
`;export class SprayField{#e;#t;#i=new t.Vector3;constructor(e,{seconds:i,ringShare:s,aperture:o}){const a=new t.PlaneGeometry(1,1),r=new t.InstancedBufferGeometry;r.index=a.index,r.setAttribute("position",a.getAttribute("position")),r.setAttribute("uv",a.getAttribute("uv"));const v=new Float32Array(e.length*3),u=new Float32Array(e.length*3),c=new Float32Array(e.length*4),d=new Float32Array(e.length);e.forEach((n,l)=>{v.set(n.origin,l*3),u.set(n.velocity,l*3),c.set([n.birth,n.life,n.size,n.kind],l*4),d[l]=n.seed}),r.setAttribute("aOrigin",new t.InstancedBufferAttribute(v,3)),r.setAttribute("aVelocity",new t.InstancedBufferAttribute(u,3)),r.setAttribute("aData",new t.InstancedBufferAttribute(c,4)),r.setAttribute("aSeed",new t.InstancedBufferAttribute(d,1)),r.instanceCount=e.length,this.#t=new t.ShaderMaterial({vertexShader:h,fragmentShader:m,uniforms:{uU:{value:0},uSeconds:{value:i},uFade:{value:1},uRingShare:{value:s},uAimViewProj:{value:new t.Matrix4},uLensCentre:{value:new t.Vector3},uLensRight:{value:new t.Vector3(1,0,0)},uLensUp:{value:new t.Vector3(0,1,0)},uFocus:{value:9},uAperture:{value:o},uGlint:{value:new t.Color(1.6,1.42,1.18)},uBody:{value:new t.Color(.24,.27,.3)},uMist:{value:new t.Color(.7,.68,.64)}},transparent:!0,depthWrite:!1}),this.#e=new t.Mesh(r,this.#t),this.#e.frustumCulled=!1,this.#e.renderOrder=10}get object(){return this.#e}aimAt(e,{lens:i,focus:s}){e.updateMatrixWorld();const o=this.#t.uniforms;o.uAimViewProj.value.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),e.getWorldDirection(this.#i);const a=this.#a(e,[0,0],i,o.uLensCentre.value);this.#a(e,[1,0],i,o.uLensRight.value).sub(a),this.#a(e,[0,1],i,o.uLensUp.value).sub(a),o.uFocus.value=s}update(e,i){const s=this.#t.uniforms;s.uU.value=e,s.uFade.value=i,this.#e.visible=i>.001&&e>0}dispose(){this.#e.geometry.dispose(),this.#t.dispose()}#a(e,[i,s],o,a){return a.set(i,s,.5).unproject(e).sub(e.position),a.multiplyScalar(o/a.dot(this.#i)),a.add(e.position)}}
