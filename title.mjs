// Les entrées du menu sont de vrais liens. Le monde et le point de départ
// choisis dans la galerie sont conservés pour la conduite libre.
const start=document.createElement('main')
start.id='title-screen'
start.className='sunrise'
start.innerHTML=`
  <div class="backdrop"></div>
  <h1><img src="ui/game_logo.webp" alt="Low Sun" draggable="false" fetchpriority="high"></h1>
  <nav aria-label="Main menu">
    <a href="?demo=0" aria-keyshortcuts="Enter Space"><img alt="Drive" src="ui/key-drive.webp"><kbd>↵</kbd></a>
    <a href="?mode=carrefour" aria-keyshortcuts="J"><img alt="Crash Junctions" src="ui/key-junctions.webp"><kbd>J</kbd></a>
    <a href="?demo=1" aria-keyshortcuts="V"><img alt="Watch demo" src="ui/key-demo.webp"><kbd>V</kbd></a>
  </nav>`
const items=Array.from(start.querySelectorAll('a'))
const q=new URLSearchParams(location.search)
for(const [i,a] of items.entries()){
  const target=new URL(a.href)
  if(q.has('monde'))target.searchParams.set('monde',q.get('monde'))
  if(i===0 && q.has('s0'))target.searchParams.set('s0',q.get('s0'))
  a.href=target.href
  a.querySelector('img').draggable=false
  a.addEventListener('focus',()=>mark(i))
  a.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')mark(i)})
}
document.body.append(start)
let current=0
function mark(i){
  current=(i+items.length)%items.length
  items.forEach((a,k)=>a.classList.toggle('selected',k===current))
}
function move(by){
  mark(current+by)
  items[current].focus({preventScroll:true})
}
mark(0)
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  if(e.code==='ArrowDown'||e.code==='ArrowUp'){
    e.preventDefault()
    if(!e.repeat)move(e.code==='ArrowDown'?1:-1)
  }else if(['KeyJ','KeyV','Space','Enter','NumpadEnter'].includes(e.code)){
    e.preventDefault()
    if(!e.repeat)items[e.code==='KeyJ'?1:e.code==='KeyV'?2:current].click()
  }
})
let axis=0, pressed=false
function gamepad(){
  let pad
  try { pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean) } catch { return }
  if(pad){
    const v=pad.axes[1]||0
    const turn=pad.buttons[13]?.pressed||v>.55?1:pad.buttons[12]?.pressed||v<-.55?-1:0
    const enter=pad.buttons[0]?.pressed||pad.buttons[9]?.pressed
    if(turn && turn!==axis)move(turn)
    if(enter&&!pressed)items[current].click()
    axis=turn
    pressed=enter
  }
  if(pad)requestAnimationFrame(gamepad)
  else setTimeout(gamepad,500)
}
if(navigator.getGamepads)requestAnimationFrame(gamepad)
