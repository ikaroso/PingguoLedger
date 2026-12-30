"""Run with Python Playwright and Chromium installed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as driver:
    browser = driver.chromium.launch()
    page = browser.new_page(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""let data=[],seq=0; window.Ledger={
      simulate:(c,m,v)=>JSON.stringify(m<2?[Math.round(v*100),'识别成功','交通']:[0,'金额隐藏','']),diagnostics:()=>JSON.stringify([true,true,[]]),clearDiagnostics:()=>{},enabled:()=>true,rows:(start,end)=>JSON.stringify(data.filter(x=>x[5]>=start&&x[5]<end)),
      save:(id,n,c,s,t)=>{data=data.filter(x=>x[0]!=id);data.push([id||++seq,n,c,s,'手动',t]);return true},
      remove:id=>{data=data.filter(x=>x[0]!=id);return true}}""")
    page.set_default_timeout(3000)
    page.goto((Path(__file__).resolve().parents[1]/'assets/index.html').as_uri())
    page.wait_for_timeout(350)
    page.screenshot(path='out/home.png')
    page.click('.add')
    page.fill('#value','12.80')
    page.get_by_text("交通",exact=True).click()
    page.fill('#note','<b>地铁</b>')
    page.click('.primary')
    assert '12.80' in page.inner_text('.total')
    assert '<b>地铁</b>' in page.inner_text('.bill')
    page.click('#stats')
    assert '100.0%' in page.inner_text('main')
    page.click('#home')
    page.click('.bill')
    page.click('#plus')
    page.fill('#value','100')
    page.click('.primary')
    assert '100.00' in page.inner_text('.income')
    page.click('.bill')
    page.click('#delete')
    page.click('#delete')
    page.wait_for_selector('.empty')
    page.click('#auto')
    page.wait_for_selector('.link')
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
    assert '已连接' in page.inner_text('main')
    page.click('#home')
    page.wait_for_selector('.empty')
    page.evaluate("""()=>{Ledger.rows=()=>JSON.stringify(Array.from({length:120},(_,i)=>[i+1,-100,'餐饮',i===110?'地铁':'咖啡','微信',Date.now()]));refresh()}""")
    assert page.locator('.bill').count()==50
    page.click('.more')
    assert page.locator('.bill').count()==100
    page.fill('#search','地铁')
    page.wait_for_timeout(250)
    assert page.locator('.bill').count()==1
    page.set_viewport_size(dict(width=320,height=680))
    page.screenshot(path='out/narrow.png')
    assert page.evaluate('document.body.scrollWidth<=320')
    assert not errors, errors
    print('UI tests passed')
    browser.close()
