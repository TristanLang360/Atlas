import React from 'react'
import {InlineField} from './InlineEdit'
import routing from '../routing.json'
import {isGame} from './project'
export function Advice({task,id,brief=false}){
 const suggestion=isGame&&routing[id]&&{...routing[id],...task}
 if(!suggestion)return null
 return <p><b>Suggested:</b> <InlineField task={task} field="agent"/> / <InlineField task={task} field="reasoning"/> reasoning{!brief&&<><br/><InlineField task={task} field="why"/> This is a planning recommendation. Actual ownership is recorded separately.</>}</p>
}
