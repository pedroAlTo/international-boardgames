import * as T from './three.module.js'

// Unidades locales del meeple. El borde del sombrero sigue la curvatura
// de la cabeza aunque el sombrero esté ladeado.
const HEAD = 1.755
const TAU = 2 * Math.PI
const v = (x, y, z) => new T.Vector3(x, y, z)
const enamel = (color, roughness = .5, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
const brass = () => enamel(0xffc15b, .27, .48)

// Trama de hilos muy fina. La semilla fija evita que cambie al volver a entrar.
function cloth(color, paper = false) {
  const size = 128
  const rgba = new Uint8Array(size * size * 4)
  let seed = 907
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const weave = ((i & 3) === 0 || (i >> 7 & 3) === 0) ? 18 : 0
    const grain = 255 - (weave + 60 * seed / 4294967296) * (paper ? .56 : 1)
    rgba.set([grain, grain, grain, 255], i * 4)
  }
  const map = new T.DataTexture(rgba, size, size)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.wrapS = map.wrapT = T.RepeatWrapping
  if (!paper) map.repeat.x = 3
  map.needsUpdate = true
  const mat = enamel(color, paper ? .72 : .85)
  mat.map = mat.bumpMap = map
  mat.bumpScale = .0018
  return mat
}

function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function hat(root, angle, height = .34) {
  const group = new T.Group()
  group.position.set(-Math.sin(angle) * height, HEAD + Math.cos(angle) * height, 0)
  group.rotation.z = angle
  root.add(group)
  return group
}

function ball(group, mat, radius, x, y, z) {
  const small = radius < .05
  return add(group, new T.SphereGeometry(radius, small ? 10 : 16, small ? 7 : 10), mat, x, y, z)
}

function cord(group, mat, r, points, steps = 18) {
  const path = new T.CatmullRomCurve3(points.map(p => v(...p)))
  return add(group, new T.TubeGeometry(path, steps, r, 7, false), mat)
}

function relief(group, mat, shape, x, y, z, depth = .012, bevel = .003) {
  return add(group, new T.ExtrudeGeometry(shape, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8
  }), mat, x, y, z)
}

function star(group, mat, radius, x, y, z) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? .46 * radius : radius
    const a = i * TAU / 10
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
  }
  shape.closePath()
  return relief(group, mat, shape, x, y, z, .009, .002)
}

// Perfil de revolución con sección elíptica. Cada anillo puede desplazar
// e inclinar su eje para hacer pliegues, puntas curvas y alas onduladas.
function lathe(group, mat, profile, depth = .94, wave = 0) {
  const count = 48
  const positions = [], uv = [], index = []
  for (let j = 0; j < profile.length; j++) {
    const [y, radius, dx = 0, turn = 0] = profile[j]
    for (let i = 0; i <= count; i++) {
      const a = i * TAU / count
      const x = radius * Math.sin(a)
      const ripple = wave * Math.sin(2 * a + .6) * (radius / .72) ** 3
      positions.push(dx + x * Math.cos(turn), y + x * Math.sin(turn) + ripple,
        depth * radius * Math.cos(a))
      uv.push(i / count, j / (profile.length - 1))
      if (j && i) {
        const k = j * (count + 1) + i, a0 = k - count - 2
        index.push(a0, a0 + 1, k - 1, a0 + 1, k, k - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const normals = geo.attributes.normal
  for (let k = 0; k < normals.count; k += count + 1) {
    const n = v().fromBufferAttribute(normals, k)
      .add(v().fromBufferAttribute(normals, k + count)).normalize()
    normals.setXYZ(k, n.x, n.y, n.z)
    normals.setXYZ(k + count, n.x, n.y, n.z)
  }
  return add(group, geo, mat)
}

function brim(group, fabric, size, wave = 0) {
  lathe(group, fabric, [
    [-.026, .001], [-.026, .48], [-.014, size - .06], [0, size - .012],
    [.013, size], [.032, size], [.044, size - .014], [.041, size - .055],
    [.033, .45], [.033, .001]
  ], .89, wave)
}

function galera(root) {
  const black = cloth(0x282337), velvet = cloth(0xe01d49), gold = brass()
  const g = hat(root, .26)
  brim(g, black, .675, .015)
  lathe(g, black, [
    [0, .51], [.18, .484], [.38, .492], [.58, .522], [.635, .525],
    [.654, .51], [.66, .486], [.66, .001]
  ])
  lathe(g, velvet, [[.043, .506], [.05, .518], [.075, .52], [.17, .504],
    [.19, .496], [.197, .48]])
  lathe(g, enamel(0xff4865), [[.154, .506], [.168, .507], [.174, .499]])
  star(g, gold, .062, .228, .116, .431).rotation.y = .47
}

let whiskerModel
export function whiskers() {
  if (whiskerModel) return whiskerModel.clone()
  const root = new T.Group()
  const moustache = new T.Shape()
  moustache.moveTo(0, .01)
  moustache.bezierCurveTo(.074, .1, .143, -.073, .237, -.012)
  moustache.bezierCurveTo(.273, .011, .248, .05, .212, .029)
  moustache.bezierCurveTo(.229, .08, .307, .06, .287, .004)
  moustache.bezierCurveTo(.256, -.089, .09, -.073, 0, -.006)
  moustache.closePath()
  const ink = enamel(0x1e1622, .8)
  for (const sign of [-1, 1]) {
    const geo = relief(root, ink, moustache, 0, 1.663, .349)
    // Giro, en vez de escala negativa, para conservar el sentido de las caras.
    if (sign < 0) { geo.rotation.y = Math.PI; geo.position.z += .012 }
  }
  whiskerModel = combine(root)
  whiskerModel.children[0].castShadow = true
  return whiskerModel.clone()
}

function gafas(root) {
  const gold = brass(), glint = enamel(0xfffadb, .26)
  glint.emissive.setHex(0x553618)
  for (const side of [-1, 1]) {
    const x = .185 * side
    add(root, new T.TorusGeometry(.154, .0165, 9, 40), gold, x, 1.81, .398)
    add(root, new T.TorusGeometry(.132, .0075, 6, 12, .54), glint,
      x, 1.81, .401).rotation.z = 1.98
    cord(root, gold, .014, [[side * .338, 1.825, .398], [side * .457, 1.824, .376],
      [side * .498, 1.817, .285], [side * .5, 1.795, -.13], [side * .499, 1.756, -.228]])
    ball(root, gold, .025, side * .373, 1.826, .397)
  }
  cord(root, gold, .015, [[-.038, 1.83, .398], [0, 1.848, .408], [.038, 1.83, .398]], 8)
}

function corona(root) {
  const g = hat(root, -.23, .35)
  const paper = cloth(0xffefce, true), fold = cloth(0xeac292, true)
  paper.side = fold.side = T.DoubleSide
  // Papel doblado en octógono abierto, con una pestaña en relieve alrededor.
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8, side = Math.PI / 8
    const point = (angle, y, scale = 1) =>
      [.56 * Math.sin(angle) * scale, y, .46 * Math.cos(angle) * scale]
    const base = [
      ...point(a - side, 0), ...point(a + side, 0),
      ...point(a + side, .12, 1.028), ...point(a - side, .12, 1.028),
      ...point(a, i % 2 ? .32 : .406, 1.048)
    ]
    const panel = new T.BufferGeometry()
    panel.setAttribute('position', new T.Float32BufferAttribute(base, 3))
    panel.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, .3, 0, .3, .5, 1], 2))
    panel.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4])
    panel.computeVertexNormals()
    add(g, panel, i % 2 ? fold : paper)
    cord(g, paper, .018, [point(a - side, .019, 1.01),
      point(a + side, .019, 1.01)], 2)
  }
  star(g, enamel(0xea341c), .105, 0, .164, .464).rotation.x = .15
}

function aventura(root) {
  const g = hat(root, .135, .331)
  const felt = cloth(0xc38342), leather = cloth(0x643423), gold = brass()
  brim(g, felt, .733, .053)
  lathe(g, felt, [[0, .527], [.12, .515], [.324, .475], [.447, .458],
    [.489, .428], [.494, .381], [.457, .306], [.447, .235], [.452, .001]], .93, .045)
  lathe(g, leather, [[.04, .495], [.053, .536], [.187, .51], [.199, .495]], .94)
  const thread = enamel(0xffce81)
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32
    const stitch = t => [.533 * Math.sin(t), .08, .502 * Math.cos(t)]
    cord(g, thread, .005, [stitch(a), stitch(a + .11)], 2)
  }
  const pin = ball(g, gold, .056, .325, .121, .385)
  pin.scale.z = .5
  pin.rotation.y = .7
  const feather = new T.Shape()
  feather.moveTo(0, 0)
  feather.bezierCurveTo(-.07, .16, -.01, .254, .022, .31)
  feather.lineTo(.027, .266)
  feather.bezierCurveTo(.04, .39, .186, .541, .259, .573)
  feather.bezierCurveTo(.305, .387, .24, .278, .161, .239)
  feather.lineTo(.211, .244)
  feather.lineTo(.144, .17)
  feather.lineTo(.176, .178)
  feather.quadraticCurveTo(.119, .061, 0, 0)
  relief(g, enamel(0x00b8a6), feather, .406, .148, .235, .011)
  cord(g, gold, .008, [[.388, .132, .255], [.472, .315, .255],
    [.538, .494, .255], [.65, .704, .255]])
}

function fiesta(root) {
  const g = hat(root, -.19)
  const cherry = cloth(0xf82e75), cream = cloth(0xfff3cf)
  const yellow = enamel(0xffb019), blue = enamel(0x20cfc2)
  const radius = y => .516 - y * .655
  for (let i = 0; i < 7; i++) {
    const y = .106 * i
    lathe(g, i % 2 ? cream : cherry, [[y, radius(y)], [y + .106, radius(y + .106)]])
  }
  lathe(g, yellow, [[-.022, .001], [-.016, .506], [-.01, .534],
    [.013, .536], [.033, .519], [.035, .478]])
  ball(g, yellow, .104, 0, .763, 0)
  for (let i = 0; i < 17; i++) {
    const h = 2 * (i + .5) / 17 - 1
    const r = .083 * Math.sqrt(1 - h * h)
    ball(g, yellow, .043, r * Math.cos(2.4 * i), .76 + h * .084, r * Math.sin(2.4 * i))
  }
  for (const side of [-1, 1]) {
    const points = []
    for (let i = 0; i <= 42; i++) {
      const t = i / 42, a = t * TAU * 3.2
      points.push([side * (.5 * t + .052 * Math.sin(a)),
        .743 + .073 * Math.sin(Math.PI * t) - t * t * .472, .064 * Math.cos(a)])
    }
    cord(g, side === 1 ? blue : yellow, .014, points, 60)
  }
}

function cosmos(root) {
  const shell = enamel(0xecf5ff, .32, .17), cushion = enamel(0x241d40, .79)
  const alloy = enamel(0x535475, .31, .48), light = enamel(0x6ffaff, .24)
  light.emissive.setHex(0x16b9fb)
  const loop = (r, y) => Array.from({length: 17}, (_, i) =>
    [Math.cos(i * Math.PI / 16) * r, y + Math.sin(i * Math.PI / 16) * r, -.05])
  cord(root, cushion, .068, loop(.522, 1.765), 35)
  cord(root, shell, .05, loop(.565, 1.768), 35)
  for (const side of [-1, 1]) {
    const pod = new T.Group()
    pod.position.set(side * .453, 1.789, .024)
    pod.rotation.order = 'YZX'
    pod.rotation.y = -side * .217
    pod.rotation.z = -side * Math.PI / 2
    root.add(pod)
    lathe(pod, cushion, [[0, .001], [0, .214], [.035, .26], [.092, .26], [.133, .232]], 1.1)
    lathe(pod, shell, [[.115, .193], [.13, .248], [.155, .257], [.229, .25],
      [.255, .222], [.258, .001]], 1.19)
    lathe(pod, alloy, [[.249, .194], [.276, .18], [.286, .153], [.286, .001]], 1.1)
    lathe(pod, light, [[.193, .254], [.197, .26], [.216, .26], [.221, .253]], 1.19)
    lathe(pod, light, [[.282, .126], [.298, .123], [.3, .001]])
    lathe(pod, alloy, [[.298, .086], [.31, .08], [.31, .001]])
  }
  cord(root, alloy, .023, [[.594, 1.98, 0], [.63, 2.2, 0], [.708, 2.444, 0]])
  ball(root, alloy, .063, .598, 2.064, 0)
  const beacon = enamel(0xff7568, .26)
  beacon.emissive.setHex(0xff302a)
  ball(root, beacon, .087, .712, 2.447, 0)
  cord(root, alloy, .015, [[-.582, 1.753, .29], [-.529, 1.603, .395],
    [-.388, 1.536, .41], [-.238, 1.55, .417]])
  ball(root, cushion, .052, -.24, 1.55, .417).scale.x = 1.55
  ball(root, light, .019, -.24, 1.55, .467)
}

function bruja(root) {
  const g = hat(root, .15, .326)
  const velvet = cloth(0x492372), band = cloth(0xf56923), gold = brass()
  brim(g, velvet, .751, .065)
  lathe(g, velvet, [
    [.015, .544], [.22, .421, -.013], [.47, .31, -.064],
    [.65, .223, -.071, -.18], [.78, .167, -.025, -.57],
    [.858, .131, .053, -1.02], [.885, .093, .163, -1.53],
    [.862, .061, .285, -1.95], [.796, .029, .391, -2.35], [.72, .002, .452, -2.6]
  ])
  lathe(g, band, [[.059, .509], [.077, .528], [.222, .443, -.009], [.231, .412, -.013]])
  const buckle = new T.Group()
  buckle.position.set(0, .15, .465)
  buckle.rotation.x = -.489
  g.add(buckle)
  cord(buckle, gold, .022, [[-.088, -.074, 0], [-.116, -.056, 0],
    [-.116, .056, 0], [-.088, .074, 0], [.088, .074, 0], [.116, .056, 0],
    [.116, -.056, 0], [.088, -.074, 0], [-.088, -.074, 0]], 36)
  cord(buckle, gold, .011, [[-.016, 0, .012], [.114, 0, .012]], 2)
  star(g, gold, .068, -.152, .391, .328).rotation.set(-.39, -.22, .24)
  cord(g, gold, .009, [[.45, .74, 0], [.43, .604, 0]], 3)
  star(g, gold, .097, .416, .546, 0).rotation.z = -.15
}

// Las piezas viajan juntas. Se hornean sus transformaciones para que cada
// material (incluidos todos los puntos del pespunte) sea una sola llamada.
function combine(root) {
  root.updateMatrixWorld(true)
  const batches = new Map()
  root.traverse(obj => {
    if (!obj.isMesh) return
    const geo = obj.geometry.applyMatrix4(obj.matrixWorld)
    if (!batches.has(obj.material)) batches.set(obj.material, {
      position: [], normal: [], uv: [], indices: []
    })
    const batch = batches.get(obj.material)
    const offset = batch.position.length / 3
    for (const key of ['position', 'normal', 'uv']) {
      for (const val of geo.attributes[key].array) batch[key].push(val)
    }
    const count = geo.index ? geo.index.count : geo.attributes.position.count
    for (let i = 0; i < count; i++) batch.indices.push(offset + (geo.index ? geo.index.getX(i) : i))
    geo.dispose()
  })
  root.clear()
  for (const [mat, data] of batches) {
    const geo = new T.BufferGeometry()
    for (const key of ['position', 'normal', 'uv']) {
      geo.setAttribute(key, new T.Float32BufferAttribute(data[key], key === 'uv' ? 2 : 3))
    }
    geo.setIndex(data.indices)
    add(root, geo, mat)
  }
  return root
}

// Piezas biseladas de cuero y metal. Los bordes reciben la luz al girar el meeple.
function panel(group, mat, points, x, y, z, depth=.03, bevel=.008) {
  const shape = new T.Shape(points.map(([a,b]) => new T.Vector2(a,b)))
  shape.closePath()
  return relief(group, mat, shape, x, y, z, depth, bevel)
}

function block(group, mat, w, h, x, y, z, depth=.035, bevel=.008) {
  return panel(group,mat,[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],x,y,z,depth,bevel)
}

function glow() {
  const mat = enamel(0x9bffff,.19,.12)
  mat.emissive.setHex(0x0ccbf6)
  return mat
}

function fedora(root) {
  const g=hat(root,-.11,.303), felt=cloth(0x85482a), leather=enamel(0x3e1f1b,.52), gold=brass()
  brim(g,felt,.806,.061)
  // Copa hundida y dos pinzas a ambos lados de la parte delantera.
  const crown=lathe(g,felt,[
    [.01,.54],[.22,.526],[.32,.498],[.401,.482],[.445,.455],[.449,.412],
    [.438,.381],[.377,.327],[.356,.235],[.35,.001]
  ],.95,.016)
  const pos=crown.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const crease=Math.exp(-(((Math.abs(x)-.236)/.124)**2+((y-.37)/.112)**2))
    if(z>.14)pos.setZ(i,z-.093*crease)
  }
  crown.geometry.computeVertexNormals()
  lathe(g,leather,[[.048,.515],[.051,.555],[.19,.539],[.201,.516]],.95)
  lathe(g,enamel(0xb46734),[[.069,.556],[.079,.556]],.95)
  const clasp=new T.Group()
  g.add(clasp);clasp.position.set(-.35,.123,.405);clasp.rotation.y=-.72
  block(clasp,gold,.149,.102,0,0,0,.022)
  block(clasp,leather,.104,.057,0,0,.025,.015)
  block(clasp,gold,.077,.009,.033,0,.044,.008,.003)
}

function belt(root) {
  const leather=cloth(0x512623),gold=brass(),edge=enamel(0xad6032)
  const loop=y=>[[-.56,y,0],[-.53,y,.295],[-.43,y,.357],[0,y,.362],
    [.43,y,.357],[.53,y,.295],[.56,y,0],[.53,y,-.295],[.43,y,-.36],
    [0,y,-.36],[-.43,y,-.36],[-.53,y,-.295],[-.56,y,0]]
  cord(root,leather,.069,loop(.639),56)
  cord(root,edge,.013,loop(.69).map(([x,y,z])=>[x,y,z*1.12]),56)
  block(root,gold,.191,.129,0,.638,.432,.024,.016)
  block(root,leather,.122,.069,0,.638,.459,.011)
  block(root,gold,.082,.013,.043,.638,.478,.014,.003)
  for(const s of [-1,1]) {
    ball(root,gold,.019,s*.214,.64,.454)
    block(root,edge,.052,.144,s*.313,.64,.432,.023)
  }
}

function latigo(root) {
  belt(root)
  const hide=enamel(0x6a2c16,.64),braid=cloth(0xca743c),dark=cloth(0x361c1d),gold=brass()
  // Una espiral continua que cuelga de la presilla del cinturón.
  const loop=Array.from({length:89},(_,i)=>{
    const t=i/88,a=t*TAU*3.1,r=.257-.098*t
    return [-.59-r*Math.sin(a),.426+(r+.045)*Math.cos(a),.47+.038*t+.032*Math.sin(a)]
  })
  cord(root,hide,.035,loop,148)
  cord(root,braid,.011,loop.map(([x,y,z],i)=>[x,y,z+.03+.005*Math.cos(i*2)]),136)
  const grip=new T.Group()
  root.add(grip);grip.position.set(-.53,.61,.535);grip.rotation.z=.87
  lathe(grip,dark,[[-.279,.001],[-.27,.047],[.18,.065],[.2,.001]])
  for(let j=0;j<8;j++){
    const y=-.213+.046*j
    lathe(grip,braid,[[y,.058],[y+.021,.071],[y+.042,.06]])
  }
  for(const y of [-.268,.167])lathe(grip,gold,[[y,.07],[y+.046,.073],[y+.049,.001]])
  ball(grip,dark,.072,0,.243,0)
  block(root,hide,.101,.205,-.535,.66,.607,.031,.013)
  ball(root,gold,.031,-.534,.628,.647)
}

function blaster(root) {
  belt(root)
  const steel=enamel(0x526581,.29,.45),dark=enamel(0x22273d,.47,.29)
  const copper=enamel(0xee8245,.31,.36),light=glow(),silver=enamel(0xb7d2de,.22,.52)
  const g=new T.Group()
  root.add(g);g.position.set(-.61,.564,.45);g.rotation.z=-.42
  panel(g,dark,[[-.12,.124],[-.057,.196],[.27,.162],[.304,.072],[.24,.026],[.091,.055],[.063,-.16],[-.105,-.16]],0,0,0,.12,.02)
  block(g,copper,.116,.084,.197,.111,.134,.023,.014).rotation.z=-.21
  block(g,steel,.143,.243,-.025,-.199,.01,.101,.012)
  block(g,silver,.192,.053,-.025,-.322,0,.121)
  block(g,light,.139,.032,-.025,-.366,.011,.1)
  panel(g,steel,[[-.136,.129],[-.075,.184],[.04,.184],[.094,.124],[.072,-.151],[-.145,-.151]],0,0,.13,.055,.014)
  for(let i=0;i<3;i++)block(g,light,.119,.022,-.033,-.007-i*.053,.193,.014,.005).rotation.z=.15
  ball(g,copper,.067,-.036,.097,.192).scale.z=.45
  ball(g,light,.034,-.036,.097,.222).scale.z=.35
  block(g,dark,.271,.066,-.03,-.187,.142,.043)
  ball(g,silver,.023,-.113,-.188,.192)
}

function respirador(root) {
  const brasswork=enamel(0xb87543,.4,.47), sand=cloth(0xe4b374)
  const jet=enamel(0x282133,.56), steel=enamel(0x536076,.32,.4), light=glow()
  for(const s of [-1,1]){
    const pod=new T.Group()
    root.add(pod);pod.position.set(s*.453,1.679,.099);pod.rotation.z=-s*.12
    lathe(pod,steel,[[-.183,.002],[-.18,.098],[-.126,.133],[.111,.131],[.158,.085],[.159,.001]],1.37)
    lathe(pod,brasswork,[[-.091,.134],[.093,.138]],1.41)
    lathe(pod,light,[[.024,.141],[.05,.141]],1.4)
    cord(root,sand,.044,[[s*.108,1.631,.435],[s*.35,1.667,.396],[s*.484,1.712,.3],[s*.503,1.73,.143]])
    const pipe=[[s*.09,1.683,.437],[s*.17,1.518,.521],[s*.323,1.453,.469],[s*.486,1.516,.349],[s*.493,1.608,.237]]
    cord(root,jet,.045,pipe,36)
    cord(root,brasswork,.015,pipe.map(([x,y,z])=>[x,y+.01,z+.037]),34)
    ball(root,brasswork,.065,s*.14,1.57,.503)
  }
  panel(root,brasswork,[[-.124,0],[-.053,.111],[.053,.111],[.124,0],[.083,-.085],[-.083,-.085]],0,1.609,.365,.127,.018)
  for(const s of [-1,1])ball(root,jet,.031,s*.052,1.66,.51)
  for(let i=0;i<3;i++)block(root,i===1?light:jet,.133-.018*i,.012,0,1.615-i*.031,.512,.013,.004)
}

function maskStrap(root,mat,metal) {
  for(const s of [-1,1]){
    cord(root,mat,.05,[[.42*s,1.78,.41],[.509*s,1.78,.292],[.501*s,1.78,-.225],[.426*s,1.78,-.33],[0,1.78,-.365]])
    ball(root,metal,.038,.44*s,1.78,.442)
  }
}

// Aberturas reales en el antifaz para que se vean las expresiones animadas.
function shell(root,shape,finish,rim,hockeyMask=false) {
  const y=hockeyMask?.065:.048, rx=hockeyMask?.142:.155, ry=hockeyMask?.104:.143
  for(const s of [-1,1]){
    const socket=new T.Path()
    socket.absellipse(s*.185,y,rx,ry,0,TAU,true,-s*.14)
    shape.holes.push(socket)
    const ring=add(root,new T.TorusGeometry(1,.098,8,36),rim,s*.185,HEAD+y,.459)
    ring.scale.set(rx+.001,ry+.001,.123);ring.rotation.z=-s*.14
  }
  relief(root,finish,shape,0,HEAD,.379,.052,.022)
}

function calavera(root) {
  const bone=enamel(0xffedc4,.68), ink=enamel(0x2d1f38,.72), gold=brass()
  maskStrap(root,ink,gold)
  const mask=new T.Shape()
  mask.moveTo(0,.456)
  mask.bezierCurveTo(.378,.456,.484,.256,.449,-.032)
  mask.quadraticCurveTo(.448,-.175,.29,-.213)
  mask.lineTo(.231,-.308);mask.lineTo(-.231,-.308);mask.lineTo(-.29,-.213)
  mask.quadraticCurveTo(-.448,-.175,-.449,-.032)
  mask.bezierCurveTo(-.484,.256,-.378,.456,0,.456)
  shell(root,mask,bone,ink)
  for(const s of [-1,1]){
    ball(root,ink,.049,s*.035,1.625,.457).scale.set(.79,1.15,.42)
    ball(root,bone,.09,s*.344,1.637,.427).scale.set(1,.81,.45)
    for(let i=0;i<3;i++)ball(root,ink,.012,s*(.337+i*.033),1.632+i*.013,.469)
  }
  block(root,ink,.46,.104,0,1.477,.459,.018,.02)
  for(let i=-2;i<=2;i++)block(root,bone,.063,.112,i*.094,1.468+.009*i*i,.477,.042,.011)
  star(root,gold,.058,0,2.067,.46)
}

function hockey(root) {
  const cream=cloth(0xffefd4,true),dark=enamel(0x302535,.52),paint=enamel(0xec5026),metal=enamel(0x9496ab,.28,.46)
  maskStrap(root,dark,metal)
  const mask=new T.Shape()
  mask.moveTo(0,.444)
  mask.bezierCurveTo(.337,.444,.535,.247,.397,-.108)
  mask.bezierCurveTo(.312,-.327,.237,-.397,0,-.409)
  mask.bezierCurveTo(-.237,-.397,-.312,-.327,-.397,-.108)
  mask.bezierCurveTo(-.535,.247,-.337,.444,0,.444)
  shell(root,mask,cream,dark,true)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      ball(root,dark,.027,s*(.102+i*.071),2.048-.016*i*i,.45).scale.z=.32
      ball(root,dark,.03,s*(.095+i*.081),1.62-.013*i,.451).scale.z=.35
    }
    for(let i=0;i<2;i++)ball(root,dark,.025,s*(.065+.091*i),1.518,.45).scale.z=.33
    ball(root,metal,.036,s*.361,1.942,.453).scale.z=.64
    block(root,paint,.067,.228,s*.299,1.628,.452,.006,.003).rotation.z=-s*.51
  }
  panel(root,paint,[[-.04,.071],[.04,.071],[.06,-.032],[0,-.072],[-.06,-.032]],0,2.098,.454,.009,.005)
  for(let i=-1;i<=1;i++)ball(root,dark,.02,i*.073,1.431,.452).scale.z=.4
}

function bufanda(root) {
  const wool=cloth(0xb41538),shade=cloth(0x751337),yellow=cloth(0xffbb38)
  const tip=new T.Group()
  root.add(tip);tip.position.set(-.415,1.39,.398);tip.rotation.z=-.307
  block(tip,wool,.163,.708,0,-.331,0,.045,.032)
  for(const [y,h] of [[-.527,.064],[-.612,.03],[-.171,.064],[-.255,.03]]){
    block(tip,yellow,.211,h,0,y,-.021,.096,.008)
  }
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.026
    cord(tip,i%2?yellow:wool,.014,[[x,-.69,.041],[x,-.75,.034],[x-.015,-.81+.024*Math.cos(i),.032]],7)
  }
  const knot=ball(root,shade,.131,-.433,1.361,.443)
  knot.scale.set(1.16,.93,.84)
  // Las bandas de color siguen las dos vueltas del tejido.
  for(let row=0;row<2;row++){
    function point(t){
      const a=t*TAU
      return [.482*Math.sin(a),1.352+row*.093+.026*Math.sin(a)*(row?-.86:.58),
        (.453+.074*Math.sin(a)**2)*Math.cos(a)]
    }
    const strand=(a,b)=>Array.from({length:9},(_,i)=>point(a+(b-a)*i/8))
    cord(root,row?wool:shade,.075,Array.from({length:49},(_,i)=>point(i/48)),96)
    for(let i=0;i<5;i++){
      const a=i/5+.042+.015*row
      cord(root,yellow,.084,strand(a,a+.037),9)
      cord(root,yellow,.084,strand(a+.051,a+.065),6)
    }
  }
}

function solar(root) {
  const shell=enamel(0xcf1937,.24,.46),rim=enamel(0x731630,.34,.43)
  const glass=enamel(0x16203c,.18,.45),gold=brass(),light=glow()
  const cap=hat(root,0,.012)
  ball(root,shell,.5,0,1.855,.17).scale.set(1.09,.881,.673)
  lathe(cap,shell,[[-.237,.505],[-.215,.562],[.087,.562],[.262,.512],[.387,.409],[.473,.278],[.508,.11],[.511,.001]],.86)
  const frame=new T.Shape()
  frame.moveTo(-.525,.08)
  frame.quadraticCurveTo(-.494,.284,0,.267)
  frame.quadraticCurveTo(.494,.284,.525,.08)
  frame.lineTo(.439,-.171);frame.lineTo(.226,-.342)
  frame.lineTo(-.226,-.342);frame.lineTo(-.439,-.171);frame.closePath()
  relief(root,rim,frame,0,HEAD,.404,.051,.035)
  const visor=new T.Shape()
  visor.moveTo(-.45,.073)
  visor.bezierCurveTo(-.408,.211,.408,.211,.45,.073)
  visor.lineTo(.355,-.073);visor.quadraticCurveTo(0,-.159,-.355,-.073);visor.closePath()
  relief(root,glass,visor,0,HEAD,.506,.052,.025)
  for(const s of [-1,1]){
    const disk=new T.Group()
    root.add(disk);disk.position.set(s*.515,1.741,.054);disk.rotation.z=-s*Math.PI/2
    lathe(disk,rim,[[0,.221],[.061,.234],[.081,.181],[.084,.001]])
    lathe(disk,gold,[[.064,.171],[.107,.145],[.11,.001]])
    lathe(disk,light,[[.11,.091],[.115,.08],[.116,.001]])
    const cheek=[[.263,-.125],[.399,-.092],[.346,-.195],[.204,-.293],[.164,-.211]]
    panel(root,gold,cheek.map(([a,b])=>[a*s,b]),0,HEAD,.502,.028,.012)
    const brow=[[.056,.184],[.131,.307],[.302,.303],[.444,.161],[.254,.202]]
    panel(root,gold,brow.map(([a,b])=>[a*s,b]),0,HEAD,.48,.055,.009)
  }
  panel(root,shell,[[-.172,-.162],[.172,-.162],[.13,-.311],[0,-.371],[-.13,-.311]],0,HEAD,.497,.053,.012)
  for(const y of [-.209,-.26])block(root,glass,.17,.011,0,HEAD+y,.561,.014,.006)
  panel(root,gold,[[-.118,0],[0,.144],[.118,0],[0,-.142]],0,2.073,.462,.056,.013)
  star(root,light,.074,0,2.073,.534)
}

// Temporada
function sprig(root,mat,x,y,z,angle,size) {
  const shape=new T.Shape()
  shape.moveTo(0,0)
  shape.bezierCurveTo(-.49,.18,-.34,.71,0,1)
  shape.bezierCurveTo(.29,.68,.52,.24,0,0)
  const leaf=relief(root,mat,shape,x,y,z,.055,.018)
  leaf.scale.setScalar(size)
  leaf.rotation.set(-.27,.17,angle)
  const p=leaf.geometry.attributes.position
  for(let i=0;i<p.count;i++){
    p.setZ(i,p.getZ(i)+.12*Math.sin(Math.PI*p.getY(i))-.39*Math.abs(p.getX(i)))
  }
  leaf.geometry.computeVertexNormals()
}

function navidad(root) {
  const g=hat(root,.074,.322),red=cloth(0xe5193b),fur=cloth(0xfff8e9)
  const green=cloth(0x169364),berry=enamel(0xe20c34,.19)
  // Los anillos de la tela giran hasta que la punta cae por un lateral.
  lathe(g,red,[[.008,.51],[.14,.516],[.26,.474,.01,-.018],[.415,.397,.05,-.095],
    [.505,.345,.092,-.18],[.554,.31,.121,-.29],[.597,.267,.171,-.418],[.627,.225,.239,-.67],
    [.637,.196,.304,-.985],[.622,.171,.379,-1.34],[.596,.146,.447,-1.73],
    [.545,.122,.507,-2.16],[.476,.097,.545,-2.52],[.384,.078,.571,-2.79],[.257,.019,.607,-2.91]],.96,.052)
  lathe(g,fur,[[-.085,.408],[-.088,.522],[-.052,.576],[.087,.584],[.145,.533],[.139,.464]],.94,.014)
  for(let i=0;i<32;i++){
    const a=TAU*i/32
    ball(g,fur,.087,.522*Math.sin(a),.024+.012*Math.sin(5*a),.491*Math.cos(a)).scale.set(1,1.42,1)
  }
  ball(g,fur,.132,.608,.207,0)
  for(let i=0;i<31;i++){
    const h=2*(i+.5)/31-1, r=.111*Math.sqrt(1-h*h)
    ball(g,fur,.049,.608+r*Math.cos(i*2.4),.207+.115*h,r*Math.sin(i*2.4))
  }
  sprig(g,green,-.312,.041,.495,1.14,.196)
  sprig(g,green,-.312,.041,.495,.3,.2)
  for(const [x,y] of [[-.35,.039],[-.284,.072],[-.273,-.006]])ball(g,berry,.046,x,y,.522)
}

function nochevieja(root) {
  const g=hat(root,-.16,.322), midnight=cloth(0x272253), gold=brass()
  const glitter=enamel(0xffed89,.23,.33),fuchsia=enamel(0xff4c88,.33),teal=enamel(0x3ce3d6,.31,.16)
  glitter.emissive.setHex(0x633100)
  lathe(g,midnight,[[0,.485],[.052,.503],[.59,.131],[.641,.092],[.644,.001]])
  lathe(g,gold,[[-.046,.01],[-.04,.498],[-.013,.55],[.028,.544],[.079,.485],[.08,.46]])
  for(const y of [.107,.52]){
    const r=.548-.695*y
    lathe(g,gold,[[y,r],[y+.021,r-.007],[y+.037,r-.024]])
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12,y=i%2?.378:.234,r=.541-.694*y
    const gem=star(g,i%2?teal:glitter,i%2?.059:.082,r*Math.sin(a),y,r*.94*Math.cos(a))
    gem.rotation.set(-.606,a,.31*i,'YXZ')
  }
  lathe(g,gold,[[.564,.138],[.613,.138],[.642,.111],[.644,.004]])
  const colors=[fuchsia,gold,teal,glitter]
  for(let i=0;i<9;i++){
    const a=TAU*i/9,r=.42+.08*Math.sin(4*a)
    const points=Array.from({length:17},(_,j)=>{
      const t=j/16
      return [r*t*Math.sin(a)+.027*Math.sin(11*t),.614+.20*Math.sin(t*2.84)-.14*t*t,r*t*Math.cos(a)]
    })
    cord(g,colors[i%4],.011,points,26)
    star(g,colors[(i+2)%4],.045,...points.at(-1)).rotation.z=a
  }
  star(g,glitter,.142,0,.812,.026).rotation.z=.15
}

function primavera(root) {
  const foliage=[cloth(0x138057),cloth(0x79bb32)],honey=enamel(0xffb618,.37)
  const petals=[0xfff5dd,0xff6694,0xff9868,0xb090ff,0xfffaeb].map(c=>enamel(c,.6))
  const g=hat(root,.076,.294)
  const point=a=>[.5*Math.sin(a),.022*Math.sin(3*a),.487*Math.cos(a)]
  for(let i=0;i<2;i++){
    const vine=Array.from({length:65},(_,j)=>{
      const a=j*TAU/64,[x,y,z]=point(a)
      return [x,y+(i?1:-1)*.025*Math.cos(9*a),z]
    })
    cord(g,foliage[i],.036,vine,88)
  }
  for(let i=0;i<13;i++){
    const a=i*TAU/13
    const flower=new T.Group()
    g.add(flower);flower.position.set(...point(a));flower.rotation.set(-.22,a,.12*Math.sin(i*2.4),'YXZ')
    for(const s of [-1,1])sprig(flower,foliage[i%2],s*.06,.018,-.003,-s*.85,.207)
    const radius=i%2?.126:.16
    for(let j=0;j<7;j++){
      const b=j*TAU/7+.22*i
      const leaf=ball(flower,petals[i%5],.04,radius*.59*Math.sin(b),radius*.59*Math.cos(b),.068)
      leaf.scale.set(radius*7.8,radius*12.23,.89)
      leaf.rotation.set(.24,0,-b,'ZXY')
    }
    ball(flower,honey,.052,0,0,.103).scale.set(1,1,.75)
    for(let j=0;j<5;j++)ball(flower,honey,.013,.031*Math.cos(j*TAU/5),.03*Math.sin(j*TAU/5),.134)
  }
}

function besos(root) {
  const berry=enamel(0xe70349,.23),pink=enamel(0xff6497,.28),gold=brass()
  const shine=enamel(0xffeadf,.25), lip=cloth(0xc60741,true)
  const heart=new T.Shape()
  heart.moveTo(0,.067)
  heart.bezierCurveTo(-.109,.203,-.266,.046,0,-.153)
  heart.bezierCurveTo(.266,.046,.109,.203,0,.067)
  const crown=hat(root,-.065,.345)
  cord(crown,pink,.025,Array.from({length:25},(_,i)=>[.431*Math.sin(TAU*i/24),0,.466*Math.cos(TAU*i/24)]),52)
  for(const s of [-1,1]){
    const h=s>0?.355:.431
    cord(crown,gold,.016,[[s*.34,0,.095],[s*.413,.113,.034],[s*.454,h-.043,.03]])
    const bobble=new T.Group()
    crown.add(bobble);bobble.position.set(s*.459,h,.031);bobble.rotation.z=-s*.237
    relief(bobble,s<0?berry:pink,heart,0,0,-.044,.088,.023)
    cord(bobble,shine,.011,[[-.114,.044,.069],[-.092,.084,.071],[-.067,.09,.069]],8)
  }
  // Huellas de pintalabios estampadas sobre la madera.
  const kiss=new T.Shape()
  kiss.moveTo(-.115,.003)
  kiss.bezierCurveTo(-.048,.025,-.051,.083,0,.048)
  kiss.bezierCurveTo(.046,.089,.059,.022,.115,.007)
  kiss.bezierCurveTo(.053,-.006,.032,.01,0,.007)
  kiss.bezierCurveTo(-.058,.01,-.064,-.007,-.115,.003)
  const lower=new T.Shape()
  lower.moveTo(-.102,-.007)
  lower.bezierCurveTo(-.053,-.08,.063,-.075,.105,-.006)
  lower.quadraticCurveTo(0,-.021,-.102,-.007)
  for(const [x,y,a,k] of [[-.267,1.666,-.47,.86],[.197,1.955,.32,.71],[.254,1.642,.46,.78]]){
    const stamp=new T.Group()
    root.add(stamp);stamp.position.set(x,y,.345);stamp.rotation.z=a;stamp.scale.setScalar(k)
    for(const shape of [kiss,lower])relief(stamp,lip,shape,0,0,0,.002,.001)
    ball(stamp,pink,.009,.021,-.03,.004).scale.set(2,.6,.31)
  }
}

function calabaza(root) {
  const pumpkin=enamel(0xff6709,.48),dark=enamel(0x44112a,.87),leaves=cloth(0x638d26)
  const candle=enamel(0xffc42c,.38)
  candle.emissive.setHex(0xff6305)
  const g=hat(root,0,.086)
  // Los surcos convergen en la hendidura del tallo y dejan una cara lisa para la talla.
  const shell=new T.SphereGeometry(1,88,36),p=shell.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const groove=(.5-.5*Math.cos(9*Math.atan2(x,z)))**2
    const radius=1-.107*groove
    const pinch=Math.pow(Math.abs(y),14)
    p.setXYZ(i,.69*x*radius,.596*y*(1-.109*pinch-.044*groove*(1-pinch)),Math.min(.456,.649*z*radius))
  }
  shell.computeVertexNormals()
  add(g,shell,pumpkin)
  const stem=lathe(g,cloth(0x70552b),[[.486,.122],[.599,.086],[.679,.062,.025,-.36],[.777,.064,.08,-.59],[.777,.002,.08,-.59]])
  stem.rotation.y=-.23
  sprig(g,leaves,-.012,.567,.027,.91,.279)
  cord(g,leaves,.019,Array.from({length:29},(_,i)=>{
    const a=TAU*1.35*i/28,r=.123*(1-.82*i/28)
    return [.199-r*Math.cos(a),.579+r*Math.sin(a),.08+i*.004]
  }),44)
  for(const s of [-1,1]){
    const trap=[[-.17,-.079],[.04,.179],[.165,-.078],[.09,-.097],[.052,-.066],[.027,-.1]]
    panel(g,dark,trap.map(([x,y])=>[x*s,y]),s*.232,.032,.453,.024,.016)
  }
  const grin=[[-.394,-.111],[-.232,-.17],[-.201,-.232],[-.125,-.24],[-.117,-.193],
    [.09,-.196],[.093,-.247],[.173,-.233],[.184,-.188],[.393,-.115],
    [.259,-.272],[.088,-.347],[.065,-.301],[-.02,-.31],[-.031,-.363],[-.222,-.301]]
  panel(g,dark,grin,0,0,.436,.034,.014)
  panel(g,candle,grin.map(([x,y])=>[x*.90,(y+.233)*.8-.233]),0,0,.484,.009,.004)
}

function pascua(root) {
  const g=hat(root,.085,.299), cream=enamel(0xfff0cc,.4), violet=enamel(0x9560ea,.38)
  const rose=enamel(0xff6097,.4),aqua=enamel(0x25cfb6,.46),yellow=enamel(0xffcb22,.32)
  const egg=new T.Group()
  egg.position.y=.325;egg.rotation.z=-.242;g.add(egg)
  const radius=t=>.355*Math.sqrt(Math.max(.00001,1-t*t))*(1-.205*t)
  function stripe(mat,lo,hi){
    lathe(egg,mat,Array.from({length:12},(_,i)=>{
      const t=lo+(hi-lo)*i/11
      return [.459*t,radius(t)]
    }),1)
  }
  for(const [mat,lo,hi] of [[aqua,-1,-.28],[cream,-.28,-.228],[yellow,-.228,-.159],[cream,-.159,.251],
      [rose,.251,.511],[cream,.511,.557],[violet,.557,1]])stripe(mat,lo,hi)
  const zigzag=Array.from({length:33},(_,i)=>{
    const a=i*TAU/32,t=i%2?.155:-.078
    return [radius(t)*Math.sin(a),.459*t,radius(t)*Math.cos(a)]
  })
  cord(egg,aqua,.023,zigzag,128)
  for(let i=0;i<14;i++){
    const a=TAU*i/14
    ball(egg,cream,.028,Math.sin(a)*radius(.379),.173,Math.cos(a)*radius(.379))
    if(i%2===0)star(egg,yellow,.036,.232*Math.sin(a),.308,.232*Math.cos(a)).rotation.set(-.67,a,.31,'YXZ')
  }
  const straw=cloth(0xe09b41),wicker=cloth(0xffca5e)
  lathe(g,straw,[[-.058,.39],[-.045,.464],[.063,.48],[.09,.425]],.91)
  for(let j=0;j<3;j++){
    const pts=Array.from({length:97},(_,i)=>{
      const a=i*TAU/96,b=TAU*j/3+14*a
      return [(.466+.026*Math.cos(b))*Math.sin(a),.037+.052*Math.sin(b),(.441+.031*Math.cos(b))*Math.cos(a)]
    })
    cord(g,j===1?straw:wicker,.041,pts,160)
  }
  for(const s of [-1,1])sprig(g,cloth(0x66b342),s*.29,.051,.23,-s*.64,.232)
}

function flotador(root) {
  const yellow=enamel(0xffc913,.27),orange=enamel(0xff6424,.32),cream=enamel(0xfff8d7,.25),ink=enamel(0x281424,.28)
  const ring=new T.Group()
  ring.position.y=.589
  root.add(ring)
  function torus(mat,r,start=0,length=TAU){
    const tube=add(ring,new T.TorusGeometry(.704,r,22,Math.ceil(72*length/TAU),length),mat)
    tube.scale.y=.886
    tube.rotation.set(-Math.PI/2,0,start)
  }
  torus(yellow,.178)
  for(const a of [-1.23,-.369,.623,1.91,2.52,3.98]){
    torus(cream,.181,a,.19)
    torus(orange,.182,a+.055,.079)
  }
  // Cuello, pico y ojos del patito de goma.
  const duck=new T.Group()
  ring.add(duck);duck.position.set(-.623,.061,.302);duck.rotation.y=-.52
  ball(duck,yellow,.137,0,.108,0).scale.set(.94,1.27,1)
  ball(duck,yellow,.196,0,.293,0)
  ball(duck,orange,.134,0,.261,.171).scale.set(1,.34,.82)
  ball(duck,orange,.105,0,.224,.165).scale.set(1,.27,.87)
  for(const s of [-1,1]){
    ball(duck,ink,.028,s*.091,.335,.164)
    ball(duck,cream,.008,s*.086,.343,.188)
    ball(duck,orange,.037,s*.137,.273,.136).scale.set(.94,.54,.42)
  }
  for(const [x,y,a] of [[-.052,.461,.56],[.027,.466,-.24]]){
    ball(duck,yellow,.04,x,y,-.02).scale.set(.82,1.8,.85)
    duck.children.at(-1).rotation.z=a
  }
  ball(ring,yellow,.122,.671,.137,-.133).scale.set(.97,1.02,1.37)
}

function buceo(root) {
  const rubber=enamel(0x163146,.56), laguna=enamel(0x14e1de,.23,.17)
  const coral=enamel(0xff5033,.27),glint=enamel(0xebffff,.17)
  glint.emissive.setHex(0x427e89)
  const lens=enamel(0x32e6f5,.135)
  lens.transparent=true;lens.opacity=.21;lens.depthWrite=false
  const gasket=new T.Shape()
  gasket.moveTo(0,.202)
  gasket.bezierCurveTo(.378,.221,.494,.164,.434,-.064)
  gasket.bezierCurveTo(.407,-.196,.177,-.218,.09,-.108)
  gasket.quadraticCurveTo(0,.019,-.09,-.108)
  gasket.bezierCurveTo(-.177,-.218,-.407,-.196,-.434,-.064)
  gasket.bezierCurveTo(-.494,.164,-.378,.221,0,.202)
  const outline=gasket.getPoints(12).map(p=>[p.x,p.y*.86+1.838,.401])
  cord(root,rubber,.062,outline,76)
  cord(root,laguna,.034,outline.map(([x,y,z])=>[x,y,z+.064]),80)
  add(root,new T.ShapeGeometry(gasket,18),lens,0,1.838,.454).scale.y=.86
  for(const s of [-1,1]){
    cord(root,rubber,.044,[[s*.439,1.849,.41],[s*.503,1.831,.289],[s*.516,1.805,-.229],[s*.434,1.79,-.344],[0,1.78,-.376]])
    block(root,coral,.062,.105,s*.48,1.839,.357,.071,.013)
    cord(root,glint,.012,[[s*.287,1.968,.479],[s*.337,1.954,.479],[s*.371,1.927,.479]],7)
    cord(root,glint,.008,[[s*.092,1.906,.477],[s*.13,1.949,.477]],2)
  }
  const tube=new T.Group()
  root.add(tube);tube.position.set(.563,1.797,.055);tube.rotation.z=-.106
  lathe(tube,laguna,[[-.236,.051],[.461,.056],[.52,.053]],1)
  lathe(tube,coral,[[.42,.059],[.45,.074],[.599,.073],[.614,.062],[.611,.042]],1)
  lathe(tube,rubber,[[.603,.002],[.612,.043]],1)
  lathe(tube,glint,[[.475,.075],[.497,.075]],1)
  const hose=new T.CatmullRomCurve3([[.539,1.603,.055],[.523,1.483,.203],[.431,1.473,.427],[.298,1.542,.462]].map(a=>v(...a)))
  add(root,new T.TubeGeometry(hose,22,.046,10,false),rubber)
  for(let i=1;i<=8;i++){
    const t=i/10
    const rib=add(root,new T.TorusGeometry(.048,.011,7,14),laguna)
    rib.position.copy(hose.getPointAt(t))
    rib.quaternion.setFromUnitVectors(v(0,0,1),hose.getTangentAt(t))
  }
  ball(root,coral,.06,.287,1.542,.461).scale.x=1.38
}

const designs = {galera, gafas, corona, aventura, fiesta, cosmos, bruja, fedora, latigo, blaster, respirador, calavera, hockey, bufanda, solar, navidad, nochevieja, primavera, besos, calabaza, pascua, flotador, buceo}
export function outfit(style) {
  const root = new T.Group()
  root.name = 'vestuario'
  if (Object.hasOwn(designs, style)) designs[style](root)
  return combine(root)
}
