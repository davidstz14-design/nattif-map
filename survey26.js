'use strict'
// Observations, not surveyed routes. Public coordinates in local ITM metres.
// No photos or GPS observations are included. Only the four polylines are
// displayed by default. The two image observations require explicit selection.
const survey26 = [
 {name:'השלוחה אל מרכז החורבה',x:-33,y:-41,
  d:'שני פסי עפר יורדים מהצומת ופונים מזרחה. הסימון נעצר במקום שבו התוואי מיטשטש בין האבנים.',
  path:[[-67,-78],[-66,-68],[-71,-44],[-73,-24],[-71,-18],[-66,-13],[-61,-13],[-47,-17],[-40,-17],[-14,-13],[5,-14],[19,-15]]},
 {name:'הדרך לכיוון עבודות העפר',x:-104,y:-96,
  d:'תוואי רחב ממשיך מהצומת מערבה ומתעקל לצפון־מערב. ייתכן ששימש כלי עבודה. אין להסיק שהוא פתוח למטיילים.',
  path:[[-67,-78],[-85,-79],[-100,-82],[-116,-88],[-125,-94],[-135,-107],[-139,-118]]},
 {name:'הפיצול המערבי בשטח העפר',x:-155,y:-100,
  d:'מהעיקול יוצאת זרוע קצרה מערבה אל קרקע חשופה. ייתכן שזו דרך עבודה זמנית. אין חיבור מוכח מעבר לקצה הקו.',
  path:[[-125,-94],[-145,-97],[-162,-103],[-186,-105]]},
 {name:'עקבות דרך בשולי החורשה',x:6,y:78,weak:true,
  d:'פס בהיר מתעקל סביב הצד המזרחי של קבוצת עצים מדרום לחורבה. הפענוח פחות ודאי וייתכן שמדובר בסימני רכב בלבד.',
  path:[[-14,54],[3,65],[11,73],[22,84],[26,92],[28,102]]}
].map((s,i)=>({...s,id:'trace'+i,shape:new Path2D('M'+s.path.join(' ')),length:5*Math.round(s.path.slice(1).reduce((sum,[x,y],j)=>sum+Math.hypot(x-s.path[j][0],y-s.path[j][1]),0)/5)}))

cats.q=['סימנים לבדיקה','סימנים לא מזוהים בתצלום','#71468f','M7 8a5 5 0 1 1 8 4q-3 1-3 4M12 20v.3']
const surveyAnchor = id=>survey26.find(s=>s.id===id)||DOCS[0][Number(id)-1]
;(()=>{
 const [a,s]=DOCS
 s[86]=['רשות העתיקות · תכנית המכלול המזרחי, איור 2','https://hadashot.iaa.org.il/Images/7146-2.jpg']
 s[87]=['רשות העתיקות · תכנית וחתך הבור F32, איור 21','https://hadashot.iaa.org.il/Images/7146-21.jpg']
 s[88]=['רשות העתיקות · תכנית וחתך הבור בשטח C, איור 9','https://hadashot.iaa.org.il/Images/7097-9.jpg']
 function water(id,parent,code,name,d,r){
   const {x,y,dist,region,rad}=a[parent-1]
   a.push({id,x,y,dist,region,rad,name,code,cat:'w',d,r,era:'תיעוד חפירה מ־2014 · מועד החציבה אינו ידוע',status:'רשות העתיקות · המצב כיום לא אומת',loc:'סימון משותף למכלול החפירה. אי אפשר לקבוע כאן את מיקום הפתח לפי תצלום 2026.'})
 }
 water(164,75,'A-7146 / F12','בור מים במדרון המערבי · F12','בין קירות הטרסה W117 ו־W122 תועד פתח רבוע בנוי אבני שדה. הבור עצמו לא נחפר. בתצלום 2026 ניכר פיתוח נרחב באזור השלוחה.',[77,86])
 water(165,75,'A-7146 / F32','בור מים במדרון הדרומי · F32','בקצה הדרומי של השלוחה תועד בור עם פתח מלבני וספלול לידו. החופרים נמנעו מחפירתו מטעמי בטיחות. זהו בור נפרד מ־F12 באותו דוח.',[77,86,87])
 water(166,39,'A-7097 / C','בור המים הפעמוני · שטח C','בבור החצוב תועדו טיח מודרני, פתח עגול ופתח נוסף סתום. הוא נזכר גם בכרטיס של הבור משטח A, אך תועד בנפרד בשטח C.',[12,88])
 for(const [id,x,y,name,desc] of [
   [167,20,20,'סימן בין האבנים','בקרבת קווי אבן נראה כתם כהה קטן. ייתכן שזה רווח בין אבנים או צל.'],
   [168,74,19,'סימן עגול בצמחייה','כתם כהה ועגול נראה מדרום לקו אבן. ייתכן שזה צמח או צל. האזכור של בורות החורף מתייחס לאזור רחב ואינו מאמת את הזיהוי.']
 ]){
   s[id]=['המרכז למיפוי ישראל · תצלום 2026 ב־GovMap','https://www.govmap.gov.il/?c='+(199546+x)+','+(622724-y)+'&z=13&b=2&sb=20']
   a.push({id,x,y,name,code:'תצ״א '+(id-166),cat:'q',region:0,era:'תצלום אוויר 2026',dist:Math.round(Math.hypot(x,y)),rad:15,r:[id],status:'זיהוי לא ודאי · אין הוכחה לבור מים',loc:'אזור משוער לבדיקת תצלום בלבד. הטווח להמחשה.',d:desc+' בתצלום 2005 אין די פירוט לאימות. אין להתקרב לשטח כדי לבדוק את הסימן.'})
 }
})()
function drawSurvey26(ctx,scale){
 ctx.save()
 for(const s of survey26){
   ctx.strokeStyle='#fffdf3';ctx.lineWidth=(s.weak?4.2:5.3)/scale;ctx.setLineDash([]);ctx.stroke(s.shape)
   ctx.strokeStyle='#6530a1';ctx.lineWidth=(s.weak?2.2:2.9)/scale;ctx.setLineDash((s.weak?[1,5]:[7,5]).map(n=>n/scale));ctx.stroke(s.shape)
 }
 ctx.restore()
}
// All hit tests run in screen coordinates. Prefer point icons over lines.
function traceAt(t){
 if(split||task||!opts.cover||!opts.paths||!opts.survey||!(L===0||L===1&&satTrails))return -1
 let found=-1,best=13
 survey26.forEach((s,i)=>{
  let a
  for(const [x,y] of s.path){
   const b=pr({x,y})
   if(a){
    const u=b.x-a.x,v=b.y-a.y
    const f=clamp(((t.x-a.x)*u+(t.y-a.y)*v)/(u*u+v*v),0,1)
    const delta=Math.hypot(t.x-a.x-f*u,t.y-a.y-f*v)
    if(delta<best){found=i;best=delta}
   }
   a=b
  }
 })
 return found
}
