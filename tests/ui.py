"""Run with Python Playwright and Chromium installed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as driver:
    browser = driver.chromium.launch()
    page = browser.new_page(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""let data=[],seq=0; window.Ledger={
      enabled:()=>false,rows:(start,end)=>JSON.stringify(data.filter(x=>x[5]>=start&&x[5]<end)),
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
    assert not errors, errors
    print('UI tests passed')
    browser.close()
