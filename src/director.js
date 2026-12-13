import * as T from 'three'
import { group, mesh, lit, ring, glow, drum, box } from './shapes.js'
import { model, snare } from './marine.js'
import { feeding, laserRadius, laserFlash } from './battle.js'

function ease(t, start, end) {
  return T.MathUtils.smoothstep(t, start, end)
}

export function cast(world) {
  const actors = new Map()
  let arm
  function show(id, x, y, z, yaw = 0, size = 1) {
    if (!actors.has(id)) actors.set(id, model(world, id))
    const actor = actors.get(id)
    actor.root.visible = true
    actor.root.position.set(x, y, z)
    actor.root.rotation.y = yaw
    actor.root.scale.setScalar(size)
    return actor
  }
  function capture(t, camera) {
    const rise = ease(t, 0.17, 1.08)
    const curl = ease(t, 0.98, feeding.grab)
    const emerge = ease(t, feeding.emerge, 4.46)
    const pull = ease(t, 4.38, feeding.bite)
    const swallow = ease(t, feeding.bite - 0.31, feeding.bite + 0.44)
    const settle = ease(t, 6.03, feeding.end)
    const bite = Math.sin(Math.PI * swallow)
    const struggle = curl * (1 - pull)
    const x = -1.65 * (1 - pull) + 0.115 * struggle * Math.sin(t * 18)
    const y = 4.74 + curl * 0.68 - pull * 1.38 + 0.12 * struggle * Math.sin(t * 14)
    const horse = show(
      'horse',
      x,
      y,
      1.2 + pull * 0.79 - swallow * 1.22,
      0,
      (1 - pull * 0.47) * (1 - swallow),
    )
    horse.pose(t, 0, 2)
    horse.root.rotation.z += 0.19 * struggle * Math.sin(7 * t) + pull * 1.32
    horse.root.visible = swallow < 1
    arm ??= snare(world)
    arm.root.visible = swallow < 1
    arm.pose(horse.root, rise, curl * (1 - swallow), ease(t, 4.92, 5.78))

    if (emerge > 0) {
      const predator = show(
        'squid',
        3.9 * (1 - pull),
        -8 + 13.1 * emerge,
        -1.86 + 1.86 * pull + bite * 0.46,
        0,
        1 + 0.19 * (1 - settle),
      )
      predator.pose(t, 0, 3, ease(t, 4.02, 5.22) * (1 - ease(t, 5.62, 5.94)))
    }
    camera.position.set(
      1.3 * Math.sin(t * 0.67) * (1 - settle),
      2.4 + 1.7 * (1 - settle),
      15 + 3.5 * emerge - 7.8 * pull + 4.3 * settle,
    )
    camera.lookAt(-1.65 * (1 - emerge), 4.66 - 0.63 * pull, 0)
  }
  return (game, camera) => {
    for (const actor of actors.values()) actor.root.visible = false
    if (arm) arm.root.visible = false
    if (game.movie) {
      capture(game.movie.elapsed, camera)
      return
    }
    if (game.state === 'clear') return
    const { x, y, z } = game.boss
    const yaw = Math.atan2(game.player.x - x, game.player.z - z)
    const actor = show(
      game.enemy.id,
      x,
      y + 0.14 * Math.sin(game.clock * 2),
      z,
      yaw,
      1 + Math.sin(game.transform * 9) * 0.1,
    )
    const poseTime = game.enemy.id === 'squid' ? feeding.end + game.time - game.phaseStart : game.clock
    actor.pose(poseTime, game.hit, game.phase)
  }
}

export function laserSight(world) {
  const root = group(world),
    axis = group(root),
    shaft = group(axis)
  const up = new T.Vector3(0, 1, 0)
  const tint = (opacity) =>
    new T.MeshBasicMaterial({
      color: 0xff0039,
      transparent: true,
      opacity,
      depthWrite: false,
      side: T.DoubleSide,
    })
  const core = drum(shaft, lit(0xfff1cd), 0, 20, 0, 0.2, 40)
  const inner = drum(shaft, tint(0.32), 0, 20, 0, 0.4, 40)
  drum(shaft, tint(0.28), 0, 20, 0, laserRadius, 40)
  const flare = glow(axis, 0xff0735, 0, 3.2, 0, 5, 1)
  const charge = ring(axis, lit(0xff1b44), 0, 3.2, 0, 1, 0.066)
  charge.rotation.x = Math.PI / 2
  const lane = group(root)
  box(lane, tint(0.19), 0, 0, 20, laserRadius * 2, 0.01, 40)
  for (const x of [-laserRadius, laserRadius]) box(lane, lit(0xff1440), x, 0, 20, 0.055, 0.02, 40)
  return (game) => {
    const beam = game.laser
    root.visible = !!beam
    if (!beam) return
    const { start, direction, at, lead, fired } = beam
    const remaining = (at - game.time) / lead
    axis.position.copy(start)
    axis.quaternion.setFromUnitVectors(up, direction)
    lane.position.set(start.x, 0.09, start.z)
    lane.rotation.y = Math.atan2(direction.x, direction.z)
    lane.visible = charge.visible = !fired
    charge.scale.setScalar(0.32 + 1.2 * remaining)
    flare.scale.setScalar(fired ? 8 : 5 - 3 * remaining)
    core.visible = fired
    inner.material.opacity = fired ? 0.28 : 1
    const width = fired
      ? Math.max(0.01, 1 - ((game.time - at) / laserFlash) ** 3)
      : 0.095 + 0.03 * Math.cos(40 * game.time)
    shaft.scale.set(width, 1, width)
  }
}

export function shockwave(world) {
  const field = group(world)
  const light = new T.MeshBasicMaterial({
    color: 0xff6600,
    transparent: true,
    depthWrite: false,
    opacity: 0.28,
    side: T.DoubleSide,
  })
  mesh(field, new T.CircleGeometry(26, 96), light, 0, 0.078, 0).rotation.x = -Math.PI / 2
  const wave = group(field)
  mesh(wave, new T.CylinderGeometry(1, 1, 1.35, 128, 1, true), light, 0, 0.71, 0)
  for (const y of [0.12, 0.48, 1.36]) {
    mesh(wave, new T.TorusGeometry(1, 0.007, 6, 128), lit(y > 1 ? 0xfff691 : 0xff7121), 0, y, 0).rotation.x =
      Math.PI / 2
  }
  return (game) => {
    field.visible = !!game.wave
    if (!field.visible) return
    const amount = 1 - game.wave.remaining / 1.28
    const distance = Math.hypot(game.player.x, game.player.z)
    const radius = 1 + (distance - 1) * amount
    wave.scale.set(radius, 1, radius)
    light.opacity = 0.1 + 0.26 * amount + 0.07 * Math.sin(25 * game.clock)
  }
}
