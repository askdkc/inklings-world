import * as T from 'three'
import { group, mesh, ball, texture } from './shapes.js'

const { sin, cos, PI } = Math
const tau = PI * 2
const V = T.Vector3
const curve = (points) => new T.CatmullRomCurve3(points.map((p) => new V(...p)))
const smooth = T.MathUtils.smoothstep

// Tileable optical-density field. Low frequencies break up the pigment, high
// frequencies pick up the point-like chromatophores under the glossy film.
function pigment() {
  let seed = 64718
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const map = texture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    const tile = document.createElement('canvas')
    const c = tile.getContext('2d')
    for (const [size, weight] of [
      [8, 0.21],
      [16, 0.15],
      [32, 0.13],
      [64, 0.11],
      [128, 0.095],
      [256, 0.09],
      [512, 0.08],
      [1024, 0.12],
    ]) {
      tile.width = tile.height = size + 2
      const img = c.createImageData(size + 2, size + 2)
      const samples = Uint8Array.from({ length: size * size }, () => 255 * rand())
      for (let y = 0; y < size + 2; y++)
        for (let x = 0; x < size + 2; x++) {
          const i = (y * (size + 2) + x) * 4
          const sample = samples[(y % size) * size + (x % size)]
          img.data[i] = img.data[i + 1] = img.data[i + 2] = sample
          img.data[i + 3] = 255
        }
      c.putImageData(img, 0, 0)
      ctx.globalAlpha = weight
      ctx.drawImage(tile, -w / size, -h / size, w * (1 + 2 / size), h * (1 + 2 / size))
    }
  })
  map.colorSpace = T.NoColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

let dermis
export function squidSkin() {
  if (dermis) return dermis
  const map = pigment()
  dermis = new T.MeshPhongMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.017,
    shininess: 56,
    specular: 0x68828b,
    side: T.DoubleSide,
  })
  dermis.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      float density = texture2D(map, vMapUv).r;
      float grain = texture2D(map, vMapUv * vec2(6.,4.)).r;
      float fleck = smoothstep(.552,.61, density*.78+grain*.22);
      vec3 copper=mix(vec3(.068,.011,.009),vec3(.61,.16,.055),smoothstep(.33,.65,density));
      vec3 pearl=mix(vec3(.26,.19,.143),vec3(.7,.69,.61),smoothstep(.35,.69,grain));
      diffuseColor.rgb *= mix(copper,pearl,fleck)*(.46+1.08*grain);
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      vec3 V=normalize(vViewPosition);
      float rim=pow(max(0.,1.-abs(dot(normal,V))),2.4);
      vec3 R=reflect(-V,normal);
      float glint=pow(max(dot(R,normalize(vec3(-.64,.67,.37))),0.),20.);
      float stripe=exp(-abs(R.x+.57*R.y-.33)*31.)*smoothstep(.1,.85,R.y);
      vec3 sheen=vec3(.51,.84,.98)*(rim*.24+glint*.42+stripe*.39);
      outgoingLight=outgoingLight*vec3(.86,.91,.94)+sheen;
      #include <opaque_fragment>
    `,
      )
  }
  return dermis
}

function weldSeam(geo, steps, sides) {
  const n = geo.attributes.normal,
    a = new V(),
    b = new V()
  for (let i = 0; i <= steps; i++) {
    const end = i + sides * (steps + 1)
    a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, end)).normalize()
    n.setXYZ(i, a.x, a.y, a.z)
    n.setXYZ(end, a.x, a.y, a.z)
  }
}

// Sweep an elliptical cross section with a separate radius in each axis.
// The warp function shapes the open mantle rim and the flexible fin edges.
function organ(parent, material, sections, steps = 54, sides = 42, warp = null) {
  const spine = curve(sections.map(([x, y, z]) => [x, y, z]))
  const profile = curve(sections.map((p, i) => [p[3], p[4] ?? p[3], i]))
  const g = new T.PlaneGeometry(1, 1, steps, sides)
  const { position, uv } = g.attributes
  const right = new V(),
    front = new V()
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      p = spine.getPoint(t),
      d = spine.getTangent(t),
      r = profile.getPoint(t)
    right.set(d.y, -d.x, 0).normalize()
    front.crossVectors(right, d)
    for (let j = 0; j <= sides; j++) {
      const a = (j * tau) / sides
      const point = p
        .clone()
        .addScaledVector(right, cos(a) * Math.max(0.002, r.x))
        .addScaledVector(front, sin(a) * Math.max(0.002, r.y))
      warp?.(point, a, t)
      const k = i + j * (steps + 1)
      position.setXYZ(k, point.x, point.y, point.z)
      uv.setXY(k, t, 1 - j / sides)
    }
  }
  g.computeVertexNormals()
  weldSeam(g, steps, sides)
  return mesh(parent, g, material)
}
const dark = () =>
  new T.MeshPhongMaterial({ color: 0x260f16, side: T.DoubleSide, specular: 0x486074, shininess: 70 })

function makeMantle(root) {
  const base = group(root, 0, 0.51, -0.21)
  const shell = group(base)
  const skin = squidSkin()
  const rim = (p, a, t) => {
    const edge = 1 - smooth(t, 0, 0.21)
    p.y += edge * (0.28 * cos(a * 2) - 0.16 * Math.pow(Math.max(sin(a), 0), 22))
    p.x *= 1 + 0.011 * cos(7 * a + t * 4) + 0.004 * sin(25 * a)
  }
  organ(
    shell,
    skin,
    [
      [0, 0, 0, 1.48, 1.27],
      [0, 0.21, 0, 1.52, 1.31],
      [0, 1.35, 0, 1.58, 1.36],
      [0, 3.06, 0, 1.44, 1.27],
      [0.08, 5.12, 0, 1.06, 0.96],
      [0.18, 6.61, 0, 0.65, 0.6],
      [0.22, 7.85, 0, 0.26, 0.23],
      [0.23, 8.3, 0, 0.003],
    ],
    86,
    80,
    rim,
  )
  organ(
    shell,
    dark(),
    [
      [0, 0.008, 0, 1.455, 1.25],
      [0, 0.42, 0, 1.28, 1.15],
      [0, 1.6, 0, 0.01],
    ],
    28,
    64,
    rim,
  )
  // Thin lateral fins run down the distal portion of the mantle.
  const fins = []
  for (const s of [-1, 1]) {
    const fin = organ(
      shell,
      skin,
      [
        [s * 0.74, 4.75, 0, 0.012],
        [s * 1.13, 5.31, -0.06, 0.58, 0.08],
        [s * 1.21, 6.15, 0.05, 0.84, 0.125],
        [s * 0.89, 7.17, 0.02, 0.69, 0.105],
        [s * 0.38, 7.94, 0, 0.38, 0.037],
        [0.22, 8.26, 0, 0.005],
      ],
      52,
      28,
      (p, a, t) => {
        p.z += 0.075 * sin(18 * t + 2 * p.x) * Math.abs(p.x)
      },
    )
    fins.push(fin)
  }
  return (t) => {
    base.rotation.set(-0.65 + 0.074 * sin(t * 1.5), 0, -0.47 + 0.077 * cos(t * 1.16), 'ZXY')
    const pulse = 1 + 0.035 * sin(2.6 * t)
    shell.scale.set(pulse, 1, pulse)
    fins.forEach((fin, i) => (fin.rotation.y = (i ? 1 : -1) * (0.13 * sin(t * 2.5 + i * 0.35))))
  }
}

function makeEyes(head) {
  const irisMap = texture(512, 512, (ctx) => {
    const gradient = ctx.createRadialGradient(237, 238, 127, 256, 256, 258)
    for (const [n, c] of [
      [0, '#1e1715'],
      [0.09, '#957e5f'],
      [0.3, '#dbdfcc'],
      [0.62, '#89a9ad'],
      [0.89, '#4d3730'],
      [1, '#110909'],
    ])
      gradient.addColorStop(n, c)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 540; i++) {
      const a = i * 2.39996
      ctx.strokeStyle = i % 2 ? '#fff3cd50' : '#160e1044'
      ctx.beginPath()
      ctx.moveTo(256 + cos(a) * 120, 256 + sin(a) * 120)
      ctx.lineTo(256 + cos(a + 0.065) * 246, 256 + sin(a + 0.065) * 246)
      ctx.stroke()
    }
  })
  const iris = new T.MeshPhongMaterial({ map: irisMap, shininess: 70, specular: 0x829498 })
  const glass = new T.MeshPhongMaterial({ color: 0x02050b, specular: 0xffffff, shininess: 125 })
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 reflectDir=reflect(-normalize(vViewPosition),normal);
      outgoingLight+=vec3(.06,.23,.33)*smoothstep(.05,.97,reflectDir.y);
      outgoingLight+=vec3(.44,.73,.85)*pow(max(0.,dot(reflectDir,normalize(vec3(-.46,.5,.72)))),34.);
      #include <opaque_fragment>
    `,
    )
  }
  const eyes = []
  for (const side of [-1, 1]) {
    const socket = group(head, side * 1.06, -0.14, 0.53)
    socket.rotation.set(0.09, side * 0.93, -side * 0.12, 'YXZ')
    ball(socket, squidSkin(), 0, 0, -0.16, 0.68, 0.69, 0.49)
    const eye = group(socket, 0, 0, 0.178)
    const disk = new T.SphereGeometry(0.492, 52, 32)
    const { uv, position } = disk.attributes
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) + 0.5, position.getY(i) + 0.5)
    mesh(eye, disk, iris).scale.set(1, 0.945, 0.672)
    ball(eye, glass, -side * 0.028, -0.033, 0.175, 0.361, 0.357, 0.219)
    // The eyelids merge into the skin and draw into a fold behind each eye.
    for (const s of [-1, 1]) {
      const lid = curve([
        [-0.61, -0.077, -0.161],
        [-0.31, s * 0.339, 0.069],
        [0.035, s * 0.423, 0.114],
        [0.36, s * 0.292, 0.081],
        [0.628, -0.041, -0.182],
      ])
      mesh(eye, new T.TubeGeometry(lid, 46, s > 0 ? 0.085 : 0.066, 10), squidSkin())
    }
    eyes.push(eye)
  }
  return (t) =>
    eyes.forEach((eye, i) => {
      eye.rotation.y = sin(t * 1.7 + i * 0.1) * 0.085
      eye.rotation.x = 0.042 * cos(t * 1.28)
    })
}

function makeHead(parent) {
  const head = group(parent)
  const skin = squidSkin()
  organ(
    head,
    skin,
    [
      [0, -1.32, 1, 0.28],
      [0, -0.96, 0.62, 1.08, 0.91],
      [0, -0.34, 0.16, 1.36, 1.1],
      [0, 0.24, -0.11, 1.35, 1.07],
      [0, 0.79, -0.43, 1.32, 1.14],
      [0, 1.31, -0.62, 0.96],
    ],
    62,
    56,
  )
  // Funnel directed toward the arm crown, nested in the ventral notch.
  const funnel = group(head, 0, 0.82, 0.73)
  funnel.rotation.x = -0.32
  organ(
    funnel,
    skin,
    [
      [0, -0.95, 0, 0.231],
      [0, -0.89, 0, 0.24],
      [0, -0.55, 0, 0.265],
      [0, -0.14, 0, 0.43],
      [0, 0.29, 0, 0.46],
      [0, 0.52, 0, 0.1],
    ],
    36,
    32,
  )
  ball(funnel, dark(), 0, -0.951, 0, 0.201, 0.023, 0.195)
  const eyes = makeEyes(head)
  return (t) => {
    eyes(t)
    funnel.scale.x = 1 + 0.13 * cos(2.6 * t)
  }
}

function mouth(root) {
  const cavity = group(root, 0, -1.2, 1.32)
  const beak = dark()
  ball(cavity, new T.MeshPhongMaterial({ color: 0x100509 }), 0, 0, 0, 1.03, 1.02, 0.35)
  const lip = mesh(cavity, new T.TorusGeometry(1, 0.171, 18, 100), squidSkin(), 0, 0, 0.117)
  const pos = lip.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getY(i), pos.getX(i))
    pos.setZ(i, pos.getZ(i) + 0.031 * sin(38 * a) + 0.036 * cos(19 * a))
  }
  lip.geometry.computeVertexNormals()
  const jaws = []
  for (const s of [-1, 1]) {
    const hinge = group(cavity, 0, s * 0.9, 0.18)
    organ(
      hinge,
      beak,
      [
        [0, s * 0.18, -0.04, 0.03],
        [0, 0, 0.08, 0.68, 0.29],
        [0, -s * 0.34, 0.28, 0.49, 0.26],
        [0, -s * 0.67, 0.46, 0.25, 0.19],
        [0, -s * (s === 1 ? 1.03 : 0.86), 0.48, 0.014],
      ],
      32,
      28,
    )
    jaws.push(hinge)
  }
  return (open) => {
    cavity.rotation.x = 0.52 * (1 - open)
    cavity.scale.setScalar(0.43 + open * 0.94)
    jaws.forEach((jaw, i) => (jaw.rotation.x = (i ? 1 : -1) * open * 0.68))
  }
}

// A recessed cup, narrowing stalk and pale rim share one instanced mesh.
export function suckerField(parent, count) {
  const profile = [
    [0.21, -0.54],
    [0.44, -0.22],
    [0.91, 0.32],
    [1, 0.56],
    [0.89, 0.78],
    [0.72, 0.75],
    [0.64, 0.49],
    [0.46, 0.2],
    [0.01, 0.12],
  ]
  const geometry = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    12,
  )
  const colors = []
  const palette = [0x67251c, 0x956359, 0xa69282, 0xe9d7bf, 0xf4edd1, 0x998164, 0x4d2e20, 0x3f2119, 0x271318]
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const tone = palette[i % profile.length]
    colors.push(...new T.Color(tone).toArray())
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const cups = new T.InstancedMesh(
    geometry,
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 32, specular: 0x607478 }),
    count,
  )
  cups.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cups.frustumCulled = false
  parent.add(cups)
  const matrix = new T.Matrix4(),
    scale = new V(),
    orientation = new T.Quaternion(),
    y = new V(0, 1, 0)
  return {
    place(i, point, normal, size) {
      orientation.setFromUnitVectors(y, normal)
      cups.setMatrixAt(i, matrix.compose(point, orientation, scale.setScalar(size)))
    },
    update(n) {
      cups.count = n
      cups.instanceMatrix.needsUpdate = true
    },
  }
}

// Control points for the base, curl and tip in the arm crown's local space.
// The two feeding tentacles extend far beyond the shorter muscular arms.
const limbs = [
  [
    [0.75, -0.56, 0.21],
    [1.82, -1.12, 0.85],
    [3.4, -1.05, 1.33],
    [4.91, -0.1, 1.06],
    [5.65, 1.37, 0.42],
    [5.37, 2.12, -0.48],
    [5.04, 1.94, -1.06],
  ],
  [
    [0.62, -0.71, 0.48],
    [1.61, -1.41, 1.18],
    [2.75, -2.47, 1.55],
    [4.15, -2.98, 1.2],
    [5.16, -2.48, 0.74],
    [5.32, -1.87, 0.63],
    [5.07, -1.66, 0.87],
  ],
  [
    [0.51, -0.72, 0.88],
    [0.92, -1.69, 1.74],
    [1.64, -2.91, 2.24],
    [2.81, -3.63, 2.14],
    [3.42, -3.39, 1.76],
    [3.8, -2.74, 1.56],
    [4.27, -2.34, 1.57],
  ],
  [
    [0.16, -0.76, 0.94],
    [0.38, -1.68, 1.99],
    [0.44, -2.93, 2.79],
    [0.85, -3.7, 3.03],
    [1.41, -3.81, 2.84],
    [1.78, -3.46, 2.44],
    [1.74, -3.1, 1.91],
  ],
  [
    [0.79, -0.73, 0.52],
    [2.52, -1.64, 0.22],
    [4.89, -1.17, -0.82],
    [6.82, 0.28, -1.18],
    [7.51, 2.24, -0.44],
    [6.78, 3.81, 0.94],
    [5.47, 4.08, 2.18],
    [4.28, 3.34, 2.84],
    [3.87, 2.52, 3.09],
  ],
]
const axis = new V(0, 0, 1)
function limb(parent, side, index, material) {
  const long = index === 4,
    steps = long ? 112 : 76,
    sides = 18
  const controls = limbs[index].map(([x, y, z]) => new V(side * x, y, z))
  const path = new T.CatmullRomCurve3(controls.map((p) => p.clone()))
  const geo = new T.PlaneGeometry(1, 1, steps, sides)
  const { position, uv } = geo.attributes
  position.setUsage(T.DynamicDrawUsage)
  const colors = new Float32Array(position.count * 3)
  const radii = []
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const r = long
      ? 0.269 - 0.174 * smooth(u, 0, 0.44) + 0.226 * smooth(u, 0.68, 0.81) - 0.32 * smooth(u, 0.84, 1)
      : 0.499 * (1 - u) ** 1.17 + 0.009
    radii.push(r)
    for (let j = 0; j <= sides; j++) {
      const a = (j * tau) / sides
      const k = i + j * (steps + 1)
      uv.setXY(k, u * (long ? 2.6 : 1.4), j / sides + 0.11 * index)
      const occlusion = 0.44 + 0.56 * smooth(u, 0, 0.26)
      const ventral = smooth(cos(a), 0.43, 0.8) * (long ? smooth(u, 0.61, 0.78) : 1)
      colors.set(
        [0.88 + ventral * 0.7, 0.76 + ventral * 2.44, 0.68 + ventral * 3.36].map((c) => c * occlusion),
        3 * k,
      )
    }
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const skin = mesh(parent, geo, material)
  skin.frustumCulled = false
  const frames = Array.from({ length: steps + 1 }, () => new V())
  const direction = new V(),
    radial = new V(),
    tangent = new V(),
    across = new V(),
    p = new V(),
    cupNormal = new V()
  const phase = index * 1.87 + side * 0.83
  // Sweep cross sections along each flexing centreline. Project the previous
  // frame onto the next normal plane to prevent flips where the arm curls.
  return (time, open, cups, offset) => {
    path.points.forEach((point, i) => {
      const u = i / (controls.length - 1)
      const wave = time * 1.68 + phase - u * 6.1
      point.copy(controls[i])
      point.x += u * (0.56 * sin(wave) + 0.27 * cos(0.58 * wave + phase))
      point.y += u * (0.48 * cos(wave * 0.97) + 0.16 * side) + (0.13 * sin(wave) * i) / (i + 1)
      point.z += u * (0.76 * sin(wave * 0.81) + 0.48 * cos(wave * 1.31 + phase))
      const draw = open * sin(u * PI)
      // The two clubs close on the prey before the shorter arms draw it in.
      if (long) {
        const grasp = open * smooth(u, 0.51, 1)
        point.x += (-side * 2.8 - 1.1) * grasp
        point.y -= 3.45 * grasp
        point.z += 1.32 * grasp
      }
      point.x += side * draw * (index === 3 ? 2.02 : -0.35)
      point.z += draw * 1.17
      if (side < 0) {
        point.y -= u * (long ? 1.72 : 0.21)
        point.z -= u * 0.83
      }
      if (index === 3) point.x += 0.61 * u
      point.y -= draw * 0.22
    })
    for (let i = 0; i <= steps; i++) path.getPoint(i / steps, frames[i])
    radial.copy(axis)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        c = frames[i],
        r = radii[i]
      tangent.subVectors(frames[Math.min(steps, i + 1)], frames[Math.max(i - 1, 0)]).normalize()
      radial.addScaledVector(tangent, -radial.dot(tangent)).normalize()
      direction
        .copy(radial)
        .applyAxisAngle(tangent, side * (1.41 - 0.248 * index + 0.97 * sin(phase + u * 6.5 + time * 0.71)))
      across.crossVectors(tangent, direction)
      for (let j = 0; j <= sides; j++) {
        const a = (j * tau) / sides
        const width = long ? 1 + 0.24 * smooth(u, 0.67, 0.78) : 1
        p.copy(c)
          .addScaledVector(direction, r * cos(a))
          .addScaledVector(across, r * width * sin(a))
        position.setXYZ(i + j * (steps + 1), p.x, p.y, p.z)
      }
      if (long ? u < 0.74 || u > 0.971 : u < 0.145 || u > 0.91 || (i % 2 && u < 0.46)) continue
      const rows = long ? 4 : 2
      for (let row = 0; row < rows; row++) {
        const angle = (row - (rows - 1) / 2) * (long ? 0.52 : 0.76)
        const size = long ? r * (row === 1 || row === 2 ? 0.252 : 0.164) : r * 0.268
        cupNormal.copy(direction).multiplyScalar(cos(angle)).addScaledVector(across, sin(angle)).normalize()
        p.copy(c)
          .addScaledVector(direction, r * cos(angle))
          .addScaledVector(across, r * (long ? 1.24 : 1) * sin(angle))
          .addScaledVector(tangent, size * (row % 2 ? -0.43 : 0.43))
          .addScaledVector(cupNormal, size * 0.09)
        cups.place(offset++, p, cupNormal, size)
      }
    }
    position.needsUpdate = true
    geo.computeVertexNormals()
    weldSeam(geo, steps, sides)
    return offset
  }
}

export function squid(root) {
  const animal = group(root)
  const mantle = makeMantle(animal)
  const head = makeHead(animal)
  const beak = mouth(animal)
  const cups = suckerField(animal, 1024)
  const arms = []
  const material = squidSkin().clone()
  material.onBeforeCompile = squidSkin().onBeforeCompile
  material.vertexColors = true
  for (const side of [-1, 1])
    for (let index = 0; index < 5; index++) arms.push(limb(animal, side, index, material))
  let lastTime = -1,
    lastOpen
  return (t, phase, open = 0) => {
    if (lastTime === t && lastOpen === open) return
    lastTime = t
    lastOpen = open
    animal.rotation.y = (-0.47 + 0.25 * sin(0.81 * t)) * (1 - open)
    animal.rotation.z = 0.072 * sin(1.32 * t) * (1 - open)
    mantle(t)
    head(t)
    beak(open)
    let count = 0
    for (const flex of arms) count = flex(t, open, cups, count)
    cups.update(count)
  }
}
