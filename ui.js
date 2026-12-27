'use strict'
const actions={},navLabels=['gazelle','map','search','pin','track','diary']
const region=['בתוך הקו','בשולי הקו','בסביבה'],periods=['כל התקופות','ברונזה וברזל','בית שני והלניסטית','רומית','ביזנטית','מוסלמית קדומה וממלוכית','עות׳מאנית','המנדט','ימינו','ללא תיארוך ברור']
const terms=[null,/ברונזה|ברזל/,/בית השני|בית שני|חשמונא|הלניסט/,/רומי|בר כוכבא/,/ביזנט/,/אומיי|עבאס|ממלוכ|מוסלמ/,/עות׳מא/,/מנדט/,/ימינו|זמננו|מודרני/,/ללא|לא ידוע|אינו|חלקי|מספר תקופות|שלבים/]
const btn=(a,t,k='',value='',cls='')=>'<button type="button" class="btn '+cls+'" data-a="'+a+'" data-v="'+esc(value)+'">'+(k?svg(k):'')+t+'</button>'
const link=(title,url)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(title)+'</a>'
const picture=p=>Object.keys(GALLERY).filter(k=>GALLERY[k].ids.includes(p.id)).sort(k=>k==='ch80'?-1:0)
const photo=k=>'<button class="photo" data-a="photo" data-v="'+k+'"><img loading="lazy" src="images/'+GALLERY[k].file+'" alt="'+esc(GALLERY[k].caption)+'"><small>'+esc(GALLERY[k].caption)+' · '+(GALLERY[k].year||'')+'<br>'+esc(GALLERY[k].author)+' · '+esc(GALLERY[k].license)+'</small></button>'
function row(p){
 const pin=p.private,k=pin?(p.kind==='cistern'?'w':'addpin'):p.cat,key=pin?null:picture(p)[0]
 return '<button class="line" data-a="'+(pin?'point':'detail')+'" data-v="'+esc(p.id)+'">'+(key?'<img alt="" loading="lazy" src="images/'+GALLERY[key].file+'">':'<i class="ico" style="background:'+(pin?'#b53654':cats[k][2])+'">'+svg(k)+'</i>')+'<span>'+esc(p.name)+'<small>'+(pin?'נקודה שלי':region[p.region]+' · <bdi>'+esc(p.code)+'</bdi>')+(fix&&geoAge()<30?' · כ־'+fmt(Math.round(dist(fix,p)/10)*10)+' ממני':'')+'</small></span>'+(!pin&&J.visitedAt(p.id)?svg('done'):'')+'</button>'
}
let toastClock=0,lastAction='',lastList=[],lastScroll=0
function toast(s,t=3150){clearTimeout(toastClock);$('msg').textContent=s;$('msg').hidden=false;toastClock=setTimeout(()=>$('msg').hidden=true,t)}
function dialog(t){$('dialogBody').innerHTML=t;if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0}
function nav(k){$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.a===k))}
function panel(id,title,html,full=false){
 endTask();openPage=id;nav(navLabels.includes(id)?id:'map')
 $('title').textContent=title;$('inner').innerHTML=html;$('panel').hidden=false;$('panel').classList.toggle('full',full);document.body.classList.add('showpanel');$('inner').scrollTop=0;draw()
}
function closePanel(){openPage='';$('panel').hidden=true;document.body.classList.remove('showpanel');selected=manual=null;nav('map');draw()}
function clearFilter(){query='';category='';scope=era=0;applyFilters()}
function norm(t){return t.toLowerCase().replace(/[\u0591-\u05c7׳״’'\s.\-–־/]/g,'')}
const themes={
 cistern:['בורות ומאגרי מים','#127cad',p=>p.cat==='w'&&/(^| )(ה?בור(ות)?|מאגר)( |$)/.test(p.name)||[10,43,74,75,110,112].includes(p.id)],
 walls:['קירות וטרסות','#9c542e',p=>[29,30,58,71,79,80,82,90].includes(p.id)],
 press:['גתות','#788337',p=>/(^| )[מהו]*גת( |$)/.test(p.name)]
}
function applyFilters(){
 let key=norm(query)
 shown=items.filter(p=>(p.cat!=='q'||category==='q')&&(!key||norm([p.name,p.code,p.d,p.era,cats[p.cat][1]].join(' ')).includes(key))&&(!category||p.cat===category||themes[category]?.[2](p))&&(!scope||(scope===3?p.cat==='p':scope===4?J.visitedAt(p.id):p.region===scope-1))&&(!era||terms[era].test(p.era)))
 let chips=[['','הכול'],['w','מים'],['c','מערות'],['f','חקלאות'],['h','יישוב'],['p','ציבורי'],['i','מלאכה'],['m','מקומות']]
 if(themes[category])chips.unshift([category,themes[category][0]+' · '+shown.length])
 $('chips').innerHTML=(scope||query||era?'<button class="on" data-a="clear">'+svg('close')+shown.length+' תוצאות</button>':'')+Nature.chip()+Wells.chip()+'<button data-a="scan" class="scanBtn">סקר 2026</button>'+(category==='q'?'<button class="on" data-a="clear">סימנים לבדיקה ×</button>':'')+chips.map(([k,n])=>'<button class="'+(k===category?'on':'')+'" data-a="chip" data-v="'+k+'">'+(k?'<i class="color" style="background:'+(cats[k]?.[2]||themes[k][1])+'"></i>':'')+n+'</button>').join('')
 draw()
}
function search(){
 if(category==='trace')clearFilter()
 selected=null;manual=null
 const option=(k,n,i)=>'<option value="'+i+'" '+(i===k?'selected':'')+'>'+n+'</option>'
 panel('search','גילוי במפה','<div id="query"><input type="search" id="q" placeholder="שם אתר, ממצא או מספר חפירה" aria-label="חיפוש" value="'+esc(query)+'"></div><div class="flex"><select aria-label="תחום" id="sc">'+['כל האזור','בתוך הקו','בשוליים','ציבורי','ביקרתי'].map((n,i)=>option(scope,n,i)).join('')+'</select><select aria-label="תקופה" id="era">'+periods.map((n,i)=>option(era,n,i)).join('')+'</select></div><select id="cat" aria-label="סוג ממצא"><option value="">כל הממצאים</option>'+Object.entries(cats).map(([k,v])=>option(category,v[1],k)).join('')+Object.entries(themes).map(([k,v])=>option(category,v[0],k)).join('')+'</select><div class="flex"><button class="btn primary" data-a="apply" id="nresults"></button>'+btn('reset','נקה סינון')+'</div><div id="results"></div>',true)
 function update(){applyFilters();$('nresults').textContent='הצג במפה ('+shown.length+')';let arr=shown.slice()
 if(fix&&geoAge()<30)arr.sort((a,b)=>dist(a,fix)-dist(b,fix))
 $('results').innerHTML=arr.map(row).join('')||'<div class="note">אין התאמות. נסה להסיר אחד מהמסננים.</div>'}
 $('q').oninput=e=>{query=e.target.value;update()}
 $('sc').onchange=e=>{scope=+e.target.value;update()};$('era').onchange=e=>{era=+e.target.value;update()};$('cat').onchange=e=>{category=e.target.value;update()};update()
}
function showCluster(list){
 if(list.length===1)return list[0].private?point(list[0].id):detail(list[0].id)
 lastList=list;selected=manual=null
 const apart=list.some(p=>dist(list[0],p)>2)
 panel('cluster',list.length+' רשומות כאן',(apart?btn('spread','התמקד באזור','focus'):'<div class="note">לרשומות האלה מיקום ייחוס משותף. חלקן מתייחסות למתחם שלם.</div>')+'<div>'+list.map(row).join('')+'</div>')
 if(mobile())focus(list[0],Z)
}
function detail(id){
 let p=byId(id);if(!p)return
 if(openPage!=='detail'){lastAction=openPage;lastScroll=$('inner').scrollTop}
 if(p.cat!=='q'&&(category==='q'||category==='trace'))clearFilter()
 if(p.cat==='q'&&category!=='q'){category='q';query='';scope=era=0;opts.poi=true;applyFilters()}
 selected=p;manual=null;let keys=picture(p)
 panel('detail',cats[p.cat][1],'<div class="tag">'+svg(p.cat)+region[p.region]+' · <bdi>'+esc(p.code)+'</bdi></div><h2>'+esc(p.name)+'</h2><p class="small">'+esc(p.era)+'</p><div class="flex">'+(p.cat==='q'?'':btn('visit',J.visitedAt(id)?'סומן כביקור':'ביקרתי כאן',J.visitedAt(id)?'done':'check',id,J.visitedAt(id)?'':'primary'))+btn('look','מיקוד במפה','focus')+'</div>'+btn('air','תצלום אוויר באזור האתר · GovMap','photo',id,'primary')+'<p>'+esc(p.d)+'</p>'+(keys.length?photo(keys[0])+'<small>'+esc(GALLERY[keys[0]].note)+'</small>':'')+'<div class="card"><b>'+esc(p.status)+'</b><p>'+esc(p.loc)+'</p><small>המרחק ממרכז הסימון כ־'+fmt(Math.round(p.dist/10)*10)+'. הקו המקווקו ממחיש אי־ודאות במיקום, ואינו גבול מדוד.</small></div>'+(p.cat!=='p'?'<div class="danger">מיקום למחקר בלבד. אין להתקרב לפתחי בורות או להיכנס לחפירות ולמערות.</div>':'<div class="note">בדוק את תנאי הגישה והשילוט ביום הביקור.</div>')+keys.slice(1).map(photo).join('')+'<h3>לעיון במקור</h3>'+p.r.map(j=>'<div>'+link(...sources[j])+'</div>').join('')+(AIR.ids.includes(p.id)?'<div>'+link(AIR.caption,AIR.url)+'</div>':'')+(p.id<=13?'<div>'+link('תצלום אוויר מ־1958 עם סימוני החפירה · איור 10','https://hadashot.iaa.org.il/Report_Detail.aspx?id=26136')+'</div>':'')+btn('return','חזרה לרשימה'))
 focus(p,clamp(Math.min(space().w,space().h)/Math.max(3.4*p.rad,160),.52,3))
}
function scanPanel(index=-1){
 const lines=survey26.map((s,i)=>'<article id="traceCard'+i+'"><b><span class="traceNum">'+(i+1)+'</span>'+s.name+'</b><small>כ־'+s.length+' מ׳ · '+(s.weak?'ודאות נמוכה':'תוואי נראה בתצלום')+'</small><p>'+s.d+'</p><div class="flex">'+btn('trace','מיקוד במפה','focus',i)+btn('air','תצ״א','photo',s.id)+'</div></article>').join('')
 panel('scan','פענוח תצלומי 2026','<div class="study26"><h3>4 קטעי דרך ליד החורבה</h3><p>הקו הסגול מסמן תוואי משוער בתצלום. קו מנוקד מסמן זיהוי פחות ודאי. העבירות והיתר המעבר לא נבדקו.</p>'+btn('trace','הצג את ארבעת הקטעים','map','all','primary')+lines+
 '<h3>שני סימנים לבדיקה</h3><p>אלה כתמים שזוהו בתצלום בלבד. אין ראיה שהם פתחי בורות. הם מוסתרים במפה הרגילה.</p>'+btn('showQuestions','הצג סימני שאלה במפה','focus')+[167,168].map(i=>row(byId(i))).join('')+
 '<h3>בורות מים מדוחות חפירה</h3><p>שלוש רשומות נפרדות בשני מתחמים. כל סמל ממוקם במרכז המשוער של המתחם. מצב הפתחים כיום אינו ידוע.</p>'+[164,165,166].map(i=>row(byId(i))).join('')+'</div>',true)
 if(Number.isInteger(index)&&index>=0){
  const el=$('traceCard'+index)
  if(el){el.style.boxShadow='inset 0 0 0 2px #7445a4';el.scrollIntoView({block:'nearest'})}
 }
}
function fieldKey(){
 return '<section class="fieldKey"><h3>מפת השטח · 2026</h3><p>לחיצה על הכפתור במפה מחליפה בין העדכון למפה הקודמת באותו זום.</p><div><i></i>ירוק כהה יותר מסמן אות צמחייה חזק יותר</div><div><i></i>שטח עפר משוער בצפון־מערב</div><div><i></i>דרכי עפר בסביבת ההסתעפות</div><div><i></i>שביל צר לפי המיפוי הקיים</div><div><i></i>תוואי ממופה באזור עפר, העבירות לא אומתה</div><div><i></i>תוואי מתצלום 2026 · העבירות לא נבדקה</div>'+btn('scan','סקר 2026 · דרכים ובורות','search')+'<small>הצבעים מבוססים על הערכה מתצלומי 2026. הם אינם מעידים על בטיחות או על היתר מעבר.</small>'+btn('fieldView','הצג מפת שטח 2026','map','','primary')+'</section>'
}
function fieldMode(on){
 opts.cover=on
 const b=$('fieldSwitch')
 b.setAttribute('aria-pressed',String(on))
 b.querySelector('span').textContent=on?'שטח 2026':'מפה קודמת'
 draw()
}
function layersUI(){
 panel('layers','מפות ושכבות','<div class="layers">'+layers.map((n,j)=>'<button class="'+(L===j?'on':'')+'" data-a="layer" data-v="'+j+'"><img alt="" src="'+['terrain.png','tiles/9784-6669.jpg','images/mandate.jpg','images/pef.jpg'][j]+'"><b>'+n+'</b></button>').join('')+'</div>'+fieldKey()+aerialControls().replace('<h3>מפות במכשיר</h3>','')+'<section class="survey"><h3>סקר ממצאים</h3><p class="small">סינון לפי תיאורי הסקר. סמל מסמן אזור משוער, לא פתח מדויק.</p><div class="flex">'+Object.entries(themes).map(([k,v])=>btn('survey',v[0],'',k)).join('')+'</div></section>'+satControls()+btn('split',split?'סיום השוואה':'השוואה בגרירה מול מפת השטח','drag')+'<div class="small">שכבת הלוויין מתאימה לסקירה אזורית. מפות הסקר והמנדט מעוגנות בקירוב. מחוץ לגיליון תראה את מפת השטח.</div><div>'+Object.entries({survey:'תוואים סגולים מתצלום 2026',poi:'אתרים וממצאים',names:'שמות הממצאים',bound:'גבול המחקר האדום',notes:'נקודות אישיות',paths:'דרכי עפר ושבילים',contours:'קווי גובה',streets:'כבישים ורחובות',labels:'כיתובי התבליט'}).map(([k,n])=>'<label class="opt">'+n+'<input type="checkbox" data-option="'+k+'" '+(opts[k]?'checked':'')+'></label>').join('')+'</div>'+btn('gallery','גלריית תצלומים','photo')+btn('info','מקרא וקרדיטים'),true)
 $('inner').insertAdjacentHTML('afterbegin','<div class="flex">'+btn('nature','טבע וחיזוי','layers')+btn('wellSettings','התראות בורות','w')+'</div>')
 bindSatControls()
}
function info(){
 panel('info','מדריך ומקורות','<h2>בית נטיף</h2><p>166 רשומות ב־144 נקודות ייחוס מדרום לרמת בית שמש. לחיצה על סמל פותחת תיאור ומקורות. מספר קטן מציין כמה רשומות מקובצות. סימן ירוק מציין ביקור אישי במקבץ.</p><div class="card">'+Object.values(cats).map(([n,l,color])=>'<div><span style="color:'+color+'">● </span>'+l+'</div>').join('')+'</div><p>הקו האדום מתאר כ־443 דונם ששוחזרו בעזרת 18 כיכרות. נקודות ייחוס יכולות לייצג חלקה או מתחם שלם. לחלק מהסמלים יש כמה תיאורים. הסינון לפי תקופה כולל תיארוך משוער וחרסים במילוי.</p><p>מרכז המפה ברשת ישראל החדשה הוא <bdi>199546 / 622724</bdi>. הצפון למעלה. דרכים מקווקוות בחום, ערוצי זרימה בכחול וקווי גובה כל 10 מ׳. דגמי צומח הם מילוי קרטוגרפי בלבד.</p><div class="danger">המפה אינה מפת בטיחות או אישור כניסה. יש להיצמד לדרכים מותרות ולשילוט, ולהימנע מבורות, מערות ושטחי חפירה. אל תסמוך על דיוק המיקום כדי להתקרב לשפה.</div>'+btn('gallery','תצלומי שטח ומפות','photo')+btn('offline','שמירה במכשיר ופרטיות','save')+'<h3>מפת השטח המעודכנת</h3><p>במרכז החורבה הושוו דרכי העפר והשטחים החשופים לתצלום 2026 ב־GovMap. כיסוי הצומח הוערך לפי החזר אור אדום ותת־אדום משלושה מועדים ב־2026, ברזולוציית מקור של 10 מ׳. גבולות הצבע מקורבים. התוואים הסגולים הם פענוח מקורב של תצלום 2026. שני סימני השאלה בסקר נפרדים מקטלוג הבורות. שאר הדרכים, השבילים ותחומי האתרים הם מנתוני OpenStreetMap. הקו הכתום המקווקו מציין חפיפה עם אזור עפר משוער, לא חסימה מוכחת. ההצללה וקווי הגובה מבוססים על מודל הגובה הקיים.</p><p class="small" dir="ltr">Contains modified Copernicus Sentinel data 2026 · Sentinel-2 L2A · 17 Mar, 29 May, 25 Dec · Earth Search / AWS. OSM derivatives in cover26.js, ODbL.</p><h3>שכבות ורישיונות</h3><p>תצלומי האוויר מוצגים דרך GovMap רק בפתיחה יזומה. המרכז למיפוי ישראל מקבל בקשת דפדפן רגילה למיקום ציבורי מהקטלוג. תצלומי הרשת אינם נשמרים בחבילת השטח. ההשוואה ממקמת את שתי המפות באותו מרכז ובאותו זום. אין להסיק ממנה מידות מדויקות או לזהות בור על סמך כתם.</p><p class="small" dir="ltr">'+link('© OpenStreetMap contributors · ODbL','https://www.openstreetmap.org/copyright')+' · Extracted road, building and land cover data in '+link('land.js','./land.js')+'.</p><p dir="ltr" class="small">Modified Copernicus DEM data © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. DSM GLO-30, resampled from ~30 m.</p><p dir="ltr" class="small">'+link('Sentinel-2 cloudless 2024','https://s2maps.eu/')+' by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024). '+link('CC BY-NC-SA 4.0','https://creativecommons.org/licenses/by-nc-sa/4.0/')+'. Regional imagery for non-commercial use. Optional local contrast and sharpening under the same license.</p><p>'+link('Heebo · SIL OFL','Heebo-OFL.txt')+'</p><details><summary>מקורות המחקר</summary>'+Object.values(sources).map(r=>'<p style="margin-top:10px">'+link(...r)+'</p>').join('')+'</details>',true)
}
Object.assign(actions,{
 scan:scanPanel,
 trace(k){
  closePanel();fieldMode(true);opts.survey=opts.paths=opts.poi=true;changeLayer(0)
  query='';scope=era=0;category='trace';applyFilters()
  $('chips').scrollLeft=0;$('chips').innerHTML=Nature.chip()+Wells.chip()+'<button data-a="scan" class="scanBtn">סקר 2026</button><button data-a="clear" class="on">חזרה לכל האתרים ×</button>'
  const p=survey26[+k],w=space().w
  focus(p||{x:-74,y:-9},p?Math.min(3.6,w/145):Math.min(2.5,w/285))
  toast((p?p.name:'תוואים מתצלום 2026')+' · העבירות לא נבדקה')
 },
 showQuestions(){closePanel();fieldMode(true);changeLayer(0);opts.poi=true;category='q';query='';scope=era=0;applyFilters();focus({x:47,y:20},Math.min(4,space().w/95));toast('סימנים לא מזוהים בתצלום בלבד')},
 fieldSwitch(){fieldMode(!opts.cover)},
 fieldView(){closePanel();fieldMode(true);changeLayer(0)},
 map(){closePanel();if(category==='trace')clearFilter();endTask();setSplit(0);if(!follow)home()},
 close:closePanel,expand(){ $('panel').classList.toggle('full');draw() },dismiss(){ $('dialog').close() },
 wide(){closePanel();endTask();home(true)},home(){closePanel();endTask();home()},plus(){zoom(1.5,undefined,true)},minus(){zoom(1/1.5,undefined,true)},
 info,search,clear(){closePanel();clearFilter();home()},reset(){clearFilter();search()},apply(){closePanel();opts.poi=true;fit(shown)},
 chip(k){closePanel();if(!k)clearFilter();else{category=category===k?'':k;opts.poi=true;scope=era=0;query='';applyFilters();if(category)fit(shown);else home()}},
 detail(id){detail(+id)},visit(id){if(!J.toggleVisited(+id))return toast(J.error);let p=selected;applyFilters();detail(p.id);toast(J.visitedAt(+id)?'הביקור נשמר ביומן':'סימון הביקור הוסר')},
 look(){let p=selected;closePanel();selected=p;focus(p,Math.max(1.35,Z))},
 return(){if(lastAction==='scan')scanPanel();else if(lastAction==='cluster')showCluster(lastList);else if(lastAction==='diary')diary();else search();$('inner').scrollTop=lastScroll},
 survey(k){closePanel();setSplit(0);clearFilter();category=k;opts.poi=true;applyFilters();fit(shown);$('chips').scrollLeft=0;toast('לחץ על סמל כדי לעיין בתיעוד ובתצלום האוויר',2700)},
 spread(){closePanel();fit(lastList)},layers:layersUI,
 layer(l){closePanel();changeLayer(+l)},split(){closePanel();changeLayer(L||2,!split)},
 gallery(){panel('gallery','בית נטיף בתמונות',Object.keys(GALLERY).map(photo).join(''),true)},
 photo(k){let a=GALLERY[k];dialog('<h2>'+esc(a.caption)+'</h2><img alt="" src="images/'+a.file+'"><p>'+esc(a.note)+'</p><small>'+link(a.author,a.url)+' · '+(a.licenseUrl?link(a.license,a.licenseUrl):esc(a.license))+'</small>')},
 reload(){location.reload()}
})
document.addEventListener('click',e=>{let b=e.target.closest('[data-a]');if(b&&!b.disabled)actions[b.dataset.a]?.(b.dataset.v,b)})
document.addEventListener('change',e=>{let k=e.target.dataset.option;if(k){opts[k]=e.target.checked;if(k==='paths'&&$('trails'))$('trails').checked=satTrails&&opts.paths;draw()}})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('air').open&&!$('dialog').open){closePanel();endTask();setSplit(0)}})
