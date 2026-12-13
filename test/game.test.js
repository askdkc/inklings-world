import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, pattern, beat, feeding } from '../src/battle.js'

function advance(game, time, input = {}) {
  for (let n = 0; n < Math.round(time * 120); n++) game.step(1 / 120, input)
}
test('ready state is safe and starting moves forward', () => {
  const b = new Battle()
  advance(b, 10)
  assert.equal(b.hp, 100)
  assert.equal(b.player.z, 15)
  b.start()
  advance(b, 1)
  assert.ok(b.player.z < 15)
})
test('holding jump raises apex, landing does not auto-repeat', () => {
  function peak(hold) {
    const b = new Battle()
    b.start()
    let max = 0
    for (let i = 0; i < 180; i++) {
      b.step(1 / 120, { jump: i < hold })
      max = Math.max(b.player.y, max)
    }
    assert.equal(b.player.y, 0)
    return max
  }
  assert.ok(peak(180) > peak(3) + 1.2)
})
test('attack rhythms include variety, offbeats and a longer delayed cue', () => {
  assert.ok(new Set(pattern(0, 1).map((a) => a.kind)).size >= 3)
  assert.ok(pattern(0, 1).some((a) => a.gap % 1 !== 0))
  assert.ok(pattern(1, 2).some((a) => a.lead * beat(1) > 1))
  assert.ok(pattern(1, 2).length > pattern(1, 1).length)
})
test('shooting an incoming orb removes it before it can hit', () => {
  const b = new Battle()
  b.start()
  b.orbs.push({ pos: b.player.clone().set(0, 2.4, 12), vel: b.player.clone().set(0, 0, 10) })
  advance(b, 0.4)
  assert.equal(b.orbs.length, 0)
  assert.equal(b.hp, 100)
  assert.equal(b.blocks, 1)
})
test('jellyfish changes form before defeat and restarts cleanly', () => {
  const b = new Battle(1)
  b.start()
  b.damageBoss(b.max)
  assert.equal(b.phase, 2)
  assert.ok(b.life > 0)
  advance(b, 2)
  b.damageBoss(b.max)
  assert.equal(b.state, 'clear')
  b.reset(2)
  assert.equal(b.phase, 1)
  assert.equal(b.hp, 100)
  assert.equal(b.state, 'ready')
})
test('turning changes the direction of automatic travel', () => {
  const game = new Battle()
  game.start()
  game.yaw = -Math.PI / 2
  advance(game, 0.5)
  assert.ok(game.player.x > 1)
  assert.equal(game.player.z, 15)
})
test('fast delayed shot gives time for a jump after the cue', () => {
  let cue, launched
  const game = new Battle(1, (event) => {
    if (event === 'dodge') cue ??= game.time
    if (event === 'launch') launched ??= game.time
  })
  game.start()
  game.damageBoss(game.max)
  while (game.time < 4.03) game.step(1 / 120, { jump: game.time >= cue + 0.2 })
  assert.ok(cue < launched)
  assert.equal(game.hp, 100)
  assert.ok(game.player.y > 1.8)
})
test('squid only becomes targetable after capture, emergence and feeding', () => {
  const log = []
  const b = new Battle(2, (type) => log.push(type))
  b.start()
  assert.equal(b.enemy.id, 'fish')
  b.damageBoss(b.max)
  assert.equal(b.enemy.id, 'horse')
  advance(b, 1.4)
  assert.equal(b.life, b.max)
  advance(b, 0.15)
  assert.deepEqual(log, ['phase', 'shot'])
  log.length = 0
  b.damageBoss(b.max)
  assert.equal(b.movie.elapsed, 0)
  const hp = b.hp
  advance(b, 2.6)
  assert.deepEqual(log, ['ambush', 'grab'])
  b.state = 'paused'
  const time = b.movie.elapsed
  advance(b, 10)
  assert.equal(b.movie.elapsed, time)
  b.state = 'playing'
  advance(b, feeding.end - 2.7)
  assert.deepEqual(log, ['ambush', 'grab', 'emerge', 'bite'])
  assert.equal(b.enemy.id, 'horse')
  assert.equal(b.hp, hp)
  b.step(feeding.end - b.movie.elapsed, {})
  assert.equal(b.movie, null)
  assert.equal(b.life, b.max)
  assert.equal(b.enemy.id, 'squid')
  advance(b, 0.12)
  assert.ok(b.life < b.max)
  assert.equal(log.at(-1), 'shot')
  b.damageBoss(b.max)
  assert.equal(b.state, 'clear')
  b.reset(2)
  assert.equal(b.enemy.id, 'fish')
  assert.equal(b.movie, null)
})
test('a floor strike bypasses shooting, sideways travel and projectile immunity', () => {
  const b = new Battle()
  b.start()
  advance(b, 3.1, { side: 1 })
  assert.ok(b.wave.signaled)
  const before = b.hp
  b.immune = 0.6
  advance(b, 0.1, { side: 1, roll: 1 })
  assert.ok(b.roll)
  assert.equal(b.hp, before - 40)
})
test('jump duration matters at the shockwave', () => {
  for (const hold of [0.04, 0.7]) {
    const b = new Battle()
    b.start()
    advance(b, 2.78)
    advance(b, hold, { jump: true })
    if (hold < 0.4) advance(b, 0.4)
    assert.equal(b.hp, hold < 0.4 ? 60 : 100)
  }
})
test('continuous fire, even with perfect tracking, cannot clear without jumping', () => {
  for (const stage of [0, 1, 2]) {
    const b = new Battle(stage)
    b.start()
    advanceTracking(b, false)
    assert.equal(b.state, 'lost')
    assert.equal(b.phase, 1)
  }
})
function advanceTracking(game, jumps) {
  let jumpAt = Infinity,
    direction = 1
  for (let n = 0; n < 120 * 90 && game.state === 'playing'; n++) {
    if (game.wave?.signaled && jumpAt === Infinity) jumpAt = game.time + 0.18
    if (!game.wave && game.time > jumpAt + 0.72) jumpAt = Infinity
    if (!jumps || n % 36 === 0) {
      game.center()
      game.pitch = Math.atan2(
        game.boss.y - game.player.y - 2.4,
        Math.hypot(game.player.x - game.boss.x, game.player.z - game.boss.z),
      )
    }
    const beam = game.laser
    let roll = 0
    if (
      jumps &&
      beam &&
      !beam.fired &&
      game.time >= beam.at - beam.lead + 0.24 &&
      game.rollReady <= game.time
    ) {
      roll = direction
      direction *= -1
    }
    game.step(1 / 120, {
      roll,
      jump: jumps && game.time >= jumpAt && game.time < jumpAt + 0.72,
    })
  }
}
test('all bosses can be cleared using aim, rolls and jumps without keyboard strafing', () => {
  for (const stage of [0, 1, 2]) {
    const game = new Battle(stage)
    game.start()
    advanceTracking(game, true)
    assert.equal(game.state, 'clear')
    assert.ok(game.blocks > 0)
    assert.equal(game.phase, stage + 1)
  }
})

test('auto-fire only runs during active combat', () => {
  let shots = 0
  const game = new Battle(0, (event) => {
    if (event === 'shot') shots++
  })
  advance(game, 1)
  assert.equal(shots, 0)
  game.start()
  advance(game, 1)
  assert.equal(shots, 10)
  game.state = 'paused'
  advance(game, 1)
  assert.equal(shots, 10)
  game.state = 'playing'
  advance(game, 0.12)
  assert.equal(shots, 11)
})
test('roll travels sideways relative to view and has a cooldown', () => {
  const game = new Battle()
  game.start()
  game.yaw = Math.PI / 2
  game.step(1 / 120, { roll: 1, forward: 0 })
  advance(game, 0.5, { forward: 0 })
  assert.equal(game.roll, null)
  assert.ok(Math.abs(game.player.x) < 1e-6)
  assert.equal(game.player.z, 11.8)
  game.step(1 / 120, { roll: -1, forward: 0 })
  assert.equal(game.roll, null)
  advance(game, 0.5, { forward: 0 })
  game.step(1 / 120, { roll: -1, forward: 0 })
  advance(game, 0.5, { forward: 0 })
  assert.ok(Math.abs(game.player.z - 16.4) < 1e-6)
})
test('laser locks once, ignores auto-fire and allows early or late rolls to either side', () => {
  for (const stage of [1, 2]) {
    for (const side of [0, -1, 1]) {
      const events = []
      const game = new Battle(stage, (event) => events.push(event))
      game.start()
      game.next = Infinity
      advance(game, beat(stage) * 7 - 0.4)
      advance(game, 0.64, { jump: true })
      advance(game, game.nextLaser - game.time + 0.025)
      const beam = game.laser
      assert.equal(beam.lead, stage === 1 ? 0.62 : 0.52)
      const direction = beam.direction.clone()
      const wait = side === 1 ? beam.lead - 0.12 : 0
      advance(game, wait)
      game.step(1 / 120, { roll: side })
      advance(game, beam.lead - wait - 0.06)
      assert.deepEqual(beam.direction, direction)
      assert.equal(game.hp, 100)
      assert.equal(beam.fired, false)
      advance(game, 0.32)
      assert.equal(game.hp, side ? 100 : 40)
      assert.equal(events.filter((e) => e === 'laser').length, 1)
      assert.equal(events.includes('evaded'), !!side)
      assert.equal(game.laser, null)
    }
  }
})
test('every form from stage two uses lasers, with a quiet warning window', () => {
  for (const stage of [0, 1, 2]) {
    const forms = new Set()
    let locked = false
    const game = new Battle(stage, (event) => {
      if (event === 'lock') {
        assert.equal(game.warnings.length, 0)
        forms.add(game.phase)
        locked = true
      }
      if (event === 'laser') locked = false
      if (event === 'launch') assert.ok(!locked)
    })
    game.start()
    advanceTracking(game, true)
    assert.deepEqual([...forms], [[], [1, 2], [1, 2, 3]][stage])
  }
})

test('stage one stingray wings take damage only where the moving disc crosses the shot', () => {
  const game = new Battle(0)
  game.start()
  assert.equal(game.enemy.id, 'stingray')
  const aim = (x, y) => {
    game.yaw = -Math.atan2(x, 15)
    game.pitch = Math.atan2(game.boss.y - 2.4 + y, Math.hypot(x, 15))
    game.shoot()
  }
  aim(4.3, 0)
  assert.equal(game.life, game.max - 1)
  game.clock = 1
  aim(4.3, 0)
  assert.equal(game.life, game.max - 1)
  aim(4.3, 1.9)
  assert.equal(game.life, game.max - 2)
  aim(0, 0)
  assert.equal(game.life, game.max - 3.5)
})
