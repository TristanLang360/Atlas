// Records share one revisioned task store. The partition belongs to presentation.
const clean=value=>String(value??'').trim().toLowerCase()
export const isResearch=t=>clean(t?.area)==='research'||!!t?.custom_fields?.some(f=>f.id==='work_kind'&&clean(f.value)==='research')
export const fieldFor=(task,key)=>task.custom_fields?.find(f=>f.id===key)||
 task.custom_fields?.find(f=>clean(f.label)===key.replaceAll('_',' '))
export const isLinkField=f=>f.id==='related_tasks'||clean(f.label)==='related tasks'
export function parseLinks(text,self,strict=false){
 const ids=String(text??'').split(',').map(id=>id.trim()).filter(Boolean)
 const valid=id=>/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(id)&&id!==self
 if(strict&&ids.some(id=>!valid(id)))throw Error('Use valid comma-separated task IDs. Leave out the experiment itself.')
 return [...new Set(ids.filter(valid))]
}
export function related(task){
 if(!isResearch(task))return []
 const ids=(task.custom_fields||[]).filter(isLinkField).flatMap(f=>parseLinks(f.value,task.id))
 return [...new Set(ids)]
}
export function partition(tasks){
 const research=tasks.filter(isResearch)
 if(!research.length)return {production:tasks,research,plan:tasks}
 const production=tasks.filter(t=>!isResearch(t))
 // A hidden dependency still blocks work until accepted. Planning helpers build
 // their own lookup from visible rows, so omit only satisfied external edges.
 const done=new Set(research.filter(t=>t.status==='done').map(t=>t.id))
 const plan=production.map(t=>{
  if(!t.dependencies.some(id=>done.has(id)))return t
  const dependencies=t.dependencies.filter(id=>!done.has(id))
  return t.effective_dependencies?{...t,dependencies,effective_dependencies:dependencies}:{...t,dependencies}
 })
 return {production,research,plan}
}
export function matchesResearch(t,query){
 const text=[t.id,t.title,t.description,...['result','cost','failure','decision','baseline','hypothesis'].map(key=>fieldFor(t,key)?.value),
   ...related(t),...(t.evidence||[])].join(' ').toLowerCase()
 return clean(query).split(/\s+/).every(q=>text.includes(q))
}

