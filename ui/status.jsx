import {report,publicName,hasClaim} from './agents.mjs'
import {sketch,wrap} from './art'
import {agentName} from './project'
import {areas,badges} from './graph'
import {variation} from './ink.mjs'
export function statusBoard(tasks,events,bank){
 const m=sketch(),{text,line,targets,block,icon}=m,ink='#192940',muted='#42556e'
 const active=tasks.filter(hasClaim)
 const queue=['human_review','testing','review','blocked','active'].flatMap(k=>tasks.filter(t=>t.status===k&&!hasClaim(t)))
 const columns=3, stride=383,width=columns*stride
 function heading(y,title,summary,shade){
   const len=title.length*16.3
   line(5,y+32,[[0,0],[len*.68,-3],[len+12,0]],shade,10)
   text(6,y,title,31,ink,true)
   text(380,y+10,summary,18,muted)
 }
 heading(0,'Current work',active.length?active.length+' '+(active.length===1?'assignment':'assignments')+'   /   Latest reported step':'No active assignments','#c6e9dd')
 active.forEach((t,i)=>{
   const event=events.find(e=>e.task_id===t.id&&e.desk===t.owner&&e.thread_id===t.claim_thread)
   const x=i%2*575,y=70+Math.floor(i/2)*182
   text(x+6,y,(publicName(report(event?.reason).chat,t.claim_thread)||agentName(t.owner)||'Unassigned').slice(0,17),22,ink,true)
   text(x+230,y+3,t.id+(event?'    /    '+new Date(event.at).toLocaleTimeString():''),16,muted)
   text(x+6,y+38,wrap(t.title,46,2),21,ink)
   text(x+6,y+97,wrap(report(event?.reason).step||t.next||t.description,55,3),17,muted)
   targets.push({x,y,w:555,h:174,id:t.id})
 })
 const y=75+Math.ceil(active.length/2)*182
 const blocked=queue.filter(t=>t.status==='blocked').length
 heading(y,'Needs attention',(queue.length-blocked)+' to check     /     '+blocked+' stuck','#ffdd99')
 queue.forEach((t,i)=>{
   const x=(i%columns)*stride+3,top=y+74+Math.floor(i/columns)*231
   const [_,color,label]=badges[t.status],rand=variation(t.id)
   block(x,top,356,205,'#fffef7','#b6b4a9',1.1)
   Object.assign(m.pieces.at(-1),{roughness:.52,seed:Math.floor(rand()*1e6)})
   block(x+200+rand()*49,top-6,73,15,'#eae0c1')
   m.pieces.at(-1).angle=(rand()-.5)*.18
   block(x+12,top+15,26,26,color)
   icon(bank,'status-'+t.status,x+16,top+19,18,ink)
   text(x+45,top+19,label+'   /   '+t.id,16,ink)
   text(x+15,top+55,wrap(t.title,29,2),20,ink,true)
   text(x+15,top+117,wrap(t.blocker||t.next||t.description,37,3),16,muted)
   targets.push({x,y:top,w:356,h:205,id:t.id})
 })
 if(!queue.length)text(6,y+75,'No outstanding reviews or blockers.',22,muted)
 return {...m,width,height:y+80+Math.max(76,Math.ceil(queue.length/columns)*231)}
}
