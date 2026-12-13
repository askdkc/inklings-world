import { Quaternion, Euler, Vector3 } from 'three'
import { clamp } from './battle.js'

const rad = Math.PI / 180
const axis = new Vector3(0, 0, 1)
export function deviceRotation({ alpha, beta, gamma }, angle) {
  // W3C device orientation is intrinsic Z-X-Y. Express it in screen axes.
  return new Quaternion()
    .setFromEuler(new Euler(beta * rad, gamma * rad, (alpha ?? 0) * rad, 'ZXY'))
    .multiply(new Quaternion().setFromAxisAngle(axis, -angle * rad))
}

export function controls(game, actions) {
  const pointers = new Map(),
    keys = new Set()
  const jump = document.querySelector('#jump')
  const gyro = document.querySelector('#gyro')
  const orientation = window.DeviceOrientationEvent
  let motion = false,
    requested = false,
    baseline,
    lastAngle,
    dragX = 0,
    dragY = 0
  let tapJump = false,
    pendingRoll = 0
  let tiltX = 0,
    tiltY = 0,
    resetGesture = false
  const delta = new Euler(0, 0, 0, 'YXZ')
  const available = orientation && window.isSecureContext
  function gyroLabel() {
    gyro.textContent = motion ? 'ジャイロをオフにする' : 'ジャイロを有効にする'
    if (!available) {
      gyro.disabled = true
      gyro.textContent = window.isSecureContext
        ? 'ジャイロ非対応 ・ ドラッグで操作'
        : 'ジャイロの利用には HTTPS が必要です'
    }
  }
  gyroLabel()
  function recalibrate() {
    baseline = null
    dragX = game.yaw
    dragY = game.pitch
    tiltX = tiltY = 0
  }
  recalibrate()
  function reset() {
    game.center()
    recalibrate()
    actions.notice('視点をリセットしました')
  }
  function onMotion(e) {
    if (!motion || game.state === 'paused' || e.beta == null || e.gamma == null) return
    const angle = window.screen.orientation?.angle ?? window.orientation ?? 0
    if (angle !== lastAngle) recalibrate()
    lastAngle = angle
    const q = deviceRotation(e, angle)
    if (!baseline) baseline = q.clone().invert()
    delta.setFromQuaternion(q.premultiply(baseline))
    tiltX = delta.y * 1.3
    tiltY = delta.x * 1.15
  }
  async function enable() {
    if (!available) return
    requested = true
    try {
      if (orientation.requestPermission && (await orientation.requestPermission()) !== 'granted') {
        gyro.textContent = 'ジャイロ未許可 ・ 再試行'
        actions.notice('ジャイロが許可されていません。ドラッグで操作できます')
        return
      }
      recalibrate()
      motion = true
      window.addEventListener('deviceorientation', onMotion)
      gyroLabel()
    } catch {
      gyro.textContent = 'ジャイロを再試行'
      actions.notice('ジャイロが使えません。ドラッグで操作できます')
    }
  }
  gyro.onclick = () => {
    if (!motion) {
      enable()
      return
    }
    motion = false
    window.removeEventListener('deviceorientation', onMotion)
    recalibrate()
    gyroLabel()
  }
  function begin(fromTitle = false) {
    if (game.state !== 'ready') return
    actions.begin()
    // A button click can request motion access directly. Touch starts must wait for release.
    if (!requested && navigator.maxTouchPoints > 0 && (fromTitle || !orientation?.requestPermission)) enable()
  }
  function startFromTitle() {
    begin(true)
  }
  function clear() {
    tapJump = false
    pendingRoll = 0
    pointers.clear()
    keys.clear()
    resetGesture = false
    jump.classList.remove('active')
  }
  window.addEventListener('pointerdown', (e) => {
    if (actions.onTitle() || game.movie || !['ready', 'playing'].includes(game.state) || e.button !== 0)
      return
    const btn = e.target.closest('button')
    if (btn && btn !== jump) return
    e.preventDefault()
    e.target.setPointerCapture(e.pointerId)
    const role = btn?.id ?? (e.pointerType === 'touch' ? 'pending' : 'aim')
    pointers.set(e.pointerId, {
      role,
      start: e.timeStamp,
      x: e.clientX,
      y: e.clientY,
      touch: e.pointerType === 'touch',
    })
    if ([...pointers.values()].filter((p) => p.touch).length >= 3) {
      if (!resetGesture) reset()
      resetGesture = true
      pendingRoll = 0
      tapJump = false
      return
    }
    tapJump ||= role === 'jump'
    begin()
  })
  // Touch release provides user activation for iOS permission dialogs and audio.
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || game.state !== 'playing') return
    actions.unlock()
    if (!requested && orientation?.requestPermission) enable()
  })
  // Hold the first few pixels of a touch until aiming and rolling can be distinguished.
  function movePointer(e) {
    const p = pointers.get(e.pointerId)
    if (!p || resetGesture || p.role === 'jump' || p.role === 'rolled') return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    const span = Math.min(innerWidth, innerHeight)
    if (p.role === 'pending') {
      const elapsed = e.timeStamp - p.start
      const horizontal = Math.abs(dx) > 1.5 * Math.abs(dy)
      if (
        elapsed <= 200 &&
        horizontal &&
        Math.abs(dx) >= clamp(span * 0.08, 28, 48) &&
        Math.abs(dx) >= elapsed * 0.24
      ) {
        pendingRoll = Math.sign(dx)
        p.role = 'rolled'
        return
      }
      if (e.type !== 'pointerup' && elapsed < 115 && (horizontal || Math.abs(dy) < 8)) return
      p.role = 'aim'
    }
    const k = 2.15 / span
    dragX -= dx * k
    dragY = clamp(dragY - dy * k, -1.15 - tiltY, 1.22 - tiltY)
    p.x = e.clientX
    p.y = e.clientY
  }
  window.addEventListener('pointermove', movePointer)
  function release(e) {
    if (e.type === 'pointerup') movePointer(e)
    pointers.delete(e.pointerId)
    if (!pointers.size) resetGesture = false
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    window.addEventListener(type, release)
  window.addEventListener('contextmenu', (e) => e.preventDefault())
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return
    if (actions.onTitle() && game.state === 'ready') {
      if (e.target.closest('button')) return
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault()
        startFromTitle()
      }
      return
    }
    if (e.code === 'Escape') {
      e.preventDefault()
      if (game.state === 'paused') actions.resume()
      else actions.pause()
      return
    }
    if (game.movie || !['playing', 'ready'].includes(game.state)) return
    if (e.code === 'KeyR') return reset()
    if (
      ![
        'Space',
        'KeyA',
        'KeyD',
        'KeyW',
        'KeyS',
        'KeyQ',
        'KeyE',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
      ].includes(e.code)
    )
      return
    e.preventDefault()
    begin()
    if (e.code === 'KeyQ' || e.code === 'KeyE') pendingRoll = e.code === 'KeyQ' ? -1 : 1
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    clear()
    if (game.state === 'playing') actions.pause()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'playing') actions.pause()
  })
  function read(dt) {
    const has = (code) => Number(keys.has(code))
    dragX += (has('ArrowLeft') - has('ArrowRight')) * dt * 1.75
    dragY = clamp(dragY + (has('ArrowUp') - has('ArrowDown')) * dt * 1.35, -1.15 - tiltY, 1.22 - tiltY)
    game.yaw = dragX + tiltX
    game.pitch = dragY + tiltY
    const roles = resetGesture ? [] : [...pointers.values()].map((p) => p.role)
    const input = {
      jump: keys.has('Space') || (!resetGesture && tapJump) || roles.includes('jump'),
      roll: resetGesture ? 0 : pendingRoll,
      side: has('KeyD') - has('KeyA'),
      forward: has('KeyS') ? -1 : 1 + has('KeyW'),
    }
    tapJump = false
    pendingRoll = 0
    jump.classList.toggle('active', input.jump)
    return input
  }
  return { read, clear, recalibrate, startFromTitle }
}
