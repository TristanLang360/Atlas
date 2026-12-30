import React from 'react'
import {badges} from './graph'
const definitions={open:'Ready to start',waiting:'Finish prerequisites',active:'Assigned',unfinished:'Resume work',testing:'Awaiting tests',review:'Peer check',human_review:'Your decision',blocked:'Issue to resolve',done:'Accepted',dropped:'Cancelled',replaced:'Superseded',deferred:'Deferred'}
export function Key({hierarchy=false}){
return <div className="keyStrip" aria-label="Status key">{Object.entries(definitions).map(([k,meaning])=>{
const [Icon,color,label]=badges[k]
return <span key={k}><Icon size={17} style={{background:color}}/><b>{label}</b> {meaning}</span>})}{hierarchy&&<><span><i className="hierarchyKey mainKey"/><b>Main task</b></span><span><i className="hierarchyKey subKey"/><b>Subtask</b></span></>}</div>
}
