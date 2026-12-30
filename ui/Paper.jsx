import {InlineField} from './InlineEdit'
import {variation} from './ink.mjs'
import React,{useLayoutEffect,useRef} from 'react'
import {badges} from './graph'
import {CompletionBadge} from './completion'

const crispSize=(base,minimum,z)=>Math.round((base*z+Math.min(Math.max(0,minimum-base*z),Math.max(0,(z-.35)*18)))*4)/4
function MilestoneNote({item,state}){
 const {x,y,title,gate,key,id,revision}=item
 const jitter=variation(key)
 const task={id,title,description:gate,revision}
 const z=state.zoom.value,tilt=(-1.5+jitter()*3)*Math.max(0,Math.min(1,(z-.84)*6))
 const style={left:Math.round((x+state.scrollX)*z),top:Math.round((y+state.scrollY)*z),width:Math.round(420*z),minHeight:139*z,padding:`${17*z}px ${21*z}px ${18*z}px`,fontSize:crispSize(17,12,z),
 '--note-scale':z,'--tilt':tilt+'deg','--tape':((85+jitter()*145)*z)+'px',
 '--tapeTilt':(-7+jitter()*14)+'deg','--fold':((19+jitter()*12)*z)+'px','--shade':(45+jitter()*9)+'deg'}
 return <div className="passNote" style={style} aria-label={title}>
  <InlineField as="strong" task={task} field="title" style={{fontSize:crispSize(21,14,z),marginBottom:6*z}} tabIndex={0}>{title||'Add heading'}</InlineField>
  <InlineField task={task} field="description" tabIndex={0}>{gate||'Add note'}</InlineField>
 </div>
}
export function Paper({api,scene}){
 const plane=useRef(null)
 const [,refresh]=React.useState(0)
 useLayoutEffect(()=>{
  if(!api)return
  const update=()=>refresh(n=>n+1)
  const off=api.onScrollChange(update),change=api.onChange(update)
  update()
  return ()=>{off();change()}
 },[api])
 useLayoutEffect(()=>{
  const notes=scene.current?.notes,pad=plane.current
  if(!notes||!pad)return
  const adjust=()=>{
   const z=api.getAppState().zoom.value
   let height=scene.current.baseHeight||scene.current.height
   for(const [i,n] of notes.entries()){
    n.height=(pad.children[i]?.offsetHeight||139*z)/z
    height=Math.max(height,n.y+n.height+32)
   }
   scene.current.height=height
  }
  adjust()
  const observer=new ResizeObserver(adjust)
  for(const el of pad.children)observer.observe(el)
  return ()=>observer.disconnect()
 },[api,scene.current])
 if(!api)return null
 const s=api.getAppState(),z=s.zoom.value
 return <div className="paperOverlay">
 <div className="notePlane" ref={plane}>
 {(scene.current?.notes||[]).map(item=><MilestoneNote key={item.id} item={item} state={s}/>)}
 </div>
 {scene.current?.labels?.map(({target,state,needs,count})=>{
  const [Icon,color,label]=badges[state],x=(target.x+463+s.scrollX)*z,y=(target.y+18+s.scrollY)*z
  if(target.w<0||x<-170||x>s.width||y<-30||y>s.height+30)return null
  const size=Math.max(2.5,14*z)
  const msg=state==='waiting'?(needs?'Prereqs '+needs+(count>1?' +'+(count-1):''):'Needs brief'):label
  return <div key={target.id} className="tagInk" style={{left:x,top:y,background:color,fontSize:size}}><Icon size={Math.max(3,17*z)} strokeWidth={2}/>{z>.76?msg:z>.58?label:null}{state==='done'&&<CompletionBadge id={target.id} size={Math.max(3,21*z)}/>}</div>
 })}</div>
}
