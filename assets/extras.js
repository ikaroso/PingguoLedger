function budgetCard(out){
 const key=day(month).slice(0,7),max=Ledger.budget(key)
 const ratio=max?out/max:0
 const color=ratio>=1?'#ed7155':ratio>=.8?'#e8a63b':'#48b6a0'
 const level=Math.min(1,ratio)
 const percent=ratio>9.99?'999%+':Math.floor(100*ratio)+'%'
 const state=!max?'设置每月限额':ratio>1?'已超出 ¥ '+fmtMoney(out-max):ratio===1?'已达到限额':'还可用 ¥ '+fmtMoney(max-out)
 const y=100-level*100
 const wave='<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(0 '+y+')"><path fill="'+color+'" opacity=".42" d="M-100 0 q25 -12 50 0t50 0t50 0t50 0t50 0t50 0v110h-300Z"/><path class="wave" fill="'+color+'" opacity=".72" d="M-100 3 q25 11 50 0t50 0t50 0t50 0t50 0t50 0v110h-300Z"/></g></svg>'
 return '<button class="gauge box" onclick="budgetDialog()"><div class="tank" style="border-color:'+color+'">'+wave+'<b>'+(max?percent:'＋')+'</b></div><div class="gaugeText"><small>'+(max?monthLabel()+'限额 ¥ '+fmtMoney(max):'每月预算')+'</small><h3 class="'+(ratio>=1?'state-over':ratio>=.8?'state-warn':'state-ok')+'">'+state+'</h3></div>'+chev('右')+'</button>'
}
function budgetDialog(){
 const key=day(month).slice(0,7),max=Ledger.budget(key)
 $('form').innerHTML='<div class="row"><h3>设置支出限额</h3><button onclick="back()">取消</button></div>'+
   '<div class="amount">¥<input id="cap" inputmode="decimal" maxlength="10" placeholder="输入限额"></div>'+
   '<label>适用范围<select id="scope"><option>每月默认限额</option><option>仅 '+key+'</option></select></label>'+
   '<p>水位按当月已入账支出计算。达到 80% 变为橙色，达到限额变为红色。单月设置优先。</p>'+
   '<p id="err"></p><div class="row"><button class="danger" onclick="applyCap(true)">取消限额</button><button class="primary" onclick="applyCap(false)">保存限额</button></div>'
 if(max)$('cap').value=money(max)
 $('sheet').showModal();$('cap').focus()
}
function applyCap(clear){
 const raw=$('cap').value.trim()
 if(!clear&&(!/^\d{1,7}(\.\d{1,2})?$/.test(raw)||Number(raw)<=0)){
   $('err').textContent='请输入正数，最多两位小数';return
 }
 Ledger.setBudget(day(month).slice(0,7),clear?0:Math.round(Number(raw)*100),$('scope').selectedIndex===0)
 back();refresh();toast(clear?'已取消限额':'已保存限额')
}
function surprise(){
 if($('sheet').open)return
 $('form').innerHTML='<div class="comic"><img src="surprise.webp" alt="小狗举着米饭，骑在长翅膀的鱼背上飞过小屋"><strong>曼波～</strong><button onclick="back()" aria-label="关闭">×</button></div><div class="row"><button class="link more" onclick="Ledger.play()">再听一次</button><button class="link more" onclick="back();Ledger.pickSound()">更换声音</button>'+(Ledger.hasSound()?'<button class="link more" onclick="Ledger.restoreSound();this.remove()">恢复默认</button>':'')+'</div>'
 $('sheet').classList.add('secret')
 $('sheet').addEventListener('close',()=>{$('sheet').classList.remove('secret');Ledger.silence()},{once:true})
 $('sheet').dataset.dismiss='backdrop'
 $('sheet').showModal()
 Ledger.play()
}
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
 return '<section class="box"><div class="row dailyHead"><h3>每日支出走势</h3><small>峰值 '+m+'月'+(peakIdx+1)+'日 · ¥ '+fmtMoney(peak)+'</small></div><div class="dailyBars">'+bars+'</div><div class="dailyAxis"><span>'+m+'月1日</span><span>15日</span><span>'+totalDays+'日</span></div></section>'
}
function statsPanel(cats,counts,out,rows){
 const sorted=Object.entries(cats).sort((a,b)=>b[1]-a[1])
 const r=48,circ=2*Math.PI*r,gap=sorted.length>1?2.6:0
 let offset=0
 const rings=sorted.map(([c,n])=>{
   const seg=circ*n/out,dash=Math.max(1.5,seg-gap),tone=catColor(c)
   const circle='<circle cx="70" cy="70" r="'+r+'" fill="none" stroke="'+tone+'" stroke-width="18" stroke-dasharray="'+dash.toFixed(2)+' '+circ.toFixed(2)+'" stroke-dashoffset="'+(-offset).toFixed(2)+'" transform="rotate(-90 70 70)"/>'
   offset+=seg
   return circle
 }).join('')
 const top=sorted.slice(0,5).map(([c,n])=>'<div class="legendRow"><i class="swatch" style="background:'+catColor(c)+'"></i><span>'+escapeText(c)+'</span><b>¥ '+fmtMoney(n)+'</b></div>').join('')
 const bars=sorted.map(([c,n])=>{
   const tone=catColor(c),cnt=counts[c]||0
   return '<div class="row"><h3 class="catTitle"><i class="swatch" style="background:'+tone+'"></i>'+escapeText(c)+' <small>'+cnt+'笔 · '+(100*n/out).toFixed(1)+'%</small></h3><b>¥ '+fmtMoney(n)+'</b></div><div class="bar"><div style="width:'+100*n/out+'%;--bar:'+tone+'"></div></div>'
 }).join('')
 return '<section class="box donutBox"><div class="donut"><svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="'+r+'" fill="none" stroke="var(--surface-soft)" stroke-width="18"/>'+rings+'</svg><div class="donutCenter"><small>支出合计</small><b>¥'+fmtMoney(out)+'</b></div></div><div class="legend">'+top+'</div></section>'+dailyTrend(rows)+'<div class="box">'+bars+'</div>'
}
const APP_FALLBACK=['1.8.0',29,'cn.pingguo.ledger']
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
 return '<section class="box" id="exportBox"><div class="row"><h3>导出账本（CSV）</h3><span class="pill neutral">'+(total?'共 '+total+' 笔':'暂无记录')+'</span></div>'+
   '<p>将全部已入账收支导出为 UTF-8 CSV 完整账单（含日期、时间、收支类型、金额、分类、渠道、备注与记录时间），兼容 Excel / WPS。</p>'+
   '<button class="primary wide" id="exportCsv" onclick="exportLedger()">'+icon('导出')+'导出完整 CSV</button></section>'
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
 $('sheet').dataset.dismiss='backdrop'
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
