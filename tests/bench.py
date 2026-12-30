from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch()
    page=b.new_page(viewport=dict(width=360,height=800),is_mobile=True)
    page.add_init_script("""window.Ledger={budget:()=>0,review:()=>false,inbox:()=>0,enabled:()=>false,rows:()=>JSON.stringify(Array.from({length:3000},(_,i)=>[i+1,-980,'餐饮','咖啡','微信',Date.now()-i*1000]))}""")
    page.goto((Path.cwd()/'assets/index.html').as_uri())
    print(page.evaluate("""()=>{let samples=[];for(let i=0;i<5;i++){let t=performance.now();refresh();document.body.offsetHeight;samples.push(Math.round(performance.now()-t))}return [samples,document.querySelectorAll('.bill').length]}"""))
    b.close()
