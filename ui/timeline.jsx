import {hasClaim} from './agents.mjs'
import {stroke} from './ink.mjs'
import {sketch,wrap} from './art'
import {areas,stateOf} from './graph'
import {sequence,stages,stageIndex,gateKey} from './phases.mjs'
export {stages,stageIndex}
export function timeline(tasks,bank,editing=false,overrides={},plan=null){
 const m=sketch(),db=Object.fromEntries(tasks.map(t=>[t.id,t]))
 const {line,block,text,targets}=m,anchors={},notes=[],labels=[]
 const ink='#13243a',slate='#42556b'
 const groups=plan??sequence(tasks),stride=536
 const measure=document.createElement('canvas').getContext('2d')
 measure.font='22px Arial'
 const phased=!!plan&&groups.some(g=>g.milestone)
 let height=700,width=0,lastPhase=null
 groups.forEach(({name,q,gate:defaultGate,rows,phase},i)=>{
 const x=i*stride, now=phase===-1, milestone=!!plan||phase<stages.length-2
 const g=groups[i],span=groups.filter(item=>item.phase===phase).length*stride
 const phaseHeading=wrap(g.phaseTitle||name,Math.max(38,Math.floor((span-20)/18)),2)
 const rowTop=phased?(phaseHeading.includes('\n')?154:122):0
 if(phased&&phase!==lastPhase){
  text(x+2,4,g.milestone?'MILESTONE '+String(phase+1).padStart(2,'0'):'UNPLACED',15,slate)
  const phaseTasks=groups.filter(item=>item.phase===phase).flatMap(item=>item.rows.map(row=>row.t))
  const accepted=phaseTasks.filter(t=>t.status==='done').length,progressX=x+span-185
  text(progressX,4,`${accepted} / ${phaseTasks.length} accepted`,15,ink)
  block(progressX,24,148,6,'#e2e7e3')
  if(accepted)block(progressX,24,148*accepted/phaseTasks.length,6,'#438b70')
  text(x,30,phaseHeading,33,ink,true)
  text(x+1,rowTop-42,wrap(g.phaseQuestion||q,Math.max(50,Math.floor((span-24)/10)),1),18,slate)
 }
 lastPhase=phase;width=Math.max(width,(i+1)*stride)
 anchors[name]=x
 const count=rows.filter(({t})=>t.status==='done').length
 const kicker=phased?('MILESTONE '+String(phase+1).padStart(2,'0')+'   /   '+rows.length+' '+(rows.length===1?'TASK':'PARALLEL CANDIDATES')):plan?(groups[i].kicker+'   /   '+rows.length+' TASKS'):now?'YOU ARE HERE    /    '+rows.length+' TEAMS':!milestone?'SEPARATE WORK':count===rows.length?'TASKS COMPLETE':rows.some(({t})=>t.status==='active')?'IN PROGRESS':'MILESTONE   '+String(phase+1).padStart(2,'0')
 text(x+2,rowTop+4,kicker,15,now?'#20559a':slate)
 if(!plan&&i<groups.length-1&&milestone&&phase<stages.length-3){
   const start=Math.max(184,kicker.length*9+26)
   line(x+start,rowTop+17,stroke(name,stride-start-28,5),'#637990',1.9,true)
   Object.assign(m.pieces.at(-1),{roughness:.7,roundness:{type:2}})
 }
 const heading=phased?(groups[i].step?'Step '+String(groups[i].step).padStart(2,'0'):'Unplaced tasks'):plan?wrap(name,29,2):name
 text(x,rowTop+43,heading,plan?29:33,ink,true)
 const shift=heading.includes('\n')?30:0
 text(x+1,rowTop+103+shift,wrap(phased?(rows.length>1?'Parallel when prerequisites and capacity allow.':'After its prerequisites are accepted.'):q,45,2),20,slate)
 if(phased&&groups[i+1]?.phase===phase)line(x+190,rowTop+63,stroke(name,stride-214,4),'#6b8e85',1.9,true)
 let y=rowTop+184+shift
 if(plan&&!rows.length){text(x,y,'No eligible first action.',18,slate);y+=70}
 if(now&&!rows.length){text(x,y,'No team has an unclaimed next step.',18,ink);y+=70}
 let previousParent=null,groupFrame=null
 const finishFamily=()=>{if(groupFrame){groupFrame.height=Math.max(60,y-groupFrame.y-17);groupFrame=null}}
 for(const {t,team} of rows){
 const parent=db[t.parent_id]
 if(previousParent!==parent?.id&&groupFrame){finishFamily();y+=22}
 if(parent&&parent.id!==previousParent){
  const parentTitle=wrap(parent.title,43,2),headerHeight=parentTitle.includes('\n')?72:48
  block(x-7,y-10,484,60,'#f2f7f5','#a7c3b9',1.1)
  groupFrame=m.pieces.at(-1)
  block(x,y-4,470,headerHeight,'#e4f0ed')
  text(x+10,y-1,'SUBTASKS OF '+parent.id,13,slate)
  text(x+10,y+17,parentTitle,19,ink,true)
  y+=headerHeight+14
 }
 previousParent=parent?.id||null
 const state=stateOf(t,db)
 const pending=t.dependencies.filter(k=>db[k]?.status!=='done')
 const who=team||areas[t.area]?.[1]||t.area
 const lead=t.children?.length?'Main task':parent?'Subtask':hasClaim(t)?'Assigned':who==='Build and integration'||who==='Game foundations'?'Engineering':who
 if(t.children?.length||parent)block(x+125,y-4,100,25,t.children?.length?'#b1d7c9':'#e9f0f0')
 text(x+1,y,t.id,16,slate)
 text(x+132,y,wrap(lead,15,1),16,slate)
 const head=wrap(t.title,40,2)
 text(x+1,y+37,head,22,ink)
 const baseHeight=head.includes('\n')?137:109
 const h=baseHeight+(plan&&pending.length?24:0)+(t.progress?24:0)
 if(plan&&pending.length)text(x+1,y+baseHeight-24,wrap('After: '+pending.join(' · '),48,1),14,slate)
 if(t.progress)text(x+1,y+h-25,`${t.progress.done}/${t.progress.total} subtasks accepted`,14,'#2d655c')
 measure.font='16px Arial'
 const labelEnd=132+measure.measureText(wrap(lead,15,1)).width
 measure.font='22px Arial'
 const target={labelEnd,x,y:y-8,w:470,h,id:t.id,titleWidth:Math.min(452,measure.measureText(head.split('\n')[0]).width)}
 targets.push(target)
 labels.push({target,state,needs:pending[0],count:pending.length})
 y+=h
 }
 finishFamily()
 const id=groups[i].noteId||gateKey(name),record=overrides[id]
 if(plan&&!defaultGate&&!record){height=Math.max(height,y+50);return}
 const title=record?.title??groups[i].noteTitle??(now?'Before starting':plan?(phase>0?'Advance when':'Working agreement'):milestone?'Advance when':'Decision')
 const gate=record?.description??defaultGate
 const reserve=Math.max(173,85+Math.ceil((gate||'').length/30)*24+Math.max(0,Math.ceil(title.length/28)-1)*28)
 height=Math.max(height,y+reserve)
 if(editing){
 block(x,y+4,430,150,'#fff1ab')
 text(x+20,y+12,title,21,ink,true)
 text(x+20,y+49,wrap(gate,39,4),16,ink,true)
 }
 notes.push({key:name,id,revision:record?.revision||0,x:x+14,y:y+10,title,gate})
 })
 if(!plan)for(const [name] of stages)anchors[name]??=0
 return {...m,width,height,baseHeight:height,anchors,labels,notes}
}
