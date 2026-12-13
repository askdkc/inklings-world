export function score(tone, name, kind, lead) {
  switch (name) {
    case 'start':
      ;[523, 784, 1046].forEach((note, i) => tone(note, note, 0.32, 0.24, 'triangle', i * 0.084))
      break
    case 'warn': {
      const pitch = { aim: 660, fan: 784, burst: 880, fast: 1175, delay: 988 }[kind]
      const count = kind === 'delay' ? 4 : 3
      for (let i = 0; i < count; i++) {
        const f = pitch * (1 + i * 0.25)
        tone(f, f, 0.18, 0.21, 'sine', (lead * i) / count)
      }
      break
    }
    case 'lock':
      for (let i = 0; i < 3; i++) tone(1620, 1280, 0.115, 0.15, 'square', (lead * i) / 3)
      tone(280, 2100, lead, 0.23, 'triangle')
      break
    case 'laser':
      tone(2400, 70, 0.29, 0.22, 'sawtooth')
      tone(320, 37, 0.42, 0.32)
      break
    case 'roll':
      tone(530, 90, 0.32, 0.22, 'triangle')
      tone(110, 440, 0.22, 0.12, 'sine', 0.1)
      break
    case 'tremor':
      tone(128, 42, 0.65, 0.38, 'triangle')
      tone(150, 55, 0.38, 0.32, 'triangle', 0.29)
      break
    case 'leap':
      tone(620, 1860, 0.27, 0.34, 'sine')
      tone(930, 2790, 0.23, 0.18, 'triangle', 0.085)
      break
    case 'shock':
      tone(156, 23, 0.45, 0.28, 'sawtooth')
      break
    case 'ambush':
      tone(94, 34, 2.7, 0.4, 'triangle')
      tone(47, 117, 2.15, 0.23, 'sawtooth')
      break
    case 'grab':
      tone(322, 32, 0.35, 0.29, 'sawtooth')
      tone(117, 23, 0.69, 0.41)
      break
    case 'dodge':
      tone(880, 310, 0.19, 0.24, 'triangle')
      break
    case 'shot':
      tone(410, 76, 0.104, 0.075, 'triangle')
      break
    case 'block':
      tone(1600, 2850, 0.14, 0.16)
      break
    case 'hurt':
      tone(154, 36, 0.32, 0.24, 'sawtooth')
      break
    case 'jump':
      tone(196, 670, 0.27, 0.17, 'triangle')
      break
    case 'launch':
      tone(760, 80, 0.31, 0.13, 'sawtooth')
      break
    case 'phase':
    case 'lost':
    case 'clear': {
      const notes = name === 'clear' ? [523, 659, 784, 1046, 1568] : [523, 415, 311, 220, 110]
      notes.forEach((note, i) => tone(note, note, 0.5, 0.22, 'triangle', i * 0.112))
    }
  }
}
