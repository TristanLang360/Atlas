import {hasClaim} from './agents.mjs'
import React,{useState} from 'react'
import {TriangleAlert,Trash2} from 'lucide-react'
import {Sheet} from './controls'
import {project} from './project'

export function DeleteTask({task,dependents,close,refresh,after}){
 const [step,setStep]=useState(1),[typed,type]=useState(''),[busy,setBusy]=useState(false),[error,fail]=useState('')
 async function remove(e){
  e.preventDefault()
  if(busy||typed.trim()!==task.id)return
  setBusy(true);fail('')
  try{
   const response=await fetch('/edit',{method:'POST',headers:{'Content-Type':'application/json','X-Atlas-Edit':'1'},
    body:JSON.stringify({project,id:task.id,revision:task.revision,delete:task.id,dependents:Object.fromEntries(dependents.map(t=>[t.id,t.revision]))})})
   const result=await response.json()
   if(!response.ok||result.status!=='deleted')throw Error(result.error||'Deletion failed')
   await refresh()
   close();after(task.id)
  }catch(err){setBusy(false);fail(err.message)}
 }
 return <Sheet kind="deleteTaskSheet" title={step===1?'Delete task?':'Confirm task deletion'} close={()=>{if(!busy)close()}}>
  <div className="deleteTaskBrief"><Trash2 size={22}/><div><strong>{task.title}</strong><small>{task.id}</small></div></div>
  <p>The task will disappear from the roadmap, task lists, overview and dependency graph. Its activity history is retained.</p>
  {!!dependents.length&&<div className="deleteImpact"><b><TriangleAlert size={16}/> {dependents.length} linked task{dependents.length===1?'':'s'}</b><p>Their prerequisite links to this task will be removed. Some may become eligible to start.</p><div>{dependents.map(t=><span key={t.id}>{t.id} · {t.title}</span>)}</div></div>}
  {hasClaim(task)&&<p className="deleteImpact">Assigned to {task.owner}. Deletion removes the assignment record. Coordinate stopping work with the agent.</p>}
  {step===1?<div className="deleteActions"><button onClick={close}>Cancel</button><button className="danger" onClick={()=>setStep(2)}>Continue</button></div>:
   <form onSubmit={remove}><label>Type <b>{task.id}</b> to confirm</label><input autoFocus aria-label="Confirm task ID" value={typed} onChange={e=>type(e.target.value)} disabled={busy}/>
    {error&&<p role="alert">{error}</p>}<div className="deleteActions"><button type="button" disabled={busy} onClick={close}>Cancel</button><button className="danger" type="submit" disabled={busy||typed.trim()!==task.id}>{busy?'Deleting…':'Delete task'}</button></div>
   </form>}
 </Sheet>
}
