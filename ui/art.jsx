import React from 'react'
import {Flag,Monitor,Compass,Users,Scale,ArchiveRestore,Gamepad2,UserRound,Save,Bug,Gauge,Joystick,Footprints,ScanFace,DoorOpen,ShieldPlus,Shirt,Car,Wrench,Route,Waypoints,CloudSun,Bus,TrafficCone,Sunrise,Eye,Ambulance,Swords,History,TrendingUp,Coins,Clapperboard,BookOpen,Map,Signpost,Building2,Scan,Layers3,Lightbulb,Headphones,PanelsTopLeft,Calendar,Languages,ClipboardCheck,MessagesSquare,Globe,Milestone,MonitorCheck,PackageCheck,LifeBuoy,FolderGit2,MountainSnow,MapPin,FileBox,PanelLeftOpen,CircleGauge,Flashlight,Spline,ChartSpline,Network} from 'lucide-react'
import {areas,badges} from './graph'
const icons=[]
const extras={}
export function Symbols({tasks,bank}){
return <div aria-hidden="true" ref={bank} style={{position:'absolute',width:0,height:0,overflow:'hidden',pointerEvents:'none'}}>{Object.entries(badges).map(([state,[Icon]])=><Icon key={state} data-symbol={"status-"+state}/>)}{tasks.map(t=>{let Icon=extras[t.id]||icons[Number(t.id.split('-')[1])-1]||areas[t.area]?.[0]||Network;return <Icon key={t.id} data-symbol={t.id}/>})}</div>}
export const colors=[['#e9ecff','#5140b5'],['#e1efff','#2159a2'],['#dbf4e8','#147859'],['#ffedd8','#ab5013'],['#def4f4','#066975'],['#fbe4ee','#9b3263'],['#ecf4d9','#4b7023'],['#f1e8ff','#7440a0'],['#fff3c7','#85590c']]
export function sketch(){
const pieces=[],targets=[]
// Group contiguous symbol paths and the label for each interactive target.
const used=new globalThis.Map()
targets.push=(t)=>{
 if(t.id){
 let nth=used.get(t.id)||0;used.set(t.id,nth+1)
 t.group='atlas-'+t.id+'-'+nth
 let idx=0
 for(let k=pieces.length-1;k>=0;k--){
 const p=pieces[k]
 if(p.groupIds||p.type==='arrow'||p.x<t.x-4||p.x>t.x+t.w+4||p.y<t.y-4||p.y>t.y+t.h+4)break
 p.groupIds=[t.group];p.id=t.group+'-'+(idx++)
 }
 }
 return Array.prototype.push.call(targets,t)
}
const add=(type,x,y,props)=>pieces.push({type,x,y,roughness:0,fillStyle:'solid',strokeWidth:1,strokeColor:'#263953',...props})
function block(x,y,width,height,backgroundColor,strokeColor='transparent',sw=1){add('rectangle',x,y,{width,height,backgroundColor,strokeColor,strokeWidth:sw,roundness:{type:3}})}
function dot(x,y,r,backgroundColor,strokeColor='transparent'){add('ellipse',x-r,y-r,{width:r*2,height:r*2,backgroundColor,strokeColor})}
function line(x,y,points,strokeColor='#596988',strokeWidth=2,arrow=false,dash=false){add(arrow?'arrow':'line',x,y,{points,strokeColor,strokeWidth,strokeStyle:dash?'dashed':'solid',...(arrow?{endArrowhead:'arrow'}:{})})}
function text(x,y,s,size=18,color='#152640',hand=false){add('text',x,y,{text:s,fontSize:size,fontFamily:hand?5:2,strokeColor:color})}
function icon(bank,id,x,y,size,ink){
const svg=bank.querySelector('[data-symbol="'+id+'"]')
if(!svg)return
for(const part of svg.children){
if(!part.getTotalLength)continue
const length=part.getTotalLength(),n=Math.max(1,Math.ceil(length/1.1)),points=[],k=size/24
let a=part.getPointAtLength(0)
if(length<.1){dot(x+a.x*k,y+a.y*k,k,ink);continue}
for(let j=0;j<=n;j++){let p=part.getPointAtLength(j*length/n);points.push([(p.x-a.x)*k,(p.y-a.y)*k])}
line(x+a.x*k,y+a.y*k,points,ink,1.65*k)
}}
return {block,dot,line,text,icon,pieces,targets}}
export function wrap(s,n,max=2){
const r=[''];for(let w of s.replace(/\s+/g,' ').split(' ')){if(w.length>n)w=w.slice(0,n-1)+'…'
if(r.at(-1).length+w.length+1>n&&r.at(-1))r.push(w);else r[r.length-1]=(r.at(-1)+' '+w).trim()}
if(r.length>max)r[max-1]=r[max-1].slice(0,n-1)+'…'
return r.slice(0,max).join('\n')}

export function fitMeasuredText(value,width,measure){
 if(measure(value)<=width)return value
 let end=value.length
 while(end>0&&measure(value.slice(0,end)+'…')>width)end--
 return value.slice(0,end).trimEnd()+'…'
}








