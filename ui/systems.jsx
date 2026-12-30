import {hasClaim} from './agents.mjs'
import {layout,paths,packDependencyGraph} from './layout.mjs'
import {sketch,wrap,fitMeasuredText} from './art'
import {isGame} from './project'
import {badges,meta,stateOf} from './graph'

const navy='#172d48'
export function systems(tasks,filter,level=0,hovered,milestones=[],bank,completedBy={}){
 const m=sketch(),pos=layout(tasks,isGame,milestones),anchors={},loc={},{line,block,text,targets}=m
 const hierarchy=tasks.some(t=>t.parent_id||t.children?.length)
 const W=310,H=hierarchy?176:156,w=228,h=hierarchy?122:100,edges=[],db=Object.fromEntries(tasks.map(t=>[t.id,t]))
 const packed=packDependencyGraph(pos,W,H)
 const measure=document.createElement('canvas').getContext('2d')
 for(const {t} of pos.values()){
  const node=packed.nodes.get(t.id)
  loc[t.id]=node;anchors[t.area]=Math.min(anchors[t.area]??Infinity,node.x)
  for(const d of t.dependencies)if(pos.has(d))edges.push([d,t.id])
 }
 const {width,height,categories,families}=packed
 for(const c of categories){
  block(c.x-12,c.y+8,c.width-48,c.height-8,'transparent','#cddbd9',1.2)
  for(let step=0;step<c.steps;step++){
   const x=c.x+step*W
   text(x+4,c.y+26,'STEP '+String(c.firstStep+step).padStart(2,'0'),16,'#506671')
   if(step<c.steps-1)line(x+102,c.y+39,[[0,0],[W-126,0]],'#91a7a2',1.8,true)
  }
 }
 // A single visible phase-order connector lives outside the task frames.
 for(let i=1;i<categories.length;i++){
  const a=categories[i-1],b=categories[i],x=a.x+a.width-35
  if(a.y===b.y)line(x,a.y+17,[[0,0],[b.x-x-15,0]],'#448375',3,true)
  else{
   const y=a.y+a.height+15,seam=b.y-85
   line(x,y,[[0,0],[25,0],[25,seam-y],[b.x-x+8,seam-y],[b.x-x+8,b.y-y-10]],'#448375',3,true)
  }
 }
 for(const family of families){
  block(family.x,family.y,family.width,family.height,'#f0f6f4','#9cbcb3',1.6)
 }
 if(!tasks.length)text(2,0,'No tasks recorded yet.',26,navy)
 const {before,after}=paths(tasks,hovered)
 if(filter==='before')after.clear()
 if(filter==='after')before.clear()
 const related=new Set([hovered,...before,...after])
 edges.sort((a,b)=>Number(a.includes(hovered))-Number(b.includes(hovered)))
 for(let [d,id] of edges){
 const a=loc[d],b=loc[id],x=a.x+w,y=a.y+h/2,dx=b.x-x-5,dy=b.y-a.y
 const strong=before.has(d)&&related.has(id)||after.has(id)&&related.has(d)
 if(strong){related.add(d);related.add(id)}
 const across=a.shelf!==b.shelf,long=across||dx>W
 const childGate=db[id].children?.includes(d)&&!db[id].explicit_dependencies?.includes(d)
 const direct=strong&&(d===hovered||id===hovered)
 const c=direct?(before.has(d)?'#2159c5':'#04845f'):strong?(before.has(d)?'#82a4d0':'#82b6a5'):hovered?'#c0ccd6':childGate?'#388472':long?'#bbc8d2':'#93aabc'
 const via=pos.get(d).row,by=pos.get(id).row
 const gate=18+(by%5)*7,entry=dx-15-(via%5)*6,track=h/2+12+(by%5)*5
 const seam=b.sectionTop-y-85
 const path=across?[[0,0],[gate,0],[gate,seam],[dx-12-(via%4)*7,seam],[dx-12-(via%4)*7,dy],[dx,dy]]:long?[[0,0],[gate,0],[gate,track],[entry,track],[entry,dy],[dx,dy]]:
 dy===0?[[0,0],[dx,0]]:[[0,0],[gate,0],[gate,dy],[dx,dy]]
 line(x,y,path,c,direct?3.2:strong?1.7:long?1.25:2,true,childGate)
 }
 for(const {t} of pos.values()){
 const {x,y}=loc[t.id],state=stateOf(t,db),[word,ink]=meta[state],[,tint]=badges[state]
 const hot=hovered&&related.has(t.id),compact=level>0,distant=level>1,main=!!t.children?.length,sub=!!t.parent_id
 const titleY=hierarchy?29:9,footerY=h-33
 block(x,y,w,h,main?'#f3f9f6':'#ffffff',hot?(before.has(t.id)?'#2159c5':after.has(t.id)?'#04845f':'#345473'):ink,hot?3:1.2)
 if(main||sub){
  const role=main?(sub?'Main task · '+t.parent_id:'Main task · '+t.progress.done+'/'+t.progress.total):'Subtask · '+t.parent_id
  block(x+7,y+5,w-14,21,main?'#b1d7c9':'#e9f0f0')
  text(x+12,y+7,wrap(role,25,1),16,navy)
 }
 text(x+11,y+titleY,wrap(t.title,compact?22:25,2),compact?19:17,navy)
 if(distant)m.pieces.at(-1).opacity=0
 measure.font='15px Arial'
 const hasCompletion=state==='done'&&!!(completedBy[t.id]?.tool||completedBy[t.id]?.model)
 const hasActor=compact&&hasClaim(t)
 const labelWidth=compact?(hasCompletion||hasActor?54:30):Math.ceil(measure.measureText(word).width)+31+(hasCompletion?24:0)
 block(x+8,y+footerY,labelWidth,24,tint)
 if(bank)m.icon(bank,'status-'+state,x+13,y+footerY+(compact?3:5),compact?18:14,navy)
 text(x+31,y+footerY+3,word,15,navy)
 if(compact)m.pieces.at(-1).opacity=0
 const idSize=distant?22:compact?16:13
 measure.font=idSize+'px Arial'
 const idWidth=distant?w-22:w-8-labelWidth-10-11
 const displayId=fitMeasuredText(t.id,idWidth,s=>measure.measureText(s).width)
 text(distant?x+11:x+w-11-measure.measureText(displayId).width,distant?y+titleY+3:y+footerY+4,displayId,idSize,'#33465d')
 if(!t.dependencies.length&&!edges.some(e=>e[0]===t.id)){text(x+2,y-21,'No links recorded',14,'#576886');if(compact)m.pieces.at(-1).opacity=0}
 targets.push({x,y,w,h,id:t.id,...(hasCompletion?{completionOffset:{x:8+labelWidth-23,y:footerY+2,size:20}}:{}),...(hasActor?{actorOffset:{x:8+labelWidth-23,y:footerY+2,size:20}}:{})})
 }
 return {...m,width,height,anchors,loc,categories,families,total:edges.length}
}





