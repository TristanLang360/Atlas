import React,{useContext,useId,useLayoutEffect,useEffect,useRef,useState} from 'react'
import {Pencil,Trash2,ListChecks} from 'lucide-react'
import {FieldMenu} from './FieldMenu'
import {customPart,fieldText,fieldSpec,fieldPatch,writeEdit,completeRecord,findRecord} from './editData'

export const InlineContext=React.createContext(null)
const CARET_IDLE=700

export function InlineField({as:Tag='span',task,field,editKey,children,className='',...props}){
 const generated=useId(),id=editKey??generated,session=useContext(InlineContext)
 const active=session?.request?.key===id
 const [menu,setMenu]=useState(null)
 const start=offset=>session?.begin(id,task,field,offset)
 const context=e=>{
   e.preventDefault();e.stopPropagation()
   if(active)return
   const node=e.currentTarget,point=document.caretRangeFromPoint?.(e.clientX,e.clientY)
   let offset
   if(point&&node.contains(point.startContainer)){
     const range=document.createRange()
     range.selectNodeContents(node);range.setEnd(point.startContainer,point.startOffset)
     offset=range.toString().length
   }
   setMenu({x:e.clientX,y:e.clientY,offset})
 }
 const value=fieldText(task,field)
 const items=menu?[{label:'Edit '+fieldSpec(task,field)[0].toLowerCase(),icon:Pencil,shortcut:'F2',action:()=>start(menu.offset)}]:[]
 if(menu&&(field!=='title'||task.id.startsWith('NOTE-')))items.push({divider:true},{label:'Delete field',icon:Trash2,disabled:task.status==='done',action:()=>session.deleteField(task,field)})
 if(menu&&field==='title'&&!task.id.startsWith('NOTE-'))items.push({divider:true},{label:'Change status',icon:ListChecks,action:()=>session.requestStatus(task)},{label:'Delete task',icon:Trash2,action:()=>session.requestDelete(task)})
 return <Tag {...props} className={className+' inlineField'+(active?' inlineFieldActive':'')} data-field={field}
    title={active?undefined:'Right-click or F2 to edit'}
    onPointerEnter={e=>{window.atlasHoveredField=e.currentTarget}}
    onPointerLeave={e=>{if(window.atlasHoveredField===e.currentTarget)window.atlasHoveredField=null}}
    onDoubleClick={e=>{
      if(active||!e.currentTarget.closest('.peek.held,.doc'))return
      e.preventDefault();e.stopPropagation()
      const point=document.caretRangeFromPoint?.(e.clientX,e.clientY)
      const range=document.createRange()
      let offset
      if(point&&e.currentTarget.contains(point.startContainer)){range.selectNodeContents(e.currentTarget);range.setEnd(point.startContainer,point.startOffset);offset=range.toString().length}
      start(offset)
    }}
    onContextMenu={context}
    onKeyDown={e=>{if(e.key==='F2'&&!active){e.preventDefault();e.stopPropagation();start()}}}>
   {active?<InlineEditor key={session.request.editId} task={task} field={field}/>:children??value}
   {menu&&<FieldMenu point={menu} items={items} close={()=>setMenu(null)}/>}
 </Tag>
}

export function InlineEditor({task,field}){
 const {request,end,refresh,recordSaved,continueField}=useContext(InlineContext)
 const original=request.task,custom=customPart(field),[name,limit]=fieldSpec(task,field)
 const [base,setBase]=useState(()=>fieldText(original,field))
 const [draft,setDraft]=useState(base),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const input=useRef(null),latest=useRef(original.revision>=task.revision?original:task),saved=useRef(base),typed=useRef(draft),pending=useRef(null),timer=useRef(null)
 if(task.revision>=latest.current.revision)latest.current=task
 const incoming=fieldText(latest.current,field),changed=draft.trim()!==base
 const conflict=changed&&incoming!==base&&incoming!==draft.trim()
 const locked=task.status==='done'
 const required=(field==='title'&&!task.id.startsWith('NOTE-'))||custom?.part==='label'
 const current=()=>typed.current.trim()
 const close=()=>end(request.editId)
 const resetText=value=>{input.current.textContent=value;typed.current=value;setDraft(value)}
 const adopt=value=>{saved.current=value;setBase(value);setError('')}
 useLayoutEffect(()=>{
   const node=input.current
   node.textContent=base
   node.focus({preventScroll:true})
   const range=document.createRange(),selection=window.getSelection()
   if(node.firstChild)range.setStart(node.firstChild,Math.min(request.offset??base.length,base.length))
   else range.setStart(node,0)
   range.collapse(true);selection.removeAllRanges();selection.addRange(range)
   const before=window.atlasEditing
   window.atlasEditing=true
   return ()=>{window.atlasEditing=before;clearTimeout(timer.current)}
 },[])
 // Read current shared content only when the local draft has no unsaved changes.
 useEffect(()=>{
   if(!busy&&!changed&&incoming!==base){
     resetText(incoming);adopt(incoming)
   }
 },[incoming,base,busy,changed])

 async function saveOnce(){
   const value=current()
   if(value===saved.current)return true
   if(locked)return false
   if(required&&!value){setError(name+' is required.');return false}
   if(value.length>limit){setError(name+' is too long.');return false}
   if(fieldText(latest.current,field)!==saved.current){
     if(fieldText(latest.current,field)===value){adopt(value);return true}
     return false
   }
   setBusy(true);setError('')
   try{
     for(let attempt=0;attempt<2;attempt++){
       const before=custom?await completeRecord(latest.current):latest.current
       try{
         const after=await writeEdit(before,fieldPatch(before,field,value))
         latest.current=after;adopt(value)
         recordSaved(before,after,field,request.editId)
         refresh()
         return true
       }catch(err){
         if(err.status!==409||attempt===1)throw err
         const next=await completeRecord(findRecord(await refresh(),before.id))
         if(!next)throw err
         latest.current=next
         if(fieldText(next,field)!==saved.current){
           setError('A newer edit arrived. Compare the text below.')
           return false
         }
       }
     }
   }catch(err){setError(err.message);return false}
   finally{setBusy(false)}
   return false
 }
 async function flush(){
   clearTimeout(timer.current)
   if(pending.current){const ok=await pending.current;return ok&&flush()}
   if(current()===saved.current)return true
   const job=saveOnce()
   pending.current=job
   const ok=await job.finally(()=>{if(pending.current===job)pending.current=null})
   return ok&&(current()===saved.current||await flush())
 }
 async function finish(moveToValue=false){
   if(await flush()){
     if(moveToValue&&custom?.part==='label'&&!fieldText(original,field)&&current()){
       continueField(request,latest.current,field.replace(/\.label$/,'.value'))
     }else close()
     return true
   }
   return false
 }
 useEffect(()=>{
   clearTimeout(timer.current)
   if(changed&&!conflict&&!busy&&!error&&!locked&&(!required||draft.trim())&&draft.trim().length<=limit)
     timer.current=setTimeout(()=>{void flush()},CARET_IDLE)
   return ()=>clearTimeout(timer.current)
 },[draft,base,busy,conflict,error,locked,limit])
 useLayoutEffect(()=>{
   const guard={finish,allowLeave:()=>{void finish();return false}}
   window.atlasInlineDraft=guard
   const unload=e=>{if(current()!==saved.current||pending.current){e.preventDefault();e.returnValue=''}}
   window.addEventListener('beforeunload',unload)
   const outside=e=>{if(!e.target.closest?.('[data-inline-edit],.fieldPopup'))void finish()}
   document.addEventListener('pointerdown',outside,true)
   return ()=>{if(window.atlasInlineDraft===guard)delete window.atlasInlineDraft;window.removeEventListener('beforeunload',unload);document.removeEventListener('pointerdown',outside,true)}
 })
 return <span className="inlineEdit" data-inline-edit onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}>
  <span ref={input} className="liveText" role="textbox" aria-label={name} aria-multiline="true"
   contentEditable={locked?false:'plaintext-only'} suppressContentEditableWarning
   data-placeholder={field==='blocker'?'What is blocking the task?':name}
   onInput={e=>{typed.current=e.currentTarget.innerText;setDraft(typed.current);setError('')}}
   onBlur={e=>{if(!e.relatedTarget?.closest('[data-inline-edit]')&&!e.relatedTarget?.closest('.fieldPopup'))void finish()}}
   onKeyDown={e=>{
     if(e.key==='F2'||(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')return
     e.stopPropagation()
     if(e.key==='Escape'){e.preventDefault();if(!pending.current){clearTimeout(timer.current);close()}}
     if(e.key==='Enter'&&(!e.shiftKey||e.ctrlKey||e.metaKey)){e.preventDefault();void finish(true)}
   }}/>

  {locked&&<span role="alert">Reopen this completed task before editing.</span>}
  {conflict&&<span className="inlineConflict" role="alert">Latest: {incoming}
    <span><button type="button" onClick={()=>{resetText(incoming);adopt(incoming)}}>Use latest</button>
    <button type="button" onClick={()=>adopt(incoming)}>Keep mine</button></span>
  </span>}
  {error&&<span className="inlineConflict" role="alert">{error}</span>}
 </span>
}

export function rowField(event){
 const direct=event.target.closest?.('[data-field]')
 if(direct)return direct
 const row=event.target.closest?.('p,h1,h3,.customField')
 const candidates=row?[...row.querySelectorAll('[data-field]')]:[]
 let best=null,distance=Infinity
 for(const candidate of candidates)for(const r of candidate.getClientRects()){
  const dx=Math.max(r.left-event.clientX,0,event.clientX-r.right)
  const dy=Math.max(r.top-event.clientY,0,event.clientY-r.bottom)
  const d=dx*dx+dy*dy
  if(d<distance){best=candidate;distance=d}
 }
 return best
}
export function recordContext(event){
 if(event.defaultPrevented||event.target.closest?.('[data-field-menu],[data-inline-edit]'))return
 const target=rowField(event)||event.currentTarget.querySelector('[data-field="title"]')
 if(!target||target===event.target)return
 event.preventDefault();event.stopPropagation()
 target.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:event.clientX,clientY:event.clientY}))
}
export function recordDoubleClick(event){
 if(event.defaultPrevented||!event.currentTarget.closest('.peek.held,.doc')||event.target.closest?.('[data-field],[data-field-menu],[data-inline-edit]'))return
 const target=rowField(event)
 if(!target)return
 event.preventDefault();event.stopPropagation()
 target.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,clientX:event.clientX,clientY:event.clientY}))
}
export function recordHover(event){
 const target=rowField(event)
 if(target)window.atlasHoveredField=target
}
