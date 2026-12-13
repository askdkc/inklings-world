// Offline mono PCM renderer. No codecs or system audio devices required to build.
import { beat } from './battle.js'
import { score } from './score.js'
import { clips } from './clips.js'

const rate = 24000
function render(compose, loopSeconds) {
  const notes = []
  let duration = 0
  compose((start, end, length, level, wave = 'sine', delay = 0) => {
    notes.push({ start, end, length, level, wave, delay })
    duration = Math.max(duration, delay + length)
  })
  const pcm = new Float32Array(Math.round((loopSeconds ?? duration) * rate))
  for (const { start, end, length, level, wave, delay } of notes) {
    const offset = Math.round(delay * rate)
    let phase = 0,
      freq = start / rate
    const step = (end / start) ** (1 / (length * rate))
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate
      const envelope = Math.min(1, t / 0.006) * Math.exp((-5 * t) / length) * Math.min(1, (length - t) * 200)
      const value =
        wave === 'triangle'
          ? 1 - 4 * Math.abs(phase - 0.5)
          : wave === 'square'
            ? phase < 0.5
              ? -1
              : 1
            : wave === 'sawtooth'
              ? 2 * phase - 1
              : Math.sin(phase * 2 * Math.PI)
      pcm[(offset + i) % pcm.length] += value * level * envelope
      phase = (phase + freq) % 1
      freq *= step
    }
  }
  const wav = Buffer.alloc(44 + pcm.length * 2)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(pcm.length * 2, 40)
  pcm.forEach((v, i) => wav.writeInt16LE(Math.round(32767 * Math.tanh(v)), 44 + 2 * i))
  return wav
}

function soundtrack(stage) {
  const pulse = beat(stage)
  const root = [110, 123.47, 130.81][stage]
  const melody = [
    [12, 15, 19, 22, 19, 15, 10, 12],
    [19, 24, 22, 19, 15, 14, 10, 7],
    [12, 19, 15, 24, 22, 19, 26, 22],
  ][stage]
  return render((tone) => {
    for (let bar = 0; bar < 4; bar++) {
      const key = root * [1, 0.75, 0.89, 0.667][bar]
      for (let i = 0; i < 16; i++) {
        const t = (bar * 4 + i / 4) * pulse
        if (i % 4 === 0) tone(168, 48, 0.32, 0.37, 'sine', t)
        if (i % 8 === 4) {
          tone(310, 75, 0.2, 0.18, 'triangle', t)
          tone(1400, 280, 0.07, 0.045, 'sawtooth', t + 0.012)
        }
        if (i % 2) tone(7400, 4650, 0.055, 0.03, 'square', t)
        if ([0, 3, 6].includes(i % 8)) {
          tone(key, key * 0.985, 0.36, 0.24, 'triangle', t)
          tone(key * 2, key * 1.98, 0.24, 0.095, 'triangle', t)
        }
        if ([2, 7, 10, 12, 14].includes(i)) {
          const f = key * 2 ** (melody[(bar + (i >> 1)) % 8] / 12)
          tone(f, f, 0.33, 0.105, 'triangle', t)
          tone(f * 2, f * 2, 0.14, 0.045, 'sine', t)
          tone(f, f, 0.21, 0.04, 'triangle', t + pulse * 0.75)
        }
      }
    }
  }, pulse * 16)
}

export function sounds() {
  const files = new Map()
  for (const stage of [0, 1, 2]) files.set(`audio/stage-${stage + 1}.wav`, soundtrack(stage))
  for (const [name, args] of clips)
    files.set(
      `audio/${name}.wav`,
      render((tone) => score(tone, ...args)),
    )
  return files
}
