export function variation(key){
 let seed=71
 for(const c of key)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function stroke(key,w,h){
 const rand=variation(key)
 const rise=(rand()>.5?1:-1)*Math.min(16,w*.085)*(0.47+.52*rand())
 const p=.22+rand()*.14,q=.58+rand()*.18
 const mid=w*(.34+.25*rand())
 return [[0,0],[w*p,h*p+rise],[w*q,h*q+rise*(rand()>.52?-.95:.85)],[w,h]]
}
export function fitNote(x,y,width,height,box){
 return {x:Math.max(10,Math.min(box.clientWidth-width-10,x)),y:Math.max(10,Math.min(box.clientHeight-height-10,y))}
}
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const dist=([x,y],[u,v])=>Math.hypot(u-x,v-y)
const toward=([x,y],[a,b],n)=>{
 const k=n/Math.max(.001,Math.hypot(a-x,b-y))
 return [x+(a-x)*k,y+(b-y)*k]
}
const rect=b=>[b.offsetLeft,b.offsetTop,b.offsetLeft+b.offsetWidth,b.offsetTop+b.offsetHeight]
function crosses([x,y],[u,v],[l,t,r,b]){
 if(x===u)return x>l-3&&x<r+3&&Math.max(y,v)>t-3&&Math.min(y,v)<b+3
 return y>t-3&&y<b+3&&Math.max(x,u)>l-3&&Math.min(x,u)<r+3
}
// Route over free gutters. Longer routes win when a short path crosses a sheet.
export function arrow(t,s,b,key,others=[],scene){
 const z=s.zoom.value,W=s.width,H=s.height,rand=variation(key)
 const left=(t.x+s.scrollX)*z,top=(t.y+s.scrollY)*z
 const [l,u,r,d]=rect(b), obstacles=[rect(b),...others.map(rect)]
 const box=(x,y)=>[clamp(x,5,W-5),clamp(y,5,H-5)]
 const start=box(left+t.w*z*.52,top+t.h*z*.52)
 if(t.w===470){
   obstacles.push([left,top+4*z,left+280*z,top+28*z],
     [left+318*z,top+3*z,left+465*z,top+28*z],
     [left,top+44*z,left+430*z,top+(t.h-40)*z])
 }
 const noInk=[],aisles=new Set()
 for(const row of scene?.targets||[]){
   if(row===t||row.w<=0)continue
   const x=(row.x+s.scrollX)*z,y=(row.y+s.scrollY)*z
   if(x+(row.w-1)*z<0||x>W||y+row.h*z<0||y>H)continue
   noInk.push([x,y,x+row.w*z,y+(row.h-31)*z])
   if(t.w===470&&x>Math.min(left,l)&&x<Math.max(left,r))aisles.add(Math.round(y-14*z))
 }
 for(const note of scene?.notes||[]){
    const x=(note.x+s.scrollX)*z,y=(note.y+s.scrollY)*z
    if(x+420*z>0&&x<W&&y+((note.height||139)+17)*z>0&&y<H)noInk.push([x,y-10*z,x+420*z,y+((note.height||139)+8)*z])
 }
 if(scene?.anchors&&t.w===470){
   for(const ax of Object.values(scene.anchors)){
     const x=(ax+s.scrollX)*z,y=s.scrollY*z
     if(x+465*z>0&&x<W)noInk.push([x,y,x+465*z,y+156*z])
   }
 }
 const timeline=t.w===470
 // The open strip between team and title. Bias toward the word ending,
 // keeping a margin at both sides so the pen starts alongside the lettering.
 const yGap=top+36*z
 const word=Math.min(448,t.titleWidth||320),label=Math.min(word,t.labelEnd||232)
 const srcRight=[left+(word*.74+label*.26)*z,yGap]
 const srcLeft=[left+Math.min(word*.3,108)*z,yGap]
 const sources=timeline?[srcRight,srcLeft].filter(([x,y])=>x>4&&x<W-4&&y>5&&y<H-5):[box(left-7,top+t.h*z*.5),box(left+t.w*z+7,top+t.h*z*.5),box(start[0],top-8),box(start[0],top+t.h*z+8)]
 if(timeline&&others.some(ob=>{const [x,y,w,h]=rect(ob);return x<=l&&y<=u&&w>=r&&h>=d}))return ''
 let best=Infinity,points
 const axis=rand(),bend=rand()
 for(const [x,y] of sources){
  for(const flip of [0,1]){
    const min=flip?l:u,max=flip?r:d
    const pad=Math.min(20,(max-min)/4)
    const base=clamp((flip?x:y)+(axis-.5)*112,min+pad,max-pad)
    for(const edge of flip?[u-7,d+7]:[l-7,r+7]){
      if(edge<14||edge>(flip?H:W)-14)continue
      for(const k of [base,clamp(flip?x:y,min+pad,max-pad),min+pad,max-pad,clamp((flip?x:y)+(axis>.5?1:-1)*62,min+pad,max-pad)]){
       const [a,b]=flip?[y,x]:[x,y],side=edge< (flip?u:l)?-1:1
       const gap=side*(a-edge)
       const elbow=gap>47?edge+(a-edge)*(.31+bend*.38):edge+side*26
       if(elbow<4||elbow>(flip?H:W)-4)continue
       const probes=[[[a,b],[elbow,b],[elbow,k],[edge,k]],[[a,b],[a,k],[edge,k]]]
       if(!flip&&timeline&&gap>28){
         const lane=left+(a===srcRight[0]?496:-26)*z
         if(lane>3&&lane<W-3&&lane>Math.min(a,edge)&&lane<Math.max(a,edge))
           {probes.push([[a,b],[lane,b],[lane,k],[edge,k]])
            if(gap>450*z)for(const h of aisles)if(h>min+pad&&h<max-pad&&Math.abs(h-b)<170*z)probes.push([[a,b],[lane,b],[lane,h],[edge,h]])}
       }
       if(gap<12||obstacles.length>1)for(const ob of obstacles.slice(0,others.length+1)){
        for(const rail of flip?[ob[0]-16,ob[2]+16]:[ob[1]-16,ob[3]+16]){
         if(rail>=5&&rail<=(flip?W:H)-5)probes.push([[a,b],[a,rail],[elbow,rail],[elbow,k],[edge,k]])
        }
       }
       for(const route of probes){
        const p=flip?route.map(([a,b])=>[b,a]):route
        let score=Math.abs(route.at(-1)[1]-base)*.52+(p.length-3)*6
        if(t.w===470){
          const toRight=(l+r)/2>(srcLeft[0]+srcRight[0])/2
          if(x!==(toRight?srcRight[0]:srcLeft[0]))score+=70
          if((x===srcLeft[0]&&p[1][0]>x)||(x===srcRight[0]&&p[1][0]<x))score+=240
        }
        let length=0
        for(let i=1;i<p.length;i++){
         const seg=dist(p[i],p[i-1]);length+=seg
         if(seg<1)continue
         if(flip===0&&i===p.length-1&&gap<0)score+=350
         for(const ob of obstacles)if(crosses(p[i-1],p[i],ob))score+=10000
         for(const ob of noInk)if(crosses(p[i-1],p[i],ob))score+=10000
        }
        if(length<48||dist(p[0],p.at(-1))<36)score+=250
        if(dist(p.at(-1),p.at(-2))<18)score+=125
        if(gap>65&&Math.abs(b-k)>22&&route.length===4)score-=9
        score+=length
        if(score<best){best=score;points=p}
       }
      }
    }
  }
 }
 if(timeline&&points&&best>=10000){
   // Prefer a clear route. Where the board is packed, bridge the intervening row.
   // Never terminate at an edge covered by another sheet.
   const src=(l+r)/2>start[0]?srcRight:srcLeft
   const blocked=([a,b])=>others.some(other=>{const [x,y,r,d]=rect(other);return a>=x-6&&a<=r+6&&b>=y-6&&b<=d+6})
   const land=[]
   for(const f of [.5,.25,.75,.08,.92])land.push([l-8,u+(d-u)*f],[r+8,u+(d-u)*f],[l+(r-l)*f,u-8],[l+(r-l)*f,d+8])
   const end=land.filter(p=>p[0]>8&&p[0]<W-8&&p[1]>8&&p[1]<H-8&&!blocked(p)).sort((a,b)=>dist(a,src)-dist(b,src))[0]
   if(!end||blocked(src)||src[0]>=l&&src[0]<=r&&src[1]>=u&&src[1]<=d)return ''
   const mid=toward(src,end,dist(src,end)/2),span=Math.min(22,dist(src,end)*.19)
   const before=toward(mid,src,span),after=toward(mid,end,span)
   const tip=n=>toward(end,src,n)
   const a=Math.atan2(end[1]-src[1],end[0]-src[0])
   const normal=(p,v)=>[p[0]-Math.sin(a)*v,p[1]+Math.cos(a)*v]
   return 'M'+src+' L'+before+' Q'+normal(mid,mid[1]>H/2?-span:span)+' '+after+' L'+end+' M'+normal(tip(12),6)+' L'+end+' L'+normal(tip(12),-6)+' Z'
 }
 if(!points)return ''
 const p=points.filter((a,i)=>!i||dist(a,points[i-1])>1)
 if(p.length<2)return ''
 const radius=6+bend*19
 let path='M'+p[0]
 if(timeline&&p[1][1]===p[0][1]){const [x,y]=p[0],n=Math.sign(p[1][0]-x)*Math.min(48,dist(p[0],p[1])*.4);path+=' Q'+[x+n*.43,y-2*z]+' '+[x+n,y]}
 for(let i=1;i<p.length-1;i++){
   const a=p[i-1],b=p[i],c=p[i+1]
   const k=Math.min(radius,dist(a,b)*.48,dist(b,c)*.48)
   path+=' L'+toward(b,a,k)+' Q'+b+' '+toward(b,c,k)
 }
 const end=p.at(-1),tail=p.at(-2),ang=Math.atan2(end[1]-tail[1],end[0]-tail[0])
 const tip=(v,n)=>[end[0]-n*Math.cos(ang+v),end[1]-n*Math.sin(ang+v)]
 return path+' L'+end+' M'+tip(.48,15)+' Q'+tip(.04,14)+' '+tip(-.51,14)+' Q'+tip(-.3,6)+' '+end+' Z'
}
