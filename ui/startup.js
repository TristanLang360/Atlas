import {useLayoutEffect} from 'react'

// Use a real rendered workspace, not merely a completed navigation, as the
// startup handoff. A timer fallback covers a hidden or occluded WebView.
let delivered=false
export function useStartup(ready){
 useLayoutEffect(()=>{
  if(!ready||delivered)return
  const startup=window.atlasStartup
  const bridge=window.chrome?.webview
  let frame1,frame2,paintFallback,minimumTimer,fadeTimer
  function finish(){
   if(delivered)return
   delivered=true
   clearTimeout(paintFallback);cancelAnimationFrame(frame1);cancelAnimationFrame(frame2)
   clearTimeout(startup?.waitTimer)
   try{sessionStorage.setItem('atlas.startup.complete','1')}catch{}
   const splash=document.getElementById('atlasStartup')
   if(bridge){
    splash?.remove()
    bridge.postMessage('atlas:startup-ready')
    return
   }
   if(!splash)return
   const remaining=startup?.cold?Math.max(0,950-(performance.now()-startup.started)):0
   minimumTimer=setTimeout(()=>{
    splash.dataset.ready=''
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){splash.remove();return}
    fadeTimer=setTimeout(()=>splash.remove(),210)
   },remaining)
  }
  frame1=requestAnimationFrame(()=>{frame2=requestAnimationFrame(finish)})
  paintFallback=setTimeout(finish,120)
  return()=>{cancelAnimationFrame(frame1);cancelAnimationFrame(frame2);clearTimeout(paintFallback);clearTimeout(minimumTimer);clearTimeout(fadeTimer)}
 },[ready])
}
