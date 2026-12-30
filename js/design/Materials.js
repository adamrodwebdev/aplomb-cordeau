/*! © 2026 AdamRodWebTech. All rights reserved. */
import*as a from"three";const M=`
vec3 aplombHash33(vec3 p) {
p = fract(p * vec3(443.897, 441.423, 437.195));
p += dot(p, p.yxz + 19.19);
return fract((p.xxy + p.yxx) * p.zyx);
}
float aplombHash13(vec3 p) {
p = fract(p * 0.3183099 + 0.1);
p *= 17.0;
return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float aplombNoise(vec3 x) {
vec3 i = floor(x);
vec3 f = fract(x);
f = f * f * (3.0 - 2.0 * f);
return mix(mix(mix(aplombHash13(i), aplombHash13(i + vec3(1, 0, 0)), f.x), mix(aplombHash13(i + vec3(0, 1, 0)), aplombHash13(i + vec3(1, 1, 0)), f.x), f.y),
mix(mix(aplombHash13(i + vec3(0, 0, 1)), aplombHash13(i + vec3(1, 0, 1)), f.x), mix(aplombHash13(i + vec3(0, 1, 1)), aplombHash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`,w=`
{ float footprint = length(fwidth(vMetric));
float seen = 1.0 - smoothstep(0.0013, 0.0055, footprint);
if (seen > 0.0) {
vec3 jitter = aplombHash33(floor(vMetric * 410.0)) * 2.0 - 1.0;
normal = normalize(normal + jitter * 0.022 * seen * uFlake);
} }
`,L=`
#ifdef USE_CLEARCOAT
{ vec3 p = vMetric * 11.8; vec3 g = vec3(aplombNoise(p), aplombNoise(p + 9.2), aplombNoise(p + 4.4)) - 0.5; clearcoatNormal = normalize(clearcoatNormal + g * 0.014); }
#endif
`,C=`
{
float r = length(vMetric.yz);
float a = atan(-vMetric.z, vMetric.y);
if (abs(vLocalNormal.x) < 0.5 && r > 0.38) {
float w = abs(vMetric.x);
float groove = max(1.0 - smoothstep(0.004, 0.007, abs(w - 0.035)), 1.0 - smoothstep(0.004, 0.007, abs(w - 0.088)));
float sipe = (1.0 - smoothstep(0.0015, 0.003, abs(fract(a * 11.0) - 0.5) * 0.11)) * step(0.1, w);
float cut = max(groove, sipe * 0.7);
diffuseColor.rgb *= 1.0 - 0.75 * cut;
roughnessFactor = mix(roughnessFactor, 0.95, cut);
}
}
`,q=`
{
float r = length(vMetric.yz);
float a = atan(vMetric.z, vMetric.y);
float ring = floor((r - 0.122) / 0.019);
float k = fract(a * 36.0 / 6.2831853 + ring * 0.33);
vec2 cell = vec2((k - 0.5) * r * 6.2831853 / 36.0, mod(r - 0.122, 0.019) - 0.0095);
float hole = (ring >= 0.0 && ring < 3.0) ? 1.0 - smoothstep(0.0032, 0.0045, length(cell)) : 0.0;
diffuseColor.rgb *= 1.0 - 0.9 * hole;
roughnessFactor = mix(roughnessFactor, 1.0, hole);
metalnessFactor = mix(metalnessFactor, 0.0, hole);
}
`,N=`
{
float across = dot(vMetric, uGrainAxis);
float along = length(vMetric - uGrainAxis * across);
float bend = sin(along * 22.0 + aplombNoise(vMetric * 4.0) * 3.0) * 0.004 * uFigure;
float bands = (across + bend + (aplombNoise(vMetric * 7.0) - 0.5) * 0.006) * mix(222.0, 300.0, uFigure);
float band = fract(bands);
float late = smoothstep(0.0, 0.06, band) * (1.0 - smoothstep(0.14, mix(0.3, 0.45, uFigure), band));
float pore = step(mix(0.94, 0.9, uFigure), aplombHash13(floor(vMetric * mix(1400.0, 900.0, uFigure))));
float seen = 1.0 - smoothstep(0.3, 0.7, fwidth(bands));
vec3 base = diffuseColor.rgb * (0.9 + 0.2 * aplombNoise(vMetric * 3.0));
vec3 grained = base * (1.0 - mix(0.38, 0.55, uFigure) * late) * (1.0 - mix(0.18, 0.35, uFigure) * pore);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(base * 0.93, grained, seen), uGrain);
}
`,$=`
vec2 aplombPlane(vec3 p, vec3 n) {
vec3 a = abs(n);
if (a.x >= a.y && a.x >= a.z) return p.zy;
if (a.y >= a.z) return p.xz;
return p.xy;
}
vec3 aplombBump(vec3 n, float h) {
vec3 dpdx = dFdx(-vViewPosition);
vec3 dpdy = dFdy(-vViewPosition);
vec3 r1 = cross(dpdy, n);
vec3 r2 = cross(n, dpdx);
float det = dot(dpdx, r1);
vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
return normalize(abs(det) * n - grad);
}
float aplombGrain(vec2 q) {
return aplombNoise(vec3(q * 1700.0, 0.0)) * 0.6 + aplombNoise(vec3(q * 4100.0, 7.0)) * 0.4;
}
`,O=`
if (uLeather > 0.001) {
vec2 q = aplombPlane(vMetric, vLocalNormal);
float grainSeen = 1.0 - smoothstep(0.4, 0.9, length(fwidth(q * 1700.0)));
vec2 d = vec2(q.x + q.y, q.x - q.y) * (0.70710678 / 0.0032);
float r = length(fract(d) - 0.5) * 0.0032;
float aa = length(fwidth(d)) * 0.0032;
float hole = 1.0 - smoothstep(0.0005 - aa, 0.0005 + aa, r);
float holeSeen = 1.0 - smoothstep(0.35, 0.7, length(fwidth(d)));
normal = aplombBump(normal, (aplombGrain(q) * 0.00004 * grainSeen - hole * 0.0003 * holeSeen) * uLeather);
diffuseColor.rgb *= 1.0 - uLeather * mix(0.06, 0.85 * hole, holeSeen);
}
`,R=`
if (uLeather > 0.001) {
vec2 q = aplombPlane(vMetric, vLocalNormal);
float grainSeen = 1.0 - smoothstep(0.4, 0.9, length(fwidth(q * 1700.0)));
vec3 s = vMetric * vec3(14.0, 170.0, 170.0);
float ridge = 1.0 - abs(2.0 * aplombNoise(s) - 1.0);
float zone = smoothstep(0.55, 0.85, aplombNoise(vMetric * vec3(5.0, 22.0, 22.0)));
float seen = 1.0 - smoothstep(0.5, 1.0, length(fwidth(s)));
float crease = pow(ridge, 10.0) * zone * 0.00012 * seen;
normal = aplombBump(normal, (aplombGrain(q) * 0.00004 * grainSeen + crease) * uLeather);
}
`,z=`
{
vec2 q = aplombPlane(vMetric, vLocalNormal);
float grain = aplombNoise(vec3(q * 1250.0, 3.0)) * 0.7 + aplombNoise(vec3(q * 5000.0, 9.0)) * 0.3;
normal = aplombBump(normal, grain * 0.00005 * (1.0 - smoothstep(0.4, 0.9, length(fwidth(q * 1250.0)))));
}
`,D=`
{
vec2 q = aplombPlane(vMetric, vLocalNormal);
float tuft = aplombNoise(vec3(q * 520.0, 5.0)) * 0.65 + aplombNoise(vec3(q * 1400.0, 11.0)) * 0.35;
float seen = 1.0 - smoothstep(0.35, 0.8, length(fwidth(q * 520.0)));
float clump = aplombNoise(vec3(q * 140.0, 23.0));
float clumpSeen = 1.0 - smoothstep(0.4, 0.9, length(fwidth(q * 140.0)));
normal = aplombBump(normal, tuft * 0.0004 * seen + clump * 0.0006 * clumpSeen);
float fleck = aplombNoise(vec3(q * 900.0, 17.0));
float drift = aplombNoise(vMetric * 9.0);
diffuseColor.rgb *= (0.93 + 0.14 * drift) * mix(1.0, 0.8 + 0.4 * fleck, seen) * mix(1.0, 0.86 + 0.28 * clump, clumpSeen);
}
`,k=`
{
float t = vMetric.x / 0.0024;
float fin = 0.5 + 0.5 * cos(6.2831853 * t);
float seen = 1.0 - smoothstep(0.3, 0.6, fwidth(t));
diffuseColor.rgb *= mix(0.55, 0.25 + 0.95 * fin, seen);
roughnessFactor = mix(roughnessFactor, mix(0.9, 0.5, fin), seen);
}
`,H=`
{
float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
totalEmissiveRadiance += uHeat * vec3(1.0, 0.42, 0.1) * (0.25 + 0.75 * rim * rim);
}
`,B=`
{
vec2 p = aplombPlane(vMetric, vLocalNormal);
vec2 q = vec2(p.x / 0.002, p.y / 0.0034641);
float d = min(length((fract(q) - 0.5) * vec2(1.0, 1.7320508)), length((fract(q + 0.5) - 0.5) * vec2(1.0, 1.7320508))) * 0.002;
float rad = 0.00055 - 0.0003 * clamp(length(p) / 0.062, 0.0, 1.0);
float aa = length(fwidth(q)) * 0.002;
float hole = 1.0 - smoothstep(rad - aa, rad + aa, d);
float open = mix(0.18, hole, 1.0 - smoothstep(0.35, 0.7, length(fwidth(q))));
diffuseColor.rgb *= 1.0 - 0.95 * open;
metalnessFactor = mix(metalnessFactor, 0.0, open);
roughnessFactor = mix(roughnessFactor, 1.0, open);
}
`,P=`
{
vec2 plane = aplombPlane(vMetric, vLocalNormal);
vec2 q = vec2(plane.x + plane.y, plane.x - plane.y) * 118.0;
vec2 cell = floor(q);
vec2 f = fract(q);
float over = step(mod(cell.x + cell.y, 4.0), 1.5);
float across = over > 0.5 ? f.x : f.y;
float tone = mix(0.68, 1.0, over) * (0.6 + 0.4 * sin(3.14159 * across));
float seen = 1.0 - smoothstep(0.35, 0.75, length(fwidth(q)));
diffuseColor.rgb *= mix(1.0, mix(0.84, 0.45 + 0.8 * tone, seen), uWeave);
roughnessFactor = mix(roughnessFactor, mix(roughnessFactor, roughnessFactor * (1.45 - 0.75 * tone), seen), uWeave);
}
`,V=`
{ vec2 suv = vec2(dot(vMetric - uScreenOrigin, uScreenU), dot(vMetric - uScreenOrigin, uScreenV)) + 0.5;
if (uScreenLevel > 0.0 && suv.x >= 0.0 && suv.x <= 1.0 && suv.y >= 0.0 && suv.y <= 1.0)
totalEmissiveRadiance += texture2D(uScreen, suv).rgb * uScreenLevel; }
`,I=`
float aplombFrit = 1.0 - smoothstep(uFrit.x, uFrit.x + uFrit.y, vEdge);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008, 0.008, 0.009), aplombFrit);
diffuseColor.a = mix(diffuseColor.a, 1.0, aplombFrit);
`,G=`
roughnessFactor = mix(roughnessFactor, 0.32, aplombFrit);
`,U=e=>`
float aplombAo = ${e?"mix(smoothstep(0.12, 0.6, vAo), 1.0, uAoLift)":"smoothstep(0.12, 0.6, vAo)"};
reflectedLight.indirectDiffuse *= aplombAo;
reflectedLight.indirectSpecular *= mix(1.0, aplombAo, 0.9);
reflectedLight.directDiffuse *= mix(1.0, aplombAo, 0.45);
#ifdef USE_CLEARCOAT
clearcoatSpecularIndirect *= mix(1.0, aplombAo, 0.9);
#endif
`;export function dress(e,{paint:o=!1,tread:r=!1,disc:c=!1,wood:l="",screen:n=null,frit:i=null,weave:u=!1,lift:f=null,upholstery:h=!1,crease:d=!1,pebble:v=!1,louvre:A=!1,perforation:x=!1,carpet:b=!1,heat:p=null,ao:F=!0}){const E=`aplomb7-${Object.entries({paint:o,tread:r,disc:c,wood:!!l,screen:!!n,frit:!!i,weave:u,lift:!!f,upholstery:h,crease:d,pebble:v,louvre:A,perforation:x,carpet:b,heat:!!p,ao:F}).filter(([,t])=>t).map(([t])=>t).join("-")}`,g=h||d,_=g||v||x||u||b;g&&(e.userData.leather={value:0}),u&&(e.userData.weave={value:0}),o&&(e.userData.flake={value:1}),l&&(e.userData.grain={value:1},e.userData.figure={value:0},e.userData.grainAxis={value:new a.Vector3(l==="x"?1:0,l==="y"?1:0,l==="z"?1:0)}),e.onBeforeCompile=t=>{t.vertexShader=t.vertexShader.replace("#include <common>",`#include <common>
attribute float aoVertex;
varying float vAo;
varying vec3 vMetric;
varying vec3 vLocalNormal;${i?`
attribute float aEdge;
varying float vEdge;`:""}`).replace("#include <begin_vertex>",`#include <begin_vertex>
vAo = aoVertex;
vMetric = position * length(modelMatrix[0].xyz);
vLocalNormal = normal;${i?`
vEdge = aEdge;`:""}`);let s=t.fragmentShader.replace("#include <common>",`#include <common>
varying float vAo;
varying vec3 vMetric;
varying vec3 vLocalNormal;
${o?"uniform float uFlake;":""}
${l?`uniform float uGrain;
uniform float uFigure;
uniform vec3 uGrainAxis;`:""}
${g?"uniform float uLeather;":""}
${n?`uniform sampler2D uScreen;
uniform vec3 uScreenOrigin;
uniform vec3 uScreenU;
uniform vec3 uScreenV;
uniform float uScreenLevel;`:""}
${i?`varying float vEdge;
uniform vec2 uFrit;`:""}
${u?"uniform float uWeave;":""}
${f?"uniform float uAoLift;":""}
${p?"uniform float uHeat;":""}
${M}
${_?$:""}`).replace("#include <aomap_fragment>",`#include <aomap_fragment>
${F?U(!!f):""}`);o&&(s=s.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
${w}`).replace("#include <clearcoat_normal_fragment_maps>",`#include <clearcoat_normal_fragment_maps>
${L}`)),l&&(s=s.replace("#include <color_fragment>",`#include <color_fragment>
${N}`)),u&&(s=s.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
${P}`)),A&&(s=s.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
${k}`)),x&&(s=s.replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
${B}`));const S=`${h?O:""}${d?R:""}${v?z:""}${b?D:""}`;S&&(s=s.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
${S}`)),n&&(s=s.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
${V}`)),p&&(s=s.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
${H}`)),i&&(s=s.replace("#include <color_fragment>",`#include <color_fragment>
${I}`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
${G}`)),(r||c)&&(s=s.replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
${r?C:q}`)),o&&(t.uniforms.uFlake=e.userData.flake),l&&(t.uniforms.uGrain=e.userData.grain,t.uniforms.uFigure=e.userData.figure,t.uniforms.uGrainAxis=e.userData.grainAxis),g&&(t.uniforms.uLeather=e.userData.leather),i&&(t.uniforms.uFrit={value:new a.Vector2(i.width,i.fade)}),u&&(t.uniforms.uWeave=e.userData.weave),f&&(t.uniforms.uAoLift=f),p&&(t.uniforms.uHeat=p),n&&(t.uniforms.uScreen=n.map,t.uniforms.uScreenOrigin=n.origin,t.uniforms.uScreenU=n.u,t.uniforms.uScreenV=n.v,t.uniforms.uScreenLevel=n.level),t.fragmentShader=s},e.customProgramCacheKey=()=>E,e.needsUpdate=!0}export function carryEdge(e){const o=e.geometry;if(o.getAttribute("aEdge"))return;const r=o.getAttribute("_edge");if(r){o.setAttribute("aEdge",r),o.deleteAttribute("_edge");return}const c=o.getAttribute("position").count;o.setAttribute("aEdge",new a.BufferAttribute(new Float32Array(c).fill(1),1))}export function carryOcclusion(e){const o=e.geometry;if(o.getAttribute("aoVertex"))return;const r=o.getAttribute("_ao");if(r){o.setAttribute("aoVertex",r),o.deleteAttribute("_ao");return}const c=o.getAttribute("position").count;o.setAttribute("aoVertex",new a.BufferAttribute(new Float32Array(c).fill(1),1))}const m=Object.freeze({metalness:0,roughness:.02,ior:1.5,envMapIntensity:1.6,color:0,transparent:!0,depthWrite:!1,blending:a.CustomBlending,blendEquation:a.AddEquation,blendSrc:a.OneFactor,blendDst:a.OneMinusSrcAlphaFactor,blendSrcAlpha:a.OneFactor,blendDstAlpha:a.OneMinusSrcAlphaFactor}),y=Object.freeze({sheenRoughness:.3});export const LOOKS=Object.freeze({"paint-Celadon":{set:{metalness:.55,roughness:.36,clearcoat:1,clearcoatRoughness:.025,envMapIntensity:1},paint:!0},"glass-clear":{replace:{...m,opacity:.2},frit:{width:.024,fade:.012}},"glass-door":{replace:{...m,opacity:.24},frit:{width:.005,fade:.004}},"glass-privacy-door":{replace:{...m,opacity:.8},frit:{width:.005,fade:.004}},"glass-privacy":{replace:{...m,opacity:.8},frit:{width:.024,fade:.012}},"glass-roof":{replace:{...m,opacity:.86},frit:{width:.03,fade:.012}},lens:{replace:{...m,ior:1.585,opacity:.08}},"lens-red":{replace:{metalness:0,roughness:.04,ior:1.585,color:3802376,transparent:!0,opacity:.78,envMapIntensity:1.4}},honeycomb:{set:{color:789775,roughness:.2,metalness:0},ao:!1},trim:{set:{color:1974048,roughness:.66,metalness:0}},tyre:{set:{color:2763306,roughness:.72,metalness:0},tread:!0},"tyre-letters":{set:{color:3158064,roughness:.5,metalness:0}},rim:{set:{color:13620183,roughness:.2,metalness:1}},"rim-machined":{set:{color:14738406,roughness:.14,metalness:1}},disc:{set:{color:8225158,roughness:.42,metalness:1},disc:!0},led:{emissive:6},"led-red":{emissive:2.4},"light-blade":{blade:1.6},wool:{set:{color:14341579,roughness:.95,sheen:.6,sheenRoughness:.4,sheenColor:15855078},upholstery:!0},"seat-bolster":{set:{color:12959668,roughness:.92,sheen:.5,sheenColor:14867924,sheenRoughness:.3},crease:!0},"vinyl-soft":{set:{color:4670271,roughness:.62,metalness:0,sheen:.15,sheenRoughness:.5,sheenColor:6972767},pebble:!0},"ash-door":{set:{color:13350550,roughness:.46,metalness:0},wood:"y",weave:!0},"vent-louvre":{set:{color:1710619,roughness:.7,metalness:0},louvre:!0},speaker:{set:{color:4079424,roughness:.45,metalness:1},perforation:!0},"alu-anodised":{set:{color:12896202,roughness:.38,metalness:1}},"alu-knurled":{set:{color:14277855,roughness:.38,metalness:1}},"key-gloss":{set:{color:657931,roughness:.06,metalness:0,clearcoat:1,clearcoatRoughness:.03}},"rubber-pad":{set:{color:1315860,roughness:.92,metalness:0}},"thread-seam":{set:{transparent:!1,roughness:.6}},"microfibre-pearl":{set:{color:12959668,roughness:.92,sheen:.5,sheenColor:14867924,...y}},microfibre:{set:{color:4670271,roughness:.94,sheen:.4,sheenColor:9275263,...y}},"microfibre-perf":{set:{color:4341306,roughness:.94,sheen:.4,sheenColor:9275263,...y}},"trim-pearl":{set:{color:12038308,roughness:.6,metalness:0}},"trim-dark":{set:{color:2894376,roughness:.62,metalness:0}},carpet:{set:{color:3881013,roughness:1,sheen:.5,sheenRoughness:.5,sheenColor:7038560},carpet:!0},"carpet-mat":{set:{color:4999236,roughness:1,sheen:.5,sheenRoughness:.5,sheenColor:8025454},carpet:!0},"ash-dash":{set:{color:13350550,roughness:.46,metalness:0},wood:"y",weave:!0},"ash-bridge":{set:{color:13350550,roughness:.46,metalness:0},wood:"x",weave:!0},"alu-brushed":{set:{color:13883096,roughness:.3,metalness:1}},"alu-brushed-y":{set:{color:13883096,roughness:.3,metalness:1}},"vent-slots":{set:{color:855310,roughness:.7,metalness:0}},thread:{set:{transparent:!1,roughness:.6}},"display-driver":{set:{emissive:0,roughness:.34,clearcoat:0,envMapIntensity:.15,specularIntensity:.35},screen:"driver"},"display-centre":{set:{emissive:0,roughness:.34,clearcoat:0,envMapIntensity:.15,specularIntensity:.35},screen:"centre"},"display-wide":{set:{emissive:0,roughness:.34,clearcoat:0,envMapIntensity:.15,specularIntensity:.35},screen:"wide"},"alu-cast":{set:{color:12567237,roughness:.55,metalness:1}},"alu-machined":{set:{color:14672613,roughness:.3,metalness:1}},"wrinkle-black":{set:{color:1315862,roughness:.78,metalness:0}},"engine-cover":{set:{color:13214554,roughness:.3,metalness:1},weave:!0},"steel-forged":{set:{color:12895945,roughness:.32,metalness:1}},"iron-cast":{set:{color:7236199,roughness:.62,metalness:1},heat:!0},"steel-heat":{set:{color:11904660,roughness:.4,metalness:1},heat:!0},piston:{set:{color:14737890,roughness:.3,metalness:1}},hose:{set:{color:1842206,roughness:.62,metalness:0}},"hv-orange":{set:{color:15233050,roughness:.45,metalness:0}},felt:{set:{color:2302757,roughness:.95,metalness:0}},reservoir:{set:{color:14999766,roughness:.45,metalness:0}},"exhaust-tip":{set:{color:14738149,roughness:.28,metalness:1}},headliner:{set:{roughness:.9,sheen:.5,sheenRoughness:.5}}}),BAKED="\xB7baked";export function lookOf(e){const o=typeof e=="string"&&e.endsWith(BAKED),r=o?e.slice(0,-BAKED.length):e;return{look:r&&Object.hasOwn(LOOKS,r)?LOOKS[r]:void 0,baked:o}}
