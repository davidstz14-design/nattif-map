'use strict';
// Reverse navigation follows a frozen outbound prefix. New fixes may extend the journal,
// but never the reference path. All coordinates and chain distances are in metres.
(()=>{
 const key='beit-nattif:reverse'
 let trail=null,mark=null
 const hud=document.createElement('div')
 hud.id='backTrail';hud.hidden=true
 hud.innerHTML='<button data-a="backInfo"><span id="backLabel"></span><small id="backHint"></small></button><button data-a="backEnd" aria-label="סיום מצב חזרה">'+svg('close')+'</button>'
 $('top').append(hud)
 function running(id){return !!trail&&(!id||id===trail.id)}
 function control(id){
  if(running(id))return btn('backInfo','מצב חזרה פעיל · פרטים וסיום','track','','primary')
  const restart=id==='active'&&J.active?.turn&&J.active.points.length>J.active.turn
  return '<button class="btn backStart" data-a="backStart" data-v="'+esc(id)+'" '+(id==='active'?'id="backNow"':'')+(findTrack(id)?.points.length>=2?'':' disabled')+'>'+svg('track')+(restart?'חזרה מנקודת הסיבוב השמורה':'חזרה בעקבות המסלול')+'</button>'+
    (restart?btn('backReset','קביעת נקודת סיבוב חדשה כאן','track'):'')
 }
 function remember(){
  try{
   if(!trail){sessionStorage.removeItem(key);return}
   const {id,uid,n,i}=trail
   sessionStorage.setItem(key,JSON.stringify({id,uid,n,i,time:Date.now()}))
  }catch{}
 }
 function end(){
  if(!trail)return
  trail=mark=null;hud.hidden=true;document.body.classList.remove('retracing');remember()
  if(!J.active||J.active.paused)dark()
  draw()
 }
 function begin(id,t,n,i=n-1){
  const pts=t.points.slice(0,n),meters=[0],origin=[0]
  for(let k=1;k<n;k++){
   meters.push(meters[k-1]+(pts[k].gap?0:dist(pts[k],pts[k-1])))
   origin.push(pts[k].gap?k:origin[k-1])
  }
  trail={id,uid:t.id,n,i,pts,meters,origin,name:t.name}
  mark=null;hud.hidden=false;document.body.classList.add('retracing')
  showTrack=null;remember();update();draw()
 }
 function restore(){
  restoreRecording()
  try{
   const r=JSON.parse(sessionStorage.getItem(key)),t=r&&findTrack(r.id)
   if(!t||t.id!==r.uid||!Number.isInteger(r.n)||r.n<2||r.n>t.points.length||
      !Number.isInteger(r.i)||r.i<0||r.i>=r.n||Date.now()-r.time>21600000)return
   window.Nature?.off();window.Gazelles?.off()
   begin(r.id,t,r.n,r.i)
   if(!live){live=first=follow=true;type='gps';if(!document.hidden)observe();gpsPanel()}
   keepScreen()
  }catch{}
 }
 function text(title,hint,warn=true){
  $('backLabel').textContent=title;$('backHint').textContent=hint
  hud.classList.toggle('warning',warn)
 }
 // Only match the next nearby portion, in order. At a break the user has
 // to identify the earlier segment independently before continuing.
 function update(){
  if(!trail)return
  mark=null
  if(!usable()||fix.accuracy>25)return text('חזרה · ממתינים למיקום מדויק','אין עדכון התקדמות כרגע')
  const {pts,meters,origin,i}=trail
  const lo=origin[i]
  let best=i,nearest=dist(fix,pts[i]),along=meters[i]
  for(let j=i;j>lo&&meters[i]-meters[j]<=60;j--){
   const a=pts[j],b=pts[j-1],dx=b.x-a.x,dy=b.y-a.y
   const fraction=clamp(((fix.x-a.x)*dx+(fix.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1)
   const d=Math.hypot(fix.x-a.x-fraction*dx,fix.y-a.y-fraction*dy)
   if(d+.5<nearest){
    along=meters[j]-fraction*(meters[j]-meters[j-1])
    best=fraction>=.999?j-1:j
    nearest=d
   }
  }
  const radius=clamp(fix.accuracy+4,9,18)
  if(nearest>radius)return text('אין התאמה לעקבות הקרובים','יש לבדוק את המיקום והשביל · פרטים')
  if(best!==i){trail.i=best;remember()}
  if(best===lo||along-meters[lo]<4&&dist(fix,pts[lo])<=radius){
   if(best!==lo){trail.i=lo;remember()}
   if(lo)return text('כאן יש פער בהקלטה','אין נתיב מחבר · לחצו לפרטים')
   return text('ליד תחילת המסלול','יש לוודא את המקום בשטח · כ־'+fmt(dist(fix,pts[lo])),false)
  }
  let target=best-1
  while(target>lo&&along-meters[target]<Math.max(12,fix.accuracy))target--
  mark=pts[target]
  const remaining=along-meters[lo]
  text('חזרה · כ־'+fmt(dist(fix,mark))+' לסימון הצהוב', 'נותרו כ־'+fmt(remaining)+(lo?' עד לפער בהקלטה':' לאורך המסלול להתחלה'),false)
 }
 function paint(){
  if(!trail)return false
  const {pts,n,id}=trail
  drawLine(pts,'#48229f')
  const leg=id==='active'?J.active?.points.slice(n-1):J.active?.points
  if(leg?.length>1){
   c.save();c.beginPath()
   leg.forEach((p,k)=>{const q=pr(p);if(!k||p.gap)c.moveTo(q.x,q.y);else c.lineTo(q.x,q.y)})
   c.lineWidth=3;c.strokeStyle='#d3331b';c.setLineDash([7,6]);c.stroke();c.restore()
  }
  let last=null
  for(let k=n-1;k>=0;k--){
   const q=pr(pts[k])
   if(!last||dist(last,q)>26||pts[k].gap||pts[k+1]?.gap){
    if(q.x>-12&&q.y>-12&&q.x<W+12&&q.y<H+12)dot(q.x,q.y,3,'white','#48229f',2)
    last=q
   }
  }
  const a=pr(pts[0]);dot(a.x,a.y,9,'#00715a','white',3)
  if(mark){const p=pr(mark);dot(p.x,p.y,11,'#ffdc46','#21183c',3);dot(p.x,p.y,3,'#21183c')}
  return true
 }
 Object.assign(actions,{
  backReset(){
   if(!J.active||J.active.points.length<2)return
   if(!J.markTurn())return toast(J.error)
   actions.backStart('active')
  },
  backStart(id){
   const t=findTrack(id)
   if(!t||t.points.length<2)return toast('דרושות שתי דגימות לפחות')
   if(id==='active'&&!t.turn&&!J.markTurn())return toast(J.error)
   window.Nature?.off();window.Gazelles?.off();setSplit(0)
   begin(id,t,t.turn||t.points.length)
   locate()
   if(!trail)return
   if(!usable()){fit(trail.pts);follow=first=true}
   keepScreen();toast('סגול · עקבות ההלוך. אין לחצות שטח לא מוכר או פער בהקלטה.',6000)
  },
  backInfo(){
   if(!trail)return
   const {name,i,origin}=trail,lo=origin[i]
   dialog('<h2>חזרה · '+esc(name)+'</h2><p>סגול מסמן את הדרך שהוקלטה, ירוק את ההתחלה ואדום מקווקו את ההקלטה החדשה. המרחק לצהוב הוא בקו ישר לנקודה קודמת. המרחק שנותר מחושב לאורך העקבות.</p>'+
    '<div class="danger">המיקום משוער. יש להישאר בשביל מוכר. אין ללכת בקו ישר אל הסימון או לחצות פער לפי המפה. אם אי אפשר לזהות את השביל בחושך, עצרו במקום בטוח.</div>'+
    (lo&&i===lo?'<p>אפשר לחזור למעקב רק לאחר זיהוי עצמאי של קצה המקטע הקודם בשטח.</p>'+btn('backJoin','בדיקת התאמה לקצה הקודם'):'')+
    btn('backView','הצגת העקבות במפה','map')+btn('backCenter','מרכוז עליי','gps')+btn('backEnd','סיום מצב חזרה בלבד','','','primary'))
  },
  backJoin(){
   if(!trail)return
   const {i,pts,origin}=trail
   if(!i||origin[i]!==i||!usable()||fix.accuracy>20||dist(fix,pts[i-1])>12){
    $('dialogBody').querySelector('.danger').textContent='אין התאמה מדויקת לקצה הקודם. אין לחצות פער לפי המפה.'
    return
   }
   trail.i--;remember();$('dialog').close();update();draw()
  },
  backView(){if(trail){$('dialog').close();closePanel();fit(trail.pts)}},
  backCenter(){$('dialog').close();locate()},
  backEnd(){$('dialog').close();end();if(openPage==='track')track();toast('מצב החזרה הסתיים. עדכוני המיקום נשארו פעילים.')}
 })
 window.Retrace={running,control,end,restore,update,paint}
})()
