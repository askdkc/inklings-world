import { intersectDisc } from './ray-disc.js'
import { Vector3, Ray, Sphere } from 'three'

export const beat = (stage) => 60 / [132, 145, 152][stage]
export const feeding = { grab: 2.15, emerge: 2.8, bite: 5.7, end: 7.4 }
const attack = (kind, gap, lead = 1.5) => ({ kind, gap, lead })
const encounters = [
  [
    {
      id: 'stingray',
      name: '巨大マダラエイ',
      life: 180,
      attacks: [
        attack('fan', 3),
        attack('fast', 2.5),
        attack('aim', 2),
        attack('burst', 4.5),
        attack('fast', 3),
      ],
    },
  ],
  [
    {
      id: 'jelly',
      name: '深淵クラゲ',
      life: 154,
      radius: [3.2, 2.05, 2.8],
      attacks: [attack('delay', 4, 3), attack('fan', 3), attack('fast', 3), attack('burst', 4)],
    },
    {
      id: 'jelly',
      name: '深淵クラゲ Ⅱ',
      life: 200,
      radius: [3.2, 2.05, 2.8],
      attacks: [
        attack('delay', 3, 3.5),
        attack('fast', 2),
        attack('fan', 2.5),
        attack('burst', 3),
        attack('delay', 2, 3),
        attack('fast', 3.5),
      ],
    },
  ],
  [
    {
      id: 'fish',
      name: '巨大シーラカンス',
      life: 144,
      radius: [4.7, 1.65, 1.65],
      attacks: [attack('burst', 3), attack('fan', 2.5), attack('fast', 3), attack('fan', 3.5)],
    },
    {
      id: 'horse',
      name: 'タツノオトシゴ',
      life: 125,
      radius: [1.35, 2.35, 1.24],
      attacks: [
        attack('delay', 3, 3),
        attack('burst', 2.5),
        attack('fast', 2),
        attack('delay', 3.5, 3),
        attack('aim', 2),
      ],
    },
    {
      id: 'squid',
      name: 'ダイオウイカ',
      life: 245,
      radius: [2.2, 3, 2],
      attacks: [
        attack('fan', 2),
        attack('delay', 3, 3.5),
        attack('burst', 2.5),
        attack('fast', 2),
        attack('fan', 2.5),
        attack('fast', 2),
      ],
    },
  ],
]
export const pattern = (stage, phase) => encounters[stage][phase - 1].attacks
export const rollCooldown = 0.95
const rollDuration = 0.42
export const laserLead = (stage) => (stage === 1 ? 0.62 : 0.52)
export const laserRadius = 1.05
export const laserFlash = 0.24
export const eyeHeight = 2.4
export const clamp = (x, min, max) => Math.max(min, Math.min(x, max))
const up = new Vector3(0, 1, 0)
const unitBody = new Sphere(new Vector3(), 1)

const eye = (player) => player.clone().addScaledVector(up, eyeHeight)
const defaultPitch = 0.112

export class Battle {
  constructor(stage = 0, emit = () => {}) {
    this.emit = emit
    this.reset(stage)
  }
  get enemy() {
    return encounters[this.stage][this.phase - 1]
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
      life: encounters[stage][0].life,
      max: encounters[stage][0].life,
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
      roll: null,
      rollReady: 0,
      laser: null,
      nextLaserWave: 7,
      wave: null,
      nextWave: 7,
      movie: null,
      phaseStart: 0,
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
    if (this.movie) {
      this.advanceMovie(dt)
      return
    }
    this.time += dt
    this.immune = Math.max(0, this.immune - dt)
    this.transform = Math.max(0, this.transform - dt)
    this.move(dt, input)
    this.moveBoss()
    this.cooldown -= dt
    if (!this.transform && this.cooldown <= 0) {
      this.cooldown = 0.103
      this.shoot()
    }
    if (this.state !== 'playing' || this.transform > 0 || this.movie) return
    this.floorStrike()
    if (this.state !== 'playing') return
    this.laserStrike()
    if (this.state !== 'playing') return
    this.telegraph()
    this.updateOrbs(dt)
    if (this.dodge > 0) this.dodge -= dt
  }
  get bank() {
    return this.roll ? this.roll.side * Math.sin((Math.PI * this.roll.elapsed) / rollDuration) : 0
  }
  startRoll(side) {
    if (this.roll || this.time < this.rollReady) return
    this.roll = { side: Math.sign(side), yaw: this.yaw, elapsed: 0 }
    this.rollReady = this.time + rollCooldown
    this.emit('roll')
  }
  move(dt, { jump, side = 0, forward = 1, roll = 0 }) {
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

    if (roll) this.startRoll(roll)
    if (this.roll) {
      const r = this.roll
      const previous = r.elapsed / rollDuration
      r.elapsed = Math.min(rollDuration, r.elapsed + dt)
      const progress = r.elapsed / rollDuration
      // Integrate the same ease-out curve at any refresh rate.
      const travel = 4.6 * r.side * ((1 - previous) ** 3 - (1 - progress) ** 3)
      p.x += travel * Math.cos(r.yaw)
      p.z -= travel * Math.sin(r.yaw)
      if (progress >= 1) this.roll = null
    }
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
    const t = (this.time - this.phaseStart) * [1.22, 1.44, 1.53][this.stage] * (this.phase === 2 ? 1.28 : 1)
    const a = Math.atan2(this.player.x, this.player.z)
    const offset =
      (this.enemy.id === 'horse' ? 4.7 : 5.7 + this.stage * 0.3) *
      Math.sin(0.68 * t) *
      (0.76 + 0.24 * Math.cos(0.76 * t))
    this.boss.set(
      Math.cos(a) * offset,
      (this.enemy.id === 'jelly' ? 4.7 : 5.1) + Math.sin(t * 1.4) * 0.54,
      -Math.sin(a) * offset,
    )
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
      if (
        distance < range &&
        dir.dot(orb.pos.clone().sub(ray.origin)) > 0 &&
        ray.distanceToPoint(orb.pos) < 0.59 + distance * 0.024
      ) {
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
      const angle = -Math.atan2(this.player.x - this.boss.x, this.player.z - this.boss.z)
      const origin = ray.origin.clone().sub(this.boss).applyAxisAngle(up, angle)
      const direction = dir.clone().applyAxisAngle(up, angle)
      if (this.enemy.id === 'stingray') {
        origin.y -= 0.14 * Math.sin(this.clock * 2)
        const local = new Ray(origin, direction)
        const distance = intersectDisc(local, this.clock)
        if (Number.isFinite(distance)) {
          target = ray.at(distance, target)
          this.damageBoss(local.distanceToPoint(unitBody.center) < 1 ? 1.5 : 1)
        }
      } else {
        // Intersect in body coordinates so the narrow seahorse and long fish have different silhouettes.
        const radius = new Vector3(...this.enemy.radius)
        origin.divide(radius)
        direction.divide(radius)
        const scale = direction.length()
        const local = new Ray(origin, direction.normalize())
        const distance = local.distanceToPoint(unitBody.center)
        if (distance < 1) {
          const surface = local.intersectSphere(unitBody, new Vector3())
          target = ray.at(origin.distanceTo(surface) / scale, target)
          this.damageBoss(distance < 0.4 ? 1.5 : 1)
        }
      }
    }
    this.recoil = 0.09
    this.emit('shot', target)
  }
  damageBoss(n) {
    if (this.movie || this.transform > 0 || this.state !== 'playing') return
    this.hit = 0.065
    this.life = Math.max(0, this.life - n)
    if (this.life) return
    this.warnings = []
    this.orbs = []
    this.dodge = 0
    this.immune = 0
    this.wave = null
    this.laser = null
    this.roll = null
    this.rollReady = 0
    if (this.enemy.id === 'horse') {
      this.movie = { elapsed: 0 }
      this.emit('ambush')
    } else if (this.phase < encounters[this.stage].length) {
      this.nextPhase()
    } else {
      this.state = 'clear'
      this.emit('clear', this.boss)
    }
  }
  nextPhase() {
    this.phase++
    this.hp = Math.min(100, this.hp + 40)
    this.life = this.max = this.enemy.life
    this.phaseStart = this.time
    this.transform = this.enemy.id === 'squid' ? 0 : 1.45
    this.attackIndex = 0
    const now = this.time / beat(this.stage)
    this.next = now + (this.transform ? 5 : 3)
    this.nextWave = now + (this.transform ? 9 : 6)
    this.nextLaserWave = this.nextWave
    this.emit('phase', this.enemy.name)
  }
  advanceMovie(dt) {
    const scene = this.movie
    const before = scene.elapsed
    scene.elapsed += dt
    for (const key of ['grab', 'emerge', 'bite']) {
      if (before < feeding[key] && scene.elapsed >= feeding[key]) this.emit(key)
    }
    if (scene.elapsed >= feeding.end) {
      this.movie = null
      this.player.set(0, 0, 15)
      this.vy = 0
      this.boss.set(0, 5.1, 0)
      this.center()
      this.nextPhase()
    }
  }
  hurt(amount) {
    this.immune = 0.7
    this.hp = Math.max(0, this.hp - amount)
    this.emit('hurt')
    if (!this.hp) {
      this.state = 'lost'
      this.emit('lost')
    }
  }
  get waveInterval() {
    return this.phase === 1 ? 7 : 6
  }
  floorStrike() {
    const pulse = beat(this.stage)
    const until = this.nextWave * pulse - this.time
    if (!this.wave && until <= 1.28) {
      this.wave = { remaining: until, signaled: false }
      this.emit('tremor')
    }
    if (!this.wave) return
    this.wave.remaining = until
    if (until <= 0.6 && !this.wave.signaled) {
      this.wave.signaled = true
      this.emit('leap')
    }
    if (until <= 0) {
      this.wave = null
      this.nextWave += this.waveInterval
      this.emit('shock')
      // A floor-wide hazard is independent of projectile interception and hit invulnerability.
      if (this.player.y < 1.35) this.hurt(40)
    }
  }
  // Lock after landing from every other shockwave. Plan ahead so a delayed
  // projectile won't launch during the short window for a sideways dodge.
  get nextLaser() {
    if (this.stage === 0) return Infinity
    return (this.nextLaserWave + (this.phase === 1 ? 1.6 : 1.35)) * beat(this.stage)
  }
  laserStrike() {
    if (this.time >= this.nextLaser && !this.laser) {
      const start = this.boss.clone()
      start.y -= 0.42
      const target = this.player.clone()
      target.y = 1.78
      const direction = target.sub(start).normalize()
      const lead = laserLead(this.stage)
      this.laser = { start, direction, at: this.time + lead, lead, fired: false }
      this.nextLaserWave += 2 * this.waveInterval
      this.emit('lock', 'laser', lead)
    }
    const beam = this.laser
    if (!beam || this.time < beam.at) return
    if (!beam.fired) {
      beam.fired = true
      this.emit('laser')
      const ray = new Ray(beam.start, beam.direction)
      const feet = this.player.clone().addScaledVector(up, 0.4)
      const head = eye(this.player)
      const distance = ray.distanceSqToSegment(feet, head)
      if (!this.roll && distance < (laserRadius + 0.48) ** 2) this.hurt(60)
      else this.emit('evaded')
    }
    if (this.time >= beam.at + laserFlash) this.laser = null
  }
  scheduleAttack(pulse) {
    const list = pattern(this.stage, this.phase)
    const { kind, gap, lead } = list[this.attackIndex % list.length]
    if (this.laser || this.time + lead * pulse > this.nextLaser - 0.5) {
      this.next++
      return
    }
    this.attackIndex++
    this.next += gap
    const start = this.boss.clone()
    start.y -= 0.7
    const side = this.attackIndex % 2 ? 1 : -1
    const offset = side * (kind === 'fan' ? 2.9 : kind === 'burst' ? 3.8 : kind === 'delay' ? 3.3 : 2.4)
    const a = Math.atan2(this.player.x, this.player.z)
    start.x += offset * Math.cos(a) + 2 * Math.sin(a)
    start.z += -offset * Math.sin(a) + 2 * Math.cos(a)
    const target = eye(this.player)
    target.y = 1.85
    const speed =
      (kind === 'fast' || kind === 'delay' ? 27 : 12) + (this.stage + 1) * 1.8 + (this.phase - 1) * 1.8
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
  telegraph() {
    const pulse = beat(this.stage)
    if (this.time >= this.next * pulse) this.scheduleAttack(pulse)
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
      if (!this.laser) this.emit('dodge')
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
        if (!this.immune && !this.roll) this.hurt(20)
        return false
      }
      return pos.y > 0 && pos.length() < 30
    })
  }
}
