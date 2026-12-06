from playwright.sync_api import sync_playwright
from pathlib import Path
import json
ROOT=Path('/home/user')
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('file:///home/user/index.html',wait_until='networkidle')
 page.evaluate('document.fonts.ready');page.wait_for_timeout(700)
 page.screenshot(path=str(ROOT/'desktop-preview.png'),full_page=True)
 print('initial',json.dumps(page.evaluate('({scrollW:document.documentElement.scrollWidth,width:innerWidth,scrollH:document.documentElement.scrollHeight,height:innerHeight,map:document.getElementById("mapStage").getBoundingClientRect().toJSON(),panel:document.getElementById("unitPanel").getBoundingClientRect().toJSON()})')))
 print('errors',errors)
 # select Aren through tutorial, move to the golden square, inspect and execute an attack.
 page.click('#tutorialCue');page.wait_for_timeout(250)
 r=page.locator('#world').bounding_box();page.mouse.click(r['x']+r['width']*(9.5/18),r['y']+r['height']*(7.5/10));page.wait_for_timeout(1200)
 print('after move',page.evaluate('({guide:Oathbound.getState().guide,mode:Oathbound.getState().mode,aren:Oathbound.getState().units.find(u=>u.id==="aren")})'))
 page.screenshot(path=str(ROOT/'move-preview.png'),full_page=True)
 page.click('#attackAction');page.wait_for_timeout(200)
 page.screenshot(path=str(ROOT/'attack-preview.png'),full_page=True)
 page.click('#confirmAttack');page.wait_for_timeout(2300)
 print('after attack',page.evaluate('({guide:Oathbound.getState().guide,mode:Oathbound.getState().mode,units:Oathbound.getState().units.filter(u=>["aren","raider"].includes(u.id)).map(u=>({id:u.id,hp:u.hp,done:u.done}))})'))
 page.click('#endTurn');page.wait_for_function('Oathbound.getState().turn===2 && !Oathbound.getState().busy',timeout=25000)
 print('after enemy',page.evaluate('({turn:Oathbound.getState().turn,guide:Oathbound.getState().guide,phase:Oathbound.getState().phase})'))
 print('errors',errors)
 # independent pristine context for mobile.
 phone=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
 phone.on('pageerror',lambda e:errors.append(str(e)))
 phone.goto('file:///home/user/index.html',wait_until='networkidle');phone.wait_for_timeout(350)
 phone.screenshot(path=str(ROOT/'mobile-preview.png'),full_page=True)
 print('mobile',phone.evaluate('({scrollW:document.documentElement.scrollWidth,width:innerWidth,scrollH:document.documentElement.scrollHeight})'))
 # dialogs and controls
 for name in ['guide','formation','codex','story','settings','credits','log']:
  page.evaluate(f'document.querySelector(\'[data-panel="{name}"]\').click()')
  print('modal',name,page.locator('#appModal').evaluate('(el)=>el.open'))
  page.click('#closeModal')
 page.click('#gridToggle');page.click('#threatToggle');page.click('#zoomIn')
 print('controls',page.evaluate('({grid:Oathbound.getState().grid,threat:Oathbound.getState().threat,zoom:Oathbound.getState().zoom})'))
 print('final errors',errors)
 browser.close()
