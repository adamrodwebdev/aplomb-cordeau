/*! © 2026 AdamRodWebTech. All rights reserved. */
import*as r from"three";import{Reflector as c}from"three/addons/objects/Reflector.js";import{NOISE as n}from"./glsl.js";const s=`
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vWorld;
void main() {
vUv = textureMatrix * vec4(position, 1.0);
vec4 world = modelMatrix * vec4(position, 1.0);
vWorld = world.xyz;
gl_Position = projectionMatrix * viewMatrix * world;
}
`,v=`
uniform sampler2D tDiffuse;
uniform sampler2D tTraces;
uniform vec4 uTraceRect;
uniform vec2 uTraceTexel;
uniform float uTime;
uniform float uReflect;
uniform float uOpacity;
uniform float uFadeFrom;
uniform vec3 uSkyLow;
uniform vec3 uSkyHigh;
uniform vec3 color;
varying vec4 vUv;
varying vec3 vWorld;
${n}
float traceAt(vec2 uv) {
if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
return texture2D(tTraces, uv).a;
}
void main() {
vec2 p = vWorld.xz;
float far = distance(cameraPosition.xz, p);
float puddle = smoothstep(0.40, 0.66, fbm(p * 0.21 + vec2(3.1, 7.7)));
float film = mix(0.5, 1.0, puddle);
vec2 ripple = vec2(
fbm(p * vec2(1.3, 2.6) + vec2(uTime * 0.22, 0.0)) - 0.5,
fbm(p * vec2(2.4, 1.2) + vec2(5.3, -uTime * 0.17)) - 0.5);
vec2 tuv = (p - uTraceRect.xy) / uTraceRect.zw + 0.5;
float trace = traceAt(tuv);
float around = 0.0;
around += traceAt(tuv + vec2(uTraceTexel.x * 2.0, 0.0));
around += traceAt(tuv - vec2(uTraceTexel.x * 2.0, 0.0));
around += traceAt(tuv + vec2(0.0, uTraceTexel.y * 2.0));
around += traceAt(tuv - vec2(0.0, uTraceTexel.y * 2.0));
float rim = clamp(around * 0.25 - trace, 0.0, 1.0);
float water = film * (1.0 - trace);
vec3 view = normalize(cameraPosition - vWorld);
float cosT = clamp(view.y, 0.0, 1.0);
float fresnel = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
vec3 sky = mix(uSkyLow, uSkyHigh, smoothstep(0.02, 0.35, cosT));
vec4 scene = vec4(0.0);
if (uReflect > 0.5) {
vec4 at = vUv;
vec2 fine = vec2(
fbm(p * vec2(5.0, 11.0) + vec2(uTime * 0.5, 1.3)) - 0.5,
fbm(p * vec2(9.0, 4.0) + vec2(7.1, -uTime * 0.4)) - 0.5);
at.xy += (ripple * 0.35 + fine) * vec2(0.006, 0.016) * (0.45 + 1.1 * (1.0 - puddle)) * vUv.w;
scene = texture2DProj(tDiffuse, at);
}
vec3 mirrored = mix(sky, scene.rgb, clamp(scene.a, 0.0, 1.0));
float shine = water * fresnel * (0.75 + 0.5 * (ripple.x + ripple.y));
float glint = water * scene.a * (0.45 + 0.35 * puddle);
vec3 colour = mirrored;
float alpha = max(shine, glint);
colour = mix(colour, vec3(0.0), trace * 0.9);
alpha = mix(alpha, 0.34, trace);
colour = mix(colour, uSkyLow * 1.6 + 0.08, rim * 0.8);
alpha = max(alpha, rim * 0.55);
alpha *= uOpacity * (1.0 - smoothstep(uFadeFrom, uFadeFrom * 1.6, far));
gl_FragColor = vec4(colour * color, alpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
`,u=Object.freeze({name:"WetRoad",uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},tTraces:{value:null},uTraceRect:{value:new r.Vector4(0,0,1,1)},uTraceTexel:{value:new r.Vector2(1/1024,1/512)},uTime:{value:0},uReflect:{value:1},uOpacity:{value:1},uFadeFrom:{value:28},uSkyLow:{value:new r.Color(.62,.42,.28)},uSkyHigh:{value:new r.Color(.05,.07,.1)}},vertexShader:s,fragmentShader:v});export class WetRoad{#e;#t=null;#r;constructor(e,t=140){this.#r=e;const a=new r.PlaneGeometry(t,t);if(e>0)this.#t=new c(a,{textureWidth:4,textureHeight:4,clipBias:.003,shader:u,color:16777215}),this.#e=this.#t;else{const i=new r.ShaderMaterial({name:u.name,uniforms:r.UniformsUtils.clone(u.uniforms),vertexShader:u.vertexShader,fragmentShader:u.fragmentShader});i.uniforms.color.value=new r.Color(16777215),i.uniforms.textureMatrix.value=new r.Matrix4,i.uniforms.uReflect.value=0,this.#e=new r.Mesh(a,i)}const o=this.#e.material;o.transparent=!0,o.depthWrite=!1,this.#e.rotation.x=-Math.PI/2,this.#e.renderOrder=1}get object(){return this.#e}useTraces(e,[t,a,o,i]){const l=this.#e.material.uniforms;l.tTraces.value=e,l.uTraceRect.value.set(t,a,o,i),l.uTraceTexel.value.set(1/e.image.width,1/e.image.height)}asMirrored(e,t){if(!this.#t)return;const a=e.getRenderTarget(),o=this.#t.visible;e.setRenderTarget(this.#t.getRenderTarget()),this.#t.visible=!1;try{return t()}finally{this.#t.visible=o,e.setRenderTarget(a)}}resize({width:e,height:t}){this.#t&&this.#t.getRenderTarget().setSize(Math.max(8,Math.round(e*this.#r)),Math.max(8,Math.round(t*this.#r)))}update(e,t){const a=this.#e.material.uniforms;a.uTime.value=e,a.uOpacity.value=t}dispose(){this.#t?.dispose(),this.#e.geometry.dispose(),this.#e.material.dispose()}}
