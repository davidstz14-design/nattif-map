/* Relative, exploratory indices for Beit Nattif. No fitted rates or telemetry.
 * Coordinates in local ITM metres. Data provenance and licences in README.
 * Time inputs are wall-clock minutes in Israel, irrespective of device zone. */
window.GazelleModel=(()=>{
 'use strict'
 const clip=x=>Math.min(1,Math.max(x,0)), rad=Math.PI/180
 const solar=new Map(), tz=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',hourCycle:'h23',hour:'2-digit'})
 function sun(date){
   if(solar.has(date))return solar.get(date)
   const ms=Date.parse(date+'T12:00:00Z')
   if(!Number.isFinite(ms))throw new RangeError('Invalid date')
   const yr=new Date(ms).getUTCFullYear(),jan=Date.UTC(yr,0,1)
   // NOAA fractional-year approximation at the study centre. No horizon correction.
   const phase=(ms-jan-43200000)/(Date.UTC(yr+1,0,1)-jan)
   const a=phase*2*Math.PI, {cos,sin,tan,acos}=Math
   const equation=229.18*(.000075+.001868*cos(a)-.032077*sin(a)-.014615*cos(2*a)-.040849*sin(2*a))
   const decl=.006918-.399912*cos(a)+.070257*sin(a)-.006758*cos(2*a)+.000907*sin(2*a)-.002697*cos(3*a)+.00148*sin(3*a)
   const lat=31.69686*rad
   const half=4*acos(cos(90.833*rad)/(cos(lat)*cos(decl))-tan(lat)*tan(decl))/rad
   const noon=720-4*34.99443-equation+(Number(tz.format(ms))-12)*60
   const s={rise:Math.round(noon-half),set:Math.round(noon+half),phase,noon}
   if(solar.size>4096)solar.clear()
   solar.set(date,s)
   return s
 }

 // COVER26's local polygon encoding (as in Terra). Rasterize only once.
 function rings(data){
   const s=atob(data), p=new Path2D()
   let x=0,y=0,start=true,i=0
   const read=()=>s.charCodeAt(i++),int16=()=>((read()|read()<<8)<<16)>>16
   while(i<s.length){
     const k=read()
     if(k===254){p.closePath();start=true;continue}
     if(k===255){x=int16();y=int16()}else{x+=k-126;y+=read()-126}
     if(start){p.moveTo(x,y);start=false}else p.lineTo(x,y)
   }
   return p
 }
 function masks(){
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=400
   const g=canvas.getContext('2d',{willReadFrequently:true})
   g.setTransform(.1,0,0,.1,200,200)
   g.lineCap=g.lineJoin='round'
   function sample(paint){
     g.clearRect(-2000,-2000,4000,4000)
     paint()
     const d=g.getImageData(0,0,400,400).data,r=new Float64Array(1600)
     for(let y=0;y<400;y++)for(let x=0;x<400;x++)r[40*Math.floor(y/10)+Math.floor(x/10)]+=d[4*(400*y+x)+3]
     return r.map(v=>v/25500)
   }
   const cover=k=>sample(()=>g.fill(rings(COVER26[k]),'evenodd'))
   const urban=sample(()=>{for(const k of ['urban','houses'])g.fill(new Path2D(LAND.paths[k]))})
   const road=sample(()=>{
     for(const [k,w] of [['road',180],['street',80]]){
       g.lineWidth=w
       g.stroke(new Path2D(LAND.paths[k]))
     }
   })
   return {grass:cover('grass'),leaf:cover('leaf'),thick:cover('thick'),earth:cover('earth'),urban,road}
 }

 // Approximate viewshed from each cell centre, using terrain alone. Each
 // 25 m step can block the next target. Vegetation is a separate modifier.
 const rays=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)])
 function sight(x,y){
   const z=Terra.altitude(x,y)+1.6
   let visible=0
   for(const [dx,dy] of rays){
     let horizon=-Infinity
     for(let d=25;d<=300;d+=25){
       const dz=Terra.altitude(x+dx*d,y+dy*d)-z
       if(d>=100&&(dz+.8)/d>=horizon)visible++
       horizon=Math.max(horizon,dz/d)
     }
   }
   return visible/(9*rays.length)
 }

 let cells
 function grid(){
   if(cells)return cells
   const m=masks(),z=Terra.altitude
   cells=Array.from({length:1600},(_,id)=>{
     const x=(id%40)*100-1950,y=Math.floor(id/40)*100-1950
     const slope=Math.atan(Math.hypot(z(x+50,y)-z(x-50,y),z(x,y+50)-z(x,y-50))/100)/rad
     const urban=m.urban[id],road=m.road[id],dense=m.thick[id]
     const grass=clip(m.grass[id]-m.leaf[id]),visibility=sight(x,y)
     // Assumptions, not measured biological effects. NDVI classes are nested.
     const open=clip(grass+.55*clip(m.leaf[id]-dense)+.12*dense)
     const habitat=clip((.36+.49*open+.15*clip(1-slope/30))*
       (1-.95*urban)*(1-.5*road)*(1-.7*m.earth[id]))
     const view=clip((.18+.82*visibility)*(1-.55*dense)*(1-.6*urban))
     return {id,x,y,slope,urban,road,grass,dense,visibility,habitat,view}
   })
   return cells
 }
 function cell(p){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x< -2000||p.y< -2000||p.x>=2000||p.y>=2000)return null
   return grid()[Math.floor((p.x+2000)/100)+40*Math.floor((p.y+2000)/100)]
 }

 // Index one snapshot of the log. Callers replacing observations in place
 // (same array, same length) should call invalidate() after editing.
 let cached=null
 function invalidate(){cached=null}
 function local(visits,id){
   if(!visits?.length)return []
   if(cached?.source!==visits||cached.length!==visits.length){
     const byCell=new Map()
     for(const v of visits){
       if(v.kind!=='seen'&&v.kind!=='none')continue
       const c=cell(v)
       if(!c||!Number.isFinite(v.minutes)||!Number.isFinite(Date.parse(v.date+'T12:00:00Z')))continue
       if(!byCell.has(c.id))byCell.set(c.id,[])
       byCell.get(c.id).push(v)
     }
     cached={source:visits,length:visits.length,byCell}
   }
   return cached.byCell.get(id)||[]
 }
 function score(c,date,minutes,visits){
   const s=sun(date),{habitat,view}=c
   const morning=minutes-s.rise,evening=s.set-minutes
   const peak=v=>Math.exp(-.5*((v-55)/90)**2)
   const light=clip((Math.min(morning,evening)+30)/60)
   const activity=clip(.08+light*(.32+.59*peak(morning)+.48*peak(evening)))
   const prior=habitat*(.34+.66*view)*activity
   let n=0,hits=0
   for(const v of local(visits,c.id)){
     const other=sun(v.date),season=Math.abs(s.phase-other.phase)
     if(Math.min(season,1-season)*365.25>90)continue
     const dt=Math.abs(minutes-s.noon-(v.minutes-other.noon))
     if(Math.min(dt,1440-dt)>90)continue
     n++
     if(v.kind==='seen')hits++
   }
   // Shrink the encounter fraction towards a heuristic prior of weight 6.
   // Deliberately report a relative index, not a calibrated probability.
   const value=clip((6*prior+hits)/(6+n))
   const reasons=[
     morning<0||evening<0?'מחוץ לשעות האור':morning<=150?'קרוב לזריחה':evening<=150?'קרוב לשקיעה':'אמצע היום',
     c.urban>.3?'בינוי נרחב':c.road>.3?'קרבה לכביש':c.dense>.5?'כיסוי צמחי צפוף':c.grass>.38?'צמחייה פתוחה משוערת':'כיסוי קרקע מעורב',
     c.visibility>.62?'שדה ראייה טופוגרפי רחב':c.visibility<.35?'התבליט מגביל ראייה':'שדה ראייה טופוגרפי חלקי'
   ]
   if(n)reasons.push('צבי נצפה ב־'+hits+' מתוך '+n+' ביקורים דומים')
   return {value,activity,habitat,view,n,hits,reasons}
 }
 return {grid,cell,sun,score,invalidate}
})()
