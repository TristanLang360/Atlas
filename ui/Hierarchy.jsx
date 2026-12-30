import React from 'react'
import {ChevronRight,GitBranch,Layers} from 'lucide-react'
import {Pill} from './graph'

export function SubtaskProgress({task}){
 const p=task.progress
 if(!p)return null
 return <div className="subtaskProgress" title={`${p.gates_done} of ${p.gates_total} descendant tasks accepted`}>
  <Layers size={14}/><span>{p.done}/{p.total} subtasks accepted</span>
  <progress value={p.done} max={p.total||1}/>
  {p.done===p.total&&task.status!=='done'&&<small>{p.gates_done<p.gates_total?'Subtask integration pending':'Integration pending'}</small>}
 </div>
}

export function TaskHierarchy({task,db,open,compact=false}){
 const parent=db[task.parent_id],children=(task.children||[]).map(id=>db[id]).filter(Boolean)
 if(!parent&&!children.length)return null
 return <div role="group" className={'taskHierarchy'+(compact?' hierarchyCompact':'')} aria-label="Task hierarchy">
  {parent&&<button className="parentTaskLink" onClick={e=>{e.stopPropagation();open(parent.id)}}><GitBranch size={15}/><span>{parent.title}</span><ChevronRight size={14}/></button>}
  {!!children.length&&<><SubtaskProgress task={task}/>{!compact&&<div className="subtaskLinks">
   {children.map(child=><button key={child.id} onClick={e=>{e.stopPropagation();open(child.id)}}>
    <code>{child.id}</code><span>{child.title}</span><Pill task={child} db={db}/><ChevronRight size={14}/>
   </button>)}
  </div>}</>}
 </div>
}

export function TaskTree({tasks,render}){
 const visible=new Set(tasks.map(t=>t.id)),children=new Map()
 for(const task of tasks)if(visible.has(task.parent_id)){
  if(!children.has(task.parent_id))children.set(task.parent_id,[])
  children.get(task.parent_id).push(task)
 }
 function branch(task){
  const nested=children.get(task.id)
  if(!nested?.length)return render(task)
  return <div className="taskTreeBranch" key={task.id}>{render(task,true)}
   <details open className="subtaskGroup"><summary><GitBranch size={16}/><span>{nested.length} {nested.length===1?'subtask':'subtasks'}</span></summary>
    <div className="subtaskGrid">{nested.map(branch)}</div>
   </details>
  </div>
 }
 return <div className="workSheets">{tasks.filter(t=>!visible.has(t.parent_id)).map(branch)}</div>
}
