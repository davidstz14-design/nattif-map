'use strict'
let watch=null,seq=0,gpsText='',outside=false,freshen=0,first=true,pending=null,wakeLock=null,tab='pins'
function localPosition(lat,lon){
 const a=lat-31.69686,b=lon-34.99443
 if(!Number.isFinite(a+b)||Math.max(Math.abs(a),Math.abs(b))>.03)return null
 const terms=[1,a,b,a*a,a*b,b*b,a**3,a*a*b,a*b*b,b**3],p={x:0,y:0}
 terms.forEach((v,i)=>{p.x+=v*LAND.itm[i][0];p.y+=v*LAND.itm[i][1]})
 return Math.hypot(p.x,p.y)<=2050?p:null
}
const geoAge=()=>fix?Math.max(0,(Date.now()-fix.time)/1000):Infinity
const clock=ms=>{let n=Math.floor(ms/1000);return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>('0'+x).slice(-2)).join(':')}
const dateStr=t=>new Date(t).toLocaleDateString('he-IL')
function paintGPS(){
 const {x,y}=pr(fix),stale=geoAge()>=30,color=stale?'#626e7c':'#085ff1'
 c.save();if(stale)c.setLineDash([5,5]);dot(x,y,Math.min(10000,Math.max(5,fix.accuracy*Z)),color+'2a',color,1.7);c.setLineDash([])
 if(!stale&&Number.isFinite(fix.heading)&&fix.speed>.6){c.save();c.translate(x,y);c.rotate(fix.heading*Math.PI/180);c.fillStyle='#0365ecab';c.beginPath();c.moveTo(0,0);c.arc(0,0,38,-2.14,-1.0016);c.closePath();c.fill();c.restore()}
 c.shadowColor='#062e6870';c.shadowBlur=8;dot(x,y,12,'white');c.shadowBlur=0;dot(x,y,9,color);c.restore()
}
function gpsPanel(){
 const st=$('status'),age=geoAge(),old=age>=30
 $('gps').innerHTML=svg('gps')+(!live?'המיקום שלי':follow&&fix?'במעקב':fix?'מרכז עליי':'איתור מחדש')
 $('gps').classList.toggle('on',follow&&!!fix);$('stop').hidden=!live
 st.textContent=live?gpsText||(outside?'מחוץ לטווח המפה':!fix?'מחפש מיקום…':old?'מיקום ישן · '+Math.floor(age)+' שנ׳':(fix.accuracy>40?'דיוק נמוך':'דיוק משוער')+' · '+Math.ceil(fix.accuracy)+' מ׳'):gpsText
 st.classList.toggle('alert',!!gpsText||outside||!!fix&&(old||fix.accuracy>40))
}
function release(){seq++;if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null}
function stopGPS(reason=''){
 release();live=follow=outside=false;fix=null;gpsText=reason;pauseTrack();gpsPanel();draw()
}
function observe(){
 release();let id=seq;freshen=Date.now();gpsText=''
 try{
 watch=navigator.geolocation.watchPosition(pos=>{
  if(id!==seq||!live||pos.timestamp<(fix?.time||0))return
  let {latitude,longitude,accuracy,heading,speed}=pos.coords,p=localPosition(latitude,longitude)
  if(!Number.isFinite(accuracy)||!Number.isFinite(pos.timestamp))return
  freshen=Date.now();outside=!p;gpsText=''
  fix=p?{...p,accuracy,heading,speed,time:pos.timestamp}:null
  if(fix&&geoAge()<30){
   if(follow){focus(fix,first?Math.max(Z,Math.min(W,H)/clamp(5*accuracy,270,800)):Z,'gps');first=false}
   if(J.active&&!J.active.paused&&!J.sample(fix)&&J.error){toast(J.error);pauseTrack()}
  }else J.gap()
  gpsPanel();tick();draw()
 },e=>{
   if(id!==seq)return
   if(e.code===1){stopGPS('אין הרשאה למיקום. אפשר גישה ב־Safari ונסה שוב.');return}
   gpsText='אין עדכון מיקום. מחפש מחדש…';J.gap();if(geoAge()>=30)fix=null;gpsPanel();draw()
 },{enableHighAccuracy:true,maximumAge:0,timeout:16000})
 }catch{stopGPS('בדוק את הרשאת המיקום בדפדפן.')}
}
function locate(){
 if(!window.isSecureContext||!navigator.geolocation){stopGPS('יש לפתוח את האתר בכתובת HTTPS בדפדפן.');return}
 closePanel();endTask();follow=first=live=true;type='gps'
 if(geoAge()<30){focus(fix,Math.max(Z,Math.min(W,H)/330),'gps');first=false}else observe()
 gpsPanel()
}
async function keepScreen(){
 if(!navigator.wakeLock||document.hidden||!J.active||J.active.paused||wakeLock)return
 try{let lock=await navigator.wakeLock.request('screen')
 if(!J.active||J.active.paused){lock.release();return}
 wakeLock=lock;lock.onrelease=()=>{if(wakeLock===lock)wakeLock=null}}catch{}
}
function dark(){if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null}}
function pauseTrack(){if(J.active&&!J.active.paused&&!J.pause())toast(J.error);dark();tick()}
function tick(){
 let t=J.active;$('record').hidden=!t
 if(t){$('record').innerHTML=svg(t.paused?'pause':'record')+'<bdi>'+clock(J.elapsed())+'</bdi> · '+fmt(t.distance)
 if($('runTime')){$('runTime').textContent=clock(J.elapsed());$('runDist').textContent=fmt(t.distance);$('nFix').textContent=t.points.length}}
}
function lifecycle(){
 if(document.hidden){if(live){release();fix=null}pauseTrack()}
 else{if(live){observe();gpsPanel()}if(openPage==='track')track();if(J.active?.paused)toast('ההקלטה מושהית. לחץ על מסלול כדי להמשיך.',5000);draw()}
}
window.addEventListener('pagehide',()=>{release();pauseTrack();fix=null})
document.addEventListener('visibilitychange',lifecycle)
window.addEventListener('pageshow',e=>{if(e.persisted)lifecycle()})
setInterval(()=>{if(document.hidden)return;tick();if(!live)return;if(Date.now()-freshen>=45000)observe();if(fix&&geoAge()>=30)draw();gpsPanel()},1500)
function endTask(){task='';document.body.classList.remove('working');$('target').hidden=$('task').hidden=true;$('task').innerHTML='';draw()}
function tool(t){
 closePanel();setSplit(0);follow=false;gpsPanel();type='manual';ruler=[];task=t;nav(t==='pin'?'pin':'map')
 document.body.classList.add('working');$('task').hidden=false;$('target').hidden=t!=='pin'
 $('task').innerHTML=t==='pin'?'<b>הזז את המפה עד שהסמן במקום הרצוי</b><div id="readout" class="small"></div><div class="flex">'+btn('centerPin','שמירה כאן','','','primary')+btn('gpsPin','לפי GPS')+btn('cancel','ביטול')+'</div>':'<b>גע במפה להוספת נקודות מדידה</b><div id="readout"></div><div class="flex">'+btn('undo','חזרה צעד')+btn('cancel','סיום','','','primary')+'</div>'
 draw()
}
function profile(points){
 let values=[],total=0
 for(let i=1;i<points.length;i++){
 let a=points[i-1],b=points[i];if(b.gap)continue
 let len=dist(a,b),n=clamp(Math.ceil(len/14),1,100)
 for(let j=0;j<=n;j++){let f=j/n;values.push([total+len*f,Terra.altitude(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f)])}total+=len
 }
 if(total<2||!values.length)return ''
 let lo=Infinity,hi=-Infinity;for(let [,h] of values){lo=Math.min(lo,h);hi=Math.max(hi,h)}
 let path=values.filter((_,i)=>i%Math.max(1,Math.floor(values.length/300))===0||i===values.length-1).map(([d,h])=>(d/total*320).toFixed(1)+','+(64-(h-lo)/Math.max(5,hi-lo)*55).toFixed(1)).join(' ')
 return '<svg class="graph" viewBox="0 0 320 72" preserveAspectRatio="none"><polygon points="0,72 '+path+' 320,72" fill="#bee1c8"/><polyline points="'+path+'" stroke="#0c6d5d" stroke-width="2.5" fill="none"/></svg><small>גובה משוער '+lo+' עד '+hi+' מ׳ · מודל פני שטח</small>'
}
function taskInfo(){
 if(!$('readout'))return
 let n=ruler.reduce((s,p,i)=>i?s+dist(p,ruler[i-1]):0,0)
 $('readout').innerHTML=task==='pin'?'גובה משוער '+Terra.altitude(X,Y)+' מ׳ · נקודה פרטית במכשיר':'<b>'+fmt(n)+'</b> · '+ruler.length+' נקודות · מדידה בקו ישר'+(ruler.length>1?profile(ruler):'')
}
function offerPin(p){
 if(Math.max(Math.abs(p.x),Math.abs(p.y))>2200)return toast('הנקודה מחוץ למפה')
 pending={x:p.x,y:p.y}
 dialog('<h2>נקודה אישית</h2><div class="small">הנקודה תישמר רק במכשיר הזה.</div><input id="pname" maxlength="80" placeholder="שם הנקודה" aria-label="שם הנקודה"><textarea id="pnote" rows="4" maxlength="600" placeholder="מה ראית כאן?" aria-label="הערה"></textarea>'+btn('savePin','שמירת נקודה','addpin','','primary'))
}
function point(id){
 const p=J.pins.find(x=>x.id===id);if(!p)return
 manual=id;selected=null
 panel('diary','הנקודה שלי','<h2>'+esc(p.name)+'</h2><small>'+dateStr(p.time)+'</small><div class="card" style="white-space:pre-wrap">'+esc(p.note||'ללא הערה')+'</div>'+btn('diary','חזרה ליומן')+btn('delPin','מחיקה מהמכשיר','',id,'del'))
 focus(p,Math.max(1.35,Z))
}
function track(){
 let t=J.active
 panel('track','המסלול שלי',t?'<div class="tag">'+svg(t.paused?'pause':'record')+(t.paused?'הקלטה מושהית':'הקלטת הליכה')+'</div><h2>'+esc(t.name)+'</h2><div class="stats"><span><b id="runTime" dir="ltr"></b>זמן</span><span><b id="runDist"></b>מרחק</span><span><b id="nFix"></b>דגימות</span></div><div class="flex">'+btn(t.paused?'resume':'pause',t.paused?'המשך':'השהה',t.paused?'record':'pause')+btn('finish','סיום ושמירה','check','','primary')+'</div>'+btn('line','הצג במפה','map','active')+btn('discard','בטל הקלטה','','','del'):'<h2>הקלטת הליכה</h2><input id="tname" maxlength="80" placeholder="שם הטיול (לא חובה)" aria-label="שם הטיול">'+btn('start','התחלת הקלטה','record','','live'))
 $('inner').insertAdjacentHTML('beforeend','<div class="note">המסלול נשמר בדפדפן הזה בלבד. ההקלטה פועלת כשהמפה גלויה ובטווח של כ־2 ק״מ מבית נטיף. היא מושהית בנעילת המסך או במעבר לאפליקציה אחרת. בחזרה לחץ על ״המשך״. דגימות שדיוקן גרוע מ־40 מ׳ לא יישמרו.</div><div class="danger">אין להתקרב לפתחי בורות ואין להיכנס למערות, לחפירות או לשטח סגור.</div>')
 tick()
}
function diary(){
 let list=tab==='pins'?J.pins.map(p=>row({...p,private:true})):tab==='visits'?J.visited.map(byId).filter(Boolean).map(row):J.tracks.map(t=>'<button class="line" data-a="route" data-v="'+t.id+'">'+svg('track')+'<span>'+esc(t.name)+'<small>'+fmt(t.distance)+' · '+clock(t.duration)+' · '+dateStr(t.start)+'</small></span></button>')
 panel('diary','היומן שלי','<div class="strip">'+[['pins','נקודות',J.pins.length],['routes','מסלולים',J.tracks.length],['visits','ביקורים',J.visited.length]].map(([k,n,v])=>'<button class="'+(tab===k?'on':'')+'" data-a="tab" data-v="'+k+'">'+n+' '+v+'</button>').join('')+'</div>'+(J.active?btn('track','טיול פתוח','record'):'')+'<div>'+(list.join('')||'<div class="note">'+({pins:'שמור תצפית עם שם והערה בלחיצה ארוכה על המפה או בכפתור נקודה.',routes:'הקלט הליכה בלשונית מסלול. טיולים ששמרת יופיעו כאן.',visits:'פתח רשומת אתר ולחץ על ״ביקרתי כאן״.'})[tab]+'</div>')+'</div><div class="flex">'+btn('backup','ייצוא גיבוי','save')+btn('import','ייבוא גיבוי')+'</div><input hidden type="file" id="restore" accept=".json,application/json"><p class="small">נתוני היומן מוגבלים לדפדפן הנוכחי. מחיקת נתוני האתר עלולה למחוק את היומן. קובץ הגיבוי אישי וכולל מיקומים. שמור אותו במקום פרטי.</p>'+(J.error?'<p class="danger">'+esc(J.error)+'</p>':''),true)
 $('restore').onchange=async e=>{let f=e.target.files[0];if(!f)return
 try{if(f.size>8000000)throw Error();if(J.import(await f.text())){diary();toast('הגיבוי מוזג ליומן');draw()}else toast(J.error)}catch{toast('לא ניתן לקרוא את הגיבוי')}}
}
function findTrack(id){return id==='active'?J.active:J.tracks.find(t=>t.id===id)}
function route(id){
 const t=findTrack(id);if(!t)return
 showTrack=t;panel('diary','מסלול שמור','<h2>'+esc(t.name)+'</h2><p>'+fmt(t.distance)+' · '+clock(t.duration)+' · '+dateStr(t.start)+'</p>'+profile(t.points)+btn('line','הצג במפה','map',id,'primary')+btn('hideRoute','הסתר מסלול')+btn('delRoute','מחיקה','',''+'' ,id,'del'))
 fit(t.points)
}
function confirmDel(t,a,v){dialog('<h2>'+t+'</h2><p>המחיקה מהיומן במכשיר זה היא סופית.</p><div class="flex">'+btn('dismiss','חזרה')+btn(a,'אישור מחיקה','',v,'del')+'</div>')}
Object.assign(actions,{
 gps:locate,stop(){stopGPS();toast('עדכוני המיקום הופסקו')},
 pin(){tool('pin')},measure(){tool('measure')},cancel(){endTask();nav('map')},undo(){ruler.pop();draw()},
 centerPin(){offerPin({x:X,y:Y})},gpsPin(){if(!fix||geoAge()>20||fix.accuracy>40){locate();toast('לאחר קבלת מיקום מדויק לחץ שוב על נקודה ואז לפי GPS',4800)}else offerPin(fix)},
 savePin(){let p=J.addPin({...pending,name:$('pname').value,note:$('pnote').value});if(p){$('dialog').close();endTask();opts.notes=true;tab='pins';point(p.id)}else $('dialogBody').insertAdjacentHTML('beforeend','<p>'+esc(J.error)+'</p>')},point,track,diary,route,
 start(){if(!J.start($('tname').value))return toast(J.error);showTrack=null;locate();if(fix)J.sample(fix);keepScreen();tick();toast('ההקלטה מתחילה עם קליטת מיקום מדויק')},
 pause(){pauseTrack();track()},resume(){if(!J.resume())return toast(J.error);locate();if(fix)J.sample(fix);keepScreen();tick()},
 finish(){if(!J.active.points.length)return toast('עדיין אין דגימות. אפשר להמתין או לבטל את ההקלטה.');dialog('<h2>שמירת הטיול</h2><input id="finishName" maxlength="80" aria-label="שם הטיול" value="'+esc(J.active.name)+'">'+btn('commit','שמור ביומן','check','','primary'))},
 commit(){let t=J.finish($('finishName').value);$('dialog').close();if(!t)return toast(J.error);stopGPS();tab='routes';route(t.id)},
 discard(){confirmDel('לבטל ולמחוק את ההקלטה?','discardOK')},discardOK(){if(!J.discard())return toast(J.error);$('dialog').close();stopGPS();closePanel()},
 tab(k){tab=k;diary()},line(id){let t=findTrack(id);if(!t?.points.length)return toast('טרם נקלטו דגימות');showTrack=id==='active'?null:t;closePanel();fit(t.points)},
 hideRoute(){showTrack=null;closePanel();draw()},
 delRoute(id){confirmDel('למחוק את המסלול?','removeRoute',id)},delPin(id){confirmDel('למחוק את הנקודה?','removePin',id)},
 removePin(id){$('dialog').close();if(!J.removePin(id))return toast(J.error);manual=null;diary();draw()},
 removeRoute(id){$('dialog').close();if(!J.removeTrack(id))return toast(J.error);showTrack=null;diary();draw()},
 backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([J.export()],{type:'application/json'}));a.download='nattif-journal-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)},
 import(){$('restore').click()}
})
