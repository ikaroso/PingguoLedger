// Experimental Offline Analytics Lab (统计 -> 实验统计)
let labLatteCap=3000,labMemoScope='month',labMerchantKey='',labSankeyPick='',labPosterScope='month',labPosterMask=false
let labCache={}

function normMemo(s){
 return String(s||'').normalize('NFKC').trim().replace(/\s+/g,' ')
   .replace(/^[·,，.。!！#\-_—/()（）]+|[·,，.。!！#\-_—/()（）]+$/g,'').toLowerCase()
}
function monthKeyOf(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)}
function aggregateMemos(list,signFilter=-1){
 const map=new Map()
 for(const r of list){
   const [,n,c,note,,t]=r
   if(!n||(signFilter<0&&n>0)||(signFilter>0&&n<0))continue
   const raw=String(note||'').trim(),key=normMemo(raw)
   if(!key)continue
   let st=map.get(key)
   if(!st){st={key,count:0,total:0,last:0,items:[],labels:new Map(),cats:new Map()};map.set(key,st)}
   st.count++;st.total+=Math.abs(n);if(t>st.last)st.last=t;st.items.push(r)
   const lm=st.labels.get(raw)||{c:0,t:0};lm.c++;if(t>lm.t)lm.t=t;st.labels.set(raw,lm)
   const cm=st.cats.get(c)||{c:0,t:0};cm.c++;if(t>cm.t)cm.t=t;st.cats.set(c,cm)
 }
 const out=[]
 for(const st of map.values()){
   let bestL='',bl=-1,bls=-1
   for(const [k,v] of st.labels)if(v.c>bl||(v.c===bl&&v.t>bls)){bl=v.c;bls=v.t;bestL=k}
   let bestC='其他',bc=-1,bcs=-1
   for(const [k,v] of st.cats)if(v.c>bc||(v.c===bc&&v.t>bcs)){bc=v.c;bcs=v.t;bestC=k}
   st.label=bestL;st.topCat=bestC;st.avg=Math.round(st.total/st.count)
   out.push(st)
 }
 return out
}
function loadLab(rev){
 const curKey=monthKeyOf(month),year=month.getFullYear()
 const zone=new Date().getTimezoneOffset()
 const needYear=labMemoScope==='year'||labPosterScope==='year'
 if(rev&&labCache.zone===zone&&labCache.curKey===curKey&&labCache.year===year&&labCache.rev===rev){
   if(needYear)ensureYear()
   return labCache
 }
 const y0=+new Date(year,0,1),y1=+new Date(year+1,0,1),start=+shift(-5),end=+shift(1)
 const all=JSON.parse(Ledger.rows(needYear?Math.min(y0,start):start,needYear?y1:end))
 const rows6=needYear?all.filter(r=>r[5]>=start&&r[5]<end):all
 labCache={zone,curKey,year,rev,y0,y1,rows6,monthRows:rows6.filter(r=>r[5]>=+month),
   rowsYear:needYear?all.filter(r=>r[5]>=y0):null,byId:new Map(all.map(r=>[r[0],r]))}
 return labCache
}
function ensureYear(){
 if(labCache.rowsYear)return
 const {y0,y1,byId}=labCache
 labCache.rowsYear=JSON.parse(Ledger.rows(y0,y1))
 for(const r of labCache.rowsYear)byId.set(r[0],r)
}
function updateLabCard(id){
 const {monthRows,rows6,rowsYear,out,inc,year}=labCache
 const render={...funCards,
   sankey:()=>labSankeyCard(monthRows,out,inc),
   latte:()=>labBigLatteCard(monthRows,out),
   merchants:()=>labMerchantCard(monthRows,rows6,rowsYear),
   poster:()=>labPosterCard(monthRows,rowsYear,out,inc,year,month.getMonth())
 }
 $(id).outerHTML=render[id]()
 if(id==='poster'){
   disconnectPoster()
   drawPoster($('posterCanvas'),1)
 }
}
function labPanel(monthRows,out,inc){
 Object.assign(labCache,{out,inc,budget:Ledger.budget(labCache.curKey)})
 if(!labCache.fun)labCache.fun=prepareFun(monthRows,labCache.rows6)
 return '<div class="labBanner box"><div class="row"><span class="catTitle"><i class="ic sm" style="--ic-bg:#8b6fc722;--ic-fg:#8b6fc7">'+icon('实验')+'</i><span><b>实验性统计功能</b><small>全部纯本地离线运算 · 点击图表与条目可下钻查看</small></span></span><span class="pill labTag">LAB</span></div>'+labFilters()+'</div><div id="labBody">'+labBody()+'</div>'
}
function labBody(){
 let html=''
 if(labSection==='all'||labSection==='fun')html+=Object.values(funCards).map(render=>render()).join('')
 if(labSection==='fun')return html
 const {monthRows,out,inc}=labCache
 const now=new Date(),y=month.getFullYear(),m=month.getMonth()
 const curKey=monthKeyOf(month),prevKey=monthKeyOf(shift(-1))
 const totalDays=new Date(y,m+1,0).getDate()
 const nextStart=+shift(1)
 const mode=isThisMonth()?'cur':nextStart<=+now?'past':'future'
 const elapsed=mode==='cur'?now.getDate():mode==='past'?totalDays:0
 const remaining=Math.max(0,totalDays-elapsed)

 const {rows6,rowsYear}=labCache

 // Build 6-month buckets
 const buckets=[]
 const bMap=new Map()
 for(let i=-5;i<=0;i++){
   const d=shift(i),k=monthKeyOf(d)
   const b={key:k,label:(d.getMonth()+1)+'月',out:0,inc:0,cats:Object.create(null)}
   buckets.push(b);bMap.set(k,b)
 }
 const partial=mode==='cur'&&elapsed<totalDays
 const period=new Map([curKey,prevKey].map(k=>[k,{out:0,inc:0,cats:Object.create(null)}]))
 const prevDaily=new Array(new Date(y,m,0).getDate()).fill(0)
 for(const r of rows6){
   const [,n,c,,,t]=r,d=new Date(t),k=monthKeyOf(d),b=bMap.get(k)
   if(!b)continue
   if(partial&&period.has(k)&&d.getDate()<=elapsed){
     const sum=period.get(k),parent=c.split('·')[0]
     if(n>0)sum.inc+=n
     if(n<0){sum.out-=n;sum.cats[parent]=(sum.cats[parent]||0)-n}
   }
   if(n>0)b.inc+=n
   else if(n<0){
     const spent=-n,p=c.split('·')[0]
     b.out+=spent;b.cats[p]=(b.cats[p]||0)+spent
     if(k===prevKey){const di=d.getDate()-1;if(di>=0&&di<prevDaily.length)prevDaily[di]+=spent}
   }
 }
 const curB=bMap.get(curKey)||{out:0,inc:0,cats:Object.create(null)},prevB=bMap.get(prevKey)||{out:0,inc:0,cats:Object.create(null)}

 if(labSection!=='tools')html+=
   labBurndownCard(monthRows,out,prevDaily,totalDays,elapsed,remaining,mode)+
   (partial?labTrendCard(buckets,period.get(curKey),period.get(prevKey),elapsed):labTrendCard(buckets,curB,prevB,0))+
   labSankeyCard(monthRows,out,inc)+
   labBigLatteCard(monthRows,out)+
   labLifestyleCard(monthRows,out,y,m,elapsed)
 if(labSection!=='flow')html+=
   labMerchantCard(monthRows,rows6,rowsYear)+
   labRadarCard(rows6,monthRows,buckets,curKey,prevKey)+
   labPosterCard(monthRows,rowsYear,out,inc,y,m)
 return html
}

// 1. Budget Burn-down & Month-End Forecast
function labBurndownCard(monthRows,out,prevDaily,totalDays,elapsed,remaining,mode){
 const maxBudget=labCache.budget
 const daily=new Array(totalDays).fill(0)
 for(const [,n,,,,t] of monthRows){
   if(n<0){const di=new Date(t).getDate()-1;if(di>=0&&di<totalDays)daily[di]-=n}
 }
 const cum=[],prevCum=[]
 let run=0
 for(let i=0;i<totalDays;i++){run+=daily[i];cum.push(run)}
 let prun=0
 for(let i=0;i<totalDays;i++){prun+=prevDaily[i]||0;prevCum.push(prun)}
 const actualSoFar=elapsed>0?cum[elapsed-1]:0
 const forecastOut=mode==='cur'&&elapsed>0?Math.max(out,Math.round(actualSoFar/elapsed*totalDays)):out
 const prevTotal=prun,prevLabel=prevDaily.length>totalDays?'上月前 '+totalDays+' 天':'上月'
 const refMax=maxBudget>0?maxBudget:prevTotal
 const yMax=Math.max(100,refMax,forecastOut,out)*1.12
 const xAt=i=>totalDays>1?36+(i/(totalDays-1))*270:171
 const yAt=v=>116-(v/yMax)*98

 const refPts=maxBudget>0
   ?'36,'+yAt(maxBudget/totalDays).toFixed(1)+' 306,'+yAt(maxBudget).toFixed(1)
   :prevTotal>0?prevCum.map((v,i)=>xAt(i).toFixed(1)+','+yAt(v).toFixed(1)).join(' '):''
 const actLen=mode==='future'?0:elapsed
 const actPts=[]
 for(let i=0;i<actLen;i++)actPts.push(xAt(i).toFixed(1)+','+yAt(cum[i]).toFixed(1))
 const areaPath=actPts.length?'M'+xAt(0).toFixed(1)+',116 L'+actPts.join(' L')+' L'+xAt(actLen-1).toFixed(1)+',116 Z':''
 const linePath=actPts.length?'M'+actPts.join(' L'):''
 const projPath=mode==='cur'&&elapsed>0&&elapsed<totalDays
   ?'M'+xAt(elapsed-1).toFixed(1)+','+yAt(actualSoFar).toFixed(1)+' L306,'+yAt(forecastOut).toFixed(1):''
 const over=maxBudget>0&&forecastOut>maxBudget
 const strokeCol=over?'#e26e4e':'var(--green)'
 const tickFmt=v=>v>=1000000?(v/1000000).toFixed(1)+'万':v>=100000?(v/100000).toFixed(1).replace(/\.0$/,'')+'k':Math.round(v/100)

 let kpi1,kpi2,kpi3
 if(mode==='future'){
   kpi1=['当月状态','未开始','预记 ¥ '+fmtMoney(out)]
   kpi2=['预算限额',maxBudget?'¥ '+fmtMoney(maxBudget):'未设置',maxBudget?'按月限额':'点首页水位可设']
   kpi3=['当月天数',totalDays+' 天','待开启']
 }else if(mode==='cur'){
   kpi1=['预计月底支出','¥ '+fmtMoney(forecastOut),elapsed<=3?'月初样本少，仅供参考':'已过 '+elapsed+'/'+totalDays+' 天']
   if(maxBudget>0){
     const diff=maxBudget-forecastOut
     kpi2=[diff>=0?'预计结余':'预计超支',(diff>=0?'':'−')+'¥ '+fmtMoney(Math.abs(diff)),'限额 ¥ '+fmtMoney(maxBudget),diff>=0?'state-ok':'state-over']
     const remBudget=maxBudget-out
     kpi3=remBudget===0?['剩余额度','预算已用尽','已达限额','state-warn']:remBudget<0?['剩余额度','已超限额','超出 ¥ '+fmtMoney(-remBudget),'state-over']:
       remaining>0?['剩余日均可用','¥ '+fmtMoney(Math.floor(remBudget/remaining)),'剩余 '+remaining+' 天','state-ok']:
       ['今日可用余额','¥ '+fmtMoney(remBudget),'本月最后一天','state-ok']
   }else{
     const diff=forecastOut-prevTotal
     kpi2=['对比上月预估',prevTotal?(diff>=0?'+':'−')+'¥ '+fmtMoney(Math.abs(diff)):'无上月数据',prevTotal?prevLabel+' ¥ '+fmtMoney(prevTotal):'下月可对比']
     kpi3=['当前日均消费','¥ '+fmtMoney(Math.round(actualSoFar/elapsed)),'剩余 '+remaining+' 天']
   }
 }else{
   kpi1=[monthLabel()+'实际支出','¥ '+fmtMoney(out),'共 '+totalDays+' 天']
   if(maxBudget>0){
     const diff=maxBudget-out
     kpi2=[diff>=0?'预算结余':'超出预算','¥ '+fmtMoney(Math.abs(diff)),'限额 ¥ '+fmtMoney(maxBudget),diff>=0?'state-ok':'state-over']
   }else{
     const diff=out-prevTotal
     kpi2=['对比上月',prevTotal?(diff>=0?'+':'−')+'¥ '+fmtMoney(Math.abs(diff)):'无上月数据',prevTotal?prevLabel+' ¥ '+fmtMoney(prevTotal):'—']
   }
   kpi3=['当月日均','¥ '+fmtMoney(Math.round(out/totalDays)),'已完成周期']
 }
 const kpiHtml=[kpi1,kpi2,kpi3].map(([t,v,s,cls])=>'<div class="labKpi"><small>'+t+'</small><b class="'+(cls||'')+'">'+v+'</b><small>'+s+'</small></div>').join('')

 return '<section class="box labCard"><div class="row"><h3>预算燃尽与月底预测</h3><span class="pill '+(over?'warn':'ok')+'">'+(maxBudget?(mode==='past'?(over?'已超预算':'预算内'):mode==='future'?'未开始':over?'节奏偏快':'节奏可控'):prevTotal?'对比上月曲线':'未设预算')+'</span></div>'+
   '<svg class="labSvg" viewBox="0 0 320 140" aria-hidden="true">'+
   '<line x1="36" y1="18" x2="306" y2="18" stroke="var(--line-soft)" stroke-dasharray="3 3"/>'+
   '<line x1="36" y1="67" x2="306" y2="67" stroke="var(--line-soft)" stroke-dasharray="3 3"/>'+
   '<line x1="36" y1="116" x2="306" y2="116" stroke="var(--line)"/>'+
   '<text x="30" y="22" text-anchor="end" class="labAxis">¥'+tickFmt(yMax)+'</text>'+
   '<text x="30" y="71" text-anchor="end" class="labAxis">¥'+tickFmt(yMax/2)+'</text>'+
   '<text x="30" y="120" text-anchor="end" class="labAxis">0</text>'+
   (refPts?'<polyline fill="none" stroke="var(--sub)" stroke-width="1.5" stroke-dasharray="4 4" opacity=".68" points="'+refPts+'"/>':'')+
   (areaPath?'<path d="'+areaPath+'" fill="'+strokeCol+'" opacity=".12"/>':'')+
   (linePath?'<path d="'+linePath+'" fill="none" stroke="'+strokeCol+'" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>':'')+
   (projPath?'<path d="'+projPath+'" fill="none" stroke="'+strokeCol+'" stroke-width="2" stroke-dasharray="4 4" opacity=".72"/>':'')+
   (actLen?'<circle cx="'+xAt(actLen-1).toFixed(1)+'" cy="'+yAt(cum[actLen-1]).toFixed(1)+'" r="4" fill="'+strokeCol+'" stroke="var(--surface)" stroke-width="1.8"/>':'')+
   '<text x="36" y="133" class="labAxis">1日</text><text x="171" y="133" text-anchor="middle" class="labAxis">15日</text><text x="306" y="133" text-anchor="end" class="labAxis">'+totalDays+'日</text>'+
   '</svg>'+
   '<div class="labLegend"><span><i style="background:'+strokeCol+'"></i>实际累计</span>'+(projPath?'<span><i class="dash" style="border-color:'+strokeCol+'"></i>月底预测</span>':'')+(refPts?'<span><i class="dash" style="border-color:var(--sub)"></i>'+(maxBudget?'匀速预算线':prevLabel+'累计')+'</span>':'')+'</div>'+
   '<div class="labKpiRow">'+kpiHtml+'</div></section>'
}

// 2. 6-Month Cashflow Trend, Savings Rate & Category MoM
function labTrendCard(buckets,curB,prevB,elapsed){
 const maxBar=Math.max(100,...buckets.map(b=>Math.max(b.out,b.inc)))
 const complete=buckets.filter(b=>b.key<monthKeyOf(new Date())&&b.out>0)
 const activeOut=complete.length?complete:[curB]
 const avgOut=activeOut.length?Math.round(activeOut.reduce((s,b)=>s+b.out,0)/activeOut.length):0
 const avgY=112-(avgOut/maxBar)*90
 const bars=buckets.map((b,i)=>{
   const cx=36+i*48+20
   const hOut=b.out?Math.max(4,Math.round(b.out/maxBar*90)):0
   const hInc=b.inc?Math.max(4,Math.round(b.inc/maxBar*90)):0
   const isCur=i===buckets.length-1
   return (hInc?'<rect x="'+(cx-13)+'" y="'+(112-hInc)+'" width="11" height="'+hInc+'" rx="3.5" fill="#46b68c" opacity="'+(isCur?'0.95':'0.48')+'"/>':'')+
     (hOut?'<rect x="'+(cx+1)+'" y="'+(112-hOut)+'" width="11" height="'+hOut+'" rx="3.5" fill="'+(isCur?'#e26e4e':'#135e4d')+'" opacity="'+(isCur?'0.95':'0.68')+'"/>':'')+
     '<text x="'+cx+'" y="128" text-anchor="middle" class="labAxis'+(isCur?' bold':'')+'">'+b.label+'</text>'
 }).join('')

 // Only comparisons use partial periods. Balance follows the monthly card.
 const full=buckets[buckets.length-1],balance=full.inc-full.out
 const saveRate=full.inc>0?(balance/full.inc*100).toFixed(1)+'%':'未记收入'
 const rateClass=full.inc>0?(balance<0?'state-over':'state-ok'):''
 const momDelta=curB.out-prevB.out
 const momText=prevB.out>0?(momDelta>=0?'+':'')+(momDelta/prevB.out*100).toFixed(1)+'%':curB.out>0?'新增支出':'持平'
 const allCats=new Set([...Object.keys(curB.cats),...Object.keys(prevB.cats)])
 const movers=[...allCats].map(c=>{
   const cur=curB.cats[c]||0,prev=prevB.cats[c]||0,diff=cur-prev
   return {c,cur,prev,diff}
 }).filter(x=>x.diff!==0).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff)).slice(0,5)

 const moverHtml=movers.length
   ?'<div class="labSubTitle">分类环比变化（对比上月'+(elapsed?'同期':'')+'）</div><div class="labMoverList">'+movers.map(x=>{
     const up=x.diff>0,pct=x.prev>0?(up?'+':'')+(x.diff/x.prev*100).toFixed(0)+'%':'新增'
     return '<div class="row labMover"><span class="catTitle"><i class="swatch" style="background:'+catColor(x.c)+'"></i>'+escapeText(x.c)+' <small>¥'+fmtMoney(x.cur)+'</small></span><span class="pill '+(up?'err':'ok')+'">'+(up?'↑ +':'↓ −')+'¥'+fmtMoney(Math.abs(x.diff))+' ('+pct+')</span></div>'
   }).join('')+'</div>'
   :'<small class="labMuted">对比上月暂无分类变动</small>'

 return '<section class="box labCard"><div class="row"><h3>近 6 个月趋势与环比</h3><span class="pill neutral">整月储蓄率 '+saveRate+'</span></div>'+
   '<svg class="labSvg" viewBox="0 0 320 136" aria-hidden="true">'+
   '<line x1="22" y1="112" x2="306" y2="112" stroke="var(--line)"/>'+
   (avgOut?'<line x1="22" y1="'+avgY.toFixed(1)+'" x2="306" y2="'+avgY.toFixed(1)+'" stroke="#e5a63e" stroke-width="1.2" stroke-dasharray="4 3" opacity=".85"/>':'')+
   bars+'</svg>'+
   '<div class="labLegend"><span><i style="background:#46b68c"></i>收入</span><span><i style="background:#135e4d"></i>支出（橙色为当前月）</span>'+(avgOut?'<span><i class="dash" style="border-color:#e5a63e"></i>均支 ¥'+fmtMoney(avgOut)+'</span>':'')+'</div>'+
   '<div class="labKpiRow">'+
   '<div class="labKpi"><small>'+(elapsed?'同期环比 · 1–'+elapsed+'日':'整月环比')+'</small><b class="'+(momDelta>0?'state-over':'state-ok')+'">'+momText+'</b><small>'+(momDelta>=0?'多花 ':'少花 ')+'¥'+fmtMoney(Math.abs(momDelta))+'</small></div>'+
   '<div class="labKpi"><small>近'+Math.max(1,activeOut.length)+'月均支</small><b>¥ '+fmtMoney(avgOut)+'</b><small>'+(complete.length?'已完结且有支出':'所选月支出')+'</small></div>'+
   '<div class="labKpi"><small>整月储蓄率</small><b class="'+rateClass+'">'+saveRate+'</b><small>结余 '+signedYuan(balance)+'</small></div>'+
   '</div>'+moverHtml+'</section>'
}

// 3. 3-Column SVG Sankey Cashflow Diagram
function labSankeyCard(monthRows,out,inc){
 const pool=Math.max(out,inc)
 labCache.sankeyNodes=[]
 if(!pool)return '<section id="sankey" class="box labCard"><h3>钱去哪了 · 桑基流向图</h3><small class="labMuted">'+monthLabel()+'暂无收支流水，记账后自动生成资金流向图</small></section>'
 const incMap=Object.create(null),expMap=Object.create(null)
 for(const [,n,c] of monthRows){
   const p=c.split('·')[0]
   if(n>0)incMap[p]=(incMap[p]||0)+n
   else if(n<0)expMap[p]=(expMap[p]||0)-n
 }
 const leftList=Object.entries(incMap).sort((a,b)=>b[1]-a[1]).map(([k,v])=>({id:'L_'+k,side:'L',name:k,val:v,color:catColor(k)}))
 if(out>inc)leftList.push({id:'L_reserve',side:'L',name:'资金缺口/其他来源',val:out-inc,color:'#8a9b95'})
 const expSorted=Object.entries(expMap).sort((a,b)=>b[1]-a[1])
 const rightList=expSorted.slice(0,5).map(([k,v])=>({id:'R_'+k,side:'R',name:k,val:v,color:catColor(k)}))
 if(expSorted.length>5){
   const rest=expSorted.slice(5).reduce((s,x)=>s+x[1],0)
   rightList.push({id:'R_rest',side:'R',name:'其余支出',val:rest,color:'#738781'})
 }
 if(inc>out)rightList.push({id:'R_save',side:'R',name:'本月结余',val:inc-out,color:'#279668'})

 const padT=16,gap=6,baseUsable=178
 function layout(nodes){
   const avail=Math.max(40,baseUsable-gap*Math.max(0,nodes.length-1))
   let y=padT
   const outNodes=nodes.map(n=>{
     const h=Math.max(9,avail*(n.val/pool))
     const item={...n,y,h}
     y+=h+gap
     return item
   })
   return {nodes:outNodes,endY:Math.max(padT+baseUsable,y-gap)}
 }
 const Lr=layout(leftList),Rr=layout(rightList)
 const L=Lr.nodes,R=Rr.nodes
 const H=Math.ceil(Math.max(210,Lr.endY+padT,Rr.endY+padT))
 const midX=154,midW=12,midH=H-padT*2,midY=padT
 const ribbons=[],nodeSvg=[]
 let cyL=midY
 for(const n of L){
   const idx=labCache.sankeyNodes.push(n)-1
   const mh=midH*(n.val/pool),hl=labSankeyPick===n.id?' hl':labSankeyPick?' dim':''
   const x0=24,x1=midX,xm=(x0+x1)/2
   ribbons.push('<path class="skFlow'+hl+'" data-sk="'+escapeAttr(n.id)+'" fill="'+n.color+'" d="M'+x0+' '+n.y.toFixed(1)+' C'+xm+' '+n.y.toFixed(1)+' '+xm+' '+cyL.toFixed(1)+' '+x1+' '+cyL.toFixed(1)+' L'+x1+' '+(cyL+mh).toFixed(1)+' C'+xm+' '+(cyL+mh).toFixed(1)+' '+xm+' '+(n.y+n.h).toFixed(1)+' '+x0+' '+(n.y+n.h).toFixed(1)+' Z" onclick="pickSankey('+idx+')"/>')
   nodeSvg.push('<rect class="skNode'+hl+'" x="12" y="'+n.y.toFixed(1)+'" width="12" height="'+n.h.toFixed(1)+'" rx="4" fill="'+n.color+'" onclick="pickSankey('+idx+')"/>'+
     '<text x="29" y="'+(n.y+n.h/2+4).toFixed(1)+'" class="skLabel">'+escapeText(n.name)+' '+(100*n.val/pool).toFixed(0)+'%</text>')
   cyL+=mh
 }
 let cyR=midY
 for(const n of R){
   const idx=labCache.sankeyNodes.push(n)-1
   const mh=midH*(n.val/pool),hl=labSankeyPick===n.id?' hl':labSankeyPick?' dim':''
   const x0=midX+midW,x1=296,xm=(x0+x1)/2
   ribbons.push('<path class="skFlow'+hl+'" data-sk="'+escapeAttr(n.id)+'" fill="'+n.color+'" d="M'+x0+' '+cyR.toFixed(1)+' C'+xm+' '+cyR.toFixed(1)+' '+xm+' '+n.y.toFixed(1)+' '+x1+' '+n.y.toFixed(1)+' L'+x1+' '+(n.y+n.h).toFixed(1)+' C'+xm+' '+(n.y+n.h).toFixed(1)+' '+xm+' '+(cyR+mh).toFixed(1)+' '+x0+' '+(cyR+mh).toFixed(1)+' Z" onclick="pickSankey('+idx+')"/>')
   nodeSvg.push('<rect class="skNode'+hl+'" x="296" y="'+n.y.toFixed(1)+'" width="12" height="'+n.h.toFixed(1)+'" rx="4" fill="'+n.color+'" onclick="pickSankey('+idx+')"/>'+
     '<text x="291" y="'+(n.y+n.h/2+4).toFixed(1)+'" text-anchor="end" class="skLabel">'+escapeText(n.name)+' '+(100*n.val/pool).toFixed(0)+'%</text>')
   cyR+=mh
 }
 const picked=labCache.sankeyNodes.find(n=>n.id===labSankeyPick)
 const info=picked
   ?'<i class="swatch" style="background:'+picked.color+'"></i><b>'+escapeText(picked.name)+'</b><span>'+(picked.side==='L'?'资金来源':'资金去向')+' · ¥ '+fmtMoney(picked.val)+'（占 '+(100*picked.val/pool).toFixed(1)+'%）</span>'
   :'轻点任意彩色流向查看精确金额与占比（资金池合计 ¥ '+fmtMoney(pool)+'）'

 return '<section id="sankey" class="box labCard"><div class="row"><h3>钱去哪了 · 桑基流向图</h3><small>来源 → 资金池 → 去向</small></div>'+
   '<svg class="labSvg sankeySvg" viewBox="0 0 320 '+H+'">'+ribbons.join('')+
   '<rect x="'+midX+'" y="'+midY+'" width="'+midW+'" height="'+midH+'" rx="5" fill="var(--green)" opacity=".85"/>'+
   nodeSvg.join('')+'</svg>'+
   '<div id="sankeyInfo" class="chartPick">'+info+'</div></section>'
}
function pickSankey(idx){
 const id=labCache.sankeyNodes[idx].id
 haptic(0)
 labSankeyPick=labSankeyPick===id?'':id
 updateLabCard('sankey')
}

// 4. Big-Ticket Top 5 & Latte Factor
function labBigLatteCard(monthRows,out){
 const exps=monthRows.filter(r=>r[1]<0).sort((a,b)=>a[1]-b[1])
 if(!exps.length)return ''
 const top5=exps.slice(0,5)
 const top5Sum=top5.reduce((s,r)=>s-r[1],0)
 const top5Pct=(100*top5Sum/out).toFixed(1)
 const small=exps.filter(r=>-r[1]<=labLatteCap)
 const smallSum=small.reduce((s,r)=>s-r[1],0)
 const smallPct=(100*smallSum/out).toFixed(1)
 const smallCats=Object.create(null)
 for(const [,n,c] of small){const p=c.split('·')[0];smallCats[p]=(smallCats[p]||0)-n}
 const topSmallCat=Object.entries(smallCats).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>k+' ¥'+fmtMoney(v)).join(' · ')

 return '<section id="latte" class="box labCard"><div class="row"><h3>大额 Top 5 集中度</h3><span class="pill warn">占 '+top5Pct+'%</span></div>'+
   '<p>前 '+top5.length+' 笔大额支出合计 <b>¥ '+fmtMoney(top5Sum)+'</b>，占'+monthLabel()+'总支出的 '+top5Pct+'%。</p>'+
   '<div class="labList">'+top5.map(([id,n,c,note,src,t],idx)=>'<button class="heatBill" onclick="edit('+id+')"><span class="catTitle"><em class="rankNum">'+(idx+1)+'</em><i class="swatch" style="background:'+catColor(c)+'"></i><span>'+escapeText(note||c)+' <small>'+shortStamp(t)+' · '+escapeText(src)+'</small></span></span><b>−¥ '+fmtMoney(n)+'</b></button>').join('')+'</div>'+
   '<div class="labDivider"></div>'+
   '<div class="row"><h3>拿铁因子 · 小额高频透视</h3><div class="miniPills">'+[2000,3000,5000].map(v=>'<button class="skyChip'+(labLatteCap===v?' active':'')+'" onclick="setLatteCap('+v+')">≤¥'+(v/100)+'</button>').join('')+'</div></div>'+
   '<div class="labKpiRow">'+
   '<div class="labKpi"><small>小额笔数</small><b>'+small.length+' 笔</b><small>占总笔数 '+(100*small.length/exps.length).toFixed(0)+'%</small></div>'+
   '<div class="labKpi"><small>累计悄悄花掉</small><b class="state-warn">¥ '+fmtMoney(smallSum)+'</b><small>占总支出 '+smallPct+'%</small></div>'+
   '<div class="labKpi"><small>小额笔均</small><b>¥ '+fmtMoney(small.length?Math.round(smallSum/small.length):0)+'</b><small>积少成多</small></div>'+
   '</div>'+(topSmallCat?'<small class="labMuted">主要流向：'+escapeText(topSmallCat)+'</small>':'')+'</section>'
}
function setLatteCap(v){haptic(0);labLatteCap=v;updateLabCard('latte')}

// 5. Lifestyle Breakdown: Dining Subcats, Weekday/Weekend, Channels, Essential vs Discretionary & Engel
function labLifestyleCard(monthRows,out,y,m,elapsed){
 if(!out)return ''
 const dining=Object.create(null),wkSum=new Array(7).fill(0),chMap=Object.create(null)
 let needOut=0,wantOut=0,diningOut=0,foodOut=0,wdOut=0,weOut=0
 for(const [,n,c,,src,t] of monthRows){
   if(n>=0)continue
   const spent=-n,parent=c.split('·')[0],sub=c.includes('·')?c.split('·')[1]:''
   if(parent==='餐饮'){
     diningOut+=spent
     const dk=sub||'常规餐饮'
     dining[dk]=(dining[dk]||0)+spent
   }
   if(parent==='食品')foodOut+=spent
   const isWant=['购物','娱乐','服饰','其他'].includes(parent)||parent==='餐饮'&&['饮品甜点','夜宵'].includes(sub)
   if(isWant)wantOut+=spent;else needOut+=spent
   const wd=(new Date(t).getDay()+6)%7
   wkSum[wd]+=spent
   if(!elapsed||new Date(t).getDate()<=elapsed){if(wd<5)wdOut+=spent;else weOut+=spent}
   const ch=chMap[src]||{sum:0,cnt:0};ch.sum+=spent;ch.cnt++;chMap[src]=ch
 }
 // Exact calendar weekday/weekend count up to elapsed day
 let wdDays=0,weDays=0
 const limDays=elapsed||new Date(y,m+1,0).getDate()
 for(let d=1;d<=limDays;d++){
   const dayOfW=(new Date(y,m,d).getDay()+6)%7
   if(dayOfW<5)wdDays++;else weDays++
 }
 const wdAvg=wdDays?Math.round(wdOut/wdDays):0,weAvg=weDays?Math.round(weOut/weDays):0
 const wkMax=Math.max(1,...wkSum),wkNames=['周一','周二','周三','周四','周五','周六','周日']
 let peakWd=0;for(let i=1;i<7;i++)if(wkSum[i]>wkSum[peakWd])peakWd=i

 const diningHtml=diningOut?'<div class="labSubTitle">餐饮结构下钻（合计 ¥ '+fmtMoney(diningOut)+'）</div>'+
   Object.entries(dining).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<div class="row labTinyRow"><span>'+escapeText(k)+'</span><b>¥ '+fmtMoney(v)+' <small>'+(100*v/diningOut).toFixed(0)+'%</small></b></div><div class="bar thin"><div style="width:'+(100*v/diningOut).toFixed(1)+'%;--bar:#df7f3c"></div></div>').join(''):''

 const chColors={__proto__:null,微信:'#2ca568',支付宝:'#2e82d8',手动:'#8b6fc7'}
 const chList=Object.entries(chMap).sort((a,b)=>b[1].sum-a[1].sum)
 const chBar=chList.map(([k,v])=>'<i style="width:'+(100*v.sum/out).toFixed(1)+'%;background:'+(chColors[k]||'#738781')+'"></i>').join('')
 const chRows=chList.map(([k,v])=>'<div class="row labTinyRow"><span class="catTitle"><i class="swatch" style="background:'+(chColors[k]||'#738781')+'"></i>'+escapeText(k)+' <small>'+v.cnt+'笔 · 均 ¥'+fmtMoney(Math.round(v.sum/v.cnt))+'</small></span><b>¥ '+fmtMoney(v.sum)+' ('+(100*v.sum/out).toFixed(0)+'%)</b></div>').join('')

 const engel=(100*(diningOut+foodOut)/out).toFixed(1),needPct=(100*needOut/out).toFixed(1),wantPct=(100*wantOut/out).toFixed(1)
 const ratioNote=wdAvg&&weAvg?(weAvg>=wdAvg?'周末日均是工作日的 '+(weAvg/wdAvg).toFixed(1)+' 倍':'工作日日均是周末的 '+(wdAvg/weAvg).toFixed(1)+' 倍'):'继续记账解锁完整对比'

 return '<section class="box labCard"><div class="row"><h3>消费习惯与生活结构</h3><span class="pill neutral">恩格尔系数 '+engel+'%</span></div>'+
   '<div class="labSubTitle">刚需 vs 弹性消费 · 恩格尔按餐饮+食品计算</div>'+
   '<div class="stackBar"><i style="width:'+needPct+'%;background:#2d8a68"></i><i style="width:'+wantPct+'%;background:#e59445"></i></div>'+
   '<div class="row labTinyRow"><span class="catTitle"><i class="swatch" style="background:#2d8a68"></i>刚需 '+needPct+'% (¥'+fmtMoney(needOut)+')</span><span class="catTitle"><i class="swatch" style="background:#e59445"></i>弹性 '+wantPct+'% (¥'+fmtMoney(wantOut)+')</span></div>'+
   diningHtml+
   '<div class="labDivider"></div>'+
   '<div class="row"><h3>星期分布 · 工作日 vs 周末</h3><small>峰值 '+wkNames[peakWd]+'</small></div>'+
   '<div class="wkBars">'+wkSum.map((v,i)=>'<div class="wkCol"><div class="wkTrack"><i class="'+(i===peakWd?'peak':i>=5?'we':'')+'" style="height:'+(v?Math.max(12,Math.round(v/wkMax*100)):6)+'%"></i></div><span>'+wkNames[i].slice(1)+'</span></div>').join('')+'</div>'+
   '<div class="labKpiRow two"><div class="labKpi"><small>工作日日均</small><b>¥ '+fmtMoney(wdAvg)+'</b><small>总计 ¥'+fmtMoney(wdOut)+'</small></div><div class="labKpi"><small>周末日均</small><b>¥ '+fmtMoney(weAvg)+'</b><small>'+ratioNote+'</small></div></div>'+
   '<div class="labDivider"></div>'+
   '<div class="labSubTitle">支付渠道画像</div><div class="stackBar">'+chBar+'</div>'+chRows+'</section>'
}

// 6. Merchant / Memo Aggregation Leaderboard with Click Drill-Down
function labMerchantCard(monthRows,rows6,rowsYear){
 const start3=+shift(-2)
 const srcRows=labMemoScope==='year'?rowsYear:labMemoScope==='3m'?rows6.filter(r=>r[5]>=start3):monthRows
 const stats=aggregateMemos(srcRows,-1).sort((a,b)=>b.total-a.total||b.count-a.count)
 const top=stats.slice(0,10)
 labCache.merchants=top
 const picked=top.find(st=>st.key===labMerchantKey)

 return '<section id="merchants" class="box labCard"><div class="row"><h3>常去商户 / 备注聚合榜</h3><div class="miniPills">'+
   [['month','本月'],['3m','近3月'],['year','全年']].map(([k,n])=>'<button class="skyChip'+(labMemoScope===k?' active':'')+'" onclick="setLabMemoScope(\''+k+'\')">'+n+'</button>').join('')+
   '</div></div>'+
   (top.length?'<p>自动合并大小写与全半角备注，按累计支出排序；点击任意商户展开历史明细。</p><div class="labList">'+
     top.map((st,i)=>'<button class="heatBill'+(labMerchantKey===st.key?' active':'')+'" onclick="pickMerchant('+i+')"><span class="catTitle"><em class="rankNum">'+(i+1)+'</em><i class="swatch" style="background:'+catColor(st.topCat)+'"></i><span>'+escapeText(st.label)+' <small>'+st.count+' 次 · 均 ¥'+fmtMoney(st.avg)+' · '+escapeText(st.topCat)+'</small></span></span><b>¥ '+fmtMoney(st.total)+'</b></button>').join('')+'</div>'+
     (picked?'<div class="heatDetail"><div class="row"><b>「'+escapeText(picked.label)+'」明细 · '+picked.count+' 笔</b><b>合计 ¥ '+fmtMoney(picked.total)+'</b></div><div class="heatBills">'+
       picked.items.slice(0,8).map(([id,n,c,,src,t])=>'<button class="heatBill" onclick="edit('+id+')"><span>'+shortStamp(t)+' <small>'+escapeText(src)+' · '+escapeText(c)+'</small></span><b>−¥ '+fmtMoney(n)+'</b></button>').join('')+
       (picked.items.length>8?'<small>仅展示最近 8 笔，共 '+picked.items.length+' 笔</small>':'')+'</div></div>':'')
     :'<small class="labMuted">当前时间范围内暂无带备注的支出记录；记账时填写商家或关键词后将自动聚合。</small>')+
   '</section>'
}
function escapeAttr(s){return escapeText(String(s)).replace(/"/g,'&quot;').replace(/'/g,'&#39;')}
function setLabMemoScope(sc){
 haptic(0);labMemoScope=sc;labMerchantKey=''
 if(sc==='year')ensureYear()
 updateLabCard('merchants')
}
function pickMerchant(idx){
 const k=labCache.merchants[idx].key
 haptic(0);labMerchantKey=labMerchantKey===k?'':k
 updateLabCard('merchants')
}

// 7. Recurring Fixed Expenses Radar & Anomaly Checkup
function labRadarCard(rows6,monthRows,buckets,curKey){
 // Recurring detection by normalized memo across distinct months
 const byMemo=new Map(),now=new Date(),thisKey=monthKeyOf(now)
 for(const r of rows6){
   const [,n,c,note,,t]=r
   if(n>=0||t>+now)continue
   const raw=String(note||'').trim(),key=normMemo(raw)
   if(!key)continue
   const mk=monthKeyOf(new Date(t))
   let g=byMemo.get(key)
   if(!g){g={label:raw,cat:c,months:new Map(),counts:new Map()};byMemo.set(key,g)}
   g.months.set(mk,(g.months.get(mk)||0)-n)
   g.counts.set(mk,(g.counts.get(mk)||0)+1)
 }
 const recurring=[]
 for(const g of byMemo.values()){
   if(g.months.size<2)continue
   const positions=buckets.map((b,i)=>g.months.has(b.key)?i:-1).filter(i=>i>=0)
   const last=positions[positions.length-1]
   const consecutive=last>=buckets.length-2&&last-positions[0]+1===positions.length
   const vals=[...g.months].filter(([k])=>k!==thisKey).map(([,v])=>v)
   const minV=Math.min(...vals),maxV=Math.max(...vals),avgV=Math.round(vals.reduce((s,v)=>s+v,0)/vals.length)
   const current=g.months.get(thisKey)||0
   const enough=vals.length>=2||Math.max(current,minV)*100<=Math.min(current,minV)*115
   const steady=consecutive&&enough&&maxV*100<=minV*115&&Math.max(...g.counts.values())<=2
   if(steady||g.months.size>=3){
     recurring.push({label:g.label,cat:g.cat,months:g.months.size,avg:avgV,steady})
   }
 }
 recurring.sort((a,b)=>b.avg-a.avg)
 const fixed=recurring.filter(x=>x.steady),frequent=recurring.filter(x=>!x.steady)
 const fixedMonthly=fixed.reduce((s,x)=>s+x.avg,0)

 const renderList=list=>'<div class="labList">'+
   list.slice(0,6).map(x=>'<div class="row labTinyRow"><span class="catTitle"><i class="swatch" style="background:'+catColor(x.cat)+'"></i>'+escapeText(x.label)+' <small>'+x.months+'个月</small></span><b>约 ¥'+fmtMoney(x.avg)+'/月</b></div>').join('')+
   (list.length>6?'<p>另有 '+(list.length-6)+' 项，合计约 ¥'+fmtMoney(list.slice(6).reduce((s,x)=>s+x.avg,0))+'/月</p>':'')+'</div>'

 // Anomaly check: category surges & single-bill outliers
 const alerts=[]
 const curB=buckets[buckets.length-1]||{cats:Object.create(null)},priors=buckets.slice(0,-1)
 for(const [cat,curVal] of Object.entries(curB.cats)){
   const hist=priors.map(b=>b.cats[cat]||0).filter(v=>v>0)
   if(hist.length>=2){
     const avg=hist.reduce((s,v)=>s+v,0)/hist.length
     if(curVal>avg*1.4&&curVal-avg>=5000){
       alerts.push({level:'warn',title:cat+'支出偏高',text:monthLabel()+' ¥'+fmtMoney(curVal)+'，较前 '+hist.length+' 月均值高出 '+((curVal/avg-1)*100).toFixed(0)+'%'})
     }
   }
 }
 const exps=monthRows.filter(r=>r[1]<0)
 if(exps.length>=5){
   const amounts=exps.map(r=>-r[1]).sort((a,b)=>a-b),mid=Math.floor(amounts.length/2)
   const median=(amounts[mid]+amounts[Math.floor((amounts.length-1)/2)])/2
   const total=amounts.reduce((s,v)=>s+v,0),otherAvg=r=>(total+r[1])/(amounts.length-1)
   const big=exps.filter(r=>-r[1]>=10000&&-r[1]>otherAvg(r)*3&&-r[1]>median*2.5).sort((a,b)=>a[1]-b[1])[0]
   if(big)alerts.push({level:'info',title:'单笔大额关注',text:(big[3]||big[2])+' ¥'+fmtMoney(big[1])+'，达到其余消费笔均的 '+((-big[1])/otherAvg(big)).toFixed(1)+' 倍'})
 }

 return '<section class="box labCard"><div class="row"><h3>固定开支雷达与异常体检</h3><span class="pill '+(alerts.length?'warn':'ok')+'">'+(alerts.length?alerts.length+' 项提醒':'状态平稳')+'</span></div>'+
   '<div class="labSubTitle">周期固定开支识别（近 6 个月）</div>'+
   '<p>识别出 <b>'+fixed.length+' 项</b>固定支出，预估每月刚性固定开支约 <b>¥ '+fmtMoney(fixedMonthly)+'</b>。</p>'+
   (fixed.length?renderList(fixed):'<small class="labMuted">最近两个月内仍有发生，连续至少两个月，每月 1–2 笔，月支出波动不超过 15%。</small>')+
   (frequent.length?'<div class="labSubTitle">周期常购（不计入固定开支）</div>'+renderList(frequent):'')+
   '<div class="labDivider"></div><div class="labSubTitle">消费波动体检</div>'+
   (alerts.length?alerts.map(a=>'<div class="diagRow"><div class="row"><b>'+escapeText(a.title)+'</b><span class="pill '+(a.level==='warn'?'warn':'neutral')+'">'+(a.level==='warn'?'波动提醒':'关注')+'</span></div><p>'+escapeText(a.text)+'</p></div>').join('')
     :'<small class="labMuted">当前未检测到异常暴涨或偏离均值的极端波动。</small>')+'</section>'
}

// 8. Offline Financial Summary Poster (Monthly / Yearly + Mask + Export PNG)
function labPosterCard(monthRows,rowsYear,out,inc,y,m){
 const isYr=labPosterScope==='year'
 const src=isYr?rowsYear:monthRows
 let pOut=0,pInc=0,cats=Object.create(null),peakBill=null
 const hourSum=new Array(24).fill(0)
 for(const r of src){
   const [,n,c,,,t]=r
   if(n>0)pInc+=n
   else if(n<0){
     const sp=-n,p=c.split('·')[0]
     pOut+=sp;cats[p]=(cats[p]||0)+sp
     hourSum[new Date(t).getHours()]+=sp
     if(!peakBill||n<peakBill[1])peakBill=r
   }
 }
 const topCats=Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,3)
 const topMer=aggregateMemos(src,-1).sort((a,b)=>b.count-a.count||b.total-a.total)[0]||null
 const periods=[['早起自律派',[5,6,7,8,9,10]],['午间主力派',[11,12,13,14,15,16]],['傍晚烟火派',[17,18,19,20,21]],['深夜活跃派',[22,23,0,1,2,3,4]]]
 const topP=periods.map(([name,hs])=>({name,sum:hs.reduce((s,h)=>s+hourSum[h],0)})).sort((a,b)=>b.sum-a.sum)[0]
 const persona=pOut?topP.name:'静待开账'
 const engel=pOut?(100*((cats['餐饮']||0)+(cats['食品']||0))/pOut).toFixed(1)+'%':'—'
 const saveRate=pInc>0?((pInc-pOut)/pInc*100).toFixed(1)+'%':'—'
 const expCount=src.filter(r=>r[1]<0).length
 labCache.posterData={
   title:isYr?y+' 年度账单总结':y+'年'+(m+1)+'月 账单总结',
   fileName:isYr?'苹果小账本_'+y+'年度总结.png':'苹果小账本_'+y+'_'+pad(m+1)+'月度总结.png',
   out:pOut,inc:pInc,expCount,topCats,topMer,peakBill,persona,engel,saveRate
 }
 return '<section id="poster" class="box labCard"><div class="row"><h3>离线账单总结海报</h3><span class="pill ok">可导出 PNG</span></div>'+
   '<div class="row posterCtrls"><div class="miniPills">'+
   '<button class="skyChip'+(labPosterScope==='month'?' active':'')+'" onclick="setPosterOpt(\'scope\',\'month\')">月度</button>'+
   '<button class="skyChip'+(labPosterScope==='year'?' active':'')+'" onclick="setPosterOpt(\'scope\',\'year\')">年度</button>'+
   '</div><button class="skyChip'+(labPosterMask?' active':'')+'" id="posterMaskBtn" onclick="setPosterOpt(\'mask\')">'+(labPosterMask?'已脱敏 · 隐藏金额':'脱敏隐藏金额')+'</button></div>'+
   '<div class="posterWrap"><canvas id="posterCanvas" width="340" height="470"></canvas></div>'+
   '<button class="primary wide" id="savePosterBtn" onclick="exportPosterPng()">'+icon('导出')+'保存总结海报 PNG</button></section>'
}
function setPosterOpt(kind,val){
 haptic(0)
 if(kind==='scope')labPosterScope=val
 else labPosterMask=!labPosterMask
 if(labPosterScope==='year')ensureYear()
 updateLabCard('poster')
}
let posterObserver
function disconnectPoster(){
 if(posterObserver)posterObserver.disconnect()
 posterObserver=null
}
function mountPoster(){
 disconnectPoster()
 const c=$('posterCanvas')
 if(!c)return
 posterObserver=new IntersectionObserver(entries=>{
   if(!c.isConnected||!entries.some(e=>e.isIntersecting))return
   disconnectPoster()
   drawPoster(c,1)
 })
 posterObserver.observe(c)
}
function drawPoster(c,dpr){
 const d=labCache.posterData,w=340,h=470
 c.width=w*dpr;c.height=h*dpr
 c.style.width='100%';c.style.maxWidth=w+'px';c.style.height='auto'
 const g=c.getContext('2d')
 g.setTransform(dpr,0,0,dpr,0,0)
 const mask=labPosterMask
 const moneyTxt=cents=>mask?'¥ ***.**':'¥ '+fmtMoney(cents)
 const roundBox=(x,y,rw,rh,rad)=>{
   g.beginPath();g.moveTo(x+rad,y);g.lineTo(x+rw-rad,y);g.quadraticCurveTo(x+rw,y,x+rw,y+rad)
   g.lineTo(x+rw,y+rh-rad);g.quadraticCurveTo(x+rw,y+rh,x+rw-rad,y+rh);g.lineTo(x+rad,y+rh)
   g.quadraticCurveTo(x,y+rh,x,y+rh-rad);g.lineTo(x,y+rad);g.quadraticCurveTo(x,y,x+rad,y);g.closePath()
 }
 // Deep forest-emerald card canvas
 const bg=g.createLinearGradient(0,0,w,h)
 bg.addColorStop(0,'#0f3d33');bg.addColorStop(0.55,'#155446');bg.addColorStop(1,'#0d2823')
 g.fillStyle=bg;g.fillRect(0,0,w,h)
 // Decorative soft mountains & warm sun accent
 g.fillStyle='rgba(255,222,150,0.14)';g.beginPath();g.arc(286,62,42,0,Math.PI*2);g.fill()
 g.fillStyle='rgba(255,228,168,0.85)';g.beginPath();g.arc(286,62,18,0,Math.PI*2);g.fill()
 g.fillStyle='rgba(255,255,255,0.05)'
 g.beginPath();g.moveTo(0,165);g.quadraticCurveTo(100,120,210,152);g.quadraticCurveTo(280,170,340,132);g.lineTo(340,470);g.lineTo(0,470);g.closePath();g.fill()
 // Header
 g.fillStyle='#c9f39d';g.font='700 12px -apple-system,sans-serif';g.fillText('苹果小账本 · OFFLINE REPORT',24,36)
 g.fillStyle='#ffffff';g.font='700 22px -apple-system,sans-serif';g.fillText(d.title,24,66)
 g.fillStyle='rgba(218,240,232,0.8)';g.font='500 12px -apple-system,sans-serif'
 g.fillText('实付 '+d.expCount+' 笔支出'+(mask?' · 金额已脱敏':''),24,88)
 // Main spend hero box
 roundBox(20,104,300,108,18);g.fillStyle='rgba(255,255,255,0.10)';g.fill()
 g.strokeStyle='rgba(255,255,255,0.14)';g.lineWidth=1;g.stroke()
 g.fillStyle='#cde6dc';g.font='500 12px -apple-system,sans-serif';g.fillText('累计支出',36,128)
 g.fillStyle='#ffffff';g.font='700 30px -apple-system,sans-serif';g.fillText(moneyTxt(d.out),36,164,268)
 g.fillStyle='#b8dbd0';g.font='500 12px -apple-system,sans-serif'
 g.fillText('收入 '+moneyTxt(d.inc)+'   ·   储蓄率 '+d.saveRate,36,194,268)
 // Top 3 categories
 roundBox(20,224,300,106,18);g.fillStyle='rgba(255,255,255,0.08)';g.fill()
 g.fillStyle='#c9f39d';g.font='700 12px -apple-system,sans-serif';g.fillText('TOP 3 支出分类',36,248)
 if(d.topCats.length){
   d.topCats.forEach(([cat,val],idx)=>{
     const yy=272+idx*24,pct=d.out?(100*val/d.out):0
     g.fillStyle='#ffffff';g.font='600 12.5px -apple-system,sans-serif';g.fillText(cat,36,yy,44)
     g.fillStyle='rgba(255,255,255,0.14)';roundBox(84,yy-9,118,8,4);g.fill()
     g.fillStyle=catColor(cat);roundBox(84,yy-9,Math.max(6,118*pct/100),8,4);g.fill()
     g.fillStyle='#e5f4ee';g.textAlign='right';g.font='600 12px -apple-system,sans-serif'
     g.fillText(pct.toFixed(0)+'% · '+(mask?'***':'¥'+fmtMoney(val)),304,yy,94)
     g.textAlign='left'
   })
 }else{
   g.fillStyle='#b8dbd0';g.font='500 13px -apple-system,sans-serif';g.fillText('暂无支出记录',36,282)
 }
 // 4 Insight badges grid
 const cards=[
   ['消费时段人格',d.persona],
   ['恩格尔系数 · 餐饮+食品',d.engel],
   ['最常光顾',d.topMer?d.topMer.label+' ('+d.topMer.count+'次)':'暂无备注'],
   ['单笔最高',d.peakBill?(d.peakBill[3]||d.peakBill[2]).slice(0,8)+' '+moneyTxt(d.peakBill[1]):'暂无']
 ]
 cards.forEach(([k,v],idx)=>{
   const cx=20+(idx%2)*154,cy=342+Math.floor(idx/2)*48
   roundBox(cx,cy,146,42,12);g.fillStyle='rgba(255,255,255,0.08)';g.fill()
   g.fillStyle='#a8cfc2';g.font='500 10.5px -apple-system,sans-serif';g.fillText(k,cx+12,cy+16)
   g.fillStyle='#ffffff';g.font='700 12.5px -apple-system,sans-serif';g.fillText(v,cx+12,cy+33,124)
 })
 // Footer
 g.fillStyle='rgba(205,230,220,0.62)';g.font='500 10.5px -apple-system,sans-serif'
 g.fillText('苹果小账本 · 100% 纯本地离线统计生成',24,454)
}
function exportPosterPng(){
 const c=document.createElement('canvas'),d=labCache.posterData
 if(!d)return
 haptic(1)
 let dataUrl
 try{drawPoster(c,2);dataUrl=c.toDataURL('image/png')}
 finally{c.width=c.height=0}
 const b64=dataUrl.split(',')[1]
 if(window.Ledger&&Ledger.exportPng){
   Ledger.exportPng(d.fileName,b64)
 }else{
   const a=document.createElement('a')
   a.href=dataUrl;a.download=d.fileName;a.click()
   toast('已生成总结海报 PNG')
 }
}

// Creative experiments share one chronological index per ledger revision.
let labSection='all',labWageCents=0,dnaMetric=0,investRate=6
const funCards={labTime:labTimeCostCard,labCombo:labComboCard,labDna:labDnaCard,
 labBenford:labBenfordCard,labSandbox:labSandboxCard,labInvest:labInvestCard}
function labFilters(){
 return '<div class="facets">'+Object.entries({all:'全部',fun:'趣味洞察',flow:'现金流',tools:'商户与海报'}).map(([k,v])=>
 `<button data-section="${k}" aria-pressed="${k===labSection}" onclick="setLabSection('${k}')">${v}</button>`).join('')+'</div>'
}
function setLabSection(key){
 if(key===labSection)return
 haptic(0)
 labSection=key
 for(const b of document.querySelectorAll('.facets button'))b.setAttribute('aria-pressed',b.dataset.section===key)
 disconnectPoster()
 $('labBody').innerHTML=labBody()
 if($('posterCanvas'))mountPoster()
}
function prepareFun(rows,rows6){
 const paid=rows.filter(r=>r[1]<0).sort((a,b)=>a[5]-b[5]),six=rows6.filter(r=>r[1]<0)
 const groups=[],cats=new Map(),days=new Map()
 let group,drinks=0
 for(const r of paid){
   const [,n,c,,,t]=r,k=c.split('·')[0],d=day(new Date(t))
   cats.set(k,(cats.get(k)||0)-n)
   days.set(d,(days.get(d)||0)+1)
   if(c==='餐饮·饮品甜点')drinks-=n
   if(!group||t-group.last>7200000){
     group={items:[],total:0}
     groups.push(group)
   }
   group.last=t;group.items.push(r);group.total-=n
 }
 const combos=groups.filter(g=>g.items.length>1).sort((a,b)=>b.items.length-a.items.length||b.total-a.total)
 const categories=Array.from(cats,([label,total])=>({label,total})).sort((a,b)=>b.total-a.total)
 const shops=aggregateMemos(paid).sort((a,b)=>b.total-a.total)
 const frequent=shops.filter(s=>s.topCat!=='投资').sort((a,b)=>b.count-a.count).slice(0,2)
 const picks=[{label:'饮品甜点',total:drinks},...['购物','娱乐','服饰'].map(label=>({label,total:cats.get(label)}))]
 const seen=new Set()
 const sources=[...picks.filter(p=>p.total),...frequent,...categories.filter(p=>p.label!=='投资')]
   .filter(p=>p.total>0&&!seen.has(p.label)&&(seen.add(p.label),true)).slice(0,4)
 return {paid,six,days,combos,categories,shops,sources,pick:0,invest:cats.get('投资')||0,
   view:'cat',removed:new Set(),scope:paid.length<10&&six.length>paid.length?'6m':'month'}
}
function experiment(id,title,body){
 return `<section class="box labCard experiment" id="${id}"><h3>${title}</h3>${body||'<p>本月还没有实付支出，记一笔再来看看吧。</p>'}</section>`
}
function choices(labels,idx,handler,cls=''){
 return `<div class="choices ${cls}">`+labels.map((s,i)=>`<button aria-pressed="${i===idx}" onclick="${handler}(${i})">${escapeText(s)}</button>`).join('')+'</div>'
}
function funChange(id){haptic(0);updateLabCard(id)}
const labPct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—'
function labLine(label,value){
 return `<div class="fact"><span>${escapeText(label)}</span><b>${value}</b></div>`
}
function setWage(i){labWageCents=wages[i];funChange('labTime')}
const wages=[0,3000,5000,8000,12000,20000]
function labTimeCostCard(){
 const {inc,out,fun:{paid,shops}}=labCache
 const wage=labWageCents||(inc>0?Math.max(1000,Math.round(inc/174)):5000)
 const hours=out/wage,days=hours/8
 const cost=n=>`${(n/wage).toFixed(1)} 小时 · ${(n/wage/8).toFixed(1)} 天`
 const shop=shops.find(s=>s.count>=2)
 return experiment('labTime','⏳ 生命时间账单 · 打工时薪透镜',out&&`
 <p>本月花掉 <em>${hours.toFixed(1)} 小时</em> 打工时间<br>≈ ${days.toFixed(1)} 个工作日 · 时薪 ¥${fmtMoney(wage)}</p>
 <div class="workGrid ${days>22?'over':''}">${Array.from({length:22},(_,i)=>`<i style="--fill:${100*clamp(days-i,0,1)}%"></i>`).join('')}</div>
 <small>${days>22?'已透支本月工时':'每格 8 小时 · 共 22 个工作日'}</small>
 ${choices(wages.map(w=>w?'¥'+w/100+'/h':'自动'),wages.indexOf(labWageCents),'setWage','thirds')}
 ${paid.slice().sort((a,b)=>a[1]-b[1]).slice(0,3).map(([id,n,c,note])=>`<button class="fact" onclick="edit(${id})"><span>${escapeText(note||c)}</span><b>${cost(-n)} ›</b></button>`).join('')}
 ${shop?labLine('累计 · '+shop.label,cost(shop.total)):''}`)
}
function labGap(ms){
 if(ms>0&&ms<60000)return '<1分'
 const m=Math.floor(ms/60000),h=Math.floor(m/60)
 return h>=24?Math.floor(h/24)+'天'+h%24+'小时':h?h+'时'+m%60+'分':m+'分'
}
function labComboCard(){
 const {paid,combos,days}=labCache.fun,best=combos[0]
 const end=Math.min(Date.now(),+shift(1)),started=end>+month
 let last=+month,longest=0
 if(started){
   for(const r of paid){
     if(r[5]>end)break
     longest=Math.max(longest,r[5]-last);last=r[5]
   }
   longest=Math.max(longest,end-last)
 }
 const multi=[...days.values()].filter(n=>n>=2).length
 const avg=paid.length>1?labGap((paid[paid.length-1][5]-paid[0][5])/(paid.length-1)):'—'
 return experiment('labCombo','⚡ 破窗效应 & 消费连击侦探',paid.length&&`
 <p>${best?`最强连击 <em>${best.items.length} 笔</em> · 共 ¥ ${fmtMoney(best.total)}`:'每笔消费都相隔超过两小时，暂无连击。'}</p>
 ${best?`<small>相邻两笔间隔不超过 2 小时</small><div class="rail">${best.items.map(([id,n,c,note,,t],i)=>{
   const d=new Date(t)
   return `<button onclick="edit(${id})"><small>${d.getDate()}日 ${time(d)}</small><span>${escapeText(note||c)}</span><b>¥${fmtMoney(-n)}</b><small>${i?'+'+Math.floor((t-best.items[i-1][5])/60000)+'分':'起点'}</small></button>`
 }).join('')}</div>`:''}
 ${labLine('平均冷静间隔',avg)+labLine('最长一分不花',started?labGap(longest):'—（未开始）')+labLine('破窗连买概率',labPct(multi,days.size))}
 <small>${days.size} 个消费日中，有 ${multi} 天买了不止一笔。</small>`)
}
function pickDnaMetric(idx){dnaMetric=idx;funChange('labDna')}
function dnaProfile(scores,n){
 const profiles=[
 ['大件精准狙击手','少数大单就能改写整月账单。'],['全能均衡生活家','预算分到各处，生活没有偏科。'],
 ['午夜消费夜行侠','入夜后，钱包才开始上班。'],['多巴胺连锁反应体','第一笔是开关，下一笔来得很快。'],
 ['都市享乐体验家','钱包给快乐留足了空间。'],['冷静的复利机器','留给未来的钱，占据了主场。']]
 const peak=Math.max(...scores)
 if(peak<50)return n>=5&&scores[0]<30?['碎银细水长流派','小额支出均匀铺开，也能积少成多。']:['极简克制苦行僧','消费集中在少数日常需要。']
 return profiles[scores.indexOf(peak)]
}
function labDnaCard(){
 const {out,inc,fun:{paid,invest,categories,combos}}=labCache,n=paid.length
 const title='🧬 消费 DNA 频谱与人格解码'
 if(!n)return experiment('labDna',title,'')
 let night=0,flex=0
 for(const [,a,c,,,t] of paid){
   const h=new Date(t).getHours()
   if(h>=21||h<5)night-=a
   if(/^(购物|娱乐|服饰|其他)(·|$)|^餐饮·(饮品甜点|夜宵)$/.test(c))flex-=a
 }
 const amounts=paid.map(r=>-r[1]).sort((a,b)=>a-b)
 const g=Math.max(0,2*amounts.reduce((sum,a,i)=>sum+(i+1)*a,0)/(n*out)-(n+1)/n)
 const entropy=Math.max(0,categories.reduce((h,{total})=>h-total/out*Math.log(total/out),0)/Math.log(Math.max(2,categories.length)))
 const hits=combos.reduce((s,c)=>s+c.items.length,0)
 const scores=[g,entropy,night/out,hits/n,flex/out,(invest+Math.max(0,inc-out))/(inc||out)].map(x=>clamp(Math.round(100*x),0,100))
 const [name,comment]=dnaProfile(scores,n)
 const names=['集中度','多元度','夜行度','连击度','弹性比','投资防御']
 const explain=[`基尼系数 ${g.toFixed(2)}，越接近 1，支出越集中在少数大单。`,`归一化香农熵 ${entropy.toFixed(2)}，衡量 ${categories.length} 个一级分类的金额是否均衡。`,
 `21:00 至次日 04:59 花了 ¥${fmtMoney(night)}，占支出 ${labPct(night,out)}。`,`${hits} / ${n} 笔落在两小时连击内。`,
 `购物、娱乐、服饰、其他、饮品甜点和夜宵共 ¥${fmtMoney(flex)}。`,inc?'投资支出加正结余，再除以收入，最高 100 分。':'无收入时采用投资占总支出的比例。']
 const point=(i,r)=>[160+Math.sin(i*Math.PI/3)*r,94-Math.cos(i*Math.PI/3)*r]
 const ring=values=>values.map((v,i)=>point(i,v).join(',')).join(' ')
 return experiment('labDna',title,`
 <p><em>${name}</em><br>${comment}</p>
 <svg class="labSvg" viewBox="0 0 320 222" aria-label="六维消费雷达与逐笔金额频谱">
 ${[22,44,66].map(r=>`<polygon points="${ring(names.map(()=>r))}" fill="none" stroke="var(--line)"/>`).join('')}
 ${names.map((label,i)=>{
   const [x,y]=point(i,84),active=i===dnaMetric
   return `<path d="M160 94L${point(i,66)}" stroke="${active?'var(--green)':'var(--line)'}"/><text x="${x}" y="${y+4}" text-anchor="${i%3===0?'middle':i<3?'start':'end'}" fill="${active?'var(--green)':'var(--sub)'}">${label}</text>`
 }).join('')}
 <polygon points="${ring(scores.map(v=>v*.66))}" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2"/>
 ${scores.map((v,i)=>{const [x,y]=point(i,v*.66);return `<circle cx="${x}" cy="${y}" r="${i===dnaMetric?5:2.5}" fill="currentColor"/>`}).join('')}
 ${paid.map(([,a,c],i)=>{
   const h=28*Math.log1p(-a)/Math.log1p(amounts[n-1]),w=304/n
   return `<rect x="${8+w*i}" y="${220-h}" width="${w*.86}" height="${h}" rx="${Math.min(2,w/5)}" fill="${catColor(c)}"/>`
 }).join('')}</svg>
 <small>按时间顺序 · 颜色代表分类，高度按金额对数缩放</small>
 ${choices(names.map((s,i)=>s+' '+scores[i]),dnaMetric,'pickDnaMetric','thirds')}
 <div class="insight">${explain[dnaMetric]}</div>`)
}
function setBenford(i){labCache.fun.scope=i?'6m':'month';funChange('labBenford')}
function labBenfordCard(){
 const {scope,paid,six}=labCache.fun,list=scope==='month'?paid:six,n=list.length
 const title='🎲 本福特定律 & 尾数陷阱实验室'
 const tabs=choices(['本月','近6月'],Number(scope==='6m'),'setBenford')
 if(!n)return experiment('labBenford',title,tabs+'<p>这段时间还没有实付支出。</p>')
 const counts=Array(9).fill(0),freq=new Map()
 let traps=0,round=0,mode=0
 for(const [,a] of list){
   const v=-a
   counts[Number(String(v)[0])-1]++
   if([90,99,80,88].includes(v%100)||v%1000===900)traps++
   if(v%1000===0)round++
   freq.set(v,(freq.get(v)||0)+1)
   if(freq.get(v)>(freq.get(mode)||0))mode=v
 }
 const theory=counts.map((_,i)=>Math.log10(1+1/(i+1))),actual=counts.map(v=>v/n)
 const diffs=actual.map((p,i)=>Math.abs(p-theory[i])),mad=diffs.reduce((a,b)=>a+b)/9
 const peak=diffs.indexOf(Math.max(...diffs)),fit=Math.max(0,Math.round(100-mad*400))
 const scale=100/Math.max(...actual,...theory),x=i=>24+i*34,y=p=>115-p*scale
 const line=theory.map((p,i)=>i?`C${x(i)-17} ${y(theory[i-1])} ${x(i)-17} ${y(p)} ${x(i)} ${y(p)}`:`M24 ${y(p)}`).join('')
 return experiment('labBenford',title,`
 <p><span class="sample">${scope==='6m'?'近6月':'本月'} · ${n} 笔</span>首位契合度 <em>${fit}%</em></p>
 ${tabs}
 <svg class="labSvg" viewBox="0 0 320 143">
 ${actual.map((p,i)=>`<rect x="${x(i)-10}" y="${y(p)}" width="20" height="${p*scale}" rx="3" fill="currentColor" opacity="${i===peak?1:.35}"/><text x="${x(i)}" y="134" text-anchor="middle">${i+1}</text>`).join('')}
 <path d="${line}" fill="none" stroke="var(--ink)" stroke-width="2"/>
 ${theory.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p)}" r="3" fill="var(--ink)"/>`).join('')}</svg>
 <small>首位 ${peak+1} 偏差最大 · 实测柱 ${labPct(actual[peak],1)} / 理论线 ${labPct(theory[peak],1)}</small>
 ${labLine('尾数陷阱',traps+' 笔 · '+labPct(traps,n))+labLine('整十或整百',labPct(round,n))+labLine('宿命高频金额',freq.get(mode)>1?`¥ ${fmtMoney(mode)} × ${freq.get(mode)}`:'暂无重复')}
 <small>仅供趣味对照，小样本和固定定价都会影响分布。</small>`)
}

// Golden-angle seed, then separate intersecting discs within the viewport.
// Six maximum-size discs still fit the fallback lattice.
function planetLayout(items){
 const nodes=items.map(({total},i)=>({
   r:22+24*Math.sqrt(total/items[0].total),
   x:160+55*Math.sqrt(i)*Math.cos(i*2.4),y:96+40*Math.sqrt(i)*Math.sin(i*2.4)
 }))
 for(let pass=0;pass<80;pass++){
   let overlap=0
   nodes.forEach((a,i)=>{
     for(let j=0;j<i;j++){
       const b=nodes[j],dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)
       const delta=a.r+b.r+5-d
       if(delta<=0)continue
       overlap=Math.max(overlap,delta)
       const mx=delta/2*(d?dx/d:1),my=delta/2*(d?dy/d:0)
       a.x+=mx;a.y+=my;b.x-=mx;b.y-=my
     }
   })
   for(const a of nodes){
     a.x=clamp(a.x,a.r+1,319-a.r);a.y=clamp(a.y,a.r+1,191-a.r)
   }
   if(overlap<.1&&pass>0)return nodes
 }
 nodes.forEach((a,i)=>{a.x=56+i%3*104;a.y=i<3?48:144})
 return nodes
}
function setPlanetView(i){
 const f=labCache.fun
 f.view=i?'memo':'cat';f.removed.clear();funChange('labSandbox')
}
function togglePlanet(i){
 const {removed}=labCache.fun
 if(i<0)removed.clear()
 else if(!removed.delete(i))removed.add(i)
 funChange('labSandbox')
}
function labSandboxCard(){
 const {out,inc,budget,fun:{view,categories,shops,removed}}=labCache
 const items=(view==='cat'?categories:shops).slice(0,6)
 const tabs=choices(['按分类','按商户'],Number(view==='memo'),'setPlanetView')
 const title='🪐 消费引力星球 · 假如没买它'
 if(!items.length)return experiment('labSandbox',title,tabs+'<p>还没有可模拟的支出，试试给账单加个备注。</p>')
 const saved=items.reduce((s,p,i)=>s+(removed.has(i)?p.total:0),0),left=out-saved
 const planets=planetLayout(items).map(({x,y,r},i)=>{
   const {label,total}=items[i],off=removed.has(i),chars=Array.from(label),limit=Math.floor(r/7)
   const short=chars.length>limit?chars.slice(0,limit-1).join('')+'…':label
   return `<g transform="translate(${x} ${y})" role="button" tabindex="0" aria-pressed="${off}" onclick="togglePlanet(${i})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();togglePlanet(${i})}">
   <title>${escapeText(label)} · ¥${fmtMoney(total)}</title>
   <circle r="${r}" fill="${off?'none':'url(#planetLight)'}" stroke="currentColor" stroke-opacity=".55" stroke-dasharray="${off?'4 4':'none'}"/>
   <text y="-2" font-weight="700">${escapeText(short)}</text><text y="12" font-size="${r<30?10:12}">${labPct(total,out)}</text></g>`
 }).join('')
 return experiment('labSandbox',title,`
 <p>${saved?`假如没买，省下 <em>+¥ ${fmtMoney(saved)}</em>`:`最大引力来自 <em>${escapeText(items[0].label)}</em> · ${labPct(items[0].total,out)}`}</p>
 ${tabs}
 <svg class="labSvg planets" viewBox="0 0 320 192">
 <defs><radialGradient id="planetLight" cx=".32" cy=".23" r=".82"><stop stop-color="var(--surface)"/><stop offset=".62" stop-color="var(--green-tint)"/><stop offset="1" stop-color="var(--green)" stop-opacity=".42"/></radialGradient></defs>${planets}</svg>
 <small>轻点星球可多选抹除，再点恢复。模拟不改动账本。</small>
 ${saved?`<div class="insight">原账面 → 平行账面
 ${labLine('结余',signedYuan(inc-out)+' → '+signedYuan(inc-left))}
 ${inc?labLine('储蓄率',labPct(inc-out,inc)+' → '+labPct(inc-left,inc)):''}
 ${budget?labLine('预算水位',budgetPercent(out,budget)+' → '+budgetPercent(left,budget)):''}
 <button onclick="togglePlanet(-1)">全部恢复</button></div>`:''}`)
}
function setInvestPick(key){labCache.fun.pick=key;funChange('labInvest')}
function setInvestRate(r){investRate=r;funChange('labInvest')}
function chooseRate(i){setInvestRate([3,6,10][i])}
function labInvestCard(){
 const {out,fun:{sources,pick,invest,six}}=labCache
 const title='📈 平行宇宙定投模拟器'
 const total=six.reduce((s,[,n,c])=>c.split('·')[0]==='投资'?s-n:s,0),life=out-invest
 const reality=`<h3>消费 vs 投资能量比</h3><p>${life?`每花 ¥100 日常消费，投入 <b>¥${fmtMoney(Math.round(invest*10000/life))}</b>`:'本月暂无日常消费'}</p>
 ${labLine('本月投资','¥ '+fmtMoney(invest))+labLine('近 6 月投资','¥ '+fmtMoney(total))}`
 if(!sources.length)return experiment('labInvest',title,'<p>有日常消费后，就能试算每月定投。</p>'+reality)
 const P=sources[pick].total,r=investRate/1200
 const fv=n=>Math.round(P*((1+r)**n-1)/r)
 const x=n=>10+5*n,y=v=>143-107*v/fv(60)
 const curve=Array.from({length:61},(_,i)=>`${x(i)},${y(fv(i))}`).join(' ')
 const terms=[12,36,60]
 const endpoint=n=>{
   const yuan=fv(n)/100
   return yuan>=1e8?(yuan/1e8).toFixed(1)+'亿':yuan>=1e4?(yuan/1e4).toFixed(1)+'万':yuan>=100?Math.round(yuan):yuan.toFixed(2)
 }
 return experiment('labInvest',title,`
 <p>每月改投 ¥${fmtMoney(P)}，5 年后约 <em>¥ ${fmtMoney(fv(60))}</em></p>
 ${choices(sources.map(s=>s.label),pick,'setInvestPick')+choices(['3% 稳健','6% 指数','10% 进取'],[3,6,10].indexOf(investRate),'chooseRate','thirds')}
 <svg class="labSvg" viewBox="0 0 320 152">
 <polygon fill="currentColor" opacity=".09" points="${curve} 310,143"/>
 <path d="M10 143L310 ${y(P*60)}" stroke="var(--sub)" stroke-dasharray="4 4"/>
 <polyline fill="none" stroke="currentColor" stroke-width="2.5" points="${curve}"/>
 ${terms.map(n=>`<circle cx="${x(n)}" cy="${y(fv(n))}" r="4" fill="currentColor"/><text x="${x(n)}" y="${y(fv(n))-12}" text-anchor="${n===12?'middle':'end'}">${n/12}年 ¥${endpoint(n)}</text>`).join('')}</svg>
 <small>虚线为本金，实线为复利终值 · 月末投入，仅供模拟</small>
 ${terms.map(n=>labLine(n/12+' 年本金 '+fmtMoney(P*n),`收益 +${fmtMoney(fv(n)-P*n)}`)).join('')}
 ${reality}`)
}
