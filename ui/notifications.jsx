import React,{useContext,useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Bell,Check,CheckCheck,ChevronDown,ChevronRight,History,Volume2,Monitor,TriangleAlert,X} from 'lucide-react'
import {badges} from './graph'
import {AgentIcon} from './AgentIcon'
import {Appearance,Sheet} from './controls'
import {notificationKinds,notificationStorage,notificationPrefsStorage,notificationPrefs,notificationState,notificationKey,applyNotificationPage,seeNotifications,toastBatch,notificationPacket,notificationContext,statusCounts,enrichHistory} from './notificationState.mjs'
import './notifications.css'
import cueBank from '../assets/notification-cues.json'
import {MarkerMotion,MarkerWriting} from './MarkerMotion'

function readStored(key){try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
function saveStored(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}

export function useNotificationPreferences(){
 const [prefs,set]=useState(()=>notificationPrefs(readStored(notificationPrefsStorage)))
 const save=next=>{set(next);saveStored(notificationPrefsStorage,next)}
 return {prefs,save}
}

export function NotificationSettings({prefs,save,onPreviewClose}){
 const [previewStatus,setPreviewStatus]=useState('done')
 function preview(destination){
  onPreviewClose?.()
  requestAnimationFrame(()=>window.dispatchEvent(new CustomEvent('atlas:preview-notification',{detail:{destination,status:previewStatus}})))
 }
 return <div className="notificationPreferences">
  <section className="notificationDelivery"><div className="settingsSectionHead"><div><h3>Delivery</h3><p>Choose how Atlas gets your attention.</p></div></div>
   <label><Volume2 size={20}/><span><strong>Notification sounds</strong><small>Play a short cue for new updates.</small></span><input type="checkbox" checked={prefs.sound} onChange={e=>save({...prefs,sound:e.target.checked})}/></label>
   <label><Monitor size={20}/><span><strong>Desktop notifications</strong><small>Show updates while Atlas is in the background.</small></span><input type="checkbox" checked={prefs.background} onChange={e=>save({...prefs,background:e.target.checked})}/></label>
  </section>
  <section className="notificationEvents"><div className="settingsSectionHead"><div><h3>Notify me when</h3><p>Changes are still available in notification history.</p></div></div><div className="notificationKinds">{Object.entries(notificationKinds).map(([key,label])=>{
    const [Icon,tint]=badges[key]
    return <label key={key}><span className="notificationKindIcon" style={{background:tint,color:'#24334b'}}><Icon size={14}/></span><span>{label}</span><input type="checkbox" checked={prefs.types[key]} onChange={e=>save({...prefs,types:{...prefs.types,[key]:e.target.checked}})}/></label>
  })}</div></section>
  <section className="notificationPreviewSection"><div className="settingsSectionHead"><div><h3>Preview</h3><p>Try the alert without creating a task or a history entry.</p></div></div><div className="notificationPreviewActions"><select aria-label="Preview status" value={previewStatus} onChange={e=>setPreviewStatus(e.target.value)}>{Object.entries(notificationKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select><button type="button" className="notificationPreviewButton" onClick={()=>preview('app')}><Bell size={16}/> Preview notification <span>{prefs.sound?'Sound on':'Silent'}</span></button>{window.chrome?.webview&&<><button type="button" className="notificationPreviewButton" onClick={()=>preview('desktop')}><Monitor size={16}/> Preview desktop</button><button type="button" className="notificationPreviewButton" onClick={()=>preview('sequence')}><Volume2 size={16}/> Test desktop burst</button></>}</div></section>
 </div>
}

// Browser audio is opt-in to the ordinary user gesture required by WebAudio.
// Atlas's desktop shell instead plays its native cue, including when inactive.
function useBrowserCue(){
 const ctx=useRef(null)
 useEffect(()=>{
  if(window.chrome?.webview||!window.AudioContext)return
  function unlock(){
   try{ctx.current??=new AudioContext();void ctx.current.resume().catch(()=>{})}catch{}
  }
  window.addEventListener('pointerdown',unlock,{once:true})
  return ()=>{window.removeEventListener('pointerdown',unlock);void ctx.current?.close().catch(()=>{});ctx.current=null}
 },[])
 return alerts=>{
  const audio=ctx.current
  if(audio?.state!=='running')return
  const status=['human_review','blocked','review','testing','done'].find(key=>alerts.some(a=>a.status===key))||'done'
  const cue=cueBank[status]
  const rate=24000,frames=Math.round(rate*cue.duration),buffer=audio.createBuffer(1,frames,rate),samples=buffer.getChannelData(0)
  let seed=0x91ae4137,filtered=0,peak=.01
  for(let i=0;i<frames;i++){
   const t=i/rate
   seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
   filtered=.58*filtered+.42*((seed>>>0)/4294967295*2-1)
   samples[i]=cue.voices.reduce((sum,[start,length,from,to,gain,noise,harmonic,attack])=>{
    const age=t-start;if(age<0||age>=length)return sum
    const progress=age/length,phase=2*Math.PI*(from*age+(to-from)*age*progress*.5)
    const envelope=(1-Math.exp(-age/attack))*(1-progress)**2,body=Math.sin(phase)+harmonic*(.8*Math.sin(phase*3)+.2*Math.sin(phase*5))
    return sum+gain*envelope*((1-noise)*body+noise*filtered*1.6)
   },0)
   peak=Math.max(peak,Math.abs(samples[i]))
  }
  for(let i=0;i<frames;i++)samples[i]*=4600/32768/peak
  const source=audio.createBufferSource();source.buffer=buffer;source.connect(audio.destination);source.start()
 }
}

const stamp=alert=>{
 const at=new Date(alert.at)
 return Number.isFinite(+at)?at.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):''
}
function AlertIcon({status}){
 const [Icon,tint]=badges[status]||badges.review
 return <span className={'alertIcon alertIcon-'+status} style={{color:'#24334b',background:tint}}><Icon size={19} strokeWidth={2}/></span>
}
function AlertRow({alert,open,mark,compact=false,inbox=false,writing}){
 const [expanded,setExpanded]=useState(false)
 const context=notificationContext(alert)
 if(inbox)return <article className={'notificationInboxRow'+(alert.seen?' seen':' unread')+(expanded?' expanded':'')}>
  <div className="notificationInboxLine">
   <button className="notificationOpen" type="button" onClick={()=>open(alert)} title={alert.title}>
    <AlertIcon status={alert.status}/><span className="notificationDetails"><span className="notificationMeta"><b>{notificationKinds[alert.status]}</b><span>{alert.project_name||alert.project}</span><time dateTime={alert.at}>{stamp(alert)}</time></span><strong>{alert.title}</strong><span className="notificationTask">{alert.task_id}{(alert.chat||alert.desk)&&<><span aria-hidden="true">·</span><AgentIcon tool={alert.tool} model={alert.model} size={13}/><span>{alert.chat||alert.desk}</span></>}</span>{!expanded&&context&&<span className="notificationReason">{context}</span>}</span>
   </button>
   <div className="notificationInboxActions">
    <button type="button" className="notificationExpand" aria-expanded={expanded} aria-label={`${expanded?'Collapse':'Expand'} ${alert.title}`} title={expanded?'Collapse details':'Expand details'} onClick={()=>setExpanded(value=>!value)}><ChevronDown size={16}/></button>
    {!alert.seen&&<button type="button" className="notificationSeen" title="Mark seen" aria-label={`Mark ${alert.title} seen`} onClick={()=>mark([notificationKey(alert)])}><Check size={15}/></button>}
   </div>
  </div>
  {expanded&&<div className="notificationInboxDetail">{alert.description&&<p>{alert.description}</p>}{alert.reason&&alert.reason!==alert.description&&<p><b>Update</b> {alert.reason}</p>}{alert.next&&alert.next!==alert.reason&&alert.next!==alert.description&&<p><b>Next step</b> {alert.next}</p>}</div>}
 </article>
 return <article className={'notificationRow'+(alert.seen?' seen':' unread')+(compact?' compact':'')} data-notification-key={notificationKey(alert)}>
  {writing&&<MarkerWriting {...writing}/>}
  <button className="notificationOpen" type="button" onClick={()=>open(alert)} title={alert.title}>
   <AlertIcon status={alert.status}/><span className="notificationDetails"><span className="notificationMeta"><b>{notificationKinds[alert.status]}</b><span>{alert.project_name||alert.project}</span><time dateTime={alert.at}>{stamp(alert)}</time></span><strong>{alert.title}</strong><span className="notificationTask">{alert.task_id}{(alert.chat||alert.desk)&&<><span aria-hidden="true">·</span><AgentIcon tool={alert.tool} model={alert.model} size={13}/>{alert.chat||alert.desk}</>}</span>{compact?context&&<span className="notificationReason">{context}</span>:<>{alert.description&&<span className="notificationBrief">{alert.description}</span>}{alert.reason&&alert.reason!==alert.description&&<span className="notificationReason"><b>Update</b> {alert.reason}</span>}{alert.next&&alert.next!==alert.reason&&alert.next!==alert.description&&alert.status!=='done'&&<span className="notificationReason"><b>Next step</b> {alert.next}</span>}</>}</span><ChevronRight className="notificationChevron" size={15}/>
  </button>
  {!alert.seen&&<button type="button" className="notificationSeen" title="Mark seen" aria-label={`Mark ${alert.title} seen`} onClick={()=>mark([notificationKey(alert)])}><Check size={16} strokeWidth={2}/></button>}
 </article>
}

function BatchSummary({alerts}){
 const counts=statusCounts(alerts)
 return <div className="notificationBatchSummary" aria-label="Notification status breakdown">{Object.entries(notificationKinds).filter(([status])=>counts[status]).map(([status,label])=>{
  const [Icon,tint]=badges[status]
  return <span key={status}><i style={{background:tint}}><Icon size={13}/></i><b>{counts[status]}</b> {label}</span>
 })}</div>
}

export function Notifications({prefs,onOpenTask}){
 const mode=useContext(Appearance)
 const [store,setStore]=useState(()=>notificationState(readStored(notificationStorage)))
 const latest=useRef(store),preferences=useRef(prefs),opening=useRef(false),polling=useRef(false),anchor=useRef(null),timer=useRef(null),exitTimer=useRef(null),previewTimer=useRef(null),sequenceTimers=useRef([])
 const [arrival,setArrival]=useState({}),[viewport,setViewport]=useState(()=>({width:window.innerWidth,height:window.innerHeight}))
 const [panel,setPanel]=useState(false),[filter,setFilter]=useState('all'),[limit,setLimit]=useState(80),[toast,setToast]=useState([]),[sample,setSample]=useState(false),[sampleStatus,setSampleStatus]=useState('done'),[exiting,setExiting]=useState(false),[olderPending,setOlderPending]=useState(false),[unavailable,setUnavailable]=useState(false)
 const playBrowserCue=useBrowserCue(),cue=useRef(playBrowserCue)
 const handleNative=useRef(null),written=useRef(new Set())
 const claimWriting=key=>()=>{if(written.current.has(key))return false;written.current.add(key);return true}
 preferences.current=prefs;cue.current=playBrowserCue
 useEffect(()=>{
  const resize=()=>setViewport({width:window.innerWidth,height:window.innerHeight})
  window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize)
 },[])
 function commit(next){
  latest.current=next;setStore(next)
  // Keep cursor and alerts together in a single storage write. If a profile's
  // quota is full, discard its oldest already-seen entries before retrying.
  if(!saveStored(notificationStorage,next)){
   const preserved=next.alerts.filter((alert,i)=>i<300||!alert.seen)
   saveStored(notificationStorage,{...next,alerts:preserved})
  }
 }
 function mark(keys){
  commit(seeNotifications(latest.current,keys))
  setToast(previous=>keys?previous.filter(a=>!keys.includes(notificationKey(a))):[])
 }
 function closeToast(){clearTimeout(timer.current);clearTimeout(exitTimer.current);setExiting(false);setSample(false);setToast([]);setArrival({});written.current.clear()}
 function dismissToast(){
  clearTimeout(timer.current);clearTimeout(exitTimer.current)
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){closeToast();return}
  setExiting(true);exitTimer.current=setTimeout(closeToast,760)
 }
 function openCenter(){opening.current=true;setPanel(true);setFilter('all');setLimit(80);closeToast()}
 function closeCenter(){opening.current=false;setPanel(false);requestAnimationFrame(()=>anchor.current?.focus({preventScroll:true}))}
 async function openAlert(alert){
  const opened=await onOpenTask(alert)
  if(opened===false)return
  mark([notificationKey(alert)]);if(opening.current)closeCenter()
 }
 handleNative.current=async message=>{
  if(message?.type==='atlas:open-notifications'){openCenter();return}
  if(message?.type!=='atlas:open-notification'||typeof message.project!=='string'||typeof message.task_id!=='string')return
  const alert=latest.current.alerts.find(a=>a.project===message.project&&a.task_id===message.task_id)
  try{
   const opened=await onOpenTask(alert||{project:message.project,task_id:message.task_id})
   if(opened===false){openCenter();return}
   if(alert)mark([notificationKey(alert)])
   if(opening.current)closeCenter()
  }catch{openCenter()}
 }
 function announce(batch){
  if(!batch.length)return
  const p=preferences.current,bridge=window.chrome?.webview
  if(bridge){
   bridge.postMessage(notificationPacket(batch,p))
  }else if(p.sound&&!document.hidden&&document.hasFocus())cue.current(batch)
  if(!opening.current&&!document.hidden&&document.hasFocus()){
   clearTimeout(exitTimer.current);setExiting(false);setSample(false);setArrival(Object.fromEntries(batch.slice(0,3).map((alert,index)=>[notificationKey(alert),index*80])));setToast(previous=>toastBatch(batch,previous));clearTimeout(timer.current);timer.current=setTimeout(dismissToast,8000)
  }
 }
 function previewNotification(event){
  const p=preferences.current,bridge=window.chrome?.webview
  const status=Object.hasOwn(notificationKinds,event.detail?.status)?event.detail.status:'done'
  const demo={title:status==='done'?'Example task completed':`Example task · ${notificationKinds[status]}`,project:'atlas-sample',project_name:'Preview',task_id:'SAMPLE',status,description:'A sample of how task updates are reported.',reason:'Preview only. No real task or history entry was created.'}
  const destination=event.detail?.destination||event.detail
  const desktop=(destination==='desktop'||destination==='sequence')&&!!bridge
  clearTimeout(previewTimer.current)
  sequenceTimers.current.forEach(clearTimeout);sequenceTimers.current=[]
  if(destination==='sequence'&&bridge){
   const samples=[['done','Build verified','The test build passed its checks.'],['human_review','Your decision needed','Approve the proposed layout before work continues.'],['blocked','Build interrupted','A required dependency is unavailable.'],['testing','Ready to test','Run the smoke test against the candidate build.'],['review','Ready for peer review','Review the change and its supporting evidence.'],['done','Recovery verified','The recovery test completed successfully.'],['human_review','Approve the next step','Choose whether to proceed with the next milestone.']]
   sequenceTimers.current=samples.map(([kind,title,detail],i)=>setTimeout(()=>bridge.postMessage(notificationPacket([{...demo,status:kind,title,task_id:`SAMPLE-${i+1}`,description:detail,reason:detail,next:detail}],{...p,sound:true,background:true})),[700,1700,3700,4700,6700,7700,9700][i]))
  }
  else if(desktop)previewTimer.current=setTimeout(()=>bridge.postMessage(notificationPacket([demo],{...p,background:true})),700)
  else if(p.sound&&bridge)bridge.postMessage(notificationPacket([demo],{...p,background:false}))
  else if(p.sound&&!document.hidden&&document.hasFocus())cue.current([demo])
  if(opening.current)closeCenter()
  clearTimeout(timer.current);clearTimeout(exitTimer.current);setExiting(false);setToast([]);setArrival({});written.current.clear();setSampleStatus(status);setSample(desktop?false:'sample:'+Date.now());if(!desktop)timer.current=setTimeout(dismissToast,8000)
 }
 useEffect(()=>{
  let stopped=false,nextTimer
  const controller=new AbortController()
  let hydrateContext=latest.current.alerts.some(a=>!Object.hasOwn(a,'description')||!Object.hasOwn(a,'next'))
  async function poll(){
   if(polling.current||stopped)return
   polling.current=true
   const deliveries=[]
   try{
    if(hydrateContext){
     hydrateContext=false
     const response=await fetch('/notifications',{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])})
     if(response.ok){const page=await response.json();if(!stopped)commit(enrichHistory(latest.current,page.alerts||[]))}
    }
    let more=true,issues=false
    for(let i=0;more&&i<8&&!stopped;i++){
     const cursors=latest.current.cursors
     const url='/notifications?cursors='+encodeURIComponent(JSON.stringify(cursors))
     const response=await fetch(url,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])})
     if(!response.ok)throw Error('Notifications unavailable')
     const page=await response.json()
     if(stopped)return
     const previous=latest.current,next=applyNotificationPage(previous,page,preferences.current)
     if(next.state.alerts.length!==previous.alerts.length||JSON.stringify(next.state.cursors)!==JSON.stringify(previous.cursors)||JSON.stringify(next.state.older)!==JSON.stringify(previous.older))commit(next.state)
     deliveries.push(...next.deliveries);issues||=!!page.unavailable?.length
     more=!!page.more&&JSON.stringify(next.state.cursors)!==JSON.stringify(cursors)
    }
    setUnavailable(issues)
   }catch{if(!stopped)setUnavailable(true)}finally{
    polling.current=false
    if(!stopped){announce(deliveries.sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0)||b.seq-a.seq));nextTimer=setTimeout(poll,3000)}
   }
  }
  void poll()
  const bridge=window.chrome?.webview
  const receive=e=>{void handleNative.current?.(e.data)}
  bridge?.addEventListener('message',receive)
  bridge?.postMessage('atlas:notifications-ready')
  window.addEventListener('atlas:preview-notification',previewNotification)
  return ()=>{stopped=true;controller.abort();clearTimeout(nextTimer);clearTimeout(timer.current);clearTimeout(exitTimer.current);clearTimeout(previewTimer.current);sequenceTimers.current.forEach(clearTimeout);bridge?.removeEventListener('message',receive);window.removeEventListener('atlas:preview-notification',previewNotification)}
 },[])
 async function loadOlder(){
  if(olderPending||!Object.keys(latest.current.older).length)return
  setOlderPending(true)
  try{
   const requestedOlder=latest.current.older
   const response=await fetch('/notifications?before='+encodeURIComponent(JSON.stringify(requestedOlder)),{cache:'no-store',signal:AbortSignal.timeout(5000)})
   if(!response.ok)throw Error('Older history unavailable')
   const page=await response.json(),next=applyNotificationPage(latest.current,page,preferences.current,{historical:true,requestedOlder})
   commit(next.state);setLimit(n=>n+80)
  }catch{setUnavailable(true)}finally{setOlderPending(false)}
 }
 const unread=new Set(store.alerts.filter(a=>!a.seen).map(notificationKey)),count=unread.size,visible=store.alerts.filter(a=>filter==='all'||!a.seen),currentToast=toast.filter(a=>unread.has(notificationKey(a)))
 const toastTop=(anchor.current?.getBoundingClientRect().bottom??38)+10,toastRight=Math.max(12,Math.min(viewport.width-Math.min(352,viewport.width-24)-12,viewport.width-(anchor.current?.getBoundingClientRect().right??viewport.width-16)))
 const available=Math.max(110,viewport.height-toastTop-14),capacity=available>=360?3:2,shown=currentToast.slice(0,capacity),remainder=currentToast.length-shown.length
 return <><button className={'notificationBell'+(count?' hasUnread':'')} type="button" ref={anchor} title={count?`Notifications · ${count} unseen`:'Notifications'} aria-label={count?`Notifications, ${count} unseen`:'Notifications'} aria-haspopup="dialog" aria-expanded={panel} onClick={panel?closeCenter:openCenter}><Bell size={20} strokeWidth={1.7}/>{count>0&&<span className="unreadBadge" aria-hidden="true">{count>99?'99+':count}</span>}</button>
 {panel&&<Sheet title="Notifications" kind="notificationSheet" anchor={anchor} close={closeCenter}>
  <div className="notificationPanelToolbar"><div className="notificationPanelTabs" role="group" aria-label="Filter notifications"><button type="button" aria-pressed={filter==='all'} onClick={()=>{setFilter('all');setLimit(80)}}>All</button><button type="button" aria-pressed={filter==='unread'} onClick={()=>{setFilter('unread');setLimit(80)}}>Unseen <span>{count}</span></button></div><button type="button" className="notificationMarkAll" disabled={!count} onClick={()=>mark()}><CheckCheck size={16}/> Mark all seen</button></div>
  {unavailable&&<div className="notificationOffline" role="status"><TriangleAlert size={15}/> Notifications are reconnecting. Saved history is still available.</div>}
  <div className="notificationHistory" aria-live="polite">{visible.length?visible.slice(0,limit).map(alert=><AlertRow key={notificationKey(alert)} alert={alert} open={openAlert} mark={mark} inbox/>):<div className="notificationEmpty"><Bell size={30} strokeWidth={1.3}/><strong>{filter==='unread'?'You’re caught up':'No notifications yet'}</strong><span>{filter==='unread'?'Task updates will appear here.':'Important task changes from all projects appear here.'}</span></div>}
  {visible.length>limit?<button className="notificationLoad" onClick={()=>setLimit(n=>n+80)}><History size={15}/> Show earlier notifications</button>:Object.keys(store.older).length>0&&<button className="notificationLoad" disabled={olderPending} onClick={loadOlder}><History size={15}/> {olderPending?'Loading…':'Load older notifications'}</button>}</div>
 </Sheet>}
 {!panel&&(sample||currentToast.length>0)&&createPortal(<div className={'notificationToast '+mode+(exiting?' exiting':'')} style={{top:toastTop,right:toastRight,maxHeight:available}} role="region" aria-label={sample?'Sample notification':'New notifications'}><div className="notificationToastHead"><span><Bell size={16}/><strong>{sample?'Sample notification':currentToast.length===1?'New notification':`${currentToast.length} new notifications`}</strong></span><button title="Dismiss" aria-label="Dismiss notifications" onClick={dismissToast}><X size={17}/></button></div>{!sample&&currentToast.length>1&&<BatchSummary alerts={currentToast}/>}<div className="notificationToastRows">{sample?<article className="notificationRow notificationSample"><MarkerWriting key={sample} claim={claimWriting(sample)}/><AlertIcon status={sampleStatus}/><span className="notificationDetails"><span className="notificationMeta"><b>{notificationKinds[sampleStatus]}</b></span><strong>{sampleStatus==='done'?'Example task completed':'Example task · '+notificationKinds[sampleStatus]}</strong><span className="notificationReason">Preview only. No task or history entry was created.</span></span></article>:shown.map(a=><AlertRow key={notificationKey(a)} alert={a} open={openAlert} mark={mark} compact writing={Object.hasOwn(arrival,notificationKey(a))?{delay:arrival[notificationKey(a)],claim:claimWriting(notificationKey(a))}:null}/>)}</div><button className="notificationToastAll" onClick={sample?dismissToast:openCenter}>{sample?'Dismiss sample':remainder>0?`View all · ${remainder} more`:'View notifications'}{!sample&&<ChevronRight size={16}/>}</button>{exiting&&<MarkerMotion paper={mode==='paper'}/>}</div>,document.body)}
 </>
}
