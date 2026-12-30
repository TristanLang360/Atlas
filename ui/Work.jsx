import {hasClaim,released} from './agents.mjs'
import React from 'react'
import tracks from '../tracks.json'
import {areas,meta,Pill} from './graph'
import {isGame,project,agentName,endpoint} from './project'
const parallel=tracks.flatMap(t=>t.tasks)
export function groups(tasks){
 const db=Object.fromEntries(tasks.map(t=>[t.id,t]))
 const lanes=isGame?tracks.map(l=>({...l,items:l.tasks.map(k=>db[k]).filter(Boolean)})):[]
 const rest=tasks.filter(t=>!isGame||!parallel.includes(t.id))
 return lanes.concat([...new Set(rest.map(t=>t.area))].map((a,i)=>({lane:String(i+1).padStart(2,'0'),title:areas[a]?.[1]||a,scope:areas[a]?.[2]||a,items:rest.filter(t=>t.area===a)})))
}
export function Attention({tasks,open}){
 const items=tasks.filter(t=>['human_review','blocked','testing','review'].includes(t.status)).sort((a,b)=>['human_review','blocked','testing','review'].indexOf(a.status)-['human_review','blocked','testing','review'].indexOf(b.status))
 const next=groups(tasks).slice(0,isGame?5:8).map(g=>({...g,t:g.items.find(t=>t.status!=='done')})).filter(g=>g.t?.status==='open'&&released(g.t)&&g.t.description&&g.t.next&&g.t.dependencies.every(k=>tasks.find(t=>t.id===k)?.status==='done'))
 return <div className="attention"><h3>Needs attention　{items.length}</h3>
 {items.map(t=><details key={t.id}><summary><span>{t.id}　{t.title}</span>　<Pill task={t}/></summary><p><b>{t.status==='human_review'?'Human approval':t.status==='review'?'Independent reviewer':(hasClaim(t)&&agentName(t.owner))||areas[t.area]?.[1]||t.area}</b>　{t.blocker||t.description}</p><p>{t.next}</p>{open&&<button onClick={()=>open(t.id)}>View evidence →</button>}</details>)}
 {!items.length&&<p>No recorded blockers or pending reviews.</p>}
 {next.length>0&&<><h3>Ready to start</h3>{next.map(g=><details key={g.lane}><summary>{g.t.id}　{g.t.title}</summary><p>{g.t.next}</p></details>)}</>}</div>}
