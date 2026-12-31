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
function fxNoticeOn(){return prefGet('fx_notice','1')!=='0'}
function fxInsertOn(){return prefGet('fx_insert','1')!=='0'}
function fxCardOn(){return prefGet('fx_card','1')!=='0'}
function fxHapticOn(){return prefGet('fx_haptic','1')!=='0'}
function skyMode(){return prefGet('fx_sky','auto')||'auto'}
function haptic(style=0){
 if(!fxHapticOn())return
 try{if(window.Ledger&&Ledger.haptic)Ledger.haptic(style)}catch(e){}
}
function toggleFx(key){
 const next=prefGet(key,'1')==='0'
 prefSet(key,next?'1':'0')
 if(key==='fx_insert'&&!next)clearFresh()
 if(key==='fx_card'&&!next)resetCardFx()
 haptic(key==='fx_haptic'&&next?1:0)
 refresh()
 if(key==='fx_notice'&&next&&Ledger.canNotify&&!Ledger.canNotify()){
   toast('请先在系统设置中开启通知权限')
   Ledger.settings(4)
   return
 }
 toast((key==='fx_notice'?'通知栏常驻概览':key==='fx_insert'?'新增支出粒子凝聚':key==='fx_card'?'首页月卡 3D 视差':'微震动触感反馈')+(next?'已开启':'已关闭'))
}
const INSERT_FX_LIST=[['1','粒子凝聚'],['0','关闭']]
const DELETE_FX_LIST=[['collapse','几何坍缩'],['shatter','空间破碎'],['off','关闭']]
function deleteFxMode(){
 const mode=prefGet('fx_delete','collapse')
 return DELETE_FX_LIST.some(([key])=>key===mode)?mode:'collapse'
}
function setInsertFx(mode){
 const option=INSERT_FX_LIST.find(([key])=>key===mode)
 if(!option)return
 prefSet('fx_insert',mode)
 if(mode==='0')clearFresh()
 haptic(0);refresh();toast('新增支出特效：'+option[1])
}
function setDeleteFx(mode){
 const option=DELETE_FX_LIST.find(([key])=>key===mode)
 if(!option)return
 prefSet('fx_delete',mode)
 if(mode==='off')stopShatterFx()
 haptic(0);refresh();toast('删除条目特效：'+option[1])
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
 const notice=fxNoticeOn(),blocked=notice&&Ledger.canNotify&&!Ledger.canNotify()
 const c=fxCardOn(),h=fxHapticOn(),insert=fxInsertOn()?'1':'0',del=deleteFxMode(),mode=skyMode()
 return '<section class="box groupCard">'+
   '<button class="settingRow" id="toggleCardFx" onclick="toggleFx(\'fx_card\')"><i class="ic sm" style="--ic-bg:#135e4d22;--ic-fg:#135e4d">'+icon('星光')+'</i><span class="settingText"><h3>首页月卡 3D 视差</h3><small>倾斜手机时山峦太阳呈景深视差</small></span><span class="pill '+(c?'ok':'neutral')+'">'+(c?'已开启':'已关闭')+'</span></button>'+
   '<div class="skyRow"><div class="skyHead"><i class="ic sm" style="--ic-bg:#e58d5822;--ic-fg:#d9783e">'+icon('天色')+'</i><span class="settingText"><h3>首页月卡时段天色</h3><small>默认随时间在凌晨、早、中、下、傍晚、夜间自动变换</small></span></div>'+
   '<div class="skyChips">'+SKY_LIST.map(([k,n])=>'<button class="skyChip'+(mode===k?' active':'')+'" data-sky-opt="'+k+'" onclick="setSkyMode(\''+k+'\')">'+n+'</button>').join('')+'</div></div>'+
   '<button class="settingRow" id="toggleHaptic" onclick="toggleFx(\'fx_haptic\')"><i class="ic sm" style="--ic-bg:#8b6fc722;--ic-fg:#8b6fc7">'+icon('触感')+'</i><span class="settingText"><h3>微震动触感反馈</h3><small>切换页面、保存账单与交互操作时轻微触感</small></span><span class="pill '+(h?'ok':'neutral')+'">'+(h?'已开启':'已关闭')+'</span></button>'+
   '<div class="skyRow" id="insertFxRow"><div class="skyHead"><i class="ic sm" style="--ic-bg:#159c7722;--ic-fg:#159c77">'+icon('星光')+'</i><span class="settingText"><h3>新增支出特效</h3><small>新支出入账或进入账本时展示入场特效</small></span></div>'+
   '<div class="skyChips">'+INSERT_FX_LIST.map(([k,n])=>`<button class="skyChip${insert===k?' active':''}" data-insert-fx="${k}" onclick="setInsertFx('${k}')">${n}</button>`).join('')+'</div></div>'+
   '<div class="skyRow" id="deleteFxRow"><div class="skyHead"><i class="ic sm" style="--ic-bg:#d9783e22;--ic-fg:#d9783e">'+icon('星光')+'</i><span class="settingText"><h3>删除条目特效</h3><small>删除账单时在原位播放特效，可切换风格或关闭</small></span></div>'+
   '<div class="skyChips">'+DELETE_FX_LIST.map(([k,n])=>`<button class="skyChip${del===k?' active':''}" data-delete-fx="${k}" onclick="setDeleteFx('${k}')">${n}</button>`).join('')+'</div></div>'+
   '<div class="noticeOptions"><button class="settingRow" id="toggleNoticeFx" onclick="'+(blocked?'Ledger.settings(4)':"toggleFx('fx_notice')")+'">'+
   '<i class="ic sm" style="--ic-bg:#135e4d22;--ic-fg:#135e4d">'+icon('待确认')+'</i><span class="settingText"><h3>通知栏常驻概览</h3><small>'+
   (blocked?'未授通知权限，点此允许发送通知':'在下拉通知栏置顶静默显示本月/今日支出与预算，点击直达记一笔')+'</small></span>'+
   '<span class="pill '+(blocked?'warn':notice?'ok':'neutral')+'">'+(blocked?'去授权':notice?'已开启':'已关闭')+'</span></button>'+
   (blocked?'<button id="disableNoticeFx" aria-label="关闭通知栏常驻概览" onclick="toggleFx(\'fx_notice\')">关闭</button>':'')+'</div>'+
   '</section>'
}

// Expense insertion. No observers or frame callbacks survive the effect.
const fxSheet=document.getElementById('sheet')
let cancelInsert=null,insertRetry=null,insertDeferred=false,beforeExpense=null
let fullViewportW=innerWidth,fullViewportH=innerHeight
window.addEventListener('resize',()=>{
 if(Math.abs(innerWidth-fullViewportW)>2){
   fullViewportW=innerWidth;fullViewportH=innerHeight
 }else fullViewportH=Math.max(fullViewportH,innerHeight)
})
function keyboardOpen(){
 return innerHeight<fullViewportH-80||
   !!(window.visualViewport&&visualViewport.height<Math.max(innerHeight,fullViewportH)-80)
}
let viewportWait=null,viewportTimedOut=false
function stopViewportWait(){
 if(viewportWait)viewportWait()
 viewportWait=null
}
function scheduleViewportResume(){
 if(viewportWait||document.hidden)return
 let settle
 function finish(timeout=false){
   stopViewportWait()
   // A split window or a persistently shorter visual viewport must not loop.
   if(timeout)fullViewportH=innerHeight
   viewportTimedOut=timeout
   try{resumeInsert()}finally{viewportTimedOut=false}
 }
 function resized(){
   clearTimeout(settle)
   if(!keyboardOpen())settle=setTimeout(finish,90)
 }
 const deadline=setTimeout(()=>finish(true),450)
 window.addEventListener('resize',resized)
 if(window.visualViewport)visualViewport.addEventListener('resize',resized)
 viewportWait=()=>{
   clearTimeout(settle);clearTimeout(deadline)
   window.removeEventListener('resize',resized)
   if(window.visualViewport)visualViewport.removeEventListener('resize',resized)
 }
}
function resumeInsert(){
 if(insertDeferred&&!viewportWait&&!document.hidden&&!fxSheet.open&&tab===0)renderRows()
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){stopViewportWait();stopInsertFx()}
 else resumeInsert()
})
fxSheet.addEventListener('close',resumeInsert)
function stopInsertFx(){
 if(insertRetry){insertRetry();insertRetry=null}
 if(cancelInsert)cancelInsert()
}
function clearFresh(){
 stopViewportWait()
 beforeExpense=null;insertDeferred=false
 stopInsertFx()
 if(Ledger.takeFreshExpenses)Ledger.takeFreshExpenses(0,0,true)
}
listenPref(motionPref,()=>{if(reducedMotion()){stopShatterFx();clearFresh()}})

const shatterDuration=740,collapseDuration=760
let cancelShatter=null
function stopShatterFx(){
 if(cancelShatter)cancelShatter()
}
function captureShatter(id,fromSwipe){
 const mode=deleteFxMode()
 if(mode==="off"||tab!==0||document.hidden||reducedMotion())return null
 const wrap=document.querySelector('.billWrap[data-id="'+id+'"]')
 const row=wrap&&wrap.querySelector('.bill')
 if(!row)return null
 const rect=wrap.getBoundingClientRect(),navTop=document.querySelector('nav').getBoundingClientRect().top
 if(!rect.width||!rect.height||rect.bottom<=0||rect.top>=navTop)return null
 const ic=row.querySelector('.ic'),amt=row.querySelector('b')
 const delRect=fromSwipe?wrap.querySelector('.billDel').getBoundingClientRect():null
 const style=getComputedStyle(row),dark=document.documentElement.classList.contains('dark')
 const border=style.getPropertyValue('--line').trim()||(dark?'#263731':'#e4ebe6')
 return {mode,ink:style.color,border,rect,fromSwipe,delRect,icRect:ic.getBoundingClientRect(),amtRect:amt.getBoundingClientRect(),
   dark,income:amt.classList.contains('income'),
   tone:getComputedStyle(ic).getPropertyValue('--ic-fg').trim()||'#135e4d',surface:style.backgroundColor,
   ox:fromSwipe?rect.right-Math.min(delRect.width*.65,rect.width*.28):rect.left+rect.width*.42,
   oy:rect.top+rect.height*.5}
}
// Integrate drag analytically so fragments and their debris meet even on slow frames.
function flight(seconds){return (1-Math.exp(-3.6*seconds))/3.6}
function shatterGeometry({rect,ox,oy,icRect,amtRect,delRect,tone}){
 const rand=Math.random,jitter=()=>rand()*2-1,offset=()=>(rand()<.5?-1:1)*(6+8*rand())
 const shards=[],cracks=new Path2D(),debris=[],grid=[]
 const far=Math.max(ox-rect.left,rect.right-ox)
 function triangle(a,b,c,gradIdx){
   const x=(a.x+b.x+c.x)/3,y=(a.y+b.y+c.y)/3
   const path=new Path2D(),rim=new Path2D()
   path.moveTo(a.x-x,a.y-y);path.lineTo(b.x-x,b.y-y);path.lineTo(c.x-x,c.y-y);path.closePath()
   // Catch the light on a single sloping edge, never trace the perimeter.
   rim.moveTo(c.x-x,c.y-y)
   if(a.y<b.y)rim.lineTo(a.x-x,a.y-y)
   else rim.lineTo(b.x-x,b.y-y)
   const dx=x-ox,dy=y-oy,angle=Math.atan2(dy*4,dx)+jitter()*.56
   const speed=45+rand()*150,delay=25+70*Math.min(1,Math.hypot(dx,dy)/far)
   const inside=r=>x>=r.left&&x<=r.right&&Math.max(a.y,b.y,c.y)>r.top&&Math.min(a.y,b.y,c.y)<r.bottom
   const toneKind=delRect&&inside(delRect)?'delete':inside(icRect)?'icon':inside(amtRect)?'amount':'body'
   const span=Math.max(a.x,b.x,c.x)-Math.min(a.x,b.x,c.x)
   shards.push({x,y,path,rim,toneKind,span,gradIdx,rx:offset(),ry:offset(),
     core:span>rect.width*.09&&Math.abs(dx)<far*.65,
     depth:.65+rand()*.53,skew:jitter()*.35,delay,life:390+rand()*230,
     vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
     omega:jitter()*4,flip:4+rand()*8})
 }
 // Warp shared vertices towards the impact while keeping the four borders fixed.
 function focus(v,origin,min,max){
   const distance=v-origin,span=distance<0?origin-min:max-origin
   return !distance||span<=0?origin:origin+distance*Math.pow(Math.abs(distance)/span,.38)
 }
 for(let j=0;j<=3;j++){
   const line=[]
   for(let i=0;i<=8;i++)line.push({
     x:focus(rect.left+rect.width*(i+(i&&i<8?jitter()*.27:0))/8,ox,rect.left,rect.right),
     y:focus(rect.top+rect.height*(j+(j&&j<3?jitter()*.23:0))/3,oy,rect.top,rect.bottom)})
   grid.push(line)
 }
 // The warp can make a cell concave. Only split along an interior diagonal.
 function positive(a,b,c){
   return (b.x-a.x)*(c.y-a.y)>(b.y-a.y)*(c.x-a.x)
 }
 for(let j=0;j<3;j++)for(let i=0;i<8;i++){
   const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i]
   const g=Math.floor(rand()*4)
   if(positive(a,b,c)&&positive(c,d,a)&&(rand()<.5||!positive(b,c,d)||!positive(d,a,b))){
     triangle(a,b,c,g);triangle(c,d,a,g^2)
   }
   else{triangle(b,c,d,g);triangle(d,a,b,g^2)}
 }
 const colors=['#fff','#7be8ff','#ffe3a3',tone]
 for(let i=0;i<9;i++){
   const angle=(i+jitter()*.25)*2*Math.PI/9
   const cos=Math.cos(angle),dx=cos*(cos<0?ox-rect.left:rect.right-ox)
   const dy=Math.sin(angle)*rect.height*.5
   cracks.moveTo(ox,oy)
   for(let k=1;k<=5;k++){
     const x=ox+dx*k/5,y=oy+dy*k/5+(k===5?0:jitter()*4)
     cracks.lineTo(x,y)
     if(k===2||k===4){
       cracks.lineTo(x+dx*.11-dy*.36,y+dy*.1+jitter()*10)
       cracks.moveTo(x,y)
     }
     if(k===2)debris.push({x,y,delay:35+rand()*45})
   }
 }
 for(let i=0;i<44;i++){
   const dust=i>=24,s=shards[(i*17)%48]
   if(i>=9){
     const age=s.life*(.18+rand()*.47),t=age/1000
     debris.push({delay:s.delay+age,x:s.x+s.vx*flight(t),y:s.y+s.vy*flight(t)+47.5*t*t})
   }
   const p=debris[i],angle=Math.atan2(p.y-oy,p.x-ox)+jitter()*1.3,speed=40+rand()*135
   Object.assign(p,{dust,life:shatterDuration-p.delay,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
     color:colors[i%4],size:dust?.8+rand():2+rand()*4,spin:jitter()*7,angle})
 }
 return {shards,cracks,debris}
}
function roundRectPath(ctx,x,y,w,h,r){
 r=Math.max(0,Math.min(r,w/2,h/2))
 ctx.beginPath();ctx.moveTo(x+r,y)
 ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r)
 ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r)
 ctx.closePath()
}
function collapseRenderer(ctx,shot){
 const {rect,surface,border,ink,tone,dark}=shot
 const W=rect.width,H=rect.height,cx=rect.left+W/2,cy=rect.top+H/2
 const pi=Math.PI,dir=shot.fromSwipe?-1:1,endW=W*(1+.06*Math.sin(pi*.75))
 const beamColor=dark?tone:'#08634f'
 function pose(ms){
   const u=clamp(ms/280,0,1),wave=Math.sin(u*pi)
   const amp=(1.6+2.4*u)*Math.sin(u*pi*.92+.12)
   const pulse=Math.sin(u*pi*7)*(.35+.65*wave)
   ctx.translate(Math.sin(ms*.155)*amp,Math.cos(ms*.21)*amp*.55)
   ctx.rotate(dir*(.055*wave+.02*Math.sin(ms*.095)*wave))
   ctx.scale(1+.07*pulse,1-.13*pulse)
 }
 function stroke(color,width,alpha){
   ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 function block(x,y,w,h,r,color,alpha){
   roundRectPath(ctx,x,y,w,h,r)
   ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.fill()
 }
 function diamond(x,r,solid){
   ctx.beginPath();ctx.moveTo(x,-r);ctx.lineTo(x+r,0)
   ctx.lineTo(x,r);ctx.lineTo(x-r,0);ctx.closePath()
   if(solid){
     ctx.globalAlpha=1;ctx.fillStyle=beamColor;ctx.fill()
     stroke(dark?'white':tone,1,1)
   }
 }
 function card(w,h,charge,compression){
   const x=-w/2,y=-h/2,a=1-compression
   block(x,y,w,h,14,surface,1)
   stroke(border,1,1);stroke(tone,1.5,.45+.55*charge)
   ctx.save();ctx.scale(1,h/H)
   block(x+18,-18,36,36,11,tone,.18*a)
   diamond(x+36,10,false);stroke(tone,2,a)
   block(x+68,-11,w*.25,8,4,ink,.68*a)
   block(x+68,5,w*.16,6,3,ink,.28*a)
   block(w*.25,-5,w*.19,10,5,tone,.9*a)
   ctx.restore()
   const d=5+5*charge
   ctx.beginPath()
   for(const i of [-1,1])for(const j of [-1,1]){
     const X=i*(w/2-d),Y=j*(h/2-d)
     ctx.moveTo(X-8*i,Y);ctx.lineTo(X,Y);ctx.lineTo(X,Y-8*j)
   }
   stroke(tone,1.6,a)
 }
 function beam(w,h,alpha){
   ctx.save()
   ctx.shadowColor=tone;ctx.shadowBlur=dark?12:6
   block(-w/2,-h/2,w,h,1,beamColor,alpha)
   ctx.shadowBlur=0
   block(-w/2,-.5,w,1,0,'white',alpha)
   ctx.restore()
 }
 function flash(u){
   const eo=1-(1-u)**3,fade=1-u
   ctx.beginPath();ctx.arc(0,0,6+34*eo,0,2*pi);stroke(beamColor,2.2*fade,fade)
   ctx.save();ctx.rotate(eo*pi/6)
   diamond(0,5+24*eo,false);stroke(tone,1.6*fade,fade)
   ctx.restore()
   ctx.beginPath()
   for(let i=0;i<8;i++){
     const angle=i*pi/4,x=Math.cos(angle),y=Math.sin(angle)
     const length=i%2?34:54,head=8+length*eo,tail=5+(length+3)*eo*eo
     ctx.moveTo(x*tail,y*tail);ctx.lineTo(x*head,y*head)
   }
   stroke(beamColor,2.4*fade,fade)
   if(u<.65)diamond(0,u<.25?7+14*u:10.5*(.65-u)/.4,true)
 }
 return function draw(ms){
   ctx.save();ctx.translate(cx,cy)
   if(ms<280){
     const u=ms/280
     ctx.save();pose(Math.max(0,ms-22))
     roundRectPath(ctx,-W/2,-H/2,W,H,14);stroke(tone,1.2,.24*Math.sin(u*pi))
     ctx.restore();pose(ms);card(W,H,u,0)
   }else if(ms<470){
     const u=(ms-280)/190,e=u**2.6
     const h=Math.max(2.4,H*(1-e)+2.4*e),w=W*(1+.06*Math.sin(u*pi*.75))
     card(w,h,1,Math.min(1,u*1.7))
     ctx.beginPath()
     for(const y of [-1,1]){
       const offset=y*(h/2+9*(1-e))
       ctx.moveTo(-w/2,offset);ctx.lineTo(w/2,offset)
     }
     stroke(tone,.8,Math.sin(u*pi))
     beam(w,2.4,e)
   }else if(ms<610){
     const u=(ms-470)/140,w=Math.max(4,endW*(1-u**2.4))
     beam(w,2.4+2.2*Math.sin(u*pi),1)
     diamond(-w/2,4,true);diamond(w/2,4,true)
     if(u>.55)diamond(0,2+5*(u-.55)/.45,true)
   }else flash((ms-610)/150)
   ctx.restore()
 }
}
function shatterRenderer(ctx,shot){
 const {ox,oy,dark,tone}=shot
 const {shards,cracks,debris}=shatterGeometry(shot)
 const faces=[[-26,-18,26,18],[8,-14,-6,12],[24,12,-16,-20],[-12,14,4,-10]].map(([x,y,u,v],i)=>{
   const g=ctx.createLinearGradient(x,y,u,v)
   g.addColorStop(0,dark?'#102420d1':'#ffffffeb')
   g.addColorStop(.48,dark?i%2?'#195461bb':'#376962aa':i%2?'#62c8c4aa':'#b1e5f5c2')
   g.addColorStop(.51,dark?'#b6fff7bc':'#ffffffdd')
   g.addColorStop(1,dark?i%2?'#35b6c080':'#6ce6c47a':i%2?'#125c4c48':'#167a797d')
   return g
 })
 const glow=ctx.createRadialGradient(ox,oy,0,ox,oy,66)
 glow.addColorStop(0,'white');glow.addColorStop(.35,'#abfffdaa');glow.addColorStop(1,'#79faff00')
 const diamond=new Path2D()
 diamond.moveTo(-.5,0);diamond.lineTo(0,-.14);diamond.lineTo(.5,0);diamond.lineTo(0,.14);diamond.closePath()
 function impact(ms){
   ctx.save()
   if(ms<165){
     const fade=1-ms/165
     ctx.globalAlpha=fade;ctx.fillStyle=glow;ctx.fillRect(ox-66,oy-66,132,132)
     ctx.globalAlpha=.24*fade;ctx.lineWidth=3.6;ctx.strokeStyle=dark?'#7be8ff':tone;ctx.stroke(cracks)
     ctx.globalAlpha=.42*fade;ctx.lineWidth=.85
     ctx.translate(1.1,0);ctx.strokeStyle='#5eead4';ctx.stroke(cracks)
     ctx.translate(-2.2,0);ctx.strokeStyle='#ffd48a';ctx.stroke(cracks)
     ctx.translate(1.1,0);ctx.globalAlpha=fade;ctx.lineWidth=1;ctx.strokeStyle='#fff';ctx.stroke(cracks)
   }
   if(ms>=15){
     const u=(ms-15)/215,r=6+106*u*(2-u)
     ctx.globalAlpha=.65*(1-u);ctx.lineWidth=.9
     for(let i=0;i<2;i++){
       ctx.strokeStyle=i?'#ffd48a':'#5eead4'
       ctx.beginPath();ctx.ellipse(ox+i*1.5,oy,r,r*.68,-.14,0,2*Math.PI);ctx.stroke()
     }
   }
   ctx.restore()
 }
 return function draw(ms){
   for(const s of shards){
     const age=Math.max(0,ms-s.delay),t=age/1000,u=age/s.life
     if(u>=1)continue
     const fade=Math.min(1,(1-u)*2.4),phase=t*s.flip,travel=flight(t)
     const scale=1+(s.depth-1.1)*u,shear=s.skew*Math.sin(phase)
     ctx.save()
     ctx.translate(s.x+s.vx*travel,s.y+s.vy*travel+47.5*t*t)
     ctx.rotate(t*s.omega);ctx.scale(scale*Math.cos(phase),scale)
     ctx.transform(1,-shear*.45,shear,1,0,0)
     if(s.core&&age<170){
       ctx.globalAlpha=.24*(1-age/170)
       ctx.translate(1.1,0);ctx.fillStyle='#4be3ff';ctx.fill(s.path)
       ctx.translate(-2.2,0);ctx.fillStyle='#ffd285';ctx.fill(s.path)
       ctx.translate(1.1,0)
     }
     ctx.clip(s.path)
     ctx.globalAlpha=fade;ctx.fillStyle=faces[s.gradIdx];ctx.fillRect(-s.span,-48,s.span*2,96)
     const body=s.toneKind==='body'
     ctx.fillStyle=body?(dark?'#daefff':'#315c68'):s.toneKind==='delete'?'#ff5671':tone
     if(!body){ctx.globalAlpha=fade*.28;ctx.fill(s.path)}
     ctx.globalAlpha=fade*(body?.22:.56)
     ctx.fillRect(s.rx-s.span*.62,s.ry-3,s.span*1.24,body?3:7)
     if(body)ctx.fillRect(s.rx-s.span*.45,s.ry-Math.sign(s.ry)*9,s.span*.8,2)
     const glint=Math.pow(Math.abs(Math.sin(phase+.3)),8)
     if(glint>.02){
       ctx.save();ctx.rotate(-.62);ctx.fillStyle='#fff';ctx.globalAlpha=fade*glint*.88
       ctx.fillRect((phase%Math.PI-1.28)*32-5,-64,10,128);ctx.restore()
     }
     if(!dark){
       ctx.globalAlpha=fade*.16;ctx.lineWidth=2;ctx.strokeStyle='#4be3ff';ctx.stroke(s.rim)
     }
     ctx.globalAlpha=fade;ctx.lineWidth=.65
     ctx.strokeStyle=dark?'rgba(205,255,245,.62)':'rgba(255,255,255,.72)';ctx.stroke(s.rim)
     ctx.restore()
   }
   if(ms<230)impact(ms)
   for(const p of debris){
     const age=ms-p.delay,u=age/p.life
     if(u<0||u>=1)continue
     const t=age/1000,travel=flight(t)
     ctx.save()
     ctx.translate(p.x+p.vx*travel,p.y+p.vy*travel+47.5*t*t)
     ctx.globalAlpha=(1-u)*(.65+.35*Math.sin(t*24+p.spin))
     ctx.fillStyle=p.color
     if(p.dust){
       ctx.beginPath();ctx.arc(0,0,p.size,0,2*Math.PI);ctx.fill()
     }else{
       ctx.rotate(p.angle+t*p.spin);ctx.scale(p.size,p.size);ctx.fill(diamond)
     }
     ctx.restore()
   }
 }
}
function startShatterFx(shot){
 stopShatterFx()
 if(!shot||document.hidden||reducedMotion())return
 const {rect,mode}=shot,startW=innerWidth,initialY=scrollY
 const top=Math.max(0,rect.top-96),end=Math.min(innerHeight,rect.bottom+148)
 const canvas=document.createElement('canvas'),dpr=Math.min(devicePixelRatio||1,2)
 canvas.dataset.mode=mode
 canvas.className='fxCanvas shatterCanvas';canvas.setAttribute('aria-hidden','true')
 canvas.style.cssText='left:0;top:'+top+'px;width:'+startW+'px;height:'+(end-top)+'px'
 canvas.width=Math.floor(startW*dpr);canvas.height=Math.floor((end-top)*dpr)
 const ctx=canvas.getContext('2d')
 if(!ctx){canvas.width=canvas.height=0;return}
 ctx.scale(dpr,dpr);ctx.translate(0,-top)
 const draw=mode==='collapse'?collapseRenderer(ctx,shot):shatterRenderer(ctx,shot)
 const duration=mode==='collapse'?collapseDuration:shatterDuration
 let frame=0
 function cleanup(){
   cancelAnimationFrame(frame)
   observer.disconnect()
   window.removeEventListener('scroll',onScroll)
   window.removeEventListener('resize',onResize)
   document.removeEventListener('visibilitychange',onVisibility)
   canvas.width=0;canvas.height=0;canvas.remove()
   cancelShatter=null
 }
 function onScroll(){if(scrollY!==initialY)cleanup()}
 function onResize(){if(innerWidth!==startW)cleanup()}
 function onVisibility(){if(document.hidden)cleanup()}
 const observer=new MutationObserver(()=>{
   if(fxSheet.open||!canvas.isConnected)cleanup()
 })
 document.body.append(canvas)
 observer.observe(fxSheet,{attributes:true,attributeFilter:['open']})
 observer.observe(document.body,{childList:true})
 window.addEventListener('scroll',onScroll,{passive:true})
 window.addEventListener('resize',onResize)
 document.addEventListener('visibilitychange',onVisibility)
 cancelShatter=cleanup
 const start=performance.now()
 function tick(){
   const ms=performance.now()-start
   if(ms>=duration){cleanup();return}
   ctx.clearRect(0,top,startW,end-top)
   draw(ms)
   frame=requestAnimationFrame(tick)
 }
 tick()
}
function freshIds(){
 if(!fxInsertOn()||reducedMotion()){clearFresh();return []}
 const waiting=!viewportTimedOut&&keyboardOpen()
 if(document.hidden||fxSheet.open||waiting||viewportWait){
   insertDeferred=true
   if(waiting)scheduleViewportResume()
   return []
 }
 insertDeferred=false
 const previous=beforeExpense
 beforeExpense=null
 const ids=Ledger.takeFreshExpenses?JSON.parse(Ledger.takeFreshExpenses(+month,+shift(1),false)):
   previous&&previous.month===+month?rows.filter(r=>r[1]<=0&&!previous.ids.has(r[0])).map(r=>r[0]):[]
 return query?[]:ids.slice(-3)
}
const insertDuration=940,insertStagger=140
function expenseCloud(row,rect){
 const dark=document.documentElement.classList.contains('dark')
 const icon=row.querySelector('.ic'),tone=icon.style.getPropertyValue('--ic-fg')
 const colors=dark?[tone,'#68efbd','#c9f39d','#fff6cf']:[tone,tone,'#135e4d','#e5a63e']
 const zones=[icon,row.querySelector('span'),row.querySelector('b')].map(el=>el.getBoundingClientRect())
 const ix=zones[0].left+zones[0].width/2,iy=zones[0].top+zones[0].height/2
 const particles=Array.from({length:72},(_,i)=>{
   const z=zones[i%3],phase=Math.random()*Math.PI*2,radius=45+Math.random()*38
   const x=i%3?z.left+z.width*(.1+.8*Math.random()):ix
   const y=i%3?z.top+z.height*(.3+.4*Math.random()):iy
   const dx=clamp(radius*Math.cos(phase),rect.left-x-12,rect.right-x+12)
   const dy=radius*Math.sin(phase)*.88
   const kind=i<26?'core':i<60?'dust':'star'
   const size=kind==='core'?1.6+Math.random()*1.5:kind==='dust' ? .9+Math.random():3+Math.random()*2
   return {kind,size,x,y,phase,dx,dy,cx:.52*dx-.64*dy,cy:.52*dy+.64*dx,
     delay:Math.random()*145,color:colors[i%4]}
 })
 const sparks=Array.from({length:8},(_,i)=>({
   x:i%2?zones[2].left+zones[2].width*Math.random():ix+Math.random()*32-16,
   y:iy-8-Math.random()*12,dx:Math.random()*16-8,dy:10+Math.random()*8,
   color:colors[i%4],delay:500+Math.random()*80
 }))
 return {dark,tone,ix,iy,particles,sparks}
}
function drawStar(ctx,x,y,size,angle){
 ctx.beginPath()
 for(let i=0;i<8;i++){
   const a=angle+i*Math.PI/4,r=i%2?size*.28:size
   ctx.lineTo(x+r*Math.cos(a),y+r*Math.sin(a))
 }
 ctx.closePath();ctx.fill()
}
function drawParticle(ctx,p,t){
 // Sample the same accelerating Bezier backwards for a continuous tapered trail.
 const alpha=Math.min(1,t*6,(1-t)*5)
 ctx.fillStyle=ctx.strokeStyle=p.color
 let x,y
 for(let i=0;i<=(p.kind==='core'?4:0);i++){
   const u=Math.max(0,t-i*.036)**2,v=1-u
   const px=p.x+v*v*p.dx+2*u*v*p.cx,py=p.y+v*v*p.dy+2*u*v*p.cy
   if(i){
     ctx.globalAlpha=alpha*.72*(1-i/5)
     ctx.lineWidth=p.size*1.25*(1-i/5)
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(px,py);ctx.stroke()
   }else{
     ctx.globalAlpha=alpha
     if(p.kind==='star'){
       drawStar(ctx,px,py,p.size*(.55+t),p.phase+t*1.4)
       return
     }
     if(p.kind==='dust')ctx.globalAlpha*=.55+.45*Math.sin(p.phase+t*36)
     else{
       ctx.globalAlpha=.16*alpha
       ctx.beginPath();ctx.arc(px,py,p.size*2.5,0,Math.PI*2);ctx.fill()
       ctx.globalAlpha=alpha
     }
     ctx.beginPath();ctx.arc(px,py,p.size,0,Math.PI*2);ctx.fill()
   }
   x=px;y=py
 }
}
function drawSweep(ctx,rect,t,dark,tone){
 const {left,top,right,bottom,width,height}=rect,r=14
 const fade=Math.sin(Math.PI*t)
 ctx.beginPath()
 ctx.moveTo(left+r,top)
 ctx.arcTo(right,top,right,bottom,r);ctx.arcTo(right,bottom,left,bottom,r)
 ctx.arcTo(left,bottom,left,top,r);ctx.arcTo(left,top,right,top,r)
 ctx.closePath()
 ctx.strokeStyle=tone
 ctx.globalAlpha=.09*fade;ctx.lineWidth=5;ctx.stroke()
 ctx.globalAlpha=.46*fade;ctx.lineWidth=1;ctx.stroke()
 ctx.save()
 ctx.clip()
 const x=left-60+t*(width+120),y=top+height/2
 const angle=Math.PI/10
 for(const radius of [56,13]){
   const core=radius===13
   const shine=core?(dark?'#e9fff2':'#ffffff'):tone
   const opacity=core?(dark ? .36:.52):(dark ? .22:.20)
   const dx=radius*Math.cos(angle),dy=radius*Math.sin(angle)
   const g=ctx.createLinearGradient(x-dx,y-dy,x+dx,y+dy)
   g.addColorStop(0,shine+'00');g.addColorStop(.5,shine);g.addColorStop(1,shine+'00')
   ctx.fillStyle=g;ctx.globalAlpha=fade*opacity
   ctx.fillRect(left,top,width,height)
 }
 ctx.restore()
}
function drawExpense(ctx,{rect,cloud},ms){
 const {dark,tone,ix,iy,particles,sparks}=cloud
 ctx.save()
 ctx.globalCompositeOperation=dark?'lighter':'source-over'
 ctx.lineCap='round'
 for(const p of particles){
   const t=(ms-p.delay)/510
   if(t>0&&t<1)drawParticle(ctx,p,t)
 }
 const ring=(ms-240)/340,wave=(ms-470)/180
 ctx.strokeStyle=dark?'#68efbd':tone
 if(ring>0&&ring<1){
   ctx.beginPath();ctx.arc(ix,iy,18+22*(1-ring)**2,0,Math.PI*2)
   ctx.globalAlpha=.12*Math.sin(Math.PI*ring);ctx.lineWidth=5;ctx.stroke()
   ctx.globalAlpha*=5;ctx.lineWidth=1.4;ctx.stroke()
 }
 if(wave>0&&wave<1){
   ctx.globalAlpha=.65*(1-wave);ctx.lineWidth=.85
   ctx.beginPath();ctx.arc(ix,iy,18+17*wave,0,Math.PI*2);ctx.stroke()
 }
 if(ms>380&&ms<780)drawSweep(ctx,rect,(ms-380)/400,dark,tone)
 for(const p of sparks){
   const t=(ms-p.delay)/360
   if(t<=0||t>=1)continue
   ctx.fillStyle=p.color;ctx.globalAlpha=.86*Math.sin(Math.PI*t)
   drawStar(ctx,p.x+t*p.dx,p.y-p.dy*t*(2-t),3.6-2*t,t)
 }
 ctx.restore()
}
function startInsertFx(ids,retried=false){
 const startW=innerWidth,startH=innerHeight
 const results=$('results')
 const nodes=[...results.querySelectorAll('.bill[data-id]')].filter(el=>ids.includes(+el.dataset.id)&&!el.querySelector('.income'))
 if(!nodes.length)return
 // Cleanup restores the normal swipe transition. Finish its scale reset before measuring.
 if(retried)for(const row of nodes){
   if(row.getAnimations)for(const animation of row.getAnimations()){
     if(animation.transitionProperty==='transform')animation.finish()
   }
 }
 // Finish the initial page slide before sampling viewport coordinates.
 if($('main').getAnimations)for(const animation of $('main').getAnimations()){
   if(animation.animationName==='appear')animation.finish()
 }
 const bottom=document.querySelector('nav').getBoundingClientRect().top
 const first=nodes[0].getBoundingClientRect(),last=nodes[nodes.length-1].getBoundingClientRect()
 // Keep a compact batch above the navigation bar, including intervening day headers.
 if(nodes.length>1&&last.bottom-first.top<=bottom-16&&(first.top<0||last.bottom>bottom)){
   window.scrollBy({top:first.top<0?first.top-8:last.bottom-bottom+8,behavior:'instant'})
 }else if(first.top<0||first.bottom>bottom)nodes[0].scrollIntoView({block:'center',behavior:'instant'})
 const targets=nodes.map(row=>({row,rect:row.getBoundingClientRect()}))
   .filter(({rect})=>rect.top<bottom&&rect.bottom>0)
 if(!targets.length)return
 const left=Math.max(0,Math.min(...targets.map(t=>t.rect.left))-20)
 const right=Math.min(innerWidth,Math.max(...targets.map(t=>t.rect.right))+20)
 const top=Math.max(0,targets[0].rect.top-64)
 const end=Math.min(innerHeight,targets[targets.length-1].rect.bottom+64)
 const canvas=document.createElement('canvas'),dpr=Math.min(devicePixelRatio||1,2)
 canvas.className='fxCanvas';canvas.setAttribute('aria-hidden','true')
 canvas.style.cssText='left:'+left+'px;top:'+top+'px;width:'+(right-left)+'px;height:'+(end-top)+'px'
 canvas.width=Math.ceil((right-left)*dpr);canvas.height=Math.ceil((end-top)*dpr)
 const ctx=canvas.getContext('2d')
 if(!ctx){canvas.width=canvas.height=0;return}
 ctx.scale(dpr,dpr);ctx.translate(-left,-top)
 for(const t of targets)t.cloud=expenseCloud(t.row,t.rect)
 document.body.append(canvas)
 let frame=0
 const initialY=scrollY,start=performance.now()
 function cleanup(){
   cancelAnimationFrame(frame)
   observer.disconnect()
   window.removeEventListener('scroll',onScroll)
   window.removeEventListener('resize',onResize)
   document.removeEventListener('visibilitychange',cleanup)
   for(const {row} of targets){
     if(row.hasAttribute('style'))row.removeAttribute('style')
     row.classList.remove('condensing')
   }
   results.style.removeProperty('padding-bottom')
   canvas.width=0;canvas.height=0;canvas.remove()
   cancelInsert=null
 }
 // Ignore a queued scroll event from our own instant positioning.
 function onScroll(e){if(!e.isTrusted||scrollY!==initialY)cleanup()}
 function onResize(){
   cleanup()
   if(!retried&&innerWidth===startW&&innerHeight>startH&&performance.now()-start<350){
     let lastH=innerHeight,settle
     const cancel=()=>{
       clearTimeout(settle)
       window.removeEventListener('resize',wait)
       if(window.visualViewport)visualViewport.removeEventListener('resize',wait)
       insertRetry=null
     }
     const wait=()=>{
       if(innerWidth!==startW||innerHeight<lastH){cancel();return}
       lastH=innerHeight
       clearTimeout(settle)
       settle=setTimeout(()=>{
         cancel()
         if(!document.hidden&&!fxSheet.open&&tab===0)startInsertFx(ids,true)
       },70)
     }
     insertRetry=cancel
     window.addEventListener('resize',wait)
     if(window.visualViewport)visualViewport.addEventListener('resize',wait)
     wait()
   }
 }
 const observer=new MutationObserver(()=>{
   if(fxSheet.open||!canvas.isConnected||targets.some(t=>!t.row.isConnected))cleanup()
 })
 observer.observe(fxSheet,{attributes:true,attributeFilter:['open']})
 observer.observe(document.body,{childList:true,subtree:true})
 window.addEventListener('scroll',onScroll,{passive:true})
 window.addEventListener('resize',onResize)
 document.addEventListener('visibilitychange',cleanup)
 cancelInsert=cleanup
 for(const {row} of targets)row.classList.add('condensing')
 const ease=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3)
 function tick(now){
   const elapsed=now-start
   if(elapsed>=insertDuration+insertStagger*(targets.length-1)){cleanup();return}
   ctx.clearRect(left,top,right-left,end-top)
   let missing=0
   targets.forEach((target,i)=>{
     const {row,rect}=target,ms=elapsed-i*insertStagger
     const slot=ease(ms/240),reveal=ease((ms-380)/400)
     row.style.height=rect.height*slot+'px'
     missing+=rect.height*(1-slot)
     row.style.opacity=reveal
     row.style.transform='scale('+(.955+.045*reveal)+')'
     if(ms>0&&ms<insertDuration)drawExpense(ctx,target,ms)
   })
   // Keep the document tall enough when centering a row near the bottom.
   results.style.paddingBottom=missing+'px'
   frame=requestAnimationFrame(tick)
 }
 tick(start)
}

// 1. 3D Parallax Hero Card
let tiltTx=0,tiltTy=0,tiltCx=0,tiltCy=0,tiltRaf=0,sensorSeen=false
let card=null,layers=[],cardVisible=false,sensorActive=false
const cardObserver=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.target===card)cardVisible=e.isIntersecting&&e.intersectionRatio>0
 syncSensor()
})
function mountCard(){
 cardObserver.disconnect()
 card=document.querySelector('.card')
 layers=card?card.querySelectorAll('.pLayer'):[]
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
 const active=cardVisible&&(tab===0||tab===1)&&!fxSheet.open&&!document.hidden&&fxCardOn()&&!reducedMotion()
 if(active===sensorActive)return
 sensorActive=active
 if(!active)resetCardFx()
 if(Ledger.setSensorActive)Ledger.setSensorActive(active)
}
document.addEventListener('visibilitychange',syncSensor)
listenPref(motionPref,syncSensor)
new MutationObserver(syncSensor).observe(fxSheet,{attributes:true,attributeFilter:['open']})
function clamp(v,lo,hi){return v<lo?lo:v>hi?hi:v}
function resetCardFx(){
 if(tiltRaf)cancelAnimationFrame(tiltRaf)
 tiltRaf=0
 tiltTx=tiltTy=tiltCx=tiltCy=0
 if(!card)return
 card.style.transform=''
 for(const g of layers)g.style.transform=''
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
   const spent=-n,d=new Date(t),k=day(d),h=d.getHours()
   yearOut+=spent
   if(spent){hourSum[h]+=spent;hourCnt[h]++}
   if(!dayMap.has(k))dayMap.set(k,{out:0,items:[]})
   const entry=dayMap.get(k)
   entry.out+=spent;entry.items.push(r)
   if(entry.out>peakOut){peakOut=entry.out;peakKey=k}
 }
 const now=new Date(),todayEnd=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12,0,0)
 const yearLast=new Date(year,11,31,12,0,0)
 const capDate=year<now.getFullYear()?yearLast:year>now.getFullYear()?null:todayEnd
 let pastOut=0,elapsedDays=0,zeroDays=0,curStreak=0,maxStreak=0
 if(capDate){
   for(let d=new Date(year,0,1,12,0,0);d<=capDate;d.setDate(d.getDate()+1)){
     elapsedDays++
     const amount=(dayMap.get(day(d))||{}).out||0
     if(amount){pastOut+=amount;curStreak=0}
     else if(pastOut){zeroDays++;maxStreak=Math.max(maxStreak,++curStreak)}
   }
 }
 const vals=[...dayMap.values()].map(v=>v.out).filter(Boolean).sort((a,b)=>a-b)
 const spendDays=vals.length,avgDay=elapsedDays?Math.round(pastOut/elapsedDays):0
 const q=(p)=>vals.length?vals[Math.min(vals.length-1,Math.floor((vals.length-1)*p))]:1
 const t1=vals.length<4?peakOut*0.25:q(0.25),t2=vals.length<4?peakOut*0.55:q(0.55),t3=vals.length<4?peakOut*0.85:q(0.82)
 const level=v=>!v?0:v===peakOut?4:v<=t1?1:v<=t2?2:v<=t3?3:4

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
   '<div class="box miniStat"><small>零消费最长连胜</small><b class="state-ok">'+maxStreak+' 天</b><small>首笔实付起 · 零消费 '+zeroDays+' 天</small></div>'+
   '<div class="box miniStat"><small>日均消费</small><b>'+(elapsedDays?'¥ '+fmtMoney(avgDay):'—（未开始）')+'</b><small>'+(peakKey?'峰值 '+peakKey.slice(5).replace('-','/') :'暂无峰值')+'</small></div>'+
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
 return '<div class="row"><b>'+dayHeading(k)+'</b><b>'+(entry.out?'共支出 ¥ '+fmtMoney(entry.out):'零消费日 ✓')+'</b></div><div class="heatBills">'+
   entry.items.slice(0,5).map(([id,n,c,note,src,t])=>'<button class="heatBill" onclick="edit('+id+')"><span>'+escapeText(note||c)+' <small>'+time(new Date(t))+' · '+escapeText(src)+'</small></span><b>'+(n?'−':'')+'¥ '+fmtMoney(n)+'</b></button>').join('')+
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
