import {useEffect,useRef} from 'react'
import {isGame} from './project'
import {codename} from './refs'
import checks from '../checks.json'
import routing from '../routing.json'
import './editRecord.css'

export const fields={
 title:['Title',160],description:['Description',2048],next:['Next action',2048],
 blocker:['Blocker',2048],technology:['Technology',2048],codename:['Codename',60],
 test:['How to test',2048],pass:['Pass when',2048],agent:['Suggested agent',50],
 reasoning:['Reasoning level',32],why:['Assignment guidance',1024]
}
export function values(t){
 if(t.id.startsWith('NOTE-'))return {title:t.title??'',description:t.description??''}
 const guide=isGame&&checks[t.id],suggestion=isGame&&routing[t.id]
 return {
  title:t.title??'',codename:t.codename??(isGame?codename(t.id):''),description:t.description??'',
  blocker:t.blocker??'',next:t.next??'',technology:t.technology??'',
  test:t.test??guide?.test??'',pass:t.pass??guide?.pass??'',
  agent:t.agent??suggestion?.agent??'',reasoning:t.reasoning??suggestion?.reasoning??'',why:t.why??suggestion?.why??''
 }
}

export function useTaskClick(open){
 return t=>({
  title:'Open task · Right-click to edit',
  onClick:e=>{
   if(e.target.closest('[data-inline-edit],[data-field-menu]'))return
   open(t.id)
  },
  onContextMenu:e=>{
   if(e.target.closest('[data-field-menu],[data-inline-edit]'))return
   e.preventDefault();e.stopPropagation()
   if(!e.target.closest('[data-field]'))e.currentTarget.querySelector('[data-field="title"]')?.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:e.clientX,clientY:e.clientY}))
  },
  onKeyDown:e=>{
   if(e.target.closest('[data-inline-edit],[data-field-menu]'))return
   if(e.key==='F2'){e.preventDefault();e.currentTarget.querySelector('[data-field="title"]')?.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'F2'}))}
   if(e.key==='Enter'&&e.target===e.currentTarget){e.preventDefault();open(t.id)}
  }
 })
}
