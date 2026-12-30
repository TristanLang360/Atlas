import {isResearch} from './research.mjs'
import {AgentIcon,inkFor} from './AgentIcon'
import {CompletionContext,completionLabel} from './completion'
import React,{useState,useRef,useEffect,useLayoutEffect} from 'react'
import {Activity,Terminal,Orbit,Box,UserRound,Radio,LocateFixed,ChevronDown,WifiOff} from 'lucide-react'
import {Sheet,Appearance} from './controls'
import {project,agentName} from './project'
import {assignments,hasClaim} from './agents.mjs'
import {variation} from './ink.mjs'

const brand=row=>[inkFor(row.tool),props=><AgentIcon tool={row.tool} {...props}/>]
const label=row=>row.chat||agentName(row.task.owner)||row.tool
const time=row=>row.at?new Date(row.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):''
export const Roster=React.createContext([])
export function Reports({tasks,events,online,completed_by={},children}){
 const [reports,set]=useState([])
 useEffect(()=>{
  const claims=tasks.filter(hasClaim)
  if(!claims.length||!online){set([]);return}
  const abort=new AbortController()
  let timer
  async function read(){
   const fresh=await Promise.all(claims.map(async t=>{
    try{
     const hex=Array.from(new TextEncoder().encode(t.id),n=>n.toString(16).padStart(2,'0')).join('')
     const r=await fetch('/pointer-'+project+'-'+hex+'.txt',{cache:'no-store',signal:abort.signal})
     if(r.ok){const p=await r.json();if(p.id===t.id)return p}
    }catch{}
   }))
   if(abort.signal.aborted)return
   const found=fresh.filter(Boolean)
   set(old=>old.length===found.length&&old.every((r,i)=>r.at===found[i].at&&r.id===found[i].id&&r.revision===found[i].revision&&r.fresh===(Date.now()-r.at<90000))?old:found.map(r=>({...r,fresh:Date.now()-r.at<90000})))
   timer=setTimeout(read,document.hidden?10000:2400)
  }
  read();return()=>{abort.abort();clearTimeout(timer)}
 },[tasks,online])
 const rows=React.useMemo(()=>assignments(tasks,events,reports,Date.now(),online),[tasks,events,reports,online])
 return <CompletionContext.Provider value={completed_by}><Roster.Provider value={rows}>{children}</Roster.Provider></CompletionContext.Provider>
}
export function Team({online,locate,open}){
 const rows=React.useContext(Roster),[shown,show]=useState(false),anchor=useRef()
 if(!rows.length)return online?null:<span className="live off" title="Atlas connection unavailable"><WifiOff size={16}/>Offline</span>
 const n=rows.filter(a=>a.live).length
 const [ink,Icon]=brand(rows[0])
 const title=online?(n?n+' reporting':rows.length+' assigned'):'Offline'
 return <><button className="teamSummary" ref={anchor} aria-label={'Agent activity, '+title} title={rows.map(a=>label(a)+' · '+a.task.id+' · '+(a.step||a.task.title)).join('\n')} aria-expanded={shown} onClick={()=>show(true)}>
 <Icon size={22} color={n?ink:'#46546b'}/><strong>{rows.length===1?label(rows[0]):'Agents'}</strong><span>{title}</span><ChevronDown size={14}/></button>
 {shown&&<Sheet title="Agent activity" kind="teamSheet" anchor={anchor} close={()=>show(false)}>
 <div className="rosterList">{rows.map(a=>{const [color,Mark]=brand(a)
 return <div key={a.task.id} className="member">
 <div className="lineup"><Mark size={20} color={color}/><strong>{label(a)}</strong><time>{a.live?'Reporting':'Assigned'}　{time(a)}</time></div>
 <button className="memberTitle" onClick={()=>{show(false);open(a.task.id)}}>{a.task.id}　{a.task.title}</button>
 <p>{a.step||'No progress report yet.'}</p>
 {a.collaborators.map(c=><div key={c.identity}><div className="lineup"><AgentIcon tool={c.tool} size={20}/><strong>{c.chat||agentName(c.desk)}</strong><time>Contributed　{time({at:c.at})}</time></div><p>{c.step}</p></div>)}
 <div className="lineup"><button className="locate" onClick={()=>{show(false);locate(a.task.id)}}><LocateFixed size={16}/> {isResearch(a.task)?'Show in Research':'Show on board'}</button><small>{a.live?'Latest step':'No recent signal'}</small></div>
 </div>})}</div>
 <small>Reporting means the agent shared a step in the last 90 seconds.</small>
 </Sheet>}</>
}
export function ActiveCaption({locate}){
 const rows=React.useContext(Roster).filter(r=>!isResearch(r.task)),a=rows[0]
 if(!a)return null
 const [ink,Mark]=brand(a)
 return <button className="workNow" onClick={()=>locate(a.task.id)} title={a.step||a.task.title}>
 <Mark size={23} color={ink}/><b>{label(a)}{a.collaborators.length>0?' +'+a.collaborators.length:''}</b><small>{a.live?'Reporting':'Assigned'} · {a.task.id}</small>
 <span>{a.step||a.task.title}</span>{rows.length>1&&<small>+{rows.length-1}</small>}<LocateFixed size={15}/></button>
}
export function Presence({scene,api,name}){
 const rows=React.useContext(Roster),mode=React.useContext(Appearance)
 const group=useRef()
 useLayoutEffect(()=>{
   if(!api||!group.current)return
   const host=group.current
   function draw(){
    const s=api.getAppState(),z=s.zoom.value
    rows.forEach((a,i)=>{
     const el=host.children[i],t=scene.current?.targets.find(k=>k.id===a.task.id&&k.w>0)
     if(!el)return
     el.hidden=!t
     if(!t)return
     const timeline=t.w===470
     const x=(t.x+s.scrollX)*z,y=(t.y+s.scrollY)*z,w=t.w*z,h=(t.h-(timeline?26:0))*z
     el.hidden=x+w<0||y+h<0||x>s.width||y>s.height
     if(el.hidden)return
     const pad=Math.min(7,7*z),vertical=Math.min(4,4*z)
     Object.assign(el.style,{left:x-pad+'px',top:y-vertical+'px',width:w+2*pad+'px',height:h+2*vertical+'px'})
     const mark=t.actorOffset
     el.style.setProperty('--actor-size',Math.max(2,Math.min(20,(mark?.size||19)*z))+'px')
     el.style.setProperty('--actor-stroke',Math.max(.5,Math.min(2.1,2.1*z))+'px')
     const badge=el.lastElementChild
     Object.assign(badge.style,{left:mark?mark.x*z+pad+'px':'',top:mark?mark.y*z+vertical+'px':'',right:mark?'auto':''})
     el.classList.toggle('inlineActor',!!mark)
     el.lastElementChild.hidden=false
     el.classList.toggle('compactBadge',w<150||z<.65)
    })
   }
   const off=api.onChange(draw),pan=api.onScrollChange(draw);draw()
   return()=>{off();pan()}
 },[api,name,rows])
 return <div className="actorMarks" aria-hidden="true" ref={group}>{rows.map(a=>{
 const [ink,Mark]=brand(a),rand=variation(a.task.id),v=rand()*4
 return <div key={a.task.id} style={{color:ink}}><svg viewBox="0 0 440 100" preserveAspectRatio="none">
 {mode==='plain'?<rect x="3" y="2" rx="9" width="434" height="96"/>:<path d={'M 52 3 Q 12 '+(-2-v)+' 5 16 Q -5 53 6 85 Q 14 104 89 97 Q 260 100 416 96 Q 442 96 438 58 Q 441 11 422 6 Q 303 '+(-3+v)+' 33 4'} />}
 </svg><b title={label(a)}><Mark size={18}/><span>{label(a)}{a.live?' · now':''}{a.collaborators.length>0?' +'+a.collaborators.length:''}</span></b></div>})}</div>
}
export function Owner({task}){
 const a=React.useContext(Roster).find(a=>a.task.id===task.id)
 const completed=React.useContext(CompletionContext)[task.id]
 if(task.status==='done')return <small className="acceptedBy">{completionLabel(completed)}</small>
 return <><AgentIcon tool={a?.tool} size={16}/>{a?label(a):'Unassigned'}{a?.collaborators.length>0&&<span className="assistingAgents" title={a.collaborators.map(c=>c.chat||agentName(c.desk)).join(', ')}>{a.collaborators.map(c=><AgentIcon key={c.identity} tool={c.tool} size={15}/>)} <small>assisting</small></span>}</>
}
