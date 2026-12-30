export function report(s=''){
 const m=(s||'').match(/^\[([^|\]]*)\|([^|\]]*)(?:\|([^|\]]*))?(?:\|([^|\]]*))?\] (.*)$/s)
 return m?{tool:m[1],where:m[2],chat:m[3]||'',model:m[4]||'',step:m[5]}:{tool:'',where:'',chat:'',model:'',step:s||''}
}
export function annotate(events){
 const known=new Map()
 const rows=events.map(e=>({...e,...report(e.reason),identity:JSON.stringify([e.desk,e.thread_id])}))
 for(const e of rows)if(e.thread_id&&e.tool&&!known.has(e.identity))known.set(e.identity,e)
 return rows.map(e=>{
  const same=known.get(e.identity)
  const tool=e.tool||same?.tool||legacy(e.thread_id)?.tool||''
  const chat=publicName(e.chat||(same?.tool===tool?same.chat:''),e.thread_id)
  return {...e,tool,chat,identity:JSON.stringify([e.identity,tool.toLowerCase()])}
 })
}
// A verified display alias is scoped to its original thread, never an entire desk.
const legacy=id=>null
export function publicName(name,thread){
 return (!name||name==='Atlas editor')?(legacy(thread)?.name||name):name
}
// Keep event order. A task may recur after another task even in a filtered view.
export function runs(events){
 const blocks=[]
 for(const e of annotate(events)){
   if(e.action==='seed')continue
   let b=blocks.at(-1)
   if(!b||b.id!==e.task_id||b.last.seq!==e.seq+1){
     b={id:e.task_id,first:e,people:new Map(),count:0}
     blocks.push(b)
   }
   b.last=e;b.count++
   if(!b.people.has(e.identity))b.people.set(e.identity,[])
   b.people.get(e.identity).push(e)
 }
 return blocks
}
// Match store.has_claim. An absent legacy thread differs from an explicit release.
export function hasClaim(task){
 const {owner,claim_thread:thread=owner,status}=task
 return !['done','dropped','replaced','deleted'].includes(status)
  &&typeof owner==='string'&&!!owner.trim()&&typeof thread==='string'&&!!thread.trim()
}
// Corrupt claim fields must not make the card available for reassignment.
export const released=task=>task.claim_thread===''
// Public activity contract. Transport adapters supply task snapshots, events and short-lived reports.
export function assignments(tasks,events,reports,now,online=true){
 const byId=new Map(reports.map(r=>[r.id,r]))
 const result=[]
 const authors=annotate(events)
 for(const task of tasks){
  if(!hasClaim(task))continue
  const event=authors.find(e=>e.task_id===task.id&&e.desk===task.owner&&e.thread_id===task.claim_thread&&e.action!=='contribute')
  const collaborators=[]
  for(const e of authors){
   if(e.task_id!==task.id)continue
   if(e.action==='claim'||e.action==='release')break
   if(e.action==='contribute'&&e.thread_id!==task.claim_thread&&!collaborators.some(c=>c.identity===e.identity))collaborators.push(e)
  }
  const r=byId.get(task.id)
  const valid=r&&r.revision===task.revision&&r.desk===task.owner&&r.at<=now
  const at=valid?r.at:event?Date.parse(event.at):0
  const live=!!(online&&valid&&now-at<90000)
  const {tool:source,chat:name}=report(event?.reason)
  const tool=valid&&r.tool||event?.tool||source||legacy(task.claim_thread)?.tool||'',chat=publicName(valid&&r.chat||name,task.claim_thread)
  result.push({task,collaborators,at,live,tool,chat,step:valid?r.step:report(event?.reason).step,target:valid?r.target:task.id})
 }
 return result.sort((a,b)=>b.live-a.live||b.at-a.at)
}
