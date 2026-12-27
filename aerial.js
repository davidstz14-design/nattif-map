'use strict'
// The only coordinates shared with the frame are published catalog anchors.
// Never use the camera, location fix, diary or private pin as the frame center.
const aerial = (() => {
 const modal=$('air'), stage=$('airStage'), range=$('years'), place=$('airPlace')
 const homeSite={id:0,x:0,y:0,name:'חורבת בית נטיף'}
 let site=homeSite, mode='now', level=11
 const years={now:[2026,20],past:[2005,9]}
 function url(which,embed=false,lock=false){
   const x=199546+Math.round(site.x), y=622724-Math.round(site.y)
   const params=new URLSearchParams({c:x+','+y,z:level,b:2,sb:years[which][1]})
   if(embed) for(const key of ['bb','zb','rb','in'])params.set(key,key==='in'||!lock?'1':'0')
   return 'https://www.govmap.gov.il/?'+params
 }
 function wipe(){
   stage.style.setProperty('--cut',range.value+'%')
   range.setAttribute('aria-valuetext','תצלום 2005 מוצג על '+range.value+' אחוזים מהרוחב')
 }
 function refresh(){
   const both=mode==='both'
   stage.replaceChildren()
   stage.classList.toggle('offline',!navigator.onLine)
   stage.classList.toggle('locked',both)
   $('airCompare').hidden=!both
   $('yearLinks').innerHTML=(both?['past','now']:[mode]).map(k=>link(years[k][0]+' ↗',url(k))).join(' ')
   for(const b of $$('#air [data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
   $('airHint').textContent=both?'גרור להשוואה. ייתכנו הבדלי יישור. אם חסר צילום, לחץ על השנה עם החץ.':'אפשר להזיז ולהגדיל בתצלום. מעבר שנה יחזיר לאתר הנבחר.'
   if(!navigator.onLine){
     stage.innerHTML='<div class="airEmpty"><b>אין חיבור לרשת</b><span>אפשר להמשיך עם השבילים, הלוויין והמפות ההיסטוריות ששמרת במכשיר.</span>'+btn('localAir','לוויין ושבילים','layers')+'</div>'
     $('airCompare').hidden=true
     return
   }
   wipe()
   for(const k of (both?['now','past']:[mode])){
     const frame=document.createElement('iframe')
     frame.title='תצלום אוויר של '+site.name+' · '+years[k][0]
     frame.allow="geolocation 'none'; camera 'none'; microphone 'none'"
     frame.referrerPolicy='no-referrer'
     frame.className=k
     if(both){frame.inert=true;frame.tabIndex=-1}
     frame.src=url(k,true,both)
     stage.append(frame)
   }
   if(both)stage.insertAdjacentHTML('beforeend','<div class="curtain"></div>')
 }
 function open(id){
   site=surveyAnchor(id)||homeSite
   level=site.cat==='q'?13:site.shape?12:11;mode='now'
   $('airZoom').value=String(level)
   const main=[0,1,9,14,15,17,23,29,39,85,126]
   place.innerHTML=[...new Set([site.id,...main,...survey26.map(s=>s.id),...items.map(p=>p.id)])].map(i=>{
     const p=surveyAnchor(i)||homeSite
     return '<option value="'+i+'">'+esc(p.name)+(p.code?' · '+esc(p.code):'')+'</option>'
   }).join('')
   place.value=String(site.id)
   range.value='50'
   modal.showModal()
   refresh()
 }
 range.oninput=wipe
 place.onchange=()=>{site=surveyAnchor(place.value)||homeSite;refresh()}
 $('airZoom').onchange=e=>{level=+e.target.value;refresh()}
 for(const b of $$('#air [data-mode]'))b.onclick=()=>{if(mode!==b.dataset.mode){mode=b.dataset.mode;refresh()}}
 $('airTone').onchange=e=>stage.classList.toggle('tone',e.target.checked)
 $('airClose').onclick=()=>modal.close()
 modal.onclose=()=>stage.replaceChildren()
 window.addEventListener('online',()=>{if(modal.open&&stage.querySelector('.airEmpty'))refresh()})
 return {open}
})()

// Small, local contrast correction on the original mosaic, before scaling.
// A separable low-pass filter provides the unsharp mask. No synthesized texture.
let satBoost=true, satTrails=true, enhanced=null
const trailLines=['track','path'].map(k=>new Path2D(LAND.paths[k]))
function enhancedSource(source){
 if(enhanced)return enhanced
 const {width:w,height:h}=source, out=document.createElement('canvas')
 out.width=w;out.height=h
 const ctx=out.getContext('2d')
 ctx.drawImage(source,0,0)
 const pixels=ctx.getImageData(0,0,w,h), data=pixels.data
 const lum=new Float32Array(w*h),tmp=new Float32Array(w*h)
 for(let i=0;i<lum.length;i++)lum[i]=.299*data[4*i]+.587*data[4*i+1]+.114*data[4*i+2]
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=j*w+i
   tmp[p]=(lum[i?p-1:p]+2*lum[p]+lum[i<w-1?p+1:p])/4
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=j*w+i,v=lum[p],base=(tmp[j?p-w:p]+2*tmp[p]+tmp[j<h-1?p+w:p])/4
   const lift=clamp(.8*(v-base),-15,15)+.13*(v-112)+2
   for(let k=p*4;k<p*4+3;k++)data[k]+=lift+.09*(data[k]-v)
 }
 ctx.putImageData(pixels,0,0)
 enhanced=out
 return out
}
function paintSatellite(original=false){
 if(!basis)return
 c.save()
 c.transform(...LAND.grid)
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
 c.drawImage(!original&&satBoost?enhancedSource(basis):basis,0,0)
 c.restore()
 if(!satTrails||!opts.paths||original||split&&second===-1)return
 c.save()
 trailLines.forEach((path,i)=>{
   if(i&&Z<.17)return
   c.setLineDash([]);c.lineWidth=(i?2.7:3.8)/Z;c.strokeStyle='#082722c9';c.stroke(path)
   c.setLineDash((i?[2,4]:[7,4]).map(v=>v/Z))
   c.lineWidth=(i?1.5:2.1)/Z;c.strokeStyle=i?'#fffced':'#ffda7b';c.stroke(path)
 })
 if(opts.cover&&opts.survey)drawSurvey26(c,Z)
 c.restore()
}
function aerialControls(){
 return '<section class="airCard"><small>GovMap  ·  בחיבור לרשת</small><h3>תצלומי אוויר של בית נטיף</h3><p>השווה בין 2005 ל־2026 או בחר אתר מתוך הקטלוג.</p>'+btn('air','פתיחת תצלום אוויר','photo')+'<small>נשלח רק מרכז האתר הציבורי שבחרת. המיקום שלך והיומן נשארים במכשיר.</small></section>'+
 '<h3>מפות במכשיר</h3>'
}
function satControls(){
 return '<section class="localOptions"><h3>תצוגת לוויין ושבילים</h3>'+
 '<label class="opt">חידוד וניגודיות<input type="checkbox" id="boost" '+(satBoost?'checked':'')+'></label>'+
 '<label class="opt">שבילים על הלוויין<input type="checkbox" id="trails" '+(satTrails&&opts.paths?'checked':'')+'></label>'+
 '<p class="small">צהוב מקווקו מסמן דרכי עפר, לבן מקווקו מסמן שבילים. סגול מסמן תוואים משוערים מפענוח 2026. הרזולוציה המקורית כ־10 מ׳ לפיקסל. החידוד לא חושף פתחים קטנים.</p>'+
 '<div class="flex">'+btn('localAir','הצג לוויין','layers')+btn('rawSplit','מול המקור','drag')+'</div></section>'+
 '<h3>השוואה בגרירה</h3><div class="flex">'+btn('history','המנדט מול הלוויין','drag',2)+btn('history','סקר PEF מול הלוויין','drag',3)+'</div>'
}
function bindSatControls(){
 $('boost').onchange=e=>{satBoost=e.target.checked;draw()}
 $('trails').onchange=e=>{satTrails=e.target.checked;if(satTrails){opts.paths=true;document.querySelector("[data-option=paths]").checked=true}draw()}
}
Object.assign(actions,{
 air(id){aerial.open(id)},
 localAir(){if($('air').open)$('air').close();closePanel();changeLayer(1)},
 history(l){closePanel();changeLayer(+l,true,1)},
 rawSplit(){satBoost=true;closePanel();changeLayer(1,true,-1)},
 endSplit(){setSplit(0)}
})
