import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, pattern, beat } from '../src/battle.js'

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
  assert.ok(pattern(1, 1).some((a) => a.gap % 1 !== 0))
  assert.ok(pattern(2, 2).some((a) => a.lead * beat(2) > 1))
  assert.ok(pattern(2, 2).length > pattern(2, 1).length)
})
test('shooting an incoming orb removes it before it can hit', () => {
  const b = new Battle()
  b.start()
  b.orbs.push({ pos: b.player.clone().set(0, 2.4, 12), vel: b.player.clone().set(0, 0, 10) })
  advance(b, 0.4, { fire: true })
  assert.equal(b.orbs.length, 0)
  assert.equal(b.hp, 100)
  assert.equal(b.blocks, 1)
})
test('last boss changes form before defeat and restarts cleanly', () => {
  const b = new Battle(2)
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
test('the fastest delayed shot gives time for a jump after the cue', () => {
  let cue, launched
  const game = new Battle(2, (event) => {
    if (event === 'dodge') cue = game.time
    if (event === 'launch') launched = game.time
  })
  game.start()
  game.damageBoss(game.max)
  for (let n = 0; n < 480; n++) {
    game.step(1 / 120, { jump: game.time >= cue + 0.2 })
  }
  assert.ok(cue < launched)
  assert.equal(game.hp, 100)
  assert.ok(game.player.y > 1.8)
})
test('all bosses are beatable using only targeting, shooting and timed jumps', () => {
  for (let stage = 0; stage < 3; stage++) {
    let jumpAt = Infinity
    const game = new Battle(stage, (type) => {
      if (type === 'dodge') jumpAt = game.time + 0.15
    })
    game.start()
    for (let n = 0; n < 120 * 60 && game.state === 'playing'; n++) {
      if (n % 48 === 0) game.center()
      game.step(1 / 120, { fire: true, jump: game.time >= jumpAt && game.time < jumpAt + 0.72 })
    }
    assert.equal(game.state, 'clear')
    assert.ok(game.blocks > 0)
    if (stage === 2) assert.equal(game.phase, 2)
  }
})
