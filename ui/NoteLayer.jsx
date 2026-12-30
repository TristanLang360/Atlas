import React,{useState,useRef,useLayoutEffect} from 'react'
import {project} from './project'
import {arrow,fitNote} from './ink.mjs'
export function noteSpace(box){
 const bar=box.parentElement.querySelector('.pathBar')
 const height=bar?Math.min(box.clientHeight,bar.getBoundingClientRect().top-box.getBoundingClientRect().top):box.clientHeight
 return {clientWidth:box.clientWidth,clientHeight:Math.max(0,height)}
}
export function NoteLayer({api,scene,surface,notes,raise,close,place,render,selection}){
 const layer=useRef(),drag=useRef(),redraw=useRef(()=>{})
 useLayoutEffect(()=>{
  const host=layer.current,box=surface.current
  if(!api||!host||!box)return

  function draw(){
    host.style.top=box.offsetTop+'px'
    host.style.height=box.clientHeight+'px'
    const space=noteSpace(box)
    host.style.setProperty('--note-limit',Math.max(0,space.clientHeight-20)+'px')
    const state=api.getAppState()
    const sheets=[...host.querySelectorAll('.peek')]
    for(const sheet of sheets){
      const id=sheet.dataset.task,original=notes.find(n=>n.id===id)
      if(!original)continue
      const w=sheet.offsetWidth,h=sheet.offsetHeight
      const p=fitNote(parseFloat(sheet.style.left)||original.x,parseFloat(sheet.style.top)||original.y,w,h,space)
      sheet.style.left=p.x+'px';sheet.style.top=p.y+'px'
      const target=scene.current?.targets.find(t=>t.id===id&&t.w>0)
      const path=sheet.previousElementSibling.firstElementChild
      const visible=target&&(target.x+state.scrollX+target.w)>0&&(target.x+state.scrollX)*state.zoom.value<state.width&&(target.y+state.scrollY+target.h)>0&&(target.y+state.scrollY)*state.zoom.value<state.height
      path.setAttribute('d',visible?arrow(target,state,sheet,id,sheets.filter(b=>+b.style.zIndex>+sheet.style.zIndex),scene.current):'')
      sheet.previousElementSibling.lastElementChild.setAttribute('d',path.getAttribute('d'))
    }
  }
  redraw.current=draw
  const observer=new ResizeObserver(draw)
  observer.observe(box)
  const bar=box.parentElement.querySelector('.pathBar')
  if(bar)observer.observe(bar)
  for(const sheet of host.querySelectorAll('.peek'))observer.observe(sheet)
  draw()
  let frame=0
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
  const a=api.onScrollChange(schedule),b=api.onChange(schedule)
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();a();b()}
 },[api,notes,selection])
 function start(e,n){
   if(e.button!==0||e.target.closest('button'))return
   const node=e.currentTarget.closest('.peek')
   e.currentTarget.setPointerCapture(e.pointerId)
   drag.current={node,dx:e.clientX-node.offsetLeft,dy:e.clientY-node.offsetTop}
 }
 function move(e){
   const d=drag.current
   if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
   d.node.style.left=(e.clientX-d.dx)+'px';d.node.style.top=(e.clientY-d.dy)+'px'
   redraw.current()
 }
 return <div ref={layer} className="noteLayer">{[...notes].sort((a,b)=>a.id.localeCompare(b.id)).map(n=>
   <React.Fragment key={n.id}>
   <svg aria-hidden="true" className="tether"><path stroke="#fffefa" fill="none" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round"/><path stroke={n.color} fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
   {render(n,{onPointerDown:e=>start(e,n),onPointerMove:move,onLostPointerCapture:()=>{
     const node=drag.current?.node
     if(node)place(n.id,node.offsetLeft,node.offsetTop)
     drag.current=null
   }},()=>raise(n.id),()=>close(n.id),notes.indexOf(n))}
   </React.Fragment>)}</div>
}
export function useNotes(name,surface){
 const storageKey='atlas.pins.'+project
 const [boards,set]=useState(()=>{
   try{return JSON.parse(sessionStorage.getItem(storageKey)||localStorage.getItem(storageKey))||{}}catch{return {}}
 })
 useLayoutEffect(()=>{
    try{sessionStorage.setItem(storageKey,JSON.stringify(boards));localStorage.setItem(storageKey,JSON.stringify(boards))}catch{}
 },[boards])
 const notes=boards[name]||[]
 const change=fn=>set(b=>({...b,[name]:fn(b[name]||[])}))
 const raise=id=>change(a=>a.at(-1)?.id===id?a:[...a.filter(n=>n.id!==id),a.find(n=>n.id===id)])
 const close=id=>change(a=>a.filter(n=>n.id!==id))
 function pin(n){
   if(notes.some(a=>a.id===n.id)){raise(n.id);return}
   const box=surface.current,space=noteSpace(box),W=space.clientWidth,H=space.clientHeight
   const w=Math.min(410,W-20),h=Math.min(570,H-20)
   const others=[...box.parentNode.querySelectorAll('.peek.held')]
   const xs=[...others.flatMap(b=>[b.offsetLeft+b.offsetWidth+18,b.offsetLeft-w-18]),n.x+Math.min(240,W*.18),n.x-w-Math.min(240,W*.18),W-w-45,45,(W-w)/2,...others.map(b=>b.offsetLeft-45)]
   const ys=[n.y-120,14,H-h-14,...others.map(b=>b.offsetTop+44)]
   const options=xs.flatMap(x=>ys.map(y=>{
     const p=fitNote(x,y,w,h,space)
     const cost=others.reduce((sum,b)=>sum+Math.max(0,w-Math.abs(p.x-b.offsetLeft))*Math.max(0,h-Math.abs(p.y-b.offsetTop)),0)
     const covers=n.x>p.x-40&&n.x<p.x+w+40&&n.y>p.y&&n.y<p.y+h
     return {...p,cost:cost*5+(covers?40000:0)+Math.abs(p.y+120-n.y)+.85*Math.abs(Math.abs(p.x+w/2-n.x)-w/2-220)}
   }))
   const color=['#087b64','#c53d31','#6250bf','#3668ad','#8c457d','#895315'].find(c=>!notes.some(n=>n.color===c))||'#334b75'
   change(a=>[...a,{...n,...options.sort((a,b)=>a.cost-b.cost)[0],color,pin:true}])
 }
 const place=(id,x,y)=>change(a=>a.map(n=>n.id===id?{...n,x,y}:n))
 return {notes,pin,raise,close,place}
}
