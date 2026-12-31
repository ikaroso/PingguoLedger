// Offline visual delights: 6-period dynamic mountain sky, 3D parallax card, haptics,
// year heatmap & 24h clock ring
let statsView=0
const fxMem={}
const motionPref=matchMedia('(prefers-reduced-motion:reduce)')
const colorPref=matchMedia('(prefers-color-scheme:dark)')
const reducedMotion=()=>motionPref.matches
function listenPref(pref,fn){
 if(pref.addEventListener)pref.addEventListener('change',fn)
 else pref.addListener(fn)
}
function syncTheme(){
 document.documentElement.classList.toggle('dark',Ledger.isDark?Ledger.isDark():colorPref.matches)
}
if(!Ledger.isDark)listenPref(colorPref,syncTheme)
syncTheme()
function prefGet(k,def){
 if(k in fxMem)return fxMem[k]
 try{if(window.Ledger&&Ledger.getPref)return fxMem[k]=Ledger.getPref(k,def)}catch(e){}
 try{const v=localStorage.getItem(k);if(v!==null)return fxMem[k]=v}catch(e){}
 return fxMem[k]=def
}
function prefSet(k,v){
 fxMem[k]=v
 try{if(window.Ledger&&Ledger.setPref)Ledger.setPref(k,v)}catch(e){}
 try{localStorage.setItem(k,v)}catch(e){}
}
function fxCardOn(){return prefGet('fx_card','1')!=='0'}
function fxHapticOn(){return prefGet('fx_haptic','1')!=='0'}
function skyMode(){return prefGet('fx_sky','auto')||'auto'}
function haptic(style=0){
 if(!fxHapticOn())return
 try{if(window.Ledger&&Ledger.haptic)Ledger.haptic(style)}catch(e){}
}
function toggleFx(key){
 const next=key==='fx_card'?!fxCardOn():!fxHapticOn()
 prefSet(key,next?'1':'0')
 if(key==='fx_card'&&!next)resetCardFx()
 haptic(key==='fx_haptic'&&next?1:0)
 refresh()
 toast((key==='fx_card'?'首页月卡 3D 视差':'微震动触感反馈')+(next?'已开启':'已关闭'))
}
const SKY_LIST=[
 ['auto','跟随时间'],
 ['dawn','凌晨'],
 ['morning','早上'],
 ['noon','中午'],
 ['afternoon','下午'],
 ['evening','傍晚'],
 ['night','晚上']
]
function setSkyMode(mode){
 prefSet('fx_sky',mode)
 haptic(0)
 refresh()
 const label=(SKY_LIST.find(x=>x[0]===mode)||['','跟随时间'])[1]
 toast('月卡天色：'+label)
}
function currentSkyKey(hourOverride){
 const mode=skyMode()
 if(mode!=='auto'&&hourOverride===undefined)return mode
 const h=hourOverride!==undefined?hourOverride:new Date().getHours()
 if(h<6)return 'dawn'
 if(h<11)return 'morning'
 if(h<14)return 'noon'
 if(h<17)return 'afternoon'
 if(h<20)return 'evening'
 return 'night'
}
const SKY_THEMES={
 dawn:{
   name:'凌晨',bg:'#0b1d2c',border:'#20475e',shadow:'#06141f44',
   sky:['#091724','#133044','#1e485c'],
   hills:['#2b576d','#1e4356','#153141','#0b1e2a'],
   stars:[[44,34,1.3],[92,22,1.0],[146,38,1.2],[196,24,1.5],[222,48,1.0],[314,32,1.3],[332,62,1.0],[168,66,0.9]],
   celestial:'<circle cx="262" cy="46" r="36" fill="#cfe6ff" opacity=".14"/><path fill="#f2f7ff" d="M263.2 27.0A19 19 0 1 0 278.7 55.0A16 16 0 0 1 263.2 27.0Z"/>',
   birds:'',lights:''
 },
 morning:{
   name:'早上',bg:'#1c5e5a',border:'#3b867b',shadow:'#164f4b30',
   sky:['#185758','#3e8e84','#f3cca0'],
   hills:['#86b79a','#549480','#2e7262','#174d44'],
   stars:[],
   celestial:'<circle cx="256" cy="74" r="46" fill="#ffe4b5" opacity=".28"/><circle cx="256" cy="74" r="24" fill="#ffd894"/>',
   mask:'',
   birds:'<path fill="none" stroke="#fff4de" stroke-width="1.3" stroke-linecap="round" d="M204 52q5 -2 8 3q2 -5 7 -6M228 36q4 -1 6 3q1 -4 6 -4"/>',
   lights:''
 },
 noon:{
   name:'中午',bg:'#0f6755',border:'#278770',shadow:'#0d594930',
   sky:['#0d6654','#1d846d','#3ba58a'],
   hills:['#81c49b','#4ca380','#267d64','#125a48'],
   stars:[],
   celestial:'<circle cx="272" cy="42" r="42" fill="#fff5cc" opacity=".22"/><circle cx="272" cy="42" r="22" fill="#ffe89c"/><path fill="#ffffff" opacity=".16" d="M180 42h38a8 8 0 0 0 0-16h-4a12 12 0 0 0-22-4a9 9 0 0 0-12 20Z"/>',
   mask:'',
   birds:'<path fill="none" stroke="#eef9ec" stroke-width="1.25" stroke-linecap="round" d="M214 54q5 -1 7 3q1 -5 6 -6M236 38q4 0 6 3q1 -4 5 -4"/>',
   lights:''
 },
 afternoon:{
   name:'下午',bg:'#115647',border:'#1f6f5c',shadow:'#0e463a2a',
   sky:['#115647','#1d6958','#2b7d69'],
   hills:['#75aa86','#438971','#226755','#104f43'],
   stars:[],
   celestial:'<circle cx="274" cy="58" r="38" fill="#ffda92" opacity=".18"/><circle cx="274" cy="58" r="24" fill="#ffda92"/>',
   mask:'',
   birds:'<path fill="none" stroke="#e8f1d4" stroke-width="1.25" stroke-linecap="round" d="M218 52q5 -1 7 3q1 -5 6 -6M238 34q4 0 6 3q1 -4 5 -4"/>',
   lights:''
 },
 evening:{
   name:'傍晚',bg:'#3a2d4c',border:'#754853',shadow:'#2f1b3238',
   sky:['#262547','#7c434d','#e58d58'],
   hills:['#aa6c69','#744556','#4d2f47','#2b1d35'],
   stars:[[54,28,1.0],[118,22,1.1]],
   celestial:'<circle cx="256" cy="78" r="50" fill="#ff9e68" opacity=".30"/><circle cx="256" cy="78" r="27" fill="#ffc57d"/>',
   mask:'',
   birds:'<path fill="none" stroke="#ffe5cc" stroke-width="1.35" stroke-linecap="round" opacity=".88" d="M202 56q6 -2 8 3q2 -5 7 -5M228 42q5 -1 6 3q2 -4 6 -4M184 68q4 -1 6 2q1 -3 5 -4"/>',
   lights:''
 },
 night:{
   name:'晚上',bg:'#0e252a',border:'#214d50',shadow:'#07191c42',
   sky:['#0b2025','#13343a','#1c494d'],
   hills:['#315f5e','#214849','#163538','#0d2326'],
   stars:[[48,30,1.2],[106,24,1.0],[162,40,1.3],[212,26,1.1],[320,38,1.2],[302,68,0.9]],
   celestial:'<circle cx="268" cy="46" r="34" fill="#e6f7ec" opacity=".14"/><path fill="#f5fce8" d="M269.2 27.0A19 19 0 1 0 284.7 55.0A16 16 0 0 1 269.2 27.0Z"/>',
   birds:'',
   lights:'<circle cx="290" cy="158" r="2.3" fill="#ffd97d" opacity=".92"/><circle cx="299" cy="162" r="1.7" fill="#ffe6a3" opacity=".8"/><circle cx="318" cy="152" r="2.0" fill="#ffd97d" opacity=".85"/>'
 }
}
function heroScene(hourOverride){
 const key=currentSkyKey(hourOverride)
 const t=SKY_THEMES[key]||SKY_THEMES.afternoon
 const starSvg=t.stars.map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#fff9e8" opacity=".78"/>').join('')
 const svg='<svg class="art" data-sky="'+key+'" viewBox="-16 -12 372 244" preserveAspectRatio="xMaxYMax slice"><defs>'+
   '<linearGradient id="skyG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="'+t.sky[0]+'"/><stop offset="56%" stop-color="'+t.sky[1]+'"/><stop offset="100%" stop-color="'+t.sky[2]+'"/></linearGradient>'+
   '<linearGradient id="readG" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#04100e" stop-opacity=".30"/><stop offset="62%" stop-color="#04100e" stop-opacity="0"/></linearGradient>'+
   '</defs><path fill="url(#skyG)" d="M-24 -20H364V240H-24Z"/>'+
   '<g class="pLayer" data-d="0.24">'+starSvg+'</g>'+
   '<g class="pLayer" data-d="0.38">'+t.celestial+t.birds+'</g>'+
   '<g class="pLayer" data-d="0.58"><path fill="'+t.hills[0]+'" d="M164 147Q234 109 260 80T364 32V240H164Z"/></g>'+
   '<g class="pLayer" data-d="0.86"><path fill="'+t.hills[1]+'" d="M90 158Q160 153 214 102T364 120V240H90Z"/></g>'+
   '<g class="pLayer" data-d="1.15"><path fill="'+t.hills[2]+'" d="M120 156Q189 131 236 127T364 70V240H120Z"/></g>'+
   '<g class="pLayer" data-d="1.45"><path fill="'+t.hills[3]+'" d="M-24 132Q92 90 183 131T364 115V240H-24Z"/>'+t.lights+'</g>'+
   '<path fill="url(#readG)" d="M-24 -20H364V240H-24Z"/></svg>'
 return {key,theme:t,svg}
}
function fxOptions(){
 const c=fxCardOn(),h=fxHapticOn(),mode=skyMode()
 return '<section class="box groupCard">'+
   '<button class="settingRow" id="toggleCardFx" onclick="toggleFx(\'fx_card\')"><i class="ic sm" style="--ic-bg:#135e4d22;--ic-fg:#135e4d">'+icon('星光')+'</i><span class="settingText"><h3>首页月卡 3D 视差流光</h3><small>倾斜手机时山峦太阳呈景深视差与柔光流转</small></span><span class="pill '+(c?'ok':'neutral')+'">'+(c?'已开启':'已关闭')+'</span></button>'+
   '<div class="skyRow"><div class="skyHead"><i class="ic sm" style="--ic-bg:#e58d5822;--ic-fg:#d9783e">'+icon('天色')+'</i><span class="settingText"><h3>首页月卡时段天色</h3><small>默认随时间在凌晨、早、中、下、傍晚、夜间自动变换</small></span></div>'+
   '<div class="skyChips">'+SKY_LIST.map(([k,n])=>'<button class="skyChip'+(mode===k?' active':'')+'" data-sky-opt="'+k+'" onclick="setSkyMode(\''+k+'\')">'+n+'</button>').join('')+'</div></div>'+
   '<button class="settingRow" id="toggleHaptic" onclick="toggleFx(\'fx_haptic\')"><i class="ic sm" style="--ic-bg:#8b6fc722;--ic-fg:#8b6fc7">'+icon('触感')+'</i><span class="settingText"><h3>微震动触感反馈</h3><small>切换页面、保存账单与交互操作时轻微触感</small></span><span class="pill '+(h?'ok':'neutral')+'">'+(h?'已开启':'已关闭')+'</span></button>'+
   '</section>'
}

// 1. 3D Parallax Hero Card & Specular Sheen
let tiltTx=0,tiltTy=0,tiltCx=0,tiltCy=0,tiltRaf=0,sensorSeen=false
let card=null,layers=[],sheen=null,cardVisible=false,sensorActive=false
const cardObserver=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.target===card)cardVisible=e.isIntersecting&&e.intersectionRatio>0
 syncSensor()
})
function mountCard(){
 cardObserver.disconnect()
 card=document.querySelector('.card')
 layers=card?card.querySelectorAll('.pLayer'):[]
 sheen=card&&card.querySelector('.cardSheen')
 cardVisible=false
 if(card){
   const r=card.getBoundingClientRect()
   cardVisible=r.height>0&&r.bottom>0&&r.top<innerHeight
   cardObserver.observe(card)
 }
 syncSensor()
 if(sensorActive&&sensorSeen)scheduleCardFx()
}
function syncSensor(){
 const active=cardVisible&&(tab===0||tab===1)&&!$('sheet').open&&!document.hidden&&fxCardOn()&&!reducedMotion()
 if(active===sensorActive)return
 sensorActive=active
 if(!active)resetCardFx()
 if(Ledger.setSensorActive)Ledger.setSensorActive(active)
}
document.addEventListener('visibilitychange',syncSensor)
listenPref(motionPref,syncSensor)
new MutationObserver(syncSensor).observe(document.getElementById('sheet'),{attributes:true,attributeFilter:['open']})
function clamp(v,lo,hi){return v<lo?lo:v>hi?hi:v}
function resetCardFx(){
 if(tiltRaf)cancelAnimationFrame(tiltRaf)
 tiltRaf=0
 tiltTx=tiltTy=tiltCx=tiltCy=0
 if(!card)return
 card.style.transform=''
 for(const g of layers)g.style.transform=''
 if(sheen)sheen.style.opacity='0'
}
function applyCardFx(){
 if(!sensorActive){tiltRaf=0;return}
 tiltCx+=(tiltTx-tiltCx)*0.16
 tiltCy+=(tiltTy-tiltCy)*0.16
 card.style.transform='perspective(920px) rotateX('+(-tiltCy*4.2).toFixed(2)+'deg) rotateY('+(tiltCx*5.2).toFixed(2)+'deg)'
 for(const g of layers){
   const d=Number(g.dataset.d||1)
   g.style.transform='translate3d('+(tiltCx*13*d).toFixed(2)+'px,'+(tiltCy*8*d).toFixed(2)+'px,0)'
 }
 if(sheen){
   sheen.style.setProperty('--sx',(52+tiltCx*40).toFixed(1)+'%')
   sheen.style.setProperty('--sy',(24-tiltCy*28).toFixed(1)+'%')
   sheen.style.opacity=Math.min(1,0.28+Math.hypot(tiltCx,tiltCy)*0.72).toFixed(2)
 }
 if(Math.abs(tiltTx-tiltCx)+Math.abs(tiltTy-tiltCy)>0.004)tiltRaf=requestAnimationFrame(applyCardFx)
 else tiltRaf=0
}
function scheduleCardFx(){
 if(!sensorActive||tiltRaf)return
 tiltRaf=requestAnimationFrame(applyCardFx)
}
window.onTilt=function(gx,gy){
 if(!sensorActive)return
 sensorSeen=true
 tiltTx=clamp(-gx/6.5,-1,1)
 tiltTy=clamp((gy-6.2)/5.5,-1,1)
 scheduleCardFx()
}
document.addEventListener('pointermove',e=>{
 if(sensorSeen||!sensorActive)return
 const card=e.target.closest&&e.target.closest('.card')
 if(!card)return
 const r=card.getBoundingClientRect()
 tiltTx=clamp(((e.clientX-r.left)/r.width-0.5)*2,-1,1)
 tiltTy=clamp(((e.clientY-r.top)/r.height-0.5)*2,-1,1)
 scheduleCardFx()
})
document.addEventListener('pointerleave',e=>{
 if(sensorSeen||!e.target||!e.target.classList||!e.target.classList.contains('card'))return
 tiltTx=0;tiltTy=0;scheduleCardFx()
},true)

// 2. Full-Year Heatmap + 24-Hour Polar Clock Ring
let yearCache={year:0,dayMap:new Map(),allRows:[],selected:''}
function yearInsightsPanel(){
 const year=month.getFullYear()
 const yStart=+new Date(year,0,1),yEnd=+new Date(year+1,0,1)
 const allRows=JSON.parse(Ledger.rows(yStart,yEnd))
 const dayMap=new Map(),hourSum=new Array(24).fill(0),hourCnt=new Array(24).fill(0)
 let yearOut=0,yearInc=0,peakOut=0,peakKey=''
 for(const r of allRows){
   const [,n,,,,t]=r
   if(n>0){yearInc+=n;continue}
   if(n===0)continue
   const spent=-n,d=new Date(t),k=day(d),h=d.getHours()
   yearOut+=spent
   hourSum[h]+=spent;hourCnt[h]++
   if(!dayMap.has(k))dayMap.set(k,{out:0,items:[]})
   const entry=dayMap.get(k)
   entry.out+=spent;entry.items.push(r)
   if(entry.out>peakOut){peakOut=entry.out;peakKey=k}
 }
 const now=new Date(),todayEnd=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12,0,0)
 const yearLast=new Date(year,11,31,12,0,0)
 const capDate=year<now.getFullYear()?yearLast:year>now.getFullYear()?null:todayEnd
 let elapsedDays=0,zeroDays=0,curStreak=0,maxStreak=0
 if(capDate){
   for(let d=new Date(year,0,1,12,0,0);d<=capDate;d.setDate(d.getDate()+1)){
     elapsedDays++
     if(!dayMap.has(day(d))){zeroDays++;if(++curStreak>maxStreak)maxStreak=curStreak}
     else curStreak=0
   }
 }
 const spendDays=dayMap.size,avgDay=elapsedDays?Math.round(yearOut/elapsedDays):0
 const vals=[...dayMap.values()].map(v=>v.out).sort((a,b)=>a-b)
 const q=(p)=>vals.length?vals[Math.min(vals.length-1,Math.floor(vals.length*p))]:1
 const t1=vals.length<4?peakOut*0.25:q(0.25),t2=vals.length<4?peakOut*0.55:q(0.55),t3=vals.length<4?peakOut*0.85:q(0.82)
 const level=v=>!v?0:v<=t1?1:v<=t2?2:v<=t3?3:4

 const defaultDay=peakKey||(year===now.getFullYear()?day(now):year+'-01-01')
 const jan1=new Date(year,0,1,12,0,0),startPad=(jan1.getDay()+6)%7
 const cells=[]
 for(let i=0;i<startPad;i++)cells.push('<span class="heatPad"></span>')
 const monthCols=[]
 let lastM=-1,dayIdx=0
 for(let d=new Date(year,0,1,12,0,0);d.getFullYear()===year;d.setDate(d.getDate()+1),dayIdx++){
   const k=day(d),entry=dayMap.get(k),lv=level(entry?entry.out:0)
   const col=Math.floor((startPad+dayIdx)/7)
   if(d.getMonth()!==lastM){lastM=d.getMonth();monthCols.push([col,(lastM+1)+'月'])}
   const sel=k===defaultDay?' sel':''
   cells.push('<button class="heatCell lv'+lv+sel+'" data-day="'+k+'" title="'+k+' ¥ '+fmtMoney(entry?entry.out:0)+'" onclick="selectHeatDay(\''+k+'\')"></button>')
 }
 const totalCols=Math.ceil(cells.length/7)
 const monthBar=monthCols.map(([col,name])=>'<span style="grid-column:'+(col+1)+'">'+name+'</span>').join('')
 yearCache={year,dayMap,allRows,selected:defaultDay}

 const maxH=Math.max(1,...hourSum)
 let peakH=0
 for(let h=1;h<24;h++)if(hourSum[h]>hourSum[peakH])peakH=h
 const hourColor=h=>h>=5&&h<=10?'#48b590':h>=11&&h<=16?'#e5a63e':h>=17&&h<=21?'#e26e4e':'#8270d4'
 const spokes=[]
 for(let h=0;h<24;h++){
   const ang=(h/24)*Math.PI*2-Math.PI/2
   const r0=50,r1=hourSum[h]?r0+10+Math.round((hourSum[h]/maxH)*42):r0+5
   const x1=(130+Math.cos(ang)*r0).toFixed(1),y1=(130+Math.sin(ang)*r0).toFixed(1)
   const x2=(130+Math.cos(ang)*r1).toFixed(1),y2=(130+Math.sin(ang)*r1).toFixed(1)
   const op=hourSum[h]?(h===peakH?'1':'0.82'):'0.16'
   spokes.push('<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+hourColor(h)+'" stroke-width="'+(h===peakH?7:5.5)+'" stroke-linecap="round" opacity="'+op+'"/>')
 }
 const periods=[
   ['清晨 5–10点','#48b590','🌅 早起自律派',[5,6,7,8,9,10]],
   ['午间 11–16点','#e5a63e','☀️ 午间主力派',[11,12,13,14,15,16]],
   ['傍晚 17–21点','#e26e4e','🌆 傍晚烟火派',[17,18,19,20,21]],
   ['深夜 22–4点','#8270d4','🌙 深夜活跃派',[22,23,0,1,2,3,4]]
 ].map(([name,color,tag,hrs])=>({name,color,tag,sum:hrs.reduce((s,h)=>s+hourSum[h],0)}))
 const topPeriod=[...periods].sort((a,b)=>b.sum-a.sum)[0]
 const persona=yearOut?topPeriod.tag:'✨ 静待开账'
 const peakSlot=yearOut?pad(peakH)+':00–'+pad((peakH+1)%24)+':00':'暂无记录'

 return '<section class="insightStats">'+
   '<div class="box miniStat"><small>'+year+'年总支出</small><b>¥ '+fmtMoney(yearOut)+'</b><small>共 '+spendDays+' 天有消费</small></div>'+
   '<div class="box miniStat"><small>零消费最长连胜</small><b class="state-ok">'+maxStreak+' 天</b><small>零消费 '+zeroDays+' 天</small></div>'+
   '<div class="box miniStat"><small>日均消费</small><b>¥ '+fmtMoney(avgDay)+'</b><small>'+(peakKey?'峰值 '+peakKey.slice(5).replace('-','/') :'暂无峰值')+'</small></div>'+
   '</section>'+
   '<section class="box heatBox"><div class="row"><h3>'+year+'年消费热力图</h3><div class="heatLegend"><small>少</small><i class="lv0"></i><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><i class="lv4"></i><small>多</small></div></div>'+
   '<div class="heatOuter"><div class="heatWeeks"><span>一</span><span></span><span>三</span><span></span><span>五</span><span></span><span>日</span></div><div class="heatScroll" id="heatScroll"><div class="heatMonths" style="grid-template-columns:repeat('+totalCols+',13px)">'+monthBar+'</div><div class="heatGrid">'+cells.join('')+'</div></div></div>'+
   '<div id="heatDetail" class="heatDetail">'+renderHeatDetail(yearCache.selected)+'</div></section>'+
   '<section class="box clockCard"><div class="row"><h3>24小时消费星环</h3><span class="pill ok">'+persona+'</span></div>'+
   '<div class="clockWrap"><svg class="clockSvg" viewBox="0 0 260 260" aria-hidden="true">'+
   '<circle cx="130" cy="130" r="50" fill="var(--surface-soft)" stroke="var(--line)" stroke-width="1"/>'+
   '<circle cx="130" cy="130" r="74" fill="none" stroke="var(--line-soft)" stroke-dasharray="3 4"/>'+
   '<circle cx="130" cy="130" r="98" fill="none" stroke="var(--line-soft)" stroke-dasharray="3 4"/>'+
   spokes.join('')+
   '<text x="130" y="18" text-anchor="middle" class="clockTick">00</text>'+
   '<text x="244" y="134" text-anchor="middle" class="clockTick">06</text>'+
   '<text x="130" y="252" text-anchor="middle" class="clockTick">12</text>'+
   '<text x="16" y="134" text-anchor="middle" class="clockTick">18</text>'+
   '</svg><div class="clockCenter"><small>高峰时段</small><b>'+peakSlot+'</b></div></div>'+
   '<div class="periodGrid">'+periods.map(p=>'<div class="periodItem"><div class="row"><span class="catTitle"><i class="swatch" style="background:'+p.color+'"></i>'+p.name+'</span><b>'+(yearOut?(100*p.sum/yearOut).toFixed(0):0)+'%</b></div><small>¥ '+fmtMoney(p.sum)+'</small></div>').join('')+'</div></section>'
}
function renderHeatDetail(k){
 if(!k)return '<small>点击上方任意日期格子查看当日支出</small>'
 const entry=yearCache.dayMap.get(k)
 if(!entry||!entry.items.length){
   const future=k>day(new Date())
   return '<div class="row"><b>'+dayHeading(k)+'</b><span class="pill '+(future?'neutral':'ok')+'">'+(future?'未到该日':'零消费日 ✓')+'</span></div>'
 }
 return '<div class="row"><b>'+dayHeading(k)+'</b><b>共支出 ¥ '+fmtMoney(entry.out)+'</b></div><div class="heatBills">'+
   entry.items.slice(0,5).map(([id,n,c,note,src,t])=>'<button class="heatBill" onclick="edit('+id+')"><span>'+escapeText(note||c)+' <small>'+time(new Date(t))+' · '+escapeText(src)+'</small></span><b>−¥ '+fmtMoney(n)+'</b></button>').join('')+
   (entry.items.length>5?'<small>另有 '+(entry.items.length-5)+' 笔，可在账本页查看完整明细</small>':'')+'</div>'
}
function selectHeatDay(k){
 haptic(0)
 yearCache.selected=k
 for(const el of document.querySelectorAll('.heatCell.sel'))el.classList.remove('sel')
 const target=document.querySelector('.heatCell[data-day="'+k+'"]')
 if(target)target.classList.add('sel')
 const box=$('heatDetail')
 if(box)box.innerHTML=renderHeatDetail(k)
}
function scrollHeatToSelected(){
 const sc=$('heatScroll'),sel=sc&&sc.querySelector('.heatCell.sel')
 if(sc&&sel)sc.scrollLeft=Math.max(0,sel.offsetLeft-sc.clientWidth/2)
}
