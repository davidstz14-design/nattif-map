/*
 * Relief derived from Copernicus DEM GLO-30; OSM layers © OpenStreetMap contributors.
 * Units are metres in ITM translated to (199546,622724) with north negative.
 * The grain and hatch are cartographic fills only. They do not locate individual trees.
 */
window.Terra=(()=>{
 'use strict';
 let dem,roads,shade,brush,fields,grain,features,marks,cache;
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
 const tile=(n)=>{let a=document.createElement('canvas');a.width=a.height=n;return a};
 const sample=(x,y)=>dem[clamp(y,0,499)*500+clamp(x,0,499)]*.1;
 // Original 10 m contours are in G. Smooth the illumination separately so those
 // lines, not display interpolation, define elevation changes at close zoom.
 function relief(){
   const canvas=tile(1000),c=canvas.getContext('2d'),im=c.createImageData(1000,1000),data=im.data;
   const ramp=[[220,134,176,155],[279,163,193,164],[323,192,208,177],[357,218,219,186],[393,235,224,189],[429,244,231,205],[480,249,244,225],[580,254,251,243]];
   const shades=new Float32Array(250000);
   for(let y=0;y<500;y++)for(let x=0;x<500;x++){
     let slope=0,curve=0;
     for(let step=1;step<=9;step*=3){
       const w=sample(x-step,y),e=sample(x+step,y),n=sample(x,y-step),s=sample(x,y+step);
       const dx=(e-w)/(24*step),dy=(s-n)/(24*step);
       const light=(.62+.68*dx+.51*dy)/Math.sqrt(1+1.8*(dx*dx+dy*dy))-.62;
       const weight=step===1?.52:step===3?.28:.2;
       slope+=light*weight;
       curve+=(4*sample(x,y)-w-e-n-s)*weight/(48*step);
     }
     shades[y*500+x]=clamp(slope*1.25+curve*.76,-.52,.25);
   }
   const lerp=(map,i,a,b)=>(map[i]+a*(map[i+1]-map[i]))*(1-b)+(map[i+500]+a*(map[i+501]-map[i+500]))*b;
   for(let y=0;y<1000;y++)for(let x=0;x<1000;x++){
     const xx=clamp(.5*x-.25,0,498.999),yy=clamp(.5*y-.25,0,498.999),i=(yy|0)*500+(xx|0),a=xx%1,b=yy%1;
     const elev=lerp(dem,i,a,b)*.1,light=lerp(shades,i,a,b);
     let h=1;while(h<ramp.length-1&&elev>ramp[h][0])h++;
     const lo=ramp[h-1],hi=ramp[h],f=clamp((elev-lo[0])/(hi[0]-lo[0]),0,1),p=4*(y*1000+x);
     data[p]=lo[1]+(hi[1]-lo[1])*f+light*(light>0?87:202);
     data[p+1]=lo[2]+(hi[2]-lo[2])*f+light*(light>0?99:142);
     data[p+2]=lo[3]+(hi[3]-lo[3])*f+light*(light>0?110:97);
     data[p+3]=255;
   }
   c.putImageData(im,0,0);return canvas;
 }
 function symbols(){
   let seed=1023;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   brush=tile(360);grain=tile(193);fields=tile(24);
   let c=grain.getContext('2d'),im=c.createImageData(193,193);
   for(let i=0;i<im.data.length;i+=4){
     const n=rnd()>.5?255:0;
     im.data[i]=im.data[i+1]=im.data[i+2]=n;im.data[i+3]=rnd()*14;
   }c.putImageData(im,0,0);
   c=fields.getContext('2d');c.strokeStyle='#9e733a32';c.lineWidth=1.6;
   for(let i=-24;i<=24;i+=12){c.beginPath();c.moveTo(i,0);c.lineTo(i+24,24);c.stroke()}
   c=brush.getContext('2d');
   for(let j=0;j<1050;j++){
     const x=rnd()*360,y=rnd()*360,size=rnd()*3+.5;
     c.fillStyle=j%3?'#18574244':'#f3f5c845';c.beginPath();c.ellipse(x,y,size,size*.72,-.65,0,2*Math.PI);c.fill();
   }
 }
 function contour(path,major){
   const res=new Path2D();
   for(const piece of path.split('M')){
     if(!piece)continue;
     const xy=piece.trim().split(' ').map(s=>s.split(',').map(Number));
     const n=xy.length;if(n<2)continue;
     res.moveTo(...xy[0]);let length=0;
     for(let i=1;i<n-1;i++){
       const [x,y]=xy[i],[xx,yy]=xy[i+1];
       res.quadraticCurveTo(x,y,(x+xx)*.5,(y+yy)*.5);
       length+=Math.hypot(x-xx,y-yy);
       if(length>(major?380:270)&&i>2&&n-1-i>=3){
         const [l,t]=xy[i-3],[r,b]=xy[i+3],angle=Math.atan2(b-t,r-l);
         if(Math.hypot(r-l,b-t)>42){
           const level=10*Math.round(sample(Math.round((x+3000)/12-.5),Math.round((y+3000)/12-.5))/10);
           marks.push([String(level),x,y,(angle+Math.PI*1.5)%Math.PI-Math.PI*.5,0,major]);
           length=0;
         }
       }
     }
     res.lineTo(...xy[n-1]);
   }return res;
 }
 // Decode polygons in local ITM metres. Byte 255 starts an absolute
 // coordinate, 254 closes a ring, remaining pairs are deltas biased by 126.
 function fieldPath(data){
   const s=atob(data), p=new Path2D()
   let x=0,y=0,start=true,i=0
   const read=()=>s.charCodeAt(i++)
   const int16=()=>((read()|read()<<8)<<16)>>16
   while(i<s.length){
     const k=read()
     if(k===254){p.closePath();start=true;continue}
     if(k===255){x=int16();y=int16()}else{x+=k-126;y+=read()-126}
     if(start){p.moveTo(x,y);start=false}else p.lineTo(x,y)
   }
   return p
 }
 function init(G,names){
   cache=null;marks=[];roads=names||[];features={};
   dem=new Int16Array(Uint8Array.from(atob(G.dem),a=>a.charCodeAt(0)).buffer);
   shade=relief();symbols();
   if(window.COVER26){
     for(const k of ['grass','leaf','thick','earth'])features[k]=fieldPath(COVER26[k])
     features.arch=new Path2D(COVER26.arch)
     features.uncertain=new Path2D(COVER26.uncertain)
     // Named by the visible dirt fork on the 2026 orthophoto. Coordinates are OSM.
     features.fork=new Path2D('M-237,-54 -113,-19 -108,-30 -82,-68 -58,-87 -34,-101 -25,-113 -17,-132 -9,-142 3,-150 21,-167 45,-182 M-113,-19 -121,-2 -122,9 -118,24 -113,33 -101,45 -92,50 -77,52 -20,51 5,48 13,50 34,69 51,79 57,87 66,106 82,124 100,139')
   }
   for(const key of ['heavy','light','urban','forest','park','farm','street','road','houses','track','path','wadi']){
     const d=G.paths[key]||'';
     features[key]=key==='light'||key==='heavy'?contour(d,key==='heavy'):new Path2D(d);
   }
 }
 function base(c,W,H,Z,x,y,opts){
   if(!shade)return;
   c.save();
   c.fillStyle='#eae7d7';c.fillRect(0,0,W,H);
   c.translate(W*.5,H*.5);c.scale(Z,Z);c.translate(-x,-y);
   c.drawImage(shade,-3000,-3000,6000,6000);
   c.lineJoin='round';c.lineCap='round';
   const unit=1/Z,fill=(k,col)=>{c.fillStyle=col;c.fill(features[k])};
   const line=(k,col,w,dash)=>{c.strokeStyle=col;c.lineWidth=w*unit;
     if(dash)c.setLineDash(dash.map(v=>v*unit));
     c.stroke(features[k]);if(dash)c.setLineDash([])
   };
   const stamp=(k,img,zoom)=>{
     const p=c.createPattern(img,'repeat');
     if(!p||!p.setTransform||typeof DOMMatrix==='undefined')return;
     p.setTransform(new DOMMatrix().scale(zoom));
     if(k)fill(k,p);
     else{c.fillStyle=p;c.fillRect(x-W*unit*.5,y-H*unit*.5,W*unit,H*unit)}
   };
   const recent=opts.cover!==false&&!!features.grass
   if(recent){
     const area=(k,col)=>{c.fillStyle=col;c.fill(features[k],'evenodd')}
     fill('urban','#f5f0de76')
     area('grass','#b0c88888')
     area('leaf','#65a87962')
     area('thick','#26695160')
     fill('farm','#f9cb553b');line('farm','#9877375e',.9)
     fill('park','#87bd5b49')
     area('earth','#ecc191d9')
     if(Z>.18){
       c.save();c.clip(features.earth,'evenodd');stamp('',fields,clamp(unit*.82,.18,3));c.restore()
       c.save();c.clip(features.thick,'evenodd');stamp('',brush,clamp(unit*.87,.2,3));c.restore()
     }
     line('earth','#ad653a80',1.2,[4,3])
     area('arch','#b06a4761');line('arch','#8f4e31',1.6,[5,2])
   }else{
     fill('urban','#f2f1e9ac');fill('forest','#40926364');line('forest','#2276574a',.75)
     fill('park','#84b86a95');fill('farm','#efcf7547');line('farm','#a67a413f',.7)
     if(Z>.28)stamp('forest',brush,clamp(unit*.75,.3,1.65))
   }
   if(Z>.28)stamp('farm',fields,clamp(unit*.75,.25,1.3))
   if(opts.contours!==false){
     if(Z>.13)line('light',Z<.4?'#87502731':'#8c522949',Z<1?.73:.95);
     line('heavy','#8d532c70',Z<1?1.07:1.35);
   }
   stamp('',grain,unit*.85);
   line('wadi','#ecf8ea99',2.8,[6,4]);
   line('wadi','#277f93a8',1.5,[6,4]);
   if(opts.streets!==false){
     if(Z>.27){
       if(Z>.6){c.save();c.translate(1.4,2.1);fill('houses','#51483732');c.restore()}
       fill('houses','#c5bfafdc');line('houses','#947c6475',.68);
     }
     const street=clamp(5.5*Z,1.5,17),artery=clamp(10*Z,3.9,27);
     line('street','#b8906772',street+1.25);line('road','#a46e48aa',artery+1.85);
     line('street','#fcfcf8',street);line('road','#fffdf3',artery);
     line('road','#edbe7e',artery*.65);
   }
   if(opts.paths!==false&&recent){
     const w=clamp(2.8+Z*1.3,3,8)
     if(Z>.125){
       line('path','#fffcefdb',Z>.55?3.3:2.5)
       line('path','#633b27',Z>.55?1.75:1.25,[2.15,3.45])
     }
     line('track','#855533d9',w+1.4);line('track','#fff4d2',w)
     line('fork','#805239',w+2.4);line('fork','#ffdc91',w+.45)
     line('uncertain','#fff4e4',w+1.7);line('uncertain','#b54a25',2.1,[5,4])
     if(opts.survey)drawSurvey26(c,Z)
     if(Z>.24){
       c.beginPath();c.arc(-113,-19,4.6*unit,0,Math.PI*2)
       c.fillStyle='#ffcd67';c.strokeStyle='#55351c';c.lineWidth=1.6*unit;c.fill();c.stroke()
     }
   }else if(opts.paths!==false){
     if(Z>.36){
       line('path','#fffffa80',2.05);line('path','#88553aa2',1.1,[2.4,3.4]);
     }
     line('track','#fff9ebd6',Z>.8?3.8:2.7);line('track','#78432ae6',Z>.8?1.8:1.4,[6.4,4.3]);
   }
   c.restore();
 }
 function draw(c,W,H,Z,x,y,opts={}){
   if(!shade||!(W>0&&H>0&&Z>0))return;
   // Small offscreen buffer amortizes path rasterization while panning and tracking.
   const key=(opts.paths!==false?1:0)+(opts.streets!==false?2:0)+(opts.contours!==false?4:0)+(opts.cover!==false?8:0)+(opts.survey?16:0);
   const scale=Math.min(2,Math.abs(c.getTransform?.().a||1),Math.sqrt(1950000/(W*H*1.75)));
   const ratio=cache?Z/cache.z:0;
   if(!cache||cache.key!==key||ratio<.86||ratio>1.19||
      cache.w<W/ratio+2*Math.abs(x-cache.x)*cache.z||
      cache.h<H/ratio+2*Math.abs(y-cache.y)*cache.z||
      cache.s<scale*.78){
     const image=cache?.image||tile(1);
     const width=Math.ceil(W*1.36*scale),height=Math.ceil(H*1.28*scale);
     if(width!==image.width||height!==image.height){image.width=width;image.height=height}
     const cc=image.getContext('2d');cc.setTransform(scale,0,0,scale,0,0);
     cache={image,x,y,z:Z,key,w:width/scale,h:height/scale,s:scale};
     base(cc,cache.w,cache.h,Z,x,y,opts);
   }
   const {image}=cache,zoom=Z/cache.z,dx=(x-cache.x)*cache.z,dy=(y-cache.y)*cache.z;
   c.drawImage(image,(cache.w*.5+dx-W*.5/zoom)*cache.s,(cache.h*.5+dy-H*.5/zoom)*cache.s,
     W*cache.s/zoom,H*cache.s/zoom,0,0,W,H);
   if(opts.labels===false)return;
   c.save();
   c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
   const placed=[];
   function label(coords,isRoad){
     const [name,X,Y,angle,len,major]=coords;
     if(!major&&Z<(isRoad?1.38:1.75))return;
     if(isRoad&&len*Z<name.length*8+24)return;
     const u=W*.5+(X-x)*Z,v=H*.5+(Y-y)*Z;
     if(u<27||v<20||u>W-27||v>H-20)return;
     if(placed.some(([a,b,t])=>Math.hypot(a-u,b-v)<(t===name?335:isRoad?130:150)))return;
     c.save();c.translate(u,v);c.rotate(angle);
     c.font=(isRoad?'600 12px ':'500 10px ')+'Heebo,Arial,sans-serif';
     c.lineWidth=isRoad?3.25:2.8;c.strokeStyle=isRoad?'#fffdf3ef':'#f0e5cae8';
     c.strokeText(name,0,0);c.fillStyle=isRoad?'#674c36':'#7f5637';c.fillText(name,0,0);c.restore();
     placed.push([u,v,name]);
   }
   if(opts.streets!==false&&Z>.3)for(const a of roads)label(a,true);
   if(opts.contours!==false&&Z>.42)for(const a of marks)label(a,false);
   c.restore();
 }
 function altitude(x,y){
   if(!dem||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>2994||Math.abs(y)>2994)return null;
   const col=(x+2994)/12,row=(y+2994)/12,l=Math.floor(col),t=Math.floor(row),u=col-l,v=row-t;
   return Math.round((1-v)*((1-u)*sample(l,t)+u*sample(l+1,t))+v*((1-u)*sample(l,t+1)+u*sample(l+1,t+1)));
 }
 return {init,draw,altitude};
})();
