"""Run with Python Playwright and Chromium installed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as driver:
    browser = driver.chromium.launch()
    page = browser.new_page(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""let data=[],seq=0,prefs={}; window.Ledger={
      revision:()=>String(window.rev||0),setSensorActive:v=>{window.sensor=v;window.sensorChanges=(window.sensorChanges||0)+1},inbox:()=>0,prompts:()=>true,overlay:()=>false,canNotify:()=>true,
      haptic:s=>{window.haptics=(window.haptics||0)+1},
      getPref:(k,d)=>k in prefs?prefs[k]:d,setPref:(k,v)=>{prefs[k]=String(v)},
      appInfo:()=>JSON.stringify(['2.4.2',47,'cn.pingguo.ledger']),copy:t=>{window.copied=t},
      exportPng:(name,b64)=>{window.exportedPng={name,len:b64.length,size:Array.from(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).slice(16,24))};toast('已保存总结海报 PNG',2600)},
      totalBills:()=>data.length,exportCsv:()=>{window.exported=(window.exported||0)+1;toast('已导出 '+data.length+' 笔记录到 CSV',3200)},
      budget:()=>0,setBudget:(key,n)=>{Ledger.budget=()=>n},hasSound:()=>false,silence:()=>{},play:()=>{window.plays=(window.plays||0)+1},
      review:()=>true,delay:()=>200,timeout:()=>0,
      configure:(r,d,t)=>{Ledger.review=()=>r;Ledger.delay=()=>d;Ledger.timeout=()=>t},
      suggest:(s,h)=>s.includes('山姆')?'购物':s.includes('KFC')?(h>=17?'餐饮·晚餐':'餐饮·早餐'):'其他',
      simulate:(c,m,v)=>JSON.stringify(m<2?[Math.round(v*100),'识别成功','交通']:[0,'金额隐藏','']),diagnostics:()=>JSON.stringify([true,true,[]]),clearDiagnostics:()=>{},enabled:()=>true,rows:(start,end)=>JSON.stringify(data.filter(x=>x[5]>=start&&x[5]<end)),
      save:(id,n,c,s,t)=>{data=data.filter(x=>x[0]!=id);data.push([id||++seq,n,c,s,'手动',t]);return true},
      remove:id=>{data=data.filter(x=>x[0]!=id);return true}}
    if(window.name==='cold-add'){
      let destination='-1',add=true
      Ledger.takeOpenLedger=()=>{const v=destination;destination='';return v}
      Ledger.takeQuickAdd=()=>{const v=add;add=false;return v}
    }
    if(window.name==='cold-ledger'){
      const stamp=+new Date(2025,5,14,12)
      let target=String(stamp),pending=true
      window.coldQueries=[]
      Ledger.takeOpenLedger=()=>{const v=target;target='';return v}
      Ledger.takeFreshExpenses=(a,b,clear)=>{
        coldQueries.push([a,b,clear])
        const found=pending&&a<=stamp&&stamp<b&&!clear
        if(found||clear)pending=false
        return found?'[45]':'[]'
      }
      Ledger.rows=()=>JSON.stringify([[45,-100,'交通','公交','微信',stamp]])
    }""")
    page.set_default_timeout(3000)
    page.clock.set_fixed_time('2026-12-30T12:00:00+08:00')
    page.goto((Path(__file__).resolve().parents[1]/'assets/index.html').as_uri())
    page.wait_for_timeout(350)
    page.screenshot(path='out/home.png')
    page.click('#secret')
    page.wait_for_selector('.comic img')
    assert page.evaluate('window.plays')==1
    page.get_by_text('再听一次').click()
    assert page.evaluate('window.plays')==2
    page.wait_for_timeout(380)
    page.screenshot(path='out/comic.png')
    page.click('.comic button')
    def cancel_outside():
        assert page.is_visible('#sheet')
        page.mouse.click(195,10)
        assert not page.is_visible('#sheet')

    page.click('.add')
    assert page.evaluate("document.activeElement.id==='value'")
    page.fill('#value','9')
    page.fill('#note','取消测试')
    sheet=page.locator('#sheet')
    sheet.evaluate('s=>Promise.all(s.getAnimations().map(a=>a.finished))')
    box=sheet.bounding_box()
    top=box['y']
    for point in [(195,top+14),(10,top+60),(380,top+60),(195,top+box['height']-12)]:
        page.mouse.click(*point)
        assert sheet.is_visible()
    page.locator('#note').hover()
    page.mouse.down()
    page.mouse.move(195,10,steps=5)
    page.mouse.up()
    assert sheet.is_visible()
    page.mouse.down()
    page.mouse.move(10,top+60,steps=5)
    page.mouse.up()
    cancel_outside()
    assert page.evaluate('Ledger.totalBills()')==0
    tank_state="""t=>[t.querySelector('g').getAttribute('transform'),t.style.borderColor,
      t.querySelector('b').textContent,...Array.from(t.querySelectorAll('path'),p=>p.getAttribute('fill'))]"""
    def check_tank(label,replay=False):
        initial=page.eval_on_selector('.tank',tank_state)
        assert initial[2]==label
        page.click('.tank')
        assert not page.is_visible('#sheet')
        if replay:
            page.wait_for_function("()=>document.querySelector('.tank b').textContent==='100%'")
            for _ in range(3):
                assert page.evaluate("""()=>{const old=tankAnim,t=old.tank;t.click()
                  return tankAnim!==old && t.querySelector('b').textContent===t.dataset.label &&
                    t.querySelector('g').getAttribute('transform')==='translate(0 '+t.dataset.y+')'}""")
        for full in (True,False):
            page.wait_for_function("""full=>{
              const t=document.querySelector('.tank.animating')
              if(!tankAnim||!t)return false
              const y=t.querySelector('g').transform.baseVal[0].matrix.f
              const red=full?'#ed7155':'#48b6a0'
              return (full?y<=-7:y>=107) && t.querySelector('b').textContent===(full?'100%':'0%') &&
                t.style.borderColor===(full?'rgb(237, 113, 85)':'rgb(72, 182, 160)') &&
                [...t.querySelectorAll('path')].every(p=>p.getAttribute('fill')===red)
            }""",arg=full)
        page.wait_for_selector(".tank.animating",state="detached")
        assert page.evaluate("tankAnim===null")
        assert not page.locator('.tank.animating,.tank path[transform],#sheet[open]').count()
        assert page.eval_on_selector('.tank',tank_state)==initial

    check_tank('＋')
    page.click('.gauge')
    page.fill('#cap','16')
    page.get_by_text('保存限额').click()
    page.click('.gauge')
    page.fill('#cap','99')
    cancel_outside()
    assert page.evaluate('Ledger.budget()')==1600
    page.click('.add')
    page.fill('#value','12.80')
    page.get_by_text("交通",exact=True).click()
    page.fill('#note','<b>地铁</b>')
    page.click('.primary')
    assert '12.80' in page.inner_text('.total')
    assert '−¥12.80 · <b>地铁</b>' in page.inner_text('#toast')
    assert '80%' in page.inner_text('.tank')
    page.screenshot(path='out/gauge.png')
    check_tank('80%',replay=True)
    initial=page.eval_on_selector('.tank',tank_state)
    page.emulate_media(reduced_motion='reduce')
    haptics=page.evaluate('window.haptics||0')
    page.click('.tank')
    assert page.evaluate('tankAnim===null && window.haptics')==haptics+1
    assert page.eval_on_selector('.tank',tank_state)==initial
    page.emulate_media(reduced_motion='no-preference')
    for action in ('refresh()', 'move(-1)', """
        Object.defineProperty(document,'hidden',{configurable:true,value:true})
        document.dispatchEvent(new Event('visibilitychange'))
        delete document.hidden
    """, 'tankAnim.tank.remove();await Promise.resolve()'):
        assert page.evaluate("""async()=>{document.querySelector('.tank').click()
          if(!tankAnim)return false
          const t=tankAnim.tank
          """+action+"""
          return tankAnim===null&&!t.classList.contains('animating')&&!t.querySelector('path[transform]')
        }""")
        page.evaluate("jumpToday()")
    page.click('.tank')
    assert page.evaluate('!!tankAnim')
    page.click('.gaugeBody')
    assert page.is_visible('#cap') and page.evaluate('tankAnim===null')
    assert page.eval_on_selector('.tank',tank_state)==initial
    page.fill('#cap','10')
    page.get_by_text('保存限额').click()
    assert '已超出 ¥ 2.80' in page.inner_text('.gauge')
    check_tank('128%')
    page.evaluate("Ledger.setBudget('',100);refresh()")
    check_tank('999%+')
    page.set_viewport_size(dict(width=320,height=700))
    for scheme in ('dark','light'):
        page.emulate_media(color_scheme=scheme)
        page.wait_for_function("dark=>document.documentElement.classList.contains('dark')===dark",arg=scheme=='dark')
        assert page.eval_on_selector('.gauge',"""g=>{
          const [a,b]=[...g.children].map(e=>e.getBoundingClientRect())
          return g.scrollWidth<=g.clientWidth && a.width===60 && a.height===60 &&
            a.right===b.left && Math.abs(a.top+30-b.top-b.height/2)<1 &&
            b.right<=g.getBoundingClientRect().right && g.getBoundingClientRect().right<=innerWidth
        }""")
    page.set_viewport_size(dict(width=390,height=844))
    page.evaluate("Ledger.setBudget('',1000);refresh()")
    assert '<b>地铁</b>' in page.inner_text('.bill')
    page.click('#stats')
    assert '100.0%' in page.inner_text('main') and '1笔' in page.inner_text('main')
    assert page.locator('.donut circle').count()>=2 and page.locator('.dailyBars i').count()>=28
    assert page.get_attribute('.art','preserveAspectRatio')=='xMaxYMax slice'
    assert page.text_content('.heroToday b')=='¥12.80'
    page.screenshot(path='out/stats.png')
    page.click('#home')
    page.click('.month button:first-child')
    assert '本月支出' not in page.inner_text('.card') and '本月限额' not in page.inner_text('.gauge')
    assert not page.locator('.heroToday').count()
    assert page.is_visible('#backToday')
    page.click('#backToday')
    assert '本月支出' in page.inner_text('.card') and not page.is_visible('#backToday')
    touch=page.context.new_cdp_session(page)
    def hold(move=False):
        box=page.locator('.bill').first.bounding_box()
        point=dict(x=box['x']+65,y=box['y']+25)
        touch.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[point]))
        if move:
            point['y']-=35
            touch.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[point]))
        page.wait_for_timeout(680)
        touch.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        page.wait_for_timeout(200)
    hold(True)
    assert not page.locator('.swiped,.swiping').count()
    assert not page.is_visible('#sheet')
    hold()
    assert '12.80' in page.inner_text('.removal')
    assert page.evaluate("""()=>{
      toast('即时反馈',120)
      const t=$('toast')
      return t.classList.contains('show') && t.innerText==='即时反馈' &&
        getComputedStyle(t).visibility==='visible' && getComputedStyle($('main')).animationName==='none'
    }""")
    page.locator("#toast").wait_for(state="hidden")
    assert page.evaluate("!$('toast').classList.contains('show') && getComputedStyle($('toast')).visibility==='hidden'")
    before=page.evaluate('Ledger.rows(0,Infinity)')
    cancel_outside()
    assert page.evaluate('Ledger.rows(0,Infinity)')==before
    hold()
    page.tap('#keep')
    assert page.locator('.bill').count()==1
    page.click('.bill')
    assert page.evaluate("document.activeElement.id==='value'")
    page.fill('#value','99')
    page.fill('#note','取消修改')
    cancel_outside()
    assert page.evaluate('Ledger.rows(0,Infinity)')==before
    page.click('.bill')
    page.click('#plus')
    page.fill('#value','100')
    page.click('.primary')
    assert '100.00' in page.inner_text('.income')
    assert '+¥100.00 · <b>地铁</b>' in page.inner_text('#toast')
    page.click('.bill')
    page.click('#delete')
    page.click('#delete')
    page.wait_for_selector('.empty')
    page.click('.add')
    assert not page.inner_text('#suggestion').strip()
    assert '根据备注自动分类' not in page.inner_text('#form')
    page.screenshot(path='out/add-clean.png')
    assert page.locator('#cats button').all_text_contents()=='餐饮 交通 购物 居家 服饰 食品 学习 通讯 娱乐 医疗 投资 其他'.split()
    assert not page.locator('.cardSheen').count()
    page.fill('#note','200 山姆')
    assert page.input_value('#value')=='200'
    assert '购物' in page.inner_text('#suggestion')
    page.fill('#note','吃KFC')
    assert page.input_value('#value')=='0.00'
    page.fill('#stamp','2026-12-30T19:30')
    assert '晚餐' in page.inner_text('#suggestion')
    page.fill('#value','7.25')
    page.get_by_text("购物",exact=True).click()
    page.fill('#note','KFC')
    assert '购物' in page.inner_text('#suggestion')
    page.get_by_text('恢复自动').click()
    assert '晚餐' in page.inner_text('#suggestion')
    page.screenshot(path='out/smart.png')
    page.click('.primary')
    assert '晚餐' in page.inner_text('.bill')
    page.fill('#search','餐饮')
    page.wait_for_timeout(220)
    hold()
    page.tap('#delete')
    assert page.inner_text('#delete')=='确认删除' and page.locator('.bill').count()==1
    page.tap('#delete')
    page.wait_for_selector('.empty')
    assert '0.00' in page.inner_text('.total')
    # Today excludes income, zero and yesterday. Exercise both themes and large totals.
    page.evaluate('''()=>{
      const heroRows=[[101,-1234,'餐饮','午餐',Date.now()],[102,500,'工资','工资',Date.now()],
            [103,0,'交通','公交',Date.now()],[104,-100,'购物','昨日',Date.now()-86400000]]
      for(const row of heroRows)Ledger.save(...row)
      go(0)
    }''')
    for width in [320,390]:
        page.set_viewport_size(dict(width=width,height=844))
        for scheme in ['dark','light']:
            page.emulate_media(color_scheme=scheme)
            assert page.evaluate('''()=>{
              syncTheme()
              const fits=()=>[document.body,...document.querySelectorAll('.heroMain,.total,.heroToday,.heroToday b')]
                .every(el=>el.scrollWidth<=el.clientWidth)
              if(!fits()||document.querySelector('.heroToday').textContent!=='今日支出¥12.34')return false
              Ledger.save(105,-99999999999,'餐饮','',Date.now());refresh()
              const large=fits()
              Ledger.remove(105);refresh()
              return large
            }''')
    def swipe(i,dx=-65):
        bill=page.locator(f'.bill[data-id="{i}"]')
        bill.scroll_into_view_if_needed()
        box=bill.bounding_box()
        x,y=box['x']+box['width']*.6,box['y']+30
        touch.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=y)]))
        for step in range(1,5):
            touch.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=x+dx*step/4,y=y)]))
        if dx in (-124,-180):
            page.wait_for_timeout(80)
            offset=page.evaluate('press.offset')
            assert abs(offset-(-94 if dx==-124 else -102))<.5, (dx,offset)
        touch.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        page.wait_for_timeout(230)
        assert not sheet.is_visible()
    assert not page.locator('.billDel:visible').count()
    for dx in (-124,-180):
        swipe(101,dx)
        assert page.locator('.swiped').count()==1
        swipe(101,65)
    swipe(101,-25)
    assert not page.locator('.swiped').count()
    def arm(i,click=False):
        swipe(i)
        button=page.locator(f'.swiped[data-id="{i}"] .billDel')
        assert button.inner_text()=='删除' and button.bounding_box()['width']==84
        count=page.locator('.bill').count()
        if click: button.click()
        else: button.tap()
        page.wait_for_timeout(230)
        assert page.locator('.bill').count()==count
        assert page.inner_text('.swiped.armed .billDel')=='确认删除'
        assert button.evaluate("""b=>{
          const style=getComputedStyle(b),box=b.getBoundingClientRect()
          const row=b.parentElement.querySelector('.bill').getBoundingClientRect()
          return box.width===104 && style.whiteSpace==='nowrap' && b.scrollWidth<=b.clientWidth &&
            box.right<=innerWidth && Math.abs(row.right-box.left)<1 && row.right>=180 &&
            style.backgroundColor===(b.closest('.dark')?'rgb(201, 49, 43)':'rgb(165, 28, 28)')
        }""")
    def disarmed():
        assert not page.locator('.billWrap.armed').count()
        assert all(t=='删除' for t in page.locator('.billDel').all_text_contents())
    page.set_viewport_size(dict(width=320,height=844))
    for scheme in ('dark','light'):
        page.emulate_media(color_scheme=scheme)
        page.evaluate('syncTheme()')
        arm(101)
        assert page.evaluate('Ledger.totalBills()')==4
        page.tap('.swiped .bill')
        assert not sheet.is_visible() and not page.locator('.swiped').count()
        disarmed()
    page.set_viewport_size(dict(width=390,height=844))
    arm(101)
    swipe(102)
    disarmed()
    assert page.locator('.swiped').count()==1 and page.is_visible('.swiped[data-id="102"] .billDel')
    swipe(102,65)
    assert not page.locator('.swiped').count()
    arm(101,click=True)
    swipe(101,30)
    disarmed()
    assert page.is_visible('.swiped .billDel')
    page.tap('.swiped .billDel')
    page.wait_for_timeout(230)
    swipe(101,85)
    disarmed()
    assert not page.locator('.swiped').count()
    arm(101)
    page.tap('#count')
    disarmed()
    assert not sheet.is_visible() and not page.locator('.swiped').count()
    swipe(101)
    # Non-cancelable touchend must leave the single click to the browser.
    page.eval_on_selector('.swiped .billDel',"""b=>{
      const r=b.getBoundingClientRect()
      const t=new Touch({identifier:7,target:b,clientX:r.x+30,clientY:r.y+30})
      b.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t]}))
      b.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[t]}))
    }""")
    disarmed()
    page.tap('.swiped .billDel')
    assert page.inner_text('.swiped.armed .billDel')=='确认删除'
    assert page.text_content('.heroToday b')=='¥12.34' and page.evaluate('Ledger.totalBills()')==4
    page.wait_for_timeout(230)
    page.tap('.swiped .billDel')
    assert page.inner_text('#toast')=='已删除' and page.text_content('.heroToday b')=='¥0.00'
    assert page.text_content('.total')=='¥1.00' and page.evaluate('Ledger.totalBills()')==3
    today=page.locator('.dayToggle[data-day="2026-12-30"]')
    assert page.locator('.dayToggle[aria-expanded=true]').count()==2
    today.click()
    assert today.get_attribute('aria-expanded')=='false' and today.locator('.dayCnt').inner_text()=='2 笔'
    assert page.locator('.bill').count()==1 and '昨日' in page.inner_text('.bill')
    today.click()
    assert page.locator('.bill').count()==3
    today.click()
    page.fill('#search','公交')
    page.wait_for_selector('.bill[data-id="103"]')
    assert today.get_attribute('aria-expanded')=='true'
    page.fill('#search','')
    page.wait_for_selector('.dayCnt')
    assert today.get_attribute('aria-expanded')=='false'
    page.click('.add')
    page.fill('#value','8')
    page.click('#quickSave')
    page.wait_for_selector('.fxCanvas')
    assert today.get_attribute('aria-expanded')=='true' and page.locator('.bill.condensing').count()==1
    assert not page.locator('.billDel:visible').count()
    page.wait_for_selector('.fxCanvas',state='detached')
    assert not page.locator('.billWrap[style],.bill[style]').count()
    page.evaluate('JSON.parse(Ledger.rows(0,Infinity)).forEach(r=>Ledger.remove(r[0]));go(0)')
    page.click('#auto')
    page.wait_for_selector('.link')
    settings_page=page.inner_text('main')
    page.click('#home')
    page.click('#settings')
    assert page.inner_text('main')==settings_page and page.is_visible('#settings.active')
    titles=['通知识别','悬浮窗权限','后台弹出界面','开机自启动','付款成功页识别','通知提醒兜底','入账方式','付款弹窗时间','首页月卡 3D 视差','首页月卡时段天色','微震动触感反馈','新增支出特效','删除条目特效','通知栏常驻概览','模拟付款测试','识别诊断','数据备份与恢复（CSV）','识别范围','关于苹果小账本']
    offsets=[settings_page.index(t) for t in titles]
    assert offsets==sorted(offsets)
    page.screenshot(path='out/settings-top.png')
    assert page.is_visible('#review.active')
    assert '已开启' in page.inner_text('#toggleNoticeFx')
    assert page.inner_text('#toggleNoticeFx small')=='在下拉通知栏置顶静默显示本月/今日支出与预算，点击直达记一笔'
    # Default-on without permission: grant directly or opt out independently.
    page.evaluate("Ledger.canNotify=()=>false;Ledger.settings=t=>window.settingsTarget=t;syncResume()")
    assert '去授权' in page.inner_text('#toggleNoticeFx')
    page.click('#toggleNoticeFx')
    assert page.evaluate("settingsTarget===4&&Ledger.getPref('fx_notice','1')==='1'")
    page.evaluate("window.settingsTarget=null;syncResume()")
    page.click('#disableNoticeFx')
    assert page.evaluate("settingsTarget===null")
    assert not page.is_visible('#disableNoticeFx')
    assert page.evaluate("Ledger.getPref('fx_notice','1')")=='0'
    page.evaluate("delete fxMem.fx_notice;go(0);go(2)")
    assert '已关闭' in page.inner_text('#toggleNoticeFx')
    page.click('#toggleNoticeFx')
    assert page.evaluate("settingsTarget===4&&Ledger.getPref('fx_notice','0')==='1'")
    assert '未授通知' in page.inner_text('#toggleNoticeFx')
    assert '请先在系统设置中开启通知权限' in page.inner_text('#toast')
    page.evaluate("Ledger.canNotify=()=>true;delete Ledger.settings;syncResume()")
    assert '已开启' in page.inner_text('#toggleNoticeFx')
    assert not page.is_visible('#disableNoticeFx')
    page.click('#toggleNoticeFx')
    assert '已关闭' in page.inner_text('#toggleNoticeFx')
    page.click('#toggleNoticeFx')
    assert '已开启' in page.inner_text('#toggleNoticeFx')
    page.click('#toggleCardFx')
    assert '已关闭' in page.inner_text('#toggleCardFx')
    assert page.evaluate("Ledger.getPref('fx_card','1')")=='0'
    page.click('#toggleCardFx')
    assert '已开启' in page.inner_text('#toggleCardFx')
    assert page.evaluate("Ledger.getPref('fx_card','1')")=='1'
    page.click('.skyChip[data-sky-opt="evening"]')
    assert page.evaluate("Ledger.getPref('fx_sky','auto')")=='evening'
    page.click('.skyChip[data-sky-opt="auto"]')
    assert page.evaluate("Ledger.getPref('fx_sky','auto')")=='auto'
    page.click('#toggleHaptic')
    assert '已关闭' in page.inner_text('#toggleHaptic')
    page.click('#toggleHaptic')
    assert '已开启' in page.inner_text('#toggleHaptic')
    def check_fx(kind,mode,label):
        selected=page.locator(f'#{kind}FxRow .skyChip.active')
        assert selected.all_text_contents()==[label] and selected.get_attribute(f'data-{kind}-fx')==mode
    check_fx('insert','1','粒子凝聚')
    check_fx('delete','collapse','几何坍缩')
    assert page.evaluate("deleteFxMode()")=='collapse'
    for kind,mode,label in [('insert','0','关闭'),('insert','1','粒子凝聚'),
                            ('delete','shatter','空间破碎'),('delete','off','关闭'),('delete','collapse','几何坍缩')]:
        page.click(f'#{kind}FxRow [data-{kind}-fx="{mode}"]')
        check_fx(kind,mode,label)
        assert page.evaluate("key=>Ledger.getPref(key,'')",'fx_'+kind)==mode
        page.evaluate("key=>{delete fxMem[key];refresh()}",'fx_'+kind)
        check_fx(kind,mode,label)
    page.evaluate("setDeleteFx('invalid');setInsertFx('invalid')")
    assert page.evaluate("Ledger.getPref('fx_delete')==='collapse'&&Ledger.getPref('fx_insert')==='1'")
    page.set_viewport_size(dict(width=320,height=700))
    for scheme in ('dark','light'):
        page.emulate_media(color_scheme=scheme)
        page.evaluate('syncTheme()')
        assert page.evaluate("""document.documentElement.scrollWidth<=320 &&
          [...document.querySelectorAll('#insertFxRow,#deleteFxRow,.skyChips,.skyChip')].every(el=>
            el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=320)""")
    page.set_viewport_size(dict(width=390,height=844))
    page.locator('#exportBox').scroll_into_view_if_needed()
    page.click('#exportCsv')
    assert page.evaluate('window.exported')==1
    page.evaluate('''()=>{
      window.preview={id:'batch',name:'<b>账本</b>.csv',version:2,encoding:'UTF-8',total:4,add:1,duplicates:1,
        conflicts:1,errors:1,issues:['第 3 行 · 日期无效'],out:200,income:0,pins:1,zero:0,future:1,start:0,end:1000}
      Ledger.importCsv=()=>previewCsv(preview)
      Ledger.finishCsv=(id,ok)=>window.finished=[id,ok]
    }''')
    assert '已导出 0 笔记录到 CSV' in page.inner_text('#toast')
    page.wait_for_timeout(150)
    page.screenshot(path='out/settings-export.png')
    page.click('#importCsv')
    assert page.is_disabled('#confirmCsv') and '第 3 行' in page.inner_text('.csvPreview')
    assert '<b>账本</b>' in page.inner_text('.csvPreview')
    page.evaluate('back()')
    page.wait_for_timeout(100)
    assert page.evaluate("window.finished && !finished[1]")
    page.evaluate('preview.errors=0;preview.total=3')
    page.click('#importCsv')
    assert '确认导入 1 笔' in page.inner_text('#confirmCsv')
    page.click('#confirmCsv')
    page.wait_for_timeout(100)
    assert page.evaluate("finished[0]==='batch' && finished[1]")
    page.locator('#aboutBtn').scroll_into_view_if_needed()
    page.wait_for_timeout(150)
    page.screenshot(path='out/settings-about-btn.png')
    page.click('#aboutBtn')
    page.wait_for_selector('.about')
    about_text=page.inner_text('.about')
    for expected in ('苹果小账本','2.4.2','Build 47','cn.pingguo.ledger','Yukai Ping','pingyukai@foxmail.com'):
        assert expected in about_text, expected
    page.wait_for_timeout(250)
    page.screenshot(path='out/about.png')
    page.click('.aboutCopy')
    assert page.evaluate('window.copied')=='pingyukai@foxmail.com'
    assert '已复制邮箱' in page.inner_text('.aboutCopy')
    page.click('.aboutActions .primary')
    assert not page.is_visible('#sheet')
    page.click('#review')
    assert page.input_value('#waitTime')=='0.2' and page.input_value('#closeTime')=='0'
    page.get_by_text('保存时间').click()
    assert page.evaluate('Ledger.delay()')==200 and not page.inner_text('#timingError')
    page.fill('#waitTime','0')
    page.fill('#closeTime','0')
    page.get_by_text('保存时间',exact=True).click()
    assert page.input_value('#waitTime')=='0' and page.input_value('#closeTime')=='0'
    page.fill('#waitTime','61')
    page.get_by_text('保存时间',exact=True).click()
    assert '60' in page.inner_text('#timingError')
    page.fill('#waitTime','1.5')
    page.fill('#closeTime','15')
    page.evaluate('refresh()')
    assert page.input_value('#waitTime')=='1.5' and page.input_value('#closeTime')=='15'
    page.get_by_text('保存时间',exact=True).click()
    assert page.input_value('#waitTime')=='1.5'
    page.screenshot(path='out/settings.png')
    page.click('#automatic')
    assert page.is_visible('#automatic.active') and page.input_value('#closeTime')=='15'
    page.click('#review')
    assert page.is_visible('#review.active') and page.input_value('#closeTime')=='15'
    page.click('.tools button:first-child')
    page.select_option('#channel',label='支付宝')
    page.select_option('#mode',label='付款成功页')
    page.click('.wide')
    assert '12.80' in page.inner_text('#report')
    page.screenshot(path='out/simulation.png')
    page.select_option('#mode',label='金额隐藏')
    page.click('.wide')
    assert '已跳过' in page.inner_text('#report')
    page.get_by_text('查看真实服务诊断',exact=False).click()
    page.evaluate("""()=>{
      const review=Ledger.review
      Ledger.review=()=>false
      Ledger.pending=()=>JSON.stringify([[Date.now(),0,'交通'],[Date.now(),100,'购物']])
      checkPending()
      Ledger.review=review
    }""")
    assert '¥ 0.00（免密/抵扣）' in page.inner_text('#pending')
    assert page.locator('#pending button').all_text_contents()==['待确认','补记']
    assert '已连接' in page.inner_text('main') and '1000' in page.inner_text('main')
    page.evaluate("""()=>{
      const ts=new Date('2026-12-30T17:15:08').getTime()
      const list=[[ts,'支付宝','确认窗','悬浮窗未获焦点，将自动重试 (1/5)']]
      for(let i=1;i<65;i++)list.push([ts-i*60000,'微信','通知','已自动记账'])
      list[1].push('标题：<b>私密商户</b>\\n正文：已支付¥987.65 & '+ 'X'.repeat(300))
      Ledger.diagnostics=()=>JSON.stringify([true,true,list])
      Ledger.diagnose=()=>JSON.stringify({notifyGrant:true,notifyLive:true,accessGrant:false,accessLive:false,overlay:false,canNotify:true,channelOk:true,batteryOk:false,review:true,prompts:true,delay:200,timeout:0,pending:1,device:'Xiaomi 24031PN0DC · Android 15 (API 35)'})
      refresh()
    }""")
    assert '共 65 条' in page.inner_text('main')
    assert '2026-12-30 17:15:08' in page.inner_text('.event')
    assert page.locator('.event').count()==50
    detail='标题：<b>私密商户</b>\n正文：已支付¥987.65 & '+'X'*300
    assert not page.locator('.event').first.locator('.eventDetail').count()
    assert not page.locator('.eventDetail b').count()
    preview=page.locator('.eventPreview')
    assert preview.is_visible() and preview.text_content()==detail.replace('\n',' · ')
    raw=page.locator('.eventRaw')
    for width in (320,390):
        page.set_viewport_size(dict(width=width,height=844))
        for scheme in ('dark','light'):
            page.emulate_media(color_scheme=scheme)
            page.evaluate('syncTheme()')
            assert raw.is_hidden() and preview.evaluate("e=>getComputedStyle(e).whiteSpace==='nowrap' && e.scrollWidth>e.clientWidth")
            for expanded in (False,True):
                if expanded:
                    page.click('.eventSummary')
                    assert raw.is_visible() and raw.text_content()==detail
                assert page.evaluate("""[document.documentElement,...document.querySelectorAll('.event,.eventDetail,.eventSummary,.eventRaw')].every(e=>e.scrollWidth<=e.clientWidth)""")
            page.click('.eventCopy')
            assert page.evaluate('window.copied')==detail
            page.click('.eventSummary')
    page.click('#diagMore')
    assert page.locator('.event').count()==65
    page.click('#runDiagnose')
    diag_text=page.inner_text('#diagResult')
    for expected in ('发现 2 项关键问题','悬浮窗权限','近期弹窗异常','省电与后台保活','Xiaomi 24031PN0DC'):
        assert expected in diag_text, expected
    page.wait_for_timeout(150)
    page.screenshot(path='out/diagnosis.png')
    page.click('#copyDiag')
    assert all(x not in page.evaluate('window.copied') for x in ('私密商户','<b>','正文：','987.65','XXXXX'))
    assert '苹果小账本 v2.4.2' in page.evaluate('window.copied') and '悬浮窗未获焦点' in page.evaluate('window.copied')
    page.evaluate("""()=>{
      const ts=new Date('2026-12-30T17:15:10').getTime()
      Ledger.diagnostics=()=>JSON.stringify([true,true,[[ts,'支付宝','确认窗','后台悬浮窗已获得焦点'],[ts-2000,'支付宝','确认窗','悬浮窗未获焦点，将自动重试 (1/5)']]])
      refresh()
    }""")
    assert '近期弹窗异常' not in page.inner_text('#diagResult')
    page.click('#home')
    page.wait_for_selector('.empty')
    page.evaluate("""()=>{Ledger.inbox=()=>3;Ledger.pendingRows=()=>JSON.stringify([[1,'微信',Date.now(),0,''],[2,'支付宝',Date.now(),1234,'购物'],[3,'支付宝',Date.now(),0,'交通']]);refresh()}""")
    assert page.inner_text('.pendingBadge')=='3'
    assert page.locator('.pendingBanner').bounding_box()['y']<page.locator('.gauge').bounding_box()['y']
    page.wait_for_timeout(400)
    page.screenshot(path='out/pending-home.png')
    page.click('.pendingBanner')
    assert page.locator('.pending').count()==3
    assert '12.34' in page.inner_text('main') and '填写金额' in page.inner_text('main') and '¥ 0.00（免密/抵扣）' in page.inner_text('main')
    page.screenshot(path='out/pending-list.png')
    page.evaluate('()=>{Ledger.inbox=()=>0;go(0)}')
    assert not page.locator('.pendingBadge,.pendingBanner').count()
    page.evaluate("""()=>{Ledger.rows=()=>JSON.stringify(Array.from({length:120},(_,i)=>[i+1,i===0?-123456:-100,'餐饮',i===110?'地铁':'咖啡','微信',Date.now()]));refresh()}""")
    assert '1,234.56' in page.inner_text('.bill >> nth=0')
    assert page.locator('.bill').count()==50
    page.click('.dayToggle')
    page.click('.more')
    assert page.inner_text('.dayCnt')=='100 笔' and not page.locator('.bill').count()
    page.click('.dayToggle')
    assert page.locator('.bill').count()==100
    page.fill('#search','地铁')
    page.wait_for_timeout(250)
    assert page.locator('.bill').count()==1
    page.set_viewport_size(dict(width=320,height=680))
    assert page.locator('nav button').all_text_contents()==['＋ 记一笔','账本','统计','设置']
    assert page.evaluate("document.querySelector('nav').scrollWidth<=320")
    page.screenshot(path='out/narrow.png')
    assert page.evaluate('document.body.scrollWidth<=320')
    page.click('#settings')
    assert page.evaluate('document.body.scrollWidth<=320')
    page.click('#aboutBtn')
    page.wait_for_selector('.about')
    assert page.evaluate("document.getElementById('sheet').scrollWidth<=document.getElementById('sheet').clientWidth")
    page.wait_for_timeout(220)
    page.screenshot(path='out/about-narrow.png')
    page.click('.aboutActions .primary')
    page.emulate_media(color_scheme='dark')
    page.set_viewport_size(dict(width=390,height=844))
    page.click('#home')
    page.wait_for_timeout(200)
    page.screenshot(path='out/home-dark.png')
    page.click('#settings')
    page.wait_for_timeout(200)
    page.screenshot(path='out/settings-dark.png')
    page.evaluate("""()=>{Ledger.inbox=()=>1;Ledger.pendingRows=()=>JSON.stringify([[2,'支付宝',Date.now(),123456,'购物']]);go(5)}""")
    page.wait_for_timeout(200)
    page.screenshot(path='out/pending-dark.png')
    # Test Year Heatmap, 24h Clock Ring & 3D Parallax
    page.emulate_media(color_scheme='light')
    page.evaluate("""()=>{
      Ledger.inbox=()=>0
      const base=new Date(2026,11,30,12,0).getTime()
      const sample=[
        [101,-4850,'餐饮·晚餐','海底捞火锅','微信',new Date(2026,11,30,19,20).getTime()],
        [102,-12800,'购物','山姆超市采购','支付宝',new Date(2026,11,28,15,10).getTime()],
        [103,-600,'交通','早高峰地铁','微信',new Date(2026,11,28,8,25).getTime()],
        [104,-3200,'餐饮·饮品甜点','星巴克拿铁','支付宝',new Date(2026,11,25,14,40).getTime()],
        [105,-8900,'娱乐','电影票与爆米花','微信',new Date(2026,11,22,21,15).getTime()],
        [106,-21000,'居家','电费充值','支付宝',new Date(2026,11,18,10,5).getTime()],
        [107,-5600,'医疗','药店买药','微信',new Date(2026,11,12,18,30).getTime()],
        [108,-15800,'学习','技术书籍','支付宝',new Date(2026,11,5,23,10).getTime()],
        [109,-1800,'餐饮·早餐','豆浆油条','微信',new Date(2026,10,20,7,45).getTime()],
        [110,-6500,'交通','高铁票','支付宝',new Date(2026,9,15,11,30).getTime()]
      ]
      Ledger.rows=(s,e)=>JSON.stringify(sample.filter(x=>x[5]>=s&&x[5]<e))
      go(1)
    }""")
    # Category overview: sample several dates and seven parent categories.
    page.set_viewport_size(dict(width=320,height=680))
    page.emulate_media(color_scheme='dark')
    assert page.locator('.statCard[role=button][tabindex="0"]').count()==4
    assert page.locator('.donutCenter b').all_text_contents()==['¥48.50','¥727.50']
    assert '本日支出分析' in page.inner_text('main') and '本月支出分析' in page.inner_text('main')
    assert page.locator('.donutBox').first.locator('.legendRow span').all_text_contents()==['餐饮']
    assert page.locator('.legendRow').count()==6 and page.locator('.bar div').count()==7
    assert page.evaluate('''()=>{
      const original=Ledger.rows
      try{
        const list=[[1,500,'工资','','',Date.now()],[2,0,'购物','','',Date.now()]]
        Ledger.rows=()=>JSON.stringify(list)
        for(const count of [1,2]){
          refresh()
          const empty=document.querySelector('.emptyDonut')
          if(!empty||empty.hasAttribute('data-anim')||!empty.textContent.includes('今日暂无支出')||
             empty.querySelector('b').textContent!=='¥0.00'||document.querySelectorAll('.donutBox').length!==count)return false
          empty.click()
          if(statAnimations.size)return false
          list.push([3,-100,'餐饮','','',+new Date(2026,11,1)])
        }
        return true
      }finally{Ledger.rows=original;refresh()}
    }''')
    assert page.evaluate('statAnimations.size===0 && document.body.scrollWidth<=320')
    snapshot="""()=>Array.from(document.querySelectorAll('.statCard'),c=>[
      c.textContent,c.querySelector('svg')?.outerHTML,
      Array.from(c.querySelectorAll('.dailyBars i,.bar div'),x=>[x.style.height,x.style.width,x.style.transform])
    ])"""
    final_cards=page.evaluate(snapshot)
    def check_stat_finish():
        assert page.evaluate("""async ()=>{
          const start=performance.now()
          while(statAnimations.size && performance.now()-start<1200)await new Promise(requestAnimationFrame)
          return !statAnimations.size
        }""")
        assert page.evaluate(snapshot)==final_cards
    for index,kind in enumerate(('donut','donut','daily','bars')):
        mid=page.evaluate("""async ([index,kind])=>{
          const c=document.querySelectorAll('.statCard')[index]
          const arc=c.querySelector('circle[stroke-dasharray]')
          const dash=()=>[...c.querySelectorAll('circle[stroke-dasharray]')].reduce(
            (sum,x)=>sum+parseFloat(x.getAttribute('stroke-dasharray')),0)
          const target=arc&&dash()
          c.click()
          const zero=[...c.querySelectorAll('[data-cents]')].every(x=>x.textContent.endsWith('0.00'))
          const start=performance.now()
          while(performance.now()-start<100)await new Promise(requestAnimationFrame)
          const amounts=[...c.querySelectorAll('[data-cents]')].map(x=>parseFloat(x.textContent.slice(1))*100/x.dataset.cents)
          const growing=v=>v>0&&v<1
          if(!zero||!growing(amounts[0])||statAnimations.size!==1||document.body.scrollWidth>320)return false
          if(arc)return amounts.every(growing)&&growing(dash()/target)&&
            (!index||c.querySelector('circle:last-child').getAttribute('visibility')==='hidden')
          const daily=kind==='daily',items=c.querySelectorAll(daily?'.dailyBars i':'.bar div')
          const scale=x=>parseFloat(x.style.transform.split('(')[1])
          if(!items[0].style.transform.startsWith(daily?'scaleY':'scaleX')||
             !growing(scale(items[0]))||scale(items[items.length-1])!==0)return false
          const pct=c.querySelector('[data-pct]')
          return daily||(growing(parseFloat(pct.textContent)/pct.dataset.pct)&&c.textContent.includes('实付 1笔'))
        }""",[index,kind])
        assert mid, kind
        during=page.evaluate(snapshot)
        assert all(during[i]==final_cards[i] for i in range(4) if i!=index)
        check_stat_finish()
    page.locator('.donutBox').first.press('Enter')
    page.locator('.donutBox').last.press('Space')
    assert page.evaluate("""()=>{
      const [c,m]=document.querySelectorAll('.donutBox'),old=statAnimations.get(c),other=statAnimations.get(m)
      c.click()
      return old&&other&&statAnimations.get(m)===other&&statAnimations.size===2&&old!==statAnimations.get(c)&&c.querySelector('b').textContent==='¥0.00'
    }""")
    check_stat_finish()
    page.emulate_media(reduced_motion='reduce')
    page.evaluate("document.querySelectorAll('.statCard').forEach(c=>c.click())")
    assert page.evaluate('statAnimations.size')==0 and page.evaluate(snapshot)==final_cards
    page.emulate_media(reduced_motion='no-preference')
    # Large amounts must not push rows onto new lines during the replay.
    for count in (1,12):
        assert page.evaluate("""async n=>{
          const original=Ledger.rows
          Ledger.rows=()=>JSON.stringify(Array.from({length:n},(_,i)=>
            [i,-1234567-i,'分类'+i,'','',new Date(2026,11,i+1).getTime()]))
          refresh()
          Ledger.rows=original
          const c=document.querySelector('[data-anim=bars]')
          const height=c.offsetHeight,final=c.textContent,start=performance.now()
          c.click()
          if(statAnimations.size!==1)return false
          while(statAnimations.size){
            await new Promise(requestAnimationFrame)
            if(c.offsetHeight!==height||document.body.scrollWidth>320||performance.now()-start>1200)return false
          }
          refresh()
          return c.textContent===final && performance.now()-start>=680
        }""",count)
    page.emulate_media(color_scheme='light')
    page.set_viewport_size(dict(width=390,height=844))
    assert page.evaluate("""async ()=>{
      const play=()=>document.querySelectorAll('.statCard').forEach(c=>c.click())
      play()
      if(statAnimations.size!==4)return false
      document.querySelector('.donutBox').remove()
      await Promise.resolve()
      if(statAnimations.size)return false
      refresh()
      play()
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
      if(statAnimations.size)return false
      play()
      move(-1)
      if(statAnimations.size||document.querySelectorAll('.donutBox').length!==1||document.querySelector('.donutCenter b').textContent!=='¥18.00')return false
      play()
      move(1)
      return statAnimations.size===0
    }""")
    assert page.evaluate(snapshot)==final_cards
    # Keyboard replay can scroll the second donut into view. Tilt requires a visible hero.
    page.evaluate('window.scrollTo(0,0)')
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
    assert page.evaluate('window.sensor===true')
    page.evaluate('onTilt(3.2, 4.5)')
    page.wait_for_timeout(160)
    assert page.evaluate("""()=>{
      const before=sensorChanges,hero=card
      Ledger.isDark=()=>true;syncTheme()
      const dark=getComputedStyle(document.body).backgroundColor
      Ledger.isDark=()=>false;syncTheme()
      delete Ledger.isDark
      if(dark!=='rgb(15, 23, 20)'||getComputedStyle(document.body).backgroundColor!=='rgb(244, 246, 241)'||!hero.isConnected)return false
      refresh()
      return sensorChanges===before&&sensor&&card!==hero
    }""")
    page.wait_for_timeout(80)
    assert 'perspective' in (page.get_attribute('.card','style') or '')
    # Verify all 6 time-of-day hero scenes & hour mapping render cleanly while tilted
    assert page.evaluate('[0,5,6,10,11,13,14,16,17,19,20,23].map(h=>currentSkyKey(h))')==['dawn','dawn','morning','morning','noon','noon','afternoon','afternoon','evening','evening','night','night']
    for sky_k in ('dawn','morning','noon','afternoon','evening','night'):
        page.evaluate(f"setSkyMode('{sky_k}')")
        page.evaluate('onTilt(3.2, 4.5)')
        page.wait_for_timeout(80)
        assert page.get_attribute('.art','data-sky')==sky_k
        page.locator('.card').screenshot(path=f'out/sky-{sky_k}.png')
    page.evaluate("setSkyMode('auto')")
    assert page.locator('.subTabs button').all_text_contents()==['分类总览','全年洞察','实验统计']
    page.click('#sv0')
    page.click('#sv1')
    page.wait_for_selector('.clockSvg')
    assert page.locator('.heatCell').count()>=365
    assert page.locator('.clockSvg line').count()==24
    # Regression: clicking a bill from another month (Nov 20) in year heatmap must populate edit sheet!
    page.click('.heatCell[data-day="2026-11-20"]')
    assert '豆浆油条' in page.inner_text('#heatDetail')
    page.click('.heatBill')
    page.wait_for_selector('#value')
    assert page.input_value('#value')=='18.00' and page.input_value('#note')=='豆浆油条'
    page.evaluate('back()')
    # Regression: pure-integer toCents precision
    assert page.evaluate("[toCents('0.01'),toCents('0.1'),toCents('19.99'),toCents('9999999.99')]")==[1,10,1999,999999999]
    # Regression: switching to an empty past year (2025) must select 2025-01-01 with year label, not today's 2026 date!
    page.evaluate('month=new Date(2025,5,1);refresh()')
    assert page.evaluate('yearCache.selected')=='2025-01-01'
    assert page.locator('.heatCell.sel[data-day="2025-01-01"]').count()==1
    assert '2025年1月1日' in page.inner_text('#heatDetail')
    # Regression: future date must show '未到该日', NOT '零消费日'
    page.evaluate('month=new Date(2027,0,1);refresh()')
    assert '未到该日' in page.inner_text('#heatDetail') and '零消费日' not in page.inner_text('#heatDetail')
    # Regression: single-expense year must highlight that peak day at lv4, not pale lv1
    page.evaluate("""()=>{
      const orig=Ledger.rows
      Ledger.rows=(s,e)=>JSON.stringify([[999,-50000,'购物','单笔测试','微信',new Date(2024,5,15,12,0).getTime()]].filter(x=>x[5]>=s&&x[5]<e))
      month=new Date(2024,5,1);refresh()
      window._origRows=orig
    }""")
    assert page.locator('.heatCell.lv4[data-day="2024-06-15"]').count()==1
    page.evaluate('Ledger.rows=window._origRows;month=new Date(2026,11,1);refresh()')
    page.wait_for_timeout(200)
    page.screenshot(path='out/stats-insights.png')
    page.locator('.clockCard').scroll_into_view_if_needed()
    page.wait_for_timeout(120)
    page.screenshot(path='out/stats-clock.png')
    page.locator('.heatCell.lv0').first.click()
    assert '零消费日' in page.inner_text('#heatDetail')
    page.emulate_media(color_scheme='dark')
    page.wait_for_timeout(180)
    page.screenshot(path='out/stats-insights-dark.png')
    page.set_viewport_size(dict(width=320,height=680))
    page.click('#sv1')
    assert page.evaluate('document.body.scrollWidth<=320')
    # Test Experimental Analytics Lab (实验性统计功能) + Memo Autocomplete & Learning
    page.emulate_media(color_scheme='light')
    page.set_viewport_size(dict(width=390,height=844))
    page.evaluate("""()=>{
      const labSample=[
        [201,1500000,'工资','月薪到账','手动',new Date(2026,11,1,10,0).getTime()],
        [202,-300000,'居家','房租','微信',new Date(2026,11,2,9,0).getTime()],
        [203,-300000,'居家','房租','微信',new Date(2026,10,2,9,0).getTime()],
        [204,-300000,'居家','房租','微信',new Date(2026,9,2,9,0).getTime()],
        [205,-1800,'餐饮·饮品甜点','瑞幸咖啡','支付宝',new Date(2026,11,3,9,15).getTime()],
        [206,-1900,'餐饮·饮品甜点','瑞幸咖啡','支付宝',new Date(2026,11,8,9,20).getTime()],
        [207,-2100,'餐饮·饮品甜点','瑞幸咖啡','微信',new Date(2026,11,14,14,10).getTime()],
        [208,-4800,'餐饮·晚餐','楼下老王面馆','微信',new Date(2026,11,12,19,30).getTime()],
        [209,-4600,'餐饮·晚餐','楼下老王面馆','微信',new Date(2026,11,20,19,10).getTime()],
        [210,-128000,'购物','山姆会员店采购','支付宝',new Date(2026,11,19,16,0).getTime()],
        [211,-8500,'娱乐','周末电影','微信',new Date(2026,11,19,20,30).getTime()],
        [212,-2400,'餐饮·午餐','楼下老王面馆','微信',new Date(2026,10,15,12,30).getTime()],
        [213,-26000,'购物','日用品','支付宝',new Date(2026,10,10,15,0).getTime()],
        [215,-3000,'购物','小"店&茶','微信',new Date(2026,11,15).getTime()],
        [216,-1800,'餐饮','瑞幸咖啡','微信',new Date(2026,10,15).getTime()],
        [217,-1800,'餐饮','瑞幸咖啡','微信',new Date(2026,9,15).getTime()],
        [214,-22000,'购物','秋装外套','支付宝',new Date(2026,9,12,15,0).getTime()]
      ]
      Ledger.budget=()=>500000
      Ledger.rows=(s,e)=>{window.queries++;return JSON.stringify(labSample.filter(x=>x[5]>=s&&x[5]<e))}
      month=new Date(2026,11,1);go(1);window.queries=0
    }""")
    page.click('#sv2')
    assert page.evaluate('window.queries')==1
    page.evaluate('window.hero=document.querySelector(".card");syncResume()')
    assert page.evaluate('hero.isConnected && window.queries===1')
    page.wait_for_selector('.labBanner')
    lab_text=page.inner_text('main')
    for expected in ('实验性统计功能','预算燃尽与月底预测','近 6 个月趋势与环比','桑基流向图','大额 Top 5 集中度','拿铁因子','消费习惯与生活结构','恩格尔系数','常去商户 / 备注聚合榜','固定开支雷达与异常体检','房租','离线账单总结海报'):
        assert expected in lab_text, expected
    page.screenshot(path='out/lab-top.png')
    # Interactive Sankey click
    page.locator('.skFlow').first.click()
    assert '占 ' in page.inner_text('#sankeyInfo')
    assert '周期常购' in lab_text and '刚性固定开支约 ¥ 3,000.00' in lab_text
    page.evaluate("setLatteCap(2000);setLabMemoScope('3m')")
    page.locator('#merchants .heatBill',has_text='小"店&茶').click()
    assert '「小"店&茶」明细' in page.inner_text('#merchants')
    page.evaluate("setLabMemoScope('month')")
    assert page.evaluate('hero.isConnected && window.queries===1')
    # Interactive Merchant drill-down & click-to-edit
    page.locator('.labCard:has-text("常去商户") .heatBill:has-text("瑞幸咖啡")').click()
    assert '「瑞幸咖啡」明细' in page.inner_text('main')
    page.locator('.labCard:has-text("常去商户") .heatDetail .heatBill').first.click()
    page.wait_for_selector('#value')
    assert page.input_value('#note')=='瑞幸咖啡'
    page.evaluate('back()')
    # Poster mask toggle & PNG export
    page.locator('#posterCanvas').scroll_into_view_if_needed()
    page.wait_for_timeout(150)
    page.screenshot(path='out/lab-poster.png')
    assert page.evaluate('!window.sensor && $("posterCanvas").width===340 && $("posterCanvas").height===470')
    assert page.evaluate("""()=>{
      $('posterMaskBtn').click()
      const ctx=$('posterCanvas').getContext('2d')
      return !posterObserver&&ctx.getImageData(170,235,1,1).data[3]>0
    }""")
    assert page.evaluate('hero.isConnected && window.queries===1')
    page.evaluate("setPosterOpt('scope','year');setLabMemoScope('year');setPosterOpt('scope','month')")
    assert page.evaluate('hero.isConnected && window.queries===2')
    assert '已脱敏' in page.inner_text('#posterMaskBtn')
    page.click('#savePosterBtn')
    assert page.evaluate('window.exportedPng && window.exportedPng.len > 1000')
    assert page.evaluate('window.exportedPng.size')==[0,0,2,168,0,0,3,172]
    # Narrow 320px & dark mode check for Experimental Lab
    page.set_viewport_size(dict(width=320,height=680))
    assert page.evaluate('document.body.scrollWidth<=320')
    page.emulate_media(color_scheme='dark')
    page.set_viewport_size(dict(width=390,height=844))
    page.evaluate('window.scrollTo(0,0)')
    page.wait_for_timeout(150)
    page.screenshot(path='out/lab-dark.png')
    # Independent creative lab fixture. Restore the previous bridge after this block.
    page.evaluate("""()=>{
      window.oldBridge=[Ledger.rows,Ledger.budget,window.rev]
      const fixture=[
        [174000,'工资','工资',1,8],[-10000,'购物','书屋',2,9],
        [-1990,'餐饮·饮品甜点','青茶',2,9,28],[-1990,'餐饮·饮品甜点','青茶',2,11,28],
        [-58,'交通','单车',4,5],[-20000,'投资','基金',6,10],[-5000,'娱乐','电影',8,22],
        [-1000,'交通','公交',10,11],[-8000,'居家','花店',12,9],[-1962,'餐饮·午餐','面馆',14,9],
        [0,'购物','留痕',15,9],[-3000,'投资','基金',0,10]
      ].map(([v,c,m,d,h,min=0],i)=>[301+i,v,c,m,'手动',+new Date(2026,11,d,h,min)]).reverse()
      window.queries=0;window.rev=800
      Ledger.rows=(a,b)=>{queries++;return JSON.stringify(fixture.filter(r=>r[5]>=a&&r[5]<b))}
      Ledger.budget=()=>60000
      month=new Date(2026,11,1);statsView=2;go(1)
      window.hero=document.querySelector('.card')
      window.original=JSON.stringify(rows)
    }""")
    assert page.evaluate('queries===1 && rows.length===11')
    def facet(key):
        page.click(f'[data-section="{key}"]')
        assert page.evaluate('hero.isConnected && queries===1')
    def chip(card, label):
        page.locator('#lab'+card+' .choices button',has_text=label).first.click()
    for name in ['生命时间账单','消费连击侦探','消费 DNA','本福特定律','消费引力星球','平行宇宙定投模拟器']:
        assert name in page.inner_text('#labBody')
    facet('flow')
    assert page.locator('#sankey').count() and not page.locator('.experiment,#poster').count()
    facet('tools')
    assert page.locator('#posterCanvas').count() and not page.locator('.experiment,#sankey').count()
    facet('fun')
    assert page.locator('.experiment').count()==6 and not page.locator('#poster,#sankey').count()
    assert page.evaluate('!posterObserver')
    for theme in ('light','dark'):
        page.emulate_media(color_scheme=theme)
        for width in (320,390):
            page.set_viewport_size(dict(width=width,height=844))
            page.evaluate('syncTheme()')
            assert page.evaluate("""()=>document.body.scrollWidth<=innerWidth &&
              [...document.querySelectorAll('.experiment,.facets,.choices')].every(e=>e.scrollWidth<=e.clientWidth)""")
        page.locator('#labBody').screenshot(path=f'out/lab-fun-{theme}.png',style='nav{visibility:hidden}')
    page.emulate_media(color_scheme='light')
    assert '50.0 小时' in page.inner_text('#labTime')
    assert page.locator('.workGrid i').count()==22
    assert page.evaluate("document.querySelector('.workGrid i:nth-child(7)').style.getPropertyValue('--fill')")=='25%'
    page.evaluate("window.comboNode=$('labCombo')")
    for wage,hours in [(30,16.7),(50,10),(80,6.3),(120,4.2),(200,2.5)]:
        chip('Time',f'¥{wage}/h')
        assert f'{hours:.1f} 小时' in page.inner_text('#labTime')
    chip('Time','自动')
    assert page.evaluate('comboNode.isConnected')
    for sel,note in [('#labTime button.fact','基金'),('.rail button:nth-child(2)','青茶')]:
        page.locator(sel).first.click()
        assert page.input_value('#note')==note
        page.evaluate('back()')
    combo=page.inner_text('#labCombo')
    for expected in ('3 笔','139.80','+28分','+120分','1天12小时','16天3小时','14.3%'):
        assert expected in combo, combo
    assert '0.54' in page.inner_text('#labDna')
    for label,expected in [('多元度','香农熵'),('夜行度','10.0%'),('连击度','3 / 9'),('弹性比','189.80'),('投资防御','正结余'),('集中度','基尼系数')]:
        chip('Dna',label)
        assert expected in page.inner_text('#labDna .insight')
    assert '近6月 · 10 笔' in page.inner_text('.sample')
    chip('Benford','本月')
    for expected in ('59%','2 笔 · 22.2%','55.6%','19.90 × 2'):
        assert expected in page.inner_text('#labBenford'), page.inner_text('#labBenford')
    chip('Benford','近6月')
    chip('Sandbox','按商户')
    assert '基金' in page.inner_text('#labSandbox')
    chip('Sandbox','按分类')
    planets=page.locator('.planets g')
    assert planets.count()==6
    for i in (0,1):
        planets.nth(i).click()
    for expected in ('+¥ 300.00','1,240.00 → ¥ 1,540.00','71.3% → 88.5%','83% → 33%'):
        assert expected in page.inner_text('#labSandbox'), page.inner_text('#labSandbox')
    planets.first.click()
    assert '+¥ 100.00' in page.inner_text('#labSandbox')
    page.get_by_text('全部恢复',exact=True).click()
    assert not page.locator('.planets [aria-pressed=true]').count()
    assert '39.80' in page.inner_text('#labInvest')
    chip('Invest','购物')
    for rate in (3,6,10):
        chip('Invest',str(rate)+'%')
        r=rate/1200
        text=page.inner_text('#labInvest')
        for n in (12,36,60):
            fv=100*((1+r)**n-1)/r
            assert f'{fv-100*n:,.2f}' in text
        for expected in (f'{fv:,.2f}','¥66.67','200.00','230.00'):
            assert expected in text, text
    facet('all')
    assert page.evaluate("hero.isConnected && queries===1 && JSON.stringify(rows)===original && !!$('posterCanvas')")
    # Degenerate ledgers, capped future gaps, and deterministic non-overlapping layouts.
    assert page.evaluate("""()=>{
      for(const amounts of [[1],[1,1,1,1,1,1],[100000,500,200,20,5,1],[60,55,50,45,40,35]]){
        const items=amounts.map(total=>({total})),nodes=planetLayout(items)
        if(JSON.stringify(nodes)!==JSON.stringify(planetLayout(items)))return false
        for(const [i,a] of nodes.entries()){
          if(a.x<a.r||a.x+a.r>320||a.y<a.r||a.y+a.r>192)return false
          if(nodes.slice(0,i).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r))return false
        }
      }
      return true
    }""")
    page.evaluate("Ledger.rows=()=>'[]';window.rev++;refresh()")
    assert page.locator('.experiment').count()==6 and '暂无' in page.inner_text('#labInvest')
    page.evaluate("""()=>{
      Ledger.rows=()=>JSON.stringify([[500,-900000,'交通','','手动',+new Date(2026,11,31,23)]])
      window.rev++;refresh()
    }""")
    assert '已透支本月工时' in page.inner_text('#labTime') and '50.00' in page.inner_text('#labTime')
    assert '29天12小时' in page.inner_text('#labCombo') and '基尼系数 0.00' in page.inner_text('#labDna')
    assert 'NaN' not in page.inner_text('#labBody')
    # Numerical precision guards: exact 999% boundary, sub-minute gap, future month, -0.00 Gini, small FV, dedup sources.
    assert page.evaluate("""()=>{
      return budgetPercent(6993,700)==='999%' && budgetPercent(6994,700)==='999%+' &&
        budgetPercent(59999,60000)==='99%' && labGap(25000)==='<1分' && labGap(0)==='0分'
    }""")
    page.evaluate("""()=>{
      const t=+new Date(2027,1,5,10,0)
      const eq=[[501,-33,'购物','购物','手动',t],[502,-33,'购物','购物','手动',t+25000],[503,-33,'购物','购物','手动',t+90000]]
      Ledger.rows=()=>JSON.stringify(eq)
      month=new Date(2027,1,1);window.rev++;refresh()
    }""")
    assert '—（未开始）' in page.inner_text('#labCombo') and '<1分' in page.inner_text('#labCombo')
    assert '基尼系数 0.00' in page.inner_text('#labDna') and '-0.00' not in page.inner_text('#labDna')
    assert page.locator('#labInvest .choices').first.locator('button').all_text_contents()==['购物']
    assert '¥0<' not in page.inner_html('#labInvest')
    page.evaluate("""()=>{
      month=new Date(2026,11,1);
      [Ledger.rows,Ledger.budget,window.rev]=oldBridge
      investRate=6;refresh()
    }""")
    # Test Memo Autocomplete Chips & Learned Historical Category in Add Bill Sheet
    page.emulate_media(color_scheme='light')
    page.click('.add')
    page.wait_for_selector('#memoChips')
    assert '瑞幸咖啡' in page.inner_text('#memoChips')
    page.fill('#note','楼下')
    assert '楼下老王面馆' in page.inner_text('#memoChips')
    page.locator('.memoChip',has_text='楼下老王面馆').click()
    assert page.input_value('#note')=='楼下老王面馆'
    assert '历史习惯 · 餐饮·晚餐' in page.inner_text('#suggestion')
    page.screenshot(path='out/memo-chips.png')
    page.evaluate('back()')
    # Regression: 0-yuan expense record saves cleanly, displays without minus sign, opens in expense tab on edit
    page.evaluate("""()=>{
      let zrows=[],zseq=500
      Ledger.rows=(s,e)=>JSON.stringify(zrows.filter(x=>x[5]>=s&&x[5]<e))
      Ledger.save=(id,n,c,s,t)=>{zrows=zrows.filter(x=>x[0]!=id);zrows.push([id||++zseq,n,c,s,'手动',t]);return true}
      go(0)
    }""")
    page.click('.add')
    page.fill('#value','0')
    page.fill('#note','哈啰骑行卡0元免密')
    page.evaluate('window.hero=document.querySelector(".card");window.rev=1;syncResume()')
    assert page.evaluate('hero.isConnected && !window.sensor && document.activeElement.id==="note"')
    assert page.input_value('#note')=='哈啰骑行卡0元免密'
    page.get_by_text('交通',exact=True).click()
    page.click('.primary')
    assert '0.00' in page.inner_text('.bill') and '−0.00' not in page.inner_text('.bill')
    page.click('.bill')
    assert page.is_visible('#minus.active')
    page.evaluate('back()')
    page.locator('.bill').hover()
    page.mouse.down()
    page.wait_for_timeout(650)
    page.mouse.up()
    assert '置顶到顶部' in page.inner_text('.removal')
    page.click('#keep')
    assert page.evaluate('window.haptics>0')
    page.evaluate('''()=>{
      const t=+new Date(2026,11,1,12,30,59,789)
      window.sampleRows=[[1,-29,'食品','苹果','<b>渠道</b>',t,0],[2,0,'服饰','外套','手动',t,0],[3,0,'投资','定投','手动',t,0]]
      Ledger.rows=(s,e)=>JSON.stringify(sampleRows.filter(r=>s<=r[5]&&r[5]<e))
      Ledger.save=(id,n,c,note,time)=>{window.saved=[c,time];return true}
      Ledger.pin=(id,on)=>{sampleRows.find(r=>r[0]===id)[6]=on?100+id:0;return true}
      window.def=200;window.own=100
      Ledger.budget=()=>own??def
      Ledger.budgetInfo=()=>JSON.stringify([own??def,def,own!==null,own??0])
      Ledger.setBudget=(k,n,d)=>{if(d)def=n;else own=n}
      Ledger.clearMonthBudget=()=>own=null
      go(0)
    }''')
    assert '29%' in page.inner_text('.tank')
    assert page.evaluate("budgetCard(58).includes('58%')")
    page.click('.gauge')
    assert '当前使用：本月独立限额' in page.inner_text('#form')
    page.select_option('#scope',index=0)
    page.fill('#cap','3')
    page.get_by_text('保存限额').click()
    assert page.evaluate('def===300&&Ledger.budget()===100')
    page.click('.gauge')
    page.click('#inherit')
    assert page.evaluate('Ledger.budget()===300')
    page.click('.bill[data-id="1"]')
    page.get_by_text("通讯",exact=True).click()
    page.click('#form .primary')
    assert page.evaluate("saved[0]==='通讯'&&saved[1]===sampleRows[0][5]")
    def actions(i):
        target=page.locator(f'.bill[data-id="{i}"]')
        target.hover()
        page.mouse.down()
        page.wait_for_timeout(640)
        page.mouse.up()
        page.wait_for_selector('#pin')
    actions(1)
    assert '<b>渠道</b>' in page.inner_text('.removal')
    page.click('#pin')
    actions(2)
    page.click('#pin')
    assert page.evaluate("Array.from(document.querySelectorAll('.pinned .bill'),b=>b.dataset.id)")==['2','1']
    page.evaluate("""()=>{window.originalRemove=Ledger.remove;window.removed=[]
      Ledger.remove=id=>{removed.push(id);sampleRows=sampleRows.filter(r=>r[0]!==id);return true}
      window.pinnedRows=sampleRows
    }""")
    arm(2,click=True)
    assert page.evaluate('!removed.length')
    page.click('.pinned .swiped.armed .billDel')
    assert page.evaluate('removed.join()==="2"') and not page.locator('.bill[data-id="2"]').count()
    page.evaluate('sampleRows=pinnedRows;Ledger.remove=originalRemove;refresh()')
    assert '另有置顶 · 支出 0.29' in page.inner_text('.day') and page.locator('.bill').count()==3
    page.fill('#search','苹果')
    page.wait_for_timeout(180)
    assert page.locator('.bill').count()==1 and '0.29' in page.inner_text('.total')
    actions(1)
    assert '取消置顶' in page.inner_text('#pin')
    page.click('#pin')
    assert not page.locator('.pinned').count()
    page.evaluate("query='';renderRows()")
    for amount in [0,10000]:
        page.evaluate('n=>{sampleRows[1][1]=n;refresh()}',amount)
        assert page.inner_text('.day').endswith('另有置顶')
    page.evaluate('sampleRows[1][1]=0')
    page.evaluate('''()=>{
      sampleRows.push([7,200,'工资','','手动',+new Date(2026,11,1)],[4,-100,'餐饮','早餐','手动',+new Date(2026,11,2)],
        [5,-129,'购物','外套','手动',+new Date(2026,11,31)],
        [6,-129,'其他','以前','手动',+new Date(2026,10,2)])
      own=258;window.rev++;statsView=2;go(1)
    }''')
    text=page.inner_text('main')
    assert '同期环比' in text and '+0.0%' in text and '恩格尔系数 50.0%' in text
    assert page.locator('.labKpi',has_text='整月储蓄率').locator('b.state-over').inner_text()=='-29.0%'
    assert '结余 −¥ 0.58' in text
    page.clock.set_fixed_time('2026-12-31T12:00:00+08:00')
    page.evaluate('refresh()')
    assert '整月环比' in page.inner_text('main') and '+100.0%' in page.inner_text('main')
    assert '结余 −¥ 0.58' in page.inner_text('main')
    page.clock.set_fixed_time('2026-12-30T12:00:00+08:00')
    page.evaluate('refresh()')
    assert '预算已用尽' in text and '已超限额' not in text and page.evaluate('labCache.posterData.engel')=='50.0%'
    assert page.evaluate('''()=>{
      const items=[6,11].map(m=>[1,-10000,'居家','断月','手动',+new Date(2026,m,1)])
      const months=Array.from({length:6},(_,i)=>({key:monthKeyOf(shift(i-5)),cats:{}}))
      return labRadarCard(items,[],months).includes('0 项</b>固定支出')
    }''')
    page.click('#sv1')
    page.evaluate('sampleRows[1][5]=+new Date(2026,11,4);refresh();selectHeatDay("2026-12-04")')
    assert '零消费日 ✓' in page.inner_text('#heatDetail') and '外套' in page.inner_text('#heatDetail')
    assert page.evaluate("""()=>{
      const now=new Date(),make=(d,n)=>[d,-n,'食品','旧分类','导入',+new Date(2026,11,d)]
      const list=[make(26,36400),make(27,36400),make(28,36400),make(29,36400),make(31,999999)]
      Ledger.rows=(a,b)=>JSON.stringify(list.filter(r=>r[5]>=a&&r[5]<b))
      refresh()
      const stats=document.querySelectorAll('.miniStat b')
      return stats[1].textContent==='1 天'&&stats[2].textContent==='¥ 4.00'&&
        document.querySelector('.lv4[data-day="2026-12-31"]')!==null
    }""")
    page.evaluate("month=new Date(2027,0,1);refresh()")
    assert '未开始' in page.inner_text('.insightStats') and '0 天' in page.inner_text('.miniStat.state-ok, .miniStat .state-ok')
    # Expense effects with and without the native queue.
    page.evaluate('''()=>{
      window.fxRows=[];let seq=0
      Ledger.rows=(a,b)=>JSON.stringify(fxRows.filter(r=>r[5]>=a&&r[5]<b))
      Ledger.save=(id,n,c,note,t)=>{
        fxRows=fxRows.filter(r=>r[0]!==id)
        fxRows.unshift([id||++seq,n,c,note,'手动',t])
        return true
      }
      month=new Date(2026,11,1);go(0)
      window.submitBill=(id,income)=>{
        edit(id);choose(income?1:-1);$('value').value='12';save()
      }
      window.playFresh=ids=>{window.fresh=ids;go(0)}
    }''')
    def running(count):
        assert page.evaluate('''n=>{
          window.surface=document.querySelector('.fxCanvas')
          window.fxStart=performance.now()
          window.fxSize=[surface.clientWidth,surface.clientHeight]
          const watch=new MutationObserver(()=>{
            if(surface.isConnected)return
            window.fxDuration=Math.round(performance.now()-fxStart)
            watch.disconnect()
          })
          watch.observe(document.body,{childList:true})
          window.animated=[...document.querySelectorAll('.bill.condensing')]
          return surface && surface.height>0 && surface.clientHeight<innerHeight &&
            surface.clientWidth<=innerWidth &&
            surface.width<=2*surface.clientWidth+2 && surface.height<=2*surface.clientHeight+2 &&
            animated.length===n && animated.every(el=>el.style.opacity!=='')
        }''',count)
    def cleaned():
        assert page.evaluate('''()=>!document.querySelector('.fxCanvas') &&
          !surface.width && !surface.height && animated.every(el=>!el.hasAttribute('style') &&
            !el.classList.contains('condensing') && (!el.isConnected||getComputedStyle(el).opacity==='1'))''')
    def finished():
        page.wait_for_selector('.fxCanvas',state='detached')
        count,size,duration=page.evaluate('[animated.length,fxSize,fxDuration]')
        # The midnight fixture spans two day groups. Include the intervening date header.
        span=page.evaluate('animated.at(-1).getBoundingClientRect().bottom-animated[0].getBoundingClientRect().top')
        assert size[1]<=span+129
        print('Insertion:',count,'rows, canvas CSS px',size,'observed ms',duration)
        assert 840+(count-1)*140<=duration<=1010+(count-1)*140
        cleaned()
    page.click('.add')
    sheet.evaluate('s=>Promise.all(s.getAnimations().map(a=>a.finished))')
    for width,height in [(320,680),(390,844)]:
        page.set_viewport_size(dict(width=width,height=height))
        for scheme in ('dark','light'):
            page.emulate_media(color_scheme=scheme)
            sizes=sheet.evaluate("""s=>{
              syncTheme()
              const head=s.querySelector('.editHead'), quick=head.querySelector('#quickSave')
              const tabs=head.querySelector('.tabs'), cancel=head.querySelector('.cancelBtn')
              const [a,b,c]=[tabs,quick,cancel].map(el=>el.getBoundingClientRect())
              const style=getComputedStyle(quick), primary=getComputedStyle(s.querySelector('.primary'))
              return {width:b.width,cancel:c.width,height:b.height,color:style.color,
                matchesPrimary:style.backgroundColor===primary.backgroundColor && style.color===primary.color,
                ordered:a.right<b.left && b.right<c.left && a.y===b.y && b.y<c.bottom && c.y<b.bottom,
                fits:[s,head,...head.querySelectorAll('button')].every(el=>el.scrollWidth<=el.clientWidth),
                nowrap:style.whiteSpace==='nowrap' && style.justifyContent==='center'}
            }""")
            print(width,scheme,'quickSave CSS px',sizes)
            assert sizes['ordered'] and sizes['fits'] and sizes['nowrap']
            assert sizes['width']>3*sizes['cancel'] and sizes['height']==44
            assert sizes['matchesPrimary'] and sizes['color']==('rgb(11, 36, 28)' if scheme=='dark' else 'rgb(255, 255, 255)')
    assert page.inner_text('#quickSave')=='确认'
    assert page.input_value('#value')=='0.00'
    page.click('#plus')
    page.click('#quickSave')
    assert sheet.is_visible() and page.inner_text('#err')=='请输入大于 0 的金额，最多两位小数'
    assert page.evaluate('fxRows.length')==0
    for key,expected in [('5','5'),('0','0'),('.','0.'),('Backspace','')]:
        page.evaluate('back();edit()')
        page.press('#value',key)
        assert page.input_value('#value')==expected and page.evaluate('!defaultZero&&!autoAmount')
    page.click('#quickSave')
    assert sheet.is_visible() and '请输入有效金额' in page.inner_text('#err')
    for raw,data,expected in [('0.005',None,'5'),('.0.00',None,'0.'),('0.0',None,''),
                              ('0.500','5','5'),('0..00','.','0.'),('0.2300','23','23'),
                              ('120.00','120.00','120.00')]:
        page.evaluate('''([raw,data])=>{
          back();edit()
          const value=$('value'),init={inputType:'insertText',data,cancelable:false}
          value.setSelectionRange(2,2)
          value.dispatchEvent(new InputEvent('beforeinput',init))
          value.value=raw
          value.dispatchEvent(new InputEvent('input',init))
        }''',[raw,data])
        assert page.input_value('#value')==expected and page.evaluate('!defaultZero&&!autoAmount')
    page.evaluate('back();edit()')
    page.click('#quickSave')
    running(1)
    assert '记账成功' in page.inner_text('#toast') and '¥0.00' in page.inner_text('#toast') and not sheet.is_visible()
    assert page.evaluate('fxRows.map(r=>r.slice(0,2))')==[[1,0]]
    finished()
    page.click('.bill[data-id="1"]')
    assert page.is_visible('#delete') and page.is_visible('#form .primary')
    assert page.input_value('#value')=='0.00' and page.evaluate('!defaultZero')
    page.fill('#value','13')
    page.click('#quickSave')
    assert '修改成功' in page.inner_text('#toast') and not sheet.is_visible()
    assert page.evaluate('fxRows.map(r=>r.slice(0,2))')==[[1,-1300]]
    assert not page.locator('.fxCanvas').count()
    # A hidden save must survive both visibility and modal deferral.
    page.evaluate('''()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      submitBill(0,false)
      sheet.showModal()
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    }''')
    assert not page.locator('.fxCanvas').count()
    page.evaluate('sheet.close()')
    page.wait_for_selector('.fxCanvas')
    running(1)
    assert page.evaluate("animated[0].dataset.id==='2'")
    finished()
    page.evaluate('refresh()')
    assert not page.locator('.fxCanvas').count()
    for scheme,expected in [('light',['#135e4d','#e5a63e']),('dark',['#68efbd','#c9f39d','#fff6cf'])]:
        page.emulate_media(color_scheme=scheme)
        assert page.evaluate('''expected=>{
          syncTheme()
          const el=document.querySelector('.bill'),cloud=expenseCloud(el,el.getBoundingClientRect()).particles
          return expected.every(color=>cloud.some(p=>p.color===color)) &&
            cloud.filter(p=>p.kind==='core').length===26 &&
            cloud.filter(p=>p.kind==='dust'&&p.size>=.9&&p.size<=1.9).length===34 &&
            cloud.filter(p=>p.kind==='star').length===12
        }''',expected)
        # Compare the core and halo at equal distances from the wide gradient's peak
        # by extrapolating its linear slope from two points outside the core.
        pixels=page.evaluate('''()=>{
          const dark=document.documentElement.classList.contains('dark')
          const canvas=document.createElement('canvas')
          canvas.width=200;canvas.height=70
          const ctx=canvas.getContext('2d')
          ctx.fillStyle=getComputedStyle(document.querySelector('.bill').closest('.box')).backgroundColor
          ctx.fillRect(0,0,200,70)
          ctx.globalCompositeOperation=dark?'lighter':'source-over'
          drawSweep(ctx,new DOMRect(0,0,200,70),.5,dark,catColor('交通'))
          return [100,116,132,175].map(x=>Array.from(ctx.getImageData(x,35,1,1).data).slice(0,3))
        }''')
        core,halo,outer,bg=pixels
        print(scheme,'sweep RGB',pixels)
        assert halo!=bg and halo[2]-bg[2]>halo[0]-bg[0]
        assert sum(core)>2*sum(halo)-sum(outer)+12
    page.emulate_media(color_scheme='light')
    for args in ('1,false','0,true'):
        page.evaluate('submitBill('+args+')')
        assert not page.locator('.fxCanvas').count()
    page.evaluate('''()=>{
      const stamp=+new Date(2026,10,15)
      fxRows=Array.from({length:18},(_,i)=>[i+1,-100,'交通','公交','微信',stamp-i])
      window.takeCalls=[]
      Ledger.takeFreshExpenses=(a,b,clear)=>{
        takeCalls.push([a,b,clear])
        const result=clear?[]:window.fresh||[]
        window.fresh=[]
        return JSON.stringify(result)
      }
      Ledger.takeOpenLedger=()=>{const stamp=window.destination||'';window.destination='';return stamp}
      go(2);query='abc';window.destination=String(stamp);window.fresh=[1];syncResume()
    }''')
    assert page.evaluate("tab===0&&!query&&+month===+new Date(2026,10,1)&&!destination")
    running(1)
    finished()
    page.emulate_media(color_scheme='dark')
    page.evaluate('syncTheme();playFresh([3,2,1])')
    running(3)
    assert page.evaluate("animated.map(el=>el.dataset.id).join()")== '1,2,3'
    finished()
    page.emulate_media(color_scheme='light')
    page.evaluate('playFresh([17])')
    running(1)
    assert page.evaluate("scrollY>0")
    finished()
    for action in ['window.scrollBy(0,100)', 'refresh()', "document.dispatchEvent(new Event('visibilitychange'))",
                   'edit(1)', 'animated[0].remove()', 'go(2)']:
        page.evaluate('playFresh([1])')
        running(1)
        page.evaluate(action)
        page.wait_for_timeout(70)
        cleaned()
        page.evaluate('if(sheet.open)sheet.close()')
    page.evaluate("toggleFx('fx_insert');playFresh([1])")
    assert page.evaluate("takeCalls.at(-1)[2]&&!fresh.length&&!document.querySelector('.fxCanvas')")
    page.evaluate("toggleFx('fx_insert')")
    page.emulate_media(reduced_motion='reduce')
    page.evaluate('playFresh([1])')
    assert page.evaluate("takeCalls.at(-1)[2]&&!fresh.length&&!document.querySelector('.fxCanvas')")
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate("fresh=[1];query='公交';renderRows()")
    assert page.evaluate("!fresh.length&&!document.querySelector('.fxCanvas')")
    # Use real viewport changes so layout, scroll clamping and visualViewport agree.
    page.evaluate("""()=>{
      fxRows=[]
      window.starts=[]
      const startFx=startInsertFx,saveBill=Ledger.save
      startInsertFx=(ids,retry=false)=>{
        starts.push([innerHeight,retry,performance.now()])
        startFx(ids,retry)
      }
      Ledger.save=(...args)=>{
        const ok=saveBill(...args)
        fresh=[fxRows[0][0]]
        return ok
      }
      Ledger.hideKeyboard=()=>{
        window.hideAt=performance.now()
        window.blurred=!document.activeElement.matches('input,textarea')
      }
      go(0)
    }""")
    def viewport(height,width=390):
        page.set_viewport_size(dict(width=width,height=height))
        page.wait_for_function('([w,h])=>innerWidth===w&&innerHeight===h&&fullViewportW===w',arg=[width,height])
    def quick_save(height):
        viewport(height)
        page.click('.add')
        page.fill('#value','12')
        page.evaluate('syncResume();starts=[];takeCalls=[];window.hideAt=0')
        page.click('#quickSave')
        assert page.evaluate('hideAt>0&&blurred&&!resumePending&&!sheet.open')
    def deferred():
        assert page.evaluate('insertDeferred&&viewportWait!==null&&!starts.length&&!takeCalls.length&&fresh.length===1&&!document.querySelector(".fxCanvas")')
    def complete_insert():
        page.wait_for_function("()=>document.querySelector('.fxCanvas')!==null")
        running(1)
        assert page.evaluate("""()=>{
          const r=surface.getBoundingClientRect()
          window.canvasBox=[r.left,r.top,r.right,r.bottom]
          return !viewportWait&&!insertDeferred&&!fresh.length&&takeCalls.length===1&&
            +animated[0].dataset.id===fxRows[0][0]&&r.top>=0&&r.bottom<=innerHeight+1
        }""")
        finished()
        assert page.evaluate("""()=>{
          const r=animated[0].getBoundingClientRect(),[l,t,right,b]=canvasBox
          return r.left>=l-1&&r.right<=right+1&&r.top>=t-1&&r.bottom<=b+1&&
            !insertRetry&&!cancelInsert&&!$('results').style.paddingBottom
        }""")
    quick_save(480)
    deferred()
    viewport(640)
    page.wait_for_timeout(40)
    deferred()
    viewport(844)
    page.evaluate("window.lastResize=performance.now();visualViewport.dispatchEvent(new Event('resize'))")
    deferred()
    complete_insert()
    assert page.evaluate('starts.length===1&&starts[0][0]===844&&starts[0][2]-lastResize>=85')
    quick_save(800)
    running(1)
    page.wait_for_timeout(60)
    viewport(824)
    page.wait_for_timeout(20)
    viewport(844)
    page.wait_for_function('()=>starts.length===2')
    assert page.evaluate('!surface.isConnected&&!surface.width&&starts[1][0]===844&&starts[1][1]')
    complete_insert()
    assert page.evaluate('starts.length===2')
    for height,width in [(844,360),(480,390)]:
        quick_save(844)
        running(1)
        viewport(height,width)
        page.wait_for_timeout(60)
        cleaned()
        assert page.evaluate('starts.length===1&&!insertRetry')
    viewport(844)
    quick_save(480)
    deferred()
    complete_insert()
    assert page.evaluate('fullViewportH===480&&starts.length===1&&starts[0][2]-hideAt>=440&&starts[0][2]-hideAt<650')
    viewport(844)
    page.wait_for_function('()=>fullViewportH===844')
    quick_save(480)
    deferred()
    page.evaluate("""()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    }""")
    page.wait_for_timeout(500)
    assert page.evaluate('!viewportWait&&!starts.length&&!takeCalls.length&&fullViewportH===844')
    page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    deferred()
    page.evaluate("toggleFx('fx_insert')")
    page.wait_for_timeout(500)
    assert page.evaluate('!viewportWait&&!insertDeferred&&!starts.length&&!fresh.length&&fullViewportH===844')
    viewport(844)
    # Cold start consumes the destination before the initial month query.
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate("window.name='cold-ledger'")
    page.reload()
    assert page.evaluate("tab===0&&+month===+new Date(2025,5,1)&&coldQueries.length===1&&coldQueries[0][0]===+month")
    running(1)
    page.evaluate('syncResume()')
    finished()
    page.evaluate("go(2);Ledger.takeOpenLedger=()=>'-1';syncResume()")
    assert page.evaluate("tab===0&&+month===+new Date(2025,5,1)&&!document.querySelector('.fxCanvas')")
    # The 查看账本 action targets the current month without opening the editor.
    page.evaluate("""()=>{
      let target=String(Date.now())
      Ledger.takeOpenLedger=()=>{const v=target;target='';return v}
      go(2);query='abc';syncResume()
    }""")
    assert page.evaluate("tab===0&&isThisMonth()&&!query&&!sheet.open")
    page.evaluate("""()=>{
      move(-2);go(2);budgetDialog();query='abc'
      let target='-1',add=true
      Ledger.takeOpenLedger=()=>{const v=target;target='';return v}
      Ledger.takeQuickAdd=()=>{const v=add;add=false;return v}
    }""")
    assert page.is_visible('#sheet')
    page.evaluate('syncResume()')
    # Notification body opens the editor on both resume and cold start.
    def check_quick_add():
        assert page.evaluate("tab===0&&isThisMonth()&&!query&&sheet.open&&!current")
        assert page.evaluate("document.activeElement.id==='minus'&&!document.activeElement.matches('input,textarea')")
        assert page.is_visible('#sheet #quickSave') and page.input_value('#value')=='0.00'
        assert page.evaluate("$('stamp').value.startsWith(day(new Date()))")
        page.click('#value')
        assert page.evaluate("document.activeElement.id==='value'")
        page.evaluate("back();syncResume()")
        assert not page.is_visible('#sheet')
    check_quick_add()
    page.fill('#search','公交')
    assert page.evaluate("document.activeElement.id==='search'")
    page.evaluate('''()=>{
      let add=true
      Ledger.takeOpenLedger=()=>add?String(Date.now()):''
      Ledger.takeQuickAdd=()=>{const v=add;add=false;return v}
      syncResume()
    }''')
    check_quick_add()
    page.evaluate("window.name='cold-add'")
    page.reload()
    check_quick_add()

    # Delete commits synchronously. Only the old slot survives as a transient overlay.
    page.evaluate("window.name=''")
    page.reload()
    page.set_viewport_size(dict(width=390,height=844))
    page.emulate_media(reduced_motion='no-preference')
    def seed_delete(n=2):
        page.evaluate("""n=>{
          window.deleteRows=Array.from({length:n},(_,i)=>[i+1,i?-200:500,i?'交通':'工资','','手动',Date.now(),!i])
          Ledger.rows=()=>JSON.stringify(deleteRows)
          Ledger.totalBills=()=>deleteRows.length
          Ledger.remove=id=>{deleteRows=deleteRows.filter(r=>r[0]!==id);return true}
          go(0)
        }""",n)
    def exploding(mode='collapse'):
        assert page.locator(f'.shatterCanvas[data-mode="{mode}"]').count()==1
        assert page.evaluate("""()=>{
          window.surface=document.querySelector('.shatterCanvas')
          if(!surface||!cancelShatter||document.querySelectorAll('.shatterCanvas').length!==1)return false
          const r=surface.getBoundingClientRect()
          window.started=performance.now()
          window.elapsed=0
          const captured=surface
          const watch=new MutationObserver(()=>{
            if(captured.isConnected)return
            if(surface===captured)elapsed=performance.now()-started
            watch.disconnect()
          })
          watch.observe(document.body,{childList:true})
          return r.left===0&&r.right===innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
            r.height<innerHeight&&surface.width<=2*r.width&&surface.height<=2*r.height+1&&
            surface.getAttribute('aria-hidden')==='true'&&getComputedStyle(surface).pointerEvents==='none'
        }""")
    def released(natural=False):
        page.wait_for_function("""()=>!document.querySelector('.shatterCanvas') &&
          !surface.width && !surface.height && cancelShatter===null""",timeout=1600 if natural else 400)
        if natural:
            duration=760 if page.evaluate('surface.dataset.mode')=='collapse' else 740
            assert duration-120<page.evaluate('elapsed')<duration+300, page.evaluate('elapsed')
    def confirm_delete():
        page.tap('#delete')
        assert page.inner_text('#delete')=='确认删除'
        page.tap('#delete')
    for scheme in ('dark','light'):
        page.emulate_media(color_scheme=scheme)
        seed_delete(3)
        arm(2)
        page.tap('.armed .billDel')
        exploding()
        assert page.evaluate("""()=>Ledger.totalBills()===2&&$('count').textContent==='共 2 笔'&&
          document.querySelector('.total').textContent==='¥2.00'&&$('toast').textContent==='已删除'""")
        page.wait_for_timeout(170)
        assert page.evaluate("""()=>surface.getContext('2d').getImageData(0,0,surface.width,surface.height)
          .data.some((v,i)=>i%4===3&&v>0)""")
        released(True)
    seed_delete()
    hold()
    assert page.locator('.removal').is_visible()
    confirm_delete()
    exploding()
    assert page.evaluate('deleteRows.length===1&&deleteRows[0][0]===2')
    released(True)
    page.tap('.bill')
    confirm_delete()
    exploding()
    assert page.locator('.empty').is_visible()
    released(True)
    seed_delete(1)
    page.evaluate('go(1);edit(1)')
    confirm_delete()
    assert page.evaluate("tab===1&&!deleteRows.length&&!document.querySelector('.shatterCanvas')&&cancelShatter===null")

    page.evaluate("""()=>{window.erase=id=>{edit(id);removeBill();removeBill()}}""")
    # Sample exact frames independently of the real-time gesture tests above.
    for scheme in ('dark','light'):
        page.emulate_media(color_scheme=scheme)
        page.evaluate("syncTheme()")
        seed_delete(3)
        page.wait_for_timeout(200)
        page.evaluate("""()=>{
          window.savedNow=performance.now
          window.fxTime=0
          performance.now=()=>fxTime
          erase(1)
        }""")
        exploding()
        bounds={}
        shots={140:'act1',440:'line',650:'pop'}
        for ms in (140,420,440,470,540,600,650,660):
            width,height=page.evaluate("""ms=>new Promise(resolve=>{
              fxTime=ms
              requestAnimationFrame(()=>{
                const {width:w,height:h}=surface
                const pixels=surface.getContext('2d').getImageData(0,0,w,h).data
                let left=w,right=-1,top=h,bottom=-1
                for(let y=0;y<h;y++)for(let x=0;x<w;x++){
                  if(pixels[(y*w+x)*4+3]<32)continue
                  left=Math.min(left,x);right=Math.max(right,x)
                  top=Math.min(top,y);bottom=y
                }
                resolve([right-left+1,bottom-top+1])
              })
            })""",ms)
            assert width>0 and height>0,(scheme,ms,width,height)
            bounds[ms]=(width,height)
            if ms in shots and scheme=='light':
                page.screenshot(path=f'out/collapse-{shots[ms]}.png')
        assert bounds[420][1]<bounds[140][1] and bounds[470][1]<bounds[140][1]*.25,bounds
        assert bounds[540][0]<bounds[470][0]*.9 and bounds[600][0]<bounds[470][0]*.25,bounds
        page.evaluate('fxTime=760')
        released()
        page.evaluate('performance.now=savedNow;delete window.savedNow')
    page.evaluate("setDeleteFx('shatter')")
    for scheme in ('light','dark'):
        page.emulate_media(color_scheme=scheme)
        page.evaluate("syncTheme()")
        seed_delete(3)
        page.wait_for_timeout(200)
        assert page.evaluate("document.documentElement.classList.contains('dark')") == (scheme=='dark')
        page.evaluate("window.savedNow=performance.now;window.fxTime=0;performance.now=()=>fxTime;erase(1)")
        exploding('shatter')
        for ms in (160,420):
            visible=page.evaluate("""ms=>new Promise(resolve=>{
              fxTime=ms
              requestAnimationFrame(()=>{
                const pixels=surface.getContext('2d').getImageData(0,0,surface.width,surface.height).data
                let count=0
                for(let i=3;i<pixels.length;i+=4)if(pixels[i]>=48)count++
                resolve(count)
              })
            })""",ms)
            assert visible>300,(scheme,ms,visible)
            if ms==160:
                page.screenshot(path=f'out/mirror-{scheme}.png')
        page.evaluate('fxTime=740')
        released()
        page.evaluate('performance.now=savedNow;delete window.savedNow')
    seed_delete()
    page.evaluate("setDeleteFx('shatter');erase(1)")
    exploding('shatter')
    released(True)
    page.evaluate("setDeleteFx('off')")
    assert page.evaluate("""()=>{
      const observer=new MutationObserver(()=>{})
      observer.observe(document.body,{childList:true})
      erase(2)
      const created=observer.takeRecords().some(r=>[...r.addedNodes].some(n=>n.matches&&n.matches('.shatterCanvas')))
      observer.disconnect()
      return !created&&!deleteRows.length&&$('toast').textContent==='已删除'&&cancelShatter===null
    }""")
    page.evaluate("setDeleteFx('collapse')")
    # Bypass gesture delays to exercise two confirmations within one frame.
    seed_delete()
    assert page.evaluate("""()=>{
      erase(1)
      const first=document.querySelector('.shatterCanvas')
      erase(2)
      return first&&!first.isConnected&&!first.width&&!first.height&&!deleteRows.length
    }""")
    exploding()
    released(True)
    for interrupt in ('refresh()', 'renderRows()', 'window.scrollBy(0,60)', 'edit(2)',
                      'surface.remove()', 'hidden', 'resize', 'reduce'):
        seed_delete(24)
        assert page.evaluate('captureShatter(24,false)===null')
        page.evaluate('erase(1)')
        exploding()
        if interrupt=='hidden':
            page.evaluate("""Object.defineProperty(document,'hidden',{value:true,configurable:true})
              document.dispatchEvent(new Event('visibilitychange'))""")
            assert page.evaluate('captureShatter(2,false)===null')
            page.evaluate('delete document.hidden')
        elif interrupt=='resize':
            page.set_viewport_size(dict(width=390,height=900))
            page.wait_for_timeout(100)
            assert page.evaluate('surface.isConnected&&!!cancelShatter')
            page.set_viewport_size(dict(width=380,height=844))
        elif interrupt=='reduce':
            page.emulate_media(reduced_motion='reduce')
        else:
            page.evaluate(interrupt)
        released()
        if sheet.is_visible():
            page.evaluate('back()')
    page.evaluate('erase(2)')
    assert page.evaluate("deleteRows.length===22&&!cancelShatter&&!document.querySelector('.shatterCanvas')")
    assert not errors, errors
    print('UI tests passed')
    browser.close()
