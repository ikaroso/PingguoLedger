let limit=50,diagLimit=50,diagChecked=false,lastDiagText='',draftWait=null,draftClose=null,query='',searchTimer
function filterRows(text){
 query=text.trim().toLowerCase()
 limit=50
 clearTimeout(searchTimer)
 searchTimer=setTimeout(renderRows,100)
}
const collapsedDays=new Set()
function toggleDay(k){
 if(query)return
 haptic(0)
 if(collapsedDays.has(k))collapsedDays.delete(k)
 else collapsedDays.add(k)
 renderRows()
}
function renderRows(){
 stopShatterFx()
 if(!$('results')||tab!==0)return
 resetSwipe()
 stopInsertFx()
 const ids=freshIds()
 const found=query?rows.filter(([,n,c,note,src])=>
   [c,note,src,money(Math.abs(n)),fmtMoney(n)].some(s=>String(s||'').toLowerCase().includes(query))):rows
 $('count').textContent=(query?'匹配 ':'共 ')+found.length+' 笔'
 if(!found.length){
   $('results').innerHTML=query?'<div class="box empty">'+monthLabel()+'没有匹配的记录</div>':emptyBox(monthLabel()+'还没有记录','点下方「记一笔」，记下第一笔收支')
   return
 }
 const groups=new Map(),pinned=[],ordinary=[],pinDays=new Map()
 for(const r of found){
   if(ids.includes(r[0])){
     collapsedDays.delete(day(new Date(r[5])))
     if(!(r[6]>0))limit=Math.max(limit,ordinary.length+1)
   }
   if(!(r[6]>0)){ordinary.push(r);continue}
   pinned.push(r)
   const key=day(new Date(r[5]))
   pinDays.set(key,(pinDays.get(key)||0)-Math.min(0,r[1]))
 }
 pinned.sort((a,b)=>b[6]-a[6]||b[5]-a[5]||b[0]-a[0])
 function bill([id,n,c,note,src,t,pin]){
   const tone=catColor(c)
   return '<div class="billWrap" data-id="'+id+'"><button type="button" class="billDel" tabindex="-1" onclick="swipeDelete('+id+')">删除</button><button class="bill" data-id="'+id+'" onclick="edit('+id+')"><i class="ic" style="--ic-bg:'+tone+'22;--ic-fg:'+tone+'">'+icon(c)+'</i><span>'+escapeText(note||c)+'<small>'+(pin?'📌 '+shortStamp(t):time(new Date(t)))+' · '+escapeText(src)+(note?' · '+escapeText(c):'')+'</small></span><b class="'+(n>0?'income':'')+'">'+(n>0?'+':n<0?'−':'')+fmtMoney(n)+'</b></button></div>'
 }
 let html=pinned.length?'<section class="pinned box list"><h3>📌 已置顶 · '+pinned.length+' 笔</h3>'+pinned.map(bill).join('')+'</section>':''
 for(const r of ordinary.slice(0,limit)){
   const k=day(new Date(r[5]))
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(r)
 }
 for(const [k,list] of groups){
   const sum=list.reduce((s,r)=>s-Math.min(0,r[1]),0)
   const partial=ordinary.length>limit && k===day(new Date(ordinary[limit][5]))
   const pinnedOut=pinDays.get(k)
   const extra=pinnedOut===undefined?'':'<br>另有置顶'+(pinnedOut>0?' · 支出 '+fmtMoney(pinnedOut):'')
   const collapsed=!query&&collapsedDays.has(k)
   const count=collapsed?`<em class="dayCnt">${list.length} 笔</em>`:''
   const prefix=partial?'已显示部分 · ':query?'匹配项 · ':''
   html+=`<button type="button" class="row day dayToggle${collapsed?' collapsed':''}" data-day="${k}" aria-expanded="${!collapsed}" ${query?'disabled':''} onclick="toggleDay('${k}')">
     <b>${chev('右')}${dayHeading(k)}${count}</b><span>${prefix}支出 ${fmtMoney(sum)}${extra}</span></button>`
   if(!collapsed)html+='<div class="box list">'+list.map(bill).join('')+'</div>'
 }
 if(ordinary.length>limit)html+='<button class="link more" onclick="limit+=50;renderRows()">加载更多 · 剩余 '+(ordinary.length-limit)+' 笔</button>'
 $('results').innerHTML=html
 if(ids.length)startInsertFx(ids)
}
const returnLink=()=>'<button class="link" onclick="go(2)">'+chev('左')+'自动记账</button>'
function simulation(){
 $('main').innerHTML=returnLink()+'<h2>模拟付款测试</h2>'+
 '<div class="box" oninput="if($(\'report\'))$(\'report\').hidden=true"><p>仅测试本机识别规则。不会发起支付、写入账本或触发系统通知。</p>'+
 '<label>渠道<select id="channel"><option>微信</option><option>支付宝</option></select></label>'+
 '<label>场景<select id="mode"><option>付款通知</option><option>付款成功页</option><option>退款通知</option><option>金额隐藏</option><option>多个金额</option></select></label>'+
 '<label>金额<input id="sample" value="12.80" inputmode="decimal" maxlength="10"></label>'+
 '<button class="primary wide" onclick="runSample()">运行模拟</button></div>'+
 '<div class="box" id="report" aria-live="polite" hidden></div><button class="link" onclick="go(4)">查看真实服务诊断'+chev('右')+'</button>'
}
function runSample(){
 const c=$('channel').selectedIndex,m=$('mode').selectedIndex,val=$('sample').value.trim()
 const report=$('report')
 report.hidden=false
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(val)){report.textContent='请输入非负金额，最多两位小数';return}
 const [n,reason,cat,prompt]=JSON.parse(Ledger.simulate(c,m,val))
 const popup=Ledger.prompts()&&(prompt||n&&Ledger.review())
 report.innerHTML='<small>模拟结果 · '+(c?'支付宝':'微信')+' · '+$('mode').value+'</small><h2>'+(n?'识别成功 · ¥ '+fmtMoney(n):prompt?'需要补记':'已跳过')+'</h2><p>'+(n?'预计分类为「'+cat+'」，未写入账本。':reason)+(popup?' 将按设置'+(Ledger.delay()?Ledger.delay()/1000+' 秒后':'立即')+'预览确认小窗。':'')+'</p>'
}
function diagnosis(a,b){
 const [notify,access,events]=JSON.parse(Ledger.diagnostics())
 const status=(enabled,live)=>!enabled?'未授权':live?'已连接':'已授权，等待连接'
 $('main').innerHTML=returnLink()+'<div class="row"><h2>识别诊断</h2><button class="link" onclick="refresh()">刷新</button></div>'+
 '<section class="box" id="diagBox"><div class="row"><h3>一键诊断</h3><span class="pill neutral">自动体检</span></div>'+
 '<p>一键检测通知权限、服务连接、悬浮窗、省电限制、横幅通知及近期异常日志，直接定位不记账或不弹窗原因。</p>'+
 '<button class="primary wide" id="runDiagnose" onclick="runSelfCheck()">'+icon('诊断')+'开始一键诊断</button>'+
 '<div id="diagResult"></div></section>'+
 '<div class="box"><div class="row">通知监听<b>'+status(a,notify)+'</b></div><br><div class="row">付款页识别<b>'+status(b,access)+'</b></div><p>若一直等待连接，请在系统设置中重新开启对应服务。</p></div>'+
 '<div class="box"><h3>后台弹窗测试</h3><p>应用退到后台，3 秒后尝试弹出模拟确认窗，不写入账本。返回此页可查看窗口状态；若未获得焦点，请检查「后台弹出界面」权限。</p><div class="row"><button class="link" onclick="Ledger.testBackground()">开始后台测试'+chev('右')+'</button><button class="link" onclick="Ledger.settings(5)">检查后台弹出权限'+chev('右')+'</button></div></div>'+
 '<div class="box"><h3>漏记补录</h3><p>检查近 24 小时仍在通知栏的交易提醒。微信无金额消息只会加入待确认。</p><button class="link" onclick="checkPending()">检查支付宝通知'+chev('右')+'</button><button class="link" onclick="checkWx()">检查微信支付通知'+chev('右')+'</button><div id="pending"></div></div>'+
 '<div class="row"><h3>近期处理记录 · 共 '+events.length+' 条</h3><button class="link" onclick="Ledger.clearDiagnostics();diagLimit=50;refresh()">清空</button></div>'+
 '<p>仅在内存中保留最近 1000 条记录，含时间与消息摘要。点击摘要展开原文排查规则（最多 400 字）。进程结束后清空。</p>'+
 (events.length?events.slice(0,diagLimit).map(([ts,src,type,reason,detail])=>{
   const d=new Date(ts)
   return '<div class="box event"><small>'+day(d)+' '+time(d)+':'+pad(d.getSeconds())+' · '+escapeText(src)+' · '+escapeText(type)+'</small><h3>'+escapeText(reason)+'</h3>'+
     (detail?'<details class="eventDetail"><summary class="eventSummary"><span class="eventPreview">'+escapeText(detail.replace(/\n+/g,' · '))+'</span><span class="eventToggle" aria-hidden="true"></span></summary>'+
       '<pre class="eventRaw">'+escapeText(detail)+'</pre><div class="eventDetailAct"><button type="button" class="link eventCopy" onclick="copyDiagDetail(this)">复制原文</button></div></details>':'')+'</div>'
 }).join('')+(events.length>diagLimit?'<button class="link more" id="diagMore" onclick="diagLimit+=100;refresh()">加载更多 · 剩余 '+(events.length-diagLimit)+' 条</button>':''):'<div class="box"><h3>暂无识别记录</h3><p>付款后返回这里查看。若仍为空，请检查付款通知是否包含详情，以及成功页是否有可读取的文字。</p></div>')
 if(diagChecked)renderSelfCheck(events)
}
function runSelfCheck(){
 diagChecked=true
 const [,,events]=JSON.parse(Ledger.diagnostics())
 renderSelfCheck(events)
}
async function copyDiagDetail(btn){
 const text=btn.closest('.eventDetail').querySelector('.eventRaw').textContent
 try{
   if(Ledger.copy)Ledger.copy(text)
   else await navigator.clipboard.writeText(text)
 }catch(e){toast('复制失败，请手动复制');return}
 toast('已复制消息原文')
 btn.textContent='已复制 ✓'
 setTimeout(()=>{if(btn.isConnected)btn.textContent='复制原文'},1800)
}
function copyDiagReport(btn){
 if(!lastDiagText)return
 if(Ledger.copy)Ledger.copy(lastDiagText)
 else if(navigator.clipboard)navigator.clipboard.writeText(lastDiagText).catch(()=>{})
 toast('已复制诊断报告（不含金额与账单隐私）')
 if(btn){btn.textContent='已复制报告 ✓';setTimeout(()=>{if(btn.isConnected)btn.textContent='复制诊断报告'},1800)}
}
function renderSelfCheck(events){
 const box=$('diagResult')
 if(!box)return
 const raw=Ledger.diagnose?JSON.parse(Ledger.diagnose()):{
   notifyGrant:Ledger.enabled(0),notifyLive:true,accessGrant:Ledger.enabled(1),accessLive:true,
   overlay:Ledger.overlay(),canNotify:Ledger.canNotify?Ledger.canNotify():true,channelOk:true,
   batteryOk:false,review:Ledger.review(),prompts:Ledger.prompts(),delay:Ledger.delay(),
   timeout:Ledger.timeout(),pending:Ledger.inbox(),device:'当前设备'
 }
 const items=[]
 const add=(level,title,state,detail,actionText,actionCode)=>items.push({level,title,state,detail,actionText,actionCode})
 if(!raw.notifyGrant)add('err','通知识别权限','未开启','未授予通知使用权，无法自动捕获微信/支付宝付款通知。','去开启',0)
 else if(!raw.notifyLive)add('err','通知监听服务','未连接','已授权但服务未连接（已尝试自动重连）。若仍未恢复，请重开通知使用权并取消省电限制。','去重开',0)
 else add('ok','通知识别与连接','正常','已授权且监听服务在线。请确认微信、支付宝通知未隐藏详情。')
 if(!raw.overlay)add('err','悬浮窗权限','未开启','缺少悬浮窗权限，付款后无法跨应用弹出确认小窗。','去开启',2)
 else add('ok','悬浮窗权限','已开启','系统悬浮窗已授权。小米/OPPO/vivo 若仍不弹，请检查「后台弹出界面」。','查后台弹出',5)
 if(!raw.canNotify||!raw.channelOk)add('warn','横幅通知兜底','未开启','悬浮窗被支付页或系统屏蔽时将无法发送顶部横幅提醒。','去开启',4)
 else add('ok','横幅通知兜底','正常','悬浮窗受阻时将自动发顶部提醒，点击直达确认窗。')
 if(!raw.batteryOk)add('warn','省电与后台保活','受限风险','应用未加入电池优化白名单，锁屏或后台久放可能断连、延迟弹窗。建议设为「无限制」。','去设置',6)
 else add('ok','省电与后台保活','无限制','已忽略电池优化，后台存活更稳定。')
 add('info','开机自启动','建议核对','已内置开机与更新自启动；小米、华为等机型建议在系统自启动管理中放行。','去检查',3)
 if(raw.accessGrant&&!raw.accessLive)add('warn','付款成功页识别','未连接','无障碍已授权但连接已断，可能被系统回收。','去检查',1)
 else add('info','付款成功页识别（可选）',raw.accessGrant?'已连接':'未开启',raw.accessGrant?'无障碍服务在线，可在无通知时辅助识别付款页。':'仅在收不到付款通知时建议开启，平时关闭更省电。',raw.accessGrant?'':'去开启',1)
 const recent=(events||[]).slice(0,20)
 let blocked=null
 for(const e of recent){
   if(e[2]!=='确认窗')continue
   if(/已获得焦点|已在应用内打开/.test(e[3]))break
   if(/未获焦点|暂屏蔽|后台弹出|系统关闭|小窗不可用|后台弹窗失败|打开受阻|未能打开/.test(e[3])){blocked=e;break}
 }
 if(blocked)add('err','近期弹窗异常','检测到拦截','最近记录：'+blocked[3]+'。常见原因为支付页保护或未开「后台弹出界面」。','查后台弹出',5)
 if(!raw.review&&!raw.prompts)add('warn','入账与弹窗设置','弹窗已关','当前为自动入账且已关闭补记弹窗，如需每笔弹窗请在设置切回「逐笔确认」。')
 if(raw.pending>0)add('info','待确认队列','待处理 '+raw.pending+' 笔','已有付款进入待确认列表，可直接前往确认记账。','去确认',-5)
 const errs=items.filter(x=>x.level==='err').length,warns=items.filter(x=>x.level==='warn').length
 const verdictCls=errs?'err':warns?'warn':'ok'
 const verdictTitle=errs?'发现 '+errs+' 项关键问题'+(warns?' · '+warns+' 项建议优化':''):warns?'基本可用 · '+warns+' 项建议优化':'全部关键项正常'
 const verdictSub=errs?'请优先处理下方标红项；改完后点「开始一键诊断」复检。':warns?'可正常使用；优化标黄项可显著提升后台弹窗稳定性。':'权限与服务均已就绪；若仍不弹，可运行下方「后台弹窗测试」实测。'
 const [ver,code]=appMeta()
 lastDiagText=['苹果小账本 v'+ver+' (Build '+code+') 诊断报告','设备：'+(raw.device||'未知'),'模式：'+(raw.review?'逐笔确认':'自动入账')+' · 延迟 '+raw.delay/1000+'s · 收起 '+raw.timeout/1000+'s','结论：'+verdictTitle,'---',...items.map(x=>'['+x.state+'] '+x.title+'：'+x.detail),...(recent.length?['--- 最近记录 ---',...recent.slice(0,5).map(([ts,src,type,r])=>{const d=new Date(ts);return day(d)+' '+time(d)+':'+pad(d.getSeconds())+' '+src+'/'+type+' '+r})]:[])].join('\n')
 const pillMap={ok:'ok',warn:'warn',err:'err',info:'neutral'}
 box.innerHTML='<div class="diagSummary '+verdictCls+'"><b>'+verdictTitle+'</b><small>'+verdictSub+'</small></div>'+
   '<div class="diagList">'+items.map(x=>'<div class="diagRow"><div class="row"><b>'+escapeText(x.title)+'</b><span class="pill '+pillMap[x.level]+'">'+escapeText(x.state)+'</span></div><p>'+escapeText(x.detail)+'</p>'+(x.actionText?'<button class="link diagAct" onclick="'+(x.actionCode===-5?'go(5)':'Ledger.settings('+x.actionCode+')')+'">'+x.actionText+chev('右')+'</button>':'')+'</div>').join('')+
   '</div><div class="row diagFoot"><small>'+escapeText(raw.device||'')+'</small><button class="link" id="copyDiag" onclick="copyDiagReport(this)">复制诊断报告</button></div>'
}
function checkPending(){
 const raw=Ledger.pending(0,0)
 const panel=$('pending')
 if(!raw.startsWith('[')){panel.textContent=raw;return}
 const list=JSON.parse(raw)
 panel.innerHTML=list.length?list.map(([stamp,n,c])=>{
   return '<div class="row"><div><b>¥ '+fmtMoney(n)+(n===0?'（免密/抵扣）':'')+' · <span>'+escapeText(c)+'</span></b><br><small>'+shortStamp(stamp)+'</small></div><button class="link" onclick="recoverBill('+stamp+','+n+',this)">'+(Ledger.review()||n===0?'待确认':'补记')+'</button></div>'
 }).join(''):'<p>未找到待补记的交易提醒。已清除的通知请手动补记。</p>'
}
function recoverBill(stamp,n,button){
 const category=button.parentElement.querySelector('span').textContent
 const result=Ledger.pending(stamp,n)
 if(result!=='已补记'){
   if(result.startsWith('已提交核对')){refresh();toast(result);return}
   $('pending').textContent=result;return
 }
 const d=new Date(stamp)
 month=new Date(d.getFullYear(),d.getMonth(),1)
 done('补记成功',-n,category||'支付宝')
}
function pendingList(){
 const items=JSON.parse(Ledger.pendingRows())
 $('main').innerHTML='<button class="link" onclick="go(0)">'+chev('左')+'返回账本</button><h2>待确认付款 · '+items.length+'</h2>'+
 (items.length?'<p>点开核对金额和分类，确认后才计入支出。</p>'+items.map(([id,src,t,n,c,known=!!(n||c)])=>{
   return '<button class="pending" onclick="Ledger.reviewItem('+id+')"><span class="row"><b>'+escapeText(src)+' · '+escapeText(c||'待分类')+'</b><small>'+shortStamp(t)+'</small></span><span class="row"><b class="pendingAmount">'+(n?'¥ '+fmtMoney(n):known?'¥ 0.00（免密/抵扣）':'金额待补充')+'</b><em>'+(known?'去确认':'填写金额')+'</em></span></button>'
 }).join(''):emptyBox('全部处理完了','待确认付款已清空，回到账本查看收支'))
}
function setMode(review){
 Ledger.configure(review,Ledger.delay(),Ledger.timeout())
 refresh()
 toast(review?'已开启逐笔确认':'已切换为自动入账')
}
function saveTimes(){
 const start=$('waitTime').value.trim(),end=$('closeTime').value.trim()
 if(![start,end].every(v=>/^\d+(\.\d{1,2})?$/.test(v))||+start>60||+end>600){
   $('timingError').textContent='弹出延迟为 0–60 秒，收起时间为 0–600 秒，最多 2 位小数'
   return
 }
 draftWait=null;draftClose=null
 Ledger.configure(Ledger.review(),Math.round(+start*1000),Math.round(+end*1000))
 refresh();toast('已保存弹窗时间')
}
function paymentOptions(){
 const review=Ledger.review()
 const waitVal=draftWait!==null?draftWait:String(Ledger.delay()/1000)
 const closeVal=draftClose!==null?draftClose:String(Ledger.timeout()/1000)
 return '<section class="box"><h3>入账方式</h3><div class="tabs modes"><button id="review" class="'+(review?'active':'')+'" onclick="setMode(true)">逐笔确认</button><button id="automatic" class="'+(!review?'active':'')+'" onclick="setMode(false)">自动入账</button></div>'+
 (review?'<p>每笔识别到的付款都会弹窗。已知金额和分类会自动填好，确认后才入账。点「稍后」可回首页处理。</p>':
 '<p>识别成功直接入账。已在待确认列表的付款仍需手动确认。</p><div class="row">识别失败时弹窗<button class="link" onclick="Ledger.togglePrompt(!Ledger.prompts());refresh()">'+(Ledger.prompts()?'已开启 · 关闭':'已关闭 · 开启')+'</button></div>')+
 '<div class="row"><button class="link" onclick="Ledger.settings(2)">'+(Ledger.overlay()?'悬浮窗已授权':'授权悬浮窗')+chev('右')+'</button><button class="link" onclick="Ledger.openPrompt(true)">立即预览</button></div></section>'+
 '<section class="box"><h3>付款弹窗时间</h3><label>延迟弹出<input type="number" inputmode="decimal" min="0" max="60" step="0.01" id="waitTime" value="'+escapeText(waitVal)+'" oninput="draftWait=this.value"> 秒</label>'+
 '<label>自动收起<input type="number" inputmode="decimal" min="0" max="600" step="0.01" id="closeTime" value="'+escapeText(closeVal)+'" oninput="draftClose=this.value"> 秒</label>'+
 '<p>延迟填 0 立即弹出，收起填 0 常驻。开始填写后不会自动收起。超时只收起窗口，不会入账。</p><p id="timingError"></p><button class="primary wide" onclick="saveTimes()">保存时间</button></section>'
}
function checkWx(){const msg=Ledger.checkWechat();$('pending').textContent=msg;toast(msg)}
