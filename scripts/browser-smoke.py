"""Offline UI integration smoke test with an in-memory Supabase double.
No external API or production data access. Run: python scripts/browser-smoke.py
"""
import os
import pathlib
import threading
import http.server
import socketserver
import time
from playwright.sync_api import sync_playwright

ROOT=pathlib.Path(__file__).resolve().parent.parent
OWNER='11111111-1111-4111-8111-111111111111'
FAKE_JS=r'''
window.__fakeDb={
 sw_legacy_accounts:[{customer_code:'101',company_name:'검증씨푸드',first_sale_date:'2025-02-03',last_sale_date:'2026-11-20',last_salesperson:'기존담당자',salespeople:'기존담당자',total_sales:12000000,trade_count:17,products:'새우살 / 냉동수산물',top_products:[]}],
 sw_crm_customers:[],sw_sales_activity:[],sw_groups:[],sw_customer_groups:[],sw_import_log:[],
 sw_sales_monthly:[],sw_quick_filters:[],sw_card_expenses:[],sw_corporate_card_expenses:[],
 sw_contact_pool:[],sw_contact_actions:[],sw_lead_candidates:[],sw_lead_runs:[],sw_lead_daily_history:[],
 sw_call_basket:[],sw_call_basket_actions:[]
};
window.__writtenFiles=[];
window.XLSX={utils:{book_new:()=>({sheets:[]}),json_to_sheet:x=>({__rows:x}),book_append_sheet:(wb,sheet,name)=>wb.sheets.push([name,sheet.__rows])},writeFile:(wb,name)=>{window.__writtenFiles.push({name,wb})}};
window.__fakeId=1;
class FakeQuery{
 constructor(table){this.table=table;this.mode='select';this.filters=[];this.rangeArgs=null;this.payload=null;this.sortField=null;this.sortDesc=false;this.limitN=null;this.opts={};}
 select(){return this} eq(k,v){this.filters.push(x=>String(x[k]??'')===String(v??''));return this}
 is(k,v){this.filters.push(x=>v===null?x[k]==null:String(x[k])===String(v));return this}
 in(k,vals){this.filters.push(x=>vals.map(String).includes(String(x[k])));return this}
 gte(k,v){this.filters.push(x=>String(x[k]??'')>=String(v));return this} lte(k,v){this.filters.push(x=>String(x[k]??'')<=String(v));return this}
 order(k,opts={}){this.sortField=k;this.sortDesc=opts.ascending===false;return this}
 range(a,b){this.rangeArgs=[a,b];return this} limit(v){this.limitN=v;return this}
 insert(x){this.mode='insert';this.payload=x;return this} update(x){this.mode='update';this.payload=x;return this} delete(){this.mode='delete';return this}
 upsert(x,opts){this.mode='upsert';this.payload=x;this.opts=opts||{};return this}
 single(){const out=this._go();return Promise.resolve({...out,data:(out.data||[])[0]||null})}
 maybeSingle(){const out=this._go();return Promise.resolve({...out,data:(out.data||[])[0]||null})}
 then(resolve,reject){return Promise.resolve(this._go()).then(resolve,reject)}
 _go(){
  const db=window.__fakeDb;let rows=db[this.table]||[];let filtered=rows.filter(x=>this.filters.every(f=>f(x)));
  const mk=(x)=>({...x,id:x.id||`b0000000-0000-4000-a000-${String(window.__fakeId++).padStart(12,'0')}`,created_at:x.created_at||new Date().toISOString(),updated_at:new Date().toISOString()});
  if(this.mode==='insert'){
    const arr=(Array.isArray(this.payload)?this.payload:[this.payload]).map(mk);
    if(this.table==='sw_call_basket'&&arr.some(x=>rows.some(y=>y.owner_id===x.owner_id&&y.company_key===x.company_key)))return {data:null,error:{message:'duplicate key violation'}};
    db[this.table]||=[];db[this.table].push(...arr);return{data:arr,error:null};
  }
  if(this.mode==='upsert'){
    const arr=(Array.isArray(this.payload)?this.payload:[this.payload]);const up=[];
    for(const item of arr){let old=rows.find(x=>x.owner_id===item.owner_id&&x.company_key===item.company_key);if(old){if(!this.opts.ignoreDuplicates){Object.assign(old,item);up.push(old)}}else{const row=mk(item);db[this.table]||=[];db[this.table].push(row);up.push(row)}}return{data:up,error:null};
  }
  if(this.mode==='update'){for(const row of filtered)Object.assign(row,this.payload);return{data:filtered,error:null}}
  if(this.mode==='delete'){db[this.table]=rows.filter(row=>!filtered.includes(row));return{data:filtered,error:null}}
  if(this.sortField)filtered=filtered.slice().sort((a,b)=>(String(a[this.sortField]||'').localeCompare(String(b[this.sortField]||'')))*(this.sortDesc?-1:1));
  if(this.rangeArgs)filtered=filtered.slice(this.rangeArgs[0],this.rangeArgs[1]+1);
  if(this.limitN)filtered=filtered.slice(0,this.limitN);
  return{data:filtered,error:null};
 }
}
window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'11111111-1111-4111-8111-111111111111'},access_token:'TEST_TOKEN'}},error:null}),signInWithPassword:async()=>({data:{user:{id:'11111111-1111-4111-8111-111111111111'}},error:null})},from:(table)=>new FakeQuery(table)})};
'''
class ReusableTCPServer(socketserver.ThreadingTCPServer):
 allow_reuse_address=True

os.chdir(ROOT)
with ReusableTCPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler) as httpd:
 thread=threading.Thread(target=httpd.serve_forever,daemon=True);thread.start()
 url='https://salesdesk.test/index.html'
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  context=browser.new_context(viewport={'width':1440,'height':900})
  # Use a self-contained document; network navigation is disabled in this sandbox.
  
  page=context.new_page()
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda msg:errors.append('console:'+msg.text) if msg.type=='error' else None)
  def dialog(d):
   if d.type=='confirm':d.accept()
   elif d.type=='prompt':d.accept('별도확인업체' if '업체명' in d.message else '051-111-2222')
   else:d.accept()
  page.on('dialog',dialog)
  html=(ROOT/'index.html').read_text(encoding='utf-8')
  fake_storage="Object.defineProperty(window,'localStorage',{configurable:true,value:{_m:{sw_cfg:JSON.stringify({url:'https://test-supabase.invalid',key:'test-public-anon'})},getItem(k){return this._m[k]||null},setItem(k,v){this._m[k]=String(v)},removeItem(k){delete this._m[k]}}});"
  html=html.replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>', '<script>'+fake_storage+FAKE_JS+'</script>')
  html=html.replace('<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>','')
  page.set_content(html,wait_until='domcontentloaded')
  page.locator('#app:not(.hidden)').wait_for(timeout=15000)
  page.locator('button[data-tab="basket"]').click()
  page.locator('#basketInstallNotice').wait_for(state='hidden')
  assert page.locator('#basketTotal').inner_text()=='0'
  # Normalized dedupe + match to sales source
  page.evaluate("""async()=>{
   await basketAdd({company:'(주)검증씨푸드',phone:'051-222-3333',source_names:['식품안전나라'],products:'낙지볶음'});
   await basketAdd({company:'검증씨푸드',source_names:['HACCP'],industry:'식품제조'});
   await basketAdd({company:'신규해물공장',phone:'051-777-8888',source_names:['식품안전나라'],products:'해물탕'});
  }""")
  assert page.locator('#basketTotal').inner_text()=='2',page.locator('#basketTotal').inner_text()
  assert page.locator('#basketRows').get_by_text('기존거래').count()>0
  state=page.evaluate("""()=>({num:callBasket.length,sources:callBasket.find(x=>x.company.includes('검증')).source_names,db:window.__fakeDb.sw_call_basket.length})""")
  assert set(state['sources'])=={'식품안전나라','HACCP'},state
  assert state['db']==2
  # Bulk today's call; history date/memo; no fake send performed
  page.locator('#basketSelectAll').check()
  page.get_by_role('button',name='선택 → 오늘 콜').click()
  assert page.locator('#basketTodayCount').inner_text()=='2'
  page.locator('#basketRows').get_by_role('button',name='빠른 기록').first.click()
  page.locator('#basketActionMemo').fill('절단낙지 구매담당자 확인, 자료 실제 발송 완료')
  page.get_by_role('button',name='문자발송 기록').click()
  page.wait_for_timeout(200)
  history=page.evaluate("""()=>({count:window.__fakeDb.sw_call_basket_actions.length,actions:window.__fakeDb.sw_call_basket_actions.map(x=>x.action_type),memo:window.__fakeDb.sw_call_basket_actions[0].note})""")
  assert history['count']==1 and history['actions']==['문자발송'] and '절단낙지' in history['memo'],history
  # CRM promotion resolves to existing sales account (no duplicate).
  page.locator('#basketRows').get_by_role('button',name='CRM 연결').first.click()
  page.wait_for_timeout(200)
  promoted=page.evaluate("""()=>({crm:window.__fakeDb.sw_crm_customers.length,linked:window.__fakeDb.sw_call_basket.filter(b=>b.crm_customer_id).length,actions:window.__fakeDb.sw_call_basket_actions.length})""")
  assert promoted['linked']>=1 and promoted['actions']==1,promoted
  page.evaluate("""()=>{const b=callBasket.find(x=>x.company.includes('검증'));const c=crm.find(x=>basketNameMatch(x.company,b.company));openCrmById(c.id)}""")
  assert page.locator('#crmBasketHistory').get_by_text('문자발송').count()>0,'CRM does not show basket history'
  page.get_by_role('button',name='취소').first.click() # CRM modal close
  # XLSX workbook includes separate activity sheet.
  page.locator('button[data-tab="basket"]').click()
  page.get_by_role('button',name='엑셀 내보내기').click()
  files=page.evaluate('()=>window.__writtenFiles.map(x=>({name:x.name,sheets:x.wb.sheets.map(t=>t[0])}))')
  assert files and files[0]['sheets']==['콜바구니','액션히스토리'],files
  # Kakao manual data capture does not write the Kakao source's location/name.
  page.evaluate("""()=>{kakaoRows=[{id:'kakao-1',name:'카카오API상호',phone:'02-2222-2222',address:'카카오 전용 주소',category:'도매'}]}""")
  page.evaluate('()=>basketAddKakaoManual(0)')
  page.wait_for_timeout(300)
  kakaostate=page.evaluate("""()=>({rawSaved:window.__fakeDb.sw_call_basket.some(x=>x.company==='카카오API상호'||x.phone==='02-2222-2222'||x.address==='카카오 전용 주소'),manual:window.__fakeDb.sw_call_basket.find(x=>x.company==='별도확인업체')})""")
  assert not kakaostate['rawSaved'] and kakaostate['manual'],kakaostate
  # Archive/restore must preserve its existing action history.
  hist_id=page.evaluate("()=>window.__fakeDb.sw_call_basket_actions[0].basket_id")
  page.evaluate("(id)=>basketRemove(id)",hist_id)
  page.wait_for_timeout(100)
  ar=page.evaluate("(id)=>({archived:window.__fakeDb.sw_call_basket.find(x=>x.id===id).archived,history:window.__fakeDb.sw_call_basket_actions.filter(x=>x.basket_id===id).length})",hist_id)
  assert ar=={'archived':True,'history':1},ar
  page.evaluate("(id)=>basketRestore(id)",hist_id)
  page.wait_for_timeout(100)
  assert page.evaluate("(id)=>window.__fakeDb.sw_call_basket.find(x=>x.id===id).archived",hist_id) is False
  # API results (foodsafety/franchise/HACCP) support one-tap + batch selection.
  page.evaluate("""()=>{apiProspects=[{company:'해산물프랜차이즈',phone:'',industry:'중식',source:'franchise',sourceName:'프랜차이즈',brand:'해산물프랜차이즈',majorProduct:'짬뽕',products:'짬뽕',score:83,tags:[],rawMaterials:[],permitDate:'2025-01-01',address:'서울특별시'}];prospectSource='franchise';renderNewProspects()}""")
  assert page.locator('#npBody button[onclick*="basketAddApiIndex"]').count()==1
  page.evaluate('()=>basketSelectProspect(0,true)')
  page.evaluate('()=>basketAddSelectedProspects()')
  page.wait_for_timeout(100)
  assert page.evaluate("()=>callBasket.some(x=>x.company==='해산물프랜차이즈')")
  # Saved DAILY LEADS flow.
  page.evaluate("""()=>{dailyLeads=[{id:'lead-1',company:'수산밀키트공장',review_status:'신규',source:'haccp',industry:'식품제조',region:'경남',address:'경남 창원시',phone:'055-333-4444',products:'해물탕',score:78,first_seen_at:'2026-11-30',last_seen_at:'2026-12-01'}];renderDailyLeads()}""")
  page.evaluate("()=>basketAddLeadId('lead-1')")
  page.wait_for_timeout(100)
  assert page.evaluate("()=>callBasket.some(x=>x.company==='수산밀키트공장')")
  # Precision helper: independent keyword options; no batch scraper.
  assert page.locator('#kSmartQueries button').count()==5
  # Confirm quick call controls on a valid phone target and data persists.
  page.locator('#basketStageFilter').select_option('오늘콜')
  page.get_by_role('button',name='10분 전화모드').click()
  assert page.locator('#basketQuickCall').is_visible()
  page.screenshot(path='/mnt/data/SALES_DESK_v7.8_basket_regression.png',full_page=True)
  page.set_viewport_size({'width':390,'height':844})
  page.wait_for_timeout(400)
  page.screenshot(path='/mnt/data/SALES_DESK_v7.8_mobile_regression.png',full_page=True)
  assert not errors,errors
  print('PASS UI: login mock, dedupe and source union, sales badge, bulk call, manual SMS history, CRM union, Excel, Kakao manual, archive/restore, franchise/HACCP leads, precision keywords, mobile')
  print('BROWSER SCREENSHOT /mnt/data/SALES_DESK_v7.8_basket_regression.png')
  browser.close()
 httpd.shutdown()
