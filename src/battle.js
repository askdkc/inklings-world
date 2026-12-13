import { Vector3, Ray } from 'three'

export const names = ['ネオン・クラーケン', 'ビート・マンタ', 'ディレイ・キング']
export const beat = (stage) => 60 / [120, 132, 145][stage]
const attack = (kind, gap, lead = 1.5) => ({ kind, gap, lead })
const patterns = [
  [attack('aim', 4), attack('fan', 5), attack('burst', 5), attack('fast', 4, 2)],
  [attack('fan', 3), attack('fast', 2.5), attack('aim', 2), attack('burst', 4.5), attack('fast', 3)],
  [attack('delay', 4, 3), attack('fan', 3), attack('fast', 3), attack('burst', 4)],
  [
    attack('delay', 3, 3.5),
    attack('fast', 2),
    attack('fan', 2.5),
    attack('burst', 3),
    attack('delay', 2, 3),
    attack('fast', 3.5),
  ],
]
export const pattern = (stage, phase) => patterns[phase === 2 ? 3 : stage]
export const eyeHeight = 2.4
export const clamp = (x, min, max) => Math.max(min, Math.min(x, max))
const up = new Vector3(0, 1, 0)
const lives = [155, 180, 154, 200]
const eye = (player) => player.clone().addScaledVector(up, eyeHeight)
const defaultPitch = 0.112

export class Battle {
  constructor(stage = 0, emit = () => {}) {
    this.emit = emit
    this.reset(stage)
  }
  reset(stage) {
    Object.assign(this, {
      stage,
      phase: 1,
      state: 'ready',
      time: 0,
      clock: 0,
      player: new Vector3(0, 0, 15),
      boss: new Vector3(0, 5.25, 0),
      yaw: 0,
      pitch: defaultPitch,
      vy: 0,
      held: false,
      hp: 100,
      life: lives[stage],
      max: lives[stage],
      orbs: [],
      warnings: [],
      blocks: 0,
      cooldown: 0,
      immune: 0,
      attackIndex: 0,
      next: 4,
      transform: 0,
      hit: 0,
      recoil: 0,
      dodge: 0,
    })
  }
  start() {
    if (this.state === 'ready') this.state = 'playing'
  }
  center() {
    this.yaw = Math.atan2(this.player.x - this.boss.x, this.player.z - this.boss.z)
    this.pitch = defaultPitch
  }
  step(dt, input) {
    if (this.state === 'paused') return
    this.clock += dt
    this.hit = Math.max(0, this.hit - dt)
    this.recoil = Math.max(0, this.recoil - dt)
    if (this.state !== 'playing') return
    this.time += dt
    this.immune = Math.max(0, this.immune - dt)
    this.transform = Math.max(0, this.transform - dt)
    this.move(dt, input)
    this.moveBoss()
    this.cooldown -= dt
    if (input.fire && this.cooldown <= 0) {
      this.cooldown = Math.max(0, this.cooldown) + 0.103
      this.shoot()
    }
    if (this.state !== 'playing' || this.transform > 0) return
    this.telegraph()
    this.updateOrbs(dt)
    if (this.dodge > 0) this.dodge -= dt
  }
  move(dt, { jump, side = 0, forward = 1 }) {
    const p = this.player
    if (jump && !this.held && p.y === 0) {
      this.vy = 9.6
      this.emit('jump')
    }
    this.held = jump
    if (!jump && this.vy > 4.7) this.vy = 4.7
    this.vy -= 18 * dt
    p.y = Math.max(0, p.y + this.vy * dt)
    if (p.y === 0) this.vy = 0

    const cos = Math.cos(this.yaw),
      sin = Math.sin(this.yaw)
    p.x += (side * 6 * cos - forward * 2.8 * sin) * dt
    p.z += (-side * 6 * sin - forward * 2.8 * cos) * dt
    const radius = Math.hypot(p.x, p.z)
    const scale = clamp(radius, 11.8, 23) / radius
    p.x *= scale
    p.z *= scale
  }
  moveBoss() {
    const t = this.time * (1 + this.stage * 0.22 + (this.phase - 1) * 0.48)
    const a = Math.atan2(this.player.x, this.player.z)
    const offset = (5.2 + this.stage * 0.5) * Math.sin(0.68 * t) * (0.76 + 0.24 * Math.cos(0.76 * t))
    this.boss.set(Math.cos(a) * offset, 5.25 + Math.sin(t * 1.4) * 0.58, -Math.sin(a) * offset)
  }
  shoot() {
    const { pitch, yaw } = this
    const dir = new Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    )
    const ray = new Ray(eye(this.player), dir)
    let range = 55,
      index = -1
    for (const [i, orb] of this.orbs.entries()) {
      const distance = orb.pos.distanceTo(ray.origin)
      if (distance < range && ray.distanceToPoint(orb.pos) < 0.65 + distance * 0.032) {
        index = i
        range = distance
      }
    }
    let target = ray.at(range, new Vector3())
    if (index >= 0) {
      target = this.orbs.splice(index, 1)[0].pos
      this.blocks++
      this.emit('block', target)
    } else if (this.transform === 0) {
      const core = this.boss.clone()
      core.y -= 0.4
      const distance = ray.distanceToPoint(core)
      if (distance < 2.65) {
        target = ray.at(core.distanceTo(ray.origin) - Math.sqrt(2.65 ** 2 - distance ** 2), target)
        this.damageBoss(distance < 1.1 ? 2 : 1)
      }
    }
    this.recoil = 0.09
    this.emit('shot', target)
  }
  damageBoss(n) {
    this.hit = 0.065
    this.life = Math.max(0, this.life - n)
    if (this.life) return
    this.warnings = []
    this.orbs = []
    this.dodge = 0
    if (this.stage === 2 && this.phase === 1) {
      this.phase = 2
      this.life = this.max = lives[3]
      this.transform = 1.7
      this.next = this.time / beat(this.stage) + 5
      this.attackIndex = 0
      this.emit('phase')
    } else {
      this.state = 'clear'
      this.emit('clear', this.boss)
    }
  }
  telegraph() {
    const pulse = beat(this.stage)
    if (this.time >= this.next * pulse) {
      const list = pattern(this.stage, this.phase)
      const { kind, gap, lead } = list[this.attackIndex++ % list.length]
      this.next += gap
      const start = this.boss.clone()
      start.y -= 0.7
      const offset = kind === 'burst' ? 2.8 : kind === 'fast' ? -2 : 0
      const a = Math.atan2(this.player.x, this.player.z)
      start.x += offset * Math.cos(a) + 2 * Math.sin(a)
      start.z += -offset * Math.sin(a) + 2 * Math.cos(a)
      const target = eye(this.player)
      target.y = 1.85
      const speed = (kind === 'fast' || kind === 'delay' ? 27 : 12) + this.stage * 1.8 + (this.phase - 1) * 3
      const at = this.time + lead * pulse
      this.warnings.push({
        kind,
        start,
        target,
        at,
        speed,
        duration: lead * pulse,
        dodgeAt: at + start.distanceTo(target) / speed - 0.56,
      })
      this.emit('warn', kind, lead * pulse)
    }
    this.warnings = this.warnings.filter((w) => {
      this.cue(w)
      if (this.time < w.at) return true
      this.launch(w)
      return false
    })
  }
  // For fast attacks the dodge cue must sound before launch.
  cue(attack) {
    if (this.time >= attack.dodgeAt) {
      this.emit('dodge')
      this.dodge = 0.39
      attack.dodgeAt = Infinity
    }
  }
  launch({ start, target, kind, speed, dodgeAt }) {
    const count = kind === 'fan' ? 5 : kind === 'burst' ? 3 : 1
    const velocity = target.clone().sub(start).normalize().multiplyScalar(speed)
    for (let i = 0; i < count; i++) {
      const vel = velocity.clone(),
        pos = start.clone()
      if (kind === 'fan') vel.applyAxisAngle(up, (i - 2) * 0.24)
      if (kind === 'burst') pos.addScaledVector(vel, -i * 0.16)
      const primary = kind === 'fan' ? 2 : 0
      this.orbs.push({ pos, vel, dodgeAt: i === primary ? dodgeAt : Infinity })
    }
    this.emit('launch', kind)
  }
  updateOrbs(dt) {
    const p = this.player
    this.orbs = this.orbs.filter((orb) => {
      const { pos, vel } = orb
      this.cue(orb)
      pos.addScaledVector(vel, dt)
      if (Math.hypot(pos.x - p.x, pos.z - p.z) < 0.92 && pos.y > p.y + 0.1 && pos.y < p.y + 2.96) {
        if (!this.immune) {
          this.immune = 0.7
          this.hp = Math.max(0, this.hp - 20)
          this.emit('hurt')
          if (!this.hp) {
            this.state = 'lost'
            this.emit('lost')
          }
        }
        return false
      }
      return pos.y > 0 && pos.length() < 30
    })
  }
}
