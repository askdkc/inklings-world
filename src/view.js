import * as T from 'three'
import { makeArena } from './arena.js'
import { cast, shockwave, laserSight } from './director.js'
import { makeBlaster } from './blaster.js'
import { group, ball, lit, ring, glow, mesh } from './shapes.js'
import { eyeHeight } from './battle.js'

function lights(world) {
  world.add(new T.HemisphereLight(0xffecff, 0xa88bff, 1.68))
  for (const [c, p, x, y, z] of [
    [0xfff4ec, 2.02, -6, 10, 4],
    [0xff87b9, 3.7, 4, 6, -7],
    [0x49dcff, 1.56, -9, 1, -2],
  ]) {
    const light = new T.DirectionalLight(c, p)
    light.position.set(x, y, z)
    world.add(light)
  }
}
function energyBall(scene, warning) {
  const obj = group(scene)
  ball(obj, lit(0xff275a), 0, 0, 0, 0.435)
  ball(obj, lit(0xffef86), 0, 0, 0.145, 0.337)
  obj.userData.halo = glow(obj, 0xff164a, 0, 0, 0.24, 2.8)
  ring(obj, lit(0xffeea1), 0, 0, 0, 0.5, 0.026)
  if (warning) obj.userData.timer = ring(obj, lit(0xff4773), 0, 0, 0, 0.65, 0.05)
  return obj
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.autoClear = false
  const world = new T.Scene(),
    weapon = new T.Scene()
  world.background = new T.Color(0x16114b)
  world.fog = new T.FogExp2(0xac7cf7, 0.012)
  lights(world)
  lights(weapon)
  const camera = new T.PerspectiveCamera(61, 1, 0.07, 157)
  const hand = new T.PerspectiveCamera(60, 1, 0.02, 15)
  const { gun, flash } = makeBlaster(weapon)
  const arena = makeArena(world)
  const actors = cast(world),
    floor = shockwave(world),
    laser = laserSight(world)
  const balls = [],
    pulses = [],
    trails = [],
    particles = []
  const geometry = new T.OctahedronGeometry(1)
  const pink = lit(0xff396a),
    cyan = lit(0x51fff9),
    gold = lit(0xffec6a)
  const shotFrom = new T.Vector3(),
    temp = new T.Vector3()
  function resize() {
    const aspect = innerWidth / innerHeight
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2400000 / (innerWidth * innerHeight))))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = hand.aspect = aspect
    camera.fov = (2 * Math.atan(0.58 * Math.max(1, 1.13 / aspect ** 0.82)) * 180) / Math.PI
    camera.updateProjectionMatrix()
    hand.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  function sparks(pos, amount, color) {
    for (let i = 0; i < amount; i++) {
      let obj = particles.find((o) => !o.visible)
      if (!obj) {
        obj = mesh(world, geometry, color)
        particles.push(obj)
      }
      obj.material = i % 4 === 0 ? gold : color
      obj.visible = true
      obj.position.copy(pos)
      const size = amount > 30 ? 1 : 0.45
      obj.userData = {
        v: new T.Vector3().randomDirection().multiplyScalar(size * (4 + Math.random() * 9)),
        life: size * (0.35 + Math.random() * 0.52),
      }
    }
  }
  function event(name, pos) {
    if (name === 'block') sparks(pos, 14, gold)
    if (name === 'clear') sparks(pos, 88, pink)
    if (name !== 'shot') return
    let beam = trails.find((b) => !b.visible)
    if (!beam) {
      beam = group(world)
      ball(beam, cyan, 0, 0, 0, 0.043, 0.043, 1)
      glow(beam, 0x3bffff, 0, 0, 0, 0.6)
      trails.push(beam)
    }
    beam.visible = true
    beam.position.copy(shotFrom)
    beam.lookAt(pos)
    beam.scale.z = Math.min(1, pos.distanceTo(shotFrom) * 0.25)
    beam.userData = { origin: shotFrom.clone(), target: pos.clone(), age: 0 }
  }
  function effects(dt) {
    for (const beam of trails) {
      if (!beam.visible) continue
      const data = beam.userData
      data.age += dt
      beam.position.lerpVectors(data.origin, data.target, Math.min(1, data.age / 0.078))
      if (data.age > 0.078) {
        if (data.target.length() < 29) sparks(data.target, 6, cyan)
        beam.visible = false
      }
    }
    for (const obj of particles) {
      if (!obj.visible) continue
      const data = obj.userData
      data.life -= dt
      obj.visible = data.life > 0
      data.v.y -= 13 * dt
      obj.position.addScaledVector(data.v, dt)
      obj.rotation.x += 8 * dt
      obj.scale.setScalar(Math.min(0.2, data.life * 0.22))
    }
  }
  function projectiles(pool, items, game, warning) {
    while (pool.length < items.length) pool.push(energyBall(world, warning))
    pool.forEach((obj, i) => {
      const item = items[i]
      obj.visible = !!item
      if (!item) return
      obj.position.copy(warning ? item.start : item.pos)
      obj.lookAt(camera.position)
      if (warning) {
        const t = (item.at - game.time) / item.duration
        obj.userData.timer.scale.setScalar(1 + 2 * t)
        obj.userData.halo.scale.setScalar(4 + 0.4 * Math.cos(t * 24))
      }
    })
  }
  function draw(game, dt, title) {
    const { state, clock: t, recoil, bank } = game
    floor(game)
    laser(game)
    arena(game)
    camera.position.copy(game.player)
    camera.position.y += eyeHeight
    camera.rotation.set(game.pitch, game.yaw, -bank * 0.29, 'YXZ')
    if (title) {
      // Frame the animated boss beside the logo, or above it on tall screens.
      const tall = camera.aspect <= 1
      const z = tall ? 10.5 : Math.max(9, 16 / camera.aspect)
      camera.position.set(0, game.boss.y, z)
      camera.rotation.set(0, 0, 0)
      const x = tall ? 0 : -0.215 * innerWidth,
        y = (tall ? 0.23 : 0.045) * innerHeight
      if (!camera.view?.enabled || camera.view.width !== innerWidth || camera.view.height !== innerHeight)
        camera.setViewOffset(innerWidth, innerHeight, x, y, innerWidth, innerHeight)
    } else if (camera.view?.enabled) camera.clearViewOffset()
    actors(game, camera)
    camera.updateMatrixWorld()
    projectiles(balls, game.orbs, game, false)
    projectiles(pulses, game.warnings, game, true)
    if (state !== 'paused') effects(dt)

    const size = Math.min(1, hand.aspect / 1.06)
    gun.scale.setScalar(size)
    gun.position.set(
      0.716 * hand.aspect - 0.22 * bank + 0.012 * Math.sin(t * 1.85),
      -1.16 - 0.24 * Math.abs(bank) + 0.014 * Math.sin(t * 1.45) + 0.17 * (1 - size),
      -2.32 + 1.1 * recoil,
    )
    gun.rotation.set(
      0.135 + recoil * 0.43,
      Math.atan((0.214 * hand.aspect) / size),
      -0.13 + 0.46 * bank,
      'YXZ',
    )
    flash.material.opacity = recoil * 9
    gun.updateMatrixWorld()
    shotFrom.set(0, 0, -2.03).applyMatrix4(gun.matrixWorld).applyMatrix4(camera.matrixWorld)
    renderer.clear()
    renderer.render(world, camera)
    renderer.clearDepth()
    if (!title && !game.movie) renderer.render(weapon, hand)
    temp.copy(game.boss).project(camera)
    return temp
  }
  return { draw, event }
}
