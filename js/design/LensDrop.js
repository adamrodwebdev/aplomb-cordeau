/*! © 2026 AdamRodWebTech. All rights reserved. */
import*as a from"three";import{RINGS as c,dropAt as y,ringAt as x,ringReach as P}from"../rules/lensDrops.js";import{allProgramsReady as R,makeProgramsOneByOne as S,makesProgramsAside as A}from"./programs.js";const f=96,d=3,p=.0011,D=.7,F=`
uniform vec2 uPlace;
uniform float uAspect;
uniform vec2 uSpan;
varying vec2 vUv;
varying vec2 vFromPlace;
void main() {
vFromPlace = position.xy * mix(uSpan.x, uSpan.y, position.z);
vUv = uPlace + vFromPlace / vec2(uAspect, 1.0);
gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}
`,b=`
uniform sampler2D tFrame;
uniform float uAspect;
uniform vec2 uDrop;
uniform vec4 uRings[${c.length}];
uniform float uLine;
uniform vec3 uLight;
varying vec2 vUv;
varying vec2 vFromPlace;
const vec2 LIT_FROM = vec2(-0.447, 0.894);
const float HAIR = 0.006;
const float STEEPEST = 2.3316;
vec4 over(vec4 below, vec3 colour, float opacity) {
return vec4(colour * opacity, opacity) + below * (1.0 - opacity);
}
vec4 frame(vec2 away) {
return texture2D(tFrame, vUv + away / vec2(uAspect, 1.0));
}
void main() {
float r = length(vFromPlace);
vec2 outwards = vFromPlace / max(r, 1e-4);
float facing = dot(outwards, LIT_FROM);
float relief = 0.3 + 0.7 * facing * facing;
float bend = 0.0;
float light = 0.0;
float shade = 0.0;
for (int i = 0; i < ${c.length}; i++) {
vec4 ring = uRings[i];
float d = (r - ring.x) / ring.y;
bend -= ring.z * STEEPEST * d * exp(-d * d);
float line = (d - 0.62 * facing) * ring.y / uLine;
light += ring.w * relief * exp(-line * line);
float hollow = (d + 0.8 * facing) * 2.0;
shade += 0.34 * ring.w * relief * exp(-hollow * hollow);
}
float edge = r / max(uDrop.x, 1e-4);
float lens = uDrop.y * (1.0 - smoothstep(0.88, 1.0, edge));
if (lens <= 0.0 && light < 0.004 && shade < 0.004 && abs(bend) < 1e-5) discard;
vec2 past = outwards * bend;
vec2 upsideDown = -vFromPlace * (3.0 + 9.0 * edge * edge) * lens;
float shrinks = min(abs(1.0 - (3.0 + 9.0 * edge * edge) * lens), abs(1.0 - (3.0 + 27.0 * edge * edge) * lens));
vec2 spread = 0.14 * past + 0.03 * upsideDown;
spread *= min(1.0, HAIR * min(shrinks, 1.0) / max(length(spread), 1e-5));
vec4 colour = frame(past + upsideDown);
colour.r = frame(past + upsideDown - spread).r;
colour.b = frame(past + upsideDown + spread).b;
colour = over(colour, vec3(0.0), min(shade, 0.6));
colour = over(colour, uLight, min(light, 1.0));
if (lens > 0.0) {
vec2 d = vFromPlace / max(uDrop.x, 1e-4);
colour = over(colour, vec3(0.0), 0.7 * lens * smoothstep(0.6, 0.97, edge + 0.08 * d.y));
colour = over(colour, uLight, 0.16 * lens * smoothstep(0.2, 0.85, -d.y) * (1.0 - smoothstep(0.5, 0.85, edge)));
vec2 glint = d - vec2(-0.32, 0.45);
colour = over(colour, vec3(1.0), 0.85 * lens * exp(-dot(glint, glint) / 0.016));
}
gl_FragColor = colour;
}
`;function M(){const u=[],o=[];for(let e=0;e<=f;e+=1){const n=e/f*Math.PI*2;u.push(Math.cos(n),Math.sin(n),0,Math.cos(n),Math.sin(n),1),e<f&&o.push(e*2,e*2+1,e*2+3,e*2,e*2+3,e*2+2)}const t=new a.BufferGeometry;return t.setAttribute("position",new a.Float32BufferAttribute(u,3)),t.setIndex(o),t}export class LensDrop{#o;#e=new a.Scene;#a=new a.Camera;#n={tFrame:{value:null},uPlace:{value:new a.Vector2},uAspect:{value:1},uSpan:{value:new a.Vector2},uDrop:{value:new a.Vector2},uRings:{value:c.map(()=>new a.Vector4)},uLine:{value:p},uLight:{value:new a.Color(16777215)}};#t=!1;constructor(o){this.#o=o;const t=new a.Mesh(M(),new a.ShaderMaterial({vertexShader:F,fragmentShader:b,uniforms:this.#n,blending:a.NoBlending,depthTest:!1,depthWrite:!1,toneMapped:!1}));t.frustumCulled=!1,this.#e.add(t)}get isReady(){return this.#t}async warm(o,t){const e=n=>o.compile(n,this.#a,this.#e);A(o)?(e(this.#e),await R(o,[this.#e],{stopped:t})):await S(o,this.#e,{asks:[e]}),this.#t=!0}render(o,{place:t,life:e,light:n}){if(!this.#t||!this.#o.texture||e<=0||e>=1)return;const{width:h,height:r}=this.#o.texture.image,i=h/r,g=P(t,i),v=c.map(l=>x(l,e,g)),m=y(e,v[0].radius);this.#o.take(o);const s=this.#n;s.tFrame.value=this.#o.texture,s.uPlace.value.fromArray(t),s.uAspect.value=i,s.uDrop.value.set(m.radius,m.lens),v.forEach((l,w)=>s.uRings.value[w].set(l.radius,l.width,l.bend,l.light)),s.uSpan.value.fromArray(this.#r(m,v)),s.uLine.value=Math.max(p,D/r),s.uLight.value.copy(n).convertLinearToSRGB(),o.render(this.#e,this.#a)}#r(o,t){const e=t.filter(({light:r})=>r>0),n=Math.max(o.lens>0?o.radius:0,...e.map(({radius:r,width:i})=>r+d*i));return[o.lens>0?0:Math.max(0,Math.min(...e.map(({radius:r,width:i})=>r-d*i))),n]}}
