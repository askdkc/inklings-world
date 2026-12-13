import { clips, clipName } from './clips.js'

export class Music {
  enabled = true
  playing = false
  stage = 0
  track = new Audio('audio/stage-1.wav')
  buffers = new Map()
  players = []

  constructor(report) {
    this.report = report
    this.track.loop = true
    this.track.preload = 'auto'
  }

  async loadEffect(name) {
    try {
      const response = await fetch('audio/' + name + '.wav')
      if (!response.ok) return
      const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer())
      this.buffers.set(name, buffer)
    } catch {
      // Use the same WAV directly through a media element if decoding fails.
    }
  }

  unlock() {
    if (!this.enabled) return
    // Begin playback in the tap handler, before the motion permission prompt.
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback')
        navigator.audioSession.type = 'playback'
    } catch {
      /* Optional on mobile browsers. */
    }
    if (this.playing && this.track.paused) {
      this.track.play().catch((error) => {
        if (error.name !== 'AbortError' && this.playing && this.enabled)
          this.report('BGMを再生できません。右上の音をオフにしてからオンにしてください')
      })
    }
    // file: does not allow fetch in many browsers. Native audio still works.
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context || location.protocol === 'file:') return
    try {
      if (!this.ctx) {
        this.ctx = new Context()
        this.master = this.ctx.createGain()
        this.master.connect(this.ctx.destination)
        for (const name of clips.keys()) this.loadEffect(name)
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {
      /* Fall back to the media players below. */
    }
  }

  start(stage) {
    this.playing = true
    if (this.stage !== stage) this.track.src = 'audio/stage-' + (stage + 1) + '.wav'
    this.stage = stage
    this.track.currentTime = 0
    this.unlock()
    this.event('start')
  }

  stopPlayers() {
    this.track.pause()
    for (const player of this.players) player.pause()
  }

  toggle() {
    this.enabled = !this.enabled
    if (this.master) this.master.gain.value = this.enabled ? 1 : 0
    if (this.enabled) {
      this.unlock()
      this.event('start')
    } else this.stopPlayers()
  }

  pause() {
    this.playing = false
    this.stopPlayers()
    if (this.ctx) this.ctx.suspend().catch(() => {})
  }

  resume() {
    this.playing = true
    this.unlock()
  }

  event(name, kind, lead) {
    if (name === 'clear' || name === 'lost') {
      this.playing = false
      this.track.pause()
    }
    if (!this.enabled) return
    const key = clipName(name, kind, lead)
    if (!clips.has(key)) return
    if (this.ctx?.state === 'running' && this.buffers.has(key)) {
      const source = this.ctx.createBufferSource()
      source.buffer = this.buffers.get(key)
      source.connect(this.master)
      source.start()
      return
    }
    let player = this.players.find((audio) => audio.paused)
    if (!player) {
      player = new Audio()
      this.players.push(player)
    }
    const path = 'audio/' + key + '.wav'
    if (player.getAttribute('src') !== path) player.src = path
    player.currentTime = 0
    player.play().catch((error) => {
      if (error.name !== 'AbortError' && this.enabled) this.report('効果音を再生できません')
    })
  }
}
