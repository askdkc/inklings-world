export function setupFullscreen(button, label, status) {
  const root = document.documentElement
  const enter = root.requestFullscreen ? 'requestFullscreen' : 'webkitRequestFullscreen'
  const exit = document.exitFullscreen ? 'exitFullscreen' : 'webkitExitFullscreen'
  const available = document.fullscreenEnabled ?? document.webkitFullscreenEnabled
  const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement)

  if (!root[enter] || !document[exit] || available === false) {
    button.disabled = true
    label.textContent = '全画面表示は非対応です'
    return
  }

  function sync() {
    button.setAttribute('aria-pressed', String(active()))
    label.textContent = active() ? '全画面を解除' : '全画面表示'
    status.textContent = ''
  }
  function failed() {
    status.textContent = '全画面表示を切り替えられませんでした'
  }
  button.onclick = async () => {
    try {
      if (active()) await document[exit]()
      else await root[enter]()
    } catch {
      failed()
    }
  }
  document.addEventListener('fullscreenchange', sync)
  document.addEventListener('webkitfullscreenchange', sync)
  document.addEventListener('fullscreenerror', failed)
  document.addEventListener('webkitfullscreenerror', failed)
  sync()
}
