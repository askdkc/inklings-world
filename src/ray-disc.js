import { BufferGeometry, Float32BufferAttribute, Euler, Quaternion, Vector3 } from 'three'

const span = 6.8
const { sin, cos, PI, exp, abs } = Math

export function bank(t) {
  return new Euler(0.93 + 0.087 * sin(t * 2.8), 0.19 * sin(t * 1.4), 0.13 * sin(t * 1.7), 'ZXY')
}

// Each section spans the leading edge, domed back, trailing edge and pale belly.
// A travelling wave moves from the shoulders out to the flexible wing tips.
export function disc(columns, rings) {
  const geo = new BufferGeometry()
  const rest = [],
    uv = [],
    top = [],
    bottom = [],
    waves = []
  for (let i = 0; i <= columns; i++) {
    const x = ((2 * i) / columns - 1) * span
    const s = abs(x) / span
    const nose = exp(-((x / 1.08) ** 2))
    const front = 2.62 - 3.95 * s ** 1.45 + 0.63 * nose
    const rear = -1.33 - 1.27 * (1 - s) ** 2.3 - 0.42 * sin(PI * s) - 0.24 * nose
    const depth = (front - rear) / 2
    const thickness = (0.19 + 0.69 * exp(-((x / 1.95) ** 2))) * (1 - s ** 3) ** 0.65
    for (let j = 0; j <= rings; j++) {
      const angle = (j * 2 * PI) / rings
      const z = front - depth * (1 - cos(angle))
      const y = thickness * sin(angle) * (1 + 0.22 * cos(angle)) + 0.22 * s ** 2
      rest.push(x, y, z)
      uv.push(0.5 + x / 14, 0.5 + z / 7)
      waves.push(1.85 * s ** 1.72, -3.2 * s + 0.54 * z)
      if (i < columns && j < rings) {
        const a = i * (rings + 1) + j,
          b = a + rings + 1
        const surface = j < rings / 2 ? top : bottom
        surface.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }
  const position = new Float32BufferAttribute(rest, 3)
  geo.setAttribute('position', position)
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex([...top, ...bottom])
  geo.addGroup(0, top.length, 0)
  geo.addGroup(top.length, bottom.length, 1)
  return {
    geo,
    update(t) {
      for (let k = 0; k < position.count; k++) {
        position.setY(k, rest[3 * k + 1] + waves[2 * k] * sin(t * 3.1 + waves[2 * k + 1]))
      }
      position.needsUpdate = true
    },
  }
}

// Use a coarser copy of the same swimming surface for hit tests.
const hull = disc(32, 16)
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3(),
  point = new Vector3()
export function intersectDisc(ray, t) {
  const tilt = new Quaternion().setFromEuler(bank(t)).invert()
  const local = ray.clone()
  local.origin.applyQuaternion(tilt)
  local.direction.applyQuaternion(tilt)
  hull.update(t)
  const {
    index,
    attributes: { position },
  } = hull.geo
  let nearest = Infinity
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(position, index.getX(i))
    b.fromBufferAttribute(position, index.getX(i + 1))
    c.fromBufferAttribute(position, index.getX(i + 2))
    if (local.intersectTriangle(a, b, c, false, point)) {
      nearest = Math.min(nearest, local.origin.distanceTo(point))
    }
  }
  return nearest
}
