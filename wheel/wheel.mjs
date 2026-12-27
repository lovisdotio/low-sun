import {drive, screen, view, choose} from './controls.mjs'

const frame = document.querySelector('iframe')
const button = document.querySelector('#wheel')
const panel = document.querySelector('dialog')
const heading = panel.querySelector('h1')
const message = panel.querySelector('p')
const accept = panel.querySelector('#accept')
const cancel = panel.querySelector('#cancel')
const invite = panel.querySelector('#invite')
const qr = invite.querySelector('img')
const code = invite.querySelector('#code')
const fallback = invite.querySelector('small')
const wheel = {steer:0, gas:0, brake:0, paused:false}
let room, roster, driver, sent, visit = 0, previous = [], attempt, animation, expiry

function clearInvite() {
  invite.hidden = true
  qr.removeAttribute('src')
  code.textContent = ''
}

function show(title, text, action, dismiss = 'Cancel') {
  clearInvite()
  heading.textContent = title
  message.textContent = text
  accept.textContent = action || ''
  accept.hidden = !action
  cancel.textContent = dismiss
  if (!panel.open) panel.showModal()
  const target = action ? accept : cancel
  target.focus()
}

function neutral() {
  wheel.steer = wheel.gas = wheel.brake = 0
  previous = []
}

function hold() {
  neutral()
  wheel.paused = true
  const game = frame.contentWindow.game
  if (game) {
    game.wheel = wheel
    game.sound.suspend()
  }
}

function resume() {
  clearInvite()
  wheel.paused = false
  panel.close()
  if (!document.hidden) {
    frame.contentWindow.focus()
    frame.contentWindow.game?.sound.resume()
  }
}

function stop() {
  attempt?.abort()
  attempt = null
  clearTimeout(expiry)
  cancelAnimationFrame(animation)
  neutral()
  driver = sent = null
  const w = frame.contentWindow
  if (w.game) w.game.wheel = null
  const hint = w.document.querySelector('#hint')
  if (hint?.dataset.local) {
    hint.textContent = hint.dataset.local
    delete hint.dataset.local
  }
  roster?.close()
  const old = room
  roster = room = null
  document.body.classList.remove('results')
  button.classList.remove('paired')
  button.textContent = 'Phone wheel'
  resume()
  old?.close()
}

function failed() {
  stop()
  hold()
  show('Wheel unavailable', 'Check your connection and the local SDK. Retry to open a new room on controller.plus or cancel to play locally.', 'Retry')
}

function pause() {
  hold()
  const driving = sent === 'drive'
  show('Paused', driving ? 'Choose a route on your phone or resume. START retries the run. SELECT opens worlds or the junction map.'
    : 'Resume to return to the game, or disconnect to use local controls.', 'Resume', 'Disconnect')
}

// Observer aussi les changements faits au clavier, à la manette ou sur le jeu lui-même.
function refresh() {
  const w = frame.contentWindow
  if (w.game && w.game.wheel !== wheel) attach(w)
  const id = screen(w, wheel.paused)
  if (id !== sent) {
    neutral()
    sent = id
    document.body.classList.toggle('results', ['map','result','tally'].includes(id))
    // Après une reprise, renvoyer le panneau même si le texte est identique.
    visit++
    try { room.view(driver.id, view(id, w.niveau?.on, visit)) }
    catch { failed(); return }
  }
  animation = requestAnimationFrame(refresh)
}

function attach(w) {
  w.game.wheel = wheel
  w.game.score.unranked = true
  const hint = w.document.querySelector('#hint')
  hint.dataset.local ??= hint.textContent
  hint.textContent = 'Tilt or drag to steer and roll · Brake + turn to drift · Pause for routes'
}

function changed(players) {
  if (driver && !players.has(driver.id)) return stop()
  if (!driver) driver = players.values().next().value
  if (!players.online || (driver && !driver.connected)) {
    cancelAnimationFrame(animation)
    sent = null
    hold()
    button.textContent = 'Reconnecting'
    show('Reconnecting…', 'Keep the controller tab open to return, or disconnect to use local controls.', null, 'Disconnect')
  } else if (driver) {
    if (sent) return
    cancelAnimationFrame(animation)
    button.textContent = 'P1 Phone · Paired'
    button.classList.add('paired')
    if (frame.contentWindow.game) attach(frame.contentWindow)
    resume()
    refresh()
  } else {
    show('Scan to drive', 'Scan this code with your phone camera. Tap Join in your browser, then Play or Skip. Turn the phone sideways.')
    invite.hidden = false
    qr.hidden = !room.qrSVG
    if (room.qrSVG) qr.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(room.qrSVG)
    code.textContent = room.joinCode || ''
    fallback.textContent = room.joinCode ? 'Or use Enter Code on controller.plus' : ''
    if (qr.hidden && !room.joinCode) failed()
  }
}

qr.onerror = () => {
  if (invite.hidden) return
  qr.hidden = true
  if (!code.textContent) failed()
}

function input({playerId, input}) {
  const w = frame.contentWindow
  if (!driver?.connected || playerId !== driver.id || sent !== 'drive' ||
      screen(w, wheel.paused) !== sent || document.hidden) return
  const edge = i => input.buttons[i] > .5 && !(previous[i] > .5)
  Object.assign(wheel, drive(input))
  if (!w.game.sound.ctx && (wheel.gas || wheel.brake || wheel.steer || edge(5))) w.game.sound.start()
  if (edge(3)) return pause()
  if (edge(9)) w.game.newRace()
  else if (edge(8)) w.niveau.on ? w.niveau.ouvrirChoix() : w.game.selecteur.ouvrir()
  else if (edge(2)) {
    if (w.niveau.introT > 0) w.niveau.manette(i=>i === 0)
    else w.game.crash.passer()
  }
  if (edge(4)) w.game.sound.setMuted(!w.game.sound.muted)
  if (edge(5)) w.game.sound.radioSuivant()
  previous = input.buttons
}

function action({playerId, event, payload}) {
  if (!driver?.connected || playerId !== driver.id) return
  if (event === 'controller-leave') {
    room.remove(playerId)
    stop()
    return
  }
  const w = frame.contentWindow
  if (event !== 'low-sun' || !sent || payload?.visit !== visit || screen(w, wheel.paused) !== sent || document.hidden) return
  if (choose(w, sent, payload.label) && wheel.paused) resume()
}

async function connect() {
  const current = new AbortController()
  attempt = current
  hold()
  show('Connecting…', 'Opening a one-driver room on controller.plus.')
  try {
    const {createRoom, trackPlayers} = await import('./sdk/src/relay-host.mjs')
    if (attempt !== current) return
    const opened = await createRoom({
      signal:current.signal,
      game:{id:'low-sun', name:'Low Sun'}, maxPlayers:1, localControllers:false,
      relay:'https://controller.plus', peer:false,
      fetchImpl:(url, init)=>fetch(url, {...init, credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'})
    })
    if (attempt !== current) return opened.close()
    room = opened
    room.on('reconnect', () => { neutral(); sent = null })
    room.on('input', input)
    room.on('event', action)
    room.on('error', () => {
      if (room === opened && (opened.session.finalError || roster?.online)) failed()
    })
    room.session.on('disconnected', () => {
      if (room === opened && opened.session.finalError) failed()
    })
    if (opened.expires) expiry = setTimeout(failed, Math.max(0, Date.parse(opened.expires) - Date.now()))
    const players = trackPlayers(room, {changed})
    if (room === opened) roster = players
    else players.close()
  } catch {
    if (current === attempt) failed()
  } finally {
    if (current === attempt) attempt = null
  }
}

button.onclick = () => {
  if (driver) return pause()
  hold()
  show('Phone wheel', 'Connect to the Controller+ relay at controller.plus for pairing and input. Its browser controller counts usage. No app or account needed. Phone runs stay out of the local Top 100.', 'Connect')
}
accept.onclick = () => driver ? resume() : connect()
cancel.onclick = stop
panel.oncancel = e => { e.preventDefault(); driver?.connected ? resume() : stop() }
frame.addEventListener('load', () => {
  const w = frame.contentWindow
  document.body.classList.toggle('title', w.document.documentElement.classList.contains('cover'))
  if (!panel.open) w.focus()
  w.driveBoot?.then(() => {
    if (driver && w.game) attach(w)
    if (panel.open) hold()
  }, () => {})
})
document.addEventListener('visibilitychange', neutral)
addEventListener('pagehide', stop)
