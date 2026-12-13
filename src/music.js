import { beat } from './battle.js'

export class Music {
  enabled = true
  last = -1
  async unlock() {
    if (!this.enabled) return
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    if (!this.ctx) {
      this.ctx = new Audio()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.48
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') await this.ctx.resume()
  }
  toggle() {
    this.enabled = !this.enabled
    if (this.master) this.master.gain.value = this.enabled ? 0.48 : 0
    if (this.enabled) {
      this.unlock()
      this.tone(620, 880, 0.12, 0.14)
    }
  }
  pause() {
    if (this.ctx) this.ctx.suspend()
  }
  tone(start, end, length, level, wave = 'sine', delay = 0) {
    if (!this.enabled || !this.ctx) return
    const osc = this.ctx.createOscillator(),
      gain = this.ctx.createGain()
    const t = this.ctx.currentTime + delay
    osc.type = wave
    osc.frequency.setValueAtTime(start, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + length)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(level, t + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + length + 0.01)
  }
  rhythm(game) {
    if (game.movie || game.state !== 'playing' || !this.enabled) return
    const tick = Math.floor((game.time * 4) / beat(game.stage))
    if (tick === this.last) return
    this.last = tick
    const key = [110, 123.47, 130.81][game.stage] * [1, 0.75, 0.89, 0.667][(tick >> 4) % 4]
    if (tick % 4 === 0) this.tone(155, 39, 0.26, 0.32)
    if (tick % 8 === 4) this.tone(340, 85, 0.15, 0.105, 'triangle')
    if (tick % 2) this.tone(7800, 4800, 0.04, 0.021, 'square')
    if ([0, 3, 6].includes(tick % 8)) this.tone(key, key * 0.96, 0.24, 0.13, 'triangle')
    if ([2, 7, 10, 12, 14].includes(tick % 16)) {
      const f = key * [4, 6, 8, 9.5, 12][(tick >> 1) % 5]
      this.tone(f, f, 0.18, 0.044, 'square')
    }
  }
  event(name, kind, lead) {
    switch (name) {
      case 'warn': {
        const pitch = { aim: 660, fan: 784, burst: 880, fast: 1175, delay: 988 }[kind]
        const count = kind === 'delay' ? 4 : 3
        for (let i = 0; i < count; i++) {
          const f = pitch * (1 + i * 0.25)
          this.tone(f, f, 0.18, 0.21, 'sine', (lead * i) / count)
        }
        break
      }
      case 'lock':
        for (let i = 0; i < 3; i++) this.tone(1620, 1280, 0.115, 0.15, 'square', (lead * i) / 3)
        this.tone(280, 2100, lead, 0.23, 'triangle')
        break
      case 'laser':
        this.tone(2400, 70, 0.29, 0.22, 'sawtooth')
        this.tone(320, 37, 0.42, 0.32)
        break
      case 'roll':
        this.tone(530, 90, 0.32, 0.22, 'triangle')
        this.tone(110, 440, 0.22, 0.12, 'sine', 0.1)
        break
      case 'tremor':
        this.tone(128, 42, 0.65, 0.38, 'triangle')
        this.tone(150, 55, 0.38, 0.32, 'triangle', 0.29)
        break
      case 'leap':
        this.tone(620, 1860, 0.27, 0.34, 'sine')
        this.tone(930, 2790, 0.23, 0.18, 'triangle', 0.085)
        break
      case 'shock':
        this.tone(156, 23, 0.45, 0.28, 'sawtooth')
        break
      case 'ambush':
      case 'emerge':
        this.tone(94, 34, 2.7, 0.4, 'triangle')
        this.tone(47, 117, 2.15, 0.23, 'sawtooth')
        break
      case 'grab':
      case 'bite':
        this.tone(322, 32, 0.35, 0.29, 'sawtooth')
        this.tone(117, 23, 0.69, 0.41)
        break
      case 'dodge':
        this.tone(880, 310, 0.19, 0.24, 'triangle')
        break
      case 'shot':
        this.tone(410, 76, 0.104, 0.075, 'triangle')
        break
      case 'block':
        this.tone(1600, 2850, 0.14, 0.16)
        break
      case 'hurt':
        this.tone(154, 36, 0.32, 0.24, 'sawtooth')
        break
      case 'jump':
        this.tone(196, 670, 0.27, 0.17, 'triangle')
        break
      case 'launch':
        this.tone(760, 80, 0.31, 0.13, 'sawtooth')
        break
      case 'phase':
      case 'lost':
      case 'clear': {
        const notes = name === 'clear' ? [523, 659, 784, 1046, 1568] : [523, 415, 311, 220, 110]
        notes.forEach((note, i) => this.tone(note, note, 0.5, 0.22, 'triangle', i * 0.112))
      }
    }
  }
}
