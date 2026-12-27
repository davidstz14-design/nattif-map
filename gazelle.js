// Nattif wildlife overlay. No network, no background tracking.
window.Gazelles=(()=>{
 'use strict'
 const model=GazelleModel,log=GazelleLog,dirs=['צפון','צפון־מזרח','מזרח','דרום־מזרח','דרום','דרום־מערב','מערב','צפון־מערב']
 const kinds={seen:'ראיתי צבאים',none:'חיפשתי ולא ראיתי',sign:'סימנים בלבד'}
 const now=()=>{
   const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
   const p=Object.fromEntries(fmt.formatToParts(new Date()).map(t=>[t.type,t.value]))
   return {date:p.year+'-'+p.month+'-'+p.day,minutes:+p.hour*60+(+p.minute)}
 }
 const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
 const pos=g=>'תא '+String.fromCharCode(65+Math.floor(g.id%40/10))+(g.id%10)+'–'+(Math.floor(g.id/40)+1)
 const place=p=>'<bdi>'+pos(model.cell(p))+'</bdi>'
 const val=v=>Math.round(100*v)
 const opt=(v,t,s)=>`<option value="${esc(v)}" ${v===s?'selected':''}>${esc(t)}</option>`
 const sel=(id,title,list,v)=>`<label>${title}<select id="${id}">${list.map(t=>opt(t,t||'לא ידוע',v)).join('')}</select></label>`
 const err=e=>{if($('gzError'))$('gzError').textContent=e.message;else toast(e.message)}
 let on=false,visits=[],sample=[],selectedCell,mode='value',tab='forecast',herd='',draft,file,origin,chosen,problem='',pageSize=20
 let {date,minutes}=now(),setTime=false
 const float=document.createElement('button')
 float.id='gz-float';float.dataset.a='gazelle';$('map').parentElement.append(float)
 const colors=['#526490','#467f9e','#289ca9','#32b798','#b7c85e','#f6ce50','#f39936','#eb6829','#d54120','#a71f22']
 const modes={value:'סיכוי יחסי לתצפית',habitat:'התאמת השטח לצבאים',view:'ראות מהשטח',movement:'תנועה לפי דיווחים'}
 let scores=[],moves=new Map()
 function refresh(){
   sample=visits.filter(v=>v.duration===15&&v.kind!=='sign'&&v.date<=date)
   scores=model.grid().map(g=>model.score(g,date,minutes,sample))
   moves=new Map()
   for(const v of visits){
     if(v.kind!=='seen'||v.ax==null||v.date>date||herd&&herd!==v.herd)continue
     const t=Math.abs(v.minutes-model.sun(v.date).noon-minutes+model.sun(date).noon)
     if(Math.min(t,1440-t)>90)continue
     const g=model.cell({x:v.ax,y:v.ay})
     if(!moves.has(g))moves.set(g,[])
     moves.get(g).push(v)
   }
   float.textContent='צבאים · '+time(minutes)+' · '+modes[mode]
   draw()
 }
 function direction(list){
   let dx=0,dy=0,n=0
   for(const v of list){const i=dirs.indexOf(v.direction);if(i<0)continue
     dx+=Math.sin(i*Math.PI/4);dy-=Math.cos(i*Math.PI/4);n++
   }
   const d=Math.hypot(dx,dy)
   return {n,angle:Math.atan2(dy,dx),label:n<3?'דרושים שלושה דיווחי כיוון':d/n<.6?'אין כיוון עקבי':dirs[(Math.round(Math.atan2(dx,-dy)*4/Math.PI)+8)%8]}
 }
 // The next sighting of a user-labelled group is not a tracked path.
 // Count at most one recurrence per independent date, always using older days.
 function transition(g){
   if(!herd)return 'בחר עדר כדי לבדוק היכן הוא נצפה בהמשך.'
   const dates=new Set(),next=new Map()
   let prev
   for(let i=visits.length-1;i>=0;i--){
     const v=visits[i]
     if(v.kind!=='seen'||v.herd!==herd||v.ax==null||v.date>=date)continue
     const loc=model.cell({x:v.ax,y:v.ay})
     if(prev&&prev.date===v.date&&!dates.has(v.date)&&prev.cell===g&&v.minutes-prev.minutes>=10&&v.minutes-prev.minutes<=90){
       const t=Math.abs(prev.minutes-model.sun(v.date).noon-minutes+model.sun(date).noon)
       if(Math.min(t,1440-t)<=90){
         dates.add(v.date)
         next.set(loc,1+(next.get(loc)||0))
       }
     }
     prev={date:v.date,minutes:v.minutes,cell:loc}
   }
   const top=[...next].sort((a,b)=>b[1]-a[1])[0]
   if(dates.size<3)return 'נדרשים צמדי תצפיות באותו עדר בהפרש 10–90 דקות בשלושה ימים קודמים. נמצאו '+dates.size+' ימים.'
   if(top[1]<=dates.size/2)return 'אין תא המשך דומיננטי ב־'+dates.size+' ימי מעקב.'
   return 'תחזית ניסיונית לדיווח הבא תוך 10–90 דקות · '+place(top[0])+' ('+top[1]+' מתוך '+dates.size+' ימים). התוצאה תלויה גם במקומות שבהם חיפשת.'
 }
 function paint(){
   if(!scores.length)return
   c.save()
   const size=100*Z
   for(const g of model.grid()){
     const {x,y}=pr(g)
     if(x< -size||x>W+size||y< -size||y>H+size)continue
     if(mode==='movement'){
       const group=moves.get(g)
       if(!group)continue
       const a=direction(group)
       dot(x,y,Math.min(18,7+group.length*2),'#843858da','#fff',2)
       if(dirs.includes(a.label)){
         c.save();c.translate(x,y);c.rotate(a.angle)
         for(const [w,color] of [[6,'white'],[3,'#652644']]){
           line({x:-7,y:0},{x:23,y:0},color,w)
           for(const h of [-7,7])line({x:23,y:0},{x:15,y:h},color,w)
         }c.restore()
       }
     }else{
       const score=scores[g.id][mode]
       c.fillStyle=colors[Math.min(9,Math.floor(score*10))]+'82'
       c.fillRect(x-size/2,y-size/2,size-(size>22?1:0),size-(size>22?1:0))
     }
   }
   const {x,y}=pr(selectedCell)
   for(const [color,w] of [['white',5],['#103938',2]]){
     c.strokeStyle=color;c.lineWidth=w;c.strokeRect(x-size/2,y-size/2,size,size)
   }
   if(chosen&&mode==='value'){
     const p=pr(chosen);dot(p.x,p.y,6,'#135bb7','white',2)
     if(chosen.ax!=null){const q=pr({x:chosen.ax,y:chosen.ay});dot(q.x,q.y,6,'#9a3156','white',2)}
   }
   c.restore()
 }
 function off(){
   if(location.hash==='#gazelles')history.replaceState(null,'',location.pathname+location.search)
   on=false;document.body.classList.remove('gz-on');chosen=null;draw()
 }
 document.addEventListener('click',e=>{
   const a=e.target.closest('[data-a]')?.dataset.a
   if(on&&a&&!a.startsWith('gz')&&a!=='gazelle'&&!['close','expand','dismiss','plus','minus','gps','stop','wide','home'].includes(a))off()
 },true)
 function shell(t,html,full=false){
   tab=t
   const tabs=[['forecast','תחזית'],['report','דיווח'],['research','מחקר'],['journal','יומן']]
   panel('gazelle','צבאים · בית נטיף',`<div id="gz">
    <div class="gz-tabs">${tabs.map(([k,label])=>`<button data-a="gzTab" data-v="${k}" aria-pressed="${k===t}">${label}</button>`).join('')}</div>
    <div id="gzError" class="gz-error" role="alert">${esc(problem)}</div>${html}</div>`,full)
 }
 function recenter(){
   focus(selectedCell,clamp(Z,.27,.95))
 }
 function forecast(){
   shell('forecast',`
   <div class="gz-sky">
    <div class="gz-row"><strong id="gzTime" dir="ltr"></strong><input type="date" id="gzDay" aria-label="תאריך התחזית" value="${date}" min="2000-01-01" max="2099-12-31"></div>
    <input id="gzSlider" dir="ltr" type="range" min="0" max="1439" step="1" value="${minutes}" aria-label="שעת התחזית בישראל">
    <div class="gz-row" id="gzSun"></div>
   </div>
   <div class="gz-summary"><div id="gzStatus"></div>
   <select aria-label="שכבת חיזוי" id="gzMode">${Object.entries(modes).map(([k,n])=>opt(k,n,mode)).join('')}</select>
   ${mode==='movement'?herdSelect():'<div class="gz-scale">נמוך<i></i>גבוה · מדד יחסי</div>'}
   </div>
   <div class="flex">${btn('gzWhen','עכשיו','','now')}${btn('gzWhen','מחר בבוקר','','tomorrow')}</div>
   <div id="gzInfo" aria-live="polite"></div>
   <div class="flex">${btn('gzBig','מפה מלאה','map')}${btn('gzOff','כיבוי השכבה')}</div>
   <div class="gz-hint">גע במשבצת במפה לפירוט. גודל כל תא 100×100 מ׳. צפה מרחוק משביל מותר. אין לרדוף אחרי צבאים או להתקרב לעופרים.</div>
   <details><summary>איך מחושב הדירוג?</summary><p>זהו מודל ניסיוני. ההתאמה מבוססת על כיסוי קרקע משוער מ־2026, שיפוע, כבישים ובינוי. קווי ראייה מחושבים מהתבליט עד 300 מ׳. החלונות סביב הזריחה והשקיעה מקבלים עדיפות ראשונית.</p><p>המדד משלב את נקודת המוצא במשקל שישה ביקורים עם תצפיות של 15 דקות באותו תא צופה, בטווח של 90 דקות ביחס לצהרי השמש ו־90 יום בעונה. כל ביקור נספר פעם אחת גם בעדר. סימנים, מזג אוויר והפרעות נשמרים למחקר בלבד. המדד אינו אחוז ואין מעקב חי.</p></details>`)
   $('gzSlider').oninput=e=>{minutes=+e.target.value;update()}
   $('gzDay').onchange=e=>{if(e.target.value&&e.target.validity.valid){date=e.target.value;update()}else e.target.value=date}
   $('gzMode').onchange=e=>{mode=e.target.value;forecast()}
   if($('gzHerd'))$('gzHerd').onchange=e=>{herd=e.target.value;update()}
   update()
 }
 function update(){
   refresh()
   const s=model.sun(date),g=selectedCell,a=scores[g.id]
   $('gzTime').textContent=time(minutes)
   $('gzSlider').setAttribute('aria-valuetext',time(minutes))
   $('gzSun').innerHTML=`<span>זריחה ${time(s.rise)}</span><span>שעון ישראל</span><span>שקיעה ${time(s.set)}</span>`
   const list=moves.get(g)||[]
   $('gzStatus').innerHTML=mode==='movement'?'מיקומי צבאים שדווחו · '+moves.size+' תאים':place(g)+'<small>'+(mode==='value'?(a.n?a.n+' ביקורים דומים':'הערכה ראשונית'):'מדד שטח')+'</small><bdi>'+val(a[mode])+' / 100</bdi>'
   const meta=mode==='movement'?
    `<b>${moves.size} תאים עם דיווחים · ${place(g)}</b><p>${list.length?list.length+' דיווחים בתא · '+direction(list).label:'אין מיקומי צבאים מדווחים בתא לשעה הזו'}</p><small>עיגול סגול מציין מיקום שסומן. חץ הוא מגמה לפי שלושה דיווחי כיוון לפחות עם מגמה משותפת, בטווח של שעה וחצי משעת השמש שנבחרה. אין מסלול משוער בין נקודות.</small><p>${transition(g)}</p>`:
    `<div class="gz-row"><b>${place(g)} · ${modes[mode]}</b><strong dir="ltr">${val(a[mode])} / 100</strong></div>
    <p>${mode==='value'?a.reasons.join(' · '):mode==='view'?a.reasons[2]+' · הערכה לפי תבליט וכיסוי קרקע':a.reasons[1]+' · שיפוע '+g.slope.toFixed(1)+'°'}</p>
    <small>${mode!=='value'?'שכבה קבועה לפי תנאי השטח':a.n?'מבוסס על '+a.n+' ביקורים דומים ועל תנאי השטח':'הערכה ראשונית בלבד · אין ביקורים דומים בתא'}</small>`
   $('gzInfo').innerHTML='<div class="card">'+meta+'</div>'
 }
 function inspect(p){
   if(openPage==='gazelle'&&tab==='report')return toast('לבחירת מיקום לחץ על ״סמן במפה״ בטופס')
   const g=model.cell(p)
   if(!g)return toast('מחוץ לרשת החיזוי של בית נטיף')
   selectedCell=g;chosen=null
   forecast();recenter()
 }
 function herdSelect(){
   return '<label>זיהוי עדר משוער<select id="gzHerd">'+opt('','כל הדיווחים',herd)+[...new Set(visits.map(v=>v.herd).filter(Boolean))].map(h=>opt(h,h,herd)).join('')+'</select></label>'
 }
 async function reload(){
   try{visits=await log.list();problem='';if(!visits.some(v=>v.herd===herd))herd=''}
   catch(e){problem=e.message}
   refresh()
 }
 async function enter(){
   window.Nature?.off()
   const fresh=!on
   on=true;document.body.classList.add('gz-on')
   setSplit(0);selected=manual=null
   if(fresh){
     if(!setTime)({date,minutes}=now())
     if(L>1)changeLayer(0)
     selectedCell=model.cell(follow&&fix?fix:{x:X,y:Y})||model.cell(O)
   }
   forecast()
   if(fresh&&!follow)recenter()
   await reload()
   if(on&&$('gzInfo')){if(problem)$('gzError').textContent=problem;update()}
 }

 function report(v){
   file=null
   draft=v?{...v}:{...now(),x:null,y:null,ax:null,ay:null,kind:'seen',duration:15,count:1,behavior:'',direction:'',herd:'',disturbance:'',weather:'',note:''}
   form()
 }
 function form(){
   const v=draft
   shell('report',`
    <label>מה ראית?<select id="grKind">${Object.entries(kinds).map(([k,t])=>opt(k,t,v.kind)).join('')}</select></label>
    <div class="gz-controls">
     <label>תאריך<input id="grDate" type="date" value="${v.date}" max="${now().date}" required></label>
     <label>שעה בישראל<input id="grTime" type="time" value="${time(v.minutes)}" required></label>
    </div>
    <div class="gz-controls">
      <label>משך בדקות<input id="grDuration" type="number" min="1" max="720" inputmode="numeric" value="${v.duration}" required></label>
      <label id="grCountBox">כמה צבאים?<input id="grCount" type="number" min="1" max="999" inputmode="numeric" value="${v.count||1}" required></label>
    </div>
    <div class="gz-hint">רק חיפוש של 15 דקות נכנס לחישוב הסיכוי. אפשר לשמור כל משך ביומן.</div>
    <div class="card"><b id="grSpot"></b><div class="flex">${btn('gzPick','סמן במפה','focus','observer')}${btn('gzGPS','המיקום שלי','gps')}</div></div>
    <div id="grAnimal" class="card"><b id="grPoint"></b><div class="flex">${btn('gzPick','סמן במפה','focus','animal')}${btn('gzForget','נקה סימון')}</div><small>מיקום משוער של הצבי, לצורך ניתוח תנועה בלבד.</small></div>
    <div id="grSeen">
     <div class="gz-controls">${sel('grBehavior','התנהגות',['','רעייה','מנוחה','הליכה','ריצה','דריכות','אחר'],v.behavior)}${sel('grDirection','כיוון תנועה',['',...dirs],v.direction)}</div>
     <label>כינוי עדר משוער<input id="grHerd" list="grGroups" maxlength="50" placeholder="רק אם זיהית קבוצה מוכרת" value="${esc(v.herd)}"></label>
     <datalist id="grGroups">${[...new Set(visits.map(v=>v.herd).filter(Boolean))].map(h=>opt(h,h,'')).join('')}</datalist>
    </div>
    <div class="gz-controls">${sel('grDisturbance','הפרעות',['','ללא','מטיילים','כלבים','רכב','עבודות','אחר'],v.disturbance)}${sel('grWeather','מזג אוויר',['','בהיר','מעונן','רוח חזקה','גשם','חם','קר'],v.weather)}</div>
    <label>הערות וסימני שטח<textarea id="grNote" rows="3" maxlength="1600" placeholder="עקבות, גללים, מאפייני זיהוי…">${esc(v.note)}</textarea></label>
    <label>תמונה פרטית ${v.id?'· בחירה תחליף תמונה קודמת':''}<input id="grPhoto" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label>
    <small id="grFile"></small>
    ${btn('gzSave',v.id?'שמירת שינויים':'שמירת דיווח במכשיר','save','','primary')}
    <small>היומן והתמונה נשמרים בדפדפן הזה בלבד. הגיבוי נמצא בלשונית יומן הצבאים.</small>`,true)
   $('grKind').onchange=spots
   $('grPhoto').onchange=e=>{file=e.target.files[0]||null;spots()}
   spots()
 }
 function spots(){
   const seen=$('grKind').value==='seen'
   $('grAnimal').hidden=$('grCountBox').hidden=$('grSeen').hidden=!seen
   $('grSpot').innerHTML='מקום הצופה · '+(draft.x==null?'נדרש סימון':place(draft))
   $('grPoint').innerHTML='מקום הצבי · '+(draft.ax==null?'רשות':place({x:draft.ax,y:draft.ay}))
   $('grFile').textContent=file?'נבחרה תמונה · '+file.name:''
 }
 function readForm(){
   for(const id of ['grDate','grTime','grDuration',...($('grKind').value==='seen'?['grCount']:[])]){
     if(!$(id).reportValidity())return false
   }
   Object.assign(draft,{kind:$('grKind').value,date:$('grDate').value,minutes:$('grTime').valueAsNumber/60000,duration:+$('grDuration').value,count:+$('grCount').value})
   for(const k of ['herd','behavior','direction','weather','disturbance','note'])draft[k]=$('gr'+k[0].toUpperCase()+k.slice(1)).value.trim()
   return true
 }
 function pick(which){
   if(!readForm())return
   origin=which
   tool('pin')
   const animal=which==='animal'
   const p=animal&&draft.ax!=null?{x:draft.ax,y:draft.ay}:draft.x!=null?draft:selectedCell
   view(p.x,p.y,Math.max(Z,.8))
   $('task').innerHTML=`<b>גרור את המפה עד שהסמן על מקום ${animal?'הצבי':'הצופה'}</b><div class="flex">${btn('gzHere','אישור מיקום','check','','primary')}${btn('gzBack','חזרה')}</div>`
 }
 function gps(b){
   if(!navigator.geolocation)return toast('אין שירות מיקום בדפדפן')
   b.disabled=true;b.textContent='מאתר…'
   const finish=()=>{b.disabled=false;b.textContent='המיקום שלי'}
   navigator.geolocation.getCurrentPosition(p=>{
     finish();if(!b.isConnected)return
     const point=localPosition(p.coords.latitude,p.coords.longitude)
     if(!model.cell(point)||p.coords.accuracy>50)return toast('מחוץ לשטח או דיוק נמוך. סמן מקום במפה.')
     Object.assign(draft,point);spots();toast('מיקום נקלט · דיוק משוער '+fmt(p.coords.accuracy))
   },()=>{finish();toast('אין מיקום זמין. אפשר לסמן ידנית במפה.')},{enableHighAccuracy:true,maximumAge:10000,timeout:15000})
 }
 async function save(b){
   if(!readForm())return
   if(draft.x==null)return toast('סמן היכן עמדת בעת התצפית')
   const t=now()
   if(draft.date>t.date||draft.date===t.date&&draft.minutes>t.minutes)return toast('מועד התצפית עדיין לא הגיע')
   const row={...draft}
   if(row.kind!=='seen')Object.assign(row,{ax:null,ay:null,count:0,behavior:'',direction:'',herd:''})
   b.disabled=true
   try{
     const saved=await log.save(row,file)
     selectedCell=model.cell(saved);chosen=saved;file=null;pageSize=20
     await reload()
     if(b.isConnected){date=saved.date;minutes=saved.minutes;mode='value';refresh();journal();toast('הדיווח נשמר במכשיר')}
   }catch(e){err(e);toast(e.message)}finally{b.disabled=false}
 }
 const find=id=>visits.find(v=>v.id===id)
 function journal(){
   shell('journal',`
    <div class="gz-row"><b>${visits.length} דיווחים פרטיים</b>${btn('gzTab','דיווח חדש','addpin','report')}</div>
    <details><summary>גיבוי ושחזור של יומן הצבאים</summary>
     <p>הגיבוי נפרד מיומן הטיולים. הוא כולל תמונות ומיקומים מדויקים בקובץ לא מוצפן. שמור עותק פרטי לפני ניקוי נתוני האתר או החלפת מכשיר. אין סנכרון בין דפדפנים.</p>
     ${btn('gzExport','הורדת גיבוי אישי','save')}
     <label>הוספת דיווחים מגיבוי ללא החלפת דיווחים קיימים<input type="file" accept=".json,application/json" id="gzImport"></label>
    </details>
    <div>${visits.slice(0,pageSize).map(v=>`
     <div class="gz-log"><div class="gz-row"><b>${v.kind==='seen'?'נצפו · '+v.count:kinds[v.kind]}</b><bdi>${v.date} · ${time(v.minutes)}</bdi></div>
     <small>${v.duration} דק׳ · צופה ${place(v)} ${v.ax==null?'':' · צבי '+place({x:v.ax,y:v.ay})}</small>
     <span>${[v.herd,v.behavior,v.direction,v.disturbance,v.weather].filter(Boolean).map(esc).join(' · ')}</span>
     ${v.note?'<p>'+esc(v.note)+'</p>':''}
     <div class="gz-row">${[['gzShow','במפה'],['gzPhoto','תמונה'],['gzEdit','עריכה'],['gzDelete','מחיקה']].map(([a,t])=>`<button class="${a==='gzDelete'?'del':''}" data-a="${a}" data-v="${esc(v.id)}">${t}</button>`).join('')}</div></div>`).join('')||'<div class="note">אין דיווחים עדיין. בביקור הראשון רשום גם אם חיפשת ולא ראית צבאים.</div>'}</div>
    ${visits.length>pageSize?btn('gzMore','דיווחים נוספים'):''}`,true)
   $('gzImport').onchange=async e=>{
     const f=e.target.files[0];if(!f)return
     try{const n=await log.restore(f);await reload();if(e.target.isConnected)journal();toast('נוספו '+n+' דיווחים')}catch(ex){err(ex)}
   }
 }
 function research(){
   const seen=visits.filter(v=>v.kind==='seen'),tagged=seen.filter(v=>!herd||v.herd===herd)
   const counts=new Map()
   for(const v of tagged)if(v.ax!=null){
     const g=model.cell({x:v.ax,y:v.ay});if(!counts.has(g))counts.set(g,[])
     counts.get(g).push(v)
   }
   const ranked=[...counts].sort((a,b)=>b[1].length-a[1].length)
   const bars=Array.from({length:48},(_,i)=>model.score(selectedCell,date,i*30,sample))
   const hours=[['בוקר',0,600],['אמצע היום',600,900],['אחה״צ וערב',900,1440]]
   shell('research',`
    <div class="stats"><span><b>${seen.length}</b>עם צבאים</span><span><b>${visits.filter(v=>v.kind==='none').length}</b>ללא זיהוי</span><span><b>${visits.filter(v=>v.kind==='sign').length}</b>סימנים</span></div>
    <h3>מתי לצפות בתא ${place(selectedCell)}?</h3>
    <div class="card"><div class="gz-row"><bdi>${date}</bdi><b>שיא משוער · ${time(bars.indexOf(bars.reduce((a,b)=>a.value>b.value?a:b))*30)}</b></div>
     <div class="gz-bars" role="img" aria-label="דירוג התצפית בכל חצי שעה">${bars.map((a,i)=>`<i class="${i===Math.floor(minutes/30)?'chosen':''}" style="height:${Math.max(2,val(a.value))}%"></i>`).join('')}</div>
     <div class="gz-row small" dir="ltr"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
     <small>מדד יחסי לפי חצי שעה · כתום מסמן את השעה שנבחרה</small></div>
    <h3>ביקורי 15 דקות בכל האזור</h3>
    <div>${hours.map(([label,start,end])=>{
      const s=visits.filter(v=>v.duration===15&&v.kind!=='sign'&&v.minutes>=start&&v.minutes<end)
      return `<div class="gz-row"><span>${label}</span><b>${s.length?'נצפו ב־'+s.filter(v=>v.kind==='seen').length+' מתוך '+s.length:'אין נתונים'}</b></div>`
    }).join('')}</div>
    <h3>עדרים ואזורי פעילות</h3>${herdSelect()}
    <p class="gz-hint">${tagged.length} דיווחי צפייה · ${counts.size} תאים עם מיקום צבי. הכינוי הוא זיהוי אישי משוער. ריבוי תצפיות עשוי לשקף יותר ביקורים, ואינו מוכיח גבולות טריטוריה.</p>
    ${ranked.slice(0,8).map(([g,rows])=>`<button class="line" data-a="gzCell" data-v="${g.id}"><span>${place(g)} · ${rows.length} דיווחים<small>${new Set(rows.map(v=>v.date.slice(0,7))).size} חודשים נפרדים · ${direction(rows).label} · אחרון ${rows[0].date}</small></span>${svg('map')}</button>`).join('')||'<div class="note">כדי לראות אזורי פעילות וכיוונים, סמן גם את מיקום הצבי בעת הדיווח.</div>'}
    ${btn('gzMovement','תנועה לפי שעה במפה','map','','primary')}`,true)
   $('gzHerd').onchange=e=>{herd=e.target.value;refresh();research()}
 }

 Object.assign(actions,{
   gazelle:enter,gzTab:k=>{if(k==='report'&&tab==='report'&&$('grKind'))return;({forecast,report,research,journal}[k])()},
   gzBig(){closePanel();nav('gazelle');recenter()},
   gzOff(){off();closePanel()},
   gzWhen(k){
     const t=now();date=t.date;minutes=t.minutes;setTime=true;chosen=null
     if(k==='tomorrow'){
       date=new Date(Date.parse(date)+86400000).toISOString().slice(0,10)
       minutes=model.sun(date).rise+55
     }
     forecast()
   },
   gzPick:pick,gzHere(){
     if(!model.cell({x:X,y:Y}))return toast('יש לבחור מיקום בתוך רשת החיזוי')
     Object.assign(draft,origin==='animal'?{ax:X,ay:Y}:{x:X,y:Y});form()
   },gzBack:form,gzGPS:(_,b)=>gps(b),gzForget(){draft.ax=draft.ay=null;spots()},
   gzSave:(_,b)=>save(b),gzMore(){pageSize+=20;const y=$('inner').scrollTop;journal();$('inner').scrollTop=y},
   gzEdit:id=>report(find(id)),gzDelete:id=>confirmDel('למחוק את הדיווח ואת התמונה?','gzRemove',id),
   async gzRemove(id){$('dialog').close();try{await log.remove(id);chosen=null;await reload();journal()}catch(e){err(e)}},
   async gzPhoto(id){
     try{const img=await log.photo(id);if(!img)return toast('אין תמונה בדיווח הזה')
       dialog('<h2>תמונה מהיומן הפרטי</h2><img alt="תמונת תצפית" src="'+img+'">')
     }catch(e){err(e)}
   },
   gzShow(id){
     chosen=find(id);selectedCell=model.cell(chosen);mode='value';date=chosen.date;minutes=chosen.minutes
     refresh();closePanel();nav('gazelle')
     const a=chosen.ax==null?[]:[{x:chosen.ax,y:chosen.ay}]
     fit([chosen,...a]);toast('כחול · צופה'+(a.length?'   |   סגול · צבי':''))
   },
   gzMovement(){mode='movement';forecast();recenter()},
   gzCell(id){
     selectedCell=model.grid()[+id];mode='movement'
     const v=visits.find(r=>r.kind==='seen'&&r.ax!=null&&(!herd||r.herd===herd)&&model.cell({x:r.ax,y:r.ay})===selectedCell)
     date=v.date;minutes=v.minutes;forecast();recenter()
   },
   async gzExport(){
     try{
       const a=document.createElement('a');a.href=URL.createObjectURL(await log.backup())
       a.download='Nattif-Gazelles-'+now().date+'.json';document.body.append(a);a.click();a.remove()
       setTimeout(()=>URL.revokeObjectURL(a.href),60000)
     }catch(e){err(e)}
   }
 })
 return {active:()=>on,paint,inspect,off}
})()
