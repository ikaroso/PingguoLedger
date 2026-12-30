const $=id=>document.getElementById(id),pad=x=>String(x).padStart(2,'0'),money=n=>(n/100).toFixed(2)
const day=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),time=d=>pad(d.getHours())+':'+pad(d.getMinutes())
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const paths={
 待确认:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0 -20M12 6v6l4 2',
 账本:'M4 19V5Q4 3 6 3H20V21H6Q4 21 4 19T6 17H20 M9 8H15M9 12H12',
 统计:'M4 20V12H8V20Z M10 20V4H14V20Z M16 20V8H20V20Z',
 设置:'M12 3L20 6V12Q20 17 12 21Q4 17 4 12V6Z M9 12L11 14L16 9',
 调节:'M3 6H6M12 6H21M3 17H12M18 17H21M6 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M12 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
 关于:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0 -20M12 16v-4M12 8v.01',
 餐饮:'M4 3V9Q7 13 10 9V3 M7 3V21 M18 21V3Q13 5 14 14H18',
 交通:'M3 17V10L6 5H18L21 10V17Z M3 10H21M6 14H8M16 14H18M6 18V20M18 18V20',
 购物:'M4 8H20L21 21H3Z M8 10V6A4 4 0 0 1 16 6V10',
 居家:'M2 11L12 3L22 11M5 10V21H10V15H14V21H19V10',
 娱乐:'M9 17V5L20 3V15M9 17a3 3 0 1 1 -3 -3H9M20 15a3 3 0 1 1 -3 -3H20',
 医疗:'M9 3H15V9H21V15H15V21H9V15H3V9H9Z',
 学习:'M3 4Q8 3 12 6Q16 3 21 4V19Q16 18 12 21Q8 18 3 19ZM12 6V21',
 其他:'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z',
 工资:'M4 7H20V20H4ZM9 7V4H15V7M4 12H20M12 11V14',
 奖金:'M3 9H21V13H3ZM5 13V21H19V13M12 21V9C1 9 8 -2 12 9C16 -2 23 9 12 9',
 兼职:'M3 4H21V17H3ZM8 21H16M12 17V21'}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k.split('·')[0]]+'"/></svg>'
const art='<svg class="art" viewBox="0 0 340 220" preserveAspectRatio="none"><defs><linearGradient id="h"><stop stop-color="#115647"/><stop offset="1" stop-color="#277664"/></linearGradient></defs><path fill="url(#h)" d="M0 0H340V220H0Z"/><circle cx="277" cy="60" r="25" fill="#ffda92"/><path fill="#75aa86" d="M164 147Q234 109 260 80T340 37V220H164Z"/><path fill="#438971" d="M100 158Q160 153 214 102T340 120V220H100Z"/><path fill="#226755" d="M130 156Q189 131 236 127T340 72V220H130Z"/><path fill="#104f43" d="M0 130Q92 90 183 131T340 115V220H0Z"/><path fill="none" stroke="#e8f1d4" stroke-linecap="round" d="M220 52q5 -1 7 3q1 -5 6 -6M239 34q4 0 6 3q1 -4 5 -4"/></svg>'
const empty='<div class="box empty"><svg viewBox="0 0 110 92"><ellipse cx="54" cy="76" rx="44" ry="7" fill="#e5f1e8"/><g transform="rotate(-9 50 45)"><rect x="26" y="13" width="53" height="65" rx="8" fill="#347762"/><rect x="30" y="11" width="49" height="62" rx="7" fill="#d6f0bc" stroke="#347762" stroke-width="2"/><path stroke="#347762" stroke-width="3" stroke-linecap="round" d="M41 29H66M41 39H56"/></g><circle cx="79" cy="60" r="16" fill="#ffdf96" stroke="#d2a15b" stroke-width="2"/><path stroke="#a27136" stroke-width="2" fill="none" d="M73 52L79 59L85 52M79 59V69M73 60H85M73 64H85"/></svg><h3>这个月还没有记录</h3><p>点下方「记一笔」，记下第一笔收支</p></div>'
let tab=0,month=new Date(),rows=[],timer
month.setDate(1);month.setHours(0,0,0,0)
const shift=n=>new Date(month.getFullYear(),month.getMonth()+n,1)
function move(n){limit=50;month=shift(n);refresh()}
function go(n){limit=50;query='';tab=n;refresh();window.scrollTo(0,0)}
function back(){if($('sheet').open){$('sheet').close();return true}if(tab){go(tab>=3&&tab!==5?2:0);return true}return false}
function refresh(){
 let a=Ledger.enabled(0),b=Ledger.enabled(1)
 $('logo').innerHTML='<button id="secret" aria-label="彩蛋" onclick="surprise()"><img width="36" height="36" style="border-radius:12px" src="coin.webp"></button>苹果小账本'
 $('auto').innerHTML='<i class="dot" style="background:'+(a||b?'#49ad77':'#ecaa5b')+'"></i>'+(a||b?(Ledger.review()?'逐笔确认':'自动记账已开'):'开启自动记账')+icon('设置')
 $('home').innerHTML=icon('账本')+'账本';$('stats').innerHTML=icon('统计')+'统计'
 $('home').className=tab===0?'active':'';$('stats').className=tab===1?'active':''
 $('settings').innerHTML=icon('调节')+'设置'
 $('settings').className=tab>=2&&tab<=4?'active':''
 const waiting=Ledger.inbox()
 if(waiting)$('home').innerHTML+='<span class="pendingBadge" aria-label="'+waiting+' 笔待确认">'+(waiting>99?'99+':waiting)+'</span>'
 if(tab===5)$('home').className='active'
 if(tab===5){pendingList();return}
 if(tab===3){simulation();return}
 if(tab===4){diagnosis(a,b);return}
 if(tab===2){
 const cards=[
   ['通知识别',0,a?'已开启 ›':'去开启 ›','在通知使用权中允许苹果小账本。系统会授予读取全部通知的权限，应用仅处理微信和支付宝的付款提示。请允许这两个应用显示通知详情。'],
   ['悬浮窗权限',2,Ledger.overlay()?'已开启 ›':'去开启 ›','授权后可在微信、支付宝付款完成时跨应用弹出确认或补记小窗。未授权或被系统拦截时，仍可回到账本首页处理待确认记录。'],
   ['开机自启动',3,'系统设置 ›','已支持开机及更新后自动恢复通知服务。在小米、华为等机型上，建议同时在系统自启动管理中允许苹果小账本，避免重启或后台清理后断连。'],
   ['付款成功页识别 · 可选',1,b?'已开启 ›':'去开启 ›','在无障碍的已下载服务中选择苹果小账本。授权后可读取微信和支付宝的界面文字，寻找付款成功页。仅在通知不完整时建议开启。']
 ]
 $('main').innerHTML='<button class="link" onclick="go(0)">‹ 返回账本</button><h2>自动记账</h2>'+
 cards.map(([t,i,action,desc])=>'<div class="box"><div class="row"><h3>'+t+'</h3><button class="link" onclick="Ledger.settings('+i+')">'+action+'</button></div><p>'+desc+'</p></div>').join('')+
 paymentOptions()+
 '<div class="tools"><button onclick="go(3)">模拟付款测试 ›</button><button onclick="go(4)">识别诊断 ›</button></div>'+
 '<div class="box"><h3>识别范围</h3><p>仅记录能明确识别金额的人民币支出。隐藏金额、红包、转账、退款等请手动记录。相同渠道、金额在 60 秒内会合并，连续付款请核对。</p><h3>完全离线</h3><p>不保存通知和页面原文。账本只存本机，卸载会清空。可随时在系统设置撤销授权。</p></div>'+
 exportCard()+
 aboutCard();return}
 rows=JSON.parse(Ledger.rows(+month,+shift(1)))
 let out=0,inc=0,cats={}
 for(let r of rows){
 let [,n,c,,,t]=r
 if(n>0)inc+=n;else{const parent=c.split('·')[0];out-=n;cats[parent]=(cats[parent]||0)-n}

 }
 let options=''
 for(let i=-24;i<=12;i++){let d=shift(i);options+='<option value="'+i+'" '+(i===0?'selected':'')+'>'+d.getFullYear()+'年 '+(d.getMonth()+1)+'月</option>'}
 let html='<section class="card">'+art+'<div class="month"><button onclick="move(-1)">‹</button><select onchange="move(+this.value)">'+options+'</select><button onclick="move(1)">›</button></div><small>本月支出</small><div class="total"><span>¥</span>'+money(out)+'</div><div class="split"><div><small>收入</small><b>¥ '+money(inc)+'</b></div><div><small>结余</small><b>¥ '+money(inc-out)+'</b></div></div></section>'
 if(tab===1){
 html+='<h2>支出分类</h2>'
 if(!out)html+='<div class="box">本月暂无支出</div>'
 else html+='<div class="box">'+Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([c,n])=>'<div class="row"><h3>'+escapeText(c)+'　<small>'+(100*n/out).toFixed(1)+'%</small></h3><b>¥ '+money(n)+'</b></div><div class="bar"><div style="width:'+100*n/out+'%"></div></div>').join('')+'</div>'
 }else{
 if(waiting)html+='<button class="pendingBanner" onclick="go(5)"><i>'+icon('待确认')+'</i><span><b>'+waiting+' 笔付款待确认</b><small>暂未计入支出</small></span><em>去确认 ›</em></button>'
 html+=budgetCard(out)
 html+='<div class="row"><h2>收支明细</h2><small id="count"></small></div>'
 if(rows.length)html+='<input type="search" id="search" placeholder="搜索备注、分类、渠道或金额" maxlength="80" oninput="filterRows(this.value)">'
 html+='<div id="results"></div>'
 }
 $('main').innerHTML=html
 if(!tab){if($('search'))$('search').value=query;renderRows()}
}
let current,sign,category,locked,autoAmount
function edit(id){
 current=rows.find(r=>r[0]===id)
 let now=new Date(),d=current?new Date(current[5]):day(now).slice(0,7)===day(month).slice(0,7)?now:new Date(+month+43200000)
 $('form').innerHTML='<div class="row"><div class="tabs"><button id="minus" onclick="choose(-1)">支出</button><button id="plus" onclick="choose(1)">收入</button></div><button onclick="back()">取消</button></div><div class="amount">¥<input inputmode="decimal" id="value" maxlength="10" placeholder="0.00"></div><label>备注<input maxlength="80" id="note" placeholder="商家或一句话，如 200 山姆"></label><div id="suggestion" class="row"></div><div class="grid" id="cats"></div><label>时间<input type="datetime-local" id="stamp"></label><p id="err"></p><div class="row">'+(id?'<button class="danger" id="delete" onclick="removeBill()">删除</button>':'')+'<button class="primary" onclick="save()">保存</button></div>'
 $('stamp').value=day(d)+'T'+time(d)
 if(current){$('value').value=money(Math.abs(current[1]));$('note').value=current[3]}
 autoAmount=false
 $('value').oninput=()=>{autoAmount=false}
 $('note').oninput=()=>infer(true)
 $('stamp').oninput=()=>infer(false)
 choose(current?Math.sign(current[1]):-1,current&&current[2])
 $('sheet').showModal();$('value').focus()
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
function infer(fill){
 const parsed=quickNote(),value=$('value')
 if(fill&&(!value.value||autoAmount)){
   value.value=parsed.amount||''
   autoAmount=!!parsed.amount
 }
 const memo=autoAmount?parsed.memo:$('note').value.trim()
 const hour=new Date($('stamp').value).getHours()
 const guess=memo?Ledger.suggest(memo,Number.isFinite(hour)?hour:-1,sign>0):'其他'
 if(!locked)category=guess
 const parent=category.split('·')[0]
 for(const node of $('cats').children)node.className=node.textContent===parent?'active':''
 $('suggestion').innerHTML='<small>'+(locked?'已选 · '+escapeText(category):memo&&guess!=='其他'?'自动分类 · '+escapeText(category):'根据备注自动分类，也可以点选')+'</small>'+
   (locked?'<button class="link" onclick="locked=false;infer(false)">恢复自动</button>':'')
}
function choose(s,c){
 sign=s
 locked=!!c
 category=c||'其他'
 const list=s<0?['餐饮','交通','购物','居家','娱乐','医疗','学习','其他']:['工资','奖金','兼职','其他']
 $('minus').className=s<0?'active':'';$('plus').className=s>0?'active':''
 $('cats').innerHTML=list.map(k=>'<button onclick="choose(sign,this.textContent)">'+icon(k)+k+'</button>').join('')
 infer(false)
}
function done(msg,cents,memo){
 back();go(0)
 const detail=(cents<0?'−':'+')+'¥'+money(Math.abs(cents))+' · '+memo
 toast(msg+'\n'+detail,3200)
}
function toast(msg,duration=1500){
 clearTimeout(timer);$('toast').textContent=msg;$('toast').style.display='block'
 timer=setTimeout(()=>$('toast').style.display='none',duration)
}
function removeBill(){
 if($('delete').textContent==='删除'){$('delete').textContent='确认删除';return}
 if(Ledger.remove(current[0])){
   back();refresh();toast('已删除')
 }else $('err').textContent='删除失败，请刷新后重试'
}
function confirmRemoval(id){
 const row=rows.find(r=>r[0]===id)
 if(!row||$('sheet').open)return
 current=row
 const [,n,c,note,src,t]=row,d=new Date(t)
 $('form').innerHTML='<section class="removal"><h3>删除这笔'+(n<0?'支出':'收入')+'？</h3>'+
   '<b>¥ '+money(Math.abs(n))+'</b><div>'+escapeText(c)+(note?' · '+escapeText(note):'')+'</div>'+
   '<p>'+day(d)+' '+time(d)+' · '+src+'<br>删除后无法恢复。</p><p id="err"></p>'+
   '<div class="row"><button id="keep" autofocus onclick="back()">取消</button>'+
   '<button id="delete" onclick="removeBill()">确认删除</button></div></section>'
 $('sheet').showModal()
}
let press=null,blockClick=false
function cancelPress(){
 if(press)clearTimeout(press.timer)
 press=null
}
document.addEventListener('pointerdown',e=>{
 cancelPress()
 blockClick=false
 const bill=e.target.closest('.bill[data-id]')
 if(!bill||!e.isPrimary||e.button!==0)return
 bill.setPointerCapture(e.pointerId)
 press={id:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
   if(bill.isConnected&&!document.hidden){
     blockClick=true
     confirmRemoval(Number(bill.dataset.id))
   }
   cancelPress()
 },550)}
})
document.addEventListener('pointermove',e=>{
 if(press&&press.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10){
   blockClick=true
   cancelPress()
 }
})
for(const name of ['pointerup','pointercancel','scroll','visibilitychange'])document.addEventListener(name,cancelPress,true)
window.addEventListener('blur',cancelPress)
document.addEventListener('contextmenu',e=>{if(e.target.closest('.bill'))e.preventDefault()})
document.addEventListener('click',e=>{
 if(blockClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();blockClick=false}
},true)
function save(){
 let val=$('value').value.trim(),t=new Date($('stamp').value)
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(val)||Number(val)<=0){$('err').textContent='请输入大于 0 的金额，最多两位小数';return}
 if(!isFinite(+t)||t.getFullYear()<1970||t.getFullYear()>9999){$('err').textContent='请检查日期和时间';return}
 const cents=sign*Math.round(Number(val)*100),memo=autoAmount?quickNote().memo:$('note').value.trim()
 if(Ledger.save(current?current[0]:0,cents,category,memo,+t)){
 month=new Date(t.getFullYear(),t.getMonth(),1);done(current?'修改成功':'记账成功',cents,memo||category)
 }else $('err').textContent='保存失败，请检查存储空间'
}
refresh()

