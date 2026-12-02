"""Offline v7.8 Kakao queue and visual regression. No live Kakao/Supabase calls."""
import ast,pathlib,json
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
module=ast.parse((ROOT/'scripts/browser-smoke.py').read_text(encoding='utf-8'))
FAKE_JS=next(ast.literal_eval(n.value) for n in module.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='FAKE_JS' for t in n.targets))
html=(ROOT/'index.html').read_text(encoding='utf-8')
fake_storage="Object.defineProperty(window,'localStorage',{configurable:true,value:{_m:{sw_cfg:JSON.stringify({url:'https://test-supabase.invalid',key:'test-public-anon'})},getItem(k){return this._m[k]||null},setItem(k,v){this._m[k]=String(v)},removeItem(k){delete this._m[k]}}});"
html=html.replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>','<script>'+fake_storage+FAKE_JS+'</script>').replace('<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>','')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept())
 page.set_content(html,wait_until='domcontentloaded')
 page.locator('#app:not(.hidden)').wait_for(timeout=15000)
 page.locator('button[data-tab="kakao"]').click()
 page.evaluate("""()=>{kakaoRows=[
  {id:'4711',name:'카카오제공상호1',category:'수산물 유통',address:'카카오 주소 1',phone:'02-9000-1111',placeUrl:'https://place.map.kakao.com/4711'},
  {id:'4712',name:'카카오제공상호2',category:'식품제조',address:'카카오 주소 2',phone:'',placeUrl:'https://place.map.kakao.com/4712'},
  {id:'4713',name:'카카오제공상호3',category:'도매',address:'카카오 주소 3',phone:'051-9000-3333',placeUrl:'https://place.map.kakao.com/4713'}];renderKakaoProspects()}""")
 assert page.locator('#kBody tr').count()==3
 assert page.locator('#kBody button[onclick*="kakaoQueueToggle"]').count()==3
 page.locator('#kBody button[onclick*="kakaoQueueToggle"]').first.click()
 assert page.locator('#kQueuedCount').inner_text()=='1'
 assert page.evaluate('()=>window.__fakeDb.sw_call_basket.length')==0
 page.locator('#kBody input[type="checkbox"]').nth(1).check()
 page.get_by_role('button',name='선택 업체 담기').click()
 assert page.locator('#kQueuedCount').inner_text()=='2'
 # Add from a second query without losing first selected results.
 page.evaluate("""()=>{kakaoRows=[{id:'5011',name:'다른검색카카오상호',category:'해물가공',address:'카카오 주소 4',phone:'02-9999-1212',placeUrl:'https://place.map.kakao.com/5011'}];renderKakaoProspects()}""")
 page.locator('#kBody button[onclick*="kakaoQueueToggle"]').click()
 assert page.locator('#kQueuedCount').inner_text()=='3'
 assert page.evaluate('()=>window.__fakeDb.sw_call_basket.length')==0
 sizes=page.evaluate("""()=>({normal:[...document.querySelectorAll('#tab-kakao .btn:not(.small)')].filter(x=>x.offsetParent!==null).map(x=>Math.round(x.getBoundingClientRect().height)),small:[...document.querySelectorAll('#kBody .btn.small')].map(x=>Math.round(x.getBoundingClientRect().height)),bodyW:document.documentElement.scrollWidth,windowW:innerWidth})""")
 assert max(sizes['normal'])-min(sizes['normal'])<=16,sizes
 assert max(sizes['small'])-min(sizes['small'])<=3,sizes
 assert sizes['bodyW']<=sizes['windowW']+2,sizes
 page.screenshot(path='/mnt/data/SALES_DESK_v7.8_KAKAO_DESKTOP.png',full_page=True)
 page.get_by_role('button',name='확인 후 콜바구니 등록').click()
 assert page.locator('#kakaoQueueBack').is_visible()
 # Only manually entered independently verified data is persisted.
 page.locator('#kReviewName0').fill('독립확인 씨푸드')
 page.locator('#kReviewPhone0').fill('051-777-1000')
 page.locator('#kReviewConfirm0').check()
 page.get_by_role('button',name='확인한 업체 콜바구니 저장').click()
 page.wait_for_timeout(200)
 result=page.evaluate("""()=>({rows:window.__fakeDb.sw_call_basket,remaining:kakaoQuickQueue.size,dialog:document.getElementById('kakaoQueueBack').style.display})""")
 assert len(result['rows'])==1,result
 assert result['rows'][0]['company']=='독립확인 씨푸드',result
 assert result['rows'][0]['phone']=='051-777-1000',result
 assert not result['rows'][0]['address'],result
 assert '카카오제공상호' not in json.dumps(result['rows'],ensure_ascii=False),result
 assert result['remaining']==2,result
 # Queue state has not been written to localStorage.
 state=page.evaluate("""()=>localStorage.getItem('kakaoQuickQueue')""")
 assert state is None
 # Mobile: controls and layout should fit and work.
 page.set_viewport_size({'width':390,'height':844})
 page.wait_for_timeout(220)
 assert page.locator('#kCards .kakao-result-card').count()==1
 mobile=page.evaluate("""()=>({w:innerWidth,sw:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('#kCards .btn')].map(x=>Math.round(x.getBoundingClientRect().height))})""")
 assert mobile['sw']<=mobile['w']+2,mobile
 page.screenshot(path='/mnt/data/SALES_DESK_v7.8_KAKAO_MOBILE.png',full_page=True)
 # Check each of the existing 13 sidebar screens for accidental page-wide overflow.
 all_tabs=page.evaluate("""()=>[...document.querySelectorAll('.sales-sidebar button[data-tab]')].map(x=>x.dataset.tab)""")
 overflow=[]
 for width in (1440,1024,800,390):
  page.set_viewport_size({'width':width,'height':850})
  for tab in all_tabs:
   try:
    page.evaluate('(x)=>goTab(x)',tab)
    dims=page.evaluate("""()=>({width:innerWidth,scroll:document.documentElement.scrollWidth})""")
    if dims['scroll']>dims['width']+3:overflow.append((width,tab,dims))
   except Exception as e:errors.append(str(e))
 assert not overflow,'Page overflow: '+repr(overflow[:12])
 assert not errors,errors
 print('All sidebar views tested for viewport overflow at 1440, 1024, 800, 390:',len(all_tabs),'tabs')
 print('PASS v7.8 browser: one-click temporary queue; batch; search-change retention; independently entered fields only; nonpersistent Kakao responses; compact buttons; desktop/mobile no viewport overflow.')
 print('Desktop:',sizes,'Mobile:',mobile)
 browser.close()
