import {hasClaim} from './agents.mjs'
import React,{useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {isResearch,matchesResearch} from './research.mjs'
import {Search,FlaskConical,LayoutDashboard,Network,ListFilter,History,ArrowUpRight,ArrowRight} from 'lucide-react'
import {codename,normalize} from './refs'
import {areas} from './graph'

export function CommandPalette({tasks,names,openTask,go,diagram,close}){
 const [query,setQuery]=useState(''),[index,setIndex]=useState(0)
 const dialog=useRef(),input=useRef(),list=useRef()
 const q=query.trim().toLowerCase()
 const commands=[
  {label:'Overview',icon:LayoutDashboard,run:()=>go('Overview')},
  {label:'Build sequence',icon:Network,run:()=>diagram('world')},
  {label:'Dependencies',icon:Network,run:()=>diagram('links')},
  {label:'Status',icon:Network,run:()=>diagram('status')},
  {label:'Tasks',icon:ListFilter,run:()=>go('Tasks')},
  {label:'Research',icon:FlaskConical,run:()=>go('Research')},
  {label:'History',icon:History,run:()=>go('History')},
  ...names.map(area=>({label:areas[area]?.[1]||area,icon:areas[area]?.[0]||ListFilter,run:()=>go('Tasks',area)}))
 ]
 const id=normalize(query,tasks).toLowerCase()
 const matches=q?tasks.filter(t=>isResearch(t)?matchesResearch(t,q):[t.id,t.title,t.codename??codename(t.id),t.description,t.owner,JSON.stringify(t.custom_fields||[])].join(' ').toLowerCase().includes(q)||t.id.toLowerCase()===id)
  .sort((a,b)=>(b.id.toLowerCase()===id)-(a.id.toLowerCase()===id)||(b.title.toLowerCase().startsWith(q))-(a.title.toLowerCase().startsWith(q))).slice(0,12):tasks.filter(t=>t.status==='active'||hasClaim(t)).slice(0,4)
 const directions=commands.filter(c=>!q||c.label.toLowerCase().includes(q)).slice(0,7)
 const items=[...matches.map(t=>({label:t.title,sub:t.id+' · '+((t.codename??codename(t.id))||t.area),icon:isResearch(t)?FlaskConical:ArrowUpRight,run:()=>openTask(t.id)})),...directions]
 if(q&&tasks.some(isResearch))items.push({label:'Search research for “'+query.trim()+'”',icon:FlaskConical,run:()=>go('Research','','',query.trim())})
 if(q)items.push({label:'Search all tasks for “'+query.trim()+'”',icon:Search,run:()=>go('Tasks','','',query.trim())})
 useLayoutEffect(()=>{
   dialog.current.showModal();input.current.focus()
   return ()=>dialog.current?.close()
 },[])
 useLayoutEffect(()=>{list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest'})},[index])
 function run(i){const item=items[i];if(item){close();item.run()}}
 return createPortal(<dialog className="commandPalette" ref={dialog} aria-label="Atlas commands" onCancel={e=>{e.preventDefault();close()}}
  onPointerDown={e=>{if(e.target===dialog.current){const r=dialog.current.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}}}>
   <div className="commandInput"><Search size={20}/><input ref={input} aria-label="Search Atlas" placeholder="Find a task or command…" value={query} onChange={e=>{setQuery(e.target.value);setIndex(0)}} onKeyDown={e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setIndex(i=>Math.max(0,Math.min(items.length-1,i+(e.key==='ArrowDown'?1:-1))))}
    if(e.key==='Enter'){e.preventDefault();run(index)}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();close()}
   }}/><kbd>Esc</kbd></div>
   <div className="commandResults" ref={list} role="listbox" aria-label="Results">
    {items.map((item,i)=><button type="button" key={i} role="option" aria-selected={i===index} onPointerMove={()=>setIndex(i)} onClick={()=>run(i)}><item.icon size={18}/><span>{item.label}{item.sub&&<small>{item.sub}</small>}</span>{i===index&&<ArrowRight size={15}/>}</button>)}
   </div><div className="commandFooter"><span>↑ ↓ Navigate</span><span>↵ Open</span></div>
 </dialog>,document.body)
}

