// Relative exploratory indices. Numbered profiles refer to the frozen survey rows, never to map colours.
window.NatureModel=(()=>{
 'use strict'
 const s=NAT_SURVEY,rows=s.rows.concat([['חתול ביצות',null,'טבלה 4 בלבד · 2','יונקים'],['חמריה חלודת-זנב',null,'טבלה 4 בלבד · 1','עופות']])
 const groups={
  grass:['בתה ועשבייה פתוחה',[.14,.83,.06,.14]],edge:['שולי חורש ושטח פתוח',[.22,.43,.32,.28]],
  cover:['חורש ושיחים סבוכים',[.14,.18,.76,.2]],open:['מרחבים פתוחים ושדות',[.33,.62,-.24,.1]],
  rock:['מדרון סלעי פתוח',[.16,.26,-.25,.72]],wood:['עצים וחורש',[.12,.12,.8,.15]],
  air:['מרחב פתוח לתעופה',[.46,.35,-.2,.12]],built:['שולי יישוב וגינות',[.17,.22,.22,.05]],
  wet:['בתי גידול לחים',null],soil:['קרקע המתאימה לחפירה',null],unknown:['אין די מידע על בית הגידול',null]
 }
 const profiles=rows.map(()=>({form:'day',season:'annual',hab:'edge'}))
 function set(key,data){for(const [value,ids] of Object.entries(data))for(const id of ids)profiles[id][key]=value}
 set('hab',{
   grass:[0,2,5,17,19,21,26,33,37,41,43,44,46,49,57,68,70,71,75,82,84,85,91,94,105,109,111,113,117,119,126,132,133,134,135,136,137,138,139],
   cover:[10,11,14,29,31,40,79,80,86,121,124,125,127,141,143],
   wood:[13,25,27,28,34,35,52,53,58,59,60,61,65,77,78,116,118,122,123],
   air:[3,7,8,15,16,45,54,55,72,74,88,96,104,106,107,108,110,112],
   open:[18,20,42,90,120],rock:[22,30,38,63,76,100,115,128],
   built:[6,9,23,32,36,48,50,67,73,89,101],
   wet:[51,56,62,64,66,69,95,97,98,99,102,114,129,131,142],soil:[92,93,140]})
 set('form',{
   dusk:[0,5,14,91],night:[1,4,10,11,18,20,30,31,38,39,40,41,63,65,87,88,89,90,93,131,141,142],
   sun:[3,8,15,22,24,37,49,54,55,64,79,80,81,82,83,84,85,104,107,108,126,127,128,129,130,132,133,134,135,136,137,138,139],
   mixed:[6,86,92,94,140]})
 set('season',{
  winter:[8,21,27,28,44,55,66,72,76,77,78,98,113,114,117,123],
  summer:[3,17,19,26,43,52,68,109,121,143],
  passage:[16,54,57,58,70,75,95,105,108,116,122,124,125],
  warm:[22,24,37,38,49,64,65,79,80,81,82,83,85,87,88,89,126,127,128,129,130,133,134,135,136,137,138,139],
  spring:[84,132],rain:[131]})
 const evidence={0:[1,2],13:[1],59:[1],112:[1],25:[2],50:[2],67:[2],79:[2],10:[7],141:[7],3:[5]}
 const periods={dusk:'יום, בדגש על קצותיו',night:'דמדומים ולילה',sun:'יום ובפרט שעות שמש',day:'שעות האור',mixed:'אין שעת שיא מבוססת'}
 const seasons={annual:'כל השנה · אומדן כללי',winter:'דגש על החורף',summer:'אביב וקיץ',passage:'עונות מעבר',warm:'עונה חמימה',spring:'דגש על האביב',rain:'עונת הגשמים'}
 const clip=x=>Math.max(0,Math.min(1,x))
 function cycle(id,date,t){
  const {rise,set,phase}=GazelleModel.sun(date),p=profiles[id]
  const d=Math.min(t-rise,set-t),light=clip((d+25)/50),sun=clip(d/175)
  const warm=(1-Math.cos((phase-.055)*Math.PI*2))/2
  const eq=Math.sin((phase-.01)*Math.PI*2)**2
  const seasonal=({annual:1,winter:1-.96*warm,summer:.05+.95*warm,passage:.08+.92*eq,warm:.25+.75*warm,spring:.07+.93*Math.exp(-((phase-.26)**2)/.018),rain:1-.95*warm})[p.season]
  const peak=Math.exp(-((d-40)**2)/14000)
  const hourly=({day:.035+light*(.88+.08*peak),sun:.015+.975*sun,night:.055+.82*(1-light)+.12*Math.exp(-(d*d)/15000),dusk:.05+light*(.52-.24*warm+.4*peak)+.15*peak,mixed:.5})[p.form]
  return clip(hourly*seasonal)
 }
 function spatial(id,g){
  const {hab}=profiles[id],w=groups[hab][1]
  if(!w||!g)return null
  if(id===0||id===91)return g.habitat*(.45+.55*g.view)
  const {dense,urban,road,slope,grass}=g
  const mix=clip(1-Math.abs(dense-.42)*2)
  const built=hab==='built'
  return clip((w[0]+grass*w[1]+dense*w[2]+w[3]*clip(slope/28)+(hab==='edge'||id===141?.26*mix:0)+(built?.38*urban:0))*
    (1-(built?.23:.94)*urban)*(1-.63*road))
 }
 function profile(id){
  const p=profiles[id]
  return {time:periods[p.form],season:seasons[p.season],hab:groups[p.hab][0],mapped:!!groups[p.hab][1],zones:evidence[id]||[]}
 }
 return {rows,cycle,spatial,profile}
})()
