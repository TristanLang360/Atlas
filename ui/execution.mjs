import {hasClaim,released} from './agents.mjs'
// One project-independent execution sequence. Departments are ownership, not ordering.
export const field=(task,id)=>task.custom_fields?.find(f=>f.id===id)?.value||''
export const prerequisites=t=>t.effective_dependencies||t.dependencies
const priority=t=>({First:0,Critical:1,High:2,Release:3,Acceptance:4,Deferred:5}[field(t,'priority')]??3)
const area=t=>t.area.replace(/^\d+\s+/, '')
export function phasePlacement(tasks,milestones){
 const placed=new Map(milestones.flatMap((m,i)=>m.tasks.map(id=>[id,i])))
 const byMilestone=new Map(milestones.map((m,i)=>[m.id,i]))
 for(const t of tasks)if(byMilestone.has(field(t,'milestone')))placed.set(t.id,byMilestone.get(field(t,'milestone')))
 const pending=tasks.filter(t=>t.parent_id&&!placed.has(t.id))
 let changed=true
 while(changed){
  changed=false
  for(const t of pending)if(!placed.has(t.id)&&placed.has(t.parent_id)){placed.set(t.id,placed.get(t.parent_id));changed=true}
 }
 return placed
}
export function execution(tasks,milestones=[]){
 const db=new Map(tasks.map(t=>[t.id,t])),depth=new Map(),visiting=new Set()
 function level(t){
  if(depth.has(t.id))return depth.get(t.id)
  if(visiting.has(t.id))throw Error('Circular dependency: '+t.id)
  visiting.add(t.id)
  const deps=prerequisites(t).map(id=>db.get(id)).filter(d=>!d||d.status!=='done')
  const n=deps.reduce((max,d)=>Math.max(max,d?level(d)+1:1),0)
  visiting.delete(t.id);depth.set(t.id,n);return n
 }
 const placed=phasePlacement(tasks,milestones)
 const current=milestones.findIndex((m,i)=>tasks.some(t=>placed.get(t.id)===i&&!['done','deferred','dropped','replaced'].includes(t.status)))
 const ordered=[...tasks].sort((a,b)=>priority(a)-priority(b)||a.area.localeCompare(b.area))
 for(const t of ordered)level(t)
 const ready=ordered.filter(t=>['open','unfinished'].includes(t.status)&&released(t)&&t.description&&t.next&&depth.get(t.id)===0)
 const first=[],selected=new Set(),teams=new Set()
 const currentReady=current<0?ready:ready.filter(t=>placed.get(t.id)===current)
 const candidates=currentReady.some(t=>priority(t)===0)?currentReady.filter(t=>priority(t)===0):currentReady
 for(const t of candidates){if(teams.has(t.area))continue;teams.add(t.area);selected.add(t.id);first.push(t)}
 const attention=ordered.filter(t=>hasClaim(t)||['active','blocked','testing','review','human_review'].includes(t.status))
 const done=ordered.filter(t=>t.status==='done'),later=ordered.filter(t=>t.status==='deferred'),retired=ordered.filter(t=>['dropped','replaced'].includes(t.status))
 const pending=ordered.filter(t=>['open','unfinished'].includes(t.status)&&!ready.includes(t)&&!attention.includes(t))
 const remaining=ready.filter(t=>!selected.has(t.id))
 const groups=[]
 function append(name,question,gate,items,kicker,phase){
  // A planned dependency rank is one step, however many tasks share it.
  const size=milestones.length?Math.max(1,items.length):Math.max(1,Math.ceil(items.length/Math.max(1,Math.ceil(items.length/5))))
  for(let i=0;i<Math.max(items.length,1);i+=size){
   const part=items.slice(i,i+size),n=i/size+1
   groups.push({name:n===1?name:(phase===-1?'More first actions':name)+' · '+n,q:question,gate:n===1?gate:'',kicker,phase,
    rows:part.map(t=>({t,team:area(t)}))})
  }
 }
 if(milestones.length){
  const local=new Map()
  function step(t){
   if(local.has(t.id))return local.get(t.id)
   const n=prerequisites(t).reduce((max,id)=>db.has(id)&&placed.get(id)===placed.get(t.id)?Math.max(max,step(db.get(id))+1):max,0)
   local.set(t.id,n);return n
  }
  milestones.forEach((m,i)=>{
   const list=ordered.filter(t=>placed.get(t.id)===i)
   if(!list.length)return
   const steps=[...new Set(list.map(step))].sort((a,b)=>a-b)
   for(const n of steps){
    const rows=list.filter(t=>step(t)===n)
    if(rows.some(t=>t.parent_id))rows.sort((a,b)=>(a.parent_id||a.id).localeCompare(b.parent_id||b.id)||priority(a)-priority(b))
    const start=groups.length
    const label='MILESTONE '+String(i+1).padStart(2,'0')+' / STEP '+(n+1)
    const title=n===steps[0]?m.title:'Step '+(n+1)+' · '+m.title
    append(title,n===steps[0]?m.question:'Work on these in parallel after their own prerequisites.','',rows,label,i)
    for(const g of groups.slice(start)){g.milestone=m.id;g.step=n+1;g.phaseTitle=m.title;g.phaseQuestion=m.question}
   }
   const last=groups.at(-1);last.gate=m.gate;last.noteId='NOTE-MILESTONE-'+m.id.toUpperCase();last.noteTitle='Advance when'
  })
  const unplaced=ordered.filter(t=>!placed.has(t.id))
  if(unplaced.length)append('Needs milestone','Assign these tasks to a delivery milestone.','Check the intended outcome and prerequisites before scheduling.',unplaced,'UNPLACED',-4)
 }else{
 append('Can start in parallel','Which teams have a first action?',
  'Confirm agent capacity and shared files before claiming. Each task needs its own prerequisites accepted.',first,'START HERE',-1)
 if(attention.length)append('Needs attention','Resolve active work, reviews and blockers.',
  'Check the current assignment or blocker and record the next verified action.',attention,'CURRENT WORK',0)
 if(remaining.length)append('Other eligible work','Can start when capacity is available.',
  'Check for conflicts with the first actions before assigning.',remaining,'PREREQUISITES CLEAR',0)
 for(const n of [...new Set(pending.map(t=>depth.get(t.id)))].sort((a,b)=>a-b)){
  const list=pending.filter(t=>depth.get(t.id)===n)
  append(n===0?'Needs a brief':n===1?'After prerequisites':'Dependency layer '+n,
   n===0?'Complete the task instructions.':'Finish each task’s own linked prerequisites.',
   n===0?'Record the objective, next action and acceptance check.':'Follow the actual task links. Other work can continue independently.',list,n===0?'NEEDS DEFINITION':'LAYER '+n,n)
 }
 if(later.length)append('Later','Work outside the current commitment.','Wait for the owner to confirm scope.',later,'DEFERRED',-2)
 if(retired.length)append('Retired work','Dropped or replaced tasks remain in the record.','',retired,'CLOSED',-3)
 if(done.length)append('Accepted','Independently reviewed work.','',done,'COMPLETED',-3)
 }
 return {groups,first,ready,remaining,attention,pending,later,done,depth,placed,current}
}
