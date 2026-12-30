import {isGame} from './project'
import studies from '../engineering.json'
import tracks from '../tracks.json'
import {areas,meta} from './graph'
import {sketch,colors,wrap,fitMeasuredText} from './art'
// Compact labels follow the same edits as the task and its pinned note.
export function title(t){
 const raw=t.codename||t.title
 if(measure(raw,21)<=170)return raw
 let n=Math.min(22,raw.length)
 while(n>1&&measure(raw.slice(0,n)+'…',21)>170)n--
 return raw.slice(0,n).trimEnd()+'…'
}
const explain={},slots={},launch={}
export function board(tasks,bank,focus,last){
const m=sketch(),{block,dot,line,text,icon,targets}=m
const names=[...new Set(tasks.map(t=>t.area))]
if(!names.includes(focus))return overview(m,bank,tasks,last)
const group=names.includes(focus),groups=group?[focus]:names
const width=group&&focus!=='Technology'?646:1312
const pos={},db=Object.fromEntries(tasks.map(t=>[t.id,t]))
let y=0,high=y
groups.forEach((name,idx)=>{
const j=names.indexOf(name),[tint,ink]=colors[(j===0?0:false?1:j+1)%9],arr=tasks.filter(t=>t.area===name),wide=false,n=wide?6:3
if(idx>0&&idx%2===0)y=high+24
let x=group||idx%2===0||wide?0:666
let w=wide?1312:646
let height=wide?582:Math.ceil(arr.length/3)>2?590:474
height+=Math.max(0,Math.ceil((arr.length-(wide?13:9))/n))*117
high=Math.max(high,y+height)
block(x,y,w,height,'#fff',ink,1.4)
text(x+23,y+20,String(j+1).padStart(2,'0')+'    '+(wide?'Build, recovery & runtime':areas[name]?.[1]||name),26,ink,true)
text(x+25,y+66,wrap(wide?'Restore the project, choose a valid startup map and prove that a player can take control outside the editor.':explain[name]||name,wide?115:60),19,'#314562')
targets.push({x,y,w,h:108,area:name})
const count=arr.filter(t=>t.status==='blocked').length
text(x+w-94,y+29,arr.length+' tasks',18,ink)
if(count)text(x+w-244,y+29,count+' blocked',18,'#a43524')
if(wide){
line(x+869,y+121,[[0,0],[0,363]],ink,1,false,true)
text(x+33,y+119,'RECOVERY   /   FIRST LAUNCH',16,ink)
text(x+898,y+119,'PLAYER   /   QUALITY   /   TOOLS',16,ink)
}
arr.forEach((t,i)=>{
const [c,r]=(wide?launch[t.id]:slots[name]?.[i])||(wide?[(i-13)%6,3+Math.floor((i-13)/6)]:[i%n,Math.floor(i/n)])
let px=x+32+c*210+(wide&&c>3?25:0),py=y+(wide?194:163)+r*117
pos[t.id]={x:px+78,y:py+7,t,ink,name}
})
const closed=arr.filter(t=>t.status==='done').length
const review=arr.filter(t=>['review','human_review'].includes(t.status)).length
let summary=group?'Hover over a symbol for details':'Explore this group  →'
line(x+24,y+height-58,[[0,0],[w-48,0]],ink,1)
text(x+24,y+height-42,summary,18,ink)
text(x+w-255,y+height-42,closed+' done    /    '+review+' in review',17,ink)
targets.push({x,y:y+height-57,w,h:57,area:name})
})
for(let b of Object.values(pos))for(let k of b.t.dependencies){
let a=pos[k];if(!a||a.name!==b.name)continue
let dx=b.x-a.x,dy=b.y-a.y,s=Math.sign(dx)
if(dx===0){let sign=Math.sign(dy);line(a.x+44,a.y+sign*7,[[0,0],[38,0],[38,dy-sign*14],[0,dy-sign*14]],a.ink,1.8,true);continue}
if(Math.abs(dx)>250){line(a.x,a.y-35,[[0,0],[0,-13],[dx,-13],[dx,dy-5]],a.ink,1.7,true);continue}
line(a.x+43*s,a.y,[[0,0],[60*s,0],[60*s,dy],[dx-87*s,dy]].filter((p,i,all)=>!i||p[0]!==all[i-1][0]||p[1]!==all[i-1][1]),a.ink,2,true)}
for(let {x,y,t,ink} of Object.values(pos)){
if(last===t.id)block(x-31,y-31,62,62,'#fff','#5245d9',2)
icon(bank,t.id,x-22,y-22,44,ink)

let str=title(t),size=21
text(x-(measure(str,size)/2),y+32,str,size,'#162544')
text(x-measure(t.id,14)/2,y+58,t.id,14,'#435166')
targets.push({x:x-88,y:y-36,w:176,h:108,id:t.id})
}
return {...m,width,height:high}}
const ctx=document.createElement('canvas').getContext('2d')
function measure(s,size){ctx.font=size+'px Arial';return ctx.measureText(s).width}

function fitText(value,size,width){
 return fitMeasuredText(value,width,s=>measure(s,size))
}

function wrapText(value,size,width,maxLines){
 const words=value.trim().split(/\s+/), lines=['']
 for(const word of words){
  const current=lines.at(-1), next=current?current+' '+word:word
  if(measure(next,size)<=width){lines[lines.length-1]=next;continue}
  if(lines.length===maxLines){lines[lines.length-1]=fitText(next,size,width);break}
  if(current)lines.push(fitText(word,size,width))
  else lines[lines.length-1]=fitText(word,size,width)
 }
 return lines.join('\n')
}


export function trace(tasks,bank,task){
const m=sketch(),{block,text,line,icon,dot,targets}=m
const db=Object.fromEntries(tasks.map(t=>[t.id,t]))
const before=task.dependencies.map(id=>db[id]),after=tasks.filter(t=>t.dependencies.includes(task.id))
const cardHeight=142, cardPitch=174
const height=170+Math.max(before.length,after.length,3)*cardPitch,mid=(height+100)/2
text(0,2,'What connects to this task?',34,'#232b4b',true)
text(0,55,'Hover over a task to read it. Click to keep its details beside the map.',20)
const ink='#4337aa'
for(let [x,tint,head,arr] of [[0,'#e9f4ff','Needs first',before],[870,'#dff7ec','Unlocks',after]]){
text(x+8,110,head,23,ink,true)
if(!arr.length)text(x+10,mid,'No links recorded',21,'#677895')
arr.forEach((t,j)=>{
let y=mid+(j-(arr.length-1)/2)*cardPitch
if(!x)line(311,y,[[0,0],[27,0],[27,mid-y],[66,mid-y]],'#63779c',2,true)
else line(803,mid,[[0,0],[30,0],[30,y-mid],[63,y-mid]],'#63779c',2,true)
block(x,y-cardHeight/2,310,cardHeight,'#fff','#8da4c4')
icon(bank,t.id,x+12,y-42,42,ink);text(x+68,y-52,wrapText(t.title,18,224,3),18)
const status='   /   '+meta[t.status][0]
text(x+18,y+36,fitText(t.id,15,274-measure(status,15))+status,15)
targets.push({x,y:y-cardHeight/2,w:310,h:cardHeight,id:t.id})})}
block(380,mid-190,420,380,'#fff',ink,2)
icon(bank,task.id,405,mid-163,48,ink)
const status=meta[task.status][0]
const header=task.id+'   /   '+status
// Keep the ID and status together when they fit; otherwise use the icon's second row.
const label=measure(header,20)<=298?header:fitText(task.id,20,298)+'\n'+status
text(477,mid-163,label,20,ink)
text(405,mid-86,wrapText(task.title,24,370,2),24)
text(405,mid-5,wrapText(task.blocker||task.description,19,370,5),19,task.blocker?'#a13321':'#283d60')
text(405,mid+142,'View task details   →',20,ink)
targets.push({x:380,y:mid-190,w:420,h:380,id:task.id})
return {...m,width:1180,height:height+45}}



const byId=tasks=>Object.fromEntries(tasks.map(t=>[t.id,t]))
export const linked=tasks=>tasks.filter(t=>t.dependencies.length)
const navy='#172d48',muted='#4a617e',blue='#364bc1',teal='#087764'
function sticky(m,x,y,w,h,title,note){
 m.block(x+4,y+6,w,h,'#e8e5d8')
 m.block(x,y,w,h,'#fff1b5','#ead687')
 m.block(x+w/2-39,y-9,78,18,'#eddb9e')
 m.text(x+21,y+19,title,23,'#142231',true)
 m.text(x+21,y+57,wrap(note,Math.floor((w-37)/10.1),Math.floor((h-60)/24)),19,'#483c2b')
}
function overview(m,bank,tasks,last){return generic(m,tasks)}
function generic(m,tasks){
 const {text,line,targets,dot}=m
 text(0,0,'Project roadmap',36,navy,true)
 if(!tasks.length)text(0,87,'No tasks yet. Create a task through Atlas to start this project.',21,muted)
 tasks.forEach((t,i)=>{
 let y=87+i*93
 text(36,y,t.id+'   /   '+t.area+'   /   '+meta[t.status][0],18,muted)
 text(36,y+30,wrap(t.title,72,1),23,navy)
 targets.push({x:0,y,w:1000,h:82,id:t.id})})
 return {...m,width:1000,height:Math.max(540,90+93*tasks.length)}
}
export function network(tasks,bank,key){
 const m=sketch(),{block,dot,line,text,targets,icon}=m,db=byId(tasks),arr=linked(tasks)
 const selected=arr.find(t=>t.id===key)||arr[0]
 if(!selected)return generic(m,tasks)
 const names=[...new Set(arr.map(t=>t.area))]
 const bars=names.map(name=>arr.filter(t=>t.area===name).reduce((n,t)=>n+t.dependencies.length,0))
 text(3,0,'What depends on what?',34,navy,true)
 text(4,57,'Hover over a team, then a task. The diagram follows your pointer.',20,muted)
 text(1000,12,bars.reduce((a,b)=>a+b,0)+' links',23,teal)
 line(0,102,[[0,0],[1160,0]],'#ccd9e9',1)
 text(6,126,'01   Links by team',23,navy,true)
 text(351,126,'02   Pick an outcome',23,navy,true)
 text(674,126,'03   What it needs first',23,navy,true)
 names.forEach((a,i)=>{
 let x=5,y=185+i*53
 const active=a===selected.area,c=active?blue:'#8b9db3'
 if(active)block(x-4,y-7,311,49,'#f1f1f0')
 text(x+7,y,areas[a]?.[1]||a,19,navy)
 text(x+267,y,''+bars[i],18,muted)
 line(x+10,y+32,[[0,0],[Math.max(3,236*bars[i]/Math.max(...bars)),0]],c,4)
 targets.push({x:x-5,y:y-8,w:322,h:50,pick:arr.find(t=>t.area===a).id})})
 let subset=arr.filter(t=>t.area===selected.area)
 subset.forEach((t,i)=>{
 let x=351,y=184+i*53,on=t.id===selected.id
 if(on)block(x-12,y-6,285,44,'#f4f4f4')
 text(x+3,y-4,title(t),19,navy);text(x+3,y+19,t.id,13,muted)
 if(on)line(x+227,y+14,[[0,0],[30,0]],teal,2,true)
 targets.push({x:x-11,y:y-7,w:283,h:49,pick:t.id})})
 const ds=selected.dependencies.map(id=>db[id]),n=ds.length
 const py=188,dy=62,end=py+(n-1)*dy
 for(let [i,t] of ds.entries()){
 let y=py+i*dy
 line(691,y+16,[[0,0],[0,end-y+48]],'#90a7ba',1.7)
 text(712,y+2,wrap(t.id+'   '+t.title,44,2),18,navy)
 targets.push({x:668,y:y-8,w:484,h:59,id:t.id})}
 line(691,end+45,[[0,0],[0,31]],blue,2,true)
 let y=end+90
 icon(bank,selected.id,672,y,36,blue);text(721,y,wrap(selected.title,32,2),22,blue)
 text(722,y+57,meta[selected.status][0]+'   /   '+selected.id,17,muted)
 targets.push({x:660,y:y-6,w:510,h:90,id:selected.id})
 sticky(m,667,y+109,490,160,selected.blocker?'Why it’s blocked':'Next action',selected.blocker||selected.next)
 return {...m,width:1170,height:Math.max(672,y+280,194+53*Math.max(subset.length,names.length))}
}
export function playbook(tasks){return generic(sketch(),tasks)}
