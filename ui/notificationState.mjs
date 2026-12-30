export const notificationKinds={done:'Done',human_review:'Needs you',blocked:'Stuck',review:'Review',testing:'To test'}
export const notificationStorage='atlas.notifications.v1'
export const notificationPrefsStorage='atlas.notifications.preferences.v1'

export function notificationPrefs(value={}){
 const defaults=Object.fromEntries(Object.keys(notificationKinds).map(key=>[key,true]))
 const types={...defaults}
 for(const key of Object.keys(types))if(typeof value?.types?.[key]==='boolean')types[key]=value.types[key]
 return {sound:value?.sound!==false,background:value?.background!==false,types}
}

export const notificationKey=alert=>`${alert.project}:${alert.seq}`
const validAlert=alert=>alert&&typeof alert.project==='string'&&Number.isSafeInteger(alert.seq)&&alert.seq>0&&typeof alert.task_id==='string'&&typeof alert.title==='string'&&Object.hasOwn(notificationKinds,alert.status)
function validCursors(value){
 return Object.fromEntries(Object.entries(value||{}).filter(([id,seq])=>typeof id==='string'&&Number.isSafeInteger(seq)&&seq>=0))
}
const sortAlerts=(a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0)||b.seq-a.seq||a.project.localeCompare(b.project)

export function notificationState(value={}){
 const entries=new Map()
 for(const alert of Array.isArray(value?.alerts)?value.alerts:[]){
  if(!validAlert(alert))continue
  const key=notificationKey(alert),previous=entries.get(key)
  entries.set(key,{...alert,seen:!!alert.seen||!!previous?.seen})
 }
 return {alerts:[...entries.values()].sort(sortAlerts),cursors:validCursors(value?.cursors),older:validCursors(value?.older)}
}

export function applyNotificationPage(previous,page,prefs,{historical=false,requestedOlder=previous.older}={}){
 const all=new Map(previous.alerts.map(alert=>[notificationKey(alert),alert]))
 const deliveries=[]
 for(const alert of Array.isArray(page.alerts)?page.alerts:[]){
  if(!validAlert(alert))continue
  const key=notificationKey(alert)
  if(all.has(key))continue
  // A missing project cursor means initial hydration. These alerts appear in
  // history but never trigger a burst of old desktop notifications.
  const enabled=prefs.types[alert.status]!==false
  const initialized=Object.hasOwn(previous.cursors,alert.project)
  const entry={...alert,seen:!enabled}
  all.set(key,entry)
  if(!historical&&initialized&&alert.seq>previous.cursors[alert.project]&&enabled)deliveries.push(entry)
 }
 const cursors={...previous.cursors}
 if(!historical)for(const [project,seq] of Object.entries(validCursors(page.cursors)))cursors[project]=Math.max(cursors[project]??0,seq)
 const older=historical?{...Object.fromEntries(Object.entries(previous.older).filter(([id])=>!Object.hasOwn(requestedOlder,id))),...validCursors(page.older)}:{...previous.older,...Object.fromEntries(Object.entries(validCursors(page.older)).filter(([id])=>!Object.hasOwn(previous.cursors,id)))}
 return {state:{alerts:[...all.values()].sort(sortAlerts),cursors,older},deliveries:deliveries.sort(sortAlerts)}
}

export function seeNotifications(previous,keys){
 const selected=keys?new Set(keys):null
 return {...previous,alerts:previous.alerts.map(alert=>!alert.seen&&(!selected||selected.has(notificationKey(alert)))?{...alert,seen:true}:alert)}
}

export function toastBatch(alerts,existing=[]){
 const merged=new Map([...alerts,...existing].map(alert=>[notificationKey(alert),alert]))
 return [...merged.values()].sort(sortAlerts)
}

export function statusCounts(batch){return batch.reduce((counts,alert)=>{counts[alert.status]=(counts[alert.status]||0)+1;return counts},{})}

export function notificationContext(alert){
 if(alert.status==='human_review'||alert.status==='review'||alert.status==='testing')return alert.next||alert.reason||alert.description||''
 return alert.reason||alert.description||alert.next||''
}

export function enrichHistory(previous,alerts){
 const metadata=new Map(alerts.filter(validAlert).map(alert=>[notificationKey(alert),alert]))
 return {...previous,alerts:previous.alerts.map(alert=>{
  const fresh=metadata.get(notificationKey(alert))
  return fresh?{...alert,description:fresh.description??alert.description,next:fresh.next??alert.next}:alert
 })}
}

export function notificationPacket(batch,prefs){
 const packet={type:'atlas:notifications',items:[],count:batch.length,statusCounts:statusCounts(batch),sound:prefs.sound,background:prefs.background}
 const encoder=new TextEncoder()
 const clean=(value,length)=>Array.from(String(value).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ').trim()).slice(0,length).join('')
 for(const alert of [...batch].sort(sortAlerts).slice(0,10)){
  packet.items.push({title:clean(alert.title,300)||alert.task_id,project:clean(alert.project,120),project_name:clean(alert.project_name||alert.project,120)||alert.project,task_id:clean(alert.task_id,100),status:alert.status,description:clean(alert.description||'',250),next:clean(alert.next||'',250),reason:clean(alert.reason||'',350),...(alert.project==='atlas-sample'?{preview:true}:{})})
  if(encoder.encode(JSON.stringify(packet)).length>60*1024){packet.items.pop();break}
 }
 return packet
}
