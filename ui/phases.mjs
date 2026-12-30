import {released} from './agents.mjs'
import tracks from '../tracks.json' with {type:'json'}
// Order of proof follows the production plan. Dates and staffing remain open.
const plan=[]
// Stable gate keys follow the underlying milestone, independent of column order.
export const gateKey=name=>'NOTE-'+name.toUpperCase().replace(/[^A-Z0-9]+/g,'-')
const resolve=id=>/^\d+$/.test(id)?'SYS-'+id.padStart(2,'0'):id
export const stages=plan.map(([name,q,gate,s])=>[name,q,gate,...s.split(' ').map(id=>[resolve(id)])])
export const stageIndex=db=>stages.findIndex(([, , ,...items],i)=>i<stages.length-2&&items.some(([id])=>db[id]&&!['done','dropped','replaced'].includes(db[id].status)))
export function sequence(tasks){
 const db=Object.fromEntries(tasks.map(t=>[t.id,t])),assigned=new Set()
 const groups=[],parallel=[]
 for(const track of tracks){
 const t=track.tasks.map(id=>db[id]).find(t=>t&&!['done','dropped','replaced'].includes(t.status))
 if(!t||!['open','unfinished'].includes(t.status)||!released(t)||!t.description||!t.next||t.dependencies.some(id=>db[id]?.status!=='done')||assigned.has(t.id))continue
 assigned.add(t.id)
 parallel.push({t,team:track.title})
 }
 groups.push({name:'Can start in parallel',q:'Which teams can take a next step now?',gate:'Check staffing and shared files first. One person owns each live editor or build output.',rows:parallel,phase:-1})
 stages.forEach(([name,q,gate,...ids],phase)=>{
 const rows=[]
 for(const [id] of ids){
 if(assigned.has(id)||!db[id])continue
 assigned.add(id)
 rows.push({t:db[id]})
 }
 if(rows.length)groups.push({name,q,gate,rows,phase})
 })
 const more=tasks.filter(t=>!assigned.has(t.id))
 if(more.length)groups.push({name:'Awaiting placement',q:'Where does this work belong?',gate:'Confirm scope and requirements before scheduling this work.',phase:stages.length,rows:more.map(t=>({t}))})
 return groups
}
