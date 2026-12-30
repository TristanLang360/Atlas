import React,{useContext,useId,useState} from 'react'
import {Plus,Eye,OctagonMinus,TextCursorInput} from 'lucide-react'
import {FieldMenu} from './FieldMenu'
import {customPart} from './editData'
import {InlineContext,InlineField} from './InlineEdit'
import {fields,values} from './EditRecord'

const mainFields=['codename','description','agent','reasoning','blocker','next','pass']
const extraFields=['technology','test','why']
const compactFields=['description','blocker','next','codename']
const allFields=[...mainFields,...extraFields]
export function TaskFields({task,variant='paper',requirements,editable=true}){
 const session=useContext(InlineContext),prefix=useId()
 const [menu,setMenu]=useState(null),[extra,setExtra]=useState([])
 const current=values(task),key=field=>prefix+'-'+field
 const primary=variant==='detail'?allFields:variant==='compact'?compactFields:mainFields
 const visible=field=>session.request?.key===key(field)||!!current[field]&&(primary.includes(field)||extra.includes(field))
 const pending=field=>session.request?.key===key(field)
 const input=field=><InlineField task={task} field={field} editKey={key(field)}/>
 const row=(field,label=fields[field][0])=>visible(field)?(label===''?<InlineField as="p" task={task} field={field} editKey={key(field)} key={field}/>:<p className={field==='blocker'?'hold':undefined} key={field}>{label&&<><b>{label}:</b>{' '}</>}{input(field)}</p>):null
 const suggested=(visible('agent')||visible('reasoning'))&&<p><b>Suggested:</b>{' '}{visible('agent')&&input('agent')}{visible('agent')&&visible('reasoning')?' / ':''}{visible('reasoning')&&<>{input('reasoning')}{current.reasoning&&!pending('reasoning')?' reasoning':''}</>}</p>
 const choices=allFields.filter(field=>!visible(field))
 const choose=field=>{
   session.begin(key(field),task,field)
   setExtra(old=>old.includes(field)?old:[...old,field])
 }
 const addCustom=()=>{
   const field='custom.'+crypto.randomUUID()+'.label'
   session.begin(key(field),task,field)
 }
 const customRows=(task.custom_fields||[]).filter(row=>row.id!=='owner-feedback')
 const editingCustom=session.request?.task.id===task.id&&session.request.key.startsWith(prefix+'-')?customPart(session.request.field):null
 if(editingCustom&&!customRows.some(r=>r.id===editingCustom.id))customRows.push(session.request.task.custom_fields?.find(r=>r.id===editingCustom.id)||{id:editingCustom.id,label:'',value:''})
 const items=[
   {label:'Custom field',icon:TextCursorInput,action:addCustom,disabled:(task.full_field_count??customRows.length)>=32},
   ...(choices.length?[{divider:true}]:[]),
   ...choices.map(field=>({label:field==='blocker'?'Blocker':fields[field][0],icon:current[field]?Eye:field==='blocker'?OctagonMinus:Plus,action:()=>choose(field)}))
 ]
 return <div className={'taskFields '+variant}>
  {variant!=='compact'&&row('codename','Codename')}
  {row('description','')}
  {suggested}
  {row('blocker','Blocked')}
  {requirements}
  {row('next','Next')}
  {row('pass','Pass when')}
  {row('technology','Technology')}
  {row('test','How to test')}
  {row('why','Assignment guidance')}
  {variant==='compact'&&row('codename','Codename')}
  {customRows.map(row=>{
   const label='custom.'+row.id+'.label',value='custom.'+row.id+'.value'
   return <p key={row.id} className="customField"><InlineField as="b" task={task} field={label} editKey={key(label)}>{row.label||'Field name'}</InlineField>{': '}
   {row.label&&<InlineField task={task} field={value} editKey={key(value)}>{row.value||'Add value'}</InlineField>}</p>
  })}
  {editable&&task.status!=='done'&&<div className="fieldMenu" data-field-menu onClick={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}>
    <button type="button" className="addField" aria-haspopup="menu" aria-expanded={!!menu} onClick={e=>{const r=e.currentTarget.getBoundingClientRect();setMenu(menu?null:{x:r.left,y:r.bottom+4})}}><Plus size={14}/> Add field</button>
    {menu&&<FieldMenu point={menu} items={items} close={()=>setMenu(null)}/>}
  </div>}
 </div>
}
