import React from 'react'
import {PanelsTopLeft,Network,ListFilter,History,SlidersHorizontal,Eye,Workflow,ScanSearch,MousePointer2,Mic,Brain,Database,FlaskConical,PackageCheck,ShieldCheck,Code2,Map,Car,Flag,Palette,AudioLines,BookOpen,ClipboardCheck,LifeBuoy,Layers,Terminal,UserRound,Cpu,Cloud,FolderOpen,GitBranch,Lightbulb,TriangleAlert,Check,OctagonMinus,Hourglass,Zap,Hammer,Users} from 'lucide-react'
export const IconRegistry=React.createContext({departments:{},harnesses:{}})
const glyphs={
 'overview':PanelsTopLeft,
 'whiteboard':Network,
 'tasks':ListFilter,
 'history':History,
 'settings':SlidersHorizontal,
 'perception':Eye,
 'task-engine':Workflow,
 'evaluation':ScanSearch,
 'pc-control':MousePointer2,
 'agents':Network,
 'voice':Mic,
 'intelligence':Brain,
 'memory':Database,
 'interface':PanelsTopLeft,
 'training':FlaskConical,
 'release':PackageCheck,
 'security':ShieldCheck,
 'engineering':Code2,
 'world':Map,
 'vehicles':Car,
 'direction':Flag,
 'art':Palette,
 'audio':AudioLines,
 'research':BookOpen,
 'testing':ClipboardCheck,
 'support':LifeBuoy,
 'generic':Layers,
 'terminal':Terminal,
 'identity':UserRound,
 'model':Cpu,
 'cloud':Cloud,
 'files':FolderOpen,
 'dependencies':GitBranch,
 'proposal':Lightbulb,
 'warning':TriangleAlert,
 'complete':Check,
 'blocked':OctagonMinus,
 'waiting':Hourglass,
 'active':Zap,
 'build':Hammer,
 'collaboration':Users
}
export function BankIcon({entry,fallback:Fallback=Layers,size=17,...props}){
 if(entry?.image)return <img className="agentIcon" src={entry.image} width={size} height={size} alt="" {...props}/>
 const Mark=glyphs[entry?.icon]||Fallback
 return <Mark size={size} {...props}/>
}
export function DepartmentMark({name,fallback,size}){
 const registry=React.useContext(IconRegistry)
 return <BankIcon entry={registry.departments?.[name]} fallback={fallback} size={size}/>
}
