/*! © 2026 AdamRodWebTech. All rights reserved. */
import*as e from"three";import{DEG as d}from"../rules/math.js";import{SHOWROOM_HEADING as l}from"../rules/choreography.js";import{DAWN_SUN as g,DUSK_SUN as z}from"./Environments.js";const M=1;function m(n,o,t,r=16777215){const i=new e.MeshBasicMaterial({color:new e.Color(r).multiplyScalar(t),side:e.DoubleSide});return new e.Mesh(new e.PlaneGeometry(n,o),i)}const h=Object.freeze({showroom:{room:658189,floor:1382170,top:[16777215,6],strip:[16777215,14],high:[16777215,7],fill:[16777215,1.1],rim:[16777215,8]},white:{room:11711929,floor:13685461,top:[16777215,6],strip:[16777215,10],high:[16777215,6],fill:[16777215,2.2],rim:[16777215,6]},workshop:{room:1379591,floor:1905677,top:[16766638,4.5],strip:[16762508,10],high:[16762508,5],fill:[16769218,1.2],rim:[16751180,7]},night:{room:197899,floor:461331,top:[11058431,2.6],strip:[11126527,9],high:[8823551,4],fill:[10466047,.6],rim:[5209599,8],accent:[10478539,3]}});function x([n,o],{width:t,length:r,x:i,y:a}){const f=m(t,r,o,n);return f.rotation.z=Math.PI/2,f.rotation.y=Math.PI/2,f.position.set(i,a,0),f}function w(n,o){const t=new e.Scene,r=new e.Group;r.rotation.y=n,r.position.y=-M,t.add(r);const i=new e.Mesh(new e.BoxGeometry(36,14,36),new e.MeshBasicMaterial({color:new e.Color(o.room),side:e.BackSide}));i.position.y=7,r.add(i);const a=new e.Mesh(new e.PlaneGeometry(36,36),new e.MeshBasicMaterial({color:new e.Color(o.floor)}));a.rotation.x=-Math.PI/2,a.position.y=.02,r.add(a);const f=m(6,12,o.top[1],o.top[0]);f.rotation.x=Math.PI/2,f.position.set(0,8.5,0),r.add(f);for(const c of[-1,1])r.add(x(o.strip,{width:.5,length:15,x:c*7.5,y:2.2})),r.add(x(o.high,{width:.35,length:13,x:c*6.5,y:4.6}));o.accent&&r.add(x(o.accent,{width:.25,length:11,x:-7.4,y:.7}));const s=m(9,3,o.fill[1],o.fill[0]);s.position.set(0,2.6,-13),r.add(s);const u=m(10,.6,o.rim[1],o.rim[0]);return u.position.set(0,6,12),r.add(u),t}export const DAWN=Object.freeze({zenith:Object.freeze([.016,.03,.075]),horizon:Object.freeze([1,.68,.46]),glow:Object.freeze([2.8,1.65,.9]),ground:Object.freeze([.012,.012,.014]),sunDisc:Object.freeze([60,42,26])}),DUSK=Object.freeze({zenith:Object.freeze([.03,.02,.045]),horizon:Object.freeze([.75,.47,.4]),glow:Object.freeze([1.6,.85,.55]),ground:Object.freeze([.012,.01,.012]),sunDisc:Object.freeze([46,26,15])});export function dawnSkyColour([n,o,t],[r,i,a]){const f=Math.max(n*r+o*i+t*a,0),s=Math.min(Math.max(o,0),1)**.42,u=1-Math.min(Math.max(o*2.5,0),1);return[0,1,2].map(c=>DAWN.horizon[c]+(DAWN.zenith[c]-DAWN.horizon[c])*s+DAWN.glow[c]*f**6*u)}const p=`
varying vec3 vDir;
void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,v=`
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSun;
uniform vec3 uSunDisc;
varying vec3 vDir;
vec3 ground(float y) { return mix(uHorizon * 0.18, uGround, clamp(-y * 7.0, 0.0, 1.0)); }
vec3 disc(vec3 d) { return uSunDisc * smoothstep(0.9993, 0.9997, max(dot(d, uSun), 0.0)); }
`,b=`
uniform vec3 uZenith;
uniform vec3 uGlow;
${v}
void main() {
vec3 d = normalize(vDir);
float y = d.y;
float toSun = max(dot(d, uSun), 0.0);
vec3 sky = mix(uHorizon, uZenith, pow(clamp(y, 0.0, 1.0), 0.42));
sky += uGlow * pow(toSun, 6.0) * (1.0 - clamp(y * 2.5, 0.0, 1.0));
sky += disc(d);
gl_FragColor = vec4(y >= 0.0 ? sky : ground(y), 1.0);
}
`,D=`
uniform sampler2D tSky;
uniform float uTurn;
${v}
void main() {
vec3 d = normalize(vDir);
float y = d.y;
vec2 uv = vec2(fract(atan(d.z, d.x) * 0.15915494 + 0.5 - uTurn * 0.15915494), asin(clamp(y, -1.0, 1.0)) * 0.31830989 + 0.5);
vec3 sky = textureLod(tSky, uv, 1.0).rgb + disc(d);
gl_FragColor = vec4(y >= 0.0 ? sky : ground(y), 1.0);
}
`;function S(n,o,t=null){const r=new e.Scene,i={uHorizon:{value:new e.Color(...n.horizon)},uGround:{value:new e.Color(...n.ground)},uSun:{value:o},uSunDisc:{value:new e.Color(...n.sunDisc)}},a=t?new e.ShaderMaterial({vertexShader:p,fragmentShader:D,side:e.BackSide,uniforms:{...i,tSky:{value:t.texture},uTurn:{value:t.turn}}}):new e.ShaderMaterial({vertexShader:p,fragmentShader:b,side:e.BackSide,uniforms:{...i,uZenith:{value:new e.Color(...n.zenith)},uGlow:{value:new e.Color(...n.glow)}}});return r.add(new e.Mesh(new e.SphereGeometry(80,48,24),a)),r}const y=new Map([["road",{draw:n=>S(DAWN,g,n.road??null),blur:.01}],["showroom",{draw:()=>w(l*d,h.showroom),blur:.02}],["studio-white",{draw:()=>w(l*d,h.white),blur:.02}],["workshop",{draw:()=>w(l*d,h.workshop),blur:.02}],["night",{draw:()=>w(l*d,h.night),blur:.02}],["dusk",{draw:()=>S(DUSK,z),blur:.01}]]);export function drawEnvironments(n,o={},t=[...y.keys()]){const r=new e.PMREMGenerator(n),i=new Map;for(const a of t){const f=y.get(a);f&&i.set(a,r.fromScene(f.draw(o),f.blur))}return r.dispose(),i}
