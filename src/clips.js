import { beat, pattern, laserLead } from './battle.js'

const effects = [
  'start',
  'laser',
  'roll',
  'tremor',
  'leap',
  'shock',
  'ambush',
  'grab',
  'dodge',
  'shot',
  'block',
  'hurt',
  'jump',
  'launch',
  'phase',
  'lost',
  'clear',
]

export function clipName(name, kind, lead) {
  if (name === 'warn' || name === 'lock') return kind + '-' + Math.round(lead * 1000) + 'ms'
  if (name === 'emerge') return 'ambush'
  if (name === 'bite') return 'grab'
  return name
}

// One recording per distinct warning rhythm, including the faster stage 3 laser.
export const clips = new Map(effects.map((name) => [name, [name]]))
function cue(name, kind, lead) {
  clips.set(clipName(name, kind, lead), [name, kind, lead])
}
for (const stage of [0, 1, 2]) {
  if (stage > 0) cue('lock', 'laser', laserLead(stage))
  for (let phase = 1; phase <= stage + 1; phase++) {
    for (const { kind, lead } of pattern(stage, phase)) cue('warn', kind, lead * beat(stage))
  }
}
