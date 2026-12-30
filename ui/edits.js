// User drawings are private to the WebView profile. Only explicit agent changes
// enter the shared production ledger. Persist differences against generated art.
const key=name=>'atlas.layout.v2.'+name
const skip=new Set(['version','versionNonce','updated','seed','id','index','locked'])
export function loadEdits(name,base){
 const d=JSON.parse(localStorage.getItem(key(name))||'{}')
 const elements=base.filter(e=>!d.removed?.includes(e.id)).map(e=>({...e,...d.patch?.[e.id]}))
 for(const e of d.extra||[])elements.push({...e,index:null})
 return {name,base,elements}
}
export function saveEdits(layout,api){
 const basis=new Map(layout.base.map(e=>[e.id,e])),seen=new Set(),patch={},extra=[]
 for(const e of api.getSceneElements()){
  if(e.isDeleted)continue
  seen.add(e.id)
  const b=basis.get(e.id)
  if(!b){extra.push(e);continue}
  const diff={}
  for(const k of Object.keys(e))if(!skip.has(k)&&JSON.stringify(b[k])!==JSON.stringify(e[k]))diff[k]=e[k]
  if(Object.keys(diff).length)patch[e.id]=diff
 }
 const removed=[...basis.keys()].filter(k=>!seen.has(k))
 const json=JSON.stringify({removed,patch,extra})
 if(localStorage.getItem(key(layout.name))!==json)localStorage.setItem(key(layout.name),json)
}
export function reposition(scene,layout){
 const live=new Map(layout.elements.map(e=>[e.id,e]))
 for(const t of scene.targets)if(t.group){
 const original=layout.base.find(e=>e.id===t.group+'-0')
 if(!original)continue
 const moved=live.get(original.id)
 if(!moved){t.w=-1;continue}
 t.x+=moved.x-original.x;t.y+=moved.y-original.y
 }
}
