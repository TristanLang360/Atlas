import React from 'react'
import {UserRound} from 'lucide-react'
import {IconRegistry,BankIcon} from './iconBank'
const brands=new Map()
const brand=tool=>brands.get(tool?.trim().toLowerCase().replace(/ (code|cli)$/,''))
export const inkFor=tool=>brand(tool)?.[1]||'#247159'
function modelFamily(model){
 const id=(model||'').toLowerCase().split('/').at(-1)
 if(/^gpt-|^o[134](?:-|$)|^chatgpt-/.test(id))return 'openai'
 if(/^claude-/.test(id))return 'claude'
 if(/^gemini-/.test(id))return 'gemini'
 if(/^deepseek[-_]/.test(id))return 'deepseek'
 if(/^qwen/.test(id))return 'qwen'
 if(/^mistral|^mixtral|^codestral/.test(id))return 'mistral'
 return ''
}
export function AgentIcon({tool,model,size=16,color=inkFor(tool),title}){
 const registry=React.useContext(IconRegistry),family=modelFamily(model)
 const entry=registry.harnesses?.[model?.trim().toLowerCase()]||registry.harnesses?.[family]||(!family?registry.harnesses?.[tool?.trim().toLowerCase()]:null)
 const branded=entry&&brands.has(entry.icon)?brands.get(entry.icon)[0]:null
 const name=title||model||tool||'Agent'
 if(entry&&!branded)return <BankIcon entry={entry} fallback={UserRound} size={size} color={color} aria-label={name} title={name}/>
 const src=branded||brand(family)?.[0]||brand(tool)?.[0]
 return src?<img className="agentIcon" alt={name} title={name} src={src} width={size} height={size}/>:<UserRound aria-label={name} size={size} color={color}/>
}
