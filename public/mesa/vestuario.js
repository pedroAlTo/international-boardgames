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

const designs = {galera, gafas, corona, aventura, fiesta, cosmos, bruja}
export function outfit(style) {
  const root = new T.Group()
  root.name = 'vestuario'
  if (Object.hasOwn(designs, style)) designs[style](root)
  return combine(root)
}
