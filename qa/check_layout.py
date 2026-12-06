from playwright.sync_api import sync_playwright
from pathlib import Path
import json
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(1365,768),(1280,800),(1024,768),(900,900),(390,844)]:
  page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
  page.goto('file:///home/user/index.html',wait_until='networkidle');page.evaluate('document.fonts.ready');page.wait_for_timeout(200)
  page.screenshot(path=f'/home/user/layout-{w}.png',full_page=True)
  result=page.evaluate('''() => {const a=document.getElementById('unitPanel'),c=document.querySelector('.command-panel');return {w:innerWidth,scroll:document.documentElement.scrollWidth,h:innerHeight,scrollH:document.documentElement.scrollHeight,mapHeight:document.getElementById('mapStage').clientHeight,unitH:a.clientHeight,unitScroll:a.scrollHeight,sideH:c.clientHeight,sideScroll:c.scrollHeight}}''')
  print(json.dumps(result))
  if w>=1280:
   page.click('#tutorialCue');r=page.locator('#world').bounding_box();page.mouse.click(r['x']+r['width']*9.5/18,r['y']+r['height']*7.5/10);page.wait_for_timeout(1000);page.click('#attackAction');page.wait_for_timeout(100)
   page.screenshot(path=f'/home/user/forecast-{w}.png',full_page=True)
   print('forecast',page.evaluate('''() => {const a=document.getElementById('unitPanel'),b=document.getElementById('confirmAttack'),ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();return {unitH:a.clientHeight,unitScroll:a.scrollHeight,buttonBottom:br.bottom,panelBottom:ar.bottom,fullyVisible:br.bottom<=ar.bottom&&br.top>=ar.top}}'''))
  page.close()
 b.close()
