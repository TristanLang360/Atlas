// Assign every task its actual dependency rank. A milestone provides an ordered
// span of columns; the number of rows grows with the work in that rank.
import {phasePlacement,prerequisites} from './execution.mjs'
export function layout(tasks,game=false,milestones=[]){
 const by=new Map(tasks.map(t=>[t.id,t])),phase=phasePlacement(tasks,milestones)
 const ordered=milestones.length>0&&!tasks.some(t=>prerequisites(t).some(id=>(phase.get(id)??milestones.length)>(phase.get(t.id)??milestones.length)))
 const levels=new Map(),visiting=new Set()
 function rank(t){
  if(levels.has(t.id))return levels.get(t.id)
  if(visiting.has(t.id))throw Error('Circular dependency: '+t.id)
  visiting.add(t.id)
  const n=prerequisites(t).reduce((v,id)=>by.has(id)&&(!ordered||phase.get(id)===phase.get(t.id))?Math.max(v,rank(by.get(id))+1):v,0)
  visiting.delete(t.id);levels.set(t.id,n);return n
 }
 for(const t of tasks)rank(t)
 const columns=new Map(),positions=new Map()
 let offset=0
 const buckets=ordered?[...milestones.map((m,i)=>({name:m.title,tasks:tasks.filter(t=>phase.get(t.id)===i)})),{name:'Unplaced tasks',tasks:tasks.filter(t=>!phase.has(t.id))}]:[{name:'',tasks}]
 for(const bucket of buckets){
  if(!bucket.tasks.length)continue
  const width=1+Math.max(...bucket.tasks.map(t=>levels.get(t.id)))
  for(const t of bucket.tasks){
   const col=offset+levels.get(t.id)
   if(!columns.has(col))columns.set(col,[])
   columns.get(col).push({t,col,band:ordered?offset:col,name:bucket.name||'Dependency layer '+(col+1)})
  }
  offset+=width
 }
 for(const col of [...columns.keys()].sort((a,b)=>a-b)){
  const list=columns.get(col)
  const mean=p=>{const rows=prerequisites(p.t).map(id=>positions.get(id)?.row).filter(r=>r!=null);return rows.length?rows.reduce((a,b)=>a+b,0)/rows.length:0}
  const compare=(a,b)=>mean(a)-mean(b)||(a.t.area||'').localeCompare(b.t.area||'')||a.t.id.localeCompare(b.t.id)
  const families=new Map()
  for(const p of list){const key=p.t.parent_id||p.t.id;if(!families.has(key))families.set(key,[]);families.get(key).push(p)}
  const ordered=[...families.values()].map(group=>group.sort(compare)).sort((a,b)=>{
   const center=group=>group.reduce((sum,p)=>sum+mean(p),0)/group.length
   return center(a)-center(b)||compare(a[0],b[0])
  }).flat()
  ordered.forEach((p,row)=>positions.set(p.t.id,{...p,row}))
 }
 return positions
}

export function paths(tasks,id){
 const incoming=new Map(tasks.map(t=>[t.id,prerequisites(t)])),outgoing=new Map(tasks.map(t=>[t.id,[]]))
 for(const t of tasks)for(const d of prerequisites(t))outgoing.get(d).push(t.id)
 function visit(m){
 const seen=new Set(),todo=[...(m.get(id)||[])]
 while(todo.length){const a=todo.pop();if(seen.has(a))continue;seen.add(a);todo.push(...m.get(a))}
 return seen}
 return {before:visit(incoming),after:visit(outgoing)}
}

// Pack parent families as bounded groups inside their actual dependency ranks.
// Phase order and logical rank are independent of the board's physical position.
export function packDependencyGraph(positions,columnWidth,rowHeight){
 const bands=new Map()
 for(const p of positions.values()){
  if(!bands.has(p.band))bands.set(p.band,{name:p.name,start:p.col,end:p.col,rows:0,items:[]})
  const b=bands.get(p.band);b.end=Math.max(b.end,p.col);b.rows=Math.max(b.rows,p.row+1);b.items.push(p)
 }
 const rootOf=p=>{
  let root=p
  while(root.t.parent_id&&positions.get(root.t.parent_id)?.band===p.band)root=positions.get(root.t.parent_id)
  return root.t
 }
 const sections=[...bands.values()].flatMap((band,index)=>{
  const parts=[]
  for(let start=band.start;start<=band.end;start+=16){
   const end=Math.min(band.end,start+15)
   parts.push({...band,start,end,ordinal:index+1,firstStep:start-band.start+1,items:band.items.filter(p=>p.col>=start&&p.col<=end),name:band.end-band.start>=16?`${band.name} · Steps ${start-band.start+1}–${end-band.start+1}`:band.name})
  }
  return parts
 })
 const phases=sections.map((band,index)=>{
  const families=new Map(),tracks=[]
  for(const p of band.items){
   const root=rootOf(p),family=!!root.children?.length||root.id!==p.t.id
   const key=family?root.id:p.t.id
   if(!families.has(key))families.set(key,{root,family,start:p.col,end:p.col,columns:new Map()})
   const group=families.get(key);group.start=Math.min(group.start,p.col);group.end=Math.max(group.end,p.col)
   if(!group.columns.has(p.col))group.columns.set(p.col,[])
   group.columns.get(p.col).push(p)
  }
  for(const family of [...families.values()].sort((a,b)=>a.start-b.start||(b.end-b.start)-(a.end-a.start)||a.root.id.localeCompare(b.root.id))){
   family.rows=Math.max(...[...family.columns.values()].map(rows=>rows.length))
   let track=tracks.find(t=>t.groups.every(g=>g.end<family.start||family.end<g.start))
   if(!track){track={groups:[],rows:0,headed:false};tracks.push(track)}
   track.groups.push(family);track.rows=Math.max(track.rows,family.rows);track.headed||=family.family
  }
  let height=75
  for(const t of tracks){t.y=height;t.head=t.headed?65:0;t.height=t.rows*rowHeight+t.head+20;height+=t.height}
  return {band,index,tracks,span:Math.max(2,band.end-band.start+1),height}
 })
 const area=phases.reduce((sum,p)=>sum+p.span*p.height/rowHeight,0)
 const budget=Math.max(...phases.map(p=>p.span),6,Math.min(22,Math.ceil(Math.sqrt(area*rowHeight/columnWidth*2.1))))
 const nodes=new Map(),categories=[],families=[]
 let shelf=0,left=0,top=125,shelfHeight=0,width=0,bottom=125
 for(const phase of phases){
  if(left&&left+phase.span>budget){top+=shelfHeight+320;shelfHeight=0;left=0;shelf++}
  const x=left*columnWidth,w=phase.span*columnWidth
  const category={name:phase.band.name,index:phase.band.ordinal,x,y:top,width:w,height:phase.height,count:phase.band.items.length,steps:phase.band.end-phase.band.start+1,firstStep:phase.band.firstStep}
  categories.push(category)
  for(const track of phase.tracks)for(const group of track.groups){
   const gx=x+(group.start-phase.band.start)*columnWidth,gy=top+track.y
   if(group.family)families.push({id:group.root.id,title:group.root.title,progress:group.root.progress,x:gx-10,y:gy,width:(group.end-group.start)*columnWidth+248,height:track.head+group.rows*rowHeight-25})
   for(const [rank,items] of group.columns){
    items.sort((a,b)=>a.row-b.row)
    items.forEach((p,row)=>nodes.set(p.t.id,{x:x+(rank-phase.band.start)*columnWidth,y:gy+track.head+row*rowHeight,shelf,phase:phase.index,sectionTop:top}))
   }
  }
  width=Math.max(width,x+w);shelfHeight=Math.max(shelfHeight,phase.height);bottom=Math.max(bottom,top+phase.height)
  left+=phase.span+.6
 }
 return {nodes,categories,families,width:Math.max(columnWidth,width),height:Math.max(460,bottom+108),shelves:shelf+1}
}
