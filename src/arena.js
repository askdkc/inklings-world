import { deepWater } from './depth.js'
import * as T from 'three'
import { group, mesh, box, drum, lit, glow, batch, texture } from './shapes.js'

function randomSequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

function skyline(ctx, w, h) {
  const random = randomSequence(748)
  const horizon = 820
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  for (const [u, c] of [
    [0, '#121258'],
    [0.29, '#3347cb'],
    [0.46, '#8652ed'],
    [0.56, '#eb70d3'],
    [0.65, '#ff9693'],
    [0.73, '#ffcc89'],
    [1, '#693ca5'],
  ])
    sky.addColorStop(u, c)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 950; i++) {
    ctx.fillStyle = 'rgba(255,255,255,' + random() * 0.84 + ')'
    ctx.fillRect(random() * w, 14 + random() * 536, random() * 2, 2)
  }
  const sunX = w / 2 - 355,
    sunY = 645
  const sunset = ctx.createRadialGradient(sunX, sunY, 50, sunX, sunY, 370)
  sunset.addColorStop(0, '#ffcb69')
  sunset.addColorStop(0.5, '#ff807866')
  sunset.addColorStop(1, '#ff718300')
  ctx.fillStyle = sunset
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  ctx.beginPath()
  ctx.arc(sunX, sunY, 78, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = '#fff7bc'
  ctx.fillRect(0, 0, w, sunY)
  for (let j = 0; j < 8; j++) ctx.fillRect(0, sunY + j * 11, w, 10 - j * 0.95)
  ctx.restore()
  for (let i = 0; i < 145; i++) {
    const x = random() * w,
      y = 290 + random() * 411
    const r = 12 + random() * 125
    ctx.fillStyle = i % 2 === 0 ? '#ffbbbd6b' : '#833ddd40'
    ctx.beginPath()
    ctx.moveTo(x - r * 1.55, y)
    ctx.lineTo(x - r * 0.32, y - r * 0.064)
    ctx.lineTo(x, y - r * 0.115)
    ctx.lineTo(x + r * 0.45, y - r * 0.088)
    ctx.lineTo(x + r * 1.4, y)
    ctx.fill()
    ctx.fillStyle = '#ffd6bd92'
    ctx.fillRect(x, y + 2, r * 0.95, 1.4)
  }
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < w;) {
      const width = 10 + random() * (21 + layer * 8)
      const height = 64 + random() * (140 - layer * 24) + 60 * Math.sin(x * 0.014) ** 4
      const y = horizon - height
      ctx.fillStyle = ['#c46acd', '#7555ba', '#392b83'][layer]
      ctx.fillRect(x, y, width, height + 250)
      ctx.fillRect(x + width * 0.2, y - 8, width * 0.62, 14)
      if (random() < 0.5) {
        ctx.fillRect(x + width * 0.3, y - 43, 2, 45)
        ctx.fillStyle = '#ffd9c0'
        ctx.fillRect(x + width * 0.3, y - 44, 2, 3)
      }
      ctx.fillStyle = ['#ffb49d', '#c97ad8', '#644bb9'][layer]
      ctx.fillRect(x, y, 4, height)
      ctx.fillStyle = random() > 0.5 ? '#f6a3cf' : '#75a5ff'
      for (let j = 4; j < width - 4; j += 6)
        for (let k = 8; k < height; k += 7) {
          if (random() < 0.34) ctx.fillRect(x + j, y + k, 3, 2)
        }
      x += width + random() * 5
    }
  }
}

function paintPool(ctx, x, y, r, color, random) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(random() * Math.PI)
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2
    const d = r * (0.9 + 0.22 * Math.sin(6 * a) + 0.07 * Math.sin(14 * a) + random() * 0.07)
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.71)
  }
  ctx.fill()
  for (let i = 0; i < 60; i++) {
    const a = random() * Math.PI * 2
    const d = r * (0.84 + random() ** 2)
    ctx.beginPath()
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.71, r * (0.016 + 0.17 * random() ** 4), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function floorMap(ctx, w, h) {
  const random = randomSequence(21)
  ctx.fillStyle = '#0c0f2d'
  ctx.fillRect(0, 0, w, h)
  for (let x = 0; x < w; x += 128)
    for (let y = 0; y < h; y += 128) {
      ctx.fillStyle = ['#383668', '#393767', '#303066', '#353563'][Math.floor(random() * 4)]
      ctx.fillRect(x + 1, y + 1, 125, 125)
      ctx.fillStyle = '#646393'
      ctx.fillRect(x + 1, y + 1, 126, 2)
      ctx.fillStyle = '#19183d'
      for (const i of [6, 119]) for (const j of [6, 119]) ctx.fillRect(x + i, y + j, 3, 3)
    }
  ctx.translate(w / 2, h / 2)
  function circle(radius, color, width, dash = []) {
    ctx.setLineDash(dash)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.stroke()
  }
  circle(395, '#aaa1e5', 4)
  circle(407, '#ada5e4', 9, [29, 8])
  circle(700, '#232042', 38)
  circle(700, '#fdca58', 22, [56, 17])
  circle(950, '#17152a', 74)
  for (let i = 0; i < 16; i++) {
    ctx.rotate(Math.PI / 8)
    ctx.fillStyle = '#8685bd'
    ctx.fillRect(-5, 416, 10, 260)
    for (let j = 0; j < 3; j++) {
      ctx.beginPath()
      ctx.moveTo(-36, 447 + j * 30)
      ctx.lineTo(0, 461 + j * 30)
      ctx.lineTo(36, 447 + j * 30)
      ctx.strokeStyle = '#e1dffa'
      ctx.lineWidth = 9
      ctx.setLineDash([])
      ctx.stroke()
    }
  }
  for (let i = 0; i < 33; i++) {
    const a = random() * 6.28,
      r = 300 + random() * 690
    paintPool(
      ctx,
      Math.sin(a) * r,
      Math.cos(a) * r,
      38 + random() * 106,
      i % 2 ? '#fb1169' : '#07d3e7',
      random,
    )
  }
  paintPool(ctx, -228, 359, 138, '#00deee', random)
  paintPool(ctx, 253, 300, 145, '#fc166c', random)
  paintPool(ctx, 57, 100, 119, '#ff1a74', random)
  const data = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < data.data.length; i += 4) {
    const value = random() * 14 - 7
    for (let j = 0; j < 3; j++) data.data[i + j] += value
  }
  ctx.putImageData(data, 0, 0)
}

function sign(color, flip) {
  const map = texture(512, 128, (ctx) => {
    if (flip) {
      ctx.translate(512, 0)
      ctx.scale(-1, 1)
    }
    ctx.fillStyle = '#14122d'
    ctx.fillRect(0, 0, 512, 128)
    ctx.fillStyle = color
    for (let i = 0; i < 6; i++) {
      ctx.beginPath()
      for (const [x, y] of [
        [0, 14],
        [47, 14],
        [82, 64],
        [47, 114],
        [0, 114],
        [35, 64],
      ])
        ctx.lineTo(i * 84 + x, y)
      ctx.fill()
    }
    ctx.fillStyle = '#0e0d3644'
    for (let i = 0; i < 128; i += 5) ctx.fillRect(0, i, 512, 2)
  })
  return new T.MeshBasicMaterial({ map })
}

function banner(color) {
  const map = texture(256, 512, (ctx) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 256, 512)
    ctx.fillStyle = '#151334'
    ctx.translate(128, 121)
    ctx.beginPath()
    ctx.arc(0, 0, 92, Math.PI, 2 * Math.PI)
    ctx.lineTo(92, 54)
    for (let j = 92; j > -92; j -= 46) {
      ctx.lineTo(j - 23, 30)
      ctx.lineTo(j - 46, 54)
    }
    ctx.fill()
    ctx.fillStyle = color
    for (const s of [-1, 1]) {
      ctx.save()
      ctx.translate(s * 39, -13)
      ctx.rotate(s * -0.37)
      ctx.fillRect(-25, -12, 50, 24)
      ctx.restore()
    }
    ctx.rotate(-Math.PI / 2)
    ctx.font = 'italic 1000 74px Arial Black, sans-serif'
    ctx.fillStyle = '#151334'
    ctx.fillText('INKLINGS', -346, -6, 240)
    ctx.fillText('WORLD', -346, 64, 240)
    for (let i = 0; i < 3; i++) ctx.fillRect(-383 + i * 10, -128, 6, 256)
  })
  return new T.MeshBasicMaterial({ map })
}

export function makeArena(scene) {
  const skyMap = texture(4096, 1024, skyline)
  const sky = mesh(
    scene,
    new T.SphereGeometry(101, 144, 70),
    new T.MeshBasicMaterial({ map: skyMap, side: T.BackSide, fog: false }),
    0,
    0,
    0,
  )
  sky.rotation.y = -Math.PI / 2
  const uv = sky.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const lat = (uv.getY(i) - 0.5) * Math.PI
    uv.setY(i, 0.19 + Math.tan(Math.max(-1, Math.min(1, lat))) * 0.64)
  }
  sky.scale.x = -1
  skyMap.wrapS = T.RepeatWrapping
  const floor = new T.MeshPhongMaterial({
    map: texture(2048, 2048, floorMap),
    shininess: 25,
    specular: 0x676091,
  })
  mesh(scene, new T.CircleGeometry(26, 128), floor).rotation.x = -Math.PI / 2
  const shadow = texture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#080422')
    g.addColorStop(0.6, '#08042288')
    g.addColorStop(1, '#08042200')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
  const shade = mesh(
    scene,
    new T.PlaneGeometry(14, 10),
    new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
    0,
    0.022,
    0,
  )
  shade.rotation.x = -Math.PI / 2
  const arena = group(scene)
  const dark = 0x191735,
    edge = 0x514a81,
    cyan = lit(0x43fffe),
    pink = lit(0xff3379)
  const signs = [sign('#24fff8', true), sign('#ff2476')],
    flags = [banner('#11efef'), banner('#fe377b')]
  for (const [r, t, c, y] of [
    [25, 0.24, dark, 0.28],
    [25, 0.1, cyan, 0.6],
    [25, 0.16, dark, 1.63],
    [25, 0.07, pink, 1.82],
    [9, 0.07, pink, 0.03],
    [9.24, 0.04, cyan, 0.02],
    [16, 0.06, cyan, 0.02],
  ]) {
    const band = mesh(arena, new T.TorusGeometry(r, t, 8, 128), c, 0, y, 0)
    band.rotation.x = Math.PI / 2
  }
  const random = randomSequence(91)
  for (let i = 0; i < 36; i++) {
    const frame = group(arena)
    const a = (i * Math.PI) / 18
    frame.rotation.y = a
    const s = Math.sin(a) > 0 ? 0 : 1
    const neon = s === 0 ? cyan : pink
    box(frame, dark, 0, 0.74, -25, 4.4, 1.48, 1)
    box(frame, edge, 0, 1.26, -24.35, 4.24, 0.92, 0.31)
    box(frame, dark, 2.1, 1.06, -24.3, 0.28, 2.12, 0.7)
    box(frame, neon, 0, 1.55, -24.18, 3.65, 0.11, 0.05)
    if (i % 3 === 1 || i % 3 === 2) {
      const y = 2.9 + random() * 1.6
      box(frame, dark, 0, y, -27, 4.8, 1.56, 0.7)
      mesh(frame, new T.PlaneGeometry(4.56, 1.3), signs[s], 0, y, -26.62)
      for (const x of [-1.9, 1.9]) box(frame, dark, x, 1.5, -27, 0.2, y, 0.21)
    }
    if (i % 3 === 0) {
      const height = 9 + random() * 10
      box(frame, dark, 0, height / 2, -31, 3.8, height, 4)
      for (const x of [-1.88, 1.88]) {
        box(frame, edge, x, height / 2, -29, 0.25, height, 0.36)
        box(frame, neon, x, height * 0.7, -28.76, 0.1, height * 0.49, 0.06)
      }
      mesh(frame, new T.PlaneGeometry(3.22, 6.44), flags[s], 0, height - 3.8, -28.93)
      box(frame, dark, 0, height, -31, 4.3, 0.58, 4.3)
      drum(frame, dark, 0, height + 1.66, -31, 0.11, 3.32)
      ballLight(frame, 0, height + 3.3, -31)
    }
    if (i % 3 === 1) {
      const rig = group(frame, 3, 0, -33)
      const h = 11 + random() * 6
      drum(rig, dark, 0, h / 2, 0, 0.22, h)
      box(rig, dark, 0, h, 0, 4.6, 2.3, 0.46)
      for (let j = 0; j < 5; j++)
        for (let k = 0; k < 2; k++)
          box(rig, lit(0xfff4d4), j * 0.89 - 1.78, h + k - 0.5, 0.26, 0.71, 0.74, 0.18)
      glow(rig, 0xffbcaf, 0, h, 0.7, 10, 0.67)
    }
  }
  batch(arena)
  const dust = new T.BufferGeometry()
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 360 }, () => [(random() - 0.5) * 48, random() * 21, (random() - 0.5) * 48]).flat(),
      3,
    ),
  )
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({ color: 0xffdaa2, size: 0.065, transparent: true, opacity: 0.88 }),
  )
  scene.add(motes)
  const depth = deepWater(scene, sky, arena, floor, motes)
  return (game) => {
    depth(game)
    shade.position.x = game.movie ? 0 : game.boss.x
    shade.position.z = game.movie ? 0 : game.boss.z
    shade.visible = game.state !== 'clear'
    motes.rotation.y = game.clock * 0.034
    motes.position.y = Math.sin(game.clock * 0.83) * 0.42
  }
}
function ballLight(frame, x, y, z) {
  box(frame, lit(0xff8697), x, y, z, 0.24, 0.26, 0.24)
  glow(frame, 0xff314d, x, y, z, 1.5)
}
