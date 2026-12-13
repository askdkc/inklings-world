import * as T from 'three'
import { group, mesh, ring, box, drum, ball, lit, glow, batch } from './shapes.js'

const black = 0x141027,
  steel = 0x423964,
  gold = 0xffae12
const palettes = [
  [0xe61066, 0xff7795, 0xffde31],
  [0x4735f4, 0x9e72ff, 0x20fff2],
  [0x8717e4, 0xff43b7, 0xff8324],
  [0xe32922, 0xff9033, 0xffff48],
]

function crown(head) {
  const cap = group(head, -0.64, 2.06, 0)
  cap.rotation.z = 0.24
  cap.rotation.y = 0.2
  drum(cap, gold, 0, 0, 0, 0.92, 0.55, 1.04, 12)
  drum(cap, black, 0, -0.24, 0, 0.98, 0.12, 0.98, 24)
  drum(cap, lit(0xffed69), 0, -0.17, 0, 0.98, 0.07)
  for (let i = 0; i < 7; i++) {
    const tooth = group(cap)
    tooth.rotation.y = (i * Math.PI * 2) / 7
    const tip = drum(tooth, gold, 0, 0.53, 1.05, 0.56, 0.89, 0, 4)
    tip.rotation.x = 0.23
    ball(tooth, 0xffd840, 0, 0.96, 1.14, 0.135)
    box(tooth, i === 0 ? 0xff1259 : 0xffe46a, 0, 0.09, 1.05, 0.24, 0.24, 0.09, 0.03).rotation.z = Math.PI / 4
  }
}

function tentacle(root, side, index, body, light) {
  const paths = [
    [
      [1, 0.15, 0],
      [2.9, 0.3, -0.4],
      [4, 1.64, -0.45],
      [5.36, 1.74, -0.35],
      [5.84, 1, -0.3],
      [5.56, 0.67, -0.2],
    ],
    [
      [1, -0.45, 0.3],
      [3.5, -1.32, 0.48],
      [5.44, -1.62, 1],
      [6.22, -0.53, 1.16],
      [6.06, 0.18, 1.15],
    ],
    [
      [0.84, -0.9, 0.4],
      [2.05, -1.97, 1.18],
      [3.42, -2.94, 1.75],
      [4.29, -2.68, 2],
      [4.33, -2.17, 2.1],
    ],
    [
      [0.22, -1.14, 0.46],
      [0.75, -2.5, 1],
      [1.46, -3.43, 1.47],
      [1.08, -3.94, 1.58],
      [0.56, -3.76, 1.8],
    ],
  ]
  const arm = group(root)
  const curve = new T.CatmullRomCurve3(paths[index].map(([x, y, z]) => new T.Vector3(side * x, y, z)))
  const geo = new T.TubeGeometry(curve, 44, 1, 16, false)
  const pos = geo.attributes.position
  const radius = (t) => 0.085 + (0.84 - 0.07 * index) * (1 - t) ** 0.74
  const v = new T.Vector3()
  for (let i = 0; i <= 44; i++) {
    const t = i / 44,
      center = curve.getPointAt(t)
    for (let j = 0; j <= 16; j++) {
      const a = i * 17 + j
      v.fromBufferAttribute(pos, a).sub(center).multiplyScalar(radius(t)).add(center)
      pos.setXYZ(a, v.x, v.y, v.z)
    }
  }
  geo.computeVertexNormals()
  mesh(arm, geo, body)
  const end = curve.getPoint(1)
  ball(arm, body, ...end.toArray(), 0.09)
  for (let i = 0; i < 7; i++) {
    const t = 0.27 + i * 0.102,
      r = radius(t)
    const center = curve.getPointAt(t),
      dir = curve.getTangentAt(t)
    const normal = new T.Vector3(dir.y * side, -dir.x * side, 1.5)
    normal.addScaledVector(dir, -normal.dot(dir)).normalize()
    center.addScaledVector(normal, r * 0.93)
    const sucker = group(arm, ...center.toArray())
    sucker.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
    ball(sucker, light, 0, 0, 0, r * 0.49, r * 0.49, r * 0.23)
    ball(sucker, 0x8b1445, 0, 0, r * 0.175, r * 0.275, r * 0.275, r * 0.08)
  }
  batch(arm)
  return arm
}

export function makeBoss(parent, variant) {
  const [body, light, energy] = palettes[variant]
  const root = group(parent),
    head = group(root),
    arms = []
  const electric = lit(energy)
  ball(head, body, 0, 0.22, 0, 2.61, 2.25, 2.14)
  ball(head, black, 0, -0.02, 1.19, 2.42, 1.37, 1.24)
  // An inset visor with asymmetric, slanted pupils and LED strips at the temples.
  for (const s of [-1, 1]) {
    const eye = group(head, s * 0.92, 0.05, 2.3)
    eye.rotation.y = s * 0.25
    eye.rotation.z = s * 0.37
    ball(eye, electric, 0, -0.12, 0, 0.67, 0.47, 0.14)
    box(eye, lit(0x100c20), 0, 0.34, 0.01, 1.58, 0.52, 0.31, 0.15)
    ball(eye, lit(0xfff7c8), -s * 0.25, -0.19, 0.14, 0.15, 0.16, 0.025)
    glow(eye, energy, 0, -0.23, 0.25, 1.82, 0.38)
    const pad = group(head, s * 2.44, 0.12, 0)
    pad.rotation.z = -s * 1.44
    drum(pad, black, 0, 0, 0, 1.12, 0.58, 1.09)
    drum(pad, steel, 0, 0.36, 0, 1.04, 0.27, 0.97)
    drum(pad, electric, 0, 0.54, 0, 0.88, 0.14)
    drum(pad, black, 0, 0.69, 0, 0.86, 0.22, 0.7)
    drum(pad, body, 0, 0.86, 0, 0.56, 0.15, 0.45)
    for (let i = -1; i <= 1; i++) box(pad, electric, i * 0.18, 0.97, 0, 0.1, 0.04, 0.45 - 0.12 * Math.abs(i))
    for (let i = 0; i < 3; i++) {
      const x = s * (1.55 + 0.27 * i)
      ball(head, light, x, 1.35 - i * 0.19, 1.13 - i * 0.095, 0.15 - i * 0.025)
    }
    if (variant === 1) {
      const wing = group(head, s * 2, -0.21, -0.55)
      drum(wing, body, 0, 2.4, 0, 1.85, 5.8, 0.04, 4).rotation.z = 0.28 * s
      wing.rotation.z = -s * 1.05
      box(wing, electric, 0, 1.5, 1, 0.22, 3, 0.18, 0.05)
    }
    if (variant >= 2) {
      for (let i = 0; i < (variant === 3 ? 5 : 3); i++) {
        const spike = group(head, 0, 0, -0.92)
        spike.rotation.z = -s * (0.34 + i * 0.48)
        drum(spike, gold, 0, 3.4, 0, 0.66, 3.3, 0, 5)
      }
    }
    for (let i = 0; i < 4; i++) arms.push(tentacle(root, s, i, body, light))
  }
  if (variant !== 1) crown(head)
  for (let i = 0; i < 7; i++) {
    box(head, electric, (i - 3) * 0.19, -0.89, 2.16, 0.112, 0.15 + 0.18 * Math.cos(i * 2) ** 2, 0.08, 0.03)
  }
  batch(head)
  const flash = glow(root, 0xffe5bf, 0, 0, 2.6, 7, 0)
  return {
    root,
    pose(t, hit) {
      head.rotation.z = 0.043 * Math.sin(2 * t)
      for (const [i, arm] of arms.entries()) {
        arm.rotation.z = 0.095 * Math.sin(t * 2.2 + i * 1.56)
        arm.rotation.x = 0.14 * Math.sin(t * 1.7 + i * 1.9)
      }
      flash.material.opacity = hit * 4
    },
  }
}
