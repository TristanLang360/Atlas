import React,{useContext,useState} from 'react'
import {ChevronDown,MessageSquareText,Pencil,Check,TriangleAlert} from 'lucide-react'
import {InlineContext} from './InlineEdit'
import {badges,meta,Pill,stateOf} from './graph'
import {Sheet} from './controls'
import {project} from './project'
import './taskActions.css'

const options=[
 ['open','Available for new work'],['active','Work has started'],['unfinished','Work will resume later'],
 ['testing','Ready for testing'],['review','Ready for independent review'],['human_review','Owner decision required'],
 ['blocked','Something prevents progress'],['done','Approve evidence for completion'],['deferred','Outside the current plan'],
 ['dropped','Work will not continue'],['replaced','Use a linked roadmap replacement']
]
const feedbackOf=task=>task.custom_fields?.find(field=>field.id==='owner-feedback')?.value||''

export function StatusPill({task,db}){
 const {requestStatus}=useContext(InlineContext)
 return <button type="button" className="statusTrigger" data-field-menu title="Change task status" aria-label={'Change status, '+meta[stateOf(task,db)][0]}
  onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();requestStatus(task)}}><Pill task={task} db={db}/><ChevronDown size={12}/></button>
}
export function OwnerFeedback({task}){
 const {requestFeedback}=useContext(InlineContext),feedback=feedbackOf(task)
 const done=task.status==='done'
 return <div className="ownerFeedback" data-field-menu onClick={e=>e.stopPropagation()}>
  <div className="ownerFeedbackHeader"><span><MessageSquareText size={15}/>Owner feedback</span>{!done&&<button type="button" onClick={()=>requestFeedback(task)}><Pencil size={13}/>{feedback?'Edit':'Add note'}</button>}</div>
  {feedback&&<p>{feedback}</p>}
  {!feedback&&done&&<small>No feedback recorded</small>}
 </div>
}
function useOwnerEdit(task,refresh,close){
 const [base,setBase]=useState(task),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const save=async(payload)=>{
  if(busy)return
  setBusy(true);setError('')
  try{
   const response=await fetch('/edit',{method:'POST',headers:{'Content-Type':'application/json','X-Atlas-Edit':'1'},body:JSON.stringify({project,id:base.id,revision:base.revision,...payload})})
   const result=await response.json()
   if(!response.ok||!result.revision){
    if(response.status===409){const snapshot=await refresh();const latest=snapshot?.tasks.find(row=>row.id===base.id);if(latest)setBase(latest)}
    throw Error(result.error||'Save failed')
   }
   await refresh()
   if(result.pending_review){setNotice(result.message||'Owner approval recorded. Independent review is still required.');setBase(previous=>({...previous,revision:result.revision,status:result.status}));setBusy(false);return}
   close()
  }catch(err){setError(err.message);setBusy(false)}
 }
 return {base,busy,error,notice,save,cancel:()=>{if(!busy)close()}}
}
export function TaskStatusEditor({task,db,refresh,close}){
 const {base,busy,error,notice,save,cancel}=useOwnerEdit(task,refresh,close)
 const [target,setTarget]=useState(task.status),[reason,setReason]=useState(''),[blocker,setBlocker]=useState(task.blocker||''),[confirm,setConfirm]=useState(''),[releasing,setReleasing]=useState(false)
 const hasClaim=!!base.claim_thread
 const canApprove=['review','human_review'].includes(base.status)&&base.evidence?.length>0&&!base.owner_approval
 const isApproval=target==='done'&&base.status!=='done'
 const invalid=busy||hasClaim||base.status==='replaced'||target===base.status||target==='replaced'||(target==='blocked'&&!blocker.trim())||(target==='dropped'&&!reason.trim())||(isApproval&&(!canApprove||!reason.trim()||confirm.trim()!==base.id))
 return <Sheet title="Change status" kind="taskStatusSheet" close={cancel}>
  <div className="taskActionIdentity"><div><small>{base.id}</small><strong>{base.title}</strong></div><Pill task={base} db={db}/></div>
  {notice?<><p className="taskActionNotice" role="status"><Check size={18}/>{notice}</p><div className="taskActionFooter"><button className="taskActionPrimary" onClick={cancel}>Close</button></div></>:<><div className="taskActionBody">
   {stateOf(base,db)==='waiting'&&<p className="taskActionNotice">Prereqs is calculated from the brief and dependency status.</p>}
   {hasClaim&&<p className="taskActionNotice"><TriangleAlert size={17}/>The assigned agent must release the task before its status can change. You can still leave owner feedback.</p>}
   {hasClaim&&!releasing&&<button type="button" className="taskReleaseStart" disabled={busy} onClick={()=>{setReleasing(true);setTarget(base.status);setReason('')}}>Release stuck task</button>}
   {hasClaim&&releasing&&<><p className="taskActionNotice">Reserved by {base.owner}. Release it only if that session has stopped, because an agent that is still running will not be told. Your reason is saved to task history.</p><label className="taskActionLabel">Why are you releasing it?<textarea value={reason} maxLength={300} onChange={e=>setReason(e.target.value)} rows={3} autoFocus/></label></>}
   {base.owner_approval&&<p className="taskActionNotice">Owner approval recorded. Independent verification is pending.</p>}
   {!(hasClaim&&releasing)&&<div role="group" aria-label="New status" className="taskStatusOptions">{options.map(([key,description])=>{const [Icon,tint,label]=badges[key];const disabled=key==='replaced'||key==='done'&&base.status!=='done'&&!canApprove;return <button type="button" key={key} aria-pressed={target===key} disabled={busy||disabled} onClick={()=>{setTarget(key);setConfirm('')}}><span className="taskStatusIcon" style={{background:tint}}><Icon size={18}/></span><span><b>{label}</b><small>{key==='done'&&disabled?'Requires review evidence':description}</small></span>{target===key&&<Check className="taskStatusSelected" size={16}/>}</button>})}</div>}
   {target==='blocked'&&!(hasClaim&&releasing)&&<label className="taskActionLabel">What is blocking work?<textarea value={blocker} maxLength={2048} onChange={e=>setBlocker(e.target.value)} rows={3} required/></label>}
   {target!==base.status&&target!=='replaced'&&<label className="taskActionLabel">{isApproval?'Owner decision':target==='dropped'?'Reason for dropping':'Reason (optional)'}<textarea value={reason} maxLength={400} onChange={e=>setReason(e.target.value)} rows={3}/></label>}
   {isApproval&&<><p className="taskActionNotice">This records your approval. An independent reviewer still needs to verify the evidence.</p><label className="taskActionLabel">Type {base.id} to confirm<input value={confirm} onChange={e=>setConfirm(e.target.value)} aria-label="Confirm task ID"/></label></>}
   {error&&<p className="taskActionError" role="alert">{error}</p>}
  </div><div className="taskActionFooter"><button disabled={busy} onClick={cancel}>Cancel</button>{hasClaim&&releasing?<button type="button" className="taskActionPrimary" disabled={busy||!reason.trim()} onClick={()=>save({release:base.id,reason:reason.trim()})}>{busy?'Releasing…':'Release task'}</button>:<button type="button" className="taskActionPrimary" disabled={invalid} onClick={()=>save({status:target,...(reason.trim()?{reason:reason.trim()}:{}),...(target==='blocked'?{blocker:blocker.trim()}:{}),...(isApproval?{confirm:confirm.trim()}:{})})}>{busy?'Saving…':isApproval?'Approve for completion':'Save status'}</button>}</div></>}
 </Sheet>
}
export function OwnerFeedbackEditor({task,refresh,close}){
 const {base,busy,error,save,cancel}=useOwnerEdit(task,refresh,close),[note,setNote]=useState(feedbackOf(task))
 return <Sheet title="Owner feedback" kind="taskFeedbackSheet" close={cancel}>
  <div className="taskActionIdentity"><div><small>{base.id}</small><strong>{base.title}</strong></div></div>
  <div className="taskActionBody"><p>Share test results, decisions or instructions for the agent. Feedback is saved to task history.</p>{base.owner_approval&&<p className="taskActionNotice">Editing feedback requires fresh owner approval before completion.</p>}
   <label className="taskActionLabel">Feedback<textarea value={note} aria-label="Feedback" onChange={e=>setNote(e.target.value)} maxLength={2048} rows={6} autoFocus/></label>
   <small className="taskActionCount">{note.length} / 2048</small>
   {error&&<p className="taskActionError" role="alert">{error}</p>}
  </div><div className="taskActionFooter"><button disabled={busy} onClick={cancel}>Cancel</button><button type="button" className="taskActionPrimary" disabled={busy||base.status==='done'||note.trim()===feedbackOf(base)} onClick={()=>save({feedback:note.trim()})}>{busy?'Saving…':note.trim()?'Save feedback':'Clear feedback'}</button></div>
 </Sheet>
}
