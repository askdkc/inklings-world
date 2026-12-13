import { Battle, rollCooldown } from './battle.js'
import { createView } from './view.js'
import { controls } from './controls.js'
import { Music } from './music.js'
import { setupFullscreen } from './fullscreen.js'

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map((el) => [el.id, el]))
let view
const music = new Music(notice)
const touch = navigator.maxTouchPoints > 0
ui.rollHint.textContent = touch ? '左右スワイプ' : 'Q  /  E'
const game = new Battle(0, onEvent)
const onTitle = () => document.body.classList.contains('on-title')
const input = controls(game, { onTitle, begin, pause, resume, notice, unlock: () => music.unlock() })
ui.start.onclick = input.startFromTitle
setupFullscreen(ui.fullscreen, ui.screenLabel, ui.screenStatus)
const installed =
  navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
ui.installHint.hidden = !touch || installed
if (/Android/i.test(navigator.userAgent)) {
  ui.installSteps.textContent = 'Chromeの「︙」→「ホーム画面に追加」→「インストール」'
}
if (installed || (touch && ui.fullscreen.disabled)) ui.fullscreen.hidden = true
let previousState = 'ready',
  timer,
  noticeTimer
function begin() {
  const first = onTitle()
  document.body.classList.remove('on-title')
  music.start(game.stage)
  view ??= createView(ui.world)
  game.start()
  last = performance.now()
  if (first) requestAnimationFrame(frame)
}
function notice(text) {
  ui.notice.textContent = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (ui.notice.textContent = ''), 1500)
}
function onEvent(type, data, lead) {
  music.event(type, data, lead)
  view.event(type, data)
  if (type === 'evaded') notice('レーザー回避！')
  if (type === 'ambush') {
    input.clear()
    notice('')
  }
  if (type === 'phase') {
    if (game.enemy.id === 'squid') input.recalibrate()
    notice(game.enemy.id === 'squid' ? 'ダイオウイカ出現！' : data)
  }
  if (type === 'lost' || type === 'clear') {
    input.clear()
    timer = setTimeout(() => showPanel(type), 760)
  }
}
function showPanel(mode) {
  const paused = game.state === 'paused',
    last = game.stage === 2
  ui.label.textContent = onTitle() ? 'INKLINGS WORLD' : 'STAGE 0' + (game.stage + 1)
  ui.heading.textContent = {
    guide: '操作方法',
    pause: '一時停止',
    lost: 'ゲームオーバー',
    clear: last ? '全ステージクリア！' : 'ステージクリア！',
  }[mode]
  ui.guide.hidden = mode !== 'guide'
  ui.gyro.hidden = !paused || !navigator.maxTouchPoints
  ui.result.hidden = mode === 'guide'
  ui.result.textContent = paused
    ? game.enemy.name
    : '撃ち落とした弾　' + game.blocks + ' 発　 /　タイム　' + game.time.toFixed(1) + ' 秒'
  ui.resume.textContent = paused
    ? previousState === 'ready'
      ? '画面に戻る'
      : 'バトルに戻る'
    : mode === 'lost'
      ? 'もう一度挑戦'
      : last
        ? '最初から遊ぶ'
        : '次のステージへ'
  ui.restart.hidden = !paused || previousState === 'ready'
  ui.panel.showModal()
}
function pause(mode = 'pause') {
  if (!['ready', 'playing'].includes(game.state)) return
  previousState = game.state
  game.state = 'paused'
  input.clear()
  music.pause()
  showPanel(mode)
}
function reset(stage) {
  clearTimeout(timer)
  ui.panel.close()
  notice('')
  input.clear()
  game.reset(stage)
  input.recalibrate()
}
function resume() {
  if (game.state === 'paused') {
    ui.panel.close()
    game.state = previousState
    if (game.state === 'playing') music.resume()
  } else reset(game.state === 'clear' ? (game.stage + 1) % 3 : game.stage)
}
ui.sound.onclick = () => {
  music.toggle()
  ui.sound.classList.toggle('muted', !music.enabled)
  ui.sound.setAttribute('aria-label', music.enabled ? '音をオフにする' : '音をオンにする')
}
ui.pause.onclick = () => pause()
ui.help.onclick = () => pause('guide')
ui.resume.onclick = resume
ui.restart.onclick = () => reset(game.stage)
ui.panel.oncancel = (e) => {
  e.preventDefault()
  if (game.state === 'paused') resume()
}

const alerts = { aim: '単発', fan: '拡散弾', burst: '3連射', fast: '高速弾', delay: 'ディレイ' }
function updateHUD(position) {
  const name = game.enemy.name
  if (ui.name.textContent !== name) ui.name.textContent = name
  if (Number(ui.number.textContent) !== game.stage + 1) ui.number.textContent = '0' + (game.stage + 1)
  if (Number(ui.hp.textContent) !== game.hp) ui.hp.textContent = game.hp
  for (const [i, bar] of [...ui.health.children].entries()) bar.classList.toggle('empty', i * 20 >= game.hp)
  ui.fill.style.transform = 'scaleX(' + game.life / game.max + ')'
  ui.reticle.classList.toggle('hit', game.hit > 0)
  ui.damage.style.opacity = Math.max(0, game.immune - 0.18)
  const w = game.warnings[0]
  const ready = game.state === 'ready'
  const laser = game.laser && !game.laser.fired
  ui.roll.classList.toggle('rolling', !!game.roll)
  ui.roll.classList.toggle('charging', game.rollReady > game.time)
  ui.charge.style.transform =
    'scaleX(' + Math.max(0, 1 - Math.max(0, game.rollReady - game.time) / rollCooldown) + ')'
  ui.warning.classList.toggle('laser', !!laser)
  ui.warning.hidden = !ready && !laser && !game.wave && !w && game.dodge <= 0
  document.body.classList.toggle('cinematic', !!game.movie)
  ui.warning.classList.toggle('wave', !!game.wave)
  ui.jump.classList.toggle('leap', !!game.wave?.signaled)
  const text = ready
    ? touch
      ? 'タップで戦闘開始 ・ 自動連射'
      : 'クリックで戦闘開始 ・ 自動連射'
    : laser
      ? touch
        ? '« レーザー！ 左右スワイプ »'
        : '« レーザー！ Q / E で回避 »'
      : game.wave
        ? game.wave.signaled
          ? '↑ 今だ！ 長押しジャンプ'
          : '⚠ 床衝撃波 ・ 射撃無効'
        : game.dodge > 0
          ? '迎撃！'
          : w
            ? '⚠  ' + alerts[w.kind]
            : ''
  if (ui.warning.textContent !== text) ui.warning.textContent = text
  const outside = position.z > 1 || Math.abs(position.x) > 1 || Math.abs(position.y) > 1
  ui.arrow.style.display = outside ? 'block' : 'none'
  if (outside) {
    const angle = Math.atan2(-position.y, position.x) + (position.z > 1 ? Math.PI : 0)
    ui.arrow.style.left = 50 + Math.cos(angle) * 40 + '%'
    ui.arrow.style.top = 47 + Math.sin(angle) * 34 + '%'
    ui.arrow.style.transform = 'translateX(-50%) rotate(' + angle + 'rad)'
  }
}
let last = performance.now()
function frame(now) {
  const dt = Math.max(0, Math.min(0.08, (now - last) / 1000))
  last = now
  if (game.state !== 'paused') {
    const actions = game.movie ? {} : input.read(dt)
    const steps = Math.max(1, Math.ceil(dt * 120))
    for (let i = 0; i < steps; i++) game.step(dt / steps, actions)
  }
  updateHUD(view.draw(game, dt))
  requestAnimationFrame(frame)
}
