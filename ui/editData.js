import {isResearch,isLinkField,parseLinks} from './research.mjs'
import {values,fields} from './EditRecord'
import {project,endpoint} from './project'

export function customPart(field){
 const match=/^custom\.([A-Za-z0-9][A-Za-z0-9_.-]{0,79})\.(label|value)$/.exec(field)
 return match&&{id:match[1],part:match[2]}
}
export function fieldText(task,field){
 const custom=customPart(field)
 if(custom)return task.custom_fields?.find(row=>row.id===custom.id)?.[custom.part]??''
 return values(task)[field]??''
}
export function fieldSpec(task,field){
 const custom=customPart(field)
 if(custom)return custom.part==='label'?['Field name',80]:[task.custom_fields?.find(row=>row.id===custom.id)?.label||(custom.id==='related_tasks'?'Related tasks':'Field value'),2048]
 if(task.id.startsWith('NOTE-'))return field==='title'?['Note heading',90]:['Note text',2048]
 return fields[field]
}
export function fieldPatch(task,field,text){
 const custom=customPart(field)
 if(!custom)return task.id.startsWith('NOTE-')&&!task.revision?{...values(task),[field]:text}:{[field]:text}
 const all=task.custom_fields||[],row=all.find(r=>r.id===custom.id)
 if(!row&&custom.id==='related_tasks'&&custom.part==='value'&&isResearch(task)){
  text=parseLinks(text,task.id,true).join(', ')
  return {custom_fields:[...all,{id:custom.id,label:'Related tasks',value:text}]}
 }
 if(!row&&custom.part!=='label')throw Error('This field was removed. Add it again.')
 const updated={...(row||{id:custom.id,label:'',value:''}),[custom.part]:text}
 if(isResearch(task)&&isLinkField(updated))updated.value=parseLinks(updated.value,task.id,true).join(', ')
 return {custom_fields:row?all.map(r=>r.id===custom.id?updated:r):[...all,updated]}
}
// Custom edits replace the entire array. Never construct one from a summary.
export async function completeRecord(task,signal){
 if(task?.full_field_count==null)return task
 const r=await fetch(endpoint+'&record='+encodeURIComponent(task.id),{signal:AbortSignal.any([AbortSignal.timeout(5000),...(signal?[signal]:[])]),cache:'no-store'})
 if(!r.ok)throw Error('Could not load the record. Try again.')
 const data=await r.json(),full=data.task
 const {full_field_count,...base}=task
 if(data.project!==project||full?.id!==task.id||full.revision!==task.revision||full.full_field_count!=null||
    !Array.isArray(full.custom_fields)||full.custom_fields.length!==full_field_count)
   throw Error('Record changed or incomplete. Try again.')
 return {...base,custom_fields:full.custom_fields}
}
export async function writeEdit(task,patch){
 if(task.full_field_count!=null&&patch.custom_fields)throw Error('Incomplete record. Try again.')
 const response=await fetch('/edit',{method:'POST',headers:{'Content-Type':'application/json','X-Atlas-Edit':'1'},
  body:JSON.stringify({project,id:task.id,revision:task.revision,patch})})
 const result=await response.json()
 if(!response.ok||!result.revision){const err=Error(result.error||'Save failed');err.status=response.status;throw err}
 return {...task,...patch,revision:result.revision,status:result.status}
}
export function findRecord(snapshot,id){
 return snapshot?.tasks?.find(t=>t.id===id)||snapshot?.notes?.[id]
}
export function editSnapshot(task,field){
 const custom=customPart(field)
 return custom?task.custom_fields?.find(row=>row.id===custom.id)||null:fieldText(task,field)
}
export function sameValue(a,b){return JSON.stringify(a)===JSON.stringify(b)}
export function undoPatch(task,field,value){
 const custom=customPart(field)
 if(!custom)return fieldPatch(task,field,value)
 const rows=task.custom_fields||[]
 if(!value)return {custom_fields:rows.filter(r=>r.id!==custom.id)}
 return {custom_fields:rows.some(r=>r.id===custom.id)?rows.map(r=>r.id===custom.id?value:r):[...rows,value]}
}

