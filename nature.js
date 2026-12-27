'use strict'
window.Nature=(()=>{
 const m=NatureModel,d=NAT_SURVEY,{dots,units}=NAT_GEO,rows=m.rows
 const tabs=['תחזית','תצפיות','צומח','הסקר']
 const colors=['#286f52','#a66217','#855835','#266450','#967218','#854c2d','#135d3f','#7c6613','#655742','#8b524b']
 const symbols=['יער שקד','בתה צפונית','שטח מופר','חורש דליל','בתה צפופה','אפיק נחל','חורש אלונים','בתה מערבית','שולי כביש','קרקע חשופה']
 const regions=Object.entries(units).flatMap(([k,rings])=>rings.map(ring=>{
  const pts=ring.map(([x,y])=>({x,y}))
  const path=new Path2D('M'+ring.map(p=>p.join(',')).join(' ')+'Z')
  let a=pts.reduce((s,p)=>({x:s.x+p.x/pts.length,y:s.y+p.y/pts.length}),{x:0,y:0})
  return {k:+k,pts,path,a}
 }))
 const pad=n=>String(n).padStart(2,'0'),clock=n=>pad(Math.floor(n/60))+':'+pad(n%60)
 const now=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date()).reduce((a,x)=>({...a,[x.type]:x.value}),{})
 let on=false,tab=0,id=0,zone=0,date,t,cell=null,symbol=null,values,gridFor=-1
 function today(){
  const p=now();date=p.year+'-'+p.month+'-'+p.day;t=15*Math.floor((+p.hour*60+Number(p.minute))/15)
 }
 today()
 const meter=document.createElement('button')
 meter.id='natFloat';meter.dataset.a='nature';meter.hidden=true;$('top').append(meter)
 const chip=()=>'<button class="natChip" data-a="nature"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21 16 8M7 17C0 4 15 5 21 2c-1 8 0 21-14 15Z"/></svg>טבע וחיזוי</button>'
 function off(){
  if(!on)return
  on=false;meter.hidden=true;document.body.classList.remove('nature')
  if(location.hash==='#nature')history.replaceState(null,'',location.pathname+location.search)
  draw()
 }
 document.addEventListener('click',e=>{
  const k=e.target.closest('[data-a]')?.dataset.a
  if(on&&k&&!k.startsWith('nat')&&!['close','expand','plus','minus','dismiss','wellAck','home','wide','gps','stop','fieldSwitch'].includes(k))off()
 },true)
 const unitsFor=()=>tab===0?m.profile(id).zones:zone?[zone]:[1,2,3,4,5,6,7,8,9,10]
 const field=()=>tab===0&&m.profile(id).mapped
 function refresh(){
  if(gridFor!==id){values=GazelleModel.grid().map(g=>m.spatial(id,g));gridFor=id}
  meter.textContent=tab===0?rows[id][0]+' · '+clock(t)+(field()?' · התאמה משוערת':' · ללא חיזוי מקום'):tab===1?'תצפיות כלליות · תרשים 6':zone?'יחידה '+zone+' · '+symbols[zone-1]:'יחידות צומח · 2022'
  draw()
 }
 function paint(){
  c.save()
  if(field()){
   const f=m.cycle(id,date,t),size=100*Z
   for(const g of GazelleModel.grid()){
    const p=pr(g)
    if(p.x< -size||p.x>W+size||p.y< -size||p.y>H+size)continue
    const score=values[g.id]*f
    if(score>.02){
     c.fillStyle=score>.5?'#007653':score>.22?'#19a481':'#387e9b'
     c.globalAlpha=.1+score*.66;c.fillRect(p.x-size/2,p.y-size/2,size+.25,size+.25)
    }
   }
   c.globalAlpha=1
   if(cell){const p=pr(cell);c.strokeStyle='#142e44';c.lineWidth=2.5;c.strokeRect(p.x-size/2,p.y-size/2,size,size)}
  }
  const visible=unitsFor()
  c.save();c.translate(W/2,H/2);c.scale(Z,Z);c.translate(-X,-Y)
  for(const {k,path} of regions){
   if(!visible.includes(k))continue
   const color=tab===0?'#873782':colors[k-1]
   c.strokeStyle=color;c.lineWidth=(zone===k?3:1.7)/Z
   c.setLineDash([6/Z,3/Z]);c.fillStyle=color+(zone===k?'5a':'26');c.fill(path);c.stroke(path)
  }
  c.restore()
  if(tab===1){
   for(const [x,y] of dots){
    const p=pr({x,y})
    if(p.x< -10||p.x>W+10||p.y< -10||p.y>H+10)continue
    dot(p.x,p.y,clamp(18*Z,2.8,8),'#5a2c89c9','#fffef9',1.2)
   }
   if(symbol){let p=pr(symbol);dot(p.x,p.y,Math.max(14,40*Z),'#67238d20','#592483',2.5)}
  }
  if(tab!==1){
   c.font='bold 13px Heebo,Arial';c.textAlign='center';c.textBaseline='middle'
   for(const {k,a} of regions){
    if(!visible.includes(k))continue
    let p=pr(a)
    if(Z<.35&&[6,9].includes(k)&&zone!==k)continue
    dot(p.x,p.y,11,tab===0?'#873782':colors[k-1],'white',2);c.fillStyle='#fff';c.fillText(k,p.x,p.y+.5)
   }
  }
  c.restore()
 }
 function showArea(k){
  const pts=regions.filter(r=>!k||r.k===k).flatMap(r=>r.pts)
  fit(pts)
 }
 function inspect(p){
  if(tab===0){
   cell=GazelleModel.cell(p)
   if(!cell)return toast('מחוץ לרשת החיזוי')
   if(!$('natSummary'))open()
   update();focus(cell,Math.max(.75,Z));return
  }
  if(tab===1){
   let found=null,range=22/Z
   for(const [x,y] of dots){const q={x,y},r=dist(q,p);if(r<range){range=r;found=q}}
   if(found){symbol=found;open();focus(found,Math.max(Z,.9));return}
  }
  const r=regions.find(r=>unitsFor().includes(r.k)&&(dist(p,r.a)<16/Z||inside(r,p)))
  if(r){zone=r.k;tab=2;open();showArea(zone)}else closePanel()
 }
 function inside(r,p){c.save();c.resetTransform();const yes=c.isPointInPath(r.path,p.x,p.y);c.restore();return yes}
 const opt=(n,name,p)=>'<option value="'+n+'" '+(n===p?'selected':'')+'>'+esc(name)+'</option>'
 const buttons=()=>'<div class="flex">'+btn('natBig','מפה מלאה','map')+btn('natOff','כיבוי השכבה','close')+'</div>'
 const count=i=>rows[i][1]==null?'ללא מניין בטבלה 5':rows[i][1]+' תצפיות היסטוריות'
 const option=i=>opt(i,rows[i][0],id)
 const picks=[0,141,1,4,20,10,11,5,2,3,18,30,79,31]
 const groups=[...new Set(rows.map(r=>r[3]))]
 const choose=()=>'<select id="natSpecies" aria-label="בחירת בעל חיים"><optgroup label="מינים בולטים">'+picks.map(option).join('')+'</optgroup>'+groups.map(g=>'<optgroup label="'+g+'">'+rows.map((r,i)=>i).filter(i=>!picks.includes(i)&&rows[i][3]===g).sort((a,b)=>rows[a][0].localeCompare(rows[b][0],'he')).map(option).join('')+'</optgroup>').join('')+'</select>'
 function forecast(){
  return choose()+'<div class="natSky"><div><strong id="natTime" dir="ltr"></strong><input type="date" aria-label="תאריך בישראל" id="natDate" min="2000-01-01" max="2100-12-31" value="'+date+'"><button data-a="natNow">עכשיו</button></div>'+
   '<div class="natBars" id="natBars" dir="ltr"></div><input type="range" aria-label="שעה בישראל" id="natHour" min="0" max="1425" step="15" value="'+t+'" dir="ltr"><div id="natLight"></div></div>'+
   '<div id="natSummary" aria-live="polite"></div>'+buttons()+'<div class="small">שעה בישראל · הערכת פעילות לפי אור ועונה. הצבע משלב אותה עם התאמת השטח, בקירוב של 100 מ׳. אין מידע בזמן אמת או הסתברות מדודה. לחיצה על המפה בודקת תא.</div>'+
   (id===0?btn('gazelle','מודל הצבאים ויומן תצפיות','track'):'')+btn('natTab','איך חושבה ההערכה?','','3')
 }
 const rank=x=>x>.50?'גבוהה':x>.22?'בינונית':x>.02?'נמוכה':'נמוכה מאוד'
 function update(){
  refresh()
  if(!$('natSummary'))return
  const p=m.profile(id),f=m.cycle(id,date,t),sun=GazelleModel.sun(date)
  $('natTime').textContent=clock(t)
  $('natLight').innerHTML='<span>חצות</span><span>זריחה '+clock(sun.rise)+' · שקיעה '+clock(sun.set)+'</span><span>חצות</span>'
  $('natBars').innerHTML=Array.from({length:48},(_,i)=>'<i class="'+(Math.floor(t/30)===i?'picked':'')+'" style="height:'+Math.round(5+95*m.cycle(id,date,i*30))+'%"></i>').join('')
  const row=rows[id],raw=d.table3.find(r=>r[0]===row[0])
  $('natSummary').innerHTML='<b>פעילות משוערת '+rank(f)+' · '+p.hab+'</b><small>'+p.time+' · '+p.season+'</small>'+
    (field()?'<div class="natKey">התאמה נמוכה<i></i>גבוהה</div>':'<p class="danger">חסר מידע על מים או קרקע מתאימה. מוצגת פעילות כללית בלבד.</p>')+
    (cell&&field()?'<div class="note">בתא שבחרת · התאמה '+rank(values[cell.id]*f)+' · '+(cell.urban>.3?'שטח בנוי':cell.dense>.3?'צמחייה צפופה':cell.grass>.3?'צמחייה נמוכה':'כיסוי מעורב')+' · שיפוע '+Math.round(cell.slope)+'°</div>':'')+
    '<small>'+count(id)+(row[2]?' · '+esc(row[2]):'')+(raw?' · '+raw[2]:'')+'</small>'+
    (p.zones.length?'<div class="natEvidence">בסגול · אזור שתואר בסקר'+p.zones.map(k=>'<button data-a="natZone" data-v="'+k+'">'+k+' '+symbols[k-1]+'</button>').join('')+'</div>':'')+
    (id===141?'<small>נמצאו גללים בחורש המערבי. אין אישור לתצפית ישירה בחזיר.</small>':'')+
    (t<sun.rise||t>=sun.set?'<small class="natWarn">שעות חשכה · לצפייה במפה בלבד. אין לטייל בחורבה בלילה.</small>':'')
 }
 function records(){
  return '<div class="natCall"><b>'+dots.length+' סימונים משוערים במפה</b><small>תרשים 6 · כלל בעלי החיים יחד</small></div>'+
  (symbol?'<div class="note">הסימון שנבחר מייצג נקודה או מקבץ. העיגול להמחשה בלבד. לא ידועים המין, השנה או דיוק המיקום.</div>':'')+
  '<p class="small">הנקודות הסגולות שוחזרו מתרשים מודפס עם חפיפות וללא מקרא מינים. לא ניתן לזהות את כולן. הספירות בטבלה נפרדות מהסימונים במפה.</p>'+
  buttons()+'<input type="search" placeholder="חיפוש ב־'+rows.length+' רשומות בעלי חיים" id="natQuery" aria-label="חיפוש בעל חיים">'+
  '<div id="natRows"></div>'
 }
 function animalList(){
  const q=norm($('natQuery').value)
  $('natRows').innerHTML=rows.map(([name,n,method,kind],i)=>!norm(name+kind).includes(q)?'':'<button class="line" data-a="natSelect" data-v="'+i+'"><span>'+esc(name)+'<small>'+kind+' · '+count(i)+(method?' · '+esc(method):'')+'</small></span><b>חיזוי</b></button>').join('')||'אין התאמה'
 }
 const table=(a,headers)=>'<div class="natTable"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+a.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 function plants(){
  const z=d.units[zone-1]
  return '<select id="natUnit" aria-label="יחידת צומח">'+opt(0,'כל עשר יחידות הצומח',zone)+symbols.map((n,i)=>opt(i+1,(i+1)+' · '+n,zone)).join('')+'</select>'+
  '<small>גבולות חלקיים ומשוערים לפי תרשימים 3 ו־4. השטח השתנה מאז הסקר.</small>'+
  (z?'<b>'+esc(z[1])+'</b><div class="note">'+esc(z[3]||'אין פירוט נפרד של בעלי חיים ביחידה זו.')+'</div>':'')+
  buttons()+(z?'<h3>צמחים ביחידה</h3><p>'+esc(z[2])+'</p>':'')+
  '<h3>רשימת הצמחים · '+d.flora.length+'</h3><input type="search" id="natPlant" aria-label="חיפוש צמח" placeholder="שם, צורת גידול או מעמד"><div id="natMatches"></div>'
 }
 function plantList(){
  const q=norm($('natPlant').value)
  $('natMatches').innerHTML=d.flora.filter(a=>norm(a.join(' ')).includes(q)).map(([n,...info])=>'<div class="natPlant"><b>'+esc(n)+'</b><small>'+esc(info.filter(Boolean).join(' · '))+'</small></div>').join('')||'אין התאמה'
 }
 function source(){
  const titles=['צמחי הסקר','רשומות צומח מהמאגר','בעלי חיים בשטח ובסמוך לו','מינים בסיכון לפי הדוח','תצפיות המרחב מ־1967']
  return '<div class="natCall"><b>רמת בית שמש ה׳2 · נספח 8.4</b><small>תוכנית 102-0909267 · דצמבר 2023</small></div>'+
  link('פתיחת דוח ערכי הטבע המקורי',d.source)+
  '<details open><summary>איך לקרוא את התחזית</summary><p>לכל רשומה הוגדרו חלון פעילות, דגש עונתי ובית גידול משוער. גרף היממה משקלל את התאריך ואת שעות האור בבית נטיף. המפה מכפילה את הפעילות בהתאמה לכיסוי צמחי, שיפוע, דרכים ובינוי. תחזית לילה אינה המלצה לטיול.</p>'+
  '<p>ההנחות כלליות וניסיוניות. אין בסקר דיווחים עם שעה ומיקום לכל מין שיאפשרו לאמן או לאמת אותן. לא הובאו בחשבון מזג אוויר, הפרעות או שינויים מקומיים. גוון כהה אינו מעיד שנצפתה שם חיה. אין להסיק מהעדר צבע שאין חיות.</p></details>'+
  '<details><summary>מיקום הסימונים ואיכות הנתונים</summary><p>התרשים בעמ׳ 28 הותאם לתצלום הלוויין בעזרת התאמת נקודות ציון. זוהו חלק מהעיגולים הצבעוניים, שמייצגים גם מקבצים. ייתכנו טעויות בזיהוי ובמיקום של עשרות מטרים ואף יותר. הסקר מזכיר בעלי חיים ביחידות מסוימות, ללא מיקום מדויק. הגבולות שורטטו בקירוב. אין להשתמש בהם לניווט.</p></details>'+
  '<details><summary>ממצאים והסתייגויות</summary>'+[...d.summary,...d.notes].map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>'+
  '<h3>טבלאות המקור</h3>'+[d.flora,d.table2,d.table3,d.table4,d.table5].map((a,i)=>'<details><summary>'+(i+1)+' · '+titles[i]+' ('+a.length+')</summary>'+table(a,i===0?['מין','צורה','שכיחות','מעמד','מקור','שנה']:i===2?['מין','מחלקה','שימור','מעמד','מקור','שנה']:['שם','מספר'])+'</details>').join('')+buttons()
 }
 function open(){
  if(!on){
   Gazelles.off();setSplit(0);selected=manual=null;on=true
   document.body.classList.add('nature');meter.hidden=false
   if(L>1)changeLayer(0)
  }
  const head='<div class="natTabs">'+tabs.map((k,i)=>'<button data-a="natTab" data-v="'+i+'" aria-pressed="'+(i===tab)+'">'+k+'</button>').join('')+'</div>'
  panel('nature','טבע בבית נטיף','<div id="nat">'+head+[forecast,records,plants,source][tab]()+'</div>',tab===3)
  if(tab===0){
   $('natSpecies').onchange=e=>pick(+e.target.value)
   $('natHour').oninput=e=>{t=+e.target.value;update()}
   $('natDate').onchange=e=>{const a=e.target;if(a.value&&a.validity.valid){date=a.value;update()}else a.value=date}
   update()
  }else if(tab===1){$('natQuery').oninput=animalList;animalList()}
  else if(tab===2){$('natUnit').onchange=e=>selectZone(+e.target.value);plantList();$('natPlant').oninput=plantList}
  refresh()
 }
 function pick(i){id=i;tab=zone=0;cell=null;open();if(!follow)focus(O,Math.min(space().w/1450,space().h/830))}
 function selectZone(k){tab=2;zone=k;open();showArea(zone)}
 Object.assign(actions,{
  nature(){const fresh=!on;open();if(fresh&&!follow)focus(O,Math.min(space().w/1450,space().h/830))},
  natTab(k){tab=+k;zone=0;symbol=null;open();if(tab===2)showArea();else if(tab===1&&!follow)focus(O,Math.min(space().w/3000,space().h/1800))},
  natSelect:k=>pick(+k),natNow(){today();open()},natZone:k=>selectZone(+k),
  natBig(){closePanel();if(tab===2)showArea(zone);else if(tab===1&&!follow)focus(O,Math.min(space().w/3000,space().h/2500))},natOff(){off();closePanel()}
 })
 return {active:()=>on,paint,inspect,off,chip}
})()
