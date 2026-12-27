'use strict'
const [items,sources]=DOCS,J=JOURNAL,M=$('map'),c=M.getContext('2d'),TAU=2*Math.PI,bounds=new Path2D(LAND.paths.study)
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),fmt=m=>m>=1000?(m/1000).toFixed(2)+' ק״מ':Math.round(m)+' מ׳',mobile=()=>innerWidth<850
const glyphs=Object.fromEntries(Object.entries({...signs,...Object.fromEntries(Object.entries(cats).map(([k,a])=>[k,a[3]]))}).map(([k,path])=>[k,new Path2D(path)]))
const byId=n=>items[+n-1],O={x:0,y:0},layers=['מפת שטח','לוויין 2024','המנדט','סקר PEF'],types=['terrain','sat','mandate','pef']
let W=0,H=0,X=0,Y=0,Z=.6,D=1,job=0,L=0,split=0,openPage='',scope=0,category='',era=0,query='',shown=items,selected=null,task='',ruler=[],showTrack=null,hits=[],type='home',live=false,follow=false,fix=null,manual=null
let opts={survey:true,cover:true,paths:true,contours:true,streets:true,labels:true,bound:true,poi:true,names:true,notes:true}
let media={},basis=null,second=0,layerRequest=0
const pr=p=>({x:W/2+(p.x-X)*Z,y:H/2+(p.y-Y)*Z}),un=p=>({x:X+(p.x-W/2)/Z,y:Y+(p.y-H/2)/Z})
const inPanel=()=>!$('panel').hidden
function space(){
 let narrow=mobile(),right=inPanel()&&!narrow?475:10,left=12,top=narrow&&H>650?128:66,base=inPanel()&&narrow?$('panel').getBoundingClientRect().top: H-(narrow?109:43)
 return {x:(W-right+left)/2,y:(base+top)/2,w:Math.max(W-right-left-20,150),h:Math.max(base-top-10,130)}
}
function view(x,y,z,t='manual'){
 X=clamp(x,-2170,2170);Y=clamp(y,-2170,2170);Z=clamp(z,Math.min(W,H)/4450,8);type=t;
 if(t!=='gps'&&follow){follow=false;gpsPanel()}draw()
}
function focus(p,z,t='focus'){
 const s=space();z=clamp(z,Math.min(W,H)/4450,8);view(p.x+(W/2-s.x)/z,p.y+(H/2-s.y)/z,z,t)
}
function home(wide=false){
 let s=space(),z=wide?Math.min(s.w,s.h)/4050:Math.min(s.w/1090,s.h/730)
 focus({x:0,y:wide?0:-16},z,wide?'wide':'home')
}
function fit(a){
 if(!a.length)return home()
 let s=space(),xs=a.map(p=>p.x),ys=a.map(p=>p.y),l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys)
 focus({x:(l+r)/2,y:(b+t)/2},Math.min(s.w/(r-l+120),s.h/(b-t+135),3.5))
}
function zoom(k,p={x:W/2,y:H/2},button=false){
 let z=clamp(Z*k,Math.min(W,H)/4450,8)
 if(button&&follow&&fix)return focus(fix,z,'gps')
 view(X+(p.x-W/2)*(1/Z-1/z),Y+(p.y-H/2)*(1/Z-1/z),z)
}
function resize(){W=M.clientWidth;H=M.clientHeight;D=Math.min(2.2,devicePixelRatio||1);M.width=W*D;M.height=H*D;if(type==='home'||type==='wide')home(type==='wide');else if(fix&&follow)focus(fix,Z,'gps');draw()}
function draw(){if(!job)job=requestAnimationFrame(()=>{job=0;render()})}
function dot(x,y,r,fill,stroke='',width=0){
 c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function line(a,b,color,width){c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function mark(x,y,k,color,r,n,active,visited){
 c.save();c.translate(x,y);c.shadowBlur=7;c.shadowOffsetY=2;c.shadowColor='#0e2f3959';dot(0,0,r+2.1,active?'#ffcb5c':'#fffefa');c.shadowColor='transparent';dot(0,0,r,color)
 c.save();c.scale(r/15,r/15);c.translate(-12,-12);c.strokeStyle='white';c.lineWidth=2.05;c.stroke(glyphs[k]);c.restore()
 if(n>1){dot(r*.87,-r*.77,9,'#0e3536','#fff',1.5);c.fillStyle='white';c.font='750 11px Heebo';c.fillText(n,r*.87,-r*.77+.7)}
 if(visited){dot(-r*.81,r*.74,7.2,'#117f52','white',1.3);c.translate(-r*.81-6,r*.74-6);c.scale(.5,.5);c.strokeStyle='white';c.lineWidth=3;c.stroke(glyphs.check)}
 c.restore()
}
function pins(){
 let r=Z<.24?11.8:mobile()?13:14,groups=[]
 const order=p=>p===selected?-200:p.private?-100:priority.includes(p.id)?priority.indexOf(p.id):p.id+100
 const returning=!!window.Retrace?.running()
 const all=(returning?[...J.pins.filter(p=>p.kind==='cistern').map(a=>({...a,private:true})),...items.filter(themes.cistern[2])]:[...(opts.notes?J.pins.map(a=>({...a,private:true})):[]),...(opts.poi?shown:[])]).sort((a,b)=>order(a)-order(b))
 for(const p of all){
  const {x,y}=pr(p)
  if(x<-20||x>W+20||y<-20||y>H+20)continue
  const near=groups.find(g=>Math.hypot(x-g.x,y-g.y)<(mobile()?43:40))
  if(near)near.list.push(p);else groups.push({x,y,p,list:[p]})
 }
 hits=groups
 const reserve=groups.map(g=>[g.x-r-4,g.y-r-9,g.x+r+8,g.y+r+4])
 if(fix){let {x,y}=pr(fix);reserve.push([x-19,y-19,x+19,y+19])}
 for(let box of [$('top'),$('north'),$('rail'),$('fieldSwitch'),$('airQuick'),$('scale'),$('floating'),$('panel'),document.querySelector('nav')]){let b=box.getBoundingClientRect();if(b.width)reserve.push([b.left,b.top,b.right,b.bottom])}
 c.textAlign='center';c.textBaseline='middle';c.direction='rtl'
 if(!L&&opts.cover&&opts.labels)fieldLabels(reserve)
 for(let g of groups){
  let {x,y,p,list}=g,active=p===selected||(p.private&&manual===p.id),k=p.private?(p.kind==='cistern'?'w':'addpin'):p.cat
  mark(x,y,k,p.private?'#b83755':cats[k][2],r+(active?2:0),list.length,active,list.some(q=>!q.private&&J.visitedAt(q.id)))
  if(returning||!opts.names&&!active)continue
  let name=p.private?p.name:short(p);if(name.length>23)name=name.slice(0,21)+'…'
  c.font='740 '+(mobile()?13:14)+'px Heebo,Arial'
  let tw=c.measureText(name).width/2+6
  for(let [u,v] of [[x,y+29],[x,y-33],[x-tw-r-6,y],[x+tw+r+7,y]]){
   if(u-tw<4||u+tw>W-4||v<12||v>H-16||reserve.some(([l,t,b,e])=>l<=u+tw&&b>=u-tw&&t<=v+12&&e>=v-12))continue
   c.beginPath();c.roundRect(u-tw,v-11,tw*2,22,7);c.fillStyle=active||L===1?'#123432ef':'#fffdf1e8';c.fill();c.fillStyle=active||L===1?'white':'#163c39';c.fillText(name,u,v+.7)
   reserve.push([u-tw,v-12,u+tw,v+12]);break
  }
 }
}
function fieldLabels(reserve){
 const names=[[-290,-196,'שטח עפר',.23,'#904023'],[-113,-19,'הסתעפות דרכי עפר',.48,'#623b21'],[-455,-80,'מתחם הכנסייה',.91,'#753c22']]
 c.save()
 if(opts.survey&&opts.paths)names.push([-41,-16,'שלוחת עפר · 2026',1.1,'#562983'],[-153,-108,'תוואי עבודה משוער',1.1,'#562983'],[15,77,'עקבות דרך?',1.2,'#562983'])
 for(const [x,y,label,threshold,col] of names){
  if(Z<threshold||x===-113&&!opts.paths)continue
  const p=pr({x,y})
  c.font='700 13px Heebo,Arial'
  const w=c.measureText(label).width/2+6
  for(const j of [-18,18,-39,39]){
   const v=p.y+j
   if(p.x-w<4||p.x+w>W-4||v<16||v>H-16||reserve.some(([l,t,r,b])=>l<p.x+w&&r>p.x-w&&t<v+11&&b>v-11))continue
   c.lineWidth=3.5;c.strokeStyle='#fff7e7';c.strokeText(label,p.x,v);c.fillStyle=col;c.fillText(label,p.x,v)
   reserve.push([p.x-w,v-11,p.x+w,v+11]);break
  }
 }
 c.restore()
}
function background(l){
 if(l===0){Terra.draw(c,W,H,Z,X,Y,opts);return}
 c.save();c.translate(W/2,H/2);c.scale(Z,Z);c.translate(-X,-Y)
 if(l===1||l===-1)paintSatellite(l===-1)
 else{const i=media[types[l]];if(i?.naturalWidth)c.drawImage(i,-1483,-1452,2978,2995)}
 c.restore()
}
function render(){
 c.setTransform(D,0,0,D,0,0);c.lineCap=c.lineJoin='round';c.fillStyle='#e9e8dc';c.fillRect(0,0,W,H)
 if(L!==1||!basis||split||W/Z>4800||H/Z>4800||Math.abs(X)+W/Z/2>2650||Math.abs(Y)+H/Z/2>2650)background(0)
 if(split&&second)background(second)
 if(L){c.save();if(split){c.beginPath();c.rect(0,0,W*split,H);c.clip()}background(L);c.restore()}
 c.save();c.translate(W/2,H/2);c.scale(Z,Z);c.translate(-X,-Y)
 if(opts.bound){c.strokeStyle='#fffcf1d6';c.lineWidth=4.6/Z;c.stroke(bounds);c.strokeStyle='#d8482d';c.lineWidth=2.5/Z;c.stroke(bounds);c.fillStyle='#ef66300a';c.fill(bounds)}
 c.restore()
 if(selected&&!task&&!split){let {x,y}=pr(selected);c.setLineDash([7,5]);dot(x,y,selected.rad*Z,'#ffc54b29','#955223',1.8);c.setLineDash([])}
 if(!split&&!task&&window.Nature?.active()){hits=[];Nature.paint()}
 else if(!split&&!task&&window.Gazelles?.active()){hits=[];Gazelles.paint()}
 else if(!split&&!task)pins();else hits=[]
 window.Wells?.paint()
 if(!window.Retrace?.paint()){
  if(showTrack)drawLine(showTrack.points,'#432e93')
  if(J.active)drawLine(J.active.points,'#d73727')
 }
 if(task==='measure'){drawLine(ruler,'#134bc2');for(let p of ruler){const a=pr(p);dot(a.x,a.y,5,'white','#143fbb',2)}}
 if(fix)paintGPS()
 let unit=[5,10,20,25,50,100,200,250,500,1000].filter(v=>v*Z<=(mobile()?90:130)).pop()||5
 const bar=fmt(unit)+'<i style="width:'+Math.round(unit*Z)+'px"></i>'
 if($('scale').innerHTML!==bar)$('scale').innerHTML=bar
 if(task)taskInfo()
}
function drawLine(arr,color){
 if(!arr.length)return
 c.beginPath();let last
 arr.forEach(p=>{const q=pr(p);if(!last||p.gap)c.moveTo(q.x,q.y);else c.lineTo(q.x,q.y);last=q})
 c.lineWidth=7;c.strokeStyle='white';c.stroke();c.lineWidth=4;c.strokeStyle=color;c.stroke()
 let a=pr(arr[0]);dot(a.x,a.y,6,color,'white',2);dot(last.x,last.y,5,color,'white',2)
}
function loadImage(src){return new Promise((res,rej)=>{let i=new Image;i.onload=()=>res(i);i.onerror=rej;i.src=src})}
async function loadLayer(l){
 if(l===1&&!basis){let a=document.createElement('canvas');a.width=a.height=768;let b=a.getContext('2d')
 await Promise.all(Array.from({length:9},async(_,j)=>{let x=j%3,y=Math.floor(j/3);b.drawImage(await loadImage('tiles/'+(9783+x)+'-'+(6668+y)+'.jpg'),256*x,256*y)}));basis=a}
 if(l>1&&!media[types[l]])media[types[l]]=await loadImage('images/'+types[l]+'.jpg')
}
function setSplit(f){
 $('fieldSwitch').hidden=!!(f||L)
 const labels=$('compareInfo')
 labels.hidden=!f
 if(f){
  labels.firstElementChild.textContent=second===-1?'מחודד':layers[L]
  labels.lastElementChild.textContent=second===-1?'מקור':layers[second]
 }
 split=f;$('compare').hidden=!f;$('compare').style.left=100*f+'%';draw()}
async function changeLayer(l,compare=false,other=0){
 const seq=++layerRequest
 try{await Promise.all([loadLayer(l),other===1?loadLayer(1):null])}catch{if(seq!==layerRequest)return;return toast('השכבה לא נטענה. בדוק את ההורדה במכשיר.')}
 if(seq!==layerRequest)return
 second=other;L=l;setSplit(compare?.5:0);$('attr').textContent=['© OpenStreetMap · Copernicus','Sentinel-2 · EOX / © OSM','Survey of Palestine · POM','PEF · Palestine Open Maps'][l]
 if(l>=2&&Math.hypot(X,Y)>1425)home()
 if(compare&&second===1)$('attr').textContent+=' / EOX · OSM'
}
const handle=$('compare').firstElementChild
handle.onpointerdown=e=>handle.setPointerCapture(e.pointerId)
handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))setSplit(clamp(e.clientX/W,.06,.94))}
handle.ondblclick=()=>setSplit(0)
handle.onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();setSplit(clamp(split+(e.key==='ArrowLeft'?-.05:.05),.06,.94))}
 if(e.key==='Enter'||e.key===' ')setSplit(0)
}
const fingers=new Map()
let drag=false,press,down
const xy=e=>({x:e.clientX,y:e.clientY})
function mid(){let[a,b]=[...fingers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(dist(a,b),1)}}
M.onpointerdown=e=>{
 if(e.button!==0)return
 M.setPointerCapture(e.pointerId);fingers.set(e.pointerId,xy(e));clearTimeout(press)
 if(fingers.size>1){drag=true;return}
 drag=false;down=xy(e)
 if(!task&&!split&&!window.Gazelles?.active()&&!window.Nature?.active())press=setTimeout(()=>{drag=true;let p=un(down);offerPin(p)},620)
}
M.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return
 let before=fingers.get(e.pointerId),next=xy(e)
 if(!drag&&dist(down,next)<5)return
 clearTimeout(press);drag=true
 if(fingers.size>1){let a=mid();fingers.set(e.pointerId,next);let b=mid();zoom(b.d/a.d,a);view(X+(a.x-b.x)/Z,Y+(a.y-b.y)/Z,Z)}
 else{fingers.set(e.pointerId,next);view(X+(before.x-next.x)/Z,Y+(before.y-next.y)/Z,Z)}
}
M.onpointercancel=e=>{clearTimeout(press);drag=true;fingers.delete(e.pointerId)}
M.onpointerup=e=>{
 clearTimeout(press);if(!fingers.delete(e.pointerId)||drag)return
 if(task==='measure'){ruler.push(un(xy(e)));draw();return}if(task)return
 if(!split&&window.Nature?.active())return Nature.inspect(un(xy(e)))
 if(!split&&window.Gazelles?.active())return Gazelles.inspect(un(xy(e)))
 const hit=hits.find(g=>dist(g,xy(e))<24)
 if(hit)return showCluster(hit.list)
 const i=traceAt(xy(e))
 if(i>=0)scanPanel(i);else closePanel()
}
M.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.00155),xy(e))}
M.ondblclick=e=>{if(!task&&!window.Gazelles?.active()&&!window.Nature?.active()&&traceAt(xy(e))<0&&!hits.some(g=>dist(g,xy(e))<24))zoom(1.8,xy(e))}
M.onkeydown=e=>{let v=({ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]})[e.key];if(v)view(X+90*v[0]/Z,Y+90*v[1]/Z,Z);if(e.key==='+')zoom(1.5);if(e.key==='-')zoom(.66)}
