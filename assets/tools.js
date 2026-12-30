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
     html+='<button class="bill" data-id="'+id+'" onclick="edit('+id+')"><i class="ic">'+icon(c)+'</i><span>'+escapeText(note||c)+'<small>'+time(new Date(t))+' · '+src+(note?' · '+escapeText(c):'')+'</small></span><b class="'+(n>0?'income':'')+'">'+(n>0?'+':'−')+money(Math.abs(n))+'</b></button>'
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
 report.innerHTML='<small>模拟结果 · '+(c?'支付宝':'微信')+' · '+$('mode').value+'</small><h2>'+(n?'识别成功 · ¥ '+money(n):prompt?'需要补记':'已跳过')+'</h2><p>'+(n?'预计分类为「'+cat+'」，未写入账本。':reason+(prompt&&Ledger.prompts()?'。约 4 秒后预览补记小窗，不写入账本。':''))+'</p>'
}
function diagnosis(a,b){
 const [notify,access,events]=JSON.parse(Ledger.diagnostics())
 const status=(enabled,live)=>!enabled?'未授权':live?'已连接':'已授权，等待连接'
 $('main').innerHTML=returnLink+'<div class="row"><h2>识别诊断</h2><button class="link" onclick="refresh()">刷新</button></div>'+
 '<div class="box"><div class="row">通知监听<b>'+status(a,notify)+'</b></div><br><div class="row">付款页识别<b>'+status(b,access)+'</b></div><p>若一直等待连接，请在系统设置中重新开启对应服务。</p></div>'+
 '<div class="box"><h3>漏记补录</h3><p>仅检查近 24 小时仍在通知栏的支付宝交易提醒。核对后再补记。</p><button class="link" onclick="checkPending()">检查支付宝通知 ›</button><div id="pending"></div></div>'+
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
   return '<div class="row"><div><b>¥ '+money(n)+' · '+escapeText(c)+'</b><br><small>'+day(d)+' '+time(d)+'</small></div><button class="link" onclick="recoverBill('+stamp+','+n+')">补记</button></div>'
 }).join(''):'<p>未找到待补记的交易提醒。已清除的通知请手动补记。</p>'
}
function recoverBill(stamp,n){
 const result=Ledger.pending(stamp,n)
 if(result!=='已补记'){$('pending').textContent=result;return}
 const d=new Date(stamp)
 month=new Date(d.getFullYear(),d.getMonth(),1)
 done(result)
}
