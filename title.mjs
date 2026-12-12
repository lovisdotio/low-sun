// The title is only present on the direct game URL. Capture and deep links boot immediately.
// Écran titre : image Nano Banana 3 (titre/hero_wide.jpg, hero_tall.jpg sur téléphone), logo ui/game_logo.webp, menu « événement télé ».
const start=document.createElement('section')
start.id='title-screen'
start.innerHTML=`<style>
#title-screen{position:fixed;inset:0;z-index:900;isolation:isolate;overflow:hidden;background:#120d0a;color:#fff;user-select:none;font-family:Focal,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
#title-screen .bg{position:absolute;inset:-2%;background:url("./titre/hero_wide.jpg") 62% 50%/cover no-repeat;animation:tsdrift 26s ease-in-out infinite alternate;z-index:-2}
@keyframes tsdrift{from{transform:scale(1.02) translate(0,0)}to{transform:scale(1.08) translate(-1.2%,-.6%)}}
#title-screen:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(8,6,6,.78) 0%,rgba(8,6,6,.42) 34%,transparent 58%),linear-gradient(0deg,rgba(8,6,6,.7) 0%,transparent 34%)}
#title-screen .logo{position:absolute;left:5.5%;top:9%;width:min(46vw,760px);filter:drop-shadow(0 18px 40px rgba(0,0,0,.45));animation:tsin .9s cubic-bezier(.2,1.2,.3,1) both}
@keyframes tsin{from{opacity:0;transform:translateX(-40px) skewX(-8deg)}to{opacity:1;transform:none}}
#title-screen nav{position:absolute;left:6.5%;bottom:11%;display:flex;flex-direction:column;align-items:flex-start;gap:12px}
#title-screen a{position:relative;display:flex;align-items:center;justify-content:space-between;gap:2.4em;min-width:12.5em;padding:.62em 1.1em .56em 1em;text-decoration:none;color:#fff;
 font-weight:900;font-style:italic;font-size:clamp(15px,1.55vw,26px);letter-spacing:.02em;text-transform:uppercase;line-height:1;z-index:0;transition:transform .15s,color .15s;animation:tsin .7s cubic-bezier(.2,1.2,.3,1) both}
#title-screen a:nth-child(2){animation-delay:.08s}#title-screen a:nth-child(3){animation-delay:.16s}
#title-screen a:before{content:"";position:absolute;inset:0;z-index:-1;transform:skewX(-14deg);background:linear-gradient(180deg,rgba(26,26,29,.9),rgba(8,8,9,.9));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.28),4px 4px 0 rgba(0,0,0,.5)}
#title-screen a small{font-size:.66em;font-weight:800;opacity:.75;font-style:normal;letter-spacing:.08em}
#title-screen a:first-child,#title-screen a:hover,#title-screen a:focus-visible{color:#000;outline:0}
#title-screen a:first-child:before,#title-screen a:hover:before,#title-screen a:focus-visible:before{background:linear-gradient(180deg,#ffff7a,#ffff00 40%,#ebe600);box-shadow:inset 0 1px 0 rgba(255,255,255,.8),5px 5px 0 #000,0 10px 30px rgba(0,0,0,.35)}
#title-screen a:hover,#title-screen a:focus-visible{transform:translateX(8px)}
#title-screen .k{position:absolute;right:4%;bottom:5%;font-size:11px;font-weight:700;letter-spacing:.24em;text-transform:uppercase;opacity:.75;text-shadow:0 1px 8px rgba(0,0,0,.8)}
@media(max-aspect-ratio:1/1){
 #title-screen .bg{background-image:url("./titre/hero_tall.jpg");background-position:50% 60%}
 #title-screen:before{background:linear-gradient(180deg,rgba(8,6,6,.55) 0%,transparent 30%),linear-gradient(0deg,rgba(8,6,6,.88) 0%,rgba(8,6,6,.4) 32%,transparent 52%)}
 #title-screen .logo{left:50%;top:max(6%,env(safe-area-inset-top));width:min(88vw,520px);transform:translateX(-50%);animation:none}
 #title-screen nav{left:50%;transform:translateX(-50%);bottom:max(7%,env(safe-area-inset-bottom));align-items:stretch;gap:14px}
 #title-screen a{font-size:clamp(17px,5vw,22px);min-width:min(76vw,320px)}
 #title-screen .k{display:none}
}
</style><div class="bg"></div><img class="logo" src="./ui/game_logo.webp" alt="Low Sun" draggable="false">
<nav aria-label="Low Sun"><a href="?demo=0">Drive <small>↵</small></a><a href="?mode=carrefour">Crash junctions <small>J</small></a><a href="?demo=1">Watch demo <small>V</small></a></nav>
<div class="k">Keyboard · Gamepad · Phone</div>`
document.body.append(start)
function choose(i){start.querySelectorAll('a')[i].click()}
addEventListener('keydown',e=>{if(e.altKey||e.metaKey||e.ctrlKey)return
 if(['KeyJ','KeyV','Enter','Space'].includes(e.code)){
  if(e.code==='Enter'&&e.target.localName==='a')return
  e.preventDefault();choose(e.code==='KeyJ'?1:e.code==='KeyV'?2:0)
 }
})
function gamepad(){if(Array.from(navigator.getGamepads?.()||[]).some(g=>g?.buttons[0]?.pressed||g?.buttons[9]?.pressed))choose(0);else requestAnimationFrame(gamepad)}
requestAnimationFrame(gamepad)
