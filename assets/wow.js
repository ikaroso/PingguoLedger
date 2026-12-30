// Cool offline experiences: 3D parallax card, haptics, physics coin jar, year heatmap & 24h clock ring
let statsView=0
const reducedMotion=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches
function fxCardOn(){try{return localStorage.getItem('fx_card')!=='0'}catch(e){return true}}
function fxHapticOn(){try{return localStorage.getItem('fx_haptic')!=='0'}catch(e){return true}}
function haptic(style=0){
 if(!fxHapticOn())return
 try{if(window.Ledger&&Ledger.haptic)Ledger.haptic(style)}catch(e){}
}
function toggleFx(key){
 const next=key==='fx_card'?!fxCardOn():!fxHapticOn()
 try{localStorage.setItem(key,next?'1':'0')}catch(e){}
 if(key==='fx_card'&&!next)resetCardFx()
 haptic(key==='fx_haptic'&&next?1:0)
 refresh()
 toast((key==='fx_card'?'首页月卡 3D 视差':'微震动触感反馈')+(next?'已开启':'已关闭'))
}
function fxOptions(){
 const c=fxCardOn(),h=fxHapticOn()
 return '<section class="box groupCard">'+
   '<button class="settingRow" id="toggleCardFx" onclick="toggleFx(\'fx_card\')"><i class="ic sm" style="--ic-bg:#135e4d22;--ic-fg:#135e4d">'+icon('星光')+'</i><span class="settingText"><h3>首页月卡 3D 视差流光</h3><small>倾斜手机时山峦太阳呈景深视差与柔光流转</small></span><span class="pill '+(c?'ok':'neutral')+'">'+(c?'已开启':'已关闭')+'</span></button>'+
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

// 2. Physics Gravity Coin Jar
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
function jarPanel(monthRows){
 const expenses=monthRows.filter(r=>r[1]<0)
 if(!expenses.length)return emptyBox(monthLabel()+'金币罐还是空的','点下方「记一笔」投入第一枚消费硬币')
 return '<section class="box jarCard"><div class="row jarTop"><div><h3>'+monthLabel()+'消费金币罐</h3><small>共 '+expenses.length+' 枚 · 倾斜摇晃或手指拖拽抛掷</small></div><button class="jarShakeBtn" id="jarShake" onclick="shakeJar(1)">摇一摇</button></div>'+
   '<div class="jarFrame"><canvas id="jarCanvas"></canvas></div>'+
   '<div id="jarPick" class="jarPick">轻点任意一枚金币查看消费详情</div></section>'
}
function mountJar(monthRows){
 stopJar()
 const canvas=$('jarCanvas')
 if(!canvas)return
 const expenses=monthRows.filter(r=>r[1]<0).sort((a,b)=>a[1]-b[1])
 if(!expenses.length)return
 const wrap=canvas.parentElement
 const w=Math.max(240,wrap.clientWidth||320),h=320
 const dpr=Math.min(window.devicePixelRatio||1,2.5)
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 canvas.style.width=w+'px';canvas.style.height=h+'px'
 const ctx=canvas.getContext('2d')
 const list=expenses.slice(0,52)
 if(expenses.length>52){
   const restSum=expenses.slice(52).reduce((s,r)=>s+r[1],0)
   list.push([0,restSum,'其他','其余 '+(expenses.length-52)+' 笔汇总','汇总',expenses[52][5]])
 }
 const densityScale=list.length>34?0.78:list.length>20?0.88:1
 const coins=list.map((r,idx)=>{
   const [id,n,c,note,src,t]=r
   const yuan=Math.abs(n)/100
   const rawR=18+Math.min(25,Math.log10(yuan+1)*9.4)
   const rad=Math.max(16,Math.round(rawR*densityScale))
   const parent=c.split('·')[0]
   return {
     id,cents:n,cat:c,note,src,stamp:t,parent,color:catColor(c),
     amt:jarShortAmount(n),r:rad,
     x:rad+14+((idx*57)%Math.max(1,w-rad*2-28)),
     y:rad+10+(idx%4)*22,
     vx:(Math.sin(idx*2.3)*1.8),vy:0.6+(idx%3)*0.4,
     rot:Math.sin(idx)*0.22,vrot:(idx%2?1:-1)*0.015
   }
 })
 const state={canvas,ctx,w,h,dpr,coins,selected:null,drag:null,raf:0}
 jarState=state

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
   canvas.setPointerCapture(e.pointerId)
   state.drag={coin:hit,id:e.pointerId,sx:px,sy:py,lx:px,ly:py,vx:0,vy:0,t:Date.now(),moved:0}
   hit.vx=0;hit.vy=0
 }
 canvas.onpointermove=e=>{
   const d=state.drag
   if(!d||d.id!==e.pointerId)return
   const rect=canvas.getBoundingClientRect()
   const px=clamp(e.clientX-rect.left,d.coin.r+4,w-d.coin.r-4)
   const py=clamp(e.clientY-rect.top,d.coin.r+4,h-d.coin.r-4)
   d.vx=(px-d.lx)*0.65;d.vy=(py-d.ly)*0.65
   d.moved+=Math.hypot(px-d.lx,py-d.ly)
   d.lx=px;d.ly=py
   d.coin.x=px;d.coin.y=py
 }
 const release=e=>{
   const d=state.drag
   if(!d||d.id!==e.pointerId)return
   if(d.moved<10&&Date.now()-d.t<340){
     haptic(1);showPick(d.coin)
   }else{
     d.coin.vx=clamp(d.vx*1.4,-16,16)
     d.coin.vy=clamp(d.vy*1.4,-16,16)
     d.coin.vrot=clamp(d.vx*0.02,-0.16,0.16)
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
       b.rot+=b.vrot*dt;b.vrot*=0.985
     }
     for(let i=0;i<coins.length;i++){
       const a=coins[i]
       for(let j=i+1;j<coins.length;j++){
         const b=coins[j]
         const dx=b.x-a.x,dy=b.y-a.y,minD=a.r+b.r+1
         const d2=dx*dx+dy*dy
         if(d2>=minD*minD||d2===0)continue
         const dist=Math.sqrt(d2),nx=dx/dist,ny=dy/dist,pen=minD-dist
         const aDrag=state.drag&&state.drag.coin===a,bDrag=state.drag&&state.drag.coin===b
         const wa=aDrag?0:1/(a.r*a.r),wb=bDrag?0:1/(b.r*b.r),ws=wa+wb||1
         a.x-=nx*pen*(wa/ws);a.y-=ny*pen*(wa/ws)
         b.x+=nx*pen*(wb/ws);b.y+=ny*pen*(wb/ws)
         const rvx=b.vx-a.vx,rvy=b.vy-a.vy,vn=rvx*nx+rvy*ny
         if(vn<0){
           const imp=-(1+0.36)*vn/ws
           a.vx-=imp*nx*wa;a.vy-=imp*ny*wa
           b.vx+=imp*nx*wb;b.vy+=imp*ny*wb
           const tx=-ny,ty=nx,vt=rvx*tx+rvy*ty
           a.vrot+=vt*0.002;b.vrot-=vt*0.002
         }
       }
     }
     const pad=6
     for(const b of coins){
       if(b.x<b.r+pad){b.x=b.r+pad;if(b.vx<0)b.vx*=-0.42}
       if(b.x>w-b.r-pad){b.x=w-b.r-pad;if(b.vx>0)b.vx*=-0.42}
       if(b.y<b.r+pad){b.y=b.r+pad;if(b.vy<0)b.vy*=-0.42}
       if(b.y>h-b.r-pad){
         b.y=h-b.r-pad
         if(b.vy>0)b.vy*=-0.4
         b.vx*=0.96;b.vrot=b.vx/b.r*0.25
       }
     }
   }
   drawJar(state)
   state.raf=requestAnimationFrame(step)
 }
 state.raf=requestAnimationFrame(step)
}
function drawJar(state){
 const {ctx,w,h,dpr,coins,selected}=state
 const dark=window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches
 ctx.setTransform(dpr,0,0,dpr,0,0)
 ctx.clearRect(0,0,w,h)
 const bg=ctx.createLinearGradient(0,0,0,h)
 if(dark){bg.addColorStop(0,'#131e1a');bg.addColorStop(1,'#1b2b25')}
 else{bg.addColorStop(0,'#eef5f0');bg.addColorStop(1,'#f8fbf7')}
 ctx.fillStyle=bg
 ctx.fillRect(0,0,w,h)
 // Subtle glass shine streak
 ctx.fillStyle=dark?'rgba(255,255,255,0.03)':'rgba(255,255,255,0.48)'
 ctx.beginPath();ctx.arc(17,22,6,Math.PI,0);ctx.lineTo(23,h-22);ctx.arc(17,h-22,6,0,Math.PI);ctx.closePath();ctx.fill()
 for(const b of coins){
   ctx.save()
   ctx.translate(b.x,b.y)
   // Soft drop shadow
   ctx.beginPath();ctx.arc(0,3,b.r,0,Math.PI*2)
   ctx.fillStyle=dark?'rgba(0,0,0,0.34)':'rgba(17,56,45,0.13)';ctx.fill()
   ctx.rotate(b.rot)
   // Coin body gradient
   const grad=ctx.createRadialGradient(-b.r*0.3,-b.r*0.35,b.r*0.12,0,0,b.r)
   grad.addColorStop(0,'#ffffff44')
   grad.addColorStop(0.25,b.color)
   grad.addColorStop(1,b.color)
   ctx.beginPath();ctx.arc(0,0,b.r,0,Math.PI*2)
   ctx.fillStyle=b.color;ctx.fill()
   ctx.fillStyle=grad;ctx.fill()
   // Gloss highlight arc
   ctx.beginPath();ctx.arc(-b.r*0.12,-b.r*0.12,b.r*0.74,Math.PI*1.08,Math.PI*1.75)
   ctx.strokeStyle='rgba(255,255,255,0.36)';ctx.lineWidth=Math.max(1.5,b.r*0.09);ctx.lineCap='round';ctx.stroke()
   // Inner coin rim
   ctx.beginPath();ctx.arc(0,0,b.r-3,0,Math.PI*2)
   ctx.strokeStyle='rgba(255,255,255,0.28)';ctx.lineWidth=1.1;ctx.stroke()
   // Selection halo
   if(selected===b){
     ctx.beginPath();ctx.arc(0,0,b.r+2.5,0,Math.PI*2)
     ctx.strokeStyle=dark?'#9ee374':'#135e4d';ctx.lineWidth=2.5;ctx.stroke()
   }
   // Label & Amount
   ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle'
   if(b.r>=23){
     ctx.font='600 '+Math.max(9,Math.round(b.r*0.32))+'px sans-serif'
     ctx.globalAlpha=0.92;ctx.fillText(b.parent.slice(0,2),0,-b.r*0.24)
     ctx.globalAlpha=1;ctx.font='700 '+Math.max(10,Math.round(b.r*0.36))+'px sans-serif'
     ctx.fillText(b.amt,0,b.r*0.22)
   }else{
     ctx.font='700 '+Math.max(9,Math.round(b.r*0.44))+'px sans-serif'
     ctx.fillText(b.amt,0,1)
   }
   ctx.restore()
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
   const spent=-n,d=new Date(t),k=day(d),h=d.getHours()
   yearOut+=spent
   hourSum[h]+=spent;hourCnt[h]++
   if(!dayMap.has(k))dayMap.set(k,{out:0,items:[]})
   const entry=dayMap.get(k)
   entry.out+=spent;entry.items.push(r)
   if(entry.out>peakOut){peakOut=entry.out;peakKey=k}
 }
 // Compute zero-spend streak up to today (or Dec 31 for past years)
 const now=new Date(),todayEnd=new Date(now.getFullYear(),now.getMonth(),now.getDate())
 const yearLast=new Date(year,11,31)
 const capDate=year<now.getFullYear()?yearLast:year>now.getFullYear()?null:todayEnd
 let elapsedDays=0,zeroDays=0,curStreak=0,maxStreak=0
 if(capDate){
   for(let d=new Date(year,0,1);d<=capDate;d.setDate(d.getDate()+1)){
     elapsedDays++
     if(!dayMap.has(day(d))){zeroDays++;if(++curStreak>maxStreak)maxStreak=curStreak}
     else curStreak=0
   }
 }
 const spendDays=dayMap.size,avgDay=elapsedDays?Math.round(yearOut/elapsedDays):0
 // Intensity thresholds based on sorted non-zero days
 const vals=[...dayMap.values()].map(v=>v.out).sort((a,b)=>a-b)
 const q=(p)=>vals.length?vals[Math.min(vals.length-1,Math.floor(vals.length*p))]:1
 const t1=q(0.25),t2=q(0.55),t3=q(0.82)
 const level=v=>!v?0:v<=t1?1:v<=t2?2:v<=t3?3:4

 // Build 53-week Mon-Sun grid
 const jan1=new Date(year,0,1),startPad=(jan1.getDay()+6)%7
 const cells=[]
 for(let i=0;i<startPad;i++)cells.push('<span class="heatPad"></span>')
 const monthCols=[]
 let lastM=-1
 for(let d=new Date(year,0,1);d.getFullYear()===year;d.setDate(d.getDate()+1)){
   const k=day(d),entry=dayMap.get(k),lv=level(entry?entry.out:0)
   const col=Math.floor((startPad+Math.round((d-jan1)/86400000))/7)
   if(d.getMonth()!==lastM){lastM=d.getMonth();monthCols.push([col,(lastM+1)+'月'])}
   const sel=k===peakKey?' sel':''
   cells.push('<button class="heatCell lv'+lv+sel+'" data-day="'+k+'" title="'+k+' ¥ '+fmtMoney(entry?entry.out:0)+'" onclick="selectHeatDay(\''+k+'\')"></button>')
 }
 const totalCols=Math.ceil(cells.length/7)
 const monthBar=monthCols.map(([col,name])=>'<span style="grid-column:'+(col+1)+'">'+name+'</span>').join('')
 yearCache={year,dayMap,allRows,selected:peakKey||day(now)}

 // 24-Hour Polar Clock Ring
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
 if(!entry||!entry.items.length)return '<div class="row"><b>'+dayHeading(k)+'</b><span class="pill ok">零消费日 ✓</span></div>'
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
