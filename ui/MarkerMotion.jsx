import React,{useLayoutEffect,useRef} from 'react'

// Reveal the actual text from left to right, with the nib following its lines.
// Layout is measured once, and prior cards keep their own untouched DOM.
const hidden='inset(0 100% 0 0)'
function textLines(element){
 const box=element.getBoundingClientRect(),range=document.createRange()
 range.selectNodeContents(element)
 const fragments=[...range.getClientRects()]
 const height=parseFloat(getComputedStyle(element).lineHeight)||box.height
 const count=Math.max(1,Math.round(box.height/height))
 return Array.from({length:count},(_,index)=>{
  const top=index*box.height/count,bottom=(index+1)*box.height/count
  const right=Math.max(0,...fragments.filter(r=>r.bottom>box.top+top+2&&r.top<box.top+bottom-2).map(r=>r.right-box.left))
  return {element,box,top,bottom,width:Math.min(box.width,right||box.width)}
 })
}
export function MarkerWriting({delay=0,claim}){
 const marker=useRef(null)
 useLayoutEffect(()=>{
  const node=marker.current,card=node.closest('.notificationRow'),details=card.querySelector('.notificationDetails')
  const media=window.matchMedia('(prefers-reduced-motion: reduce)')
  if(!details||media.matches||!claim()){node.dataset.writingState='done';return}
  const children=[...details.children],lines=children.flatMap(textLines),box=card.getBoundingClientRect(),detailsWidth=details.getBoundingClientRect().width
  if(!lines.length){node.dataset.writingState='done';return}
  const weights=lines.map(line=>Math.max(54,line.width)+14),total=weights.reduce((sum,weight)=>sum+weight,0)
  const duration=700
  let request,start,finished=false
  function finish(){
   if(finished)return
   finished=true;cancelAnimationFrame(request);node.dataset.writingState='done';node.dataset.writingProgress='1'
   for(const child of children)child.style.removeProperty('clip-path')
  }
  for(const child of children)child.style.clipPath=hidden
  node.dataset.writingState='pending'
  function draw(now){
   start??=now
   const progress=Math.min(1,(now-start-delay)/duration)
   if(progress<0){request=requestAnimationFrame(draw);return}
   node.dataset.writingState='writing';node.dataset.writingProgress=String(progress)
   if(progress===1){finish();return}
   let remaining=progress*total,index=0
   while(index<lines.length-1&&remaining>=weights[index]){remaining-=weights[index];index++}
   const line=lines[index],fraction=Math.min(1,remaining/(weights[index]-14)),x=line.width*fraction
   const {top,bottom}=line
   for(const child of children){
    const first=lines.findIndex(item=>item.element===child),last=lines.findLastIndex(item=>item.element===child)
    if(last<index)child.style.removeProperty('clip-path')
    else if(first>index)child.style.clipPath=hidden
    else child.style.clipPath=`polygon(0 0,100% 0,100% ${top}px,${x}px ${top}px,${x}px ${bottom}px,0 ${bottom}px)`
   }
   let tipX=line.box.left-box.left+x,tipY=line.box.top-box.top+bottom-2
   if(fraction===1&&index<lines.length-1){
    const next=lines[index+1],lift=Math.max(0,Math.min(1,(remaining-weights[index]+14)/14))
    tipX+=(next.box.left-box.left-tipX)*lift
    tipY+=(next.box.top-box.top+next.bottom-2-tipY)*lift-9*Math.sin(Math.PI*lift)
   }
   node.style.transform=`translate(${tipX}px,${tipY}px)`
   node.style.setProperty('--marker-tilt',`${-65*Math.max(0,Math.min(1,(tipX-box.width+70)/70))}deg`)
   node.style.opacity='1'
   request=requestAnimationFrame(draw)
  }
  const resize=new ResizeObserver(()=>{
   const updated=details.getBoundingClientRect()
   if(Math.abs(updated.width-detailsWidth)>3)finish()
  })
  resize.observe(details);media.addEventListener('change',finish)
  request=requestAnimationFrame(draw)
  return()=>{finish();resize.disconnect();media.removeEventListener('change',finish)}
 },[])
 return <span ref={marker} className="notificationWriting" aria-hidden="true"><svg viewBox="-5 -58 55 63" focusable="false" stroke="#1b2530" strokeWidth="1" strokeLinejoin="round">
  <polygon points="0,1 1,-7 6,-10 10,-6 4,0" fill="#1b2530"/>
  <polygon points="1,-9 5,-18 16,-10 9,-4" fill="#8092aa"/>
  <polygon points="3,-17 27,-51 41,-41 17,-7" fill="#fffdf7"/>
  <polygon points="13,-11 36,-44 40,-41 17,-8" fill="#bcc9d4" stroke="#bcc9d4"/>
  <polygon points="4,-17 7,-21 19,-12 16,-8" fill="#4664e2"/>
  <polygon points="12,-20 23,-36 26,-34 15,-18" fill="#4664e2" stroke="#4664e2"/>
  <polygon points="24,-46 30,-55 34,-56 43,-50 45,-46 38,-36" fill="#4664e2"/>
  <polygon points="28,-46 33,-53 35,-52 30,-45" fill="#c8d7ff" stroke="#c8d7ff"/>
 </svg></span>
}

function paintEraser(ctx,x,y){
 ctx.save();ctx.translate(x,y);ctx.lineJoin='round';ctx.lineWidth=1
 const polygon=(points,fill,stroke)=>{ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.fill();ctx.stroke()}
 polygon([[-23,-14],[12,-25],[25,14],[-11,25]],'#c7bda9','#c7bda9')
 polygon([[-23,-17],[11,-28],[24,13],[-10,24]],'#bd574f','#1b2530')
 polygon([[-23,-17],[11,-28],[22,8],[-12,19]],'#f18c82','#1b2530')
 polygon([[-19,-6],[14,-17],[20,1],[-14,12]],'#fff4d7','#1b2530')
 polygon([[-13,-4],[9,-11],[10,-9],[-12,-2]],'#5c6c98','#5c6c98')
 polygon([[-11,1],[5,-4],[6,-3],[-10,2]],'#5c6c98','#5c6c98')
 polygon([[-19,-15],[8,-24],[-18,-13]],'#ffc3b8','#ffc3b8')
 ctx.restore()
}

export function MarkerMotion({paper}){
 const canvas=useRef(null)
 useLayoutEffect(()=>{
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const element=canvas.current,ctx=element.getContext('2d')
  if(!ctx)return
  let request,start
  function draw(now){
   start??=now
   const t=Math.min(1,(now-start)/740)
   const w=element.clientWidth,h=element.clientHeight,ratio=Math.min(2,window.devicePixelRatio||1)
   if(!w||!h)return
   if(element.width!==Math.round(w*ratio)||element.height!==Math.round(h*ratio)){
    element.width=Math.round(w*ratio);element.height=Math.round(h*ratio)
   }
   ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h)
   const rows=Math.ceil(h/52),row=Math.min(rows-1,Math.floor(t*rows)),fraction=t*rows-row,rowHeight=h/rows
   const sweep=(1-Math.cos(Math.PI*Math.min(1,fraction/.85)))/2
   const x=row%2===0?w*sweep:w*(1-sweep),y=(row+.5)*rowHeight+(row<rows-1?Math.max(0,fraction-.85)/.15*rowHeight:0)
   ctx.fillStyle=paper?'#fff9ea':'#fffefa'
   ctx.fillRect(0,0,w,row*rowHeight)
   if(row%2===0)ctx.fillRect(0,row*rowHeight,x,rowHeight)
   else ctx.fillRect(x,row*rowHeight,w-x,rowHeight)
   paintEraser(ctx,Math.max(24,Math.min(w-24,x)),y)
   if(t<1)request=requestAnimationFrame(draw)
  }
  request=requestAnimationFrame(draw)
  return ()=>{cancelAnimationFrame(request);ctx.clearRect(0,0,element.width,element.height)}
 },[paper])
 return <canvas className="notificationMarker" ref={canvas} aria-hidden="true"/>
}
