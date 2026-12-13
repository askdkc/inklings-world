import * as T from 'three'
import { group, mesh, ball, lit, glow, texture } from './shapes.js'
import { bank, disc } from './ray-disc.js'

const { sin, cos, PI } = Math

function spottedSkin() {
  const map = texture(1536, 768, (ctx, w, h) => {
    const blue = ctx.createLinearGradient(0, 0, w, 0)
    for (const [u, color] of [
      [0, '#081533'],
      [0.18, '#114e68'],
      [0.42, '#092448'],
      [0.5, '#185a73'],
      [0.58, '#092448'],
      [0.82, '#114e68'],
      [1, '#081533'],
    ])
      blue.addColorStop(u, color)
    ctx.fillStyle = blue
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 45000; i++) {
      ctx.fillStyle = i % 2 ? '#07142a50' : '#cdfaff24'
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2)
    }
    for (let y = 0; y < h + 40; y += 42) {
      for (let x = 0; x < w + 40; x += 45) {
        const px = x + Math.random() * 26,
          py = y + Math.random() * 23
        if (Math.random() < 0.2 || (Math.abs(px - w / 2) < 125 && py < 250)) continue
        const r = 3 + Math.random() ** 1.6 * 12
        ctx.beginPath()
        ctx.ellipse(px, py, r, r * 0.88, 0, 0, PI * 2)
        ctx.lineWidth = 3.2
        ctx.strokeStyle = '#071029'
        ctx.stroke()
        ctx.fillStyle = Math.random() < 0.3 ? '#5cd8e9' : '#e4fff3'
        ctx.fill()
      }
    }
  })
  return new T.MeshPhongMaterial({ map, bumpMap: map, bumpScale: 0.012, shininess: 32, specular: 0x2b3742 })
}

function tail(parent) {
  const steps = 52,
    segments = 10
  const geometry = new T.PlaneGeometry(1, 1, segments, steps)
  const { position } = geometry.attributes
  const curve = new T.CatmullRomCurve3(
    [
      [0, 0, -2.35],
      [0, -0.1, -3.4],
      [0.6, -0.16, -5.5],
      [2.7, 0.18, -6.5],
      [5.2, -0.42, -7.3],
      [7.8, -1.4, -8],
      [10, -1, -9.6],
    ].map((p) => new T.Vector3(...p)),
  )
  const map = texture(16, 512, (ctx) => {
    ctx.fillStyle = '#0a1333'
    ctx.fillRect(0, 0, 16, 512)
    for (let i = 0; i < 420; i += 43) {
      ctx.fillStyle = '#a6d9e6'
      ctx.fillRect(0, i, 16, 17)
    }
  })
  const skin = new T.MeshPhongMaterial({ map, side: T.DoubleSide })
  mesh(parent, geometry, skin).frustumCulled = false
  const center = new T.Vector3(),
    tangent = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3()
  return (t) => {
    const sway = sin(t * 1.38)
    curve.points[3].x = 2.7 + 0.55 * sway
    curve.points[4].x = 5.2 + 1.1 * sin(t * 1.38 - 0.8)
    curve.points[5].y = -1.4 + 1.12 * sin(t * 1.38 - 1.6)
    curve.points[6].y = -0.65 + 1.65 * sin(t * 1.38 - 2.2)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        r = 0.038 + 0.128 * (1 - u) + 0.22 * (1 - u) ** 12
      curve.getPoint(u, center)
      curve.getTangent(u, tangent)
      right.set(-tangent.z, 0, tangent.x).normalize()
      up.crossVectors(right, tangent)
      for (let j = 0; j <= segments; j++) {
        const angle = (2 * PI * j) / segments
        const x = cos(angle) * r,
          y = sin(angle) * r
        position.setXYZ(
          i * (segments + 1) + j,
          center.x + x * right.x + y * up.x,
          center.y + y * up.y,
          center.z + x * right.z + y * up.z,
        )
      }
    }
    position.needsUpdate = true
    geometry.computeVertexNormals()
  }
}

export function makeStingray(parent) {
  const root = group(parent)
  const body = group(root)
  const { geo, update } = disc(88, 40)
  const back = spottedSkin()
  const belly = new T.MeshPhongMaterial({ color: 0xc5e6ed, shininess: 12 })
  body.add(new T.Mesh(geo, [back, belly]))
  const swimTail = tail(body)
  for (const side of [-1, 1]) {
    const eye = group(body, side * 0.94, 0.61, 1.65)
    eye.scale.setScalar(0.87)
    eye.rotation.x = -0.59
    eye.rotation.y = side * 0.38
    ball(eye, 0x0c3041, 0, 0, 0, 0.45, 0.43, 0.49)
    ball(eye, 0x04101a, 0, 0, 0.22, 0.34, 0.32, 0.36)
    ball(eye, 0xf69d1d, 0, 0, 0.37, 0.29, 0.255, 0.245)
    ball(eye, 0x020619, 0, 0, 0.51, 0.222, 0.145, 0.14)
    ball(eye, lit(0xe4ffff), -side * 0.087, 0.09, 0.62, 0.054)
    // Paired openings just behind the eyes and five ventral gill slits.
    ball(body, 0x081429, side * 1.08, 0.696, 0.96, 0.17, 0.048, 0.255)
    for (let j = 0; j < 5; j++) ball(body, 0x314962, side * 1.13, -0.674, 0.97 - j * 0.25, 0.27, 0.056, 0.046)
  }
  const flash = glow(root, 0x82faff, 0, 0, 2.6, 6, 0)
  return {
    root,
    pose(t, hit) {
      body.rotation.copy(bank(t))
      update(t)
      geo.computeVertexNormals()
      swimTail(t)
      flash.material.opacity = hit * 4
    },
  }
}
