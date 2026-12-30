import {AgentIcon} from './AgentIcon'
import {report,annotate} from './agents.mjs'
import {Sheet,Picker} from './controls'
import React,{useState,useEffect} from 'react'
import {ChevronLeft,ChevronRight,BookOpen,SquareCheck,Check,ArrowRight,History} from 'lucide-react'
import {project,endpoint,agentName} from './project'
import {meta} from './graph'
import {stages,stageIndex} from './timeline'

export function Snapshot({db,diagram}){
 const current=stageIndex(db)
 const start=Math.max(0,current<0?stages.length-3:current-1)
 return <section className="sequence"><div className="top"><h3>Build sequence</h3><button onClick={()=>diagram('world')}>Full roadmap <ArrowRight size={15}/></button></div>
 <div>{stages.slice(start,start+3).map(([name,q,gate,...rows],i)=>{
 const n=start+i,count=rows.filter(([id])=>db[id]?.status==='done').length
 return <div key={name} className={n===current?'here':''}><small>{n===current?'You are here':current<0||n<current?'Earlier':'Upcoming'}</small>
 <b>{String(n+1).padStart(2,'0')}　{name}</b>
 <span>{count} of {rows.length} tasks done</span></div>})}</div></section>
}
export function Recent({seq,db,open,diagram}){
 const key='atlas.read.v1.'+project
 const [events,setEvents]=useState(null),[err,error]=useState(false)
 const [seen,mark]=useState(()=>{try{return new Set(JSON.parse(localStorage.getItem(key)||'[]'))}catch{return new Set()}})
 useEffect(()=>{
 const controller=new AbortController()
 async function load(){
 let a=[],chunk
 do{
 const r=await fetch(endpoint+'&activity=1'+(a.length?'&before='+a.at(-1).seq:''),{cache:'no-store',signal:controller.signal})
 if(!r.ok)throw Error()
 chunk=await r.json()
 a.push(...chunk)
 }while(chunk.length===200)
 if(!controller.signal.aborted){setEvents(annotate(a));error(false)}
 }
 const tick=()=>load().catch(()=>{if(!controller.signal.aborted)error(true)})
 tick();const timer=setInterval(tick,60000)
 return()=>{clearInterval(timer);controller.abort()}
 },[seq])
 const groups=new Map()
 for(const e of events||[]){
 if(!groups.has(e.task_id))groups.set(e.task_id,[])
 groups.get(e.task_id).push(e)
 }
 function toggle(group,read){
 const ids=new Set(events.filter(e=>seen.has(e.seq)).map(e=>e.seq))
 for(const e of group)if(read)ids.add(e.seq);else ids.delete(e.seq)
 localStorage.setItem(key,JSON.stringify([...ids]));mark(ids)
 }
 const [chosen,show]=useState(null)
 const group=groups.get(chosen?.id)
 const index=Math.max(0,group?.findIndex(e=>e.seq===chosen?.seq)??0)
 const entry=group?.[index]
 const jump=i=>show({id:chosen.id,seq:group[i].seq})
 const stamp=e=>new Date(e.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
 return <section className="recent"><div className="top"><h3>Last 24 hours　{events&&events.filter(e=>!seen.has(e.seq)).length+' unseen'}</h3>
 <button onClick={()=>diagram('status')}><History size={16}/>Live status</button></div>
 <div className="past">{err?'Activity unavailable':!events?'Loading activity…':events.length===0?'No recorded changes.':[...groups].map(([id,group])=>{
 const latest=group[0],read=group.every(e=>seen.has(e.seq))
 return <div className="activity" key={id}>
 <button className="changeSummary" onClick={()=>show({id,seq:latest.seq})} title={db[id]?.title}>
 <span><b>{id.startsWith('NOTE-')?'Milestone':id}</b>　{db[id]?.title}　({group.length})</span>
 <small>{stamp(latest)}　<AgentIcon tool={latest.tool} size={14}/> {latest.chat||agentName(latest.desk)}　{latest.step}</small></button>
 <button className="markRead" aria-pressed={read} onClick={()=>toggle(group,!read)}>{read?<Check size={16}/>:<SquareCheck size={16}/>}{read?'Seen':'Mark seen'}</button>
 </div>
 })}</div>
 {entry&&<Sheet title="Activity details" kind="activitySheet" close={()=>show(null)}>
 <div className="revisionPeek">
 <div className="flex">
 
 <strong>{entry.action==='note'?'Milestone':chosen.id}　{db[chosen.id]?.title}</strong>
 {entry.action!=='note'&&db[chosen.id]?.status!=='deleted'&&db[chosen.id]&&<button onClick={()=>open(chosen.id)}><BookOpen size={16}/>History</button>}</div>
 <div className="revisionBody" key={entry.seq}><small><AgentIcon tool={entry.tool}/> {[entry.tool,entry.chat||agentName(entry.desk)].filter(Boolean).join(" · ")}　/　{entry.action}　/　{meta[entry.status]?.[0]||entry.status}　/　{new Date(entry.at).toLocaleString()}</small>
 <p>{entry.step}{entry.where&&<small><br/>{entry.where}</small>}</p></div>
 <div className="flex">
 <button disabled={index===0} onClick={()=>jump(index-1)}><ChevronLeft size={16}/>Newer</button>
 <Picker title="Jump to change" trigger={'Change '+(group.length-index)+' of '+group.length} selected={index} onSelect={jump} kind="changePicker"
 items={group.map((e,i)=>({key:i,text:(group.length-i)+'   /   '+stamp(e)+'   ·   '+(e.chat||agentName(e.desk)),sub:report(e.reason).step}))}/>
 <button disabled={index===group.length-1} onClick={()=>jump(index+1)}><ChevronRight size={16}/>Older</button>
 </div></div></Sheet>}
 </section>
}
