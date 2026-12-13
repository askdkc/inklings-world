import * as T from 'three'
import { group, mesh, ball, ring, lit, texture, batch, glow } from './shapes.js'
import { squid, squidSkin, suckerField } from './squid.js'
import { makeStingray } from './boss.js'

const tau = 2 * Math.PI
const vec = (p) => new T.Vector3(...p)
const { sin, cos } = Math

// Rings normal to a curved spine. Width and depth follow separate anatomical profiles.
function body(parent, material, sections, steps = 70, sides = 32, ripple = () => 1) {
  const path = new T.CatmullRomCurve3(sections.map((p) => vec(p.slice(0, 3))))
  const profile = new T.CatmullRomCurve3(sections.map((p, i) => new T.Vector3(p[3], p[4] ?? p[3], i)))
  const geometry = new T.PlaneGeometry(1, 1, steps, sides)
  const pos = geometry.attributes.position
  const normal = new T.Vector3(),
    binormal = new T.Vector3()
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      c = path.getPoint(t),
      d = path.getTangent(t)
    const r = profile.getPoint(t)
    normal.set(-d.y, d.x, 0).normalize()
    binormal.crossVectors(d, normal)
    for (let j = 0; j <= sides; j++) {
      const a = (tau * j) / sides
      const v = c
        .clone()
        .addScaledVector(normal, cos(a) * Math.max(0.003, r.x) * ripple(t, a))
        .addScaledVector(binormal, sin(a) * Math.max(0.003, r.y) * ripple(t, a))
      pos.setXYZ(i + j * (steps + 1), v.x, v.y, v.z)
    }
  }
  geometry.computeVertexNormals()
  return mesh(parent, geometry, material)
}
function cord(parent, material, points, radius, steps = 26) {
  return mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)), steps, radius, 7), material)
}
function skin(base, spots, scale = false) {
  const map = texture(1024, 512, (ctx) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 1024, 512)
    if (scale) {
      for (let y = 0; y < 540; y += 14)
        for (let x = y % 28 ? 12 : 0; x < 1050; x += 24) {
          ctx.beginPath()
          ctx.arc(x, y, 12, -1.22, 1.22)
          ctx.strokeStyle = '#070f29a0'
          ctx.lineWidth = 3
          ctx.stroke()
          ctx.strokeStyle = '#addbd999'
          ctx.lineWidth = 1
          ctx.stroke()
        }
    }
    for (let i = 0; i < 19000; i++) {
      const r = 0.5 + Math.random() ** 6 * (i < 550 ? 13 : 3)
      ctx.fillStyle = spots[i % spots.length]
      ctx.beginPath()
      ctx.arc(Math.random() * 1024, Math.random() * 512, r, 0, tau)
      ctx.fill()
    }
  })
  return new T.MeshPhongMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.034,
    side: T.DoubleSide,
    shininess: 26,
    specular: 0x444453,
  })
}
function eye(parent, x, y, z, r, iris) {
  const eye = group(parent, x, y, z)
  eye.scale.setScalar(r)
  ball(eye, 0x111223, 0, 0, 0, 1, 1, 0.57)
  ball(eye, iris, 0, 0, 0.28, 0.89, 0.89, 0.39)
  ring(eye, 0x30221c, 0, 0, 0.43, 0.86, 0.048)
  ball(eye, 0x010309, 0, 0, 0.49, 0.59, 0.65, 0.283)
  ball(eye, lit(0xf4ffff), -0.24, 0.32, 0.76, 0.132)
  ball(eye, lit(0x81bec8), -0.06, 0.45, 0.74, 0.047)
}
// A translucent membrane supported by fin rays.
function fin(parent, base, tip, color, ray) {
  const fan = group(parent, ...base)
  const edge = new T.CatmullRomCurve3(tip.map(vec))
  const geo = new T.PlaneGeometry(1, 1, 36, 8),
    pos = geo.attributes.position
  for (let i = 0; i <= 36; i++) {
    const t = i / 36,
      outer = edge.getPoint(t)
    const points = []
    for (let j = 0; j <= 8; j++) {
      const v = outer.clone().multiplyScalar(j / 8)
      v.z += sin((j * Math.PI) / 8) * 0.116 + (sin(i * Math.PI * 0.66) * 0.042 * j) / 8
      pos.setXYZ(i + j * 37, v.x, v.y, v.z)
      points.push(v.toArray())
    }
    if (i % 3 === 0) cord(fan, ray, points, 0.022, 8)
  }
  geo.computeVertexNormals()
  mesh(fan, geo, new T.MeshPhongMaterial({ color, transparent: true, opacity: 0.82, side: T.DoubleSide }))
  batch(fan)
  return fan
}
function jelly(root) {
  const bell = group(root)
  const glass = new T.MeshPhongMaterial({
    color: 0x52b5ff,
    emissive: 0x141355,
    transparent: true,
    opacity: 0.52,
    side: T.DoubleSide,
    depthWrite: false,
    shininess: 68,
    specular: 0xffffff,
  })
  const vein = new T.MeshBasicMaterial({ color: 0xa4ffff })
  const tissue = new T.MeshPhongMaterial({ color: 0x9756ee, emissive: 0x370966, side: T.DoubleSide })
  function surface(a, t) {
    const theta = t * 1.7,
      r = 3.32 * sin(theta) * (1 + 0.032 * cos(16 * a) + 0.014 * cos(32 * a))
    return [r * cos(a), 0.55 + 2.61 * cos(theta) + 0.19 * cos(16 * a) * t ** 6, r * sin(a)]
  }
  const shell = new T.PlaneGeometry(1, 1, 192, 36)
  for (let j = 0; j <= 36; j++)
    for (let i = 0; i <= 192; i++)
      shell.attributes.position.setXYZ(i + 193 * j, ...surface((tau * i) / 192, j / 36))
  shell.computeVertexNormals()
  mesh(bell, shell, glass)
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    cord(
      bell,
      vein,
      Array.from({ length: 14 }, (_, j) => surface(a, j / 13)),
      0.024,
    )
    const fold = group(bell)
    fold.rotation.y = -a
    ball(fold, tissue, 1.48, 0.83, 0, 1.24, 0.64, 0.47).rotation.z = -0.24
    for (let j = 0; j < 6; j++) {
      const point = surface(a + (j * tau) / 96, 1)
      ball(bell, vein, ...point, 0.071 + 0.038 * sin(j * 1.5))
    }
  }
  cord(
    bell,
    vein,
    Array.from({ length: 193 }, (_, i) => surface((tau * i) / 192, 1)),
    0.045,
    288,
  )
  ball(bell, 0x471659, 0, 0.45, 0, 1.6, 1.45, 1.6)
  ball(bell, lit(0xffc3df), 0, 0.35, 1.4, 0.63, 0.77, 0.56)
  glow(bell, 0xff5599, 0, 0.25, 2.05, 4)
  batch(bell)
  const streamers = []
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32
    const arm = group(root, 3 * cos(a), 0.33, 3 * sin(a))
    const h = 2.1 + 1.87 * (0.5 + 0.5 * sin(53 * i))
    cord(
      arm,
      i % 3 ? vein : tissue,
      Array.from({ length: 18 }, (_, j) => {
        const u = j / 17
        return [
          u * (0.38 * sin(7 * u + i) + 0.8 * cos(a)),
          -h * u,
          u * (0.36 * cos(8 * u + i) + 0.55 * sin(a)),
        ]
      }),
      i % 3 ? 0.02 : 0.062,
    )
    streamers.push(arm)
  }
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    const arm = group(root, 1.23 * cos(a), 0.55, 1.23 * sin(a))
    body(
      arm,
      tissue,
      Array.from({ length: 22 }, (_, j) => {
        const t = j / 21,
          r = 0.36 * (1 - t ** 2) * (0.9 + 0.28 * sin(j * 2.2))
        return [t * 0.57 * sin(t * 7 + i), -3.85 * t, 0.22 * cos(t * 8 + i), r, r * 0.6]
      }),
      64,
      14,
      (t, a) => 1 + 0.17 * sin(a * 5 + t * 28),
    )
    streamers.push(arm)
  }
  return (t, phase) => {
    const pulse = sin(t * 2.7)
    bell.scale.set(1 + 0.048 * pulse, 1 - 0.1 * pulse, 1 + 0.048 * pulse)
    glass.color.setHex(phase === 2 ? 0xfb387f : 0x52b5ff)
    vein.color.setHex(phase === 2 ? 0xffca82 : 0x94fffc)
    tissue.color.setHex(phase === 2 ? 0xd21b61 : 0x9756ee)
    streamers.forEach((arm, i) => {
      arm.rotation.z = 0.21 * sin(t * 1.8 + i) + 0.13 * pulse * cos((tau * i) / 32)
      arm.rotation.x = 0.16 * cos(t * 2 + i)
    })
  }
}
function coelacanth(root) {
  const fish = group(root)
  const slate = skin('#285378', ['#87c2c888', '#050f2766', '#ffffff34', '#c3e2d3b0'], true)
  const lip = 0x568697
  const torso = body(fish, slate, [
    [-5.1, -0.14, 0, 0.025],
    [-4.85, 0.12, 0, 0.74, 0.62],
    [-4.16, 0.26, 0, 1.26, 1.02],
    [-2.6, 0.16, 0, 1.75, 1.45],
    [-0.8, 0, 0, 1.86, 1.57],
    [1.4, 0.02, 0, 1.54, 1.25],
    [3, 0, 0, 1, 0.78],
    [4.08, 0, 0, 0.7, 0.44],
    [5.94, 0.06, 0, 0.035],
  ])
  torso.material.color.setHex(0xbdd2e5)
  for (const s of [-1, 1]) {
    const face = group(fish)
    face.scale.z = s
    eye(face, -3.96, 0.64, 0.97, 0.355, 0xd6d99b)
    ball(face, 0x102336, -4.65, 0.36, 0.729, 0.1, 0.059, 0.072)
    cord(
      face,
      0x040e1c,
      [
        [-5.08, -0.18, 0.06],
        [-4.84, -0.32, 0.67],
        [-4.12, -0.58, 0.88],
        [-3.51, -0.72, 1.04],
      ],
      0.083,
    )
    cord(
      face,
      lip,
      [
        [-5.08, -0.29, 0.06],
        [-4.78, -0.51, 0.61],
        [-4.17, -0.74, 0.81],
        [-3.53, -0.83, 0.97],
      ],
      0.1,
    )
    for (let j = 0; j < 3; j++) {
      const x = -2.83 + j * 0.2,
        z = 1.36 + j * 0.05
      cord(
        face,
        j ? lip : 0x0d2231,
        [
          [x - 0.37, 1.38, 0.83],
          [x + 0.14, 0.61, z],
          [x + 0.23, -0.2, z + 0.06],
          [x - 0.25, -1.26, 0.94],
        ],
        0.054 - j * 0.01,
      )
    }
  }
  const panel = (base, edge) => fin(fish, base, edge, 0x285072, 0x91b7c1)
  panel(
    [-1.5, 1.36, 0],
    [
      [-0.4, 0.26, 0],
      [0.2, 1.72, 0],
      [1.4, 1.58, 0],
      [2.14, 0.12, 0],
    ],
  )
  for (const s of [1, -1]) {
    panel(
      [2.08, 1.04 * s, 0],
      [
        [0, 0, 0],
        [0.47, 1.06 * s, 0],
        [1.87, 1.02 * s, 0],
        [1.34, -0.29 * s, 0],
      ],
    )
    panel(
      [0.4, -1.44, 0.52 * s],
      [
        [0, 0, 0],
        [1.83, -0.76, 0.55 * s],
        [2.08, -0.17, 0.46 * s],
        [1.21, 0.42, 0],
      ],
    )
  }
  const flipper = panel(
    [-2.14, -0.36, 1.38],
    [
      [0.17, 0.29, 0.08],
      [2.51, -0.6, 0.62],
      [2.36, -1.42, 0.83],
      [1.67, -1.84, 0.66],
      [0.15, -0.49, 0.03],
    ],
  )
  const tail = group(fish, 3.65, 0, 0)
  for (const s of [1, -1]) {
    fin(
      tail,
      [0, 0, 0],
      [
        [0.15, 0.59 * s, 0],
        [1.53, 1.79 * s, 0],
        [2.26, 1.48 * s, 0],
        [2.3, 0.31 * s, 0],
        [0.55, 0.04, 0],
      ],
      0x224f71,
      lip,
    )
  }
  fin(
    tail,
    [1.36, 0, 0],
    [
      [0.32, 0.28, 0],
      [1.19, 0.37, 0],
      [1.27, -0.26, 0],
      [0.24, -0.32, 0],
    ],
    0x458896,
    lip,
  )
  return (t) => {
    fish.rotation.y = 0.34 + 0.12 * sin(t * 1.8)
    fish.rotation.z = 0.052 * sin(t * 1.4)
    tail.rotation.y = 0.6 * sin(t * 4)
    flipper.rotation.x = 0.35 * cos(t * 3)
  }
}
function seahorse(root) {
  const trunk = group(root)
  const amber = skin('#d8821b', ['#fff5ac66', '#70291376', '#fccf6ab0'])
  const ridge = 0xf8b147
  const shape = [
    [-0.64, 2.62, 0, 0.51],
    [0.28, 2.59, 0, 0.71],
    [0.81, 1.98, 0, 0.64],
    [0.7, 1.19, 0, 0.61],
    [0.08, 0.41, 0, 1.03, 0.8],
    [-0.06, -0.49, 0, 1.14, 0.86],
    [0.45, -1.34, 0, 0.8, 0.69],
    [1.27, -1.96, 0, 0.5],
    [1.59, -2.84, 0, 0.36],
    [1.04, -3.52, 0, 0.27],
    [0.06, -3.47, 0, 0.23],
    [-0.27, -2.84, 0, 0.18],
    [0.12, -2.34, 0, 0.147],
    [0.68, -2.46, 0, 0.105],
    [0.69, -2.92, 0, 0.07],
    [0.37, -2.92, 0, 0.012],
  ]
  body(trunk, amber, shape, 196, 32, (t, a) => 1 + 0.057 * cos(8 * a) + 0.04 * cos(26 * t * tau))
  const head = group(trunk, -0.63, 2.55, 0)
  ball(head, amber, 0, 0, 0, 1, 0.88, 0.73)
  body(head, amber, [
    [-0.5, -0.18, 0, 0.51],
    [-1, -0.4, 0, 0.31],
    [-1.92, -0.83, 0, 0.208],
    [-2.21, -0.94, 0, 0.282],
  ])
  ball(head, 0x431b10, -2.22, -0.95, 0, 0.08, 0.21, 0.22).rotation.z = 0.41
  eye(head, -0.39, 0.098, 0.695, 0.262, 0xffbc3f)
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    body(
      head,
      ridge,
      [
        [0.2, 0.5, 0, 0.36],
        [0.25 + 0.28 * cos(a), 0.99, 0.22 * sin(a), 0.173],
        [0.35 + 0.58 * cos(a), 1.39 + 0.14 * cos(4 * a), 0.43 * sin(a), 0.015],
      ],
      12,
      8,
    )
  }
  for (let i = 0; i < 11; i++) {
    const [x, y, z, r] = shape[i]
    const [nx, ny] = shape[i + 1]
    const a = Math.atan2(ny - y, nx - x)
    const band = ring(trunk, ridge, x, y, z, r, 0.042)
    band.rotation.set(0, Math.PI / 2, a, 'ZXY')
    band.scale.x = (shape[i][4] ?? r) / r
    if (i < 8) {
      const spike = group(trunk, x, y, 0)
      spike.rotation.z = a + Math.PI / 2
      body(
        spike,
        ridge,
        [
          [r * 0.86, 0, 0, 0.17],
          [r + 0.12, 0, 0, 0.105],
          [r + 0.375, 0.1, 0, 0.005],
        ],
        10,
        8,
      )
    }
  }
  batch(trunk)
  const dorsal = fin(
    root,
    [0.89, 0.25, 0],
    [
      [0, 0.57, 0],
      [1.12, 1.16, 0],
      [1.61, -0.33, 0],
      [1.34, -1.23, 0],
      [0.22, -1.09, 0],
    ],
    0xff9f32,
    0xffed94,
  )
  return (t) => {
    root.rotation.z = sin(2 * t) * 0.082
    trunk.rotation.y = 0.21 + 0.12 * sin(t * 1.6)
    dorsal.rotation.y = 0.48 * sin(19 * t)
  }
}
export function model(parent, id) {
  if (id === 'stingray') return makeStingray(parent)
  const root = group(parent)
  const animate = { jelly, fish: coelacanth, horse: seahorse, squid }[id](root)
  const flash = glow(root, 0xffdfcf, 0, 0, 3.1, 6, 0)
  return {
    root,
    pose(t, hit, phase, open) {
      animate(t, phase, open)
      flash.material.opacity = hit * 4
    },
  }
}

// The arm grows along its centreline. Its coils stay attached to the struggling prey.
export function snare(parent) {
  const root = group(parent)
  const wrap = group(root)
  const path = []
  for (let i = 0; i <= 54; i++) {
    const t = i / 54,
      a = t * 2.15 * tau + Math.PI
    const r = 1.57 - 0.31 * t
    path.push([r * cos(a), -1.4 + t * 2.58, r * sin(a), 0.52 - 0.27 * t])
  }
  const coil = body(wrap, squidSkin(), path, 162, 16)
  // Order triangles along the arm rather than around each cross section.
  const geo = coil.geometry,
    index = []
  for (let i = 0; i < 162; i++)
    for (let j = 0; j < 16; j++) {
      const k = i + j * 163
      index.push(k, k + 163, k + 1, k + 163, k + 164, k + 1)
    }
  geo.setIndex(index)
  const cups = suckerField(wrap, path.length * 2)
  for (const [i, [x, y, z, r]] of path.entries()) {
    for (const side of [-1, 1]) {
      const normal = new T.Vector3(x, side * 0.65, z).normalize()
      const point = new T.Vector3(x, y, z).addScaledVector(normal, r)
      cups.place(2 * i + (side + 1) / 2, point, normal, r * 0.32)
    }
  }
  const stem = mesh(root, new T.CylinderGeometry(0.51, 0.9, 1, 22, 24, true), squidSkin())
  const joint = ball(root, squidSkin(), 0, 0, 0, 0.52)
  const end = ball(wrap, squidSkin(), 0, 0, 0, 0.25)
  const spine = new T.CatmullRomCurve3(path.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const vertices = stem.geometry.attributes.position
  const rest = vertices.clone()
  const base = new T.Vector3(-3.8, -0.3, 1.2),
    tip = new T.Vector3()
  const pool = ball(root, lit(0x1d0929), base.x, 0.035, base.z, 1.9, 0.073, 1.6)
  const ripple = ring(root, lit(0xff8636), base.x, 0.1, base.z, 1.4, 0.047)
  ripple.rotation.x = -Math.PI / 2
  return {
    root,
    pose(prey, rise, curl, withdraw) {
      const scale = prey.scale.x
      wrap.position.copy(prey.position)
      wrap.rotation.copy(prey.rotation)
      wrap.scale.copy(prey.scale)
      tip.copy(spine.points[0]).multiplyScalar(scale).applyQuaternion(prey.quaternion).add(prey.position)
      joint.position.copy(tip)
      joint.position.y = base.y + (tip.y - base.y) * rise
      joint.scale.setScalar(0.52 * scale * rise)
      end.visible = curl > 0
      spine.getPoint(curl, end.position)
      end.scale.setScalar(0.52 - 0.27 * curl)
      for (let i = 0; i < rest.count; i++) {
        const t = rest.getY(i) + 0.5
        const r = (1 - withdraw) * (1 - (1 - scale) * t)
        vertices.setXYZ(
          i,
          base.x + (tip.x - base.x) * t + rest.getX(i) * r - 0.58 * sin(Math.PI * t) * rise,
          base.y + (tip.y - base.y) * rise * t,
          base.z + (tip.z - base.z) * t + rest.getZ(i) * r,
        )
      }
      vertices.needsUpdate = true
      stem.geometry.computeVertexNormals()
      stem.frustumCulled = false
      stem.visible = withdraw < 1
      const poolSize = rise * (1 - withdraw)
      pool.scale.set(1.7 * poolSize, 0.065, 1.7 * poolSize)
      ripple.scale.setScalar(poolSize * 1.26)
      geo.setDrawRange(0, Math.round(162 * curl) * 96)
      cups.update(2 * Math.round(curl * path.length))
    },
  }
}
