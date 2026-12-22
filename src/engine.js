import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export { T }
export const v = (...p) => new T.Vector3(...p),
  world = new T.Scene(),
  hero = new T.Group(),
  sceneFX = new T.Scene()
export const PI = Math.PI,
  half = PI / 2,
  clamp = T.MathUtils.clamp,
  mix = T.MathUtils.lerp
world.add(hero)
export const camera = new T.PerspectiveCamera(49, 1, 0.045, 55)
const canvas = typeof document === 'undefined' ? null : document.getElementById('game')
export const renderer =
  canvas &&
  new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
if (renderer) renderer.autoClear = false
let seed = 25973
export function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
export function group(parent, x = 0, y = 0, z = 0) {
  let g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function paint(w, h, fn) {
  if (!canvas) return new T.Texture()
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  fn(c.getContext('2d'), w, h)
  let t = new T.CanvasTexture(c)
  t.anisotropy = 4
  return t
}
const maps = {
  white: paint(2, 2, (c) => {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 2, 2)
  }),
}
const loader = new T.TextureLoader()
export const ready = Promise.all(
  Object.entries(IMAGES).map(
    ([id, data]) =>
      new Promise((resolve) => {
        const t = (maps[id] = loader.load(data, resolve))
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = 4
      }),
  ),
)
const shadowSize = 1536
const shadowMap = new T.WebGLRenderTarget(shadowSize, shadowSize)
shadowMap.depthTexture = new T.DepthTexture(shadowSize, shadowSize, T.UnsignedIntType)
const sun = new T.OrthographicCamera()
const depth = new T.MeshDepthMaterial({ side: T.DoubleSide })
const uniforms = {
  shadowTex: { value: shadowMap.depthTexture },
  sm: { value: new T.Matrix4() },
  sunDir: { value: v() },
  soft: { value: new T.Vector2() },
  outside: { value: 0 },
  lamps: { value: [v(), v(), v(), v()] },
  normalTex: { value: null },
  burst: { value: 0 },
  muzzle: { value: v() },
}
export function flash(x, point) {
  uniforms.burst.value = x
  uniforms.muzzle.value.copy(point)
}
// The light belongs to the place. `at` is the centre of the area that gets
// shadows, `from` is where the sun stands.
export function setLight({ from, at, size, near, far, soft, bias, lamps, view = 55 }) {
  Object.assign(sun, { left: -size[0], right: size[0], top: size[1], bottom: -size[1], near, far })
  sun.position.copy(from)
  sun.lookAt(at)
  sun.updateProjectionMatrix()
  sun.updateMatrixWorld()
  uniforms.sm.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse)
  uniforms.sunDir.value.subVectors(from, at).normalize()
  uniforms.soft.value.set(soft, bias)
  // Under the open sky the shader follows the low sun instead of the windows.
  uniforms.outside.value = lamps ? 1 : 0
  if (lamps) uniforms.lamps.value = lamps
  camera.far = view
}
const vertexShader = `
varying vec3 P,N;
varying vec2 U;
uniform vec2 reps;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 P=p.xyz;
 N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
 U=uv*reps;
 gl_Position=projectionMatrix*viewMatrix*p;
}
`
const skyCode = `
vec3 sky(vec3 d){
 float h=max(d.y,0.);
 float s=max(dot(d,sunDir),0.);
 float side=dot(normalize(d.xz+1e-4),normalize(sunDir.xz))*.5+.5;
 vec3 c=mix(mix(vec3(.60,.55,.60),vec3(.90,.66,.46),side),vec3(.48,.55,.67),smoothstep(0.,.30,h));
 c=mix(c,vec3(.22,.34,.52),smoothstep(.16,.85,h));
 c*=.80+.24*side;
 return c+vec3(1.,.56,.22)*(pow(s,5.)*.20+pow(s,40.)*.34);
}
`
const fragmentShader = `
varying vec3 P,N;
varying vec2 U;
uniform sampler2D tex,shadowTex,normalTex;
uniform mat4 sm;
uniform vec3 tint,muzzle,sunDir;
uniform vec2 soft;
uniform float polish,mode,burst,noiseAmount,strength,outside;
uniform vec3 lamps[4];
float sat(float a){return clamp(a,0.,1.);}
float square(float a){return a*a;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float shadow(vec3 pos){
 vec3 pr=(sm*vec4(pos,1.)).xyz*.5+.5;
 if(max(abs(pr.x-.5),abs(pr.y-.5))>.495)return 1.;
 float oc=0.;
 for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)
 oc+=step(pr.z-soft.y,texture2D(shadowTex,pr.xy+vec2(float(a),float(b))*soft.x).r);
 return oc/9.;
}
vec3 lamp(vec3 lp, vec3 n,vec3 eye,float gloss){
 vec3 d=lp-P; float r=dot(d,d);d=normalize(d);
 float diffuse=.17+.83*max(dot(n,d),0.);
 float spec=pow(sat(dot(n,normalize(eye+d))),19.)*gloss*1.2;
 return vec3(diffuse/(1.+r*.42),spec/(1.+r*.09),0.);
}
${skyCode}
// Late afternoon in the open: low warm sun, blue light from above.
vec3 evening(vec3 color,vec3 n,vec3 eye,float dist,float spec){
 float figure=mode==2.||mode==3.?1.:0.;
 float lit=1.;
 vec3 low=normalize(vec3(sunDir.x,.1,sunDir.z));
 vec3 light,gloss=vec3(0.);
 if(mode==5.)light=vec3(1.);
 else {
  // A figure would shade itself in patches. It looks for shade further out.
  lit=shadow(P+n*.07+sunDir*figure*.42);
  float toward=dot(n,low)*.5+.5;
  vec3 ambient=mix(vec3(.25,.215,.20),vec3(.43,.47,.57),n.y*.5+.5)+vec3(.23,.13,.06)*toward*toward;
  ambient*=mix(.62+.38*smoothstep(0.,1.2,P.y+n.y),.82+.18*smoothstep(0.,.6,P.y),figure);
  light=ambient+vec3(1.46,.90,.50)*max(dot(n,sunDir),0.)*lit;
  float edge=pow(1.-sat(dot(eye,n)),3.);
  gloss=vec3(1.,.70,.42)*pow(sat(dot(n,normalize(sunDir+eye))),22.)*spec*lit*1.1;
  gloss+=vec3(1.,.62,.32)*edge*toward*lit*(.10+.22*figure);
  vec3 near=vec3(0.);
  for(int i=0;i<4;i++)near+=lamp(lamps[i],n,eye,spec);
  light+=near.x*vec3(1.,.60,.29)*1.5;
  gloss+=near.y*vec3(1.,.60,.29)*.5;
  if(mode==1.)gloss+=sky(reflect(-eye,n))*spec*(.10+.95*edge);
  vec3 ff=lamp(muzzle,n,eye,spec);
  light+=burst*(ff.x*3.+ff.y)*vec3(1.,.53,.23);
 }
 vec3 col=color*light+gloss;
 float far=dist*.0035+dist*dist*.00017;
 return mix(col,sky(normalize(vec3(-eye.x,.035,-eye.z))),1.-exp(-far));
}
void main(){
 vec4 al=texture2D(tex,U);
#ifdef CUTOUT
 if(al.a<.23)discard;
#endif
 vec3 eye=normalize(cameraPosition-P);
 float dist=distance(cameraPosition,P);
 vec3 n=normalize(N);
 vec3 color=al.rgb*tint*strength;
 float spec=polish;
 vec3 ice=vec3(.70,.90,1.);
 vec3 amber=vec3(1.,.53,.23);
 vec3 col;
 float fleck=hash(gl_FragCoord.xy)-.5;
 if(mode==1.){
  vec3 detail=texture2D(normalTex,U).rgb*2.-1.;
  n=normalize(n+.32*detail.xzy);
  spec*=.25+sat((.25-al.g)*7.);
  color=mix(color,vec3(.29,.32,.33),.18);
 }
 if(outside>.5)col=evening(color,n,eye,dist,spec);
 else if(mode==2.||mode==3.){
  float isHuman=mode==2.?1.:0.;
  float rim=pow(1.-sat(dot(eye,n)),3.);
  float side=sat(dot(n,normalize(vec3(-1.,.95,-.55))));
  float edge=sat(dot(n,normalize(vec3(.84,.6,-.57))));
  vec3 light=vec3(.43,.47,.50)+ice*(side*.90)+amber*edge*.82+vec3(.26,.24,.21)*max(0.,n.y);
  vec3 rimLight=ice*(side*.57)+amber*(edge*.52);
  float glint=pow(sat(dot(n,normalize(vec3(-.69,.58,.4)))),22.)+pow(sat(dot(n,normalize(vec3(.91,.37,.25)))),42.);
  col=color*light+rimLight*(.10+rim*.75)*(.44+spec)+spec*glint*ice*.55;
  col+=burst*amber*(.16+.5*max(0.,dot(n,normalize(muzzle-P))));
  col*=.78+.25*smoothstep(-.48,-.05,P.y);
 } else {
  float low=smoothstep(.0,1.1,P.y);
  float ao=.60+.40*low;
  float wallDist=min(8.-abs(P.x),P.z+10.);
  ao*=.54+.46*smoothstep(.0,1.25,wallDist);
  float sky=shadow(P+n*.012);
  float direct=max(0.,dot(n,sunDir))*sky;
  float mid=exp(-.036*P.x*P.x-.033*square(P.z+1.));
  float strip=smoothstep(.08,.24,abs(sin((P.z-P.x*.52+P.y*.04-1.)*.93)));
  float sunshine=mid*.44+(.17+.74*strip)*smoothstep(-9.,-2.,P.z-P.x*.44)*(1.-smoothstep(2.,7.,P.z-P.x*.44));
  float skySide=max(0.,dot(n,normalize(vec3(-.94,.46,-.2))));
  vec3 ambient=vec3(.27,.32,.38)*(.86+.36*n.y)+vec3(.14,.16,.19)*mid;
  ambient+=ice*skySide*(.18+.36*mid);
  vec3 lights=ambient*ao+vec3(.82,.91,.94)*direct*sunshine*.94;
  vec3 lightspec=vec3(0.);
  vec3 w1=lamp(vec3(5.,3.3,-8.7),n,eye,spec)+lamp(vec3(6.8,3.,-.8),n,eye,spec)+lamp(vec3(-5.6,3.3,-6.2),n,eye,spec);
  vec3 w2=lamp(vec3(-2.4,3.7,-8.7),n,eye,spec)+lamp(vec3(-5.2,3.,1.),n,eye,spec);
  lights+=(w1.x*vec3(1.,.54,.24)*2.4+w2.x*ice*1.7)*ao;
  lightspec+=w1.y*amber*.8+w2.y*ice*.5;
  lightspec+=spec*ice*(pow(sat(dot(n,normalize(sunDir+eye))),21.)*.43*sky+.03);
  if(mode==1.){
    float reflected=.25+.75*sat(1.-eye.y);
    float stripe=exp(-.29*square(P.x+3.+P.z*.42));
    float glow=exp(-.75*square(P.x-3.+P.z*.22));
    lightspec+=reflected*spec*(ice*(.09+.46*stripe)+amber*glow*.34)*(.45+.55*sky);
    lightspec*=smoothstep(0.,2.,wallDist);
  }
  if(mode==4.){
    float sheen=pow(1.-sat(dot(n,eye)),2.);
    lights+=vec3(.24,.20,.17);
    lightspec+=ice*sheen*(.04+.25*skySide)+amber*pow(max(0.,n.x),4.)*.13;
  }
  vec3 ff=lamp(muzzle,n,eye,spec);
  lights+=burst*(ff.x*3.+ff.y)*amber;
  col=color*lights+lightspec;
  if (mode<4.) col*=.76+.20*mid;
  if(mode==5.)col=color;
  float haze=1.-exp(-.021*max(0.,dist-2.));
  vec3 fog=mix(vec3(.22,.32,.39),vec3(.39,.37,.33),smoothstep(-4.,6.,P.x));
  col=mix(col,fog,haze);
 }
 col=col*(1.082-.18*smoothstep(.72,1.5,col))-.018;
 gl_FragColor=vec4(col+fleck*noiseAmount,al.a);
}
`
// Sky for an open place. It is drawn last, where nothing else was.
export function dome(g) {
  const m = new T.ShaderMaterial({
    uniforms: { sunDir: uniforms.sunDir },
    vertexShader: `
varying vec3 D;
void main(){
 D=position;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*60.,1.);
}
`,
    fragmentShader: `
varying vec3 D;
uniform vec3 sunDir;
${skyCode}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
 vec3 d=normalize(D);
 vec3 c=sky(d);
 float h=max(d.y,0.);
 float s=max(dot(d,sunDir),0.);
 // Long thin clouds, lit from below on the side of the sun.
 vec2 q=d.xz/(h+.16)*vec2(.9,2.3);
 float cloud=noise(q)*.54+noise(q*2.3+3.1)*.28+noise(q*5.1+7.7)*.18;
 cloud=smoothstep(.47,.80,cloud)*smoothstep(.015,.16,h);
 c=mix(c,mix(vec3(.47,.46,.55),vec3(1.02,.72,.50),.25+.75*pow(s,1.6)),cloud*.62);
 c+=vec3(1.,.80,.52)*smoothstep(.9986,.9994,s)*(1.-.7*cloud);
 gl_FragColor=vec4(c+(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.012,1.);
}
`,
    side: T.BackSide,
    depthWrite: false,
  })
  const o = mesh(g, new T.SphereGeometry(1, 24, 16), m)
  o.frustumCulled = false
  o.renderOrder = 5
  return o
}
const mats = new Map()
export function mat(color, map = 'white', s = 1, mode = 0, polish = 0.16, repeat = 1, yy = repeat) {
  let id = [color, map.uuid || map, s, mode, polish, repeat, yy].join()
  if (mats.has(id)) return mats.get(id)
  let c = new T.Color(color).convertLinearToSRGB()
  let material = new T.ShaderMaterial({
    uniforms: {
      ...uniforms,
      normalTex: { value: maps.normal },
      tint: { value: c },
      tex: { value: maps[map] || map },
      strength: { value: s },
      mode: { value: mode },
      polish: { value: polish },
      noiseAmount: { value: mode == 2 ? 0.045 : 0.022 },
      reps: { value: new T.Vector2(repeat, yy) },
    },
    vertexShader,
    fragmentShader,
    // Only the painted signs and marks have holes. A shader that can discard
    // makes the video card paint what is hidden behind other things.
    defines: typeof map === 'string' ? {} : { CUTOUT: 1 },
  })
  material.userData.surface = typeof map === 'string' ? map : 'decal'
  mats.set(id, material)
  return material
}
export function mesh(g, geo, m, x = 0, y = 0, z = 0) {
  let obj = new T.Mesh(geo, typeof m === 'object' ? m : mat(m))
  obj.position.set(x, y, z)
  g.add(obj)
  return obj
}
export function box(g, m, x, y, z, w, h, d, r = 0) {
  return mesh(g, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
}
export function cyl(g, m, x, y, z, r, h, rb = r, seg = 20) {
  return mesh(g, new T.CylinderGeometry(r, rb, h, seg), m, x, y, z)
}
export function sphere(g, m, x, y, z, w, h = w, d = w, n = 20) {
  let a = mesh(g, new T.SphereGeometry(1, n, Math.ceil(n * 0.7)), m, x, y, z)
  a.scale.set(w, h, d)
  return a
}
export function plane(g, m, x, y, z, w, h) {
  return mesh(g, new T.PlaneGeometry(w, h), m, x, y, z)
}
export function line(g, m, points, r = 0.01, segments = 12, closed = false, n = 7) {
  let path = new T.CatmullRomCurve3(
    points.map((p) => (Array.isArray(p) ? v(...p) : p)),
    closed,
  )
  return mesh(g, new T.TubeGeometry(path, segments, r, n, closed), m)
}
// Cross sections define tapered body parts, cloth seams and hard shells.
export function loft(g, m, rings, n = 32, power = 1, wave = null) {
  const pos = [],
    uv = [],
    idx = []
  for (let i = 0; i < rings.length; i++) {
    let [y, xr, zr, z = 0, x = 0] = rings[i]
    for (let j = 0; j <= n; j++) {
      const a = (2 * PI * j) / n,
        f = (k) => Math.sign(k) * Math.pow(Math.abs(k), power)
      let pt = [x + f(Math.sin(a)) * xr, y, z - f(Math.cos(a)) * zr]
      if (wave) pt = wave(pt, a, i)
      pos.push(...pt)
      uv.push(j / n, i / (rings.length - 1))
      if (i && j) {
        let k = i * (n + 1) + j
        idx.push(k - n - 2, k - 1, k, k, k - n - 1, k - n - 2)
      }
    }
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(g, geo, m)
}
// A shot only looks at the pieces of a large mesh that lie on its way. The
// parts were merged in order, so neighbouring triangles are close together.
const PIECE = 64 * 3
function sliced(o) {
  const geo = o.geometry,
    at = geo.attributes.position
  if (at.count < PIECE * 3) return
  let pieces = null
  const inverse = new T.Matrix4(),
    ray = new T.Ray(),
    p = v()
  o.raycast = function (caster, hits) {
    if (!pieces) {
      pieces = []
      for (let start = 0; start < at.count; start += PIECE) {
        const area = new T.Box3()
        for (let i = start; i < Math.min(at.count, start + PIECE); i++)
          area.expandByPoint(p.fromBufferAttribute(at, i))
        pieces.push({ start, area: area.expandByScalar(0.001) })
      }
    }
    ray.copy(caster.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert())
    for (const { start, area } of pieces) {
      if (!area.containsPoint(ray.origin)) {
        if (!ray.intersectBox(area, p)) continue
        if (p.applyMatrix4(this.matrixWorld).distanceTo(caster.ray.origin) > caster.far) continue
      }
      geo.setDrawRange(start, PIECE)
      T.Mesh.prototype.raycast.call(this, caster, hits)
    }
    geo.setDrawRange(0, Infinity)
  }
}
export function batch(g) {
  g.updateWorldMatrix(true, true)
  const base = g.matrixWorld.clone().invert(),
    buckets = new Map()
  g.traverse((o) => {
    if (o.isMesh) {
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(base, o.matrixWorld))
      if (!buckets.has(o.material)) buckets.set(o.material, [])
      buckets.get(o.material).push(geo)
    }
  })
  g.clear()
  for (const [m, list] of buckets) sliced(mesh(g, mergeGeometries(list), m))
  g.userData.batched = true
  return g
}
export function render(shadow = true) {
  if (shadow) {
    world.overrideMaterial = depth
    sun.layers.set(1)
    renderer.setRenderTarget(shadowMap)
    renderer.clear()
    renderer.render(world, sun)
    world.overrideMaterial = null
    renderer.setRenderTarget(null)
  }
  renderer.setClearColor(0x4c5c65)
  renderer.clear()
  renderer.render(world, camera)
  renderer.render(sceneFX, camera)
}
export function cast(g) {
  // Shadows have no materials. One plain copy of a batched piece, which only
  // the sun sees, saves drawing it again for each material.
  if (g.userData.batched && g.children.length > 1) {
    const solids = g.children.map((o) =>
      new T.BufferGeometry().setAttribute('position', o.geometry.attributes.position),
    )
    mesh(g, mergeGeometries(solids), depth).layers.set(1)
    return g
  }
  g.traverse((o) => o.layers.enable(1))
  return g
}
export const gradient = paint(128, 128, (c) => {
  let a = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let [n, b] of [
    [0, 1],
    [0.24, 0.7],
    [0.52, 0.25],
    [0.8, 0.05],
    [1, 0],
  ])
    a.addColorStop(n, 'rgba(255,255,255,' + b + ')')
  c.fillStyle = a
  c.fillRect(0, 0, 128, 128)
})
export function shadow(x, z, w, d, alpha = 0.85) {
  const m = new T.MeshBasicMaterial({
    map: gradient,
    color: 0x010509,
    transparent: true,
    opacity: alpha,
    depthWrite: false,
  })
  let o = plane(sceneFX, m, x, 0.009, z, w, d)
  o.rotation.x = -half
  o.renderOrder = -2
  return o
}
export function halo(x, y, z, w, h, color, opacity = 1, g = sceneFX) {
  let o = new T.Sprite(
    new T.SpriteMaterial({
      map: gradient,
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity,
    }),
  )
  o.scale.set(w, h, 1)
  o.position.set(x, y, z)
  g.add(o)
  return o
}
