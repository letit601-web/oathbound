from playwright.sync_api import sync_playwright
import json

def cell_click(page,x,y):
 r=page.locator('#world').bounding_box();page.mouse.click(r['x']+r['width']*(x+.5)/18,r['y']+r['height']*(y+.5)/10)

def prepare(page, edits, guide=4, turn=2):
 page.evaluate('''({edits,guide,turn})=>{let s=Oathbound.getState();for (const [id,values] of Object.entries(edits))Object.assign(s.units.find(u=>u.id===id),values);localStorage.setItem('oathbound_coast_v2',JSON.stringify({version:2,units:s.units,guide,turn,logs:[],over:false}));localStorage.setItem('oathbound_settings_v1',JSON.stringify({sound:false,tips:true,motion:false}));const originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k!=='oathbound_coast_v2')originalSet.call(this,k,v);};}''',{'edits':edits,'guide':guide,'turn':turn})
 page.reload(wait_until='networkidle')

with sync_playwright() as p:
 b=p.chromium.launch(headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('file:///home/user/index.html',wait_until='networkidle')
 # Impassable sea for Aren: F08 (5,7) occupied; E08 (4,7) sea.
 page.locator('[data-ally="aren"]').click();cell_click(page,4,7);page.wait_for_timeout(100)
 assert page.evaluate('Oathbound.getState().units.find(u=>u.id==="aren").x')==6
 print('PASS: sea blocks ground movement')
 # Movement and cancellation.
 cell_click(page,9,7);page.wait_for_timeout(700);assert page.locator('#cancelAction').count()==1
 page.locator('#cancelAction').click();assert page.evaluate('Oathbound.getState().units.find(u=>u.id==="aren").x')==6
 print('PASS: move and undo')
 # Flying archer can cross sea.
 page.locator('[data-ally="fin"]').click();cell_click(page,4,7);page.wait_for_timeout(700)
 assert page.evaluate('Oathbound.getState().units.find(u=>u.id==="fin").x')==4
 page.locator('#waitAction').click();page.reload(wait_until='networkidle');assert page.evaluate('Oathbound.getState().units.find(u=>u.id==="fin").x')==4
 print('PASS: flying movement and save/restore')
 # Healing.
 prepare(page,{'aren':{'hp':12},'elian':{'x':6,'y':6,'done':False}})
 page.locator('[data-ally="elian"]').click();cell_click(page,6,6);page.wait_for_timeout(150);page.locator('#healAction').click();cell_click(page,6,7);page.wait_for_timeout(300)
 assert page.evaluate('Oathbound.getState().units.find(u=>u.id==="aren").hp')==20
 assert page.evaluate('Oathbound.getState().units.find(u=>u.id==="elian").done')
 print('PASS: heal and action consumption')
 # Roster/card/settings dialogs.
 page.locator('[data-panel="settings"]').first.click();page.locator('[data-setting="tips"]').click();assert page.locator('[data-setting="tips"]').get_attribute('aria-checked')=='false'
 page.locator('#closeModal').click();assert page.locator('#guideMarker').evaluate('(e)=>getComputedStyle(e).display')=='none'
 page.locator('[data-panel="codex"]').click();page.locator('[data-codex="aren"]').click();assert page.locator('#modalTitle').inner_text()=='아렌';page.locator('#closeModal').click()
 print('PASS: settings and character codex')
 # Victory and reward persistence, using a local test fixture.
 prepare(page,{'aren':{'x':15,'y':4,'atk':99,'spd':100,'hp':26,'done':False},'boss':{'hp':1},'raider':{'hp':0},'bowman':{'hp':0},'guard':{'hp':0}})
 page.locator('[data-ally="aren"]').click();cell_click(page,15,4);page.wait_for_timeout(150);page.locator('#attackAction').click();page.locator('#confirmAttack').click();page.wait_for_timeout(500)
 assert page.locator('#appModal').evaluate('(e)=>e.open')
 assert page.evaluate('JSON.parse(localStorage.getItem("card_srpg_roster_v1")).includes("lumi")')
 assert page.evaluate('Oathbound.getState().over')
 print('PASS: victory and new companion reward')
 page.locator('[data-modal-action="restart"]').click();assert page.evaluate('Oathbound.getState().turn')==1
 assert page.evaluate('Oathbound.getState().units.find(u=>u.id==="aren").atk')==9
 assert page.evaluate('JSON.parse(localStorage.getItem("card_srpg_roster_v1")).includes("lumi")')
 print('PASS: restart resets battle, preserves collection')
 # Defeat on enemy turn.
 prepare(page,{'aren':{'x':9,'y':7,'hp':1,'def':0,'spd':0},'bram':{'hp':0},'sera':{'hp':0},'iris':{'hp':0},'fin':{'hp':0},'elian':{'hp':0},'raider':{'hp':18,'x':10,'y':7,'atk':50,'spd':100},'bowman':{'hp':0},'guard':{'hp':0}})
 page.locator('#endTurn').click();page.wait_for_timeout(1500)
 assert page.evaluate('Oathbound.getState().over')
 assert '이야기' in page.locator('#modalTitle').inner_text()
 print('PASS: commander defeat condition')
 print('Runtime errors:',errors);assert not errors
 b.close()
