import React,{useEffect,useRef,useState} from 'react'
import {customPart,fieldPatch,editSnapshot,sameValue,undoPatch,findRecord,completeRecord,writeEdit} from './editData'

export function useEditHistory(refresh){
 const undo=useRef([]),redo=useRef([]),busy=useRef(false),latest=useRef(refresh),timer=useRef(null)
 latest.current=refresh
 const [notice,setNotice]=useState('')
 const show=text=>{clearTimeout(timer.current);setNotice(text);timer.current=setTimeout(()=>setNotice(''),2800)}
 function recordSaved(before,after,field,editId){
   const previous=editSnapshot(before,field),next=editSnapshot(after,field)
   if(sameValue(previous,next))return
   const entry={id:before.id,field,before:previous,after:next,editId}
   const last=undo.current.at(-1)
   if(last?.editId===editId&&last.id===entry.id&&last.field===field){
     last.after=next
     if(sameValue(last.before,last.after))undo.current.pop()
   }else{
     undo.current.push(entry)
     if(undo.current.length>100)undo.current.shift()
   }
   redo.current=[]
 }
 async function apply(back){
   if(busy.current)return
   const source=back?undo.current:redo.current,destination=back?redo.current:undo.current
   const entry=source.at(-1)
   if(!entry)return
   busy.current=true
   try{
     const task=await completeRecord(findRecord(await latest.current(),entry.id))
     const expected=back?entry.after:entry.before,value=back?entry.before:entry.after
     if(!task||!sameValue(editSnapshot(task,entry.field),expected))throw Error('This field changed elsewhere. Undo was stopped.')
     await writeEdit(task,undoPatch(task,entry.field,value))
     source.pop();destination.push(entry)
     await latest.current()
     show(back?'Edit undone':'Edit redone')
   }catch(err){show(err.message)}
   finally{busy.current=false}
 }
 async function deleteField(task,field){
   if(window.atlasInlineDraft&&!await window.atlasInlineDraft.finish())return
   if(busy.current)return
   busy.current=true
   try{
     const current=await completeRecord(findRecord(await latest.current(),task.id))||(task.id.startsWith('NOTE-')&&!task.revision?task:null)
     if(!current)throw Error('Task is no longer available.')
     const custom=customPart(field)
     const patch=custom?undoPatch(current,field,null):fieldPatch(current,field,'')
     const after=await writeEdit(current,patch)
     recordSaved(current,after,field,crypto.randomUUID())
     await latest.current()
     show('Field deleted')
   }catch(err){show(err.message)}
   finally{busy.current=false}
 }
 useEffect(()=>{
   const key=e=>{
     if(e.defaultPrevented||!(e.ctrlKey||e.metaKey)||!['z','y'].includes(e.key.toLowerCase()))return
     if(e.target.closest?.('input,textarea,[contenteditable],dialog')||document.querySelector('.surface.editing,dialog[open]'))return
     e.preventDefault()
     void (async()=>{if(!window.atlasInlineDraft||await window.atlasInlineDraft.finish())await apply(e.key.toLowerCase()==='z'&&!e.shiftKey)})()
   }
   window.addEventListener('keydown',key)
   return ()=>{window.removeEventListener('keydown',key);clearTimeout(timer.current)}
 },[])
 return {recordSaved,deleteField,notice}
}

