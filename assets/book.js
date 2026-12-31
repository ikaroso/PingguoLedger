const $=id=>document.getElementById(id),pad=x=>String(x).padStart(2,'0'),money=n=>(n/100).toFixed(2)
const toCents=s=>{const [i,f='']=s.split('.');return Number(i)*100+Number(f.padEnd(2,'0'))}
const fmtMoney=n=>{const [i,f]=money(Math.abs(n)).split('.');return i.replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+f}
const signedYuan=n=>(n<0?'−':'')+'¥ '+fmtMoney(n)
const day=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),time=d=>pad(d.getHours())+':'+pad(d.getMinutes())
const weeks='日一二三四五六'
const isThisMonth=()=>day(month).slice(0,7)===day(new Date()).slice(0,7)
const monthLabel=()=>isThisMonth()?'本月':(month.getMonth()+1)+'月'
function relDay(d){
 const now=new Date(),t0=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime()
 const d0=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()
 const diff=Math.round((t0-d0)/86400000)
 return diff===0?'今天':diff===1?'昨天':''
}
function dayHeading(k){
 const [y,m,dd]=k.split('-').map(Number),d=new Date(y,m-1,dd),rel=relDay(d),yr=y!==new Date().getFullYear()?y+'年':''
 return (rel?rel+' · ':'')+yr+m+'月'+dd+'日 周'+weeks[d.getDay()]
}
function shortStamp(ts){
 const d=new Date(ts),rel=relDay(d),now=new Date()
 if(rel)return rel+' '+time(d)
 return (d.getFullYear()!==now.getFullYear()?d.getFullYear()+'年':'')+(d.getMonth()+1)+'月'+d.getDate()+'日 '+time(d)
}
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const tones={__proto__:null,
 餐饮:'#df7f3c',交通:'#4688c7',购物:'#dc6672',居家:'#4b9b73',
 服饰:'#b35d98',食品:'#76a134',学习:'#c4922f',通讯:'#4973b9',
 娱乐:'#8b6fc7',医疗:'#3a9fa2',投资:'#d45b4b',其他:'#738781',
 个护:'#cc5867',
 工资:'#279668',奖金:'#d48a2c',兼职:'#547fc2'
}
const catColor=c=>tones[c.split('·')[0]]||'#246d58'
const paths={__proto__:null,
 待确认:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0 -20M12 6v6l4 2',
 账本:'M4 19V5Q4 3 6 3H20V21H6Q4 21 4 19T6 17H20 M9 8H15M9 12H12',
 统计:'M4 20V12H8V20Z M10 20V4H14V20Z M16 20V8H20V20Z',
 设置:'M12 3L20 6V12Q20 17 12 21Q4 17 4 12V6Z M9 12L11 14L16 9',
 调节:'M3 6H6M12 6H21M3 17H12M18 17H21M6 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M12 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
 关于:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0 -20M12 16v-4M12 8v.01',
 搜索:'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0 -14M20 20l-4.2-4.2',
 通知:'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
 悬浮窗:'M3 5h18v14H3ZM12 10h7v6h-7Z',
 后台弹窗:'M4 6h16v12H4ZM12 14V9M9.5 11.5L12 9l2.5 2.5',
 自启动:'M12 3v8M7.5 6.3A7 7 0 1 0 16.5 6.3',
 付款页:'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM9 12l2 2l4-4',
 模拟:'M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 17l-5-9V3',
 诊断:'M3 12h4l2.5-6l4 12l2.5-6H21',
 导出:'M12 3v12M8 11l4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
 星光:'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2Z',
 天色:'M12 3v2M5.6 5.6l1.4 1.4M18.4 5.6l-1.4 1.4M3 16h18M7 16a5 5 0 0 1 10 0M5 20h14',
 触感:'M5 9v6M2 11v2M19 9v6M22 11v2M9 5h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
 实验:'M9 3h6M10 3v6l-5 8.5A2 2 0 0 0 6.7 20.5h10.6a2 2 0 0 0 1.7-3L14 9V3M8.5 14h7',
 左:'M15 18l-6-6 6-6',
 右:'M9 6l6 6-6 6',
 餐饮:'M4 3V9Q7 13 10 9V3 M7 3V21 M18 21V3Q13 5 14 14H18',
 交通:'M3 17V10L6 5H18L21 10V17Z M3 10H21M6 14H8M16 14H18M6 18V20M18 18V20',
 购物:'M4 8H20L21 21H3Z M8 10V6A4 4 0 0 1 16 6V10',
 居家:'M2 11L12 3L22 11M5 10V21H10V15H14V21H19V10',
 服饰:'M8 3Q12 9 16 3L22 7L19 12L17 11V21H7V11L5 12L2 7Z',
 食品:'M12 8C1 2 2 19 9 21L12 20L15 21C22 19 23 2 12 8ZM12 8Q11 2 17 2Q17 6 12 8',
 投资:'M3 17L9 11L13 15L21 7M15 7H21V13M4 21H20',
 个护:'M7 9H17V21H7ZM10 9V6H14V9M12 6V3H17L19 5M10 14H14',
 通讯:'M5 9Q12 2 19 9M2 6Q12 -3 22 6M8 12Q12 8 16 12M12 15V22M9 22H15',
 娱乐:'M9 17V5L20 3V15M9 17a3 3 0 1 1 -3 -3H9M20 15a3 3 0 1 1 -3 -3H20',
 医疗:'M9 3H15V9H21V15H15V21H9V15H3V9H9Z',
 学习:'M3 4Q8 3 12 6Q16 3 21 4V19Q16 18 12 21Q8 18 3 19ZM12 6V21',
 其他:'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z',
 工资:'M4 7H20V20H4ZM9 7V4H15V7M4 12H20M12 11V14',
 奖金:'M3 9H21V13H3ZM5 13V21H19V13M12 21V9C1 9 8 -2 12 9C16 -2 23 9 12 9',
 兼职:'M3 4H21V17H3ZM8 21H16M12 17V21'}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+(paths[k.split('·')[0]]||paths['其他'])+'"/></svg>'
const chev=dir=>'<svg class="chevSvg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[dir]+'"/></svg>'
const emptyBox=(title,sub)=>'<div class="box empty"><svg viewBox="0 0 110 92"><ellipse cx="54" cy="76" rx="44" ry="7" fill="var(--empty-shadow)"/><g transform="rotate(-9 50 45)"><rect x="26" y="13" width="53" height="65" rx="8" fill="var(--empty-cover)"/><rect x="30" y="11" width="49" height="62" rx="7" fill="var(--empty-page)" stroke="var(--empty-ink)" stroke-width="2"/><path stroke="var(--empty-ink)" stroke-width="3" stroke-linecap="round" d="M41 29H66M41 39H56"/></g><circle cx="79" cy="60" r="16" fill="var(--empty-coin)" stroke="var(--empty-coin-ring)" stroke-width="2"/><path stroke="var(--empty-coin-ink)" stroke-width="2" fill="none" d="M73 52L79 59L85 52M79 59V69M73 60H85M73 64H85"/></svg><h3>'+title+'</h3><p>'+sub+'</p></div>'
let tab=0,month=new Date(),rows=[],timer
month.setDate(1);month.setHours(0,0,0,0)
const shift=n=>new Date(month.getFullYear(),month.getMonth()+n,1)
function move(n){haptic(0);limit=50;month=shift(n);refresh()}
function jumpToday(){haptic(0);month=new Date();month.setDate(1);month.setHours(0,0,0,0);limit=50;refresh()}
function setStatsView(v){haptic(0);statsView=v;refresh()}
function go(n){if(tab!==n)haptic(0);limit=50;diagLimit=50;draftWait=null;draftClose=null;query='';tab=n;window.scrollTo(0,0);refresh()}
function back(){if($('sheet').open){$('sheet').close();return true}if(tab){go(tab>=3&&tab!==5?2:0);return true}return false}
let selectedMonth,renderedState='',renderedRev='',resumePending=false
const revision=()=>Ledger.revision?Ledger.revision():''
function updateStatus(){
 if(selectedMonth&&selectedMonth.stamp===+month&&selectedMonth.zone!==new Date().getTimezoneOffset())
   month=new Date(selectedMonth.year,selectedMonth.month,1)
 selectedMonth={stamp:+month,year:month.getFullYear(),month:month.getMonth(),zone:new Date().getTimezoneOffset()}
 const rev=revision(),a=Ledger.enabled(0),b=Ledger.enabled(1),review=Ledger.review(),waiting=Ledger.inbox()
 $('auto').innerHTML='<i class="dot" style="background:'+(a||b?'#49ad77':'#ecaa5b')+'"></i>'+(a||b?(review?'逐笔确认':'自动记账已开'):'开启自动记账')+icon('设置')
 $('home').innerHTML=icon('账本')+'账本'
 if(waiting)$('home').innerHTML+='<span class="pendingBadge" aria-label="'+waiting+' 笔待确认">'+(waiting>99?'99+':waiting)+'</span>'
 return {a,b,waiting,rev,state:[a,b,review,day(new Date()),new Date().getTimezoneOffset(),currentSkyKey()].join('|')}
}
function blurActiveInput(){
 const active=document.activeElement
 if(active&&active.matches('input,textarea'))active.blur()
}
function openRequestedLedger(){
 const stamp=Ledger.takeOpenLedger?Ledger.takeOpenLedger():''
 const quick=Ledger.takeQuickAdd&&Ledger.takeQuickAdd()
 if(!quick&&stamp==='')return false
 resumePending=false
 if(quick)blurActiveInput()
 if(sheet.open)sheet.close()
 if(quick||+stamp>=0){
   const date=quick?new Date():new Date(+stamp)
   month=new Date(date.getFullYear(),date.getMonth(),1)
 }
 go(0)
 if(quick)edit(null,false)
 return true
}
function syncResume(){
 if(openRequestedLedger())return
 const status=updateStatus()
 if($('sheet').open){resumePending=true;return}
 if(tab>1||status.state!==renderedState||status.rev!==renderedRev)refresh(status)
}
$('sheet').addEventListener('close',()=>{
 if(resumePending){resumePending=false;syncResume()}
})
function refresh(status=updateStatus()){
 stopShatterFx()
 resumePending=false
 resetSwipe()
 clearTimeout(searchTimer)
 stopInsertFx()
 stopStatAnimations()
 stopTankEaster()
 renderedState=status.state;renderedRev=status.rev
 disconnectPoster()
 renderPage(status)
 mountCard()
}
function renderPage({a,b,waiting}){
 $('logo').innerHTML='<button id="secret" aria-label="彩蛋" onclick="surprise()"><img width="36" height="36" style="border-radius:12px" src="coin.webp"></button>苹果小账本'
 $('stats').innerHTML=icon('统计')+'统计'
 $('home').className=tab===0?'active':'';$('stats').className=tab===1?'active':''
 $('settings').innerHTML=icon('调节')+'设置'
 $('settings').className=tab>=2&&tab<=4?'active':''
 if(tab===5)$('home').className='active'
 if(tab===5){pendingList();return}
 if(tab===3){simulation();return}
 if(tab===4){diagnosis(a,b);return}
 if(tab===2){
 const ov=Ledger.overlay(),canN=Ledger.canNotify?Ledger.canNotify():true
 const cards=[
   ['通知识别','通知','#2d8a68',0,a?'已开启':'去开启',a?'ok':'warn','读取微信、支付宝付款通知，请开启通知详情'],
   ['悬浮窗权限','悬浮窗','#4688c7',2,ov?'已开启':'去开启',ov?'ok':'warn','付款完成时跨应用弹出确认或补记小窗'],
   ['后台弹出界面','后台弹窗','#d46b4c',5,'系统设置','neutral','小米、OPPO、vivo 等机型建议开启，避免后台弹窗被系统拦截'],
   ['开机自启动','自启动','#d48a2c',3,'系统设置','neutral','已内置开机与更新自启动，小米等机型建议放行'],
   ['付款成功页识别 · 可选','付款页','#7b6ec4',1,b?'已开启':'去开启',b?'ok':'neutral','通知缺失时通过无障碍读取付款成功页'],
   ['通知提醒兜底','待确认','#3a9fa2',4,canN?'已开启':'去开启',canN?'ok':'warn','悬浮窗被支付页或系统拦截时，发顶部横幅通知点击确认']
 ]
 $('main').innerHTML='<button class="link" onclick="go(0)">'+chev('左')+'返回账本</button><h2>自动记账与设置</h2>'+
 '<div class="secLabel">权限与服务</div><section class="box groupCard">'+
 cards.map(([t,ic,tone,i,state,cls,desc])=>'<button class="settingRow" onclick="Ledger.settings('+i+')"><i class="ic sm" style="--ic-bg:'+tone+'22;--ic-fg:'+tone+'">'+icon(ic)+'</i><span class="settingText"><h3>'+t+'</h3><small>'+desc+'</small></span><span class="pill '+cls+'">'+state+'</span>'+chev('右')+'</button>').join('')+
 '</section><div class="secLabel">记账与弹窗</div>'+
 paymentOptions()+
 '<div class="secLabel">外观与触感</div>'+
 fxOptions()+
 '<div class="secLabel">工具与备份</div>'+
 '<div class="tools"><button onclick="go(3)">'+icon('模拟')+'模拟付款测试'+chev('右')+'</button><button onclick="go(4)">'+icon('诊断')+'识别诊断'+chev('右')+'</button></div>'+
 exportCard()+
 '<div class="secLabel">隐私与关于</div>'+
 '<div class="box noteList"><div class="noteItem"><i class="ic sm" style="--ic-bg:#2d8a6822;--ic-fg:#2d8a68">'+icon('设置')+'</i><div><h3>识别范围</h3><p>仅记录明确金额的人民币支出；红包、转账、退款等请手动记录，60 秒内同渠道同金额自动合并。</p></div></div>'+
 '<div class="noteItem"><i class="ic sm" style="--ic-bg:#4688c722;--ic-fg:#4688c7">'+icon('账本')+'</i><div><h3>完全离线</h3><p>无联网权限，不保存通知原文；账本仅存本机，卸载会清空，建议定期导出 CSV 备份。</p></div></div></div>'+
 aboutCard();return}
 rows=tab===1&&statsView===2?loadLab(renderedRev).monthRows:JSON.parse(Ledger.rows(+month,+shift(1)))
 const today=isThisMonth()?day(new Date()):'',todayCats=Object.create(null)
 let todayOut=0,out=0,inc=0,cats=Object.create(null),counts=Object.create(null)
 for(let r of rows){
 let [,n,c,,,t]=r
 if(n>0)inc+=n;else if(n<0){
   const parent=c.split('·')[0]
   out-=n;cats[parent]=(cats[parent]||0)-n;counts[parent]=(counts[parent]||0)+1
   if(today&&day(new Date(t))===today){
     todayOut-=n
     todayCats[parent]=(todayCats[parent]||0)-n
   }
 }
 }
 let options=''
 for(let i=-24;i<=12;i++){let d=shift(i);options+='<option value="'+i+'" '+(i===0?'selected':'')+'>'+d.getFullYear()+'年 '+(d.getMonth()+1)+'月</option>'}
 const mLabel=monthLabel(),scene=heroScene()
 const todayBlock=today?'<div class="heroToday"><small>今日支出</small><b><span>¥</span>'+fmtMoney(todayOut)+'</b></div>':''
 let html='<section class="card" style="background:'+scene.theme.bg+';border-color:'+scene.theme.border+';box-shadow:0 10px 24px '+scene.theme.shadow+'">'+scene.svg+'<div class="month"><button aria-label="上个月" onclick="move(-1)">'+chev('左')+'</button><select onchange="move(+this.value)">'+options+'</select><button aria-label="下个月" onclick="move(1)">'+chev('右')+'</button>'+(isThisMonth()?'':'<button class="todayPill" id="backToday" onclick="jumpToday()">回本月</button>')+'</div><div class="heroMain"><div><small>'+mLabel+'支出</small><div class="total"><span>¥</span>'+fmtMoney(out)+'</div></div>'+todayBlock+'</div><div class="split"><div><small>收入</small><b>¥ '+fmtMoney(inc)+'</b></div><div><small>结余</small><b>'+signedYuan(inc-out)+'</b></div></div></section>'
 if(tab===1){
 html+='<div class="tabs subTabs">'+['分类总览','全年洞察','实验统计'].map((name,i)=>
   '<button id="sv'+i+'" class="'+(statsView===i?'active':'')+'" onclick="setStatsView('+i+')">'+name+'</button>').join('')+'</div>'
 if(statsView===1)html+=yearInsightsPanel()
 else if(statsView===2)html+=labPanel(rows,out,inc)
 else{
   if(today)html+='<h2>本日支出分析</h2>'+expenseDonut(sortedCategories(todayCats),todayOut,'本日支出')
   html+='<h2>'+mLabel+'支出分析</h2>'
   if(!out)html+=emptyBox(mLabel+'暂无支出','点下方「记一笔」新增记录，或切换其他月份查看')
   else html+=statsPanel(cats,counts,out,rows)
 }
 }else{
 if(waiting)html+='<button class="pendingBanner" onclick="go(5)"><i>'+icon('待确认')+'</i><span><b>'+waiting+' 笔付款待确认</b><small>暂未计入支出</small></span><em>去确认</em></button>'
 html+=budgetCard(out)
 html+='<div class="row"><h2>收支明细</h2><small id="count"></small></div>'
 if(rows.length)html+='<div class="searchWrap">'+icon('搜索')+'<input type="search" id="search" placeholder="搜索备注、分类、渠道或金额" maxlength="80" oninput="filterRows(this.value)"></div>'
 html+='<div id="results"></div>'
 }
 $('main').innerHTML=html
 if(!tab){if($('search'))$('search').value=query;renderRows()}
 if(tab===1&&statsView===1)scrollHeatToSelected()
 if(tab===1&&statsView===2)mountPoster()
}
let origStamp,origInput,origNote,current,sign,category,locked,autoAmount,defaultZero,memoCandidates=[]
function edit(id,autoFocus=true){
 if(!autoFocus)blurActiveInput()
 if(id&&renderedRev!==revision())refresh()
 current=id?(rows.find(r=>r[0]===id)||(tab===1&&statsView===2&&labCache.byId&&labCache.byId.get(id))||
   (tab===1&&statsView===1&&yearCache.allRows.find(r=>r[0]===id))):null
 if(id&&!current){toast('未找到该记录');return}
 let now=new Date(),d=current?new Date(current[5]):day(now).slice(0,7)===day(month).slice(0,7)?now:new Date(+month+43200000)
 $('form').innerHTML='<div class="row editHead"><div class="tabs"><button id="minus" onclick="choose(-1)">支出</button><button id="plus" onclick="choose(1)">收入</button></div><button class="quickSave" id="quickSave" onclick="save()">确认</button><button class="cancelBtn" onclick="back()">取消</button></div><div class="amount">¥<input inputmode="decimal" id="value" maxlength="10" placeholder="0.00"></div><label>备注<textarea rows="1" maxlength="80" id="note" placeholder="商家或一句话，如 200 山姆"></textarea></label><div id="memoChips" class="memoChips"></div><div id="suggestion" class="row"></div><div class="grid" id="cats"></div><label>时间<input type="datetime-local" id="stamp"></label><p id="err"></p><div class="row">'+(id?'<button class="danger" id="delete" onclick="removeBill()">删除</button>':'')+'<button class="primary" onclick="save()">保存</button></div>'
 $('stamp').value=day(d)+'T'+time(d)
 origStamp=current?current[5]:null;origInput=$('stamp').value
 const value=$('value')
 defaultZero=!current
 value.value=current?money(Math.abs(current[1])):'0.00'
 if(current)$('note').value=current[3]
 origNote=$('note').value
 autoAmount=false
 function manualAmount(text){
   value.value=text==='.'?'0.':text
   defaultZero=autoAmount=false
 }
 value.onfocus=value.onclick=()=>{if(defaultZero)value.select()}
 value.onbeforeinput=e=>{
   if(!defaultZero||!e.cancelable)return
   if(e.inputType==='deleteContentBackward'){
     e.preventDefault()
     manualAmount('')
   }else if(e.inputType==='insertText'&&/^[0-9.]$/.test(e.data)){
     e.preventDefault()
     manualAmount(e.data)
   }
 }
 value.oninput=e=>{
   autoAmount=false
   if(!defaultZero)return
   let text=value.value
   // Some IMEs commit without a cancellable beforeinput. Preserve whole replacements.
   if(text==='0.0'&&e.data!==text)text=''
   else if(text.length>4&&e.data!==text){
     if(e.data&&/^[0-9.]+$/.test(e.data)&&text.length===4+e.data.length)text=e.data
     else if(text.startsWith('0.00'))text=text.slice(4)
     else if(text.endsWith('0.00'))text=text.slice(0,-4)
   }
   manualAmount(text)
 }
 $('note').oninput=()=>infer(true)
 $('stamp').oninput=()=>infer(false)
 choose(current?(current[1]>0?1:-1):-1,current&&current[2])
 $('sheet').showModal()
 if(autoFocus)$('value').focus()
}
function quickNote(){
 const raw=$('note').value.trim()
 if(current)return {memo:raw}
 const first=raw.match(/^(?:[¥￥]\s*)?(\d{1,7}(?:\.\d{1,2})?)(?:\s+|元\s*)(.+)$/)
 const last=raw.match(/^(.+?)\s+(?:[¥￥]\s*)?(\d{1,7}(?:\.\d{1,2})?)元?$/)
 if(first&&last)return {memo:raw}
 if(first&&!/^\d+$/.test(first[2]))return {amount:first[1],memo:first[2].trim()}
 if(last&&!/^\d+$/.test(last[1]))return {amount:last[2],memo:last[1].trim()}
 return {memo:raw}
}
function getMemoList(q){
 try{
   if(window.Ledger&&Ledger.memoSuggest)return JSON.parse(Ledger.memoSuggest(q,sign))
 }catch(e){}
 if(typeof aggregateMemos!=='function')return []
 const nq=normMemo(q)
 return aggregateMemos(rows,sign)
   .filter(st=>!nq||st.key.includes(nq)||st.label.toLowerCase().includes(nq)||st.topCat.toLowerCase().includes(nq))
   .sort((a,b)=>((b.key.startsWith(nq)?1000:0)+b.count*2.5)-((a.key.startsWith(nq)?1000:0)+a.count*2.5)||b.last-a.last)
   .slice(0,6).map(st=>[st.label,st.topCat,st.count,st.avg,st.total,st.last])
}
function renderMemoChips(query){
 const box=$('memoChips')
 if(!box)return
 const q=String(query||'').trim(),nq=typeof normMemo==='function'?normMemo(q):q.toLowerCase()
 const list=getMemoList(q).filter(([label])=>!nq||(typeof normMemo==='function'?normMemo(label):label.toLowerCase())!==nq).slice(0,6)
 memoCandidates=list
 if(!list.length){box.innerHTML='';return}
 const noVal=!$('value').value.trim()||defaultZero
 box.innerHTML=list.map(([label,cat,cnt,avg],i)=>'<button type="button" class="memoChip" onclick="pickMemo('+i+')">'+escapeText(label)+(cnt>=2&&avg>0&&noVal?'<small>均¥'+(avg<100?money(avg):Math.round(avg/100))+'</small>':'')+'</button>').join('')
}
function pickMemo(idx){
 const item=memoCandidates[idx]
 if(!item)return
 const [label,cat]=item
 haptic(0)
 const raw=$('note').value.trim()
 const amtHead=!current&&raw.match(/^((?:[¥￥]\s*)?\d{1,7}(?:\.\d{1,2})?(?:\s+|元\s*)).*$/)
 $('note').value=amtHead?amtHead[1]+label:label
 if(!locked&&cat&&cat!=='其他')category=cat
 infer(true)
}
function infer(fill){
 const parsed=quickNote(),value=$('value')
 if(fill&&(!value.value||autoAmount||defaultZero)&&(parsed.amount||autoAmount)){
   value.value=parsed.amount||'0.00'
   autoAmount=!!parsed.amount
   defaultZero=!autoAmount
 }
 const memo=autoAmount?parsed.memo:$('note').value.trim()
 const hour=new Date($('stamp').value).getHours()
 let learned=''
 if(memo){
   try{
     if(window.Ledger&&Ledger.memoCategory)learned=Ledger.memoCategory(memo,sign)||''
     else if(typeof aggregateMemos==='function'){
       const k=normMemo(memo),hit=aggregateMemos(rows,sign).find(x=>x.key===k)
       if(hit)learned=hit.topCat
     }
   }catch(e){}
 }
 const guess=learned||(memo?Ledger.suggest(memo,Number.isFinite(hour)?hour:-1,sign>0):'其他')
 if(!locked)category=guess
 const parent=category.split('·')[0]
 for(const node of $('cats').children)node.className=node.textContent===parent?'active':''
 $('suggestion').innerHTML=locked?'<small>已选 · '+escapeText(category)+'</small><button class="link" onclick="locked=false;infer(false)">恢复自动</button>':memo&&guess!=='其他'?'<small>'+(learned?'历史习惯 · ':'自动分类 · ')+escapeText(category)+'</small>':''
 renderMemoChips(memo)
}
function choose(s,c){
 sign=s
 locked=!!c
 category=c||'其他'
 const list=s<0?['餐饮','交通','购物','居家','服饰','食品','学习','通讯','娱乐','医疗','投资','其他']:['工资','奖金','兼职','其他']
 $('minus').className=s<0?'active':'';$('plus').className=s>0?'active':''
 $('cats').innerHTML=list.map(k=>'<button style="--tone:'+catColor(k)+'" onclick="haptic(0);choose(sign,this.textContent)">'+icon(k)+k+'</button>').join('')
 infer(false)
}
function done(msg,cents,memo){
 haptic(2)
 blurActiveInput()
 if(Ledger.hideKeyboard)Ledger.hideKeyboard()
 back();go(0)
 const detail=(cents<0?'−':cents>0?'+':'')+'¥'+fmtMoney(cents)+' · '+memo
 toast(msg+'\n'+detail,3200)
}
function toast(msg,duration=1500){
 clearTimeout(timer);$('toast').textContent=msg;$('toast').classList.add('show')
 timer=setTimeout(()=>$('toast').classList.remove('show'),duration)
}
function removeBill(){
 if($('delete').textContent==='删除'){$('delete').textContent='确认删除';$('delete').classList.add('armed');return}
 const shot=captureShatter(current[0],false)
 if(Ledger.remove(current[0])){
   blurActiveInput()
   if(Ledger.hideKeyboard)Ledger.hideKeyboard()
   back();haptic(1);refresh();toast('已删除')
   if(shot)startShatterFx(shot)
 }else $('err').textContent='删除失败，请刷新后重试'
}
function billActions(id){
 const row=rows.find(r=>r[0]===id)
 if(!row||$('sheet').open)return
 current=row
 const [,n,c,note,src,t,pin]=row
 $('form').innerHTML='<section class="removal"><h3>'+(n>0?'收入':'支出')+(pin?' <span class="pill ok">已置顶</span>':'')+'</h3>'+
   '<b>¥ '+fmtMoney(n)+'</b><div>'+escapeText(c)+(note?' · '+escapeText(note):'')+'</div>'+
   '<p>'+shortStamp(t)+' · '+escapeText(src)+'</p><p id="err"></p>'+
   '<button class="primary wide" id="pin" onclick="togglePin()">'+(pin?'取消置顶':'置顶到顶部')+'</button>'+
   '<div class="row"><button id="keep" autofocus onclick="back()">取消</button>'+
   '<button id="delete" onclick="removeBill()">删除</button></div></section>'
 $('sheet').showModal()
}
function togglePin(){
 const on=!current[6]
 if(!Ledger.pin(current[0],on)){$('err').textContent='置顶操作失败，请刷新后重试';return}
 haptic(1);back();refresh();toast(on?'已置顶':'已取消置顶')
}
let press=null,opened=null,blockClick=false
function closeSwipe(){
 if(!opened)return
 opened.classList.remove('swiped','armed')
 opened.querySelector('.billDel').textContent='删除'
 opened=null
}
function cancelPress(){
 if(!press)return
 clearTimeout(press.timer)
 if(press.drag){
   press.wrap.classList.remove('swiping')
   press.bill.style.removeProperty('transform')
   if(!press.bill.style.length)press.bill.removeAttribute('style')
 }
 press=null
}
function resetSwipe(){cancelPress();closeSwipe()}
function swipeDelete(id){
 if(!opened||+opened.dataset.id!==id)return
 if(!opened.classList.contains('armed')){
   opened.classList.add('armed')
   opened.querySelector('.billDel').textContent='确认删除'
   haptic(0)
   return
 }
 const shot=captureShatter(id,true)
 closeSwipe()
 if(!Ledger.remove(id)){toast('删除失败，请刷新后重试');return}
 haptic(1);refresh();toast('已删除')
 if(shot)startShatterFx(shot)
}
// Chromium can suppress the first synthetic click after a horizontal fling.
// Only handle a stationary single-finger tap that ends inside the exposed action.
let deleteTap=null
document.addEventListener('touchstart',e=>{
 const button=e.target.closest('.billDel')
 deleteTap=button&&e.touches.length===1?e.touches[0]:null
},{passive:true})
document.addEventListener('touchmove',e=>{
 if(!deleteTap)return
 const t=e.touches[0]
 if(Math.hypot(t.clientX-deleteTap.clientX,t.clientY-deleteTap.clientY)>10)deleteTap=null
},{passive:true})
document.addEventListener('touchcancel',()=>{deleteTap=null})
document.addEventListener('touchend',e=>{
 if(!deleteTap)return
 const t=e.changedTouches[0],start=deleteTap
 deleteTap=null
 if(!opened||t.identifier!==start.identifier||Math.hypot(t.clientX-start.clientX,t.clientY-start.clientY)>10)return
 const button=opened.querySelector('.billDel')
 if(e.target!==button||document.elementFromPoint(t.clientX,t.clientY)!==button)return
 if(e.cancelable){e.preventDefault();button.click()}
},{passive:false})
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return
 cancelPress()
 blockClick=false
 if(e.target.closest('.billDel'))return
 const bill=e.target.closest('.bill[data-id]')
 const wrap=bill&&bill.closest('.billWrap')
 if(!wrap){closeSwipe();return}
 const startOffset=opened===wrap?(opened.classList.contains('armed')?-104:-84):0
 blockClick=!!opened
 if(!startOffset)closeSwipe()
 bill.setPointerCapture(e.pointerId)
 press={bill,wrap,id:e.pointerId,x:e.clientX,y:e.clientY,startOffset}
 if(!blockClick)press.timer=setTimeout(()=>{
   if(bill.isConnected&&!document.hidden){
     blockClick=true
     billActions(Number(bill.dataset.id))
   }
   cancelPress()
 },550)
})
document.addEventListener('pointermove',e=>{
 const p=press
 if(!p||p.id!==e.pointerId)return
 const dx=e.clientX-p.x,dy=e.clientY-p.y
 if(!p.drag){
   if(Math.hypot(dx,dy)<=10)return
   clearTimeout(p.timer)
   blockClick=true
   if(Math.abs(dx)<=Math.abs(dy)*1.15||(!p.startOffset&&dx>=0)){resetSwipe();return}
   stopInsertFx()
   p.drag=true
   p.wrap.classList.add('swiping')
 }
 const limit=p.startOffset<-84?-104:-84,raw=Math.min(0,p.startOffset+dx)
 p.offset=raw<limit?limit-Math.min(18,(limit-raw)*.25):raw
 p.bill.style.transform='translateX('+p.offset+'px)'
})
document.addEventListener('pointerup',e=>{
 if(!press||press.id!==e.pointerId)return
 closeSwipe()
 if(press.drag&&press.offset<-36){
   opened=press.wrap
   opened.classList.add('swiped')
 }
 cancelPress()
},true)
for(const name of ['pointercancel','scroll','visibilitychange'])document.addEventListener(name,resetSwipe,true)
window.addEventListener('blur',resetSwipe)
document.addEventListener('contextmenu',e=>{if(e.target.closest('.bill'))e.preventDefault()})
document.addEventListener('click',e=>{
 if(blockClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();blockClick=false}
},true)
function save(){
 let val=$('value').value.trim(),t=new Date(current&&$('stamp').value===origInput?origStamp:$('stamp').value)
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(val)||(sign>0?Number(val)<=0:Number(val)<0)){$('err').textContent=sign>0?'请输入大于 0 的金额，最多两位小数':'请输入有效金额（支出支持 0 元留痕）';return}
 if(!isFinite(+t)||+t<0||+t>253402300799999||t.getFullYear()<1970||t.getFullYear()>9999){$('err').textContent='请检查日期和时间';return}
 const cents=sign*toCents(val),memo=current&&$('note').value===origNote?current[3]:autoAmount?quickNote().memo:$('note').value.trim()
 let previous=null
 if(!current&&cents<=0&&!Ledger.takeFreshExpenses){
   const start=new Date(t.getFullYear(),t.getMonth(),1)
   const list=+start===+month?rows:JSON.parse(Ledger.rows(+start,+new Date(t.getFullYear(),t.getMonth()+1,1)))
   previous={month:+start,ids:new Set(list.map(r=>r[0]))}
 }
 if(Ledger.save(current?current[0]:0,cents,category,memo,+t)){
 beforeExpense=previous
 month=new Date(t.getFullYear(),t.getMonth(),1);done(current?'修改成功':'记账成功',cents,memo||category)
 }else $('err').textContent='保存失败，请检查存储空间'
}
const sheet=$('sheet')
let backdropDown=false
function onBackdrop(e){
 if(e.target!==sheet)return false
 const {left,right,top,bottom}=sheet.getBoundingClientRect()
 return e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom
}
sheet.addEventListener('pointerdown',e=>{backdropDown=onBackdrop(e)})
sheet.addEventListener('click',e=>{
 if(backdropDown&&onBackdrop(e))back()
 backdropDown=false
})
for(const name of ['close','pointercancel'])sheet.addEventListener(name,()=>{backdropDown=false})
if(!openRequestedLedger())refresh()

