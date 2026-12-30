import React,{useContext,useId,useEffect,useRef} from 'react'
import {ArrowUpRight,FlaskConical,Search,Link2,PencilLine,FileText,X} from 'lucide-react'
import {Pill} from './graph'
import {InlineContext,InlineField} from './InlineEdit'
import {fieldFor,isResearch,matchesResearch,related} from './research.mjs'
import './research.css'

export function ResearchLinks({task,db,open,deleted={}}){
 const key=useId(),session=useContext(InlineContext)
 const experiment=isResearch(task),links=related(task)
 const reverse=Object.values(db).filter(t=>related(t).includes(task.id))
 if(!experiment&&!reverse.length)return null
 const field=fieldFor(task,'related_tasks')
 const target='custom.'+(field?.id||'related_tasks')+'.value'
 const editing=session?.request?.key===key
 const editable=experiment&&task.status!=='done'&&(field||(task.full_field_count??task.custom_fields?.length??0)<32)
 const link=id=>Object.hasOwn(db,id)?
   <button type="button" key={id} onClick={()=>open(id)}><b>{id}</b><span>{db[id].title}</span><ArrowUpRight size={15}/></button>:
   <div key={id} className="studyMissing"><b>{id}</b>{Object.hasOwn(deleted,id)?'Deleted task':'Unavailable in this project'}</div>
 return <section className="studyLinks" aria-label="Research links">
  {experiment&&<>
   <div className="studyLinkHeading"><Link2 size={16}/>Related tasks
    {editable&&!editing&&<button type="button" onClick={()=>session.begin(key,task,target)}><PencilLine size={14}/>{field?'Edit links':'Link tasks'}</button>}
   </div>
   {editing&&<div className="studyEditor"><small>Separate task IDs with commas. Remove an ID to unlink it.</small>
    <InlineField as="div" task={task} field={target} editKey={key}/>
   </div>}
   {links.map(link)}
   {!links.length&&!editing&&<small>No linked tasks. Links do not change prerequisites.</small>}
  </>}
  {!!reverse.length&&<><div className="studyLinkHeading"><FlaskConical size={16}/>Related research</div>{reverse.map(t=>link(t.id))}</>}
 </section>
}

function Record({task:t,open,db,deleted}){
 const field=key=>fieldFor(t,key)?.value?.trim()
 const rows=[
  ['Result',field('result')||t.proof?.normal],
  ['Cost',field('cost')],
  ['Failure',field('failure')],
  ['Decision',field('decision')],
  ['Hypothesis',field('hypothesis')],
  ['Baseline',field('baseline')||t.proof?.comparison],
  ['Test',t.test],
  ['Pass condition',t.pass],
  ['Challenge',t.proof?.challenge],
  ['Risk',t.proof?.risks],
  ['Blocked by',t.blocker],
  ['Next',t.next]
 ]
 return <article className="studyRecord" aria-label="Selected experiment">
  <div className="studyTop"><span>{t.id} · Revision {t.revision}</span><Pill task={t} db={db}/></div>
  <h2>{t.title}</h2>
  <button className="studyOpen" type="button" onClick={()=>open(t.id)}>Open record <ArrowUpRight size={16}/></button>
  {t.description&&<p>{t.description}</p>}
  <dl>{rows.map(([label,text])=>text||['Hypothesis','Baseline','Result','Cost','Failure','Decision'].includes(label)?
   <div key={label}><dt>{label}</dt><dd>{text||<span className="studyUnknown">Not recorded</span>}</dd></div>:null)}</dl>
  <ResearchLinks task={t} db={db} open={open} deleted={deleted}/>
  <div className="studyLinkHeading"><FileText size={16}/>Evidence</div>
  {t.evidence?.length?t.evidence.map(path=><code key={path}>{path}</code>):<small>No evidence listed.</small>}
 </article>
}

export function Research({tasks,db,deleted,open,query,selected,change}){
 const matches=tasks.filter(t=>matchesResearch(t,query))
 const current=matches.find(t=>t.id===selected)||matches[0]
 const list=useRef()
 useEffect(()=>{list.current?.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})},[current?.id])
 return <main className="research">
  <div className="studyLayout">
   <div className="studyHeading"><div><label>Experiment journal</label><h1>Research</h1></div>
    {!!tasks.length&&<div className="studySearch"><Search size={17}/><input aria-label="Search research" value={query} placeholder="Search studies, evidence or task IDs" onChange={e=>change(e.target.value,'')}/>{query&&<button aria-label="Clear research search" onClick={()=>change('','')}><X size={16}/></button>}</div>}
   </div>
   {!tasks.length?<div className="studyEmpty"><FlaskConical size={32}/><h2>No experiments yet</h2><p>Use the Research area when creating a task in Atlas. Its findings and evidence will appear here, separate from production progress.</p></div>:
   !current?<div className="studyEmpty"><h2>No matching experiments</h2><button onClick={()=>change('','')}>Clear search</button></div>:
   <div className="studySplit">
    <section className="studyList" aria-label="Experiments" ref={list}>
     <div role="status">{matches.length===tasks.length?tasks.length:matches.length+' of '+tasks.length} {tasks.length===1?'experiment':'experiments'}</div>
     {matches.map(t=><button key={t.id} type="button" aria-current={current===t?'true':undefined} onClick={()=>change(query,t.id)}>
       <span>{t.id}</span><strong>{t.title}</strong><Pill task={t} db={db}/>
     </button>)}
    </section>
    <Record key={current.id} task={current} {...{open,db,deleted}}/>
   </div>}
  </div>
 </main>
}

