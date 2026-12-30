import {ActiveCaption} from './presence'
import {Appearance} from './controls'
import {variation} from './ink.mjs'
import React from 'react'
import {ArrowRight,TriangleAlert,UserRoundCheck,ClipboardCheck,CornerDownRight} from 'lucide-react'
import {codename} from './refs'
import {agentName} from './project'
import {sequence,stageIndex,stages,gateKey} from './phases.mjs'
import {execution} from './execution.mjs'
import {isGame,project} from './project'
export function Brief({notes,milestones=[],locate,tasks,db,open,diagram}){
 const idx=stageIndex(Object.fromEntries(tasks.map(t=>[t.id,t]))),here=idx<0?stages.length-3:idx
 const plan=isGame&&!milestones.length&&!tasks.some(t=>t.parent_id)?null:execution(tasks,milestones)
 const list=stages.slice(0,-2),available=plan?plan.first.map(t=>({t,team:t.area.replace(/^\d+\s+/, '')})):sequence(tasks)[0].rows
 const startNote=notes[gateKey('Can start in parallel')]
 const review=['human_review','testing','review','blocked'].flatMap(s=>tasks.filter(t=>t.status===s))
 const selected=plan&&milestones[plan.current]
 const populated=selected?milestones.filter((_,i)=>tasks.some(t=>plan.placed.get(t.id)===i)):[]
 const firstCard=Math.max(0,Math.min(populated.indexOf(selected),populated.length-4))
 const cards=populated.slice(firstCard,firstCard+4)
 const summary=plan?[
  ['First actions',plan.first.length,'recommended'],['Other eligible',plan.remaining.length,'available'],
  ['Prerequisites',plan.pending.length,'need work'],['Accepted',plan.done.length,'of '+tasks.length]
 ]:null
 return <>
 <div className="reportTitle"><div><label>{isGame?'ATLAS　/　PRE-PRODUCTION':project.toUpperCase()+'　/　PROJECT WORKSPACE'}</label><h1>{selected?.title||(plan?'Next steps':list[here][0])}</h1></div>
 <div><p>{selected?.question||(plan?'What can we build now?':list[here][1])}</p><span>{selected?notes['NOTE-MILESTONE-'+selected.id.toUpperCase()]?.description??selected.gate:plan?'Follow the actual prerequisites. Confirm ownership and available capacity before starting.':notes[gateKey(list[here][0])]?.description??list[here][2]}</span></div>
 <button onClick={()=>diagram('world')}><ArrowRight size={17}/> Build sequence</button></div>
 <div className="checkpoints">{cards.length?cards.map(m=>{const n=milestones.indexOf(m),rows=tasks.filter(t=>plan.placed.get(t.id)===n),done=rows.filter(t=>t.status==='done').length;return <div key={m.id}><small>{n===plan.current?'You are here':String(n+1).padStart(2,'0')}</small><strong>{m.title}</strong><span>{done} / {rows.length} done</span>{m!==cards.at(-1)&&<PenArrow label={m.id}/>}</div>}):plan?summary.map(([title,count,caption],i)=><div key={title}><small>{['Ready to assign','More work','Needs dependencies','Progress'][i]}</small><strong>{title}</strong><span>{count} {caption}</span></div>):list.slice(Math.max(0,Math.min(here-1,list.length-4)),Math.max(0,Math.min(here-1,list.length-4))+4).map(row=>{
 const n=list.indexOf(row),ids=row.slice(3).filter(([k])=>db[k]),done=ids.filter(([k])=>db[k]?.status==='done').length
 return <div key={row[0]}><small>{n===idx?'You are here':String(n+1).padStart(2,'0')}</small><strong>{row[0]}</strong><span>{done} / {ids.length} done</span>{row!==list.at(-1)&&<PenArrow label={row[0]}/>}</div>})}</div>
 <div className="briefRows">
 <div><ActiveCaption locate={locate}/><h3>Can start in parallel</h3><small className="startRule" title={startNote?.description}>{startNote?<><b>{startNote.title}</b>　{startNote.description}</>:'Check shared files and team availability first.'}</small>
 {available.map(({t,team})=><button key={t.id} onClick={()=>open(t.id)}><CornerDownRight size={17}/><span><small>{team}　/　{t.id}</small>{t.title}</span></button>)}
 {!available.length&&<p>No team has an open first step.</p>}</div>
 <div><h3>Needs attention　{review.length}</h3><small>Tests, review decisions and stuck work.</small>
 {review.map(t=>{const human=t.status==='human_review',blocked=t.status==='blocked',Icon=human?UserRoundCheck:blocked?TriangleAlert:ClipboardCheck
 return <button key={t.id} onClick={()=>open(t.id)} title={t.blocker||t.next}><Icon size={18} color={blocked?'#b53a20':'#6b439d'}/><span><small>{human?'Needs you':blocked?'Stuck':t.status==='testing'?'To test':'Review'}　/　{t.id}</small>{plan?t.title:((t.codename??codename(t.id))||t.title)}{blocked&&t.dependencies.some(d=>db[d]?.status!=='done')?' ← '+t.dependencies.filter(d=>db[d]?.status!=='done').map(id=>(db[id]?.codename??codename(id))||db[id]?.title||id).join(', '):''}</span></button>})}
 {!review.length&&<p>No outstanding reviews or blockers.</p>}</div>
 </div></>
}




function PenArrow({label}){
 if(React.useContext(Appearance)==='plain')return <ArrowRight size={18} strokeWidth={1.6} color="#6b7584"/>
 const rand=variation(label),bend=rand()*3.6-1.8
 // The nib turns along the tangent of the final cubic segment.
 const y=16+rand()*1.4-.7
 const degrees=Math.atan2(y-(16+bend),12)*180/Math.PI
 return <svg aria-hidden="true" viewBox="0 0 44 30" fill="none" stroke="#34415b" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
  <path d={`M 3 16 C 14 ${16+bend*.8}, 27 ${16+bend}, 39 ${y}`}/>
  <path transform={`translate(39 ${y}) rotate(${degrees})`} d="M -9 -5.8 Q -5 -2.4 0 0 Q -5 2.4 -9.6 6.1"/>
 </svg>
}
