// Les pédales et l'inclinaison du volant arrivent comme les gâchettes et le stick.
export function drive({axes, buttons}) {
  const x = axes[0] || 0
  const axis = Math.abs(x) < .15 ? 0 : Math.sign(x) * (Math.abs(x) - .15) / .85
  const brake = Math.max(buttons[6], buttons[1])
  const gas = Math.max(buttons[7], buttons[0])
  return {
    steer: Math.max(-1, Math.min(1, axis + buttons[15] - buttons[14])),
    brake: brake > .05 ? brake : 0,
    gas: brake > .05 || gas <= .05 ? 0 : gas
  }
}

const seat = {playerLabel:'P1 PHONE', playerColor:'#32e5c5'}
const faceLabels = {'face.south':'GAS', 'face.east':'BRAKE', 'face.west':'SKIP', 'face.north':'PAUSE'}
const menus = {
  title: ['Main menu', 'Up', 'Down', 'Start'],
  held: ['Paused', 'Resume'],
  pause: ['Paused', 'Resume', 'Retry', 'Junctions', 'Worlds', 'Profile', 'Radio', 'Mute', 'Crash mode'],
  map: ['Crash junctions', 'Previous', 'Next', 'Drive', 'Free drive', 'Back'],
  worlds: ['Select a world', 'Left', 'Right', 'Up', 'Down', 'Drive', 'Back'],
  tally: ['Junction results', 'Skip'],
  result: ['Junction results', 'Previous', 'Next', 'Choose', 'Retry', 'Map'],
  over: ['Run over', 'Previous', 'Next', 'Choose', 'Retry', 'Continue'],
  profile: ['Driver profile', 'Top 100', 'Back'],
  top: ['Local top 100', 'Back']
}

export function screen(w, paused) {
  if (paused) return screen(w, false) === 'drive' ? 'pause' : 'held'
  if (!w.game) return w.document.querySelector('#title-screen') ? 'title' : 'loading'
  if (w.niveau.selOuvert) return 'map'
  if (w.niveau.bilanOuvert) return w.niveau.bPret ? 'result' : 'tally'
  if (w.game.selecteur.ouvert) return 'worlds'
  if (w.partie?.ouvert) return 'over'
  if (w.partie?.profilOuvert) return 'profile'
  if (w.document.getElementById('top').classList.contains('on')) return 'top'
  return 'drive'
}

export function view(id, junction, visit) {
  if (id === 'loading') return {kind:'waiting', title:'Low Sun', text:'Loading…', ...seat}
  if (id === 'drive') return {
    kind:'gamepad', title:'Low Sun', modes:['wheel','gamepad'], motion:'steering', ...seat,
    layout:'compact', move:'stick', start:true, faceLabels,
    buttons:Object.entries(faceLabels).map(([id,label])=>({id,label})),
    instruments:{lcd:['LOW SUN / P1 PHONE', 'STEER OR ROLL', 'BRAKE + TURN = DRIFT']}
  }
  const [text,...labels] = menus[id]
  const keys = labels.filter(label=>!junction || !['Worlds','Crash mode'].includes(label)).map(label=>({
    id:label.toLowerCase().replace(' ','-'), label, event:'low-sun', payload:{visit,label},
    color:['Start','Drive','Choose','Resume'].includes(label) ? '#ffff00' : seat.playerColor
  }))
  return {kind:'surface', ...seat, surface:{v:1, id:id+'-'+visit, root:{type:'column', children:[
    {type:'lcd', size:144, title:'LOW SUN / P1 PHONE', text, sub:'Follow the selection on the game screen'},
    {type:'keys', shape:'tile', columns:keys.length > 6 ? 4 : Math.min(3,keys.length), keys}
  ]}}}
}

// Uniquement les commandes du panneau affiché. Les choix verrouillés passent par allerSi.
export function choose(w, id, label) {
  const {game, niveau, partie} = w
  if (!menus[id]?.includes(label) || label === menus[id][0]) return
  if (id === 'pause' && niveau.on && ['Worlds','Crash mode'].includes(label)) return
  const step = label === 'Previous' || label === 'Up' ? -1 : 1
  if (id === 'title') {
    const links = [...w.document.querySelectorAll('#title-screen nav a')]
    const current = links.findIndex(a=>a.classList.contains('selected'))
    if (label === 'Start') links[current].click()
    else links[(current + step + links.length) % links.length].focus()
  } else if (id === 'map') {
    if (label === 'Free drive') niveau.libre()
    else if (label === 'Back') niveau.fermerChoix()
    else if (label === 'Drive') niveau.allerSi(niveau.selI)
    else niveau.bougerChoix(step)
  } else if (id === 'worlds') {
    const s = game.selecteur
    if (label === 'Back') s.fermer()
    else if (label === 'Drive') s.choisir()
    else if (label === 'Up' || label === 'Down') s.bouger(0,step)
    else s.bouger(label === 'Left' ? -1 : 1,0)
  } else if (id === 'tally' || id === 'result') {
    const button = {Previous:14, Next:15, Choose:0, Retry:2, Map:1, Skip:0}[label]
    niveau.manette(i=>i === button)
  } else if (id === 'over') {
    if (label === 'Continue') partie.fermer()
    else if (label === 'Retry') { partie.fermer(); game.newRace() }
    else if (label === 'Choose') partie.agir()
    else partie.bouger(step)
  } else if (id === 'profile') {
    if (label === 'Top 100') partie.agirProfil('top')
    else partie.fermerProfil()
  } else if (id === 'top') game.score.classement(false)
  else if (id === 'pause') {
    if (label === 'Retry') game.newRace()
    if (label === 'Junctions') niveau.ouvrirChoix()
    if (label === 'Worlds' && !niveau.on) game.selecteur.ouvrir()
    if (label === 'Profile') partie.ouvrirProfil()
    if (label === 'Radio') { game.sound.start(); game.sound.radioSuivant() }
    if (label === 'Mute') game.sound.setMuted(!game.sound.muted)
    if (label === 'Crash mode' && !niveau.on) game.crash.setMode(!game.crash.on)
  }
  return true
}
