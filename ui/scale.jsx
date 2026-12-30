import React,{useLayoutEffect,useState,useRef} from 'react'
import {Minus,Plus} from 'lucide-react'
const levels=[.8,.85,.9,.95,1,1.1,1.2,1.3,1.4]
export function useScale(page,ready){
 const [prefs,set]=useState(()=>{try{return JSON.parse(localStorage.getItem('atlas.zoom'))||{}}catch{return {}}})
 const step=prefs[page]??4, value=levels[step]||1, anchor=useRef()
 const shift=delta=>set(old=>({...old,[page]:delta===0?4:Math.min(levels.length-1,Math.max(0,(old[page]??4)+delta))}))
 useLayoutEffect(()=>{
   const m=document.querySelector('.workspace main')
   if(!m||!ready)return
   if(anchor.current?.node.isConnected)(m.querySelector(".historyScroll")||m).scrollTop+=anchor.current.node.getBoundingClientRect().top-anchor.current.y
   anchor.current=null
   try{localStorage.setItem('atlas.zoom',JSON.stringify(prefs))}catch{}
   let amount=0,last=0,right=false,used=false
   const start=e=>{if(e.button===2){right=true;used=false}}
   const stop=()=>{right=false}
   const context=e=>{if(used)e.preventDefault()}
   function wheel(e){
    if(!(e.ctrlKey||e.metaKey||right||(e.buttons&2)))return
    e.preventDefault();used=true
    if(performance.now()-last>200)amount=0
    last=performance.now();amount+=e.deltaY*(e.deltaMode?28:1)
    if(Math.abs(amount)<42)return
    const node=e.target.closest('.workSheet,.journal article,.papertext>p')
    if(node)anchor.current={node,y:node.getBoundingClientRect().top}
    shift(-Math.sign(amount));amount=0
   }
   m.addEventListener('wheel',wheel,{passive:false})
   m.addEventListener('pointerdown',start);m.addEventListener('contextmenu',context)
   window.addEventListener('pointerup',stop);window.addEventListener('blur',stop)
   return()=>{m.removeEventListener('wheel',wheel);m.removeEventListener('pointerdown',start);m.removeEventListener('contextmenu',context);window.removeEventListener('pointerup',stop);window.removeEventListener('blur',stop)}
 },[page,ready,prefs])
 return {value,shift}
}
export function ScaleBar({value,shift}){
 return <div className="readScale" role="group" aria-label="Content zoom">
 <button title="Zoom out" aria-label="Zoom out" disabled={value<=.8} onClick={()=>shift(-1)}><Minus size={15}/></button>
 <button title="Reset zoom" onClick={()=>shift(0)}>{Math.round(value*100)}%</button>
 <button title="Zoom in" aria-label="Zoom in" disabled={value>=1.4} onClick={()=>shift(1)}><Plus size={15}/></button>
 </div>
}
