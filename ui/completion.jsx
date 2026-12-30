import React,{useContext,useRef,useLayoutEffect} from 'react'
import {AgentIcon} from './AgentIcon'
export const CompletionContext=React.createContext({})
export const completionLabel=record=>record?['Accepted by '+(record.chat||record.desk),record.model||record.tool].filter(Boolean).join(' · '):'Completion agent unrecorded'
export function CompletionBadge({id,size=19}){
 const record=useContext(CompletionContext)[id]
 if(!record?.tool&&!record?.model)return null
 const label=completionLabel(record)
 return <span className="completionBadge" aria-label={label} title={label}><AgentIcon tool={record.tool} model={record.model} title={label} size={size}/></span>
}
export function CompletionMarks({scene,api}){
 const completed=useContext(CompletionContext),group=useRef()
 const ids=Object.keys(completed).filter(id=>completed[id].tool||completed[id].model)
 useLayoutEffect(()=>{
  if(!api||!group.current)return
  const host=group.current
  function draw(){
   const s=api.getAppState(),z=s.zoom.value
   for(let i=0;i<ids.length;i++){
    const el=host.children[i],target=scene.current?.targets.find(t=>t.id===ids[i]&&t.w>0)
    if(!el)continue
    const offset=target?.completionOffset
    el.hidden=!offset
    if(!offset)continue
    const x=(target.x+offset.x+s.scrollX)*z,y=(target.y+offset.y+s.scrollY)*z
    const size=Math.max(2,offset.size*z)
    el.hidden=x+size<0||x>s.width||y+size<0||y>s.height
    Object.assign(el.style,{left:x+'px',top:y+'px'})
    el.style.setProperty('--completion-size',size+'px')
   }
  }
  const change=api.onChange(draw),pan=api.onScrollChange(draw);draw();return ()=>{change();pan()}
 },[api,scene,completed])
 return <div className="completionMarks" ref={group}>{ids.map(id=><div key={id}><CompletionBadge id={id}/></div>)}</div>
}
