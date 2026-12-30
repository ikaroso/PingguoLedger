let limit=50,query='',searchTimer
function filterRows(text){
 query=text.trim().toLowerCase()
 limit=50
 clearTimeout(searchTimer)
 searchTimer=setTimeout(renderRows,100)
}
function renderRows(){
 if(!$('results'))return
 const found=query?rows.filter(([,n,c,note,src])=>
   [c,note,src,money(Math.abs(n))].some(s=>s.toLowerCase().includes(query))):rows
 $('count').textContent=(query?'匹配 ':'共 ')+found.length+' 笔'
 if(!found.length){
   $('results').innerHTML=query?'<div class="box empty">本月没有匹配的记录</div>':empty
   return
 }
 const groups=new Map()
 let html=''
 for(const r of found.slice(0,limit)){
   const k=day(new Date(r[5]))
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(r)
 }
 const today=day(new Date())
 for(const [k,list] of groups){
   const sum=list.reduce((s,r)=>s+Math.min(0,r[1]),0)
   const partial=found.length>limit && k===day(new Date(found[limit][5]))
   html+='<div class="row day">'+(k===today?'今天 · ':'')+k.slice(5).replace('-','月')+'日<span>'+(partial?'已显示部分 · ':query?'匹配项 · ':'')+'支出 '+money(-sum)+'</span></div><div class="box list">'
   for(const [id,n,c,note,src,t] of list){
     const tone=catColor(c)
     html+='<button class="bill" data-id="'+id+'" onclick="edit('+id+')"><i class="ic" style="--ic-bg:'+tone+'22;--ic-fg:'+tone+'">'+icon(c)+'</i><span>'+escapeText(note||c)+'<small>'+time(new Date(t))+' · '+src+(note?' · '+escapeText(c):'')+'</small></span><b class="'+(n>0?'income':'')+'">'+(n>0?'+':'−')+money(Math.abs(n))+'</b></button>'
   }
   html+='</div>'
 }
 if(found.length>limit)html+='<button class="link more" onclick="limit+=50;renderRows()">加载更多 · 剩余 '+(found.length-limit)+' 笔</button>'
 $('results').innerHTML=html
}
const returnLink='<button class="link" onclick="go(2)">‹ 自动记账</button>'
function simulation(){
 $('main').innerHTML=returnLink+'<h2>模拟付款测试</h2>'+
 '<div class="box"><p>仅测试本机识别规则。不会发起支付、写入账本或触发系统通知。</p>'+
 '<label>渠道<select id="channel"><option>微信</option><option>支付宝</option></select></label>'+
 '<label>场景<select id="mode"><option>付款通知</option><option>付款成功页</option><option>退款通知</option><option>金额隐藏</option><option>多个金额</option></select></label>'+
 '<label>金额<input id="sample" value="12.80" inputmode="decimal" maxlength="10"></label>'+
 '<button class="primary wide" onclick="runSample()">运行模拟</button></div>'+
 '<div class="box" id="report" aria-live="polite" hidden></div><button class="link" onclick="go(4)">查看真实服务诊断 ›</button>'
 $('main').oninput=()=>{if($('report'))$('report').hidden=true}
}
function runSample(){
 const c=$('channel').selectedIndex,m=$('mode').selectedIndex,val=$('sample').value.trim()
 const report=$('report')
 report.hidden=false
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(val)||Number(val)<=0){report.textContent='请输入大于 0 的金额，最多两位小数';return}
 const [n,reason,cat,prompt]=JSON.parse(Ledger.simulate(c,m,val))
 const popup=Ledger.prompts()&&(prompt||n&&Ledger.review())
 report.innerHTML='<small>模拟结果 · '+(c?'支付宝':'微信')+' · '+$('mode').value+'</small><h2>'+(n?'识别成功 · ¥ '+money(n):prompt?'需要补记':'已跳过')+'</h2><p>'+(n?'预计分类为「'+cat+'」，未写入账本。':reason)+(popup?' 将按设置'+(Ledger.delay()?Ledger.delay()/1000+' 秒后':'立即')+'预览确认小窗。':'')+'</p>'
}
function diagnosis(a,b){
 const [notify,access,events]=JSON.parse(Ledger.diagnostics())
 const status=(enabled,live)=>!enabled?'未授权':live?'已连接':'已授权，等待连接'
 $('main').innerHTML=returnLink+'<div class="row"><h2>识别诊断</h2><button class="link" onclick="refresh()">刷新</button></div>'+
 '<div class="box"><div class="row">通知监听<b>'+status(a,notify)+'</b></div><br><div class="row">付款页识别<b>'+status(b,access)+'</b></div><p>若一直等待连接，请在系统设置中重新开启对应服务。</p></div>'+
 '<div class="box"><h3>后台弹窗测试</h3><p>应用退到后台，3 秒后尝试弹出模拟确认窗，不写入账本。返回此页可查看窗口状态；若未获得焦点，请检查「后台弹出界面」权限。</p><div class="row"><button class="link" onclick="Ledger.testBackground()">开始后台测试 ›</button><button class="link" onclick="Ledger.settings(5)">检查后台弹出权限 ›</button></div></div>'+
 '<div class="box"><h3>漏记补录</h3><p>检查近 24 小时仍在通知栏的交易提醒。微信无金额消息只会加入待确认。</p><button class="link" onclick="checkPending()">检查支付宝通知 ›</button><button class="link" onclick="checkWx()">检查微信支付通知 ›</button><div id="pending"></div></div>'+
 '<div class="row"><h3>近期处理记录</h3><button class="link" onclick="Ledger.clearDiagnostics();refresh()">清空</button></div>'+
 '<p>仅在内存中保留最近 20 条，进程结束后清空。模拟测试不计入这里。</p>'+
 (events.length?events.map(([ts,src,type,reason])=>{
   const d=new Date(ts)
   return '<div class="box event"><small>'+time(d)+':'+pad(d.getSeconds())+' · '+src+' · '+type+'</small><h3>'+escapeText(reason)+'</h3></div>'
 }).join(''):'<div class="box"><h3>暂无识别记录</h3><p>付款后返回这里查看。若仍为空，请检查付款通知是否包含详情，以及成功页是否有可读取的文字。</p></div>')
}
function checkPending(){
 const raw=Ledger.pending(0,0)
 const panel=$('pending')
 if(!raw.startsWith('[')){panel.textContent=raw;return}
 const list=JSON.parse(raw)
 panel.innerHTML=list.length?list.map(([stamp,n,c])=>{
   const d=new Date(stamp)
   return '<div class="row"><div><b>¥ '+money(n)+' · <span>'+escapeText(c)+'</span></b><br><small>'+day(d)+' '+time(d)+'</small></div><button class="link" onclick="recoverBill('+stamp+','+n+',this)">'+(Ledger.review()?'待确认':'补记')+'</button></div>'
 }).join(''):'<p>未找到待补记的交易提醒。已清除的通知请手动补记。</p>'
}
function recoverBill(stamp,n,button){
 const category=button.parentElement.querySelector('span').textContent
 const result=Ledger.pending(stamp,n)
 if(result!=='已补记'){$('pending').textContent=result;return}
 const d=new Date(stamp)
 month=new Date(d.getFullYear(),d.getMonth(),1)
 done('补记成功',-n,category||'支付宝')
}
function pendingList(){
 const items=JSON.parse(Ledger.pendingRows())
 $('main').innerHTML='<button class="link" onclick="go(0)">‹ 返回账本</button><h2>待确认付款 · '+items.length+'</h2>'+
 (items.length?'<p>点开核对金额和分类，确认后才计入支出。</p>'+items.map(([id,src,t,n,c])=>{
   const d=new Date(t)
   return '<button class="pending" onclick="Ledger.reviewItem('+id+')"><span class="row"><b>'+escapeText(src)+' · '+escapeText(c||'待分类')+'</b><small>'+day(d)+' '+time(d)+'</small></span><span class="row"><b class="pendingAmount">'+(n?'¥ '+money(n):'金额待补充')+'</b><em>'+(n?'去确认':'填写金额')+' ›</em></span></button>'
 }).join(''):'<div class="box empty">全部处理完了</div>')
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
 Ledger.configure(Ledger.review(),Math.round(+start*1000),Math.round(+end*1000))
 refresh();toast('已保存弹窗时间')
}
function paymentOptions(){
 const review=Ledger.review()
 return '<section class="box"><h3>入账方式</h3><div class="tabs modes"><button id="review" class="'+(review?'active':'')+'" onclick="setMode(true)">逐笔确认</button><button id="automatic" class="'+(!review?'active':'')+'" onclick="setMode(false)">自动入账</button></div>'+
 (review?'<p>每笔识别到的付款都会弹窗。已知金额和分类会自动填好，确认后才入账。点「稍后」可回首页处理。</p>':
 '<p>识别成功直接入账。已在待确认列表的付款仍需手动确认。</p><div class="row">识别失败时弹窗<button class="link" onclick="Ledger.togglePrompt(!Ledger.prompts());refresh()">'+(Ledger.prompts()?'已开启 · 关闭':'已关闭 · 开启')+'</button></div>')+
 '<div class="row"><button class="link" onclick="Ledger.settings(2)">'+(Ledger.overlay()?'悬浮窗已授权 ›':'授权悬浮窗 ›')+'</button><button class="link" onclick="Ledger.openPrompt(true)">立即预览</button></div></section>'+
 '<section class="box"><h3>付款弹窗时间</h3><label>延迟弹出<input type="number" inputmode="decimal" min="0" max="60" step="0.01" id="waitTime" value="'+Ledger.delay()/1000+'"> 秒</label>'+
 '<label>自动收起<input type="number" inputmode="decimal" min="0" max="600" step="0.01" id="closeTime" value="'+Ledger.timeout()/1000+'"> 秒</label>'+
 '<p>延迟填 0 立即弹出，收起填 0 常驻。开始填写后不会自动收起。超时只收起窗口，不会入账。</p><p id="timingError"></p><button class="primary wide" onclick="saveTimes()">保存时间</button></section>'
}
function checkWx(){const msg=Ledger.checkWechat();$('pending').textContent=msg;toast(msg)}
