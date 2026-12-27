// Browser-only field diary. No network transport or location access in this module.
// x = Easting - 199546, y = 622724 - Northing (EPSG:2039), metres.
// time = milliseconds since epoch. A point with gap=true starts a new polyline.
(() => {
  'use strict';
  const KEY = 'beit-nattif:field-journal:1';
  const MAX = {chars:1950000, tracks:180, points:40000, pins:600, visits:2000};
  const capMessage = 'אין מספיק מקום ביומן. כדאי לייצא גיבוי ולפנות מקום.';
  const unavailable = 'אין גישה לשמירה בדפדפן הזה. בדוק את הגדרות האחסון.';
  const changed = 'היומן השתנה בחלון אחר. טען את המפה מחדש לפני העריכה.';
  const invalid = 'קובץ לא תקין או לא מתאים למפת בית נטיף.';
  const blank = () => ({tracks:[],pins:[],visits:{},active:null});
  const now = () => Date.now();
  const stamp = t => Number.isSafeInteger(t) && t>0 && t<4102444800000;
  const validId = id => typeof id==='string' && /^[a-z0-9-]{4,64}$/i.test(id);
  const place = id => Number.isInteger(id) && id>=1 && id<=MAX.visits;
  const validXY = (x,y) => Number.isFinite(x) && Number.isFinite(y) && Math.max(Math.abs(x),Math.abs(y))<=2200;
  const clean = (s,n) => typeof s==='string' ? Array.from(s.replace(/[\x00-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g,' ').trim()).slice(0,n).join('') : '';
  const round = n => Math.round(n*10)/10;
  const pinMeta = p => ({
    ...(p.kind==='cistern'?{kind:'cistern'}:{}),
    ...(Number.isFinite(p.accuracy)&&p.accuracy>=0&&p.accuracy<=100000?{accuracy:round(p.accuracy)}:{})
  });
  const between = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const uid = () => 'f'+now().toString(36)+'-'+Math.random().toString(36).slice(2,11);
  const first = (a,n) => a.length<=n ? a : (()=>{throw new RangeError()})();
  let db=blank(), storage=null, disk=null, error='', writable=false;
  let baseDuration=0, runningSince=0, split=true;
  const fail = reason => {error=reason;return false};
  const elapsed = () => !db.active ? 0 : db.active.paused ? db.active.duration :
    Math.max(db.active.duration,baseDuration+Math.max(0,now()-runningSince));

  function pack(d) {
    let n=0;
    function track(t) {
      n+=t.points.length;
      if(n>MAX.points) throw new RangeError();
      return {...t,points:t.points.map(p=>[p.x,p.y,p.time,p.accuracy,Number(p.gap)])};
    }
    const body = JSON.stringify({
      format:'beit-nattif-1',grid:'EPSG:2039',origin:[199546,622724],
      pointFields:['xEast','ySouth','timestampMs','accuracyM','breakBefore'],
      pins:first(d.pins,MAX.pins), visits:d.visits,
      tracks:first(d.tracks,MAX.tracks).map(track),active:d.active?track(d.active):null
    });
    return first(body,MAX.chars);
  }

  function unpack(text) {
    const check = ok => {if(!ok)throw new Error(invalid)};
    check(typeof text==='string'&&text.length<=MAX.chars);
    const data=JSON.parse(text);
    check(data?.format==='beit-nattif-1'&&data.grid==='EPSG:2039'&&Array.isArray(data.origin)
      &&data.origin[0]===199546&&data.origin[1]===622724);
    check(Array.isArray(data.pins)&&data.pins.length<=MAX.pins&&Array.isArray(data.tracks)
      &&data.tracks.length<=MAX.tracks&&data.visits&&typeof data.visits==='object'&&!Array.isArray(data.visits));
    const result=blank(), ids=new Set();
    const readId = id => {check(validId(id)&&!ids.has(id));ids.add(id);return id};
    for(const [id,time] of Object.entries(data.visits)){
      check(place(+id)&&String(+id)===id&&stamp(time));result.visits[id]=time;
    }
    for(const p of data.pins){
      check(validXY(p.x,p.y)&&stamp(p.time)&&typeof p.name==='string'&&typeof p.note==='string');
      result.pins.push({...pinMeta(p),id:readId(p.id),x:round(p.x),y:round(p.y),name:clean(p.name,80)||'נקודה',note:clean(p.note,600),time:p.time});
    }
    let count=0;
    function track(t,active=false){
      check(Array.isArray(t.points)&&stamp(t.start)&&typeof t.name==='string'&&Number.isSafeInteger(t.duration)
        &&t.duration>=0&&t.duration<4102444800000&&(active||(stamp(t.end)&&t.end>=t.start&&t.points.length)));
      check((count+=t.points.length)<=MAX.points);
      const out={id:readId(t.id),name:clean(t.name,80)||'טיול',start:t.start,end:active?null:t.end,
        paused:active,points:[],distance:0,duration:t.duration};
      let prev=null;
      for(const row of t.points){
        check(Array.isArray(row)&&row.length===5);
        const [x,y,time,accuracy,b]=row;
        check(validXY(x,y)&&stamp(time)&&(!prev||time>prev.time)&&Number.isFinite(accuracy)
          &&accuracy>=0&&accuracy<=40&&(b===0||b===1));
        const p={x:round(x),y:round(y),time,accuracy:round(accuracy),gap:!prev||!!b||time-prev.time>45000};
        if(!p.gap)out.distance+=between(p,prev);
        out.points.push(p);prev=p;
      }
      if(t.automatic===true)out.automatic=true;
      if(active&&out.automatic&&(t.interrupted===true||t.paused===false))out.interrupted=true;
      if(Number.isInteger(t.turn)&&t.turn>=2&&t.turn<=out.points.length)out.turn=t.turn;
      return out;
    }
    result.tracks=data.tracks.map(t=>track(t));
    if(data.active)result.active=track(data.active,true);
    return result;
  }

  // One atomic value: failed writes never replace the last successfully saved state.
  function save(change) {
    if(!writable)return false;
    try {
      if(storage.getItem(KEY)!==disk){writable=false;return fail(changed)}
      const next={...db,...change},value=pack(next);
      storage.setItem(KEY,value);disk=value;db=next;error='';return true;
    }catch(e){
      return fail(e instanceof RangeError||e.name==='QuotaExceededError'?capMessage:unavailable);
    }
  }
  try {
    storage=window.localStorage;disk=storage.getItem(KEY);
    if(disk!==null)db=unpack(disk);
    writable=true;
  } catch(e){error=disk===null?unavailable:'לא ניתן לקרוא את היומן הקיים. הוא לא נדרס.'}

  function start(name,automatic=false) {
    if(db.active)return fail('יש כבר טיול פתוח ביומן.');
    if(db.tracks.length>=MAX.tracks)return fail(capMessage);
    const start=now();
    const active={automatic,id:uid(),name:clean(name,80)||'טיול '+new Date(start).toLocaleDateString('he-IL'),start,
      end:null,points:[],distance:0,duration:0,paused:false};
    if(!save({active}))return false;
    baseDuration=0;runningSince=start;split=true;return true;
  }
  function sample(fix) {
    const t=db.active;
    if(!t||t.paused||!fix||!writable)return false;
    const {x,y,accuracy}=fix,time=Math.round(fix.time);
    if(!validXY(x,y)||!stamp(time)||!Number.isFinite(accuracy)||accuracy<0||accuracy>40
       ||time<runningSince-5000||now()-time>20000||time>now()+2000)return false;
    const prev=t.points[t.points.length-1];
    if(prev&&time<=prev.time)return false;
    const gap=split||!prev||time-prev.time>45000;
    const p={x:round(x),y:round(y),accuracy:round(accuracy),time,gap};
    const dist=gap?0:between(prev,p);
    if(!gap){
      const seconds=(time-prev.time)/1000;
      const noise=Math.max(4,Math.min(18,Math.max(prev.accuracy,p.accuracy)*0.75));
      if(seconds<1.2||dist<noise||dist>6*seconds+noise)return false;
    }
    if(!save({active:{...t,duration:elapsed(),points:t.points.concat(p),distance:t.distance+dist}}))return false;
    split=false;return true;
  }
  function markTurn() {
    const t=db.active;
    return t&&t.points.length>=2&&save({active:{...t,turn:t.points.length}});
  }
  function gap(){split=true;return true}
  function pause(interrupted=false) {
    if(!db.active||db.active.paused)return false;
    split=true;
    return save({active:{...db.active,interrupted,paused:true,duration:elapsed()}});
  }
  function resume() {
    if(!db.active?.paused)return false;
    if(!save({active:{...db.active,interrupted:false,paused:false}}))return false;
    baseDuration=db.active.duration;runningSince=now();split=true;return true;
  }
  function finish(name) {
    if(!db.active)return false;
    if(!db.active.points.length)return fail('עדיין לא נקלט מיקום מדויק. אפשר להמתין או לבטל את ההקלטה.');
    const t={...db.active,name:clean(name,80)||db.active.name,paused:false,end:Math.max(now(),db.active.start),duration:elapsed()};
    return save({tracks:[t,...db.tracks],active:null})&&t;
  }
  function addPin(p) {
    if(!p||!validXY(p.x,p.y))return fail('הנקודה מחוץ לגבולות המפה.');
    const pin={...pinMeta(p),id:uid(),name:clean(p.name,80)||(p.kind==='cistern'?'בור מים':'נקודה '+(db.pins.length+1)),note:clean(p.note,600),x:round(p.x),y:round(p.y),time:now()};
    return save({pins:[pin,...db.pins]})&&pin;
  }
  function toggleWell(id) {
    if(!db.pins.some(p=>p.id===id))return fail('הנקודה אינה ביומן.');
    return save({pins:db.pins.map(p=>p.id===id?{...p,kind:p.kind==='cistern'?undefined:'cistern'}:p)});
  }
  function remove(list,id) {
    return db[list].some(x=>x.id===id)&&save({[list]:db[list].filter(p=>p.id!==id)});
  }
  function toggleVisited(id) {
    if(!place(id))return fail('מספר אתר לא תקין.');
    const visits={...db.visits};
    if(visits[id])delete visits[id]; else visits[id]=now();
    return save({visits});
  }
  function merge(text) {
    try{
      const incoming=unpack(text),visits={...db.visits};
      for(const [k,v] of Object.entries(incoming.visits))visits[k]=Math.max(v,visits[k]||0);
      const known = new Set([...db.tracks,...db.pins,db.active].filter(Boolean).map(p=>p.id));
      const pins=[...db.pins,...incoming.pins.filter(p=>!known.has(p.id))].sort((a,b)=>b.time-a.time);
      const tracks=[...db.tracks,...incoming.tracks.filter(t=>!known.has(t.id))].sort((a,b)=>b.start-a.start);
      let active=db.active;
      if(incoming.active&&!known.has(incoming.active.id)){
        if(active)return fail('יש לסיים או לבטל את ההקלטה הנוכחית לפני שחזור טיול פתוח.');
        active=incoming.active;
      }
      if(tracks.length+(active?1:0)>MAX.tracks)return fail(capMessage);
      return save({pins,visits,tracks,active});
    }catch(e){return fail(invalid)}
  }
  window.JOURNAL=Object.freeze({
    get active(){return db.active}, get tracks(){return db.tracks}, get pins(){return db.pins},
    get visited(){return Object.keys(db.visits).map(Number)}, get writable(){return writable}, get error(){return error},
    elapsed,start,sample,markTurn,pause,resume,gap,finish,discard:()=>!!db.active&&save({active:null}),
    addPin,toggleWell,removePin:id=>remove('pins',id),removeTrack:id=>remove('tracks',id),
    toggleVisited,visitedAt:id=>place(id)?db.visits[id]||null:null,
    export:()=>pack({...db,active:db.active?{...db.active,duration:elapsed(),paused:true}:null}),import:merge
  });
})();
