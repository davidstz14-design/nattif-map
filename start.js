'use strict'
let offlineState='checking',reg=null
const versions={checking:'בודק שמירה',loading:'מוריד מפה',ok:'זמין בלי רשת',failed:'שמירה חוזרת',none:'בלי הורדה'}
function offlineLabel(k){
 offlineState=k
 $('offline').classList.toggle('ok',k==='ok')
 $('offline').innerHTML=svg(k==='ok'?'done':'save')+versions[k]
 if(openPage==='offline')offline()
}
function offline(){
 panel('offline','לפני שיוצאים לשטח','<h2>'+versions[offlineState]+'</h2><p>'+(offlineState==='ok'?'קובצי המפה, הסקר, הלוויין והתמונות אומתו במטמון במכשיר הזה. אפשר לפתוח את המפה מחדש בלי חיבור. תצלומי GovMap והקישורים החיצוניים דורשים רשת.':'שמור את מפות השטח, הלוויין, הסקר, המנדט וגלריית התמונות. תצלומי GovMap דורשים רשת. המתן לאישור ״זמין בלי רשת״ לפני היציאה. נדרש חיבור ראשוני וכ־6 מ״ב פנויים.')+'</p>'+btn('install','בדיקת קבצים והורדה חוזרת','save','','primary')+'<h3>התקנה באייפון</h3><ol><li>פתח את האתר ב־Safari ולחץ על שיתוף.</li><li>בחר ״הוסף למסך הבית״ ופתח מהסמל החדש.</li><li>המתן לאישור הירוק גם בפתיחה מהסמל. בדוק פתיחה במצב טיסה לפני היציאה.</li></ol><div class="note">אם הקישור נפתח בתוך אפליקציה אחרת, העתק אותו ל־Safari. הדפדפן עלול לפנות אחסון כשחסר מקום.</div><h3>המיקום נשאר אצלך</h3><p>איתור מפעיל התראות והקלטה מקומית אוטומטית כברירת מחדל. אפשר לשנות ב״התראות בורות״ וב״מסלול״. החזרה למפה באותה לשונית עשויה לחדש טיול פעיל. עדכוני מיקום והתרעות נפסקים כשהמפה מוסתרת. העיגול הכחול מראה את הדיוק המשוער. נקודה אפורה מציינת מדידה ישנה. גרירה משחררת את המעקב. ״עצור״ מפסיק עדכונים.</p><p>היומן נשמר באחסון המקומי של כתובת האתר. אין חשבון, סנכרון לשרת או כלי ניתוח. האחסון אינו מוצפן בידי האפליקציה. השתמש במכשיר אישי ובצע גיבוי לפני החלפת דפדפן, מחיקה או מעבר לכתובת אחרת.</p>'+btn('diary','פתיחת היומן','book'),true)
}
function checkOffline(worker,repair=false){
 if(!worker)return
 const channel=new MessageChannel()
 const timer=setTimeout(()=>offlineLabel('failed'),95000)
 channel.port1.onmessage=e=>{clearTimeout(timer);offlineLabel(e.data?'ok':'failed')}
 worker.postMessage({cmd:repair?'repair':'verify'},[channel.port2])
}
async function install(repair=false){
 if(!isSecureContext||!('serviceWorker' in navigator)){offlineLabel('none');return}
 offlineLabel('loading')
 try{
 reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
 const worker=reg.installing||reg.waiting
 if(worker)worker.addEventListener('statechange',()=>{if(worker.state==='redundant')offlineLabel('failed');if(worker.state==='activated')checkOffline(worker)})
 if(reg.active&&!worker)checkOffline(reg.active,repair)
 else if(!reg.active)navigator.serviceWorker.ready.then(r=>checkOffline(r.active,repair))
 }catch{offlineLabel('failed')}
}
Object.assign(actions,{offline,install(){if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});install(true)}})
function boot(){
 Terra.init(LAND,LAND.roads)
 applyFilters();gpsPanel();tick();nav('map');changeLayer(0)
 resize();if(location.hash==='#survey26')actions.trace('all');if(location.hash==='#nature')actions.nature();else if(location.hash==='#gazelles')actions.gazelle?.();render();$('loading').hidden=true
 if('ResizeObserver' in window)new ResizeObserver(resize).observe(M)
 window.addEventListener('resize',resize)
 document.fonts.ready.then(draw)
 install()
 window.Retrace?.restore()
 if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('controllerchange',()=>checkOffline(navigator.serviceWorker.controller))
}
window.addEventListener('hashchange',()=>{if(location.hash==='#nature')actions.nature();else if(location.hash==='#gazelles')actions.gazelle?.();else if(location.hash==='#survey26')actions.trace('all');else if(category==='trace')actions.clear()})
try{boot()}catch(e){$('loading').querySelector('span').textContent='הטעינה לא הושלמה. בדוק חיבור ונסה שוב.';console.error(e)}
