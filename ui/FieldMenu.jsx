import React,{useLayoutEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
export function FieldMenu({point,items,close}){
 const ref=useRef()
 useLayoutEffect(()=>{
  const menu=ref.current
  const position=()=>{
   menu.style.left=Math.max(8,Math.min(point.x,innerWidth-menu.offsetWidth-8))+'px'
   menu.style.top=Math.max(8,Math.min(point.y,innerHeight-menu.offsetHeight-8))+'px'
  }
  position()
  menu.querySelector('button')?.focus({preventScroll:true})
  const outside=e=>{if(!menu.contains(e.target))close()}
  const scroll=e=>{if(!menu.contains(e.target))close()}
  document.addEventListener('pointerdown',outside,true)
  window.addEventListener('resize',position)
  window.addEventListener('scroll',scroll,true)
  return ()=>{document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',position);window.removeEventListener('scroll',scroll,true)}
 },[])
 return createPortal(<div ref={ref} className="fieldPopup" role="menu" data-field-menu
  onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}
  onContextMenu={e=>{e.preventDefault();e.stopPropagation()}}
  onKeyDown={e=>{
   e.stopPropagation()
   if(e.key==='Escape'){e.preventDefault();close();return}
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
   e.preventDefault()
   const rows=[...ref.current.querySelectorAll('button:not(:disabled)')],i=rows.indexOf(document.activeElement)
   rows[e.key==='Home'?0:e.key==='End'?rows.length-1:(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length]?.focus()
  }}>
  {items.map((item,i)=>item.divider?<hr key={i}/>:<button key={i} type="button" role="menuitem" disabled={item.disabled} onClick={()=>{close();item.action()}}>
    {item.icon&&<item.icon size={16}/>}<span>{item.label}</span>{item.shortcut&&<kbd>{item.shortcut}</kbd>}
  </button>)}
 </div>,document.body)
}
