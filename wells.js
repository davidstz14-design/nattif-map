'use strict'
window.Wells=(()=>{
 const key='beit-nattif:well-alerts:1',ranges=[30,60,100,150]
 let prefs={enabled:true,catalog:true,sound:true,radius:60}
 try{
  const data=JSON.parse(localStorage.getItem(key))
  for(const k of ['enabled','catalog','sound'])if(typeof data?.[k]==='boolean')prefs[k]=data[k]
  if(ranges.includes(data?.radius))prefs.radius=data.radius
 }catch{}
 // Several excavation records can share one reference point. Use the widest estimate.
 const sites=new Map()
 for(const p of items.filter(themes.cistern[2])){
  const id=p.x+','+p.y,prior=sites.get(id)
  if(!prior||prior.rad<p.rad)sites.set(id,p)
 }
 const personal=()=>J.pins.filter(p=>p.kind==='cistern')
 const uncertainty=p=>p.rad??p.accuracy??0
 const reference=p=>p.rad?'אזור מתועד · רדיוס משוער '+fmt(p.rad):Number.isFinite(p.accuracy)?'סימון אישי · דיוק בשמירה כ־'+fmt(p.accuracy):'סימון ידני · הדיוק לא ידוע'
 const validFix=()=>!document.hidden&&usable()
 let audio=null
 function arm(force=false){
  if(document.hidden||!prefs.sound||(!force&&!prefs.enabled))return
  try{
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!Audio)return
   if(!audio||audio.state==='closed')audio=new Audio()
   if(audio.state!=='running')audio.resume().catch(()=>{})
   // Start a silent source in the same gesture that starts location on mobile.
   const prime=audio.createBufferSource()
   prime.buffer=audio.createBuffer(1,1,audio.sampleRate)
   prime.connect(audio.destination);prime.start()
  }catch{}
 }
 function signal(test){
  try{navigator.vibrate?.([220,120,220])}catch{}
  if(!prefs.sound||!audio||(!test&&audio.state!=='running'))return
  try{
   const now=audio.currentTime
   for(const delay of [0,.32]){
    const tone=audio.createOscillator(),gain=audio.createGain(),t=now+delay
    tone.frequency.value=850
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(.2,t+.018)
    gain.gain.linearRampToValueAtTime(0,t+.21)
    tone.connect(gain);gain.connect(audio.destination)
    tone.start(t);tone.stop(t+.22)
   }
  }catch{}
 }
 // A modal makes the rest of the DOM inert. Move the fixed alert into it
 // without closing an open form or taking focus from its current input.
 const banner=document.createElement('aside')
 banner.id='wellAlert';banner.hidden=true
 banner.innerHTML='<div><strong role="alert"></strong><span></span><small></small></div>'+btn('wellAck','הבנתי')
 function place(){
  const host=document.querySelector('dialog[open]')||document.body
  if(banner.parentNode!==host)host.append(banner)
 }
 const modals=new MutationObserver(place)
 for(const d of document.querySelectorAll('dialog'))modals.observe(d,{attributes:true,attributeFilter:['open']})
 place()
 let testing=false,timer,highlight=null
 const history=new Map()
 function dismiss(){
  clearTimeout(timer);banner.hidden=true;testing=false;highlight=null
 }
 function suspend(){
  if(testing||!live||!prefs.enabled)dismiss()
  else banner.hidden=true // Restore an unacknowledged warning only after a new, valid fix.
 }
 function write(node,value){if(node&&node.textContent!==value)node.textContent=value}
 function show(hit,n){
  const test=!hit
  if(test&&highlight&&!banner.hidden)return
  clearTimeout(timer);testing=test;highlight=hit?.p.id??null
  banner.classList.toggle('testing',test);banner.hidden=false
  write(banner.querySelector('strong'),test?'בדיקת התראה בלבד':'זהירות! בורות מים בסביבה')
  write(banner.querySelector('span'),test?'בדיקת תצוגה ורטט'+(prefs.sound?' וצליל':'')+' במכשיר תומך':'כ־'+fmt(hit.d)+' לסימון · '+hit.p.name+(n>1?' ועוד '+(n-1)+' בסביבה':''))
  write(banner.querySelector('small'),test?'הבדיקה אינה משתמשת במיקום שלך':reference(hit.p)+' · אין להתקרב לפתחים')
  if(test)timer=setTimeout(dismiss,6000)
 }
 function scan(){
  const all=personal()
  if(prefs.catalog)all.push(...sites.values())
  const active=[],now=Date.now()
  for(const p of all){
   const d=dist(fix,p),limit=prefs.radius+uncertainty(p)+fix.accuracy
   const last=history.get(p.id)
   if(last&&d>Math.max(last.limit,limit)+25)last.left=true
   if(d<=limit)active.push({p,d,limit,notify:!last||(last.left&&now-last.at>=90000)})
  }
  active.sort((a,b)=>a.d-b.d)
  const incoming=active.filter(a=>a.notify)
  if(incoming.length){
   for(const a of incoming)history.set(a.p.id,{at:now,left:false,limit:a.limit})
   show(incoming[0],active.length);signal(false)
  }else if(highlight!==null){
   const hit=active.find(a=>a.p.id===highlight)||active[0]
   if(hit)show(hit,active.length);else dismiss()
  }
  return active[0]
 }
 function update(){
  if(!live)history.clear()
  const ready=prefs.enabled&&validFix()
  if(!ready&&!testing)suspend()
  const near=ready?scan():null
  const phase=!prefs.enabled?'התראות כבויות':document.hidden?'מושהה ברקע':gpsText||(!live?'נדרש איתור GPS':outside?'מחוץ לטווח המפה':!fix?'מחפש מיקום…':geoAge()>=20?'מיקום ישן · ההתראות מושהות':!ready?'דיוק נמוך · ההתראות מושהות':'התראות פעילות')
  const summary=near?'בורות בסביבה · כ־'+fmt(near.d)+' לסימון':ready?'התראות בורות פעילות':prefs.enabled?'התראות בורות מושהות':'התראות בורות כבויות'
  const status=$('status')
  let indicator=$('wellStatus')
  if(live){
   if(!indicator){indicator=document.createElement('span');indicator.id='wellStatus';status.append(indicator)}
   write(indicator,summary);indicator.classList.toggle('near',!!near)
  }else indicator?.remove()
  write($('wellPhase'),phase)
  write($('wellInfo'),near?near.p.name+' · כ־'+fmt(near.d)+' לסימון · '+reference(near.p):ready?'דיוק מיקום משוער '+fmt(fix.accuracy):'נדרשת מדידה בת פחות מ־20 שניות עם דיוק של 40 מ׳ או טוב יותר.')
  write($('wellAudio'),!prefs.sound?'צליל כבוי':audio?.state==='running'?'צליל מוכן':'כדי לבדוק צליל במכשיר הזה, לחץ על בדיקת התראה')
  if($('wellStart'))$('wellStart').hidden=live&&prefs.enabled
 }
 function change(k,v){
  if(prefs[k]===v)return
  prefs[k]=v
  try{localStorage.setItem(key,JSON.stringify(prefs))}catch{toast('ההגדרות יחולו רק עד סגירת המפה')}
  if(k==='enabled'&&!v){history.clear();dismiss()}
  if(k==='catalog'&&!v)for(const p of sites.values())history.delete(p.id)
  if(prefs.enabled&&(k==='enabled'||k==='sound'))arm()
  update();draw()
 }
 function settings(){
  const pins=personal()
  const option=(k,t)=>'<label class="opt">'+t+'<input type="checkbox" data-well="'+k+'" '+(prefs[k]?'checked':'')+'></label>'
  panel('wells','התראות בורות מים',
   '<div class="wellState">'+svg('w')+'<div><b id="wellPhase"></b><span id="wellInfo"></span></div></div>'+
   btn('wellStart','הפעלת מיקום והתראות','gps','','primary')+
   (!live&&typeof autoWalk!=='undefined'&&autoWalk?'<p class="small">האיתור יפעיל גם הקלטת מסלול אוטומטית במכשיר. אפשר לשנות זאת בלשונית מסלול.</p>':'')+
   '<div class="wellOptions">'+option('enabled','התראה בזמן איתור')+
   option('catalog','גם אזורים מהקטלוג ('+sites.size+')')+option('sound','צליל התראה')+
   '<label for="wellRange">מרחק התראה</label><select id="wellRange">'+ranges.map(n=>'<option value="'+n+'" '+(prefs.radius===n?'selected':'')+'>'+n+' מטר</option>').join('')+'</select></div>'+
   '<div class="flex">'+btn('wellTest','בדיקת התראה')+btn('pin','סימון בור מרחוק','w','','primary')+'</div>'+
   '<small id="wellAudio"></small>'+
   '<div class="danger">ההתראות פועלות רק כשהמפה גלויה ובטווח של כ־2 ק״מ מבית נטיף. נעילה או מעבר לאפליקציה אחרת משהים התראות. צליל ורטט תלויים במכשיר ובהגדרותיו. אין להסתמך על התראה או להתקרב לפתחים.</div>'+
   '<p class="small">המעגל המקווקו סביב המיקום מציג את הטווח שבחרת. המרחק נמדד בקו ישר לסימון. לטווח שבחרת נוספים דיוק ה־GPS ורדיוס האזור המתועד או דיוק המיקום בעת השמירה, אם ידוע. ייתכנו בורות לא מסומנים. מסנני המפה אינם משנים את ההתראות.</p>'+
   '<h3>בורות שסימנתי · '+pins.length+'</h3>'+(pins.map(p=>row({...p,private:true})).join('')||'<p class="small">אפשר לגרור את המפה ולסמן בור ממקום בטוח. הסימון יישמר ביומן במכשיר הזה.</p>')+
   btn('survey','בורות ומאגרים בקטלוג','w','cistern'),true)
  $('wellRange').onchange=e=>change('radius',Number(e.target.value))
  for(const box of document.querySelectorAll('[data-well]'))box.onchange=()=>change(box.dataset.well,box.checked)
  update()
 }
 const pin=actions.pin
 Object.assign(actions,{
  pin(){
   pin()
   $('task').insertAdjacentHTML('beforeend','<div class="flex wellActions">'+btn('wellHere','סימון בור כאן','w')+btn('wellSettings','התראות בורות')+'</div>')
  },
  wellHere(){offerPin({x:X,y:Y},true)},
  wellSettings:settings,wellAck:dismiss,
  wellTest(){arm(true);show(null);signal(true);setTimeout(update,250)},
  wellStart(){change('enabled',true);locate()}
 })
 function input(){
  return '<label class="wellField"><input type="checkbox" id="isWell" '+(pending.on?'checked':'')+'><span><b>בור מים</b><small>סמן מרחוק, בלי להתקרב לפתח. '+(prefs.enabled?'התראה כשהמפה גלויה והאיתור פעיל.':'ההתראות כבויות בהגדרות.')+'</small></span></label>'
 }
 function fields(){
  return {kind:$('isWell')?.checked?'cistern':undefined,accuracy:pending.accuracy}
 }
 function paint(){
  if(!validFix()||!prefs.enabled||task||split||window.Gazelles?.active())return
  const {x,y}=pr(fix)
  c.save();c.setLineDash([5,5])
  dot(x,y,prefs.radius*Z,'','#ffffffcc',3)
  dot(x,y,prefs.radius*Z,'','#943910',1.7)
  c.restore()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else update()})
 window.addEventListener('pagehide',suspend)
 return {arm,update,onFix:update,paint,input,fields,chip:()=>'<button class="wellChip" data-a="wellSettings">'+svg('w')+'התראות בורות</button>'}
})()
