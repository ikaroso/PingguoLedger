// Offline visual delights: 6-period dynamic mountain sky, 3D parallax card, haptics,
// studio glass coin jar with minted metallic coins, year heatmap & 24h clock ring
let statsView=0
const fxMem={}
const reducedMotion=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches
function prefGet(k,def){
 try{if(window.Ledger&&Ledger.getPref)return Ledger.getPref(k,def)}catch(e){}
 try{const v=localStorage.getItem(k);if(v!==null)return v}catch(e){}
 return k in fxMem?fxMem[k]:def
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
   '<button class="settingRow" id="toggleHaptic" onclick="toggleFx(\'fx_haptic\')"><i class="ic sm" style="--ic-bg:#8b6fc722;--ic-fg:#8b6fc7">'+icon('触感')+'</i><span class="settingText"><h3>微震动触感反馈</h3><small>切换页面、保存账单与晃动金币罐时轻微触感</small></span><span class="pill '+(h?'ok':'neutral')+'">'+(h?'已开启':'已关闭')+'</span></button>'+
   '</section>'
}

// 1. 3D Parallax Hero Card & Specular Sheen
let tiltTx=0,tiltTy=0,tiltCx=0,tiltCy=0,tiltRaf=0,sensorSeen=false
let jarGx=0,jarGy=0.44,lastShakeAt=0
function clamp(v,lo,hi){return v<lo?lo:v>hi?hi:v}
function resetCardFx(){
 tiltTx=tiltTy=tiltCx=tiltCy=0
 const card=document.querySelector('.card')
 if(!card)return
 card.style.transform=''
 for(const g of card.querySelectorAll('.pLayer'))g.style.transform=''
 const sheen=card.querySelector('.cardSheen')
 if(sheen)sheen.style.opacity='0'
}
function applyCardFx(){
 const card=document.querySelector('.card')
 if(!card||!fxCardOn()||reducedMotion()){tiltRaf=0;return}
 tiltCx+=(tiltTx-tiltCx)*0.16
 tiltCy+=(tiltTy-tiltCy)*0.16
 card.style.transform='perspective(920px) rotateX('+(-tiltCy*4.2).toFixed(2)+'deg) rotateY('+(tiltCx*5.2).toFixed(2)+'deg)'
 for(const g of card.querySelectorAll('.pLayer')){
   const d=Number(g.dataset.d||1)
   g.style.transform='translate3d('+(tiltCx*13*d).toFixed(2)+'px,'+(tiltCy*8*d).toFixed(2)+'px,0)'
 }
 const sheen=card.querySelector('.cardSheen')
 if(sheen){
   sheen.style.setProperty('--sx',(52+tiltCx*40).toFixed(1)+'%')
   sheen.style.setProperty('--sy',(24-tiltCy*28).toFixed(1)+'%')
   sheen.style.opacity=Math.min(1,0.28+Math.hypot(tiltCx,tiltCy)*0.72).toFixed(2)
 }
 if(Math.abs(tiltTx-tiltCx)+Math.abs(tiltTy-tiltCy)>0.004)tiltRaf=requestAnimationFrame(applyCardFx)
 else tiltRaf=0
}
function scheduleCardFx(){
 if(!fxCardOn()||reducedMotion()||tiltRaf)return
 tiltRaf=requestAnimationFrame(applyCardFx)
}
window.onTilt=function(gx,gy,shake){
 sensorSeen=true
 tiltTx=clamp(-gx/6.5,-1,1)
 tiltTy=clamp((gy-6.2)/5.5,-1,1)
 scheduleCardFx()
 jarGx=clamp(-gx/9.8,-1.25,1.25)*0.48
 jarGy=clamp(gy/9.8,-1.25,1.25)*0.48
 if(Math.abs(jarGx)+Math.abs(jarGy)<0.12){jarGx=0;jarGy=0.38}
 if(shake>2.8&&jarState&&Date.now()-lastShakeAt>360){
   lastShakeAt=Date.now()
   shakeJar(Math.min(1.6,shake/4.5))
 }
}
document.addEventListener('pointermove',e=>{
 if(sensorSeen||!fxCardOn()||reducedMotion())return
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

// 2. Studio-Grade Sculpted Glass Coin Jar with Minted Metallic Coins
let jarState=null
function stopJar(){
 if(jarState&&jarState.raf)cancelAnimationFrame(jarState.raf)
 jarState=null
}
function jarShortAmount(cents){
 const y=Math.abs(cents)/100
 if(y>=10000)return '¥'+(y/10000).toFixed(1)+'万'
 if(y>=1000)return '¥'+(y/1000).toFixed(1)+'k'
 return '¥'+(y%1===0?y.toFixed(0):y.toFixed(y<100?1:0))
}
function shadeHex(hex,amt){
 const n=parseInt(hex.slice(1),16)
 const r=clamp((n>>16)+amt,0,255),g=clamp(((n>>8)&255)+amt,0,255),b=clamp((n&255)+amt,0,255)
 return 'rgb('+r+','+g+','+b+')'
}
function makeCoinSprite(r,color,parent,amt,dpr){
 const pad=6,size=Math.ceil((r+pad)*2*dpr),cx=size/2,cy=size/2
 const c=document.createElement('canvas')
 c.width=size;c.height=size
 const g=c.getContext('2d')
 g.scale(dpr,dpr)
 const ox=r+pad,oy=r+pad
 // Outer brushed champagne-gold metallic bevel rim
 const rim=g.createLinearGradient(ox-r,oy-r,ox+r,oy+r)
 rim.addColorStop(0,'#fff3c9')
 rim.addColorStop(0.28,'#ecc26a')
 rim.addColorStop(0.55,'#b9862d')
 rim.addColorStop(0.82,'#f6d98c')
 rim.addColorStop(1,'#8c611b')
 g.beginPath();g.arc(ox,oy,r,0,Math.PI*2);g.fillStyle=rim;g.fill()
 // Subtle milled coin edge notches
 const notches=Math.max(18,Math.round(r*1.15))
 g.save();g.translate(ox,oy)
 g.strokeStyle='rgba(75,45,8,0.22)';g.lineWidth=0.9
 for(let i=0;i<notches;i++){
   const a=(i/notches)*Math.PI*2
   g.beginPath();g.moveTo(Math.cos(a)*(r-1.8),Math.sin(a)*(r-1.8));g.lineTo(Math.cos(a)*(r-0.2),Math.sin(a)*(r-0.2));g.stroke()
 }
 g.restore()
 // Recessed jewel-enamel inner disc
 const ir=r-3.2
 const enamel=g.createRadialGradient(ox-ir*0.32,oy-ir*0.36,ir*0.08,ox,oy,ir)
 enamel.addColorStop(0,shadeHex(color,38))
 enamel.addColorStop(0.58,color)
 enamel.addColorStop(1,shadeHex(color,-36))
 g.beginPath();g.arc(ox,oy,ir,0,Math.PI*2);g.fillStyle=enamel;g.fill()
 // Inner recessed bevel groove (top dark, bottom highlight)
 g.beginPath();g.arc(ox,oy,ir-0.5,Math.PI*0.95,Math.PI*2.05)
 g.strokeStyle='rgba(0,0,0,0.26)';g.lineWidth=1.2;g.stroke()
 g.beginPath();g.arc(ox,oy,ir-0.5,0,Math.PI)
 g.strokeStyle='rgba(255,255,255,0.28)';g.lineWidth=1.1;g.stroke()
 // Fine stamped gold inner filigree circle
 if(ir>16){
   g.beginPath();g.arc(ox,oy,ir-3.6,0,Math.PI*2)
   g.setLineDash([2.2,2.2]);g.strokeStyle='rgba(255,244,205,0.34)';g.lineWidth=0.85;g.stroke();g.setLineDash([])
 }
 // Soft curved glass-enamel top reflection
 g.beginPath();g.ellipse(ox-ir*0.18,oy-ir*0.42,ir*0.48,ir*0.24,-0.32,0,Math.PI*2)
 const gloss=g.createLinearGradient(ox,oy-ir*0.7,ox,oy-ir*0.1)
 gloss.addColorStop(0,'rgba(255,255,255,0.34)');gloss.addColorStop(1,'rgba(255,255,255,0)')
 g.fillStyle=gloss;g.fill()
 // Embossed typography
 g.textAlign='center';g.textBaseline='middle'
 g.shadowColor='rgba(10,20,16,0.42)';g.shadowBlur=1.6;g.shadowOffsetY=1
 g.fillStyle='#fffdf7'
 const maxTextW=ir*1.72
 if(r>=23){
   g.font='600 '+Math.max(9,Math.round(r*0.29))+'px -apple-system,sans-serif'
   g.globalAlpha=0.92;g.fillText(parent.slice(0,2),ox,oy-r*0.22,maxTextW)
   g.globalAlpha=1;g.font='700 '+Math.max(10,Math.round(r*0.34))+'px -apple-system,sans-serif'
   g.fillText(amt,ox,oy+r*0.22,maxTextW)
 }else{
   g.font='700 '+Math.max(9,Math.round(r*0.41))+'px -apple-system,sans-serif'
   g.fillText(amt,ox,oy+0.5,maxTextW)
 }
 return {canvas:c,half:r+pad}
}
function traceJarPath(ctx,j){
 const {l,r,top,bot,shoulder,cr}=j
 const neckL=l+26,neckR=r-26
 ctx.beginPath()
 ctx.moveTo(neckL,top)
 ctx.lineTo(neckR,top)
 ctx.quadraticCurveTo(neckR+4,shoulder-4,r,shoulder+14)
 ctx.lineTo(r,bot-cr)
 ctx.quadraticCurveTo(r,bot,r-cr,bot)
 ctx.lineTo(l+cr,bot)
 ctx.quadraticCurveTo(l,bot,l,bot-cr)
 ctx.lineTo(l,shoulder+14)
 ctx.quadraticCurveTo(neckL-4,shoulder-4,neckL,top)
 ctx.closePath()
}
function jarPanel(monthRows){
 const expenses=monthRows.filter(r=>r[1]<0)
 if(!expenses.length)return emptyBox(monthLabel()+'金币罐还是空的','点下方「记一笔」投入第一枚消费硬币')
 return '<section class="box jarCard"><div class="row jarTop"><div><h3>'+monthLabel()+'消费金币罐</h3><small>共 '+expenses.length+' 枚 · 倾斜摇晃手机或拖拽抛掷</small></div><button class="jarShakeBtn" id="jarShake" onclick="shakeJar(1)">摇一摇</button></div>'+
   '<div class="jarStage"><canvas id="jarCanvas"></canvas></div>'+
   '<div id="jarPick" class="jarPick">轻点罐中任意一枚金币查看消费详情</div></section>'
}
function mountJar(monthRows){
 stopJar()
 const canvas=$('jarCanvas')
 if(!canvas)return
 const expenses=monthRows.filter(r=>r[1]<0).sort((a,b)=>a[1]-b[1])
 if(!expenses.length)return
 const wrap=canvas.parentElement
 const w=Math.max(248,wrap.clientWidth||320),h=360
 const dpr=Math.min(window.devicePixelRatio||1,2.5)
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 canvas.style.width=w+'px';canvas.style.height=h+'px'
 const ctx=canvas.getContext('2d')
 const jarW=Math.min(w-26,304),l=Math.round((w-jarW)/2),r=l+jarW
 const geom={l,r,top:44,shoulder:66,bot:h-26,cr:34,inL:l+9,inR:r-9,inTop:72,inBot:h-35}
 const list=expenses.slice(0,48)
 if(expenses.length>48){
   const restSum=expenses.slice(48).reduce((s,row)=>s+row[1],0)
   list.push([0,restSum,'其他','其余 '+(expenses.length-48)+' 笔汇总','汇总',expenses[48][5]])
 }
 const densityScale=list.length>30?0.76:list.length>18?0.87:1
 const coins=list.map((row,idx)=>{
   const [id,n,c,note,src,t]=row
   const yuan=Math.abs(n)/100
   const rawR=19+Math.min(24,Math.log10(yuan+1)*9.2)
   const rad=Math.max(17,Math.round(rawR*densityScale))
   const parent=c.split('·')[0],color=catColor(c),amt=jarShortAmount(n)
   return {
     id,cents:n,cat:c,note,src,stamp:t,parent,color,amt,r:rad,
     sprite:makeCoinSprite(rad,color,parent,amt,dpr),
     x:geom.inL+rad+14+((idx*53)%Math.max(1,geom.inR-geom.inL-rad*2-28)),
     y:geom.inTop+rad+8+(idx%4)*24,
     vx:Math.sin(idx*2.3)*1.6,vy:0.5+(idx%3)*0.4,
     rot:Math.sin(idx)*0.24,vrot:(idx%2?1:-1)*0.014
   }
 })
 const state={canvas,ctx,w,h,dpr,geom,coins,sparks:[],selected:null,drag:null,raf:0}
 jarState=state

 function spawnSparks(x,y,count){
   for(let i=0;i<count&&state.sparks.length<36;i++){
     const a=Math.random()*Math.PI*2,sp=1.2+Math.random()*2.8
     state.sparks.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-0.8,life:1,sz:1.6+Math.random()*2.2})
   }
 }
 function pickCoin(px,py){
   for(let i=coins.length-1;i>=0;i--){
     const b=coins[i]
     if(Math.hypot(px-b.x,py-b.y)<=b.r+4)return b
   }
   return null
 }
 function showPick(b){
   state.selected=b
   const el=$('jarPick')
   if(!el||!b)return
   el.innerHTML='<div class="row jarDetail"><i class="swatch" style="background:'+b.color+'"></i><span><b>'+escapeText(b.note||b.cat)+'</b><small>'+shortStamp(b.stamp)+' · '+escapeText(b.src)+(b.note?' · '+escapeText(b.cat):'')+'</small></span><b class="jarAmt">−¥ '+fmtMoney(b.cents)+'</b>'+(b.id?'<button class="link" onclick="edit('+b.id+')">编辑'+chev('右')+'</button>':'')+'</div>'
 }
 canvas.onpointerdown=e=>{
   const rect=canvas.getBoundingClientRect()
   const px=e.clientX-rect.left,py=e.clientY-rect.top
   const hit=pickCoin(px,py)
   if(!hit)return
   try{canvas.setPointerCapture(e.pointerId)}catch(err){}
   state.drag={coin:hit,id:e.pointerId,sx:px,sy:py,lx:px,ly:py,vx:0,vy:0,t:Date.now(),moved:0}
   hit.vx=0;hit.vy=0
 }
 canvas.onpointermove=e=>{
   const d=state.drag
   if(!d||d.id!==e.pointerId)return
   const rect=canvas.getBoundingClientRect()
   const px=clamp(e.clientX-rect.left,geom.inL+d.coin.r,geom.inR-d.coin.r)
   const py=clamp(e.clientY-rect.top,geom.inTop+d.coin.r,geom.inBot-d.coin.r)
   d.vx=(px-d.lx)*0.65;d.vy=(py-d.ly)*0.65
   d.moved+=Math.hypot(px-d.lx,py-d.ly)
   d.lx=px;d.ly=py
   d.coin.x=px;d.coin.y=py
 }
 const release=e=>{
   const d=state.drag
   if(!d||d.id!==e.pointerId)return
   if(d.moved<10&&Date.now()-d.t<340){
     haptic(1);showPick(d.coin);spawnSparks(d.coin.x,d.coin.y,6)
   }else{
     d.coin.vx=clamp(d.vx*1.45,-16,16)
     d.coin.vy=clamp(d.vy*1.45,-16,16)
     d.coin.vrot=clamp(d.vx*0.022,-0.18,0.18)
     haptic(0)
   }
   state.drag=null
 }
 canvas.onpointerup=release
 canvas.onpointercancel=release

 function step(){
   if(jarState!==state||!canvas.isConnected){stopJar();return}
   if(document.hidden){state.raf=requestAnimationFrame(step);return}
   const gx=jarGx,gy=jarGy,sub=3,dt=1/sub
   for(let s=0;s<sub;s++){
     for(const b of coins){
       if(state.drag&&state.drag.coin===b)continue
       b.vx=(b.vx+gx*dt)*0.996
       b.vy=(b.vy+gy*dt)*0.996
       b.x+=b.vx*dt;b.y+=b.vy*dt
       b.rot+=b.vrot*dt;b.vrot*=0.984
     }
     for(let i=0;i<coins.length;i++){
       const a=coins[i]
       for(let j=i+1;j<coins.length;j++){
         const b=coins[j]
         const dx=b.x-a.x,dy=b.y-a.y,minD=a.r+b.r+0.8
         const d2=dx*dx+dy*dy
         if(d2>=minD*minD||d2===0)continue
         const dist=Math.sqrt(d2),nx=dx/dist,ny=dy/dist,pen=minD-dist
         const aDrag=state.drag&&state.drag.coin===a,bDrag=state.drag&&state.drag.coin===b
         const wa=aDrag?0:1/(a.r*a.r),wb=bDrag?0:1/(b.r*b.r),ws=wa+wb||1
         a.x-=nx*pen*(wa/ws);a.y-=ny*pen*(wa/ws)
         b.x+=nx*pen*(wb/ws);b.y+=ny*pen*(wb/ws)
         const rvx=b.vx-a.vx,rvy=b.vy-a.vy,vn=rvx*nx+rvy*ny
         if(vn<0){
           if(s===0&&-vn>4.5)spawnSparks((a.x+b.x)/2,(a.y+b.y)/2,2)
           const imp=-(1+0.34)*vn/ws
           a.vx-=imp*nx*wa;a.vy-=imp*ny*wa
           b.vx+=imp*nx*wb;b.vy+=imp*ny*wb
           const tx=-ny,ty=nx,vt=rvx*tx+rvy*ty
           a.vrot+=vt*0.0022;b.vrot-=vt*0.0022
         }
       }
     }
     // Keep coins inside curved glass jar walls, shoulder taper & bottom corners
     for(const b of coins){
       let minX=geom.inL+b.r,maxX=geom.inR-b.r
       const neckZone=geom.shoulder+18
       if(b.y<neckZone){
         const taper=clamp((neckZone-b.y)/28,0,1)*20
         if(minX+taper<maxX-taper){minX+=taper;maxX-=taper}
       }
       if(b.x<minX){b.x=minX;if(b.vx<0)b.vx*=-0.4}
       if(b.x>maxX){b.x=maxX;if(b.vx>0)b.vx*=-0.4}
       if(b.y<geom.inTop+b.r){b.y=geom.inTop+b.r;if(b.vy<0)b.vy*=-0.38}
       if(b.y>geom.inBot-b.r){
         b.y=geom.inBot-b.r
         if(b.vy>0)b.vy*=-0.38
         b.vx*=0.955;b.vrot=b.vx/b.r*0.26
       }
       // Soft curved bottom-corner confinement matching jar corner radius
       const cornerR=geom.cr-9
       const cLx=geom.inL+cornerR,cRx=geom.inR-cornerR,cY=geom.inBot-cornerR
       if(b.r<cornerR&&b.y>cY&&(b.x<cLx||b.x>cRx)){
         const cx=b.x<cLx?cLx:cRx,dx=b.x-cx,dy=b.y-cY,lim=Math.max(1,cornerR-b.r)
         const d=Math.hypot(dx,dy)
         if(d>lim){
           const nx=dx/d,ny=dy/d
           b.x=cx+nx*lim;b.y=cY+ny*lim
           const vn=b.vx*nx+b.vy*ny
           if(vn>0){b.vx-=1.35*vn*nx;b.vy-=1.35*vn*ny}
         }
       }
     }
   }
   for(let i=state.sparks.length-1;i>=0;i--){
     const sp=state.sparks[i]
     sp.x+=sp.vx;sp.y+=sp.vy;sp.vy+=0.08;sp.life-=0.045
     if(sp.life<=0)state.sparks.splice(i,1)
   }
   drawJar(state)
   state.raf=requestAnimationFrame(step)
 }
 state.raf=requestAnimationFrame(step)
}
function drawJar(state){
 const {ctx,w,h,dpr,geom,coins,sparks,selected}=state
 const {l,r,top,bot,shoulder,cr}=geom
 const dark=window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches
 ctx.setTransform(dpr,0,0,dpr,0,0)
 ctx.clearRect(0,0,w,h)

 // 1. Soft studio tabletop backdrop
 const stageBg=ctx.createRadialGradient(w*0.5,h*0.42,20,w*0.5,h*0.5,w*0.75)
 if(dark){stageBg.addColorStop(0,'#1f332c');stageBg.addColorStop(1,'#111b18')}
 else{stageBg.addColorStop(0,'#f9fcf8');stageBg.addColorStop(1,'#e6efe8')}
 ctx.fillStyle=stageBg;ctx.fillRect(0,0,w,h)
 // Tabletop horizon & contact shadow under jar
 const shelfY=bot-4
 ctx.fillStyle=dark?'rgba(0,0,0,0.22)':'rgba(19,62,50,0.06)'
 ctx.fillRect(0,shelfY,w,h-shelfY)
 const baseShadow=ctx.createRadialGradient(w/2,bot+3,18,w/2,bot+3,(r-l)*0.52)
 baseShadow.addColorStop(0,dark?'rgba(0,0,0,0.62)':'rgba(14,48,39,0.24)')
 baseShadow.addColorStop(1,'rgba(0,0,0,0)')
 ctx.fillStyle=baseShadow
 ctx.beginPath();ctx.ellipse(w/2,bot+3,(r-l)*0.48,13,0,0,Math.PI*2);ctx.fill()

 // 2. Jar rear glass interior
 ctx.save()
 traceJarPath(ctx,geom)
 const glassBack=ctx.createLinearGradient(l,top,r,bot)
 if(dark){
   glassBack.addColorStop(0,'rgba(165,220,200,0.09)')
   glassBack.addColorStop(0.5,'rgba(16,30,26,0.52)')
   glassBack.addColorStop(1,'rgba(130,200,175,0.12)')
 }else{
   glassBack.addColorStop(0,'rgba(255,255,255,0.78)')
   glassBack.addColorStop(0.55,'rgba(225,241,234,0.42)')
   glassBack.addColorStop(1,'rgba(255,255,255,0.72)')
 }
 ctx.fillStyle=glassBack;ctx.fill()
 ctx.clip()

 // 3. Minted coins inside the glass jar
 const glintAngle=Math.atan2(jarGy,jarGx)
 for(const b of coins){
   ctx.save()
   ctx.translate(b.x,b.y)
   // Grounded coin contact shadow
   ctx.beginPath();ctx.arc(1.5,3.5,b.r*0.97,0,Math.PI*2)
   ctx.fillStyle=dark?'rgba(0,0,0,0.42)':'rgba(15,44,36,0.18)';ctx.fill()
   ctx.rotate(b.rot)
   ctx.drawImage(b.sprite.canvas,-b.sprite.half,-b.sprite.half,b.sprite.half*2,b.sprite.half*2)
   // Live directional metallic shimmer responding to phone tilt & spin
   const shX=Math.cos(glintAngle-b.rot)*b.r*0.35,shY=Math.sin(glintAngle-b.rot)*b.r*0.35
   const shimmer=ctx.createRadialGradient(shX,shY,1,shX,shY,b.r*0.85)
   shimmer.addColorStop(0,'rgba(255,250,220,0.22)');shimmer.addColorStop(1,'rgba(255,250,220,0)')
   ctx.beginPath();ctx.arc(0,0,b.r-2,0,Math.PI*2);ctx.fillStyle=shimmer;ctx.fill()
   if(selected===b){
     ctx.beginPath();ctx.arc(0,0,b.r+2.4,0,Math.PI*2)
     ctx.strokeStyle=dark?'#b8f38b':'#135e4d';ctx.lineWidth=2.6;ctx.stroke()
   }
   ctx.restore()
 }
 // Impact golden sparks
 for(const sp of sparks){
   ctx.save();ctx.globalAlpha=sp.life
   ctx.fillStyle='#ffe89c'
   ctx.beginPath();ctx.arc(sp.x,sp.y,sp.sz,0,Math.PI*2);ctx.fill()
   ctx.restore()
 }

 // 4. Foreground curved glass specular overlays (drawn OVER coins for true glass depth!)
 // Thick refractive glass bottom crescent
 const baseGlass=ctx.createLinearGradient(0,bot-20,0,bot)
 baseGlass.addColorStop(0,'rgba(255,255,255,0)')
 baseGlass.addColorStop(0.55,dark?'rgba(170,235,212,0.14)':'rgba(255,255,255,0.52)')
 baseGlass.addColorStop(1,dark?'rgba(140,210,185,0.22)':'rgba(190,220,208,0.68)')
 ctx.fillStyle=baseGlass;ctx.fillRect(l,bot-20,r-l,22)

 // Left vertical curved specular glass reflection
 const leftSpec=ctx.createLinearGradient(l+6,0,l+32,0)
 leftSpec.addColorStop(0,'rgba(255,255,255,0)')
 leftSpec.addColorStop(0.45,dark?'rgba(255,255,255,0.16)':'rgba(255,255,255,0.58)')
 leftSpec.addColorStop(1,'rgba(255,255,255,0)')
 ctx.fillStyle=leftSpec
 ctx.fillRect(l+6,shoulder+16,26,bot-shoulder-cr-10)

 // Right subtle rim bounce light
 const rightSpec=ctx.createLinearGradient(r-22,0,r-4,0)
 rightSpec.addColorStop(0,'rgba(255,255,255,0)')
 rightSpec.addColorStop(0.6,dark?'rgba(160,235,210,0.12)':'rgba(255,255,255,0.38)')
 rightSpec.addColorStop(1,'rgba(255,255,255,0)')
 ctx.fillStyle=rightSpec
 ctx.fillRect(r-22,shoulder+22,18,bot-shoulder-cr-18)

 // Shoulder curved light arc
 ctx.strokeStyle=dark?'rgba(255,255,255,0.18)':'rgba(255,255,255,0.75)'
 ctx.lineWidth=2.4;ctx.lineCap='round'
 ctx.beginPath();ctx.moveTo(l+26,shoulder+2);ctx.quadraticCurveTo(l+11,shoulder+10,l+11,shoulder+34);ctx.stroke()
 ctx.restore()

 // 5. Crisp double-wall glass outer rim
 traceJarPath(ctx,geom)
 ctx.strokeStyle=dark?'rgba(175,228,210,0.30)':'rgba(28,84,68,0.22)'
 ctx.lineWidth=2.2;ctx.stroke()
 ctx.save();ctx.lineWidth=1.2;ctx.strokeStyle=dark?'rgba(255,255,255,0.15)':'rgba(255,255,255,0.85)'
 traceJarPath(ctx,{l:l+2.5,r:r-2.5,top:top+1,shoulder:shoulder+1,bot:bot-2.5,cr:cr-2});ctx.stroke();ctx.restore()

 // 6. Sculpted brushed-gold / sage metallic lid + neck glass ring
 const lidL=l+20,lidR=r-20,lidW=lidR-lidL,lidTop=16,lidH=24
 // Glass collar ring directly under lid
 ctx.fillStyle=dark?'rgba(180,230,210,0.22)':'rgba(255,255,255,0.86)'
 ctx.strokeStyle=dark?'rgba(175,228,210,0.32)':'rgba(28,84,68,0.20)'
 ctx.lineWidth=1.2
 ctx.beginPath();ctx.arc(lidL+6,top+3,4.5,Math.PI*0.5,Math.PI*1.5);ctx.lineTo(lidR-6,top-1.5);ctx.arc(lidR-6,top+3,4.5,-Math.PI*0.5,Math.PI*0.5);ctx.closePath();ctx.fill();ctx.stroke()

 // Brushed metallic cap body
 const capG=ctx.createLinearGradient(lidL,0,lidR,0)
 if(dark){
   capG.addColorStop(0,'#27473c');capG.addColorStop(0.24,'#4f8c76');capG.addColorStop(0.55,'#2d594a');capG.addColorStop(0.84,'#5d9e86');capG.addColorStop(1,'#1e3a30')
 }else{
   capG.addColorStop(0,'#c69745');capG.addColorStop(0.22,'#fae1a0');capG.addColorStop(0.52,'#d8aa54');capG.addColorStop(0.80,'#fff0c2');capG.addColorStop(1,'#a97c31')
 }
 ctx.fillStyle=capG
 ctx.beginPath()
 ctx.moveTo(lidL+9,lidTop);ctx.lineTo(lidR-9,lidTop)
 ctx.quadraticCurveTo(lidR,lidTop,lidR,lidTop+9);ctx.lineTo(lidR,lidTop+lidH-3)
 ctx.quadraticCurveTo(lidR,lidTop+lidH,lidR-4,lidTop+lidH);ctx.lineTo(lidL+4,lidTop+lidH)
 ctx.quadraticCurveTo(lidL,lidTop+lidH,lidL,lidTop+lidH-3);ctx.lineTo(lidL,lidTop+9)
 ctx.quadraticCurveTo(lidL,lidTop,lidL+9,lidTop);ctx.closePath()
 ctx.fill()
 // Lid subtle metallic knurling lines & top highlight
 ctx.strokeStyle='rgba(255,255,255,0.45)';ctx.lineWidth=1.2
 ctx.beginPath();ctx.moveTo(lidL+12,lidTop+2.5);ctx.lineTo(lidR-12,lidTop+2.5);ctx.stroke()
 ctx.strokeStyle='rgba(0,0,0,0.16)';ctx.lineWidth=1
 for(let x=lidL+12;x<lidR-10;x+=9){
   ctx.beginPath();ctx.moveTo(x,lidTop+6);ctx.lineTo(x,lidTop+lidH-4);ctx.stroke()
 }
}
function shakeJar(power=1){
 if(!jarState)return
 haptic(1)
 for(const b of jarState.coins){
   b.vx+=(Math.random()-0.5)*14*power
   b.vy-=((7+Math.random()*9)*power)
   b.vrot+=(Math.random()-0.5)*0.22
 }
 const g=jarState.geom
 for(let i=0;i<8;i++){
   jarState.sparks.push({
     x:g.inL+20+Math.random()*(g.inR-g.inL-40),
     y:g.inTop+40+Math.random()*(g.inBot-g.inTop-80),
     vx:(Math.random()-0.5)*3,vy:-1.5-Math.random()*2,life:1,sz:1.8+Math.random()*2
   })
 }
}

// 3. Full-Year Heatmap + 24-Hour Polar Clock Ring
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
