function budgetPercent(out,max){
 if(!max)return '0%'
 return out*100>max*999?'999%+':Math.floor(out*100/max)+'%'
}
function budgetCard(out){
 const key=day(month).slice(0,7),max=Ledger.budget(key)
 const ratio=max?out/max:0
 const color=max&&out>=max?'#ed7155':max&&out*5>=max*4?'#e8a63b':'#48b6a0'
 const level=Math.min(1,ratio)
 const percent=budgetPercent(out,max)
 const state=!max?'设置每月限额':out>max?'已超出 ¥ '+fmtMoney(out-max):out===max?'已达到限额':'还可用 ¥ '+fmtMoney(max-out)
 const y=100-level*100
 const wave='<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(0 '+y+')"><path class="waveBack" fill="'+color+'" opacity=".42" d="M-100 0 q25 -12 50 0t50 0t50 0t50 0t50 0t50 0v110h-300Z"/><path class="wave waveFront" fill="'+color+'" opacity=".72" d="M-100 3 q25 11 50 0t50 0t50 0t50 0t50 0t50 0v110h-300Z"/></g></svg>'
 const label=max?percent:'＋'
 return '<div class="gauge box">'+
   '<button type="button" class="tank" aria-label="限额球水位彩蛋" style="border-color:'+color+'" data-level="'+level+'" data-y="'+y+'" data-color="'+color+'" data-label="'+label+'" data-max="'+max+'" onclick="playTankEaster(this)">'+wave+'<b>'+label+'</b></button>'+
   '<button type="button" class="gaugeBody" onclick="budgetDialog()"><div class="gaugeText"><small>'+(max?monthLabel()+'限额 ¥ '+fmtMoney(max):'每月预算')+'</small><h3 class="'+(max&&out>=max?'state-over':max&&out*5>=max*4?'state-warn':'state-ok')+'">'+state+'</h3></div>'+chev('右')+'</button></div>'
}
let tankAnim=null
const tankObserver=new MutationObserver(()=>{
 if(tankAnim&&!tankAnim.tank.isConnected)stopTankEaster()
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTankEaster()})
function stopTankEaster(restore=true){
 if(!tankAnim)return
 const {tank,frame,group,back,front,paint}=tankAnim
 tankAnim=null
 cancelAnimationFrame(frame)
 tankObserver.disconnect()
 tank.classList.remove('animating')
 back.removeAttribute('transform')
 front.removeAttribute('transform')
 if(restore){
   const {y,color,label}=tank.dataset
   group.setAttribute('transform','translate(0 '+y+')')
   paint(color,label)
 }
}
function playTankEaster(tank){
 haptic(0)
 stopTankEaster()
 if(reducedMotion()||document.hidden||!tank.isConnected)return
 const FULL_Y=-8,EMPTY_Y=108
 const level=+tank.dataset.level,targetY=+tank.dataset.y
 const rise=580-260*level,drain=580,settle=260+380*level,total=rise+drain+settle
 const group=tank.querySelector('g'),back=tank.querySelector('.waveBack'),front=tank.querySelector('.waveFront')
 const number=tank.querySelector('b'),start=performance.now()
 let {color,label}=tank.dataset
 function paint(nextColor,nextLabel){
   if(color!==nextColor){
     color=nextColor
     tank.style.borderColor=color
     back.setAttribute('fill',color)
     front.setAttribute('fill',color)
   }
   if(label!==nextLabel)number.textContent=label=nextLabel
 }
 const sine=t=>(1-Math.cos(Math.PI*t))/2
 function tick(now){
   const t=Math.max(0,now-start)
   if(t>=total||!tank.isConnected||document.hidden||reducedMotion()){stopTankEaster();return}
   const y=t<rise?targetY+(FULL_Y-targetY)*sine(t/rise):
     t<rise+drain?FULL_Y+(EMPTY_Y-FULL_Y)*sine((t-rise)/drain):
     targetY+(EMPTY_Y-targetY)*Math.pow((total-t)/settle,3)
   const phase=Math.PI*t/total,x=35*Math.sin(phase)*Math.sin(phase*5)
   group.setAttribute('transform','translate(0 '+y+')')
   back.setAttribute('transform','translate('+x+' 0)')
   front.setAttribute('transform','translate('+(-x)+' 0)')
   const fill=Math.max(0,Math.min(1,(100-y)/100))
   paint(fill>=1?'#ed7155':fill>=.8?'#e8a63b':'#48b6a0',Math.round(fill*100)+'%')
   tankAnim.frame=requestAnimationFrame(tick)
 }
 // Keep the initial waveIn from restarting after cleanup.
 tank.classList.add('animating','played')
 tankObserver.observe(document,{childList:true,subtree:true})
 tankAnim={tank,group,back,front,paint,frame:requestAnimationFrame(tick)}
}
function budgetDialog(){
 stopTankEaster()
 const key=day(month).slice(0,7),max=Ledger.budget(key)
 $('form').innerHTML='<div class="row"><h3>设置支出限额</h3><button onclick="back()">取消</button></div>'+
   '<div class="amount">¥<input id="cap" inputmode="decimal" maxlength="10" placeholder="输入限额"></div>'+
   '<label>适用范围<select id="scope"><option>每月默认限额</option><option>仅 '+key+'</option></select></label>'+
   '<p>水位按当月已入账支出计算。达到 80% 变为橙色，达到限额变为红色。单月设置优先。</p>'+
   '<p id="err"></p><div class="row"><button class="danger" onclick="applyCap(true)">取消限额</button><button class="primary" onclick="applyCap(false)">保存限额</button></div>'
 const [,def,has,own]=Ledger.budgetInfo?JSON.parse(Ledger.budgetInfo(key)):[max,max,false,0]
 const scope=$('scope')
 scope.selectedIndex=has?1:0
 scope.onchange=()=>{
   const value=scope.selectedIndex?(has?own:def):def
   $('cap').value=value?money(value):''
 }
 scope.onchange()
 $('err').insertAdjacentHTML('beforebegin','<p>当前使用：'+(has?'本月独立限额'+(own?'':'（不限额）'):def?'每月默认限额':'未设置')+' · 默认'+(def?' ¥ '+fmtMoney(def):'不限额')+'</p>'+(has?'<button class="link" id="inherit">恢复沿用默认</button>':''))
 if(has)$('inherit').onclick=()=>{Ledger.clearMonthBudget(key);back();refresh();toast('已恢复沿用默认')}
 $('sheet').showModal();$('cap').focus()
}
function applyCap(clear){
 const raw=$('cap').value.trim()
 if(!clear&&(!/^\d{1,7}(\.\d{1,2})?$/.test(raw)||Number(raw)<=0)){
   $('err').textContent='请输入正数，最多两位小数';return
 }
 Ledger.setBudget(day(month).slice(0,7),clear?0:toCents(raw),$('scope').selectedIndex===0)
 back();refresh();toast(clear?'已取消限额':'已保存限额')
}
function surprise(){
 if($('sheet').open)return
 $('form').innerHTML='<div class="comic"><img src="surprise.webp" alt="小狗举着米饭，骑在长翅膀的鱼背上飞过小屋"><strong>曼波～</strong><button onclick="back()" aria-label="关闭">×</button></div><div class="row"><button class="link more" onclick="Ledger.play()">再听一次</button><button class="link more" onclick="back();Ledger.pickSound()">更换声音</button>'+(Ledger.hasSound()?'<button class="link more" onclick="Ledger.restoreSound();this.remove()">恢复默认</button>':'')+'</div>'
 $('sheet').classList.add('secret')
 $('sheet').addEventListener('close',()=>{$('sheet').classList.remove('secret');Ledger.silence()},{once:true})
 $('sheet').showModal()
 Ledger.play()
}
function statAttrs(kind){
 return 'class="box statCard'+(kind==='donut'?' donutBox':'')+'" data-anim="'+kind+'" role="button" tabindex="0"'
}
const STAT_DURATION=700
const statAnimations=new Map()
const statObserver=new MutationObserver(()=>{
 for(const card of statAnimations.keys())if(!card.isConnected){stopStatAnimations();break}
})
function stopStatAnimation(card){
 const run=statAnimations.get(card)
 if(!run)return
 cancelAnimationFrame(run.frame)
 run.draw(STAT_DURATION)
 for(const el of run.reserved)el.style.minWidth=''
 statAnimations.delete(card)
 if(!statAnimations.size)statObserver.disconnect()
}
function stopStatAnimations(){
 for(const card of statAnimations.keys())stopStatAnimation(card)
}
function statEase(u){
 return 1-(1-clamp(u,0,1))**3
}
function statNumber(el){
 const node=el.firstChild,final=node.data
 const {cents,pct}=el.dataset,prefix=final.startsWith('¥ ')?'¥ ':'¥'
 return e=>{
   const value=e===1?final:pct!==undefined?(pct*e).toFixed(1)+'%':prefix+fmtMoney(Math.round(cents*e))
   if(node.data!==value)node.data=value
 }
}
function statDrawing(card){
 const kind=card.dataset.anim
 const amounts=Array.from(card.querySelectorAll('[data-cents]'),statNumber)
 if(kind==='donut'){
   const arcs=Array.from(card.querySelectorAll('circle[stroke-dasharray]'),circle=>{
     const final=circle.getAttribute('stroke-dasharray'),[dash,circ]=final.split(' ').map(Number)
     const start=-Number(circle.getAttribute('stroke-dashoffset'))
     return e=>{
       const visible=clamp(e*circ-start,0,dash)
       if(e<1&&visible<.01)circle.setAttribute('visibility','hidden')
       else circle.removeAttribute('visibility')
       circle.setAttribute('stroke-dasharray',e===1?final:visible+' '+circ)
     }
   })
   return ms=>{
     const e=statEase(ms/STAT_DURATION)
     for(const draw of arcs)draw(e)
     for(const draw of amounts)draw(e)
   }
 }
 const daily=kind==='daily',items=card.querySelectorAll(daily?'.dailyBars i':'.bar div')
 const percentages=Array.from(card.querySelectorAll('[data-pct]'),statNumber)
 const spread=daily?270:Math.min(240,(items.length-1)*40)
 const step=spread/Math.max(1,items.length-1)
 return ms=>{
   if(daily)amounts[0](statEase(ms/STAT_DURATION))
   items.forEach((item,i)=>{
     const e=ms>=STAT_DURATION?1:statEase((ms-i*step)/(STAT_DURATION-spread))
     item.style.transform=e===1?'':(daily?'scaleY(':'scaleX(')+e+')'
     if(!daily){percentages[i](e);amounts[i](e)}
   })
 }
}
function replayStat(card){
 haptic(0)
 stopStatAnimation(card)
 if(document.hidden||!card.isConnected||reducedMotion())return
 // Reserve the final flex item widths before shrinking any numbers to zero.
 const reserved=card.querySelectorAll('.row b,.row small,.legendRow b')
 const widths=Array.from(reserved,el=>getComputedStyle(el).width)
 reserved.forEach((el,i)=>el.style.minWidth=widths[i])
 const run={draw:statDrawing(card),reserved},start=performance.now()
 function tick(now){
   if(document.hidden||!card.isConnected||reducedMotion()){stopStatAnimations();return}
   const ms=now-start
   if(ms>=STAT_DURATION){stopStatAnimation(card);return}
   run.draw(ms)
   run.frame=requestAnimationFrame(tick)
 }
 if(!statAnimations.size)statObserver.observe(document,{childList:true,subtree:true})
 statAnimations.set(card,run)
 tick(start)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopStatAnimations()})
document.addEventListener('click',event=>{
 const card=event.target.closest('.statCard')
 if(card)replayStat(card)
})
document.addEventListener('keydown',event=>{
 if((event.key==='Enter'||event.key===' ')&&event.target.matches('.statCard')){
   event.preventDefault()
   if(!event.repeat)replayStat(event.target)
 }
})
function dailyTrend(rows){
 const totalDays=new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
 const sums=new Array(totalDays).fill(0)
 for(const [,n,,,,t] of rows){
   if(n<0){const dd=new Date(t).getDate()-1;if(dd>=0&&dd<totalDays)sums[dd]-=n}
 }
 let peak=0,peakIdx=0
 for(let i=0;i<totalDays;i++)if(sums[i]>peak){peak=sums[i];peakIdx=i}
 if(!peak)return ''
 const m=month.getMonth()+1
 const bars=sums.map((v,i)=>{
   const h=v?Math.max(10,Math.round(v/peak*100)):6
   return '<i class="'+(i===peakIdx?'peak':v?'has':'')+'" style="height:'+h+'%" title="'+m+'月'+(i+1)+'日 ¥ '+fmtMoney(v)+'"></i>'
 }).join('')
 return '<section '+statAttrs('daily')+'><div class="row dailyHead"><h3>每日支出走势</h3><small>峰值 '+m+'月'+(peakIdx+1)+'日 · <span data-cents="'+peak+'">¥ '+fmtMoney(peak)+'</span></small></div><div class="dailyBars">'+bars+'</div><div class="dailyAxis"><span>'+m+'月1日</span><span>15日</span><span>'+totalDays+'日</span></div></section>'
}
const sortedCategories=cats=>Object.entries(cats).sort((a,b)=>b[1]-a[1])
function expenseDonut(sorted,out,label){
 const attrs=out?statAttrs('donut'):'class="box donutBox emptyDonut"'
 const r=48,circ=2*Math.PI*r,gap=sorted.length>1?2.6:0
 let offset=0
 const rings=sorted.map(([c,n])=>{
   const seg=circ*n/out,dash=Math.max(1.5,seg-gap),tone=catColor(c)
   const circle='<circle cx="70" cy="70" r="'+r+'" fill="none" stroke="'+tone+'" stroke-width="18" stroke-dasharray="'+dash.toFixed(2)+' '+circ.toFixed(2)+'" stroke-dashoffset="'+(-offset).toFixed(2)+'" transform="rotate(-90 70 70)"/>'
   offset+=seg
   return circle
 }).join('')
 const top=sorted.slice(0,5).map(([c,n])=>'<div class="legendRow"><i class="swatch" style="background:'+catColor(c)+'"></i><span>'+escapeText(c)+'</span><b data-cents="'+n+'">¥ '+fmtMoney(n)+'</b></div>').join('')||'<strong>今日暂无支出</strong><small>当前保持零消费</small>'
 return '<section '+attrs+'><div class="donut"><svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="'+r+'" fill="none" stroke="var(--surface-soft)" stroke-width="18"/>'+rings+'</svg><div class="donutCenter"><small>'+label+'</small><b data-cents="'+out+'">¥'+fmtMoney(out)+'</b></div></div><div class="legend">'+top+'</div></section>'
}
function statsPanel(cats,counts,out,rows){
 const sorted=sortedCategories(cats)
 const bars=sorted.map(([c,n])=>{
   const tone=catColor(c),cnt=counts[c]||0
   return '<div class="row"><h3 class="catTitle"><i class="swatch" style="background:'+tone+'"></i>'+escapeText(c)+' <small>实付 '+cnt+'笔 · <span data-pct="'+100*n/out+'">'+(100*n/out).toFixed(1)+'%</span></small></h3><b data-cents="'+n+'">¥ '+fmtMoney(n)+'</b></div><div class="bar"><div style="width:'+100*n/out+'%;--bar:'+tone+'"></div></div>'
 }).join('')
 return expenseDonut(sorted,out,'支出合计')+dailyTrend(rows)+'<div '+statAttrs('bars')+'>'+bars+'</div>'
}
const APP_FALLBACK=['2.4.3',48,'cn.pingguo.ledger']
const APP_AUTHOR='Yukai Ping',APP_EMAIL='pingyukai@foxmail.com'
let copyTimer
function appMeta(){
 try{
   const info=Ledger.appInfo?JSON.parse(Ledger.appInfo()):null
   if(Array.isArray(info)&&info[0])return info
 }catch(e){}
 return APP_FALLBACK
}
function exportCard(){
 const total=Ledger.totalBills?Ledger.totalBills():0
 return '<section class="box" id="exportBox"><div class="row"><h3>数据备份与恢复（CSV）</h3><span class="pill neutral">'+(total?'共 '+total+' 笔':'暂无记录')+'</span></div>'+
   '<p>导出全部已入账收支与置顶状态。导入支持 UTF-8 或 GB18030，兼容 Excel / WPS，最多 20 MB、10 万笔。</p>'+
   '<div class="csvActions"><button class="primary" id="exportCsv" onclick="exportLedger()">导出完整 CSV</button><button id="importCsv" onclick="Ledger.importCsv()">导入历史 CSV</button></div></section>'
}
function previewCsv(b){
 const sheet=$('sheet')
 if(sheet.open){Ledger.finishCsv(b.id,false);toast('请关闭当前弹窗后重新导入');return}
 const blocked=b.errors>0||!b.add
 $('form').innerHTML='<section class="csvPreview"><h3>导入预览</h3><p>'+escapeText(b.name)+' · CSV v'+b.version+' · '+b.encoding+'</p>'+
   '<b>共 '+b.total+' 笔 · 可新增 '+b.add+' 笔</b><p>重复跳过 '+b.duplicates+' · 冲突跳过 '+b.conflicts+' · 格式错误 '+b.errors+'</p>'+
   (b.add?'<p>新增支出 ¥ '+fmtMoney(b.out)+' · 收入 ¥ '+fmtMoney(b.in)+'<br>0 元 '+b.zero+' 笔 · 置顶 '+b.pins+' 笔<br>'+day(new Date(b.start))+' 至 '+day(new Date(b.end))+'</p>':'')+
   (b.future?'<strong>含未来账单 '+b.future+' 笔</strong>':'')+
   (b.issues.length?'<ul>'+b.issues.map(v=>'<li>'+escapeText(v)+'</li>').join('')+'</ul>':'')+
   (b.errors?'<strong>请先修正报错行，再重新导入。</strong>':'')+
   '<div class="row"><button onclick="back()">取消</button><button class="primary" id="confirmCsv" '+(blocked?'disabled':'')+'>确认导入 '+b.add+' 笔</button></div></section>'
 let confirm=false
 $('confirmCsv').onclick=()=>{if(!blocked){confirm=true;back()}}
 sheet.addEventListener('close',()=>Ledger.finishCsv(b.id,confirm),{once:true})
 sheet.showModal()
}
function exportLedger(){
 if(Ledger.exportCsv)Ledger.exportCsv()
 else toast('当前环境不支持文件导出')
}
function aboutCard(){
 const [ver]=appMeta()
 return '<button id="aboutBtn" class="box aboutBtn" onclick="aboutDialog()"><i class="ic sm">'+icon('关于')+'</i><span><b>关于苹果小账本</b><small>版本与开发者信息</small></span><span class="pill neutral aboutVer">v'+escapeText(String(ver))+'</span>'+chev('右')+'</button>'
}
function aboutDialog(){
 if($('sheet').open)return
 const [ver,code,pkg]=appMeta()
 const verText=code?ver+' (Build '+code+')':String(ver)
 $('form').innerHTML='<section class="about"><div class="aboutHead"><img width="56" height="56" src="coin.webp" alt="苹果小账本"><h3>苹果小账本</h3><span class="aboutTag">v'+escapeText(String(ver))+'</span><p>Android 离线人民币账本</p></div>'+
   '<div class="aboutList">'+
   [['版本信息',verText],['应用包名',pkg||'cn.pingguo.ledger'],['系统要求','Android 8.0 及以上'],['数据与隐私','纯本地离线 · 无联网权限'],['开发者',APP_AUTHOR],['联系邮箱',APP_EMAIL]].map(([k,v])=>'<div class="row aboutItem"><small>'+k+'</small><span>'+escapeText(String(v))+'</span></div>').join('')+
   '</div><div class="row aboutActions"><button class="aboutCopy" onclick="copyEmail(this)">复制邮箱</button><button class="primary" onclick="back()">关闭</button></div></section>'
 $('sheet').showModal()
}
function copyEmail(btn){
 if(Ledger.copy)Ledger.copy(APP_EMAIL)
 else if(navigator.clipboard)navigator.clipboard.writeText(APP_EMAIL).catch(()=>{})
 if(!btn)return
 clearTimeout(copyTimer)
 btn.textContent='已复制邮箱 ✓'
 btn.classList.add('copied')
 copyTimer=setTimeout(()=>{
   if(btn.isConnected){btn.textContent='复制邮箱';btn.classList.remove('copied')}
 },1800)
}
