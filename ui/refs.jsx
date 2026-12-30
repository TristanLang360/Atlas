import codes from '../codes.json'
import {isGame} from './project'
export const codename=id=>isGame&&codes[id]||id
import React from 'react'
import {Copy,Check} from 'lucide-react'
export const family=id=>id.split('-')[0]
export function CopyId({id}){
 const [copied,C]=React.useState('')
 return <button aria-label={"Copy task ID "+id} title={"Copy "+family(id)+' / '+id} onClick={async()=>{try{await navigator.clipboard.writeText(id);C('Copied');setTimeout(()=>C(''),1200)}catch{C('Select '+id)}}}>{copied==='Copied'?<Check size={16}/>:<Copy size={16}/>}<code>{id}</code></button>
}
export function normalize(q,tasks){
 const query=q.trim().toLowerCase()
 return tasks?.find(t=>[t.id,t.codename].some(v=>v&&v.toLowerCase()===query))?.id||q
}
